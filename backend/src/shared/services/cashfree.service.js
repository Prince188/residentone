const crypto = require("crypto");
const { config } = require("../../config");
const logger = require("../../config/logger");
const { CircuitBreaker } = require("../utils/circuit-breaker");

const cashfreeBreaker = new CircuitBreaker("cashfree", {
  failureThreshold: 5,
  resetTimeoutMs: 30000,
  timeoutMs: 12000,
});

async function fetchWithTimeout(url, options = {}, timeoutMs = 10000) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  if (timer.unref) timer.unref();
  try {
    return await fetch(url, { ...options, signal: controller.signal });
  } finally {
    clearTimeout(timer);
  }
}

function calculateFee(amount) {
  const feePercent = config.cashfree.feePercent || 2;
  const gst = config.cashfree.gstOnFeePercent || 18;
  const rawFee = amount * (feePercent / 100);
  const feeWithGst = rawFee * (1 + gst / 100);
  return Math.ceil(feeWithGst);
}

function getHeaders() {
  return {
    "Content-Type": "application/json",
    "x-api-version": config.cashfree.apiVersion || "2023-08-01",
    "x-client-id": config.cashfree.appId,
    "x-client-secret": config.cashfree.secretKey,
  };
}

function isCashfreeConfigured() {
  return Boolean(config.cashfree.appId && config.cashfree.secretKey);
}

function normalizeVendorData(data, fallbackVendorId = null) {
  if (!data || typeof data !== "object") return null;
  const vendorId = data.vendor_id || fallbackVendorId || null;
  const status = String(data.status || "PENDING").trim().toUpperCase();
  const rawDocs = Array.isArray(data.related_docs) ? data.related_docs : [];
  const docs = rawDocs.map((d) => ({
    docName: d.doc_name || d.docName || "",
    status: String(d.status || "").trim().toUpperCase(),
    remarks: String(d.remarks || "").trim(),
  }));

  const remarkParts = [];
  if (data.remarks && String(data.remarks).trim()) {
    remarkParts.push(String(data.remarks).trim());
  }
  for (const d of docs) {
    if (d.status && d.status !== "VERIFIED" && d.remarks) {
      const label = d.docName ? `${d.docName}: ${d.remarks}` : d.remarks;
      if (!remarkParts.includes(label)) remarkParts.push(label);
    }
  }

  return {
    vendorId,
    status,
    remarks: remarkParts.join(" · "),
    docs,
    raw: data,
  };
}

/**
 * Fetch an Easy Split Vendor's live verification & KYC status from Cashfree
 */
async function getVendor(vendorId) {
  if (!isCashfreeConfigured() || !vendorId) return null;

  try {
    const res = await cashfreeBreaker.execute(() =>
      fetchWithTimeout(`${config.cashfree.baseUrl}/easy-split/vendors/${encodeURIComponent(vendorId)}`, {
        method: "GET",
        headers: getHeaders(),
      })
    );

    if (res.status === 404) {
      return {
        notFound: true,
        vendorId,
        status: "NOT_CONFIGURED",
        remarks: "Vendor not registered on Cashfree yet",
        docs: [],
      };
    }

    const data = await res.json().catch(() => null);
    if (!res.ok) {
      logger.warn(`Cashfree getVendor(${vendorId}) HTTP ${res.status}: ${JSON.stringify(data)}`);
      return null;
    }

    return normalizeVendorData(data, vendorId);
  } catch (err) {
    logger.warn(`Error fetching Cashfree vendor ${vendorId}:`, err);
    return null;
  }
}

/**
 * Register or update a Society as an Easy Split Vendor on Cashfree and return
 * both the vendor ID and live Cashfree approval/KYC status.
 */
async function syncVendor(society) {
  if (!isCashfreeConfigured()) {
    logger.warn("Cashfree not configured, skipping vendor sync");
    return null;
  }

  const vendorId = society.cashfreeVendorId || `soc_${society._id.toString()}`;
  const bank = { ...(society.bankDetails || {}) };

  if (!bank.accountNumber || !bank.ifsc) {
    if (config.cashfree.env === "sandbox") {
      logger.info(`Society ${society.name} missing bank details, using sandbox test bank details for vendor registration`);
      bank.accountNumber = "123456789012";
      bank.ifsc = "HDFC0000001";
      bank.accountHolderName = society.name || "Society Admin";
    } else {
      logger.warn(`Society ${society.name} does not have complete bank details, skipping vendor creation`);
      return {
        vendorId: null,
        status: "NOT_CONFIGURED",
        remarks: "Bank account number and IFSC are required",
        docs: [],
      };
    }
  }

  // Clean phone to 10 digits
  let phone = (society.contactPhone || "9999999999").replace(/\D/g, "");
  if (phone.length < 10) phone = "9999999999";
  if (phone.length > 10) phone = phone.slice(-10);

  const cleanPan = (bank.pan || "AAATG1234F").trim().toUpperCase();
  // 4th character 'P' indicates an Individual/Personal PAN; otherwise Corporate/Trust/Society
  const isIndividual = cleanPan.length >= 4 && cleanPan[3] === "P";
  const vendorName = (bank.accountHolderName || society.name).trim().slice(0, 50);

  const kycDetails = {
    account_type: isIndividual ? "INDIVIDUAL" : "BUSINESS",
    business_type: "Miscellaneous",
    pan: cleanPan,
  };

  const payload = {
    vendor_id: vendorId,
    status: "ACTIVE",
    name: vendorName,
    email: society.contactEmail || "admin@residentone.com",
    phone: phone,
    verify_account: false, // Keep instant penny-drop off (free vendor/KYC status mode)
    bank: {
      account_number: String(bank.accountNumber).trim(),
      account_holder: bank.accountHolderName || vendorName,
      ifsc: String(bank.ifsc).trim().toUpperCase(),
    },
    kyc_details: kycDetails,
  };

  try {
    const res = await cashfreeBreaker.execute(() =>
      fetchWithTimeout(`${config.cashfree.baseUrl}/easy-split/vendors`, {
        method: "POST",
        headers: getHeaders(),
        body: JSON.stringify(payload),
      })
    );

    const data = await res.json().catch(() => ({}));

    if (!res.ok) {
      // If vendor already exists, sync updated bank details & KYC via PATCH
      if (data.code === "vendor_already_exists" || (data.message && data.message.includes("already exists"))) {
        logger.info(`Cashfree vendor ${vendorId} already exists, updating vendor details via PATCH...`);
        const patchPayload = {
          name: vendorName,
          email: society.contactEmail || "admin@residentone.com",
          phone: phone,
          bank: {
            account_number: String(bank.accountNumber).trim(),
            account_holder: bank.accountHolderName || vendorName,
            ifsc: String(bank.ifsc).trim().toUpperCase(),
          },
          kyc_details: kycDetails,
        };
        const patchRes = await cashfreeBreaker.execute(() =>
          fetchWithTimeout(`${config.cashfree.baseUrl}/easy-split/vendors/${encodeURIComponent(vendorId)}`, {
            method: "PATCH",
            headers: getHeaders(),
            body: JSON.stringify(patchPayload),
          })
        );
        const patchData = await patchRes.json().catch(() => ({}));
        if (!patchRes.ok) {
          logger.warn(`Cashfree vendor ${vendorId} update returned: ${JSON.stringify(patchData)}`);
          const live = await getVendor(vendorId);
          if (live && !live.notFound) {
            return {
              ...live,
              remarks: patchData?.message || live.remarks,
            };
          }
          return {
            vendorId: society.cashfreeVendorId || vendorId,
            status: "SYNC_FAILED",
            remarks: patchData?.message || "Failed to update vendor on Cashfree",
            docs: [],
            error: patchData?.message || "Failed to update vendor on Cashfree",
          };
        }
        logger.info(`Cashfree vendor ${vendorId} updated successfully`);
        const live = await getVendor(vendorId);
        return (live && !live.notFound) ? live : normalizeVendorData(patchData, vendorId);
      }

      logger.error(`Cashfree vendor creation failed: ${JSON.stringify(data)}`);
      return {
        vendorId: null,
        status: "SYNC_FAILED",
        remarks: data?.message || "Cashfree vendor creation failed",
        docs: [],
        error: data?.message || "Cashfree vendor creation failed",
      };
    }

    const createdId = data.vendor_id || vendorId;
    logger.info(`Cashfree vendor created successfully: ${createdId}`);
    const live = await getVendor(createdId);
    return (live && !live.notFound) ? live : normalizeVendorData(data, createdId);
  } catch (err) {
    logger.error("Error creating Cashfree vendor:", err);
    return {
      vendorId: null,
      status: "SYNC_FAILED",
      remarks: err?.message || "Network error contacting Cashfree",
      docs: [],
      error: err?.message || "Network error contacting Cashfree",
    };
  }
}

/**
 * Register or update a Society as an Easy Split Vendor on Cashfree
 */
async function createOrUpdateVendor(society) {
  const result = await syncVendor(society);
  return result?.vendorId || null;
}

/**
 * Create a Cashfree Order with optional Easy Split
 */
async function createOrder({
  amount,
  receipt,
  customer = {},
  splitVendorId = null,
  splitAmount = null,
  orderNote = "ResidentOne Payment",
  returnUrl = null,
  includeFee = true,
}) {
  const fee = includeFee ? calculateFee(amount) : 0;
  const total = amount + fee;
  // Always use a unique orderId per checkout attempt to prevent Cashfree 409 conflict
  const baseReceipt = receipt || "cf";
  const orderId = `${baseReceipt}_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;

  // Mock Mode when keys not present
  if (!isCashfreeConfigured()) {
    const mockId = `cf_mock_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
    logger.info(`Cashfree mock order: amount=${amount} fee=${fee} total=${total}`);
    return {
      id: mockId,
      cfOrderId: `cf_mock_${Date.now()}`,
      paymentSessionId: `session_mock_${Date.now()}`,
      orderAmount: total,
      currency: "INR",
      receipt,
      fee,
      total,
      baseAmount: amount,
      isMock: true,
      env: "sandbox",
    };
  }

  // Sanitize customer details
  let phone = (customer.phone || "9999999999").replace(/\D/g, "");
  if (phone.length < 10) phone = "9999999999";
  if (phone.length > 10) phone = phone.slice(-10);

  const backendPublicUrl = (
    process.env.BACKEND_URL ||
    process.env.RENDER_EXTERNAL_URL ||
    "https://residentone.onrender.com"
  ).replace(/\/+$/, "");

  const payload = {
    order_id: orderId,
    order_amount: total,
    order_currency: "INR",
    customer_details: {
      customer_id: String(customer.id || customer._id || "cust_resident").replace(/[^a-zA-Z0-9_-]/g, "_").slice(0, 50),
      customer_name: (customer.name || "Resident").slice(0, 100),
      customer_email: customer.email || "resident@residentone.com",
      customer_phone: phone,
    },
    order_meta: {
      return_url: returnUrl || `${backendPublicUrl}/api/v1/payments/cashfree-return?order_id={order_id}`,
    },
    order_note: (orderNote || "ResidentOne Payment").slice(0, 200),
  };

  // If society vendor ID provided, split base maintenance directly to society
  if (splitVendorId && (splitAmount || amount) > 0) {
    payload.order_splits = [
      {
        vendor_id: splitVendorId,
        amount: splitAmount || amount,
      },
    ];
  }

  try {
    let res = await cashfreeBreaker.execute(() =>
      fetchWithTimeout(`${config.cashfree.baseUrl}/orders`, {
        method: "POST",
        headers: getHeaders(),
        body: JSON.stringify(payload),
      })
    );

    let data = await res.json();

    // If order split failed because the vendor is not yet active or invalid, retry WITHOUT split so the resident can still complete payment
    if (!res.ok && payload.order_splits) {
      logger.warn(`Cashfree order split failed (${JSON.stringify(data)}), retrying without split...`);
      delete payload.order_splits;
      res = await cashfreeBreaker.execute(() =>
        fetchWithTimeout(`${config.cashfree.baseUrl}/orders`, {
          method: "POST",
          headers: getHeaders(),
          body: JSON.stringify(payload),
        })
      );
      data = await res.json();
    }

    if (!res.ok) {
      logger.error(`Cashfree createOrder API error: ${JSON.stringify(data)}`);
      throw new Error(data.message || "Failed to create Cashfree order");
    }

    return {
      id: data.order_id,
      cfOrderId: data.cf_order_id,
      paymentSessionId: data.payment_session_id,
      orderAmount: data.order_amount,
      currency: data.order_currency,
      receipt,
      fee,
      total,
      baseAmount: amount,
      isMock: false,
      env: config.cashfree.env,
    };
  } catch (err) {
    logger.error("Error creating Cashfree order:", err);
    throw err;
  }
}

/**
 * Fetch Order details from Cashfree
 */
async function getOrder(orderId) {
  if (!isCashfreeConfigured()) return null;

  try {
    const res = await cashfreeBreaker.execute(() =>
      fetchWithTimeout(`${config.cashfree.baseUrl}/orders/${orderId}`, {
        method: "GET",
        headers: getHeaders(),
      })
    );
    if (!res.ok) {
      const errText = await res.text().catch(() => "");
      logger.warn(`Cashfree getOrder(${orderId}) HTTP ${res.status}: ${errText}`);
      return null;
    }
    return await res.json();
  } catch (err) {
    logger.error(`Error fetching Cashfree order ${orderId}:`, err);
    return null;
  }
}

/**
 * Fetch all payment attempts for a Cashfree Order
 */
async function getOrderPayments(orderId) {
  if (!isCashfreeConfigured()) return [];

  try {
    const res = await cashfreeBreaker.execute(() =>
      fetchWithTimeout(`${config.cashfree.baseUrl}/orders/${orderId}/payments`, {
        method: "GET",
        headers: getHeaders(),
      })
    );
    if (!res.ok) {
      const errText = await res.text().catch(() => "");
      logger.warn(`Cashfree getOrderPayments(${orderId}) HTTP ${res.status}: ${errText}`);
      return [];
    }
    const data = await res.json();
    return Array.isArray(data) ? data : [];
  } catch (err) {
    logger.error(`Error fetching Cashfree payments for ${orderId}:`, err);
    return [];
  }
}

/**
 * Verify with Cashfree that an order is genuinely PAID (polls briefly to absorb
 * post-checkout propagation delay, and checks both order_status and /payments).
 */
async function verifyOrderPaid(orderId, { maxAttempts = 5, delayMs = 1200 } = {}) {
  if (!isCashfreeConfigured()) return { paid: true, order: null, payment: null, paymentId: null };

  for (let attempt = 1; attempt <= maxAttempts; attempt++) {
    const [cfOrder, payments] = await Promise.all([
      getOrder(orderId),
      getOrderPayments(orderId),
    ]);

    const successPayment = payments.find((p) => p.payment_status === "SUCCESS");
    const orderStatus = cfOrder?.order_status;

    if (
      orderStatus === "PAID" ||
      (successPayment && orderStatus !== "EXPIRED" && orderStatus !== "TERMINATED")
    ) {
      const anyPayment = successPayment || payments[0] || null;
      return {
        paid: true,
        order: cfOrder,
        payment: anyPayment,
        paymentId: anyPayment?.cf_payment_id ? String(anyPayment.cf_payment_id) : null,
      };
    }

    if (orderStatus === "EXPIRED" || orderStatus === "TERMINATED") {
      logger.warn(`Cashfree order ${orderId} terminal status: ${orderStatus}`);
      return { paid: false, order: cfOrder, payment: null, paymentId: null };
    }

    // If payments already exist and all are terminal failures (no pending), don't delay rejection
    const hasPending = payments.some((p) => p.payment_status === "PENDING" || p.payment_status === "NOT_ATTEMPTED");
    const hasFailure = payments.some((p) =>
      ["FAILED", "CANCELLED", "USER_DROPPED", "VOID"].includes(p.payment_status)
    );
    if (payments.length > 0 && hasFailure && !hasPending && attempt >= 2) {
      logger.warn(`Cashfree order ${orderId} has failed payment(s) and status=${orderStatus}`);
      return { paid: false, order: cfOrder, payment: null, paymentId: null };
    }

    logger.info(
      `Cashfree verify attempt ${attempt}/${maxAttempts} for ${orderId}: order_status=${orderStatus}, payments=${payments.map((p) => p.payment_status).join(",") || "none"}`
    );

    if (attempt < maxAttempts) {
      await new Promise((r) => setTimeout(r, delayMs));
    }
  }

  return { paid: false, order: null, payment: null, paymentId: null };
}

/**
 * Verify Webhook Signature (HMAC-SHA256)
 */
function verifyWebhookSignature(req) {
  if (!isCashfreeConfigured()) return true;

  const signatureHeader = req.headers["x-webhook-signature"];
  const timestampHeader = req.headers["x-webhook-timestamp"];
  const rawBody = req.rawBody;

  if (!signatureHeader || !timestampHeader || !rawBody) {
    logger.warn("Cashfree webhook missing signature, timestamp, or raw body");
    return false;
  }

  const dataToSign = timestampHeader + rawBody;
  const computedSignature = crypto
    .createHmac("sha256", config.cashfree.secretKey)
    .update(dataToSign)
    .digest("base64");

  try {
    const signatureBuffer = Buffer.from(signatureHeader, "base64");
    const computedBuffer = Buffer.from(computedSignature, "base64");

    if (signatureBuffer.length !== computedBuffer.length) {
      return false;
    }
    return crypto.timingSafeEqual(signatureBuffer, computedBuffer);
  } catch (err) {
    logger.error("Error comparing Cashfree webhook signatures:", err);
    return false;
  }
}

module.exports = {
  calculateFee,
  getVendor,
  syncVendor,
  createOrUpdateVendor,
  createOrder,
  getOrder,
  getOrderPayments,
  verifyOrderPaid,
  verifyWebhookSignature,
  isCashfreeConfigured,
};
