const { AppError } = require("./errors");

const REJECTED_VENDOR_STATUSES = new Set([
  "ACTION_REQUIRED",
  "BANK_VALIDATION_FAILED",
  "BENE_CREATION_FAILED",
  "KYC_VERIFICATION_FAILED",
  "ON_HOLD",
  "BLOCKED",
  "SYNC_FAILED",
  "INACTIVE",
]);

function hasCompleteBankDetails(society) {
  const bank = society?.bankDetails;
  if (!bank) return false;
  return Boolean(String(bank.accountNumber || "").trim() && String(bank.ifsc || "").trim());
}

/**
 * Derives normalized Cashfree approval & online-payment eligibility metadata
 * for a society without exposing raw account numbers or PAN.
 */
function getBankApprovalMeta(society) {
  const bankConfigured =
    society?.bankConfigured !== undefined
      ? Boolean(society.bankConfigured)
      : hasCompleteBankDetails(society);
  const vendorId = society?.cashfreeVendorId || null;
  let vendorStatus = String(society?.cashfreeVendorStatus || "").trim().toUpperCase();

  if (!bankConfigured) {
    vendorStatus = "NOT_CONFIGURED";
  } else if (!vendorStatus || vendorStatus === "NOT_CONFIGURED") {
    vendorStatus = vendorId ? "PENDING" : "PENDING";
  }

  const remarks = String(society?.cashfreeVendorRemarks || "").trim();
  const docs = Array.isArray(society?.cashfreeVendorDocs) ? society.cashfreeVendorDocs : [];
  const lastSyncedAt = society?.cashfreeLastSyncedAt || null;

  const isApproved = bankConfigured && Boolean(vendorId) && vendorStatus === "ACTIVE";
  const isRejected = bankConfigured && REJECTED_VENDOR_STATUSES.has(vendorStatus);

  let state = "NOT_CONFIGURED";
  let message = "Society bank details are not configured yet.";

  if (!bankConfigured) {
    state = "NOT_CONFIGURED";
    message = "Society bank details have not been added yet.";
  } else if (isApproved) {
    state = "APPROVED";
    message = "Bank details are approved by Cashfree. Online payments are active.";
  } else if (isRejected) {
    state = "REJECTED";
    message = remarks
      ? `Cashfree verification needs attention: ${remarks}`
      : `Cashfree verification status is ${vendorStatus.replace(/_/g, " ")}. Please review and update your bank/PAN details.`;
  } else {
    state = "PENDING";
    message =
      "Bank details are saved and pending Cashfree verification. Check status to confirm approval.";
  }

  return {
    bankConfigured,
    cashfreeVendorId: vendorId,
    cashfreeVendorStatus: vendorStatus,
    cashfreeVendorRemarks: remarks,
    cashfreeVendorDocs: docs,
    cashfreeLastSyncedAt: lastSyncedAt,
    isApproved,
    isOnlinePaymentEnabled: isApproved,
    state,
    message,
  };
}

/**
 * Blocks resident-to-society online payment flows unless the society has
 * bank details saved and an ACTIVE vendor status on Cashfree.
 */
function assertSocietyBankApprovedForOnlinePayment(society) {
  const meta = getBankApprovalMeta(society);
  if (meta.isOnlinePaymentEnabled) return meta;

  if (meta.state === "NOT_CONFIGURED") {
    throw new AppError(
      "Online payments are disabled because your society has not added its bank details yet. Please contact your Society Admin or pay offline.",
      400,
      "BANK_DETAILS_NOT_APPROVED"
    );
  }

  if (meta.state === "REJECTED") {
    throw new AppError(
      "Online payments are unavailable because your society's bank verification needs attention on Cashfree. Please contact your Society Admin or pay offline.",
      400,
      "BANK_DETAILS_NOT_APPROVED"
    );
  }

  throw new AppError(
    "Online payments are unavailable while Cashfree is verifying your society's bank details. Please try again later or pay offline.",
    400,
    "BANK_DETAILS_NOT_APPROVED"
  );
}

/**
 * Fetches the society, syncs live Cashfree status if pending/unapproved, and
 * enforces that bank details are approved before creating an online order.
 */
async function ensureApprovedSocietyForOnlinePayment(societyId) {
  const { Society } = require("../../modules/society/society.model");
  const cashfreeService = require("../services/cashfree.service");

  let society = await Society.findById(societyId)
    .select(
      "name contactEmail contactPhone bankDetails cashfreeVendorId cashfreeVendorStatus cashfreeVendorRemarks cashfreeVendorDocs cashfreeLastSyncedAt"
    )
    .lean();

  if (!society) {
    throw new AppError("Society not found", 404);
  }

  if (cashfreeService.isCashfreeConfigured()) {
    if (society.cashfreeVendorId && society.cashfreeVendorStatus !== "ACTIVE") {
      const live = await cashfreeService.getVendor(society.cashfreeVendorId);
      if (live && !live.notFound) {
        society = await Society.findByIdAndUpdate(
          societyId,
          {
            cashfreeVendorStatus: live.status,
            cashfreeVendorRemarks: live.remarks || "",
            cashfreeVendorDocs: Array.isArray(live.docs) ? live.docs : [],
            cashfreeLastSyncedAt: new Date(),
          },
          { new: true }
        ).lean();
      }
    }
    assertSocietyBankApprovedForOnlinePayment(society);
  } else if (!hasCompleteBankDetails(society)) {
    throw new AppError(
      "Online payments are disabled because your society has not added its bank details yet. Please contact your Society Admin or pay offline.",
      400,
      "BANK_DETAILS_NOT_APPROVED"
    );
  }

  return society;
}

module.exports = {
  REJECTED_VENDOR_STATUSES,
  hasCompleteBankDetails,
  getBankApprovalMeta,
  assertSocietyBankApprovedForOnlinePayment,
  ensureApprovedSocietyForOnlinePayment,
};
