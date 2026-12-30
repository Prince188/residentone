const { z } = require("zod");

const registerSchema = z.object({
  name: z.string().trim().min(2, "Full name is required").max(100),
  email: z.string().trim().email("Enter a valid email address").toLowerCase(),
  phone: z
    .string()
    .trim()
    .regex(/^[+\d][\d\s-]{6,14}$/, "Enter a valid mobile number"),
  password: z.string().min(6, "Password must be at least 6 characters").max(100),
  city: z.string().trim().max(100).optional().default(""),
  state: z.string().trim().max(100).optional().default(""),
  occupation: z.string().trim().max(120).optional().default(""),
  upiId: z.string().trim().max(120).optional().default(""),
});

const loginSchema = z.object({
  identifier: z.string().trim().min(1, "Email or phone is required"),
  password: z.string().min(1, "Password is required"),
});

const refreshSchema = z.object({
  refreshToken: z.string().min(1, "Refresh token is required"),
});

const updateProfileSchema = z.object({
  name: z.string().trim().min(2).max(100).optional(),
  city: z.string().trim().max(100).optional(),
  state: z.string().trim().max(100).optional(),
  occupation: z.string().trim().max(120).optional(),
  upiId: z.string().trim().max(120).optional(),
  panNumber: z
    .string()
    .trim()
    .toUpperCase()
    .regex(/^([A-Z]{5}[0-9]{4}[A-Z])?$/, "Enter a valid 10-character PAN (e.g. ABCDE1234F)")
    .optional(),
  bankDetails: z
    .object({
      accountHolderName: z.string().trim().max(120).optional().default(""),
      accountNumber: z.string().trim().max(40).optional().default(""),
      ifsc: z.string().trim().max(20).optional().default(""),
      bankName: z.string().trim().max(120).optional().default(""),
    })
    .optional(),
});

const validateCodeSchema = z.object({
  code: z.string().trim().min(1, "Code is required"),
  orderAmount: z.coerce.number().min(0).optional(),
  contactEmail: z.string().trim().optional(),
  contactPhone: z.string().trim().optional(),
});

const trackEventSchema = z.object({
  code: z.string().trim().min(1, "Code is required"),
  eventType: z.enum(["LINK_CLICK", "FORM_OPENED", "WHATSAPP_QUOTE"]),
});

const requestPayoutSchema = z.object({
  commissionIds: z.array(z.string().min(1)).optional(),
});

const markPayoutPaidSchema = z.object({
  payoutTransactionId: z.string().trim().min(2, "Transaction / UTR ID is required").max(120),
  payoutMethod: z.string().trim().max(60).optional().default("UPI"),
  payoutNotes: z.string().trim().max(400).optional().default(""),
  commissionAmount: z.coerce.number().min(0).optional(),
});

const updateSettingsSchema = z.object({
  isProgramActive: z.boolean().optional(),
  commissionType: z.enum(["FLAT", "PERCENTAGE"]).optional(),
  commissionValue: z.coerce.number().min(0).optional(),
  societyDiscountType: z.enum(["FLAT", "PERCENTAGE"]).optional(),
  societyDiscountValue: z.coerce.number().min(0).optional(),
  payoutHoldDays: z.coerce.number().int().min(0).max(90).optional(),
  renewalCommissionPercent: z.coerce.number().min(0).max(50).optional(),
  silverMinPaid: z.coerce.number().int().min(1).optional(),
  silverBonus: z.coerce.number().min(0).optional(),
  goldMinPaid: z.coerce.number().int().min(2).optional(),
  goldBonus: z.coerce.number().min(0).optional(),
  platinumMinPaid: z.coerce.number().int().min(3).optional(),
  platinumBonus: z.coerce.number().min(0).optional(),
});

const updateFreelancerAdminSchema = z.object({
  isActive: z.boolean().optional(),
  kycStatus: z.enum(["UNVERIFIED", "VERIFIED"]).optional(),
  commissionOverrideType: z.enum(["FLAT", "PERCENTAGE"]).nullable().optional(),
  commissionOverrideValue: z.coerce.number().min(0).nullable().optional(),
});

module.exports = {
  registerSchema,
  loginSchema,
  refreshSchema,
  updateProfileSchema,
  validateCodeSchema,
  trackEventSchema,
  requestPayoutSchema,
  markPayoutPaidSchema,
  updateSettingsSchema,
  updateFreelancerAdminSchema,
};
