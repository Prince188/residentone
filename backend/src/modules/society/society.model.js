const mongoose = require("mongoose");
const {
  SOCIETY_STATUSES,
  SOCIETY_TYPES,
  SUBSCRIPTION_PLANS,
  SUBSCRIPTION_BILLING,
} = require("../../shared/types");

const societySchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: [true, "Society name is required"],
      trim: true,
      maxlength: [200, "Society name cannot exceed 200 characters"],
    },
    societyType: {
      type: String,
      enum: SOCIETY_TYPES,
      default: "apartment",
    },
    address: {
      type: String,
      required: [true, "Address is required"],
      trim: true,
    },
    city: {
      type: String,
      required: [true, "City is required"],
      trim: true,
    },
    state: {
      type: String,
      required: [true, "State is required"],
      trim: true,
    },
    pincode: {
      type: String,
      required: [true, "Pincode is required"],
      trim: true,
    },
    totalUnits: {
      type: Number,
      min: [1, "Total units must be at least 1"],
      max: [100000, "Total units cannot exceed 100000"],
    },
    contactPersonName: {
      type: String,
      trim: true,
      maxlength: [100, "Contact person name cannot exceed 100 characters"],
    },
    contactEmail: {
      type: String,
      trim: true,
      lowercase: true,
    },
    contactPhone: {
      type: String,
      trim: true,
    },
    securityPhone: {
      type: String,
      trim: true,
      default: "",
    },
    liftHelpline: {
      type: String,
      trim: true,
      default: "",
    },
    emergencyContacts: {
      securityPhone: { type: String, trim: true, default: "" },
      managerPhone: { type: String, trim: true, default: "" },
      liftHelpline: { type: String, trim: true, default: "" },
    },
    logoUrl: {
      type: String,
      default: null,
      trim: true,
    },
    status: {
      type: String,
      enum: SOCIETY_STATUSES,
      default: "pending",
      index: true,
    },
    source: {
      type: String,
      enum: ["public_registration", "manual"],
      default: "public_registration",
    },
    rejectionReason: {
      type: String,
      trim: true,
      maxlength: [500, "Rejection reason cannot exceed 500 characters"],
    },
    approvedAt: {
      type: Date,
    },
    societyAdmin: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
    },
    approvedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
    },
    updatedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
    },
    rolePermissions: {
      type: mongoose.Schema.Types.Mixed,
      default: {},
    },
    subscriptionPlan: {
      type: String,
      enum: SUBSCRIPTION_PLANS,
      default: "standard",
      index: true,
    },
    subscriptionBilling: {
      type: String,
      enum: SUBSCRIPTION_BILLING,
      default: "yearly",
    },
    subscriptionStartedAt: {
      type: Date,
      default: Date.now,
    },
    subscriptionExpiresAt: {
      type: Date,
      index: true,
    },
    isSubscriptionPaid: {
      type: Boolean,
      default: false,
      index: true,
    },
    isActive: {
      type: Boolean,
      default: false,
    },
    appliedReferralCode: {
      type: String,
      default: null,
      uppercase: true,
      trim: true,
    },
    referredByFreelancer: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Freelancer",
      default: null,
      index: true,
    },
    referredByFreelancerCode: {
      type: String,
      default: null,
      uppercase: true,
      trim: true,
    },
    referredByFreelancerName: {
      type: String,
      default: null,
      trim: true,
    },
    referralType: {
      type: String,
      enum: ["none", "resident", "freelancer"],
      default: "none",
    },
    appliedCouponCode: {
      type: String,
      default: null,
      uppercase: true,
      trim: true,
    },
    discountAppliedAmount: {
      type: Number,
      default: 0,
    },
    cashfreeVendorId: {
      type: String,
      default: null,
      trim: true,
      index: true,
    },
    cashfreeVendorStatus: {
      type: String,
      default: "NOT_CONFIGURED",
      trim: true,
      uppercase: true,
    },
    cashfreeVendorRemarks: {
      type: String,
      default: "",
      trim: true,
    },
    cashfreeVendorDocs: {
      type: [mongoose.Schema.Types.Mixed],
      default: [],
    },
    cashfreeLastSyncedAt: {
      type: Date,
      default: null,
    },
    bankDetails: {
      accountNumber: { type: String, trim: true, default: "" },
      ifsc: { type: String, trim: true, uppercase: true, default: "" },
      accountHolderName: { type: String, trim: true, default: "" },
      bankName: { type: String, trim: true, default: "" },
      pan: { type: String, trim: true, uppercase: true, default: "" },
    },
  },
  { timestamps: true }
);

societySchema.index({ name: 1 });
societySchema.index({ city: 1 });

societySchema.pre("save", function () {
  this.isActive = this.status === "active";
});

const Society = mongoose.model("Society", societySchema);

module.exports = { Society };
