const societyService = require("./society.service");
const membershipService = require("../membership/membership.service");

class SocietyController {
  async registerPublic(req, res, next) {
    try {
      const society = await societyService.registerPublic(req.body);
      res.status(201).json({
        success: true,
        data: {
          societyId: society._id,
          status: society.status,
          name: society.name,
          createdAt: society.createdAt,
        },
      });
    } catch (error) {
      next(error);
    }
  }

  async getById(req, res, next) {
    try {
      const society = await societyService.findById(req.params.id);
      if (!society) {
        return res.status(404).json({
          success: false,
          error: { code: "NOT_FOUND", message: "Society not found" },
        });
      }

      if (req.accountRole !== "super_admin") {
        const membership = await membershipService.findByUserAndSociety(
          req.userId,
          req.params.id
        );
        if (!membership) {
          return res.status(403).json({
            success: false,
            error: { code: "FORBIDDEN", message: "You do not have access to this society" },
          });
        }
      }

      res.json({ success: true, data: society });
    } catch (error) {
      next(error);
    }
  }

  async list(req, res, next) {
    try {
      const societies = await societyService.listForAdmin(req.query);
      res.json({ success: true, data: societies });
    } catch (error) {
      next(error);
    }
  }

  async getMaintenanceAnalytics(req, res, next) {
    try {
      const data = await societyService.getMaintenanceAnalytics(req.query);
      res.json({ success: true, data });
    } catch (error) {
      next(error);
    }
  }

  async getCollectionsAnalytics(req, res, next) {
    try {
      const data = await societyService.getCollectionsAnalytics(req.query);
      res.json({ success: true, data });
    } catch (error) {
      next(error);
    }
  }

  async stats(req, res, next) {
    try {
      const stats = await societyService.stats();
      res.json({ success: true, data: stats });
    } catch (error) {
      next(error);
    }
  }

  async historicalAnalytics(req, res, next) {
    try {
      const analytics = await societyService.getHistoricalAnalytics({
        startYear: req.query.startYear,
        endYear: req.query.endYear,
      });
      res.json({ success: true, data: analytics });
    } catch (error) {
      next(error);
    }
  }

  async adminCreate(req, res, next) {
    try {
      const { society, adminAccount } = await societyService.createByAdmin(
        req.body,
        req.userId
      );
      const payload = { success: true, data: society };
      if (adminAccount) payload.adminAccount = adminAccount;
      res.status(201).json(payload);
    } catch (error) {
      next(error);
    }
  }

  async approve(req, res, next) {
    try {
      const { society, adminAccount } = await societyService.approve(
        req.params.id,
        req.userId
      );
      const payload = { success: true, data: society };
      if (adminAccount) payload.adminAccount = adminAccount;
      res.json(payload);
    } catch (error) {
      next(error);
    }
  }

  async reject(req, res, next) {
    try {
      const society = await societyService.reject(
        req.params.id,
        req.userId,
        req.body.reason
      );
      res.json({ success: true, data: society });
    } catch (error) {
      next(error);
    }
  }

  async suspend(req, res, next) {
    try {
      const society = await societyService.updateStatus(
        req.params.id,
        req.userId,
        "suspend"
      );
      res.json({ success: true, data: society });
    } catch (error) {
      next(error);
    }
  }

  async activate(req, res, next) {
    try {
      const society = await societyService.updateStatus(
        req.params.id,
        req.userId,
        "activate"
      );
      res.json({ success: true, data: society });
    } catch (error) {
      next(error);
    }
  }

  async archive(req, res, next) {
    try {
      const society = await societyService.updateStatus(
        req.params.id,
        req.userId,
        "archive"
      );
      res.json({ success: true, data: society });
    } catch (error) {
      next(error);
    }
  }

  async unarchive(req, res, next) {
    try {
      const society = await societyService.updateStatus(
        req.params.id,
        req.userId,
        "unarchive"
      );
      res.json({ success: true, data: society });
    } catch (error) {
      next(error);
    }
  }

  async permanentDelete(req, res, next) {
    try {
      const result = await societyService.permanentDelete(
        req.params.id,
        req.userId
      );
      res.json({ success: true, data: result });
    } catch (error) {
      next(error);
    }
  }

  async update(req, res, next) {
    try {
      const society = await societyService.update(req.params.id, {
        ...req.body,
        updatedBy: req.userId,
      });
      if (!society) {
        return res.status(404).json({
          success: false,
          error: { code: "NOT_FOUND", message: "Society not found" },
        });
      }
      res.json({ success: true, data: society });
    } catch (error) {
      next(error);
    }
  }

  async updateMySociety(req, res, next) {
    try {
      if (!req.societyId) {
        return res.status(400).json({ success: false, error: { code: "NO_SOCIETY", message: "Society context required (x-society-id header)" } });
      }
      const isSocietyAdmin = ["society_admin", "super_admin"].includes(req.membership?.role) || req.accountRole === "super_admin";
      
      let hasBankPerm = false;
      if (!isSocietyAdmin && req.body.bankDetails !== undefined) {
        const { hasPermissionForMembership } = require("../../shared/permissions");
        const { Society } = require("./society.model");
        const soc = await Society.findById(req.societyId).select("rolePermissions").lean();
        hasBankPerm = hasPermissionForMembership(req.membership, "manage_bank_details", soc?.rolePermissions);
      }

      if (!isSocietyAdmin && !hasBankPerm) {
        return res.status(403).json({ success: false, error: { code: "FORBIDDEN", message: "Insufficient permissions to update society info" } });
      }
      let allowed = [
        "name",
        "logoUrl",
        "totalUnits",
        "address",
        "city",
        "state",
        "pincode",
        "contactPersonName",
        "contactEmail",
        "contactPhone",
        "subscriptionPlan",
        "subscriptionBilling",
        "securityPhone",
        "liftHelpline",
        "emergencyContacts",
        "bankDetails",
      ];
      if (!isSocietyAdmin && hasBankPerm) {
        allowed = ["bankDetails"];
      }
      const payload = {};
      for (const k of allowed) if (req.body[k] !== undefined) payload[k] = req.body[k];
      payload.updatedBy = req.userId;
      const society = await societyService.update(req.societyId, payload);
      if (!society) return res.status(404).json({ success: false, error: { code: "NOT_FOUND", message: "Society not found" } });
      res.json({ success: true, data: society });
    } catch (error) {
      next(error);
    }
  }

  async getMySociety(req, res, next) {
    try {
      if (!req.societyId) return res.status(400).json({ success: false, error: { code: "NO_SOCIETY", message: "Society context required" } });
      const society = await societyService.findById(req.societyId);
      if (!society) return res.status(404).json({ success: false, error: { code: "NOT_FOUND", message: "Society not found" } });
      const { getBankApprovalMeta } = require("../../shared/utils/bank-status");
      const obj = society.toObject ? society.toObject() : society;
      res.json({ success: true, data: { ...obj, ...getBankApprovalMeta(obj) } });
    } catch (error) {
      next(error);
    }
  }

  async getMyBankStatus(req, res, next) {
    try {
      if (!req.societyId) {
        return res.status(400).json({ success: false, error: { code: "NO_SOCIETY", message: "Society context required" } });
      }
      const wantsRefresh = String(req.query?.refresh || "").toLowerCase() === "true";
      let canRefresh = false;
      if (wantsRefresh) {
        const isSocietyAdmin = ["society_admin", "super_admin"].includes(req.membership?.role) || req.accountRole === "super_admin";
        if (isSocietyAdmin) {
          canRefresh = true;
        } else {
          const { hasPermissionForMembership } = require("../../shared/permissions");
          const { Society } = require("./society.model");
          const soc = await Society.findById(req.societyId).select("rolePermissions").lean();
          canRefresh = hasPermissionForMembership(req.membership, "manage_bank_details", soc?.rolePermissions);
        }
      }
      const status = await societyService.getBankStatus(req.societyId, { refresh: wantsRefresh && canRefresh });
      res.json({ success: true, data: status });
    } catch (error) {
      next(error);
    }
  }

  async refreshMyBankStatus(req, res, next) {
    try {
      if (!req.societyId) {
        return res.status(400).json({ success: false, error: { code: "NO_SOCIETY", message: "Society context required" } });
      }
      const isSocietyAdmin = ["society_admin", "super_admin"].includes(req.membership?.role) || req.accountRole === "super_admin";
      let hasBankPerm = false;
      if (!isSocietyAdmin) {
        const { hasPermissionForMembership } = require("../../shared/permissions");
        const { Society } = require("./society.model");
        const soc = await Society.findById(req.societyId).select("rolePermissions").lean();
        hasBankPerm = hasPermissionForMembership(req.membership, "manage_bank_details", soc?.rolePermissions);
      }
      if (!isSocietyAdmin && !hasBankPerm) {
        return res.status(403).json({ success: false, error: { code: "FORBIDDEN", message: "Insufficient permissions to refresh bank verification status" } });
      }
      const status = await societyService.getBankStatus(req.societyId, { refresh: true });
      res.json({ success: true, data: status });
    } catch (error) {
      next(error);
    }
  }

  async deactivate(req, res, next) {
    try {
      const society = await societyService.deactivate(req.params.id);
      if (!society) {
        return res.status(404).json({
          success: false,
          error: { code: "NOT_FOUND", message: "Society not found" },
        });
      }
      res.json({ success: true, data: society });
    } catch (error) {
      next(error);
    }
  }

  async getPermissions(req, res, next) {
    try {
      const perms = await societyService.getRolePermissions(req.societyId);
      res.json({ success: true, data: perms });
    } catch (error) {
      next(error);
    }
  }

  async updatePermissions(req, res, next) {
    try {
      const perms = await societyService.updateRolePermissions(req.societyId, req.body.permissions, req.userId);
      res.json({ success: true, data: perms });
    } catch (error) {
      next(error);
    }
  }

  async createSubscriptionOrder(req, res, next) {
    try {
      const societyId = req.params.id || req.societyId;
      if (!societyId) {
        return res.status(400).json({
          success: false,
          error: { code: "BAD_REQUEST", message: "Society ID is required" },
        });
      }

      // Check permission: super admin or society admin of this society
      if (req.accountRole !== "super_admin") {
        const membership = await membershipService.findByUserAndSociety(
          req.userId,
          societyId
        );
        if (!membership || (membership.role !== "society_admin" && !membership.additionalRoles?.includes("society_admin"))) {
          return res.status(403).json({
            success: false,
            error: { code: "FORBIDDEN", message: "Only Society Admin or Super Admin can renew subscription" },
          });
        }
      }

      const result = await societyService.createSubscriptionOrder(societyId, req.body, req.userId);
      res.json({ success: true, data: result });
    } catch (error) {
      next(error);
    }
  }

  async paySubscription(req, res, next) {
    try {
      const societyId = req.params.id || req.societyId;
      if (!societyId) {
        return res.status(400).json({
          success: false,
          error: { code: "BAD_REQUEST", message: "Society ID is required" },
        });
      }

      // Check permission: super admin or society admin of this society
      if (req.accountRole !== "super_admin") {
        const membership = await membershipService.findByUserAndSociety(
          req.userId,
          societyId
        );
        if (!membership || (membership.role !== "society_admin" && !membership.additionalRoles?.includes("society_admin"))) {
          return res.status(403).json({
            success: false,
            error: { code: "FORBIDDEN", message: "Only Society Admin or Super Admin can pay subscription" },
          });
        }
      }

      const result = await societyService.paySubscription(societyId, req.body, req.userId);
      res.json({ success: true, data: result });
    } catch (error) {
      next(error);
    }
  }

  async getEmergencyContacts(req, res, next) {
    try {
      const societyId = req.societyId || req.params.id;
      if (!societyId) {
        return res.status(400).json({
          success: false,
          error: { code: "NO_SOCIETY", message: "Society context required" },
        });
      }
      const contacts = await societyService.getEmergencyContacts(societyId);
      res.json({ success: true, data: contacts });
    } catch (error) {
      next(error);
    }
  }

  async updateEmergencyContacts(req, res, next) {
    try {
      const societyId = req.societyId || req.params.id;
      if (!societyId) {
        return res.status(400).json({
          success: false,
          error: { code: "NO_SOCIETY", message: "Society context required" },
        });
      }
      const { securityPhone, managerPhone, liftHelpline } = req.body;
      const contacts = await societyService.updateEmergencyContacts(
        societyId,
        { securityPhone, managerPhone, liftHelpline },
        req.userId
      );
      res.json({ success: true, data: contacts });
    } catch (error) {
      next(error);
    }
  }

  async extendSubscription(req, res, next) {
    try {
      const society = await societyService.extendSubscription(
        req.params.id,
        req.body,
        req.userId
      );
      res.json({ success: true, data: society });
    } catch (error) {
      next(error);
    }
  }
}

module.exports = new SocietyController();
