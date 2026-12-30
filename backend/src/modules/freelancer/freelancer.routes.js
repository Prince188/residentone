const express = require("express");
const freelancerController = require("./freelancer.controller");
const { authenticate, requirePlatformAdmin } = require("../../middlewares/auth.middleware");
const { authenticateFreelancer } = require("./freelancer.middleware");
const { validate } = require("../../middlewares/validate.middleware");
const {
  registerSchema,
  loginSchema,
  refreshSchema,
  updateProfileSchema,
  validateCodeSchema,
  trackEventSchema,
  requestPayoutSchema,
  markPayoutPaidSchema,
  updateSettingsSchema,
  updateFreelancerAdminSchema,
} = require("./freelancer.validation");

const router = express.Router();

// Public freelancer auth & code validation
router.post("/register", validate(registerSchema), freelancerController.register);
router.post("/login", validate(loginSchema), freelancerController.login);
router.post("/refresh", validate(refreshSchema), freelancerController.refresh);
router.post("/validate-code", validate(validateCodeSchema), freelancerController.validateCode);
router.post("/track-event", validate(trackEventSchema), freelancerController.trackEvent);

// Authenticated freelancer portal routes
router.get("/me", authenticateFreelancer, freelancerController.getMyDashboard);
router.patch(
  "/me",
  authenticateFreelancer,
  validate(updateProfileSchema),
  freelancerController.updateMyProfile
);
router.post(
  "/request-payout",
  authenticateFreelancer,
  validate(requestPayoutSchema),
  freelancerController.requestPayout
);

// Super Admin management routes
router.get("/admin/list", authenticate, requirePlatformAdmin, freelancerController.getAdminFreelancers);
router.get("/admin/commissions", authenticate, requirePlatformAdmin, freelancerController.getAdminCommissions);
router.patch(
  "/admin/commissions/:id/mark-paid",
  authenticate,
  requirePlatformAdmin,
  validate(markPayoutPaidSchema),
  freelancerController.markPayoutPaidAdmin
);
router.patch(
  "/admin/:id/status",
  authenticate,
  requirePlatformAdmin,
  validate(updateFreelancerAdminSchema),
  freelancerController.updateFreelancerAdmin
);
router.get("/admin/settings", authenticate, requirePlatformAdmin, freelancerController.getSettings);
router.put(
  "/admin/settings",
  authenticate,
  requirePlatformAdmin,
  validate(updateSettingsSchema),
  freelancerController.updateSettings
);

module.exports = router;
