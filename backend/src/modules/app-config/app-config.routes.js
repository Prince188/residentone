const express = require("express");
const multer = require("multer");
const router = express.Router();
const appConfigController = require("./app-config.controller");
const { authenticate, requirePlatformAdmin } = require("../../middlewares/auth.middleware");
const { uploadBuffer } = require("../../shared/utils/cloudinary");
const { AppError } = require("../../shared/utils/errors");

const memoryUpload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 5 * 1024 * 1024 },
  fileFilter: (_req, file, cb) => {
    if (file.mimetype && file.mimetype.startsWith("image/")) {
      cb(null, true);
    } else {
      cb(new AppError("Only image files are allowed", 400), false);
    }
  },
});

// Mobile public / app startup sync endpoint
router.get("/mobile", appConfigController.getMobileConfig);

// Super Admin endpoints (Web Dashboard only)
router.get("/admin", authenticate, requirePlatformAdmin, appConfigController.getAdminConfig);
router.patch("/launcher-icon", authenticate, requirePlatformAdmin, appConfigController.updateLauncherIcon);
router.patch("/daily-thought", authenticate, requirePlatformAdmin, appConfigController.updateDailyThought);
router.post("/daily-thought/library", authenticate, requirePlatformAdmin, appConfigController.addLibraryThought);
router.patch("/daily-thought/library/:itemId", authenticate, requirePlatformAdmin, appConfigController.updateLibraryThought);
router.delete("/daily-thought/library/:itemId", authenticate, requirePlatformAdmin, appConfigController.deleteLibraryThought);
router.post("/daily-thought/library/reset", authenticate, requirePlatformAdmin, appConfigController.resetLibraryThoughts);
router.patch("/home-ads", authenticate, requirePlatformAdmin, appConfigController.updateHomeAds);

router.post(
  "/home-ads/upload-image",
  authenticate,
  requirePlatformAdmin,
  memoryUpload.single("image"),
  async (req, res, next) => {
    try {
      const file = req.file;
      if (!file || !file.buffer) {
        throw new AppError("Please select a valid image file to upload.", 400);
      }

      const result = await uploadBuffer(file.buffer, {
        folder: "residentone/app-config/ads",
        originalName: file.originalname,
        allowedCategories: ["image"],
        maxSizeBytes: 5 * 1024 * 1024,
      });

      res.json({
        success: true,
        data: {
          url: result.secure_url || result.url,
          publicId: result.public_id,
        },
      });
    } catch (error) {
      next(error);
    }
  }
);

router.use((err, _req, _res, next) => {
  if (err instanceof multer.MulterError) {
    if (err.code === "LIMIT_FILE_SIZE") {
      return next(new AppError("Ad image size must be 5 MB or less.", 400));
    }
    return next(new AppError(err.message, 400));
  }
  return next(err);
});

module.exports = router;
