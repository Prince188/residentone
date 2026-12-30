const mongoose = require("mongoose");

const freelancerCommissionSchema = new mongoose.Schema(
  {
    freelancer: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Freelancer",
      required: true,
      index: true,
    },
    referredSociety: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Society",
      required: true,
      unique: true, // Each society can be credited to at most one freelancer
    },
    freelancerCodeUsed: {
      type: String,
      required: true,
      uppercase: true,
      trim: true,
    },
    freelancerNameSnapshot: {
      type: String,
      default: "",
      trim: true,
    },
    societyNameSnapshot: {
      type: String,
      default: "",
      trim: true,
    },
    societyStatus: {
      type: String,
      enum: ["REGISTERED", "PAID"],
      default: "REGISTERED",
      index: true,
    },
    subscriptionAmount: {
      type: Number,
      default: 0,
    },
    discountAmountGiven: {
      type: Number,
      default: 0,
    },
    commissionAmount: {
      type: Number,
      default: 0,
    },
    baseCommissionAmount: {
      type: Number,
      default: 0,
    },
    tierBonusAmount: {
      type: Number,
      default: 0,
    },
    tierName: {
      type: String,
      default: "Starter",
      trim: true,
    },
    renewalCredits: {
      type: [
        {
          subscriptionAmount: { type: Number, default: 0 },
          commissionAmount: { type: Number, default: 0 },
          paidAt: { type: Date, default: Date.now },
          notes: { type: String, default: "" },
        },
      ],
      default: [],
    },
    payoutStatus: {
      type: String,
      enum: ["NOT_ELIGIBLE", "PENDING_PAYOUT", "PAYOUT_REQUESTED", "PAYOUT_PAID", "CANCELLED"],
      default: "NOT_ELIGIBLE",
      index: true,
    },
    paidAt: {
      type: Date,
      default: null,
    },
    payoutEligibleAt: {
      type: Date,
      default: null,
    },
    payoutRequestedAt: {
      type: Date,
      default: null,
    },
    payoutPaidAt: {
      type: Date,
      default: null,
    },
    payoutTransactionId: {
      type: String,
      default: "",
      trim: true,
    },
    payoutMethod: {
      type: String,
      default: "",
      trim: true,
    },
    payoutNotes: {
      type: String,
      default: "",
      trim: true,
    },
  },
  { timestamps: true }
);

const FreelancerCommission = mongoose.model("FreelancerCommission", freelancerCommissionSchema);

module.exports = { FreelancerCommission };
