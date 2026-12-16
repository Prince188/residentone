const mongoose = require("mongoose");
const { tenantPlugin } = require("../../shared/plugins/tenant.plugin");
const { RESIDENT_SNAPSHOT_SCHEMA_FIELDS } = require("../../shared/utils/resident-snapshot");

const donationSchema = new mongoose.Schema(
  {
    unitId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Unit",
      required: true,
      index: true,
    },
    ...RESIDENT_SNAPSHOT_SCHEMA_FIELDS,
    amount: {
      type: Number,
      required: [true, "Amount is required"],
      min: [1, "Amount must be at least ₹1"],
      max: [1000000, "Amount too large"],
    },
    purpose: {
      type: String,
      required: [true, "Purpose is required"],
      trim: true,
      minlength: [3, "Purpose must be at least 3 characters"],
      maxlength: [500, "Purpose cannot exceed 500 characters"],
    },
    event: {
      type: String,
      trim: true,
      maxlength: [100, "Event cannot exceed 100 characters"],
      default: "",
    },
    collectedAt: {
      type: Date,
      required: [true, "Collected date is required"],
      index: true,
    },
    receiptNo: {
      type: String,
      required: true,
      trim: true,
      index: true,
    },
    collectedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },
    collectedByName: {
      type: String,
      default: null,
      trim: true,
    },
    collectedByPhone: {
      type: String,
      default: null,
      trim: true,
    },
    collectedByRole: {
      type: String,
      default: null,
      trim: true,
    },
    collectedByHouse: {
      type: String,
      default: null,
      trim: true,
    },
    method: {
      type: String,
      default: "Cash",
    },
    eventId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "SocietyEvent",
      default: null,
      index: true,
    },
    isActive: {
      type: Boolean,
      default: true,
    },
    isReversed: {
      type: Boolean,
      default: false,
    },
    reversedAt: {
      type: Date,
      default: null,
    },
    reversedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      default: null,
    },
    reversedByName: {
      type: String,
      default: null,
      trim: true,
    },
    reversedByPhone: {
      type: String,
      default: null,
      trim: true,
    },
    reversedByRole: {
      type: String,
      default: null,
      trim: true,
    },
    reversalReason: {
      type: String,
      default: null,
      trim: true,
    },
  },
  { timestamps: true }
);

donationSchema.index({ societyId: 1, collectedAt: -1 });
donationSchema.index({ societyId: 1, isReversed: 1, collectedAt: -1 });
donationSchema.index({ societyId: 1, isActive: 1, collectedAt: -1 });
donationSchema.index({ societyId: 1, unitId: 1 });
donationSchema.index({ societyId: 1, receiptNo: 1 }, { unique: true });
donationSchema.index({ societyId: 1, createdAt: -1 });
donationSchema.index({ societyId: 1, residentId: 1, collectedAt: -1 });

tenantPlugin(donationSchema);

const donationCounterSchema = new mongoose.Schema(
  {
    societyId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Society",
      required: true,
      index: true,
    },
    yyyymmdd: {
      type: String,
      required: true,
      index: true,
    },
    seq: {
      type: Number,
      default: 0,
    },
  },
  { timestamps: true }
);

donationCounterSchema.index({ societyId: 1, yyyymmdd: 1 }, { unique: true });

const Donation = mongoose.model("Donation", donationSchema);
const DonationCounter = mongoose.model("DonationCounter", donationCounterSchema);

module.exports = { Donation, DonationCounter };
