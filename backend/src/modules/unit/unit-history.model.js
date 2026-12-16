const mongoose = require("mongoose");
const { tenantPlugin } = require("../../shared/plugins/tenant.plugin");

const unitHistorySchema = new mongoose.Schema(
  {
    unitId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Unit",
      required: true,
      index: true,
    },
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
      index: true,
    },
    userName: {
      type: String,
      required: true,
      trim: true,
    },
    userPhone: {
      type: String,
      default: "",
      trim: true,
    },
    residentType: {
      type: String,
      enum: ["owner", "tenant"],
      required: true,
    },
    assignedAt: {
      type: Date,
      required: true,
      default: Date.now,
      index: true,
    },
    unassignedAt: {
      type: Date,
      default: null,
      index: true,
    },
    assignedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      default: null,
    },
    unassignedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      default: null,
    },
  },
  { timestamps: true }
);

unitHistorySchema.index({ societyId: 1, unitId: 1, assignedAt: -1 });
unitHistorySchema.index({ societyId: 1, userId: 1, unassignedAt: 1 });
unitHistorySchema.index({ unitId: 1, residentType: 1, unassignedAt: 1 });

tenantPlugin(unitHistorySchema);

const UnitHistory = mongoose.model("UnitHistory", unitHistorySchema);

module.exports = { UnitHistory };
