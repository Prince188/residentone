const { z } = require("zod");

const updateProfileSchema = z.object({
  name: z.string().min(1).max(100).optional(),
  email: z.string().email().optional(),
  phone: z.string().min(1).optional(),
  occupation: z.string().max(100).optional(),
  avatarUrl: z.string().optional().nullable(),
  familyMembers: z.coerce.number().int().min(0).max(50).optional().nullable(),
  vehicles: z.array(z.string().trim()).optional(),
  privacySettings: z
    .object({
      hidePhoneInDirectory: z.boolean().optional(),
      hideEmailInDirectory: z.boolean().optional(),
    })
    .optional(),
  dateOfBirth: z.string().trim().optional().nullable(),
});

const changePasswordSchema = z.object({
  currentPassword: z.string().min(1, "Current password is required"),
  newPassword: z.string().min(6, "New password must be at least 6 characters").max(100),
});

module.exports = { updateProfileSchema, changePasswordSchema };
