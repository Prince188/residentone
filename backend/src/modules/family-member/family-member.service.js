const { FamilyMember } = require("./family-member.model");
const { Unit } = require("../unit/unit.model");
const { AppError } = require("../../shared/utils/errors");
const { isPlaceholderEmail } = require("../../shared/utils/email");

class FamilyMemberService {
  async list(societyId, userId, membership, query = {}) {
    const isMine = query?.mine === true || query?.mine === "true";
    const scopeAll = query?.all === true || query?.all === "true" || query?.scope === "society";
    let filter = { isActive: true };

    if (query?.userId || query?.addedBy) {
      filter.addedBy = query.userId || query.addedBy;
      if (societyId) filter.societyId = societyId;
    } else if (query?.unitId) {
      const targetUnitId = query.unitId;
      const unit = await Unit.findById(targetUnitId).select("ownerId tenantId societyId").lean();
      const residentIds = [];
      if (unit?.ownerId) residentIds.push(unit.ownerId);
      if (unit?.tenantId) residentIds.push(unit.tenantId);

      const orList = [{ unitId: targetUnitId }];
      if (residentIds.length > 0) {
        orList.push({ addedBy: { $in: residentIds } });
      }
      filter.$or = orList;
      if (societyId || unit?.societyId) filter.societyId = societyId || unit.societyId;
    } else {
      const isAdmin = membership && ["super_admin", "society_admin"].includes(membership.role);
      let canManageHouses = isAdmin;

      if (societyId && membership && !canManageHouses) {
        try {
          const { hasPermission } = require("../../shared/permissions");
          const { Society } = require("../society/society.model");
          const society = await Society.findById(societyId).select("rolePermissions").lean();
          canManageHouses = hasPermission(membership.role, "manage_houses", society?.rolePermissions);
        } catch {}
      }

      // If Admin/Manager OR explicitly requested society-wide scope (and not requested 'mine')
      if (!isMine && (scopeAll || canManageHouses) && societyId) {
        // Universal Household: Admin sees family members linked directly or added by any active resident of this society
        const units = await Unit.find({ societyId, isActive: true })
          .select("ownerId tenantId")
          .lean();
        const residentIds = new Set();
        units.forEach((u) => {
          if (u.ownerId) residentIds.add(String(u.ownerId));
          if (u.tenantId) residentIds.add(String(u.tenantId));
        });

        const orConditions = [{ societyId }];
        if (residentIds.size > 0) {
          orConditions.push({ addedBy: { $in: Array.from(residentIds) } });
        }
        filter.$or = orConditions;
      } else {
        // Default: Return ONLY household members belonging to the current user or their assigned units
        const myUnitIds = (membership?.units || []).map((u) => u?._id || u?.id || u).filter(Boolean);
        const userConditions = [{ addedBy: userId }];
        if (myUnitIds.length > 0) {
          userConditions.push({ unitId: { $in: myUnitIds } });
        }
        filter.$or = userConditions;
        if (societyId) {
          filter.societyId = societyId;
        }
      }
    }

    return FamilyMember.find(filter)
      .populate("unitId", "label")
      .populate("addedBy", "name")
      .sort({ createdAt: -1 })
      .lean();
  }

  async create(societyId, userId, membership, data) {
    const myUnitIds = (membership?.units || []).map((id) => String(id));
    const isAdmin = membership && ["super_admin", "society_admin"].includes(membership.role);

    let unitId = null;
    if (data.unitId && societyId) {
      const targetId = String(data.unitId).trim();
      if (targetId) {
        const userOwnsOrRents = await Unit.exists({
          _id: targetId,
          societyId,
          isActive: true,
          $or: [{ ownerId: userId }, { tenantId: userId }],
        });

        if (!isAdmin && !myUnitIds.includes(targetId) && !userOwnsOrRents) {
          throw new AppError("You can only add members to your own house", 403);
        }
        const unit = await Unit.findOne({ _id: targetId, societyId, isActive: true });
        if (!unit) throw new AppError("House not found", 404);
        unitId = targetId;
      }
    }

    if (!unitId) {
      if (membership?.units?.length > 0) {
        unitId = membership.units[0]?._id || membership.units[0];
      } else if (societyId) {
        const userUnit = await Unit.findOne({
          societyId,
          isActive: true,
          $or: [{ ownerId: userId }, { tenantId: userId }],
        }).select("_id");
        if (userUnit) {
          unitId = userUnit._id;
        }
      }
    }

    if (unitId && membership?._id) {
      try {
        const { Membership } = require("../membership/membership.model");
        await Membership.findByIdAndUpdate(membership._id, {
          $addToSet: { units: unitId },
        });
      } catch (_) {}
    }

    const cleanEmail = data.email ? String(data.email).trim().toLowerCase() : "";

    let linkedUser = null;
    if (data.phone) {
      try {
        linkedUser = await this.createOrFindUserForFamilyMember(
          data.name,
          data.phone,
          data.occupation,
          cleanEmail
        );
      } catch (err) {
        if (err instanceof AppError) throw err;
        console.warn("[family-member] failed to auto-provision user account:", err.message);
      }
    }

    const member = await FamilyMember.create({
      societyId: societyId || membership?.societyId || null,
      unitId: unitId || null,
      userId: linkedUser?._id || null,
      addedBy: userId,
      name: data.name.trim(),
      relation: data.relation || "other",
      email: cleanEmail,
      phone: data.phone ? data.phone.trim() : "",
      occupation: (data.occupation || "").trim(),
    });

    // Auto-create/sync resident Membership in this society for the family member's user account
    const activeSocId = societyId || membership?.societyId;
    if (linkedUser && activeSocId) {
      try {
        const { Membership } = require("../membership/membership.model");
        let userMem = await Membership.findOne({ userId: linkedUser._id, societyId: activeSocId });
        if (!userMem) {
          await Membership.create({
            userId: linkedUser._id,
            societyId: activeSocId,
            role: "resident",
            units: unitId ? [unitId] : [],
            isActive: true,
          });
        } else {
          userMem.isActive = true;
          if (unitId) {
            if (!userMem.units) userMem.units = [];
            if (!userMem.units.some((u) => String(u) === String(unitId))) {
              userMem.units.push(unitId);
            }
          }
          await userMem.save();
        }
      } catch (err) {
        console.warn("[family-member] failed to link membership:", err.message);
      }
    }

    try {
      if (activeSocId) {
        const { Membership } = require("../membership/membership.model");
        const count = await FamilyMember.countDocuments({
          societyId: activeSocId,
          addedBy: userId,
          isActive: true,
        });
        await Membership.findOneAndUpdate(
          { userId, societyId: activeSocId },
          { $set: { familyMembers: count } }
        );
      } else {
        const { User } = require("../user/user.model");
        const count = await FamilyMember.countDocuments({ addedBy: userId, isActive: true });
        await User.findByIdAndUpdate(userId, { familyMembers: count });
      }
    } catch (_) {}

    return member;
  }

  async createOrFindUserForFamilyMember(name, phone, occupation = "", email = "") {
    if (!phone) return null;
    const cleanPhone = String(phone).replace(/\D/g, "");
    if (cleanPhone.length < 10) return null;

    const digits = cleanPhone.slice(-10);
    const cleanEmail = typeof email === "string" ? email.trim().toLowerCase() : "";
    const { User } = require("../user/user.model");
    let user = await User.findOne({ phone: new RegExp(`${digits}$`) });
    if (user) {
      if (cleanEmail && (!user.email || isPlaceholderEmail(user.email))) {
        const conflict = await User.findOne({ email: cleanEmail, _id: { $ne: user._id } });
        if (conflict) {
          throw new AppError("This email address is already registered to another account", 409);
        }
        user.email = cleanEmail;
        await user.save();
      }
      return user;
    }

    const userPayload = {
      name: (name || "Resident").trim(),
      phone: digits,
      occupation: occupation || "",
      role: ["resident"],
      passwordHash: digits, // Default password is phone number
      requiresPasswordChange: true,
    };

    if (cleanEmail) {
      const existingEmail = await User.findOne({ email: cleanEmail });
      if (existingEmail) {
        throw new AppError("This email address is already registered to another account", 409);
      }
      userPayload.email = cleanEmail;
    }

    user = await User.create(userPayload);
    return user;
  }

  async update(societyId, id, userId, membership, data) {
    const doc = await FamilyMember.findOne({ _id: id, isActive: true });
    if (!doc) throw new AppError("Family member not found", 404);

    const isAdmin = membership && ["super_admin", "society_admin"].includes(membership.role);
    if (!isAdmin && String(doc.addedBy) !== String(userId)) {
      throw new AppError("You can only edit members you added", 403);
    }

    if (data.name !== undefined) doc.name = data.name.trim();
    if (data.relation !== undefined) doc.relation = data.relation;
    if (data.occupation !== undefined) doc.occupation = data.occupation.trim();
    if (data.email !== undefined) doc.email = data.email ? String(data.email).trim().toLowerCase() : "";
    if (data.phone !== undefined || (data.email !== undefined && doc.phone)) {
      const cleanPhone = (data.phone !== undefined ? data.phone : doc.phone).trim();
      doc.phone = cleanPhone;
      if (cleanPhone) {
        try {
          const linkedUser = await this.createOrFindUserForFamilyMember(
            doc.name,
            cleanPhone,
            doc.occupation,
            doc.email
          );
          if (linkedUser) {
            doc.userId = linkedUser._id;
            const socId = societyId || doc.societyId;
            if (socId) {
              const { Membership } = require("../membership/membership.model");
              let userMem = await Membership.findOne({ userId: linkedUser._id, societyId: socId });
              if (!userMem) {
                await Membership.create({
                  userId: linkedUser._id,
                  societyId: socId,
                  role: "resident",
                  units: doc.unitId ? [doc.unitId] : [],
                  isActive: true,
                });
              } else {
                userMem.isActive = true;
                if (doc.unitId) {
                  if (!userMem.units) userMem.units = [];
                  if (!userMem.units.some((u) => String(u) === String(doc.unitId))) {
                    userMem.units.push(doc.unitId);
                  }
                }
                await userMem.save();
              }
            }
          }
        } catch (err) {
          if (err instanceof AppError) throw err;
        }
      }
    }
    await doc.save();
    return doc;
  }

  async remove(societyId, id, userId, membership) {
    const doc = await FamilyMember.findOne({ _id: id, isActive: true });
    if (!doc) throw new AppError("Family member not found", 404);

    const isAdmin = membership && ["super_admin", "society_admin"].includes(membership.role);
    if (!isAdmin && String(doc.addedBy) !== String(userId)) {
      throw new AppError("You can only remove members you added", 403);
    }

    doc.isActive = false;
    await doc.save();

    const socId = societyId || doc.societyId;
    if (doc.userId && socId) {
      try {
        const { Membership } = require("../membership/membership.model");
        if (doc.unitId) {
          await Membership.updateOne(
            { userId: doc.userId, societyId: socId },
            { $pull: { units: doc.unitId } }
          );
        }
        const userMem = await Membership.findOne({ userId: doc.userId, societyId: socId });
        if (userMem && userMem.role === "resident" && (!userMem.units || userMem.units.length === 0)) {
          userMem.isActive = false;
          await userMem.save();
        }
      } catch (_) {}
    }

    try {
      if (socId) {
        const { Membership } = require("../membership/membership.model");
        const ownerId = doc.addedBy || userId;
        const count = await FamilyMember.countDocuments({
          societyId: socId,
          addedBy: ownerId,
          isActive: true,
        });
        await Membership.findOneAndUpdate(
          { userId: ownerId, societyId: socId },
          { $set: { familyMembers: count } }
        );
      } else {
        const { User } = require("../user/user.model");
        const count = await FamilyMember.countDocuments({ addedBy: userId, isActive: true });
        await User.findByIdAndUpdate(userId, { familyMembers: count });
      }
    } catch (_) {}

    return doc;
  }

  map(doc) {
    return {
      id: doc._id,
      unitId: doc.unitId?._id || doc.unitId || null,
      unitLabel: doc.unitId?.label || null,
      userId: doc.userId?._id || doc.userId || null,
      name: doc.name,
      relation: doc.relation,
      email: doc.email || "",
      phone: doc.phone,
      occupation: doc.occupation || "",
      addedBy: doc.addedBy?._id || doc.addedBy || null,
      addedByName: doc.addedBy?.name || null,
      createdAt: doc.createdAt,
    };
  }
}

module.exports = new FamilyMemberService();
