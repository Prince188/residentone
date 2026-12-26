const jwt = require("jsonwebtoken");
const crypto = require("crypto");
const argon2 = require("argon2");
const { config } = require("../../config");
const userService = require("../user/user.service");
const { Otp } = require("./otp.model");
const { AppError } = require("../../shared/utils/errors");
const { DEFAULT_ACCOUNT_ROLE } = require("../../shared/types");
const { isPlaceholderEmail } = require("../../shared/utils/email");
const { parseAndValidateDob } = require("../../shared/utils/birthday");
const emailService = require("../../shared/services/email.service");
const logger = require("../../config/logger");

function maskEmailAddress(email) {
  const clean = String(email || "").trim().toLowerCase();
  const [local, domain] = clean.split("@");
  if (!local || !domain) return clean;
  const prefix = local.slice(0, Math.min(2, local.length));
  return `${prefix}***@${domain}`;
}

/** Check whether a password candidate is the user's own phone number. */
const isPhoneNumberPassword = (phone, candidate) => {
  const cleanPhone = String(phone || "").replace(/[^0-9]/g, "");
  const trimmed = String(candidate || "").trim();
  const cleanPass = trimmed.replace(/[^0-9]/g, "");
  return (
    /^[0-9+\-\s()]+$/.test(trimmed) &&
    cleanPhone.length >= 10 &&
    cleanPass.length >= 10 &&
    cleanPhone.slice(-10) === cleanPass.slice(-10)
  );
};

class AuthService {
  generateAccessToken(payload) {
    return jwt.sign(payload, config.jwt.accessSecret, {
      expiresIn: config.jwt.accessExpiry,
    });
  }

  generateRefreshToken(payload, jti = crypto.randomUUID()) {
    return {
      token: jwt.sign({ ...payload, jti }, config.jwt.refreshSecret, {
        expiresIn: config.jwt.refreshExpiry,
      }),
      jti,
    };
  }

  generateTokens(payload, tokenVersion = 0) {
    const tokenPayload = {
      ...payload,
      tokenVersion: typeof tokenVersion === "number" ? tokenVersion : 0,
    };
    const { token: refreshToken, jti } = this.generateRefreshToken(tokenPayload);
    const { cacheSet } = require("../../config/redis");
    if (tokenPayload.userId) {
      cacheSet(`rt:active:${tokenPayload.userId}:${jti}`, { valid: true }, 7 * 24 * 60 * 60).catch(() => {});
    }
    return {
      accessToken: this.generateAccessToken(tokenPayload),
      refreshToken,
    };
  }

  async register(data) {
    const existingEmail = await userService.findByEmail(data.email);
    if (existingEmail) throw new AppError("Email already registered", 409);

    const existingPhone = await userService.findByPhone(data.phone);
    if (existingPhone) throw new AppError("Phone number already registered", 409);

    const { password, dateOfBirth, ...rest } = data;
    const dobFields = dateOfBirth !== undefined ? parseAndValidateDob(dateOfBirth) : {};
    const user = await userService.create({
      ...rest,
      ...dobFields,
      role: [DEFAULT_ACCOUNT_ROLE],
      passwordHash: password,
    });

    const tokens = this.generateTokens({
      userId: user._id.toString(),
      societyId: null,
      role: user.role,
    }, user.tokenVersion || 0);

    const userObj = user.toObject();
    const { passwordHash, ...userWithoutPassword } = userObj;

    return { user: userWithoutPassword, ...tokens };
  }

  async login(identifier, password) {
    const value = String(identifier || "").trim();
    const isEmail = value.includes("@");
    const user = isEmail
      ? await userService.findByEmailWithPassword(value.toLowerCase())
      : await userService.findByPhoneWithPassword(value);

    // If account does not exist, execute dummy Argon2id verification to maintain consistent response timing
    if (!user) {
      await argon2
        .verify(
          "$argon2id$v=19$m=19456,t=2,p=1$c29tZXNhbHR2YWx1ZQ$AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA",
          password || ""
        )
        .catch(() => false);
      throw new AppError("Invalid credentials", 401);
    }

    if (!user.isActive) {
      throw new AppError("This account has been deactivated or disabled. Please contact admin.", 403);
    }

    // Check if account is currently locked out
    if (user.lockUntil && user.lockUntil > new Date()) {
      const remainingSeconds = Math.ceil((user.lockUntil.getTime() - Date.now()) / 1000);
      const remainingMinutes = Math.ceil(remainingSeconds / 60);
      logger.warn(`🛑 Blocked login attempt on locked account ${user._id} (${remainingMinutes}m remaining)`);
      throw new AppError(
        `Account temporarily locked due to multiple failed login attempts. Please try again in ${remainingMinutes} minute${remainingMinutes > 1 ? "s" : ""} or reset your password.`,
        429
      );
    }

    const isPasswordValid = await user.comparePassword(password);
    if (!isPasswordValid) {
      user.failedLoginAttempts = (user.failedLoginAttempts || 0) + 1;

      // Lockout threshold: 5 consecutive failed attempts
      if (user.failedLoginAttempts >= 5) {
        user.lockUntil = new Date(Date.now() + 15 * 60 * 1000); // 15-minute lock
        await user.save();
        logger.warn(`🔒 Account ${user._id} locked for 15 minutes after 5 failed login attempts`);
        throw new AppError(
          "Account temporarily locked for 15 minutes due to multiple failed login attempts. You may reset your password using OTP to unlock immediately.",
          429
        );
      }

      await user.save();
      const attemptsRemaining = 5 - user.failedLoginAttempts;
      throw new AppError(
        `Invalid credentials. ${attemptsRemaining} attempt${attemptsRemaining > 1 ? "s" : ""} remaining before temporary account lockout.`,
        401
      );
    }

    // Transparently upgrade legacy bcrypt hashes to Argon2id on successful login
    if (typeof user.needsPasswordRehash === "function" && user.needsPasswordRehash()) {
      user.passwordHash = password;
      user.failedLoginAttempts = 0;
      user.lockUntil = null;
      await user.save();
    } else if (user.failedLoginAttempts > 0 || user.lockUntil) {
      user.failedLoginAttempts = 0;
      user.lockUntil = null;
      await user.save();
    }

    // Check if user is using their default credentials (phone number or default staff password)
    const isPhonePassword = isPhoneNumberPassword(user.phone, password);
    const isDefaultGuardPassword = String(password || "").trim() === "Guard@123";
    const requiresPasswordChange = Boolean(user.requiresPasswordChange || isPhonePassword || isDefaultGuardPassword);

    if (requiresPasswordChange && !user.requiresPasswordChange) {
      user.requiresPasswordChange = true;
      await user.save();
    }

    const tokens = this.generateTokens({
      userId: user._id.toString(),
      societyId: null,
      role: user.role,
    }, user.tokenVersion || 0);

    const userObj = user.toObject();
    const { passwordHash, ...userWithoutPassword } = userObj;
    userWithoutPassword.requiresPasswordChange = requiresPasswordChange;

    return { user: userWithoutPassword, requiresPasswordChange, ...tokens };
  }

  async refreshTokens(refreshToken) {
    try {
      const decoded = jwt.verify(refreshToken, config.jwt.refreshSecret);
      const { cacheGet, cacheSet, cacheDel, cacheDelByPrefix } = require("../../config/redis");

      // Refresh-token reuse detection: if a rotated token jti is replayed, revoke all user sessions
      if (decoded.jti && decoded.userId) {
        const usedKey = `rt:used:${decoded.jti}`;
        const activeKey = `rt:active:${decoded.userId}:${decoded.jti}`;
        const alreadyUsed = await cacheGet(usedKey);
        if (alreadyUsed) {
          logger.warn({ userId: decoded.userId, jti: decoded.jti }, "Refresh token reuse detected; revoking all sessions");
          const { User } = require("../user/user.model");
          await User.updateOne({ _id: decoded.userId }, { $inc: { tokenVersion: 1 } }).catch(() => {});
          await cacheDelByPrefix(`rt:active:${decoded.userId}:`);
          const { invalidateUserSecurityCache } = require("../../middlewares/auth.middleware");
          invalidateUserSecurityCache(decoded.userId);
          throw new AppError("Security alert: session reuse detected. Please log in again.", 401);
        }
        await cacheSet(usedKey, { rotatedAt: Date.now() }, 7 * 24 * 60 * 60);
        await cacheDel(activeKey);
      }

      const user = await userService.findById(decoded.userId);
      if (!user || !user.isActive) throw new AppError("Invalid refresh token", 401);

      // Verify tokenVersion on refresh token
      const userTokenVersion = typeof user.tokenVersion === "number" ? user.tokenVersion : 0;
      if (decoded.tokenVersion !== undefined && decoded.tokenVersion !== userTokenVersion) {
        throw new AppError("Session has expired or was revoked. Please log in again.", 401);
      }

      const tokens = this.generateTokens({
        userId: decoded.userId,
        societyId: decoded.societyId,
        role: user.role,
      }, userTokenVersion);

      return tokens;
    } catch (error) {
      if (error instanceof AppError) throw error;
      throw new AppError("Invalid refresh token", 401);
    }
  }

  async revokeRefreshToken(refreshToken) {
    if (!refreshToken) return;
    try {
      const decoded = jwt.verify(refreshToken, config.jwt.refreshSecret);
      if (decoded?.jti && decoded?.userId) {
        const { cacheDel, cacheSet } = require("../../config/redis");
        await cacheDel(`rt:active:${decoded.userId}:${decoded.jti}`);
        await cacheSet(`rt:used:${decoded.jti}`, { revokedAt: Date.now() }, 7 * 24 * 60 * 60);
      }
    } catch (_) {}
  }

  async revokeAllSessions(userId) {
    if (!userId) return;
    const { User } = require("../user/user.model");
    const { cacheDelByPrefix } = require("../../config/redis");
    const { invalidateUserSecurityCache } = require("../../middlewares/auth.middleware");
    await User.updateOne({ _id: userId }, { $inc: { tokenVersion: 1 } });
    await cacheDelByPrefix(`rt:active:${String(userId)}:`);
    invalidateUserSecurityCache(userId);
  }

  /**
   * 1. Send OTP for password recovery
   */
  async sendForgotOtp(identifier) {
    const raw = String(identifier || "").trim();
    if (!raw) throw new AppError("Mobile number or email is required", 400);

    const isEmail = raw.includes("@");
    const normalized = isEmail ? raw.toLowerCase() : raw.replace(/[^0-9]/g, "");

    const user = isEmail
      ? await userService.findByEmail(normalized)
      : await userService.findByPhone(normalized);

    if (!user) {
      throw new AppError("No registered account found with this phone number or email.", 404);
    }
    if (!user.isActive) {
      throw new AppError("This account is inactive or disabled. Please contact admin.", 403);
    }

    // Rate limit: check if an OTP was sent in the last 45 seconds
    const recentOtp = await Otp.findOne({
      identifier: normalized,
      purpose: "FORGOT_PASSWORD",
      createdAt: { $gt: new Date(Date.now() - 45 * 1000) },
    });
    if (recentOtp) {
      throw new AppError("Please wait 45 seconds before requesting another OTP.", 429);
    }

    // Generate cryptographically secure 6-digit OTP (CSPRNG)
    const otpCode = crypto.randomInt(100000, 1000000).toString();

    // Hash OTP with SHA-256 before saving to database (never store plaintext OTPs)
    const hashedOtp = crypto.createHash("sha256").update(otpCode).digest("hex");

    // Delete any old OTPs for this identifier
    await Otp.deleteMany({ identifier: normalized, purpose: "FORGOT_PASSWORD" });

    // Save new OTP valid for 10 minutes
    await Otp.create({
      identifier: normalized,
      otp: hashedOtp,
      purpose: "FORGOT_PASSWORD",
      expiresAt: new Date(Date.now() + 10 * 60 * 1000),
    });

    // Log OTP clearly on backend console for inspection / verification
    logger.info(`🔐 [FORGOT PASSWORD OTP] Sent to ${normalized}: ${otpCode}`);

    // Mask the identifier for client response
    let masked = normalized;
    if (isEmail) {
      const [local, domain] = normalized.split("@");
      masked = `${local.slice(0, 2)}***@${domain}`;
    } else if (normalized.length >= 10) {
      masked = `******${normalized.slice(-4)}`;
    }

    return {
      message: `Verification code sent to ${masked}`,
      identifier: normalized,
      masked,
      // Only expose debugOtp when explicitly enabled in local testing, never in production
      ...(!config.isProduction && process.env.ENABLE_DEBUG_OTP === "true" ? { debugOtp: otpCode } : {}),
    };
  }

  /**
   * 2. Verify OTP for password recovery and issue a temporary reset token
   */
  async verifyForgotOtp(identifier, otp) {
    const raw = String(identifier || "").trim();
    const cleanOtp = String(otp || "").trim();

    if (!raw) throw new AppError("Mobile number or email is required", 400);
    if (!cleanOtp) throw new AppError("Please enter the 6-digit OTP code", 400);

    const isEmail = raw.includes("@");
    const normalized = isEmail ? raw.toLowerCase() : raw.replace(/[^0-9]/g, "");

    const otpDoc = await Otp.findOne({
      identifier: normalized,
      purpose: "FORGOT_PASSWORD",
    }).sort({ createdAt: -1 });

    if (!otpDoc || otpDoc.expiresAt < new Date()) {
      throw new AppError("OTP has expired or is invalid. Please request a new code.", 400);
    }

    if (otpDoc.attempts >= 5) {
      await Otp.deleteOne({ _id: otpDoc._id });
      throw new AppError("Too many incorrect attempts. Please request a new OTP.", 429);
    }

    // Hash the incoming OTP to compare against stored SHA-256 hash
    const inputHash = crypto.createHash("sha256").update(cleanOtp).digest("hex");

    // Timing-safe comparison to prevent timing attacks
    let isMatch = false;
    if (typeof otpDoc.otp === "string" && otpDoc.otp.length === 64) {
      isMatch = crypto.timingSafeEqual(
        Buffer.from(otpDoc.otp, "hex"),
        Buffer.from(inputHash, "hex")
      );
    } else {
      // Backward compatibility fallback for any unexpired legacy plaintext OTP
      isMatch = otpDoc.otp === cleanOtp;
    }

    if (!isMatch) {
      otpDoc.attempts += 1;
      await otpDoc.save();
      throw new AppError("Invalid OTP code. Please enter the correct 6-digit code.", 400);
    }

    otpDoc.verified = true;
    await otpDoc.save();

    const user = isEmail
      ? await userService.findByEmail(normalized)
      : await userService.findByPhone(normalized);

    if (!user) throw new AppError("User account not found", 404);

    // Issue a 15-minute reset token
    const resetToken = jwt.sign(
      {
        userId: user._id.toString(),
        identifier: normalized,
        purpose: "PASSWORD_RESET",
      },
      config.jwt.accessSecret,
      { expiresIn: "15m" }
    );

    return {
      message: "OTP verified successfully. You may now reset your password.",
      resetToken,
    };
  }

  /**
   * 3. Reset password using the verified resetToken or Firebase verification token
   */
  async resetPasswordWithToken({ resetToken, firebaseToken, identifier, newPassword }) {
    if (!newPassword || newPassword.length < 8) {
      throw new AppError("Password must be at least 8 characters long", 400);
    }

    let targetUserId = null;
    let targetIdentifier = null;

    if (firebaseToken) {
      // Decode Firebase ID token to verify phone number
      const decodedFirebase = jwt.decode(firebaseToken);
      if (
        !decodedFirebase ||
        decodedFirebase.aud !== "residentone-7d9d3" ||
        (decodedFirebase.exp && decodedFirebase.exp < Date.now() / 1000)
      ) {
        throw new AppError("Firebase verification session is invalid or has expired.", 401);
      }

      const phoneInToken = (decodedFirebase.phone_number || "").replace(/[^0-9]/g, "");
      const inputPhone = String(identifier || "").replace(/[^0-9]/g, "");

      if (!phoneInToken || !inputPhone.endsWith(phoneInToken.slice(-10))) {
        throw new AppError("Verified phone number does not match requested account.", 400);
      }

      const user = await userService.findByPhone(inputPhone.slice(-10));
      if (!user) throw new AppError("User account not found for this phone number.", 404);
      targetUserId = user._id;
      targetIdentifier = inputPhone.slice(-10);
    } else if (resetToken) {
      let decoded;
      try {
        decoded = jwt.verify(resetToken, config.jwt.accessSecret);
      } catch (err) {
        throw new AppError("Reset session has expired or is invalid. Please restart the OTP process.", 401);
      }

      if (decoded.purpose !== "PASSWORD_RESET" || !decoded.userId) {
        throw new AppError("Invalid reset token", 401);
      }

      targetUserId = decoded.userId;
      targetIdentifier = decoded.identifier;
    } else {
      throw new AppError("Verification token is required to reset password.", 400);
    }

    const user = await userService.findById(targetUserId);
    if (!user) throw new AppError("User account not found", 404);
    if (!user.isActive) throw new AppError("Account is inactive or disabled", 403);

    user.passwordHash = newPassword;
    user.tokenVersion = (user.tokenVersion || 0) + 1;
    user.requiresPasswordChange = false;
    user.failedLoginAttempts = 0;
    user.lockUntil = null;
    await user.save();

    const { invalidateUserSecurityCache } = require("../../middlewares/auth.middleware");
    invalidateUserSecurityCache(user._id);

    // Clean up all OTP records for this identifier
    if (targetIdentifier) {
      await Otp.deleteMany({ identifier: targetIdentifier });
    }

    logger.info(`✅ Password successfully updated for user ${user._id} (${user.phone || user.email})`);

    return {
      message: "Password updated successfully. Please log in with your new password.",
    };
  }

  /**
   * 4. Legacy single-call forgot password (disabled for security until OTP system is enabled)
   */
  async forgotPassword(identifier, newPassword) {
    throw new AppError(
      "Direct password reset without verification has been disabled for security. Please contact your society administrator.",
      403
    );
  }

  /**
   * 5. Set initial personal password (for residents onboarded with default credentials)
   */
  async setInitialPassword(userId, newPassword) {
    if (!newPassword || String(newPassword).trim().length < 6) {
      throw new AppError("New password must be at least 6 characters long", 400);
    }

    const user = await userService.findById(userId);
    if (!user) throw new AppError("User account not found", 404);
    if (!user.isActive) throw new AppError("Account is inactive or disabled", 403);

    if (isPhoneNumberPassword(user.phone, newPassword)) {
      throw new AppError("New password cannot be your phone number. Please choose a different, secure password.", 400);
    }
    if (String(newPassword).trim() === "Guard@123") {
      throw new AppError("New password cannot be the default staff password.", 400);
    }

    user.passwordHash = newPassword;
    user.requiresPasswordChange = false;
    user.tokenVersion = (user.tokenVersion || 0) + 1;
    user.failedLoginAttempts = 0;
    user.lockUntil = null;
    await user.save();

    const { invalidateUserSecurityCache } = require("../../middlewares/auth.middleware");
    invalidateUserSecurityCache(user._id);

    // Issue updated tokens with the new tokenVersion
    const tokens = this.generateTokens({
      userId: user._id.toString(),
      societyId: null,
      role: user.role,
    }, user.tokenVersion);

    const userObj = user.toObject();
    const { passwordHash, ...userWithoutPassword } = userObj;
    userWithoutPassword.requiresPasswordChange = false;

    return {
      message: "Password updated successfully. Your account is now secure.",
      user: userWithoutPassword,
      requiresPasswordChange: false,
      ...tokens,
    };
  }

  /**
   * 6. Send Password Reset Link via Resend using user's mobile number
   */
  async sendForgotPasswordLink(rawPhone) {
    const cleanDigits = String(rawPhone || "").replace(/\D/g, "");
    if (cleanDigits.length < 10) {
      throw new AppError("Please enter a valid 10-digit mobile number.", 400);
    }
    const digits = cleanDigits.slice(-10);

    const { User } = require("../user/user.model");
    let user = await userService.findByPhone(digits);
    if (!user) {
      user = await User.findOne({ phone: new RegExp(`${digits}$`) });
    }
    if (!user) {
      throw new AppError("No registered account found with this mobile number.", 404);
    }
    if (!user.isActive) {
      throw new AppError("This account is inactive or disabled. Please contact admin.", 403);
    }

    const linkedEmail = String(user.email || "").trim().toLowerCase();
    if (!linkedEmail || isPlaceholderEmail(linkedEmail)) {
      throw new AppError(
        "No email address is linked to this mobile number. Please sign in to update your email or contact your society administrator.",
        400
      );
    }

    const userWithReset = await User.findById(user._id)
      .select("+passwordResetTokenHash +passwordResetExpiresAt")
      .lean();
    const existingExpiry = userWithReset?.passwordResetExpiresAt
      ? new Date(userWithReset.passwordResetExpiresAt).getTime()
      : 0;
    // Enforce 45s cooldown based on 15-minute expiry window
    const cooldownCutoff = Date.now() + (15 * 60 - 45) * 1000;
    if (existingExpiry > cooldownCutoff) {
      throw new AppError("Please wait 45 seconds before requesting another reset link.", 429);
    }

    const rawToken = crypto.randomBytes(32).toString("hex");
    const tokenHash = crypto.createHash("sha256").update(rawToken).digest("hex");
    const expiresAt = new Date(Date.now() + 15 * 60 * 1000);

    await User.updateOne(
      { _id: user._id },
      {
        $set: {
          passwordResetTokenHash: tokenHash,
          passwordResetExpiresAt: expiresAt,
        },
      }
    );

    const resetUrl = `${config.appUrl}/reset-password?token=${rawToken}`;
    try {
      await emailService.sendPasswordResetEmail({
        toEmail: linkedEmail,
        name: user.name,
        resetUrl,
        expiresMinutes: 15,
      });
    } catch (err) {
      // Clear token on delivery failure so user is not blocked from retrying
      await User.updateOne(
        { _id: user._id },
        {
          $set: {
            passwordResetTokenHash: null,
            passwordResetExpiresAt: null,
          },
        }
      ).catch(() => {});
      throw err;
    }

    const maskedEmail = maskEmailAddress(linkedEmail);
    return {
      message: `Password reset link sent to ${maskedEmail}`,
      maskedEmail,
      expiresInMinutes: 15,
    };
  }

  /**
   * 7. Verify Password Reset Link token before displaying password form
   */
  async verifyForgotPasswordLink(rawToken) {
    const cleanToken = String(rawToken || "").trim();
    if (!cleanToken) {
      throw new AppError("Reset token is missing or invalid.", 400);
    }

    const tokenHash = crypto.createHash("sha256").update(cleanToken).digest("hex");
    const { User } = require("../user/user.model");
    const user = await User.findOne({
      passwordResetTokenHash: tokenHash,
      passwordResetExpiresAt: { $gt: new Date() },
    })
      .select("name email isActive")
      .lean();

    if (!user) {
      throw new AppError("This password reset link is invalid or has expired.", 400);
    }
    if (!user.isActive) {
      throw new AppError("This account is inactive or disabled.", 403);
    }

    return {
      valid: true,
      name: user.name,
      maskedEmail: maskEmailAddress(user.email),
    };
  }

  /**
   * 8. Complete Password Reset using single-use email link token
   */
  async resetPasswordWithEmailLink({ token, newPassword }) {
    const cleanToken = String(token || "").trim();
    const cleanPassword = String(newPassword || "");
    if (!cleanToken) {
      throw new AppError("Reset token is missing or invalid.", 400);
    }
    if (!cleanPassword || cleanPassword.length < 8) {
      throw new AppError("Password must be at least 8 characters long.", 400);
    }

    const tokenHash = crypto.createHash("sha256").update(cleanToken).digest("hex");
    const { User } = require("../user/user.model");
    const user = await User.findOne({
      passwordResetTokenHash: tokenHash,
      passwordResetExpiresAt: { $gt: new Date() },
    }).select("+passwordResetTokenHash +passwordResetExpiresAt");

    if (!user) {
      throw new AppError("This password reset link is invalid or has expired.", 400);
    }
    if (!user.isActive) {
      throw new AppError("This account is inactive or disabled.", 403);
    }
    if (isPhoneNumberPassword(user.phone, cleanPassword)) {
      throw new AppError("New password cannot be your mobile number. Please choose a different password.", 400);
    }
    if (cleanPassword.trim() === "Guard@123") {
      throw new AppError("New password cannot be the default staff password.", 400);
    }

    user.passwordHash = cleanPassword;
    user.passwordResetTokenHash = null;
    user.passwordResetExpiresAt = null;
    user.tokenVersion = (user.tokenVersion || 0) + 1;
    user.requiresPasswordChange = false;
    user.failedLoginAttempts = 0;
    user.lockUntil = null;
    await user.save();

    const { invalidateUserSecurityCache } = require("../../middlewares/auth.middleware");
    invalidateUserSecurityCache(user._id);

    logger.info(`Password reset via email link completed for user ${user._id}`);

    return {
      message: "Password updated successfully. Please sign in with your new password.",
    };
  }
}

module.exports = new AuthService();
