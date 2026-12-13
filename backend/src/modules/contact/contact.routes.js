const express = require("express");
const contactController = require("./contact.controller");
const { validate } = require("../../middlewares/validate.middleware");
const { contactLimiter } = require("../../middlewares/security.middleware");
const { contactInquirySchema } = require("./contact.validation");

const router = express.Router();

router.post(
  "/",
  contactLimiter,
  validate(contactInquirySchema),
  (req, res, next) => contactController.submitInquiry(req, res, next)
);

module.exports = router;
