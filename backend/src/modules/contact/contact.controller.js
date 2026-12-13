const emailService = require("../../shared/services/email.service");

class ContactController {
  async submitInquiry(req, res, next) {
    try {
      await emailService.sendContactInquiryEmail(req.body);
      res.status(200).json({
        success: true,
        message: "Your inquiry has been sent to our team.",
      });
    } catch (error) {
      next(error);
    }
  }
}

module.exports = new ContactController();
