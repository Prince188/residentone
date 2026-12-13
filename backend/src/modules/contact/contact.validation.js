const { z } = require("zod");

const contactInquirySchema = z.object({
  name: z
    .string()
    .trim()
    .min(1, "Full name is required")
    .max(100, "Full name cannot exceed 100 characters"),
  email: z
    .string()
    .trim()
    .email("Please enter a valid email address")
    .max(150, "Email cannot exceed 150 characters"),
  phone: z
    .string()
    .trim()
    .max(30, "Phone number cannot exceed 30 characters")
    .optional()
    .default(""),
  societyName: z
    .string()
    .trim()
    .max(150, "Society name cannot exceed 150 characters")
    .optional()
    .default(""),
  subject: z
    .string()
    .trim()
    .min(1, "Please select an inquiry topic")
    .max(150, "Subject cannot exceed 150 characters"),
  message: z
    .string()
    .trim()
    .min(5, "Please enter a brief message (at least 5 characters)")
    .max(3000, "Message cannot exceed 3000 characters"),
});

module.exports = { contactInquirySchema };
