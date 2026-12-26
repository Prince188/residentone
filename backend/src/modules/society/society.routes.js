const express = require("express");
const societyController = require("./society.controller");
const {
  authenticate,
  requirePlatformAdmin,
  requireRole,
} = require("../../middlewares/auth.middleware");
const { resolveSocietyContext } = require("../../middlewares/society.context.middleware");
const { validate } = require("../../middlewares/validate.middleware");
const {
  publicRegistrationSchema,
  manualCreateSchema,
  updateSocietySchema,
  rejectSocietySchema,
  updatePermissionsSchema,
  paySubscriptionSchema,
  extendSubscriptionSchema,
} = require("./society.validation");
const multer = require("multer");
const { uploadBuffer, uploadBase64 } = require("../../shared/utils/cloudinary");
const { AppError } = require("../../shared/utils/errors");

const router = express.Router();

const memoryUpload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 5 * 1024 * 1024 },
  fileFilter: (req, file, cb) => {
    if (file.mimetype && file.mimetype.startsWith("image/")) {
      cb(null, true);
    } else {
      cb(new AppError("Only image files are allowed", 400), false);
    }
  },
});

// Upload society logo directly to Cloudinary (accessible publicly or by admins)
router.post(
  "/upload-logo",
  memoryUpload.single("image"),
  async (req, res, next) => {
    try {
      const file = req.file;
      const base64Data = req.body?.image || req.body?.base64;
      const folder = "residentone/societies/logos";

      if (base64Data && typeof base64Data === "string") {
        let formatted = base64Data.trim();
        if (!formatted.startsWith("data:image")) {
          formatted = `data:image/png;base64,${formatted}`;
        }
        const result = await uploadBase64(formatted, { folder });
        return res.json({
          success: true,
          data: {
            url: result.secure_url || result.url,
            publicId: result.public_id,
          },
        });
      }

      if (file && file.buffer) {
        const result = await uploadBuffer(file.buffer, {
          folder,
          originalName: file.originalname,
          allowedCategories: ["image"],
          maxSizeBytes: 5 * 1024 * 1024,
        });
        return res.json({
          success: true,
          data: {
            url: result.secure_url || result.url,
            publicId: result.public_id,
          },
        });
      }

      throw new AppError("No valid image file or image data provided", 400);
    } catch (error) {
      next(error);
    }
  }
);

router.get(
  "/permissions",
  authenticate,
  resolveSocietyContext,
  requireRole("super_admin", "society_admin", "manager", "treasurer", "accountant", "helpdesk_manager", "auditor", "committee_member", "owner", "tenant"),
  (req, res, next) => societyController.getPermissions(req, res, next)
);
router.get(
  "/me",
  authenticate,
  resolveSocietyContext,
  (req, res, next) => societyController.getMySociety(req, res, next)
);
router.get(
  "/me/bank-status",
  authenticate,
  resolveSocietyContext,
  (req, res, next) => societyController.getMyBankStatus(req, res, next)
);
router.post(
  "/me/bank-status/refresh",
  authenticate,
  resolveSocietyContext,
  (req, res, next) => societyController.refreshMyBankStatus(req, res, next)
);
router.patch(
  "/me",
  authenticate,
  resolveSocietyContext,
  (req, res, next) => societyController.updateMySociety(req, res, next)
);

router.get(
  "/emergency-contacts",
  authenticate,
  resolveSocietyContext,
  (req, res, next) => societyController.getEmergencyContacts(req, res, next)
);
router.patch(
  "/emergency-contacts",
  authenticate,
  resolveSocietyContext,
  requireRole("super_admin", "society_admin", "manager", "wing_admin", "committee_member"),
  (req, res, next) => societyController.updateEmergencyContacts(req, res, next)
);
router.get(
  "/:id/emergency-contacts",
  authenticate,
  (req, res, next) => societyController.getEmergencyContacts(req, res, next)
);
router.patch(
  "/:id/emergency-contacts",
  authenticate,
  requireRole("super_admin", "society_admin", "manager", "wing_admin", "committee_member"),
  (req, res, next) => societyController.updateEmergencyContacts(req, res, next)
);

router.put(
  "/permissions",
  authenticate,
  resolveSocietyContext,
  requireRole("super_admin", "society_admin"),
  validate(updatePermissionsSchema),
  (req, res, next) => societyController.updatePermissions(req, res, next)
);

router.post(
  "/register",
  validate(publicRegistrationSchema),
  (req, res, next) => societyController.registerPublic(req, res, next)
);

router.get("/", authenticate, requirePlatformAdmin, (req, res, next) =>
  societyController.list(req, res, next)
);
router.get("/stats", authenticate, requirePlatformAdmin, (req, res, next) =>
  societyController.stats(req, res, next)
);
router.get("/maintenance-analytics", authenticate, requirePlatformAdmin, (req, res, next) =>
  societyController.getMaintenanceAnalytics(req, res, next)
);
router.get("/collections-analytics", authenticate, requirePlatformAdmin, (req, res, next) =>
  societyController.getCollectionsAnalytics(req, res, next)
);
router.get("/analytics", authenticate, requirePlatformAdmin, (req, res, next) =>
  societyController.historicalAnalytics(req, res, next)
);
router.post(
  "/",
  authenticate,
  requirePlatformAdmin,
  validate(manualCreateSchema),
  (req, res, next) => societyController.adminCreate(req, res, next)
);

router.patch(
  "/:id/approve",
  authenticate,
  requirePlatformAdmin,
  (req, res, next) => societyController.approve(req, res, next)
);
router.patch(
  "/:id/reject",
  authenticate,
  requirePlatformAdmin,
  validate(rejectSocietySchema),
  (req, res, next) => societyController.reject(req, res, next)
);
router.patch(
  "/:id/suspend",
  authenticate,
  requirePlatformAdmin,
  (req, res, next) => societyController.suspend(req, res, next)
);
router.patch(
  "/:id/activate",
  authenticate,
  requirePlatformAdmin,
  (req, res, next) => societyController.activate(req, res, next)
);
router.patch(
  "/:id/archive",
  authenticate,
  requirePlatformAdmin,
  (req, res, next) => societyController.archive(req, res, next)
);
router.patch(
  "/:id/unarchive",
  authenticate,
  requirePlatformAdmin,
  (req, res, next) => societyController.unarchive(req, res, next)
);

router.get("/:id", authenticate, (req, res, next) =>
  societyController.getById(req, res, next)
);
router.post(
  "/:id/subscription/order",
  authenticate,
  (req, res, next) => societyController.createSubscriptionOrder(req, res, next)
);
router.post(
  "/:id/pay-subscription",
  authenticate,
  validate(paySubscriptionSchema),
  (req, res, next) => societyController.paySubscription(req, res, next)
);
router.post(
  "/:id/extend-subscription",
  authenticate,
  requirePlatformAdmin,
  validate(extendSubscriptionSchema),
  (req, res, next) => societyController.extendSubscription(req, res, next)
);
router.patch(
  "/:id",
  authenticate,
  requirePlatformAdmin,
  validate(updateSocietySchema),
  (req, res, next) => societyController.update(req, res, next)
);
router.delete("/:id/permanent", authenticate, requirePlatformAdmin, (req, res, next) =>
  societyController.permanentDelete(req, res, next)
);
router.delete("/:id", authenticate, requirePlatformAdmin, (req, res, next) =>
  societyController.archive(req, res, next)
);

module.exports = router;
