const mongoose = require("mongoose");
const { SOCIETY_ROLES } = require("../../shared/types");
const { tenantPlugin } = require("../../shared/plugins/tenant.plugin");

const membershipSchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },
    societyId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Society",
      required: true,
    },
    role: {
      type: String,
      enum: SOCIETY_ROLES,
      required: true,
    },
    additionalRoles: {
      type: [String],
      default: [],
      validate: {
        validator: function (v) {
          return Array.isArray(v) && v.every((r) => SOCIETY_ROLES.includes(r));
        },
        message: "additionalRoles must be valid roles",
      },
    },
    assignedWings: {
      type: [String],
      default: [],
      validate: {
        validator: function (v) {
          return Array.isArray(v) && v.every((w) => typeof w === "string" && /^[A-Z0-9]{1,10}$/.test(w.trim().toUpperCase()));
        },
        message: "assignedWings must be valid wing names",
      },
    },
    isPrimary: {
      type: Boolean,
      default: false,
    },
    units: [
      {
        type: mongoose.Schema.Types.ObjectId,
        ref: "Unit",
      },
    ],
    isActive: {
      type: Boolean,
      default: true,
    },
    joinedAt: {
      type: Date,
      default: Date.now,
    },
    vehicles: {
      type: [String],
      default: undefined,
    },
    familyMembers: {
      type: Number,
      default: undefined,
    },
  },
  { timestamps: true }
);

membershipSchema.index({ userId: 1, societyId: 1 }, { unique: true });
membershipSchema.index({ userId: 1 });
membershipSchema.index({ societyId: 1, isActive: 1, role: 1 });
membershipSchema.index({ societyId: 1, createdAt: -1 });

tenantPlugin(membershipSchema);

const Membership = mongoose.model("Membership", membershipSchema);

module.exports = { Membership };
