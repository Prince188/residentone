const mongoose = require("mongoose");
const bcrypt = require("bcryptjs");
const argon2 = require("argon2");
const { ACCOUNT_ROLES, DEFAULT_ACCOUNT_ROLE } = require("../../shared/types");

const ARGON2_OPTIONS = {
  type: argon2.argon2id,
  memoryCost: 19456, // 19 MiB (OWASP recommended minimum for interactive logins)
  timeCost: 2,
  parallelism: 1,
};

const userSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: [true, "Name is required"],
      trim: true,
      maxlength: [100, "Name cannot exceed 100 characters"],
    },
    email: {
      type: String,
      unique: true,
      sparse: true,
      lowercase: true,
      trim: true,
      set: (value) => {
        const normalized = typeof value === "string" ? value.trim().toLowerCase() : "";
        return normalized || undefined;
      },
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
    occupation: {
      type: String,
      trim: true,
      maxlength: [100, "Occupation cannot exceed 100 characters"],
      default: "",
    },
    avatarUrl: {
      type: String,
      default: null,
    },
    familyMembers: {
      type: Number,
      min: [0, "Family members cannot be negative"],
      max: [50, "Family members cannot exceed 50"],
      default: null,
    },
    vehicles: {
      type: [String],
      default: [],
    },
    role: {
      type: [String],
      enum: ACCOUNT_ROLES,
      default: [DEFAULT_ACCOUNT_ROLE],
    },
    isActive: {
      type: Boolean,
      default: true,
    },
    pushToken: {
      type: String,
      default: null,
    },
    pushTokens: {
      type: [String],
      default: [],
    },
    referralCode: {
      type: String,
      unique: true,
      sparse: true,
      uppercase: true,
      trim: true,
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
    passwordResetTokenHash: {
      type: String,
      default: null,
      select: false,
    },
    passwordResetExpiresAt: {
      type: Date,
      default: null,
      select: false,
    },
    requiresPasswordChange: {
      type: Boolean,
      default: false,
    },
    privacyConsent: {
      consentGiven: { type: Boolean, default: true },
      consentTimestamp: { type: Date, default: Date.now },
      policyVersion: { type: String, default: "2.1.0" },
    },
    privacySettings: {
      hidePhoneInDirectory: { type: Boolean, default: false },
      hideEmailInDirectory: { type: Boolean, default: false },
    },
    dateOfBirth: {
      type: String,
      default: null,
      trim: true,
    },
    dobMonth: {
      type: Number,
      min: 1,
      max: 12,
      default: null,
    },
    dobDay: {
      type: Number,
      min: 1,
      max: 31,
      default: null,
    },
    lastBirthdayNotifiedYear: {
      type: Number,
      default: null,
    },
  },
  { timestamps: true }
);

userSchema.index({ dobMonth: 1, dobDay: 1, isActive: 1 });

const crypto = require("crypto");

userSchema.pre("save", async function () {
  if (!this.referralCode) {
    this.referralCode = "REF-" + crypto.randomBytes(3).toString("hex").toUpperCase();
  }
  if (!this.isModified("passwordHash")) return;
  if (typeof this.passwordHash === "string" && this.passwordHash.startsWith("$argon2")) {
    return;
  }
  this.passwordHash = await argon2.hash(this.passwordHash, ARGON2_OPTIONS);
});

userSchema.methods.comparePassword = async function (candidatePassword) {
  if (!this.passwordHash || !candidatePassword) return false;
  if (this.passwordHash.startsWith("$argon2")) {
    try {
      return await argon2.verify(this.passwordHash, candidatePassword);
    } catch (_) {
      return false;
    }
  }
  return bcrypt.compare(candidatePassword, this.passwordHash);
};

userSchema.methods.needsPasswordRehash = function () {
  return typeof this.passwordHash === "string" && !this.passwordHash.startsWith("$argon2id$");
};

userSchema.methods.isLocked = function () {
  return Boolean(this.lockUntil && this.lockUntil > new Date());
};

const User = mongoose.model("User", userSchema);

module.exports = { User };
