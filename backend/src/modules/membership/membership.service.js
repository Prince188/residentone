const { Membership } = require("./membership.model");
const { Unit } = require("../unit/unit.model");
const { AppError } = require("../../shared/utils/errors");

class MembershipService {
  async findById(id) {
    return Membership.findById(id);
  }

  async findByUserAndSociety(userId, societyId) {
    return Membership.findOne({ userId, societyId, isActive: true });
  }

  async findBySociety(societyId) {
    return Membership.find({ societyId, isActive: true })
      .populate("userId", "name email phone")
      .populate("units", "label unitNumber block floor");
  }

  maskPhone(phone) {
    if (!phone) return null;
    const str = String(phone).trim();
    if (str.length <= 4) return "****";
    // MyGate style masking: 98XXXXXX10
    const start = str.slice(0, 2);
    const end = str.slice(-2);
    const masked = start + "X".repeat(Math.max(0, str.length - 4)) + end;
    return masked;
  }

  async getDirectory(societyId, query = {}) {
    const members = await Membership.find({ societyId, isActive: true })
      .populate("userId", "name phone occupation avatarUrl privacySettings")
      .populate("units", "label unitNumber")
      .lean();

    const NO_ORDER = Number.MAX_SAFE_INTEGER;
    let entries = [];
    const seenUsers = new Map();

    for (const m of members) {
      if (!m.userId) continue;
      const uId = String(m.userId._id);
      const houses = (m.units || [])
        .slice()
        .sort(
          (a, b) => (a.unitNumber ?? NO_ORDER) - (b.unitNumber ?? NO_ORDER)
        );
      const houseLabels = houses.map((u) => u.label).filter(Boolean);
      const isHidden = Boolean(m.userId?.privacySettings?.hidePhoneInDirectory);
      const maskedPhone = isHidden ? "Private" : this.maskPhone(m.userId.phone);
      const occupation = (m.userId.occupation || "").trim();
      const avatarUrl = m.userId.avatarUrl || null;

      if (seenUsers.has(uId)) {
        // Merge houses and roles if user has multiple membership records
        const existing = seenUsers.get(uId);
        houseLabels.forEach((hl) => {
          if (!existing.houses.includes(hl)) existing.houses.push(hl);
        });
        if (["super_admin", "society_admin"].includes(m.role)) {
          existing.role = m.role;
        }
        if (!existing.occupation && occupation) existing.occupation = occupation;
        if (!existing.avatarUrl && avatarUrl) existing.avatarUrl = avatarUrl;
        continue;
      }

      const entry = {
        id: String(m._id),
        userId: uId,
        name: m.userId.name,
        role: m.role,
        roles: [m.role, ...(m.additionalRoles || [])].filter(Boolean),
        phoneMasked: maskedPhone,
        occupation,
        avatarUrl,
        house: houseLabels.length > 0 ? houseLabels[0] : null,
        houses: houseLabels,
        unitNumber: houses[0]?.unitNumber ?? NO_ORDER,
      };

      seenUsers.set(uId, entry);
      entries.push(entry);
    }

    // Include Family Members (Universal Household)
    try {
      const { FamilyMember } = require("../family-member/family-member.model");
      const { Unit } = require("../unit/unit.model");
      const memberUserIds = members.map((m) => m.userId?._id).filter(Boolean);

      if (memberUserIds.length > 0 || societyId) {
        // Fetch society units to identify tenant/renter occupancy
        const unitsInSociety = await Unit.find({ societyId, isActive: true })
          .select("label unitNumber ownerId tenantId")
          .lean();

        const rentedUnitMap = new Map(); // unitId -> tenantUserId
        const unitResidentSetMap = new Map(); // unitId -> Set<userId>
        for (const u of unitsInSociety) {
          const uid = String(u._id);
          const rSet = new Set();
          if (u.ownerId) rSet.add(String(u.ownerId));
          if (u.tenantId) {
            rSet.add(String(u.tenantId));
            rentedUnitMap.set(uid, String(u.tenantId));
          }
          unitResidentSetMap.set(uid, rSet);
        }

        const queryOr = [];
        if (societyId) queryOr.push({ societyId });
        if (memberUserIds.length > 0) queryOr.push({ addedBy: { $in: memberUserIds } });

        const familyMembers = await FamilyMember.find({
          isActive: true,
          $or: queryOr,
        })
          .populate("unitId", "label unitNumber")
          .populate("addedBy", "name")
          .populate("userId", "avatarUrl phone occupation")
          .lean();

        const userHouseMap = {};
        for (const m of members) {
          if (m.userId && m.units && m.units.length > 0) {
            userHouseMap[String(m.userId._id)] = m.units.map((u) => ({
              id: String(u._id || u.id || u),
              label: u.label,
              unitNumber: u.unitNumber ?? NO_ORDER,
            }));
          }
        }

        for (const fm of familyMembers) {
          const fmUnitIdStr = fm.unitId ? String(fm.unitId._id || fm.unitId) : null;
          const fmAddedByStr = String(fm.addedBy?._id || fm.addedBy || "");

          if (!fmAddedByStr || !seenUsers.has(fmAddedByStr)) {
            continue;
          }

          // Skip stale family members whose primary resident no longer resides in that unit
          if (fmUnitIdStr && unitResidentSetMap.has(fmUnitIdStr)) {
            const currentResidents = unitResidentSetMap.get(fmUnitIdStr);
            if (!currentResidents || !currentResidents.has(fmAddedByStr)) {
              continue;
            }
          }

          // If a unit is rented, only show the renter's family members for that unit
          if (fmUnitIdStr && rentedUnitMap.has(fmUnitIdStr)) {
            const renterId = rentedUnitMap.get(fmUnitIdStr);
            if (renterId && fmAddedByStr !== renterId) {
              // Owner's family member linked to a currently rented flat - skip
              continue;
            }
          }

          const isSameSocietyUnit = fm.societyId && String(fm.societyId) === String(societyId) && fm.unitId;
          const residentHouses = userHouseMap[fmAddedByStr] || [];
          const primaryHouse = isSameSocietyUnit
            ? fm.unitId?.label
            : (residentHouses[0]?.label || fm.unitId?.label || null);
          const allHouseLabels = isSameSocietyUnit
            ? [fm.unitId?.label].filter(Boolean)
            : (residentHouses.length > 0 ? residentHouses.map((h) => h.label) : [fm.unitId?.label].filter(Boolean));
          const primaryUnitNumber = isSameSocietyUnit
            ? (fm.unitId?.unitNumber ?? NO_ORDER)
            : (residentHouses[0]?.unitNumber ?? fm.unitId?.unitNumber ?? NO_ORDER);

          const fmAvatar = fm.userId?.avatarUrl || fm.avatarUrl || null;
          const fmOccupation = (fm.occupation || fm.userId?.occupation || "").trim();
          const fmPhone = fm.phone || fm.userId?.phone || "";

          entries.push({
            id: `fm-${fm._id}`,
            userId: fmAddedByStr,
            name: fm.name,
            role: fm.relation ? `Family (${fm.relation})` : "Family Member",
            isFamily: true,
            relation: fm.relation || "other",
            addedByName: fm.addedBy?.name || null,
            phoneMasked: this.maskPhone(fmPhone),
            occupation: fmOccupation,
            avatarUrl: fmAvatar,
            house: primaryHouse,
            houses: allHouseLabels,
            unitNumber: primaryUnitNumber,
          });
        }
      }
    } catch (_) {}

    // Include Staff Data (Daily & Society Staff)
    try {
      const { Staff } = require("../staff/staff.model");
      const staffList = await Staff.find({ societyId, isActive: true })
        .populate("userId", "name phone occupation")
        .lean();

      const STAFF_TYPE_LABELS = {
        security_guard: "Security Guard",
        technician: "Technician / Maintenance",
        housekeeping: "Housekeeping",
        gardener: "Gardener",
        office: "Facility / Office",
        other: "Staff",
      };

      for (const s of staffList) {
        if (!s.userId) continue;
        const typeLabel = STAFF_TYPE_LABELS[s.staffType] || "Staff";
        const staffOccupation = (s.userId.occupation || typeLabel).trim();
        const maskedPhone = this.maskPhone(s.userId.phone);

        entries.push({
          id: `staff-${s._id}`,
          userId: String(s.userId._id),
          name: s.userId.name,
          role: typeLabel,
          isStaff: true,
          staffType: s.staffType || "other",
          department: s.department || "",
          gate: s.gate || "",
          shift: s.shift || "",
          phoneMasked: maskedPhone,
          occupation: staffOccupation,
          house: s.gate || s.department || "Society Staff",
          houses: [s.gate || s.department || "Society Staff"],
          unitNumber: NO_ORDER,
        });
      }
    } catch (_) {}

    if (query?.occupation) {
      const occFilter = String(query.occupation).trim().toLowerCase();
      entries = entries.filter(
        (e) => e.occupation && e.occupation.toLowerCase().includes(occFilter)
      );
    }

    if (query?.search) {
      const searchFilter = String(query.search).trim().toLowerCase();
      entries = entries.filter(
        (e) =>
          (e.name && e.name.toLowerCase().includes(searchFilter)) ||
          (e.house && String(e.house).toLowerCase().includes(searchFilter)) ||
          (Array.isArray(e.houses) && e.houses.some((h) => String(h).toLowerCase().includes(searchFilter))) ||
          (e.occupation && e.occupation.toLowerCase().includes(searchFilter)) ||
          (e.role && e.role.toLowerCase().includes(searchFilter)) ||
          (e.department && e.department.toLowerCase().includes(searchFilter)) ||
          (e.gate && e.gate.toLowerCase().includes(searchFilter))
      );
    }

    const sorted = entries
      .sort(
        (a, b) =>
          a.unitNumber - b.unitNumber ||
          String(a.name).localeCompare(String(b.name))
      )
      .map(
        ({
          id,
          userId,
          name,
          role,
          roles,
          house,
          houses,
          phoneMasked,
          occupation,
          avatarUrl,
          isFamily,
          relation,
          addedByName,
          isStaff,
          staffType,
          shift,
          department,
          gate,
        }) => ({
          id,
          userId,
          name,
          role,
          roles: roles || [role],
          house,
          houses: houses && houses.length > 0 ? houses : (house ? [house] : []),
          phoneMasked,
          occupation,
          avatarUrl: avatarUrl || null,
          isFamily: Boolean(isFamily),
          relation: relation || null,
          addedByName: addedByName || null,
          isStaff: Boolean(isStaff),
          staffType: staffType || null,
          shift: shift || null,
          department: department || null,
          gate: gate || null,
        })
      );

    const { parsePagination, buildPaginationMeta } = require("../../shared/utils/pagination");
    const isPaginated = Boolean(query?.page || query?.limit);
    if (!isPaginated || query?.all === "true" || query?.all === true) {
      return sorted;
    }

    const { page, limit, skip } = parsePagination(query, 15);
    const paginated = sorted.slice(skip, skip + limit);
    return {
      items: paginated,
      pagination: buildPaginationMeta(sorted.length, page, limit),
    };
  }

  async findByUser(userId) {
    return Membership.find({ userId, isActive: true }).populate("societyId", "name city");
  }

  async findUserSocieties(userId) {
    const SOCIETY_SELECT = "name city state pincode address isActive status societyType subscriptionPlan subscriptionBilling isSubscriptionPaid totalUnits subscriptionStartedAt subscriptionExpiresAt appliedReferralCode appliedCouponCode discountAppliedAmount contactPhone emergencyContacts securityPhone liftHelpline bankDetails cashfreeVendorId cashfreeVendorStatus cashfreeVendorRemarks cashfreeLastSyncedAt";
    let memberships = await Membership.find({ userId, isActive: true })
      .populate("societyId", SOCIETY_SELECT)
      .populate("units")
      .sort({ createdAt: 1 })
      .lean();

    // Auto-detect if user is registered as a family member in any society and auto-link membership
    try {
      const { User } = require("../user/user.model");
      const currentUser = await User.findById(userId).select("phone").lean();
      if (currentUser?.phone) {
        const digits = String(currentUser.phone).replace(/\D/g, "").slice(-10);
        const { FamilyMember } = require("../family-member/family-member.model");
        const familyLinks = await FamilyMember.find({
          isActive: true,
          societyId: { $ne: null },
          $or: [
            { userId },
            { phone: new RegExp(`${digits}$`) },
          ],
        }).lean();

        for (const fl of familyLinks) {
          if (!fl.societyId) continue;
          const socIdStr = String(fl.societyId);
          const existingMem = memberships.find(
            (m) => String(m.societyId?._id || m.societyId) === socIdStr
          );

          if (!existingMem) {
            const newMem = await Membership.create({
              userId,
              societyId: fl.societyId,
              role: "resident",
              units: fl.unitId ? [fl.unitId] : [],
              isActive: true,
            });
            if (!fl.userId) {
              await FamilyMember.findByIdAndUpdate(fl._id, { userId });
            }
            const populated = await Membership.findById(newMem._id)
              .populate("societyId", SOCIETY_SELECT)
              .populate("units")
              .lean();
            if (populated) memberships.push(populated);
          } else {
            if (!fl.userId) {
              await FamilyMember.findByIdAndUpdate(fl._id, { userId });
            }
            if (fl.unitId && (!existingMem.units || !existingMem.units.some((u) => String(u._id || u) === String(fl.unitId)))) {
              await Membership.findByIdAndUpdate(existingMem._id, { $addToSet: { units: fl.unitId } });
            }
          }
        }
      }
    } catch (_) {}

    const { getBankApprovalMeta } = require("../../shared/utils/bank-status");

    return memberships
      .filter((membership) => membership.societyId && membership.societyId.status !== "archived" && membership.societyId.status !== "rejected")
      .map((membership) => {
        const bankMeta = getBankApprovalMeta(membership.societyId);
        return {
          membershipId: membership._id,
          role: membership.role,
          additionalRoles: membership.additionalRoles || [],
          roles: [membership.role, ...(membership.additionalRoles || [])].filter(Boolean),
          assignedWings: membership.assignedWings || [],
          joinedAt: membership.joinedAt,
          society: {
            id: membership.societyId._id,
            name: membership.societyId.name,
            city: membership.societyId.city,
            address: membership.societyId.address,
            status: membership.societyId.status,
            isActive: membership.societyId.isActive,
            societyType: membership.societyId.societyType || "apartment",
            subscriptionPlan: membership.societyId.subscriptionPlan || "starter",
            subscriptionBilling: membership.societyId.subscriptionBilling || "monthly",
            isSubscriptionPaid: Boolean(membership.societyId.isSubscriptionPaid),
            subscriptionStartedAt: membership.societyId.subscriptionStartedAt,
            subscriptionExpiresAt: membership.societyId.subscriptionExpiresAt,
            totalUnits: membership.societyId.totalUnits || 0,
            appliedReferralCode: membership.societyId.appliedReferralCode || null,
            appliedCouponCode: membership.societyId.appliedCouponCode || null,
            discountAppliedAmount: membership.societyId.discountAppliedAmount || 0,
            contactPhone: membership.societyId.contactPhone || null,
            securityPhone: membership.societyId.securityPhone || membership.societyId.emergencyContacts?.securityPhone || null,
            liftHelpline: membership.societyId.liftHelpline || membership.societyId.emergencyContacts?.liftHelpline || null,
            phone: membership.societyId.emergencyContacts?.managerPhone || membership.societyId.contactPhone || null,
            emergencyContacts: membership.societyId.emergencyContacts || null,
            bankConfigured: bankMeta.bankConfigured,
            cashfreeVendorId: bankMeta.cashfreeVendorId,
            cashfreeVendorStatus: bankMeta.cashfreeVendorStatus,
            cashfreeVendorRemarks: bankMeta.cashfreeVendorRemarks,
            cashfreeLastSyncedAt: bankMeta.cashfreeLastSyncedAt,
            isOnlinePaymentEnabled: bankMeta.isOnlinePaymentEnabled,
          },
          units: (membership.units || [])
          .filter((unit) => unit && unit.isActive !== false)
          .map((unit) => ({
            id: unit._id,
            propertyType: unit.propertyType,
            label: unit.label,
            block: unit.block || null,
            floor: unit.floor || null,
            doorNo: unit.doorNo,
            isOwner: Boolean(
              unit.ownerId && String(unit.ownerId) === String(membership.userId)
            ),
          }))
      };
      });
  }

  async create(data) {
    const existing = await this.findByUserAndSociety(data.userId, data.societyId);
    if (existing) {
      throw new AppError("User is already a member of this society", 409);
    }
    let allRoles = [];
    if (Array.isArray(data.roles) && data.roles.length > 0) {
      allRoles = [...data.roles];
    } else if (data.role) {
      allRoles = [data.role, ...(Array.isArray(data.additionalRoles) ? data.additionalRoles : [])];
    }
    allRoles = [...new Set(allRoles.filter(Boolean))];
    if (allRoles.includes("society_admin")) {
      allRoles = ["society_admin", ...allRoles.filter((r) => r !== "society_admin")];
      const count = await Membership.countDocuments({ societyId: data.societyId, role: "society_admin", isActive: true });
      if (count >= 2) {
        throw new AppError("Maximum 2 Society Admins allowed per society", 400);
      }
    }
    data.role = allRoles[0] || "resident";
    data.additionalRoles = allRoles.slice(1);
    delete data.roles;
    return Membership.create(data);
  }

  async addUnitsToMembership(membershipId, unitIds) {
    return Membership.findByIdAndUpdate(
      membershipId,
      { $addToSet: { units: { $each: unitIds } } },
      { new: true }
    );
  }

  async updateRole(id, roleOrData, assignedWings) {
    let role;
    let roles = [];
    let additionalRoles = [];
    let wings = assignedWings;

    if (typeof roleOrData === "object" && roleOrData !== null) {
      role = roleOrData.role;
      roles = roleOrData.roles || [];
      additionalRoles = roleOrData.additionalRoles || [];
      if (roleOrData.assignedWings !== undefined) {
        wings = roleOrData.assignedWings;
      }
    } else {
      role = roleOrData;
    }

    let allRoles = [];
    if (Array.isArray(roles) && roles.length > 0) {
      allRoles = [...roles];
    } else if (role) {
      allRoles = [role, ...(Array.isArray(additionalRoles) ? additionalRoles : [])];
    }
    allRoles = [...new Set(allRoles.filter(Boolean))];

    const existing = await Membership.findById(id);
    if (!existing) throw new AppError("Membership not found", 404);
    const existingRoles = [existing.role, ...(existing.additionalRoles || [])].filter(Boolean);

    // If society_admin is in allRoles, prioritize it as the primary role
    if (allRoles.includes("society_admin")) {
      allRoles = ["society_admin", ...allRoles.filter((r) => r !== "society_admin")];
    }

    const primaryRole = allRoles[0] || role || "resident";
    const newAdditionalRoles = allRoles.slice(1);

    // Enforce max 2 society_admin per society
    if (allRoles.includes("society_admin") && !existingRoles.includes("society_admin")) {
      const count = await Membership.countDocuments({ societyId: existing.societyId, role: "society_admin", isActive: true });
      if (count >= 2) {
        throw new AppError("Maximum 2 Society Admins allowed per society", 400);
      }
    }

    const update = {
      role: primaryRole,
      additionalRoles: newAdditionalRoles,
    };

    if (allRoles.includes("wing_admin")) {
      const parsedWings = Array.isArray(wings)
        ? wings.map((w) => String(w).trim().toUpperCase()).filter(Boolean)
        : (existing.assignedWings || []);
      if (parsedWings.length === 0) {
        throw new AppError("Wing Admin requires at least one wing assignment", 400);
      }
      const invalid = parsedWings.filter((w) => !/^[A-Z0-9]{1,10}$/.test(w));
      if (invalid.length) throw new AppError(`Invalid wing names: ${invalid.join(", ")}`, 400);
      update.assignedWings = parsedWings;
    } else {
      update.assignedWings = [];
    }

    return Membership.findByIdAndUpdate(id, update, { new: true, runValidators: true });
  }

  async removeWingAdminRole(id, wing) {
    const existing = await Membership.findById(id);
    if (!existing) throw new AppError("Membership not found", 404);
    const targetWing = String(wing || "").trim().toUpperCase();
    const remaining = (existing.assignedWings || []).filter((w) => String(w).toUpperCase() !== targetWing);
    if (remaining.length > 0) {
      return Membership.findByIdAndUpdate(id, { assignedWings: remaining }, { new: true, runValidators: true });
    }
    // No wings left: if additionalRoles contains wing_admin, remove it but keep primary role
    const isAdditionalWingAdmin = (existing.additionalRoles || []).includes("wing_admin");
    if (isAdditionalWingAdmin) {
      const additional = (existing.additionalRoles || []).filter((r) => r !== "wing_admin");
      return Membership.findByIdAndUpdate(id, { additionalRoles: additional, assignedWings: [] }, { new: true, runValidators: true });
    }
    // primary wing_admin -> demote to owner
    return Membership.findByIdAndUpdate(id, { role: "owner", assignedWings: [], additionalRoles: [] }, { new: true, runValidators: true });
  }

  async deactivate(id) {
    return Membership.findByIdAndUpdate(id, { isActive: false }, { new: true });
  }

  async countAdmins(societyId) {
    return Membership.countDocuments({
      societyId,
      role: { $in: ["super_admin", "society_admin"] },
      isActive: true,
    });
  }
}

module.exports = new MembershipService();
