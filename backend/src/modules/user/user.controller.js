const userService = require("./user.service");

class UserController {
  async getProfile(req, res, next) {
    try {
      const user = await userService.findById(req.userId);
      if (!user) {
        return res.status(404).json({
          success: false,
          error: { code: "NOT_FOUND", message: "User not found" },
        });
      }
      const userObj = user.toObject ? user.toObject() : { ...user };
      const societyId = req.societyId || req.headers["x-society-id"] || req.query.societyId;
      try {
        const { FamilyMember } = require("../family-member/family-member.model");
        if (societyId) {
          const { Membership } = require("../membership/membership.model");
          const [mem, familyCount] = await Promise.all([
            Membership.findOne({ userId: user._id, societyId }).select("vehicles familyMembers").lean(),
            FamilyMember.countDocuments({ societyId, addedBy: user._id, isActive: true }),
          ]);
          if (mem) {
            if (Array.isArray(mem.vehicles)) {
              userObj.vehicles = mem.vehicles;
            }
            if (familyCount > 0) {
              userObj.familyMembers = familyCount;
            } else if (mem.familyMembers !== undefined && mem.familyMembers !== null) {
              userObj.familyMembers = mem.familyMembers;
            }
          } else {
            userObj.vehicles = [];
            userObj.familyMembers = familyCount;
          }
        } else {
          const familyCount = await FamilyMember.countDocuments({ addedBy: user._id, isActive: true });
          userObj.familyMembers = familyCount;
        }
      } catch (_) {}
      userObj.requiresPasswordChange = Boolean(user.requiresPasswordChange);

      res.json({ success: true, data: userObj });
    } catch (error) {
      next(error);
    }
  }

  async updateProfile(req, res, next) {
    try {
      const { name, email, phone, occupation, avatarUrl, familyMembers, vehicles, dateOfBirth } = req.body;
      const societyId = req.societyId || req.headers["x-society-id"] || req.query.societyId;
      const updateData = {};
      const membershipUpdate = {};
      if (name !== undefined) updateData.name = name;
      if (email !== undefined) updateData.email = email;
      if (phone !== undefined) updateData.phone = phone;
      if (occupation !== undefined) updateData.occupation = occupation;
      if (avatarUrl !== undefined) updateData.avatarUrl = avatarUrl;
      if (dateOfBirth !== undefined) updateData.dateOfBirth = dateOfBirth;
      if (familyMembers !== undefined) {
        if (societyId) membershipUpdate.familyMembers = familyMembers;
        else updateData.familyMembers = familyMembers;
      }
      if (req.body.privacySettings !== undefined) updateData.privacySettings = req.body.privacySettings;
      if (vehicles !== undefined) {
        const cleanVehicles = Array.isArray(vehicles)
          ? vehicles.map((v) => String(v).trim().toUpperCase()).filter(Boolean)
          : [];
        await userService.validateUniqueVehiclesInSociety(req.userId, societyId, cleanVehicles);
        if (societyId) membershipUpdate.vehicles = cleanVehicles;
        else updateData.vehicles = cleanVehicles;
      }

      const user = await userService.update(req.userId, updateData);
      const userObj = user?.toObject ? user.toObject() : { ...user };
      if (societyId && Object.keys(membershipUpdate).length > 0) {
        const { Membership } = require("../membership/membership.model");
        const updatedMem = await Membership.findOneAndUpdate(
          { userId: req.userId, societyId },
          { $set: membershipUpdate },
          { new: true }
        ).select("vehicles familyMembers").lean();
        if (updatedMem) {
          if (Array.isArray(updatedMem.vehicles)) userObj.vehicles = updatedMem.vehicles;
          if (updatedMem.familyMembers !== undefined && updatedMem.familyMembers !== null) {
            userObj.familyMembers = updatedMem.familyMembers;
          }
        }
      }
      res.json({ success: true, data: userObj });
    } catch (error) {
      next(error);
    }
  }

  async uploadAvatar(req, res, next) {
    try {
      const { uploadBuffer, uploadBase64 } = require("../../shared/utils/cloudinary");
      const file = req.file;
      const base64Data = req.body?.image || req.body?.base64 || req.body?.avatar;
      const folder = "residentone/users/avatars";
      let avatarUrl = null;

      if (base64Data && typeof base64Data === "string") {
        let formatted = base64Data.trim();
        if (!formatted.startsWith("data:image")) {
          formatted = `data:image/png;base64,${formatted}`;
        }
        const result = await uploadBase64(formatted, { folder });
        avatarUrl = result.secure_url || result.url;
      } else if (file && file.buffer) {
        const result = await uploadBuffer(file.buffer, {
          folder,
          originalName: file.originalname,
          allowedCategories: ["image"],
          maxSizeBytes: 5 * 1024 * 1024,
        });
        avatarUrl = result.secure_url || result.url;
      } else {
        const { AppError } = require("../../shared/utils/errors");
        throw new AppError("No image file or base64 provided", 400);
      }

      const user = await userService.update(req.userId, { avatarUrl });
      return res.json({
        success: true,
        data: {
          avatarUrl,
          user,
        },
      });
    } catch (error) {
      next(error);
    }
  }

  async changePassword(req, res, next) {
    try {
      const { currentPassword, newPassword } = req.body;
      const result = await userService.changePassword(req.userId, currentPassword, newPassword);
      res.status(200).json({ success: true, data: result });
    } catch (error) {
      next(error);
    }
  }

  async revokeAllSessions(req, res, next) {
    try {
      const result = await userService.revokeAllSessions(req.userId);
      res.status(200).json({ success: true, data: result });
    } catch (error) {
      next(error);
    }
  }

  async updatePushToken(req, res, next) {
    try {
      const { pushToken } = req.body;
      if (!pushToken) {
        return res.status(400).json({
          success: false,
          error: { code: "BAD_REQUEST", message: "pushToken is required" },
        });
      }
      const { User } = require("./user.model");
      await User.findByIdAndUpdate(req.userId, {
        $set: { pushToken },
        $addToSet: { pushTokens: pushToken },
      });
      setImmediate(() => {
        try {
          const { birthdayNotificationService } = require("../notification/birthday.service");
          birthdayNotificationService.sendBirthdayToUserIfEligible(req.userId).catch(() => {});
        } catch (_) {}
      });
      res.json({ success: true, message: "Push token registered successfully" });
    } catch (error) {
      next(error);
    }
  }

  async adminListUsers(req, res, next) {
    try {
      const { search, role, status, page, limit } = req.query;
      const data = await userService.listAllUsersForAdmin({ search, role, status, page, limit });
      res.json({ success: true, data });
    } catch (error) {
      next(error);
    }
  }

  async adminUpdateUser(req, res, next) {
    try {
      const { id } = req.params;
      const updated = await userService.adminUpdateUser(id, req.body);
      res.json({ success: true, data: updated });
    } catch (error) {
      next(error);
    }
  }

  async adminFreezeUser(req, res, next) {
    try {
      const { id } = req.params;
      const result = await userService.adminToggleFreezeUser(id);
      res.json({ success: true, data: result });
    } catch (error) {
      next(error);
    }
  }

  async adminDeleteUser(req, res, next) {
    try {
      const { id } = req.params;
      const result = await userService.adminDeleteUser(id);
      res.json({ success: true, data: result });
    } catch (error) {
      next(error);
    }
  }

  async deleteOwnAccount(req, res, next) {
    try {
      const { password } = req.body || {};
      const result = await userService.deleteOwnAccount(req.userId, password);
      res.json({ success: true, data: result });
    } catch (error) {
      next(error);
    }
  }
}

module.exports = new UserController();
