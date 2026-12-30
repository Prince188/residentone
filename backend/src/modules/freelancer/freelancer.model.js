const mongoose = require("mongoose");
const argon2 = require("argon2");
const crypto = require("crypto");

const ARGON2_OPTIONS = {
  type: argon2.argon2id,
  memoryCost: 19456,
  timeCost: 2,
  parallelism: 1,
};

/**
 * Separate Freelancer / Affiliate partner account model.
 * Stored in its own collection (`freelancers`) so a person can register as both
 * a Resident/Society Admin in `users` and a Freelancer using the same email/phone.
 */
const freelancerSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: [true, "Full name is required"],
      trim: true,
      maxlength: [100, "Name cannot exceed 100 characters"],
    },
    email: {
      type: String,
      required: [true, "Email is required"],
      unique: true,
      lowercase: true,
      trim: true,
    },
    phone: {
      type: String,
      required: [true, "Phone number is required"],
      unique: true,
      trim: true,
    },
    passwordHash: {
      type: String,
      required: [true, "Password is required"],
      select: false,
    },
    freelancerCode: {
      type: String,
      unique: true,
      uppercase: true,
      trim: true,
    },
    city: {
      type: String,
      trim: true,
      default: "",
      maxlength: [100, "City cannot exceed 100 characters"],
    },
    state: {
      type: String,
      trim: true,
      default: "",
      maxlength: [100, "State cannot exceed 100 characters"],
    },
    occupation: {
      type: String,
      trim: true,
      default: "",
      maxlength: [120, "Occupation cannot exceed 120 characters"],
    },
    upiId: {
      type: String,
      trim: true,
      default: "",
      maxlength: [120, "UPI ID cannot exceed 120 characters"],
    },
    bankDetails: {
      accountHolderName: { type: String, trim: true, default: "" },
      accountNumber: { type: String, trim: true, default: "" },
      ifsc: { type: String, trim: true, uppercase: true, default: "" },
      bankName: { type: String, trim: true, default: "" },
    },
    panNumber: {
      type: String,
      trim: true,
      uppercase: true,
      default: "",
      maxlength: [10, "PAN cannot exceed 10 characters"],
    },
    kycStatus: {
      type: String,
      enum: ["UNVERIFIED", "VERIFIED"],
      default: "UNVERIFIED",
    },
    linkClicks: {
      type: Number,
      default: 0,
      min: 0,
    },
    formOpens: {
      type: Number,
      default: 0,
      min: 0,
    },
    whatsappQuotes: {
      type: Number,
      default: 0,
      min: 0,
    },
    commissionOverrideType: {
      type: String,
      enum: [null, "FLAT", "PERCENTAGE"],
      default: null,
    },
    commissionOverrideValue: {
      type: Number,
      default: null,
      min: 0,
    },
    isActive: {
      type: Boolean,
      default: true,
      index: true,
    },
    tokenVersion: {
      type: Number,
      default: 0,
    },
    failedLoginAttempts: {
      type: Number,
      default: 0,
    },
    lockUntil: {
      type: Date,
      default: null,
    },
  },
  { timestamps: true }
);

freelancerSchema.pre("save", async function () {
  if (!this.freelancerCode) {
    this.freelancerCode = "FL-" + crypto.randomBytes(3).toString("hex").toUpperCase();
  }
  if (!this.isModified("passwordHash")) return;
  if (typeof this.passwordHash === "string" && this.passwordHash.startsWith("$argon2")) {
    return;
  }
  this.passwordHash = await argon2.hash(this.passwordHash, ARGON2_OPTIONS);
});

freelancerSchema.methods.comparePassword = async function (candidatePassword) {
  if (!this.passwordHash || !candidatePassword) return false;
  try {
    return await argon2.verify(this.passwordHash, candidatePassword);
  } catch (_) {
    return false;
  }
};

freelancerSchema.methods.isLocked = function () {
  return Boolean(this.lockUntil && this.lockUntil > new Date());
};

const Freelancer = mongoose.model("Freelancer", freelancerSchema);

module.exports = { Freelancer };
