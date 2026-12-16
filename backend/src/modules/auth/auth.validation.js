const { z } = require("zod");

const registerSchema = z.object({
  name: z.string().min(1, "Name is required").max(100),
  email: z.string().email("Invalid email address"),
  phone: z.string().min(1, "Phone number is required"),
  password: z
    .string()
    .min(8, "Password must be at least 8 characters")
    .max(100, "Password cannot exceed 100 characters"),
  dateOfBirth: z.string().trim().optional().nullable(),
});

const loginSchema = z.object({
  identifier: z.string().trim().min(1, "Email or phone number is required"),
  password: z.string().min(1, "Password is required"),
});

const refreshSchema = z.object({
  refreshToken: z.string().min(1, "Refresh token is required"),
});

const sendResetLinkSchema = z
  .object({
    phone: z.string().trim().optional(),
    identifier: z.string().trim().optional(),
  })
  .refine(
    (data) => {
      const digits = String(data.phone || data.identifier || "").replace(/\D/g, "");
      return digits.length >= 10;
    },
    { message: "Please enter a valid 10-digit mobile number" }
  );

const resetPasswordWithLinkSchema = z.object({
  token: z.string().trim().min(16, "Invalid or missing reset token"),
  newPassword: z
    .string()
    .min(8, "Password must be at least 8 characters")
    .max(100, "Password cannot exceed 100 characters"),
});

module.exports = {
  registerSchema,
  loginSchema,
  refreshSchema,
  sendResetLinkSchema,
  resetPasswordWithLinkSchema,
};
