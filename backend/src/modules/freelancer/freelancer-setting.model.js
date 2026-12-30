const mongoose = require("mongoose");

const freelancerSettingSchema = new mongoose.Schema(
  {
    isProgramActive: {
      type: Boolean,
      default: true,
    },
    commissionType: {
      type: String,
      enum: ["FLAT", "PERCENTAGE"],
      default: "FLAT",
    },
    commissionValue: {
      type: Number,
      default: 1000, // Default ₹1,000 per paid society (or % when PERCENTAGE)
      min: 0,
    },
    societyDiscountType: {
      type: String,
      enum: ["FLAT", "PERCENTAGE"],
      default: "FLAT",
    },
    societyDiscountValue: {
      type: Number,
      default: 500, // Default ₹500 onboarding discount for societies referred by freelancers
      min: 0,
    },
    payoutHoldDays: {
      type: Number,
      default: 7,
      min: 0,
      max: 90,
    },
    renewalCommissionPercent: {
      type: Number,
      default: 0,
      min: 0,
      max: 50,
    },
    silverMinPaid: { type: Number, default: 3, min: 1 },
    silverBonus: { type: Number, default: 250, min: 0 },
    goldMinPaid: { type: Number, default: 10, min: 2 },
    goldBonus: { type: Number, default: 500, min: 0 },
    platinumMinPaid: { type: Number, default: 25, min: 3 },
    platinumBonus: { type: Number, default: 1000, min: 0 },
  },
  { timestamps: true }
);

const FreelancerSetting = mongoose.model("FreelancerSetting", freelancerSettingSchema);

module.exports = { FreelancerSetting };
