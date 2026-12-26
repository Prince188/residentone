const express = require("express");
const authController = require("./auth.controller");
const { validate } = require("../../middlewares/validate.middleware");
const {
  registerSchema,
  loginSchema,
  refreshSchema,
  sendResetLinkSchema,
  resetPasswordWithLinkSchema,
} = require("./auth.validation");
const {
  authLimiter,
  otpSendLimiter,
  otpVerifyLimiter,
} = require("../../middlewares/security.middleware");

const { authenticate } = require("../../middlewares/auth.middleware");

const router = express.Router();

router.post("/register", authLimiter, validate(registerSchema), (req, res, next) => authController.register(req, res, next));
router.post("/login", authLimiter, validate(loginSchema), (req, res, next) => authController.login(req, res, next));
router.post("/refresh", (req, res, next) => authController.refresh(req, res, next));
router.post("/logout", (req, res) => authController.logout(req, res));
router.post("/logout-all", authenticate, (req, res, next) => authController.logoutAll(req, res, next));
router.post("/set-initial-password", authenticate, (req, res, next) => authController.setInitialPassword(req, res, next));

// Forgot Password via Email Reset Link (Resend)
router.post("/forgot-password/send-link", otpSendLimiter, validate(sendResetLinkSchema), (req, res, next) => authController.sendForgotPasswordLink(req, res, next));
router.get("/forgot-password/verify-link", (req, res, next) => authController.verifyForgotPasswordLink(req, res, next));
router.post("/forgot-password/reset-link", authLimiter, validate(resetPasswordWithLinkSchema), (req, res, next) => authController.resetPasswordWithEmailLink(req, res, next));

// Forgot Password via Mobile Number / Email OTP
router.post("/forgot-password/send-otp", otpSendLimiter, (req, res, next) => authController.sendForgotOtp(req, res, next));
router.post("/forgot-password/verify-otp", otpVerifyLimiter, (req, res, next) => authController.verifyForgotOtp(req, res, next));
router.post("/forgot-password/reset", authLimiter, (req, res, next) => authController.resetPassword(req, res, next));

// Legacy single-call forgot password (backward compatibility)
router.post("/forgot-password", authLimiter, (req, res, next) => authController.forgotPassword(req, res, next));

module.exports = router;
