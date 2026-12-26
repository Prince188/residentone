const test = require("node:test");
const assert = require("node:assert/strict");

const {
  getBankApprovalMeta,
  assertSocietyBankApprovedForOnlinePayment,
} = require("../src/shared/utils/bank-status");

test("1. getBankApprovalMeta returns NOT_CONFIGURED when bank details are missing", () => {
  const meta = getBankApprovalMeta({ bankDetails: { accountNumber: "", ifsc: "" } });
  assert.equal(meta.bankConfigured, false);
  assert.equal(meta.isOnlinePaymentEnabled, false);
  assert.equal(meta.state, "NOT_CONFIGURED");
  assert.equal(meta.cashfreeVendorStatus, "NOT_CONFIGURED");
});

test("2. getBankApprovalMeta returns PENDING when bank details exist but Cashfree is not ACTIVE", () => {
  const meta = getBankApprovalMeta({
    bankDetails: { accountNumber: "1234567890", ifsc: "HDFC0000001" },
    cashfreeVendorId: "soc_123",
    cashfreeVendorStatus: "IN_KYC_REVIEW",
  });
  assert.equal(meta.bankConfigured, true);
  assert.equal(meta.isOnlinePaymentEnabled, false);
  assert.equal(meta.state, "PENDING");
  assert.equal(meta.cashfreeVendorStatus, "IN_KYC_REVIEW");
});

test("3. getBankApprovalMeta returns REJECTED with remarks on BANK_VALIDATION_FAILED", () => {
  const meta = getBankApprovalMeta({
    bankDetails: { accountNumber: "1234567890", ifsc: "HDFC0000001" },
    cashfreeVendorId: "soc_123",
    cashfreeVendorStatus: "BANK_VALIDATION_FAILED",
    cashfreeVendorRemarks: "PAN: Invalid Pan provided",
  });
  assert.equal(meta.isOnlinePaymentEnabled, false);
  assert.equal(meta.state, "REJECTED");
  assert.match(meta.message, /Invalid Pan provided/);
});

test("4. getBankApprovalMeta enables online payments only when bank details exist and status is ACTIVE", () => {
  const meta = getBankApprovalMeta({
    bankDetails: { accountNumber: "1234567890", ifsc: "HDFC0000001" },
    cashfreeVendorId: "soc_123",
    cashfreeVendorStatus: "ACTIVE",
  });
  assert.equal(meta.isApproved, true);
  assert.equal(meta.isOnlinePaymentEnabled, true);
  assert.equal(meta.state, "APPROVED");
});

test("5. assertSocietyBankApprovedForOnlinePayment blocks unapproved societies and allows ACTIVE", () => {
  assert.throws(
    () =>
      assertSocietyBankApprovedForOnlinePayment({
        bankDetails: { accountNumber: "", ifsc: "" },
      }),
    (err) => err.code === "BANK_DETAILS_NOT_APPROVED" && err.statusCode === 400
  );

  assert.throws(
    () =>
      assertSocietyBankApprovedForOnlinePayment({
        bankDetails: { accountNumber: "1234567890", ifsc: "HDFC0000001" },
        cashfreeVendorId: "soc_123",
        cashfreeVendorStatus: "ACTION_REQUIRED",
      }),
    (err) => err.code === "BANK_DETAILS_NOT_APPROVED" && err.statusCode === 400
  );

  const ok = assertSocietyBankApprovedForOnlinePayment({
    bankDetails: { accountNumber: "1234567890", ifsc: "HDFC0000001" },
    cashfreeVendorId: "soc_123",
    cashfreeVendorStatus: "ACTIVE",
  });
  assert.equal(ok.isOnlinePaymentEnabled, true);
});
