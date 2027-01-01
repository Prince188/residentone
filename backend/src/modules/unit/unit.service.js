const mongoose = require("mongoose");
const crypto = require("crypto");
const { Unit } = require("./unit.model");
const { UnitHistory } = require("./unit-history.model");
const { User } = require("../user/user.model");
const { Membership } = require("../membership/membership.model");
const { Society } = require("../society/society.model");
const { AppError } = require("../../shared/utils/errors");
const { isPlaceholderEmail, sanitizeDisplayEmail } = require("../../shared/utils/email");
const { ROLE_HIERARCHY, DEFAULT_ACCOUNT_ROLE } = require("../../shared/types");
const ExcelJS = require("exceljs");
const {
  UNASSIGNED_LABEL,
  UNASSIGNED_MASK,
  applyUnassignedRowStyle,
  sanitizeExcelValue,
  sanitizeRowValues,
} = require("../../shared/utils/excel-unassigned");

const INVITE_EXPIRY_DAYS = 7;

function normalizePhone(value) {
  return String(value || "").replace(/\D/g, "");
}

function escapeRegExp(value) {
  return String(value).replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

async function findUserByPhone(phone) {
  const digits = normalizePhone(phone);
  if (!digits) return null;
  const exact = await User.findOne({ phone: phone.trim() });
  if (exact) return exact;
  return User.findOne({ phone: new RegExp(`${digits}$`) });
}

class UnitService {
  async ensureUnitsForSociety(societyId, query = {}) {
    const society = await Society.findById(societyId).lean();
    if (!society) throw new AppError("Society not found", 404);

    const totalUnits = society.totalUnits || 0;
    if (totalUnits <= 0) return { units: [], counts: { all: 0, owner: 0, renter: 0, vacant: 0 } };

    const existing = await Unit.find({ societyId: society._id })
      .select("label doorNo block")
      .lean();
    // If wings already exist (apartment with block), don't create sequential 1..N duplicates that cause General wing doubling
    const hasWingedUnits = existing.some((u) => Boolean(u.block));
    if (hasWingedUnits) {
      // Auto-cleanup legacy General sequential houses for apartments (created before wing structure)
      if (society.societyType !== "row_house") {
        const generalCount = existing.filter((u) => !u.block).length;
        if (generalCount > 0 && existing.length > totalUnits) {
          try {
            await Unit.deleteMany({ societyId: society._id, block: null });
            // also block empty string
            await Unit.deleteMany({ societyId: society._id, block: "" });
            const cleaned = await Unit.find({ societyId: society._id }).lean();
            if (cleaned.length >= totalUnits) return this.listUnits(societyId, query);
          } catch (_) {}
        }
      }
      // If count already matches totalUnits, skip
      if (existing.length >= totalUnits) return this.listUnits(societyId, query);
      // If winged but count less than totalUnits, still skip sequential creation - wing structure is authoritative
      // Only create sequential for row_house without wings
      if (society.societyType !== "row_house") return this.listUnits(societyId, query);
    }
    const existingLabels = new Set(existing.map((u) => String(u.label)));

    const propertyType = society.societyType === "row_house" ? "row_house" : "flat";
    const missing = [];
    for (let n = 1; n <= totalUnits; n += 1) {
      const label = String(n);
      if (!existingLabels.has(label)) {
        missing.push({
          societyId: society._id,
          propertyType,
          label,
          doorNo: label,
          unitNumber: n,
        });
      }
    }
    if (missing.length > 0) {
      try {
        await Unit.insertMany(missing, { ordered: false });
      } catch (error) {
        if (error && error.code !== 11000) throw error;
      }
    }

    return this.listUnits(societyId, query);
  }

  async bulkGenerateFromStructure(societyId, structure) {
    const society = await Society.findById(societyId).lean();
    if (!society) throw new AppError("Society not found", 404);

    const wings = Array.isArray(structure?.wings) ? structure.wings : [];
    const globalNumbering = structure?.numberingMode === "sequential" ? "sequential" : "floor_based";
    if (wings.length === 0) throw new AppError("At least one wing is required", 400);

    const existing = await Unit.find({ societyId: society._id }).select("label").lean();
    const existingLabels = new Set(existing.map((u) => String(u.label)));
    const propertyType = society.societyType === "row_house" ? "row_house" : "flat";

    const toCreate = [];
    let unitCounter = existing.length + 1;

    for (const wing of wings) {
      const wingName = String(wing.name || "").trim().toUpperCase();
      if (!wingName) throw new AppError("Wing name is required", 400);
      if (!/^[A-Z0-9]{1,10}$/.test(wingName)) throw new AppError(`Invalid wing name: ${wingName}`, 400);
      const floors = Number(wing.floors);
      if (!Number.isInteger(floors) || floors < 1 || floors > 100) throw new AppError(`Invalid floors for wing ${wingName}`, 400);
      const numberingMode = wing.numberingMode === "sequential" || wing.numberingMode === "floor_based" ? wing.numberingMode : globalNumbering;
      const hasGround = Boolean(wing.hasGround);
      const groundFlats = Number.isInteger(wing.groundFlats) ? wing.groundFlats : (hasGround ? 2 : 0);
      const defaultPerFloor = Number.isInteger(wing.defaultPerFloor) && wing.defaultPerFloor >= 0 ? wing.defaultPerFloor : 4;
      const perFloorMap = wing.perFloorMap && typeof wing.perFloorMap === "object" ? wing.perFloorMap : {};

      let seqCounter = 1;
      for (let f = hasGround ? 0 : 1; f <= floors; f += 1) {
        const key = String(f);
        let count;
        if (f === 0) count = groundFlats;
        else if (perFloorMap[key] !== undefined) count = Number(perFloorMap[key]);
        else if (perFloorMap[String(f)] !== undefined) count = Number(perFloorMap[String(f)]);
        else count = defaultPerFloor;
        count = Number(count);
        if (!Number.isInteger(count) || count < 0 || count > 50) throw new AppError(`Invalid flat count for wing ${wingName} floor ${f === 0 ? "G" : f}`, 400);
        for (let door = 1; door <= count; door += 1) {
          let label;
          let floorStr;
          let doorNo;
          if (numberingMode === "sequential") {
            label = `${wingName}-${seqCounter}`;
            floorStr = f === 0 ? "G" : String(f);
            doorNo = String(seqCounter);
            seqCounter += 1;
          } else {
            if (f === 0) {
              label = `${wingName}-G${door}`;
              floorStr = "G";
              doorNo = `G${door}`;
            } else {
              label = `${wingName}-${f}0${door}`;
              floorStr = String(f);
              doorNo = `${f}0${door}`;
            }
          }
          if (existingLabels.has(label)) continue;
          existingLabels.add(label);
          toCreate.push({
            societyId: society._id,
            propertyType,
            label,
            block: wingName,
            floor: floorStr,
            doorNo,
            unitNumber: unitCounter++,
          });
        }
      }
    }

    if (toCreate.length > 0) {
      try {
        await Unit.insertMany(toCreate, { ordered: false });
      } catch (error) {
        if (!error || error.code !== 11000) throw error;
      }
    }
    return this.listUnits(societyId);
  }

  async listUnits(societyId, query = {}) {
    const filter = { societyId };

    // Occupancy status filter
    if (query.status === "owner") {
      filter.ownerId = { $ne: null };
      filter.tenantId = null;
    } else if (query.status === "renter") {
      filter.tenantId = { $ne: null };
    } else if (query.status === "vacant") {
      filter.ownerId = null;
      filter.tenantId = null;
    }

    if (query.wing || query.block) {
      filter.block = new RegExp(`^${escapeRegExp(String(query.wing || query.block).trim())}$`, "i");
    }

    // Search query
    const rawSearch = String(query.search || query.q || "").trim();
    if (rawSearch) {
      const rx = new RegExp(escapeRegExp(rawSearch), "i");
      const digits = normalizePhone(rawSearch);
      const userConditions = [{ name: rx }, { email: rx }, { vehicles: rx }];
      if (digits.length >= 3) {
        userConditions.push({ phone: new RegExp(`${digits}$`) });
      }
      const matchedUsers = await User.find({ $or: userConditions }).select("_id").lean();
      const matchedUserIds = matchedUsers.map((u) => u._id);

      const { FamilyMember } = require("../family-member/family-member.model");
      const matchedFam = await FamilyMember.find({
        societyId,
        isActive: true,
        $or: [{ name: rx }, { relation: rx }, { phone: rx }],
      }).select("unitId addedBy").lean();
      const famUnitIds = matchedFam.map((f) => f.unitId).filter(Boolean);
      const famUserIds = matchedFam.map((f) => f.addedBy).filter(Boolean);

      const orConditions = [
        { label: rx },
        { doorNo: rx },
        { block: rx },
      ];
      if (famUnitIds.length > 0) {
        orConditions.push({ _id: { $in: famUnitIds } });
      }
      const combinedUserIds = Array.from(new Set([...matchedUserIds, ...famUserIds]));
      if (combinedUserIds.length > 0) {
        orConditions.push({ ownerId: { $in: combinedUserIds } });
        orConditions.push({ tenantId: { $in: combinedUserIds } });
      }
      filter.$or = orConditions;
    }

    // Society-wide occupancy counts for UI tabs
    const [totalAll, totalOwner, totalRenter, totalVacant] = await Promise.all([
      Unit.countDocuments({ societyId }),
      Unit.countDocuments({ societyId, ownerId: { $ne: null }, tenantId: null }),
      Unit.countDocuments({ societyId, tenantId: { $ne: null } }),
      Unit.countDocuments({ societyId, ownerId: null, tenantId: null }),
    ]);
    const counts = {
      all: totalAll,
      owner: totalOwner,
      renter: totalRenter,
      vacant: totalVacant,
    };

    // If pagination requested (?page=1)
    if (query.page) {
      const { parsePagination, buildPaginationMeta } = require("../../shared/utils/pagination");
      const { page, limit, skip } = parsePagination(query, 15);

      const [units, totalFiltered] = await Promise.all([
        Unit.find(filter)
          .sort({ unitNumber: 1, label: 1 })
          .skip(skip)
          .limit(limit)
          .populate("ownerId", "name email phone vehicles occupation familyMembers isActive createdAt")
          .populate("tenantId", "name email phone vehicles occupation familyMembers isActive createdAt")
          .lean(),
        Unit.countDocuments(filter),
      ]);

      await this.attachMembershipToUnits(societyId, units);

      return {
        units,
        pagination: buildPaginationMeta(totalFiltered, page, limit),
        counts,
      };
    }

    // Unpaginated fallback (for existing callers)
    const units = await Unit.find(filter)
      .sort({ unitNumber: 1, label: 1 })
      .populate("ownerId", "name email phone vehicles occupation familyMembers isActive createdAt")
      .populate("tenantId", "name email phone vehicles occupation familyMembers isActive createdAt")
      .lean();

    await this.attachMembershipToUnits(societyId, units);

    return {
      units,
      counts,
    };
  }

  async attachMembershipToUnits(societyId, units) {
    if (!units || units.length === 0) return;
    const residentIds = [];
    for (const u of units) {
      if (u.ownerId?._id) residentIds.push(u.ownerId._id);
      if (u.tenantId?._id) residentIds.push(u.tenantId._id);
    }
    if (residentIds.length === 0) return;
    const memberships = await Membership.find({ societyId, userId: { $in: residentIds } })
      .select("userId vehicles familyMembers")
      .lean();
    const memMap = new Map(memberships.map((m) => [String(m.userId), m]));
    for (const u of units) {
      for (const key of ["ownerId", "tenantId"]) {
        if (u[key]?._id) {
          const mem = memMap.get(String(u[key]._id));
          if (mem) {
            if (Array.isArray(mem.vehicles)) {
              u[key].vehicles = mem.vehicles;
            }
            if (mem.familyMembers !== undefined && mem.familyMembers !== null) {
              u[key].familyMembers = mem.familyMembers;
            }
          }
        }
      }
    }
  }

  mapUnitCard(unit) {
    const mapResident = (u) =>
      u
        ? {
            id: u._id,
            name: u.name,
            email: u.email,
            phone: u.phone,
            vehicles: u.vehicles || [],
            occupation: u.occupation || "",
            familyMembers: u.familyMembers ?? null,
            isActive: u.isActive,
            createdAt: u.createdAt,
          }
        : null;
    return {
      id: unit._id,
      label: unit.label,
      doorNo: unit.doorNo,
      block: unit.block || null,
      floor: unit.floor || null,
      propertyType: unit.propertyType || null,
      unitNumber: unit.unitNumber || null,
      unitType: unit.unitType || "2bhk",
      isAssigned: Boolean(unit.ownerId),
      isRented: Boolean(unit.tenantId),
      hasPendingInvite: Boolean(unit.inviteToken && unit.inviteExpiresAt && new Date(unit.inviteExpiresAt) > new Date()),
      owner: mapResident(unit.ownerId),
      tenant: mapResident(unit.tenantId),
    };
  }

  async findUnitInSociety(societyId, unitId) {
    if (!mongoose.Types.ObjectId.isValid(unitId)) {
      throw new AppError("House not found", 404);
    }
    const unit = await Unit.findOne({ _id: unitId, societyId });
    if (!unit) throw new AppError("House not found", 404);

    // Auto-heal dangling references if referenced resident was deleted
    let dirty = false;
    if (unit.ownerId) {
      const ownerExists = await User.exists({ _id: unit.ownerId });
      if (!ownerExists) {
        unit.ownerId = null;
        dirty = true;
      }
    }
    if (unit.tenantId) {
      const tenantExists = await User.exists({ _id: unit.tenantId });
      if (!tenantExists) {
        unit.tenantId = null;
        dirty = true;
      }
    }
    if (dirty) {
      await unit.save();
    }

    return unit;
  }

  async getUnitDetail(societyId, unitId) {
    const unit = await this.findUnitInSociety(societyId, unitId);
    const populated = await unit.populate("ownerId", "name email phone vehicles occupation familyMembers isActive createdAt");
    await populated.populate("tenantId", "name email phone vehicles occupation familyMembers isActive createdAt");

    const { FamilyMember } = require("../family-member/family-member.model");
    const residentIds = [populated.ownerId?._id, populated.tenantId?._id].filter(Boolean);

    const [card, society, familyMembers, memberships, residencyHistory] = await Promise.all([
      Promise.resolve(this.mapUnitCard(populated)),
      Society.findById(societyId).select("name").lean(),
      residentIds.length > 0
        ? FamilyMember.find({
            societyId,
            isActive: true,
            addedBy: { $in: residentIds },
            $or: [{ unitId: unit._id }, { unitId: null }],
          })
            .populate("addedBy", "name")
            .sort({ createdAt: -1 })
            .lean()
        : Promise.resolve([]),
      residentIds.length > 0
        ? Membership.find({ societyId, userId: { $in: residentIds } })
            .select("userId vehicles familyMembers")
            .lean()
        : Promise.resolve([]),
      UnitHistory.find({ societyId, unitId: unit._id })
        .sort({ assignedAt: -1, createdAt: -1 })
        .lean(),
    ]);

    const membershipMap = new Map(memberships.map((m) => [String(m.userId), m]));
    for (const key of ["owner", "tenant"]) {
      if (card[key]) {
        const mem = membershipMap.get(String(card[key].id));
        if (mem) {
          if (Array.isArray(mem.vehicles)) {
            card[key].vehicles = mem.vehicles;
          }
          if (mem.familyMembers !== undefined && mem.familyMembers !== null) {
            card[key].familyMembers = mem.familyMembers;
          }
        }
      }
    }

    const formattedFamily = familyMembers.map((m) => ({
      id: m._id,
      name: m.name,
      relation: m.relation,
      phone: m.phone || "",
      occupation: m.occupation || "",
      addedBy: m.addedBy ? { id: m.addedBy._id, name: m.addedBy.name } : null,
      createdAt: m.createdAt,
    }));

    return {
      ...card,
      societyName: society ? society.name : null,
      familyMembers: formattedFamily,
      familyCount: formattedFamily.length,
      residencyHistory: (residencyHistory || []).map((h) => ({
        id: h._id,
        userId: h.userId,
        name: h.userName,
        phone: h.userPhone || "",
        residentType: h.residentType,
        assignedAt: h.assignedAt,
        unassignedAt: h.unassignedAt,
        isCurrent: !h.unassignedAt,
      })),
    };
  }

  async linkOwnerToUnit(user, unit, desiredRole = "owner") {
    let membership = await Membership.findOne({ userId: user._id, societyId: unit.societyId });
    if (!membership) {
      return Membership.create({
        userId: user._id,
        societyId: unit.societyId,
        role: desiredRole,
        units: [unit._id],
        vehicles: [],
        familyMembers: 0,
      });
    }
    if (!membership.units) membership.units = [];
    if (!membership.units.some((u) => String(u) === String(unit._id))) {
      membership.units.push(unit._id);
    }
    if (ROLE_HIERARCHY[membership.role] < ROLE_HIERARCHY[desiredRole]) {
      membership.role = desiredRole;
    }
    membership.isActive = true;
    return membership.save();
  }

  async applyResidentProfile(userId, payload, societyId = null) {
    const userUpdate = {};
    const membershipUpdate = {};
    if (Array.isArray(payload.vehicles)) {
      const cleanVehicles = payload.vehicles.map((v) => String(v).trim().toUpperCase()).filter(Boolean);
      if (societyId && cleanVehicles.length > 0) {
        const userService = require("../user/user.service");
        await userService.validateUniqueVehiclesInSociety(userId, societyId, cleanVehicles);
      }
      if (societyId) {
        membershipUpdate.vehicles = cleanVehicles;
      } else {
        userUpdate.vehicles = cleanVehicles;
      }
    }
    if (payload.occupation !== undefined && payload.occupation !== null) {
      userUpdate.occupation = String(payload.occupation).trim();
    }
    if (payload.familyMembers !== undefined && payload.familyMembers !== null && payload.familyMembers !== "") {
      if (societyId) {
        membershipUpdate.familyMembers = Number(payload.familyMembers);
      } else {
        userUpdate.familyMembers = Number(payload.familyMembers);
      }
    }
    if (Object.keys(userUpdate).length > 0) {
      await User.findByIdAndUpdate(userId, { $set: userUpdate });
    }
    if (societyId && Object.keys(membershipUpdate).length > 0) {
      await Membership.findOneAndUpdate({ userId, societyId }, { $set: membershipUpdate });
    }
  }

  async createOrFindOwner(payload) {
    const cleanEmail = String(payload.email || "").trim().toLowerCase();
    const user = await findUserByPhone(payload.phone);
    if (user) {
      // If existing user had a missing or legacy placeholder email, upgrade it to their real email
      if (cleanEmail && (!user.email || isPlaceholderEmail(user.email))) {
        const existingEmail = await User.findOne({ email: cleanEmail, _id: { $ne: user._id } });
        if (existingEmail) {
          throw new AppError(
            "A user with this email already exists. Use a different email.",
            409
          );
        }
        user.email = cleanEmail;
        await user.save();
      }
      return { user, credentialsCreated: false };
    }

    if (!payload.name) {
      throw new AppError("Name is required to create a new owner account", 400);
    }
    if (!cleanEmail) {
      throw new AppError("Email address is required to create a resident account", 400);
    }

    const existingEmail = await User.findOne({ email: cleanEmail });
    if (existingEmail) {
      throw new AppError(
        "A user with this email already exists. Use a different email.",
        409
      );
    }

    // Username and password are both the owner's phone number.
    const created = await User.create({
      name: payload.name.trim(),
      email: cleanEmail,
      phone: payload.phone.trim(),
      role: [DEFAULT_ACCOUNT_ROLE],
      passwordHash: normalizePhone(payload.phone),
      requiresPasswordChange: true,
    });
    return { user: created, credentialsCreated: true };
  }

  async searchUsers(query) {
    const raw = String(query || "").trim();
    if (!raw) return [];

    const digits = normalizePhone(raw);
    // DPDP Protection & Anti-Harvesting: Require at least 10 digits for phone lookup to prevent number harvesting
    if (digits.length < 10) return [];

    const last10 = digits.slice(-10);
    const users = await User.find({
      $or: [
        { phone: raw },
        { phone: `+91${last10}` },
        { phone: new RegExp(`${last10}$`) },
      ],
    })
      .select("name email phone occupation createdAt")
      .limit(1)
      .lean();

    return users.map((u) => ({
      id: u._id,
      name: u.name,
      email: sanitizeDisplayEmail(u.email),
      phone: u.phone,
      occupation: u.occupation || "",
    }));
  }

  async checkOwner(societyId, unitId, phone) {
    await this.findUnitInSociety(societyId, unitId);
    const user = await findUserByPhone(phone);
    if (!user) return { exists: false, user: null };

    return {
      exists: true,
      user: {
        id: user._id,
        name: user.name,
        email: sanitizeDisplayEmail(user.email),
        phone: user.phone,
        occupation: user.occupation || "",
      },
    };
  }

  async recordUnitAssignmentHistory({ societyId, unitId, user, residentType, assignedBy = null }) {
    try {
      if (!societyId || !unitId || !user?._id) return;
      const now = new Date();
      await UnitHistory.updateMany(
        { societyId, unitId, residentType, unassignedAt: null },
        { $set: { unassignedAt: now, unassignedBy: assignedBy || null } }
      );
      await UnitHistory.create({
        societyId,
        unitId,
        userId: user._id,
        userName: user.name || "Resident",
        userPhone: user.phone || "",
        residentType,
        assignedAt: now,
        unassignedAt: null,
        assignedBy: assignedBy || null,
      });
    } catch (_) {}
  }

  async cleanupResidentUnitLinks({ societyId, unit, targetUserId, role, unassignedBy = null }) {
    const now = new Date();
    const membershipBefore = await Membership.findOne({ userId: targetUserId, societyId }).lean();

    await Membership.updateOne(
      { userId: targetUserId, societyId },
      { $pull: { units: unit._id } }
    );
    const membershipAfter = await Membership.findOne({ userId: targetUserId, societyId });
    if (
      membershipAfter &&
      ["owner", "tenant", "resident"].includes(membershipAfter.role) &&
      (!membershipAfter.units || membershipAfter.units.length === 0)
    ) {
      membershipAfter.isActive = false;
      await membershipAfter.save();
    }

    // Close open residency history (or backfill if assigned prior to UnitHistory tracking)
    try {
      const closed = await UnitHistory.updateMany(
        { societyId, unitId: unit._id, userId: targetUserId, residentType: role, unassignedAt: null },
        { $set: { unassignedAt: now, unassignedBy: unassignedBy || null } }
      );
      if (!closed || closed.matchedCount === 0) {
        const pastUser = await User.findById(targetUserId).select("name phone createdAt").lean();
        if (pastUser) {
          await UnitHistory.create({
            societyId,
            unitId: unit._id,
            userId: targetUserId,
            userName: pastUser.name || "Resident",
            userPhone: pastUser.phone || "",
            residentType: role,
            assignedAt: membershipBefore?.joinedAt || membershipBefore?.createdAt || unit.createdAt || now,
            unassignedAt: now,
            unassignedBy: unassignedBy || null,
          });
        }
      }
    } catch (_) {}

    // Clean up or relocate FamilyMember records linked to this unit for the departing resident
    const departedUserIds = [String(targetUserId)];
    try {
      const { FamilyMember } = require("../family-member/family-member.model");
      const remainingUnits = (membershipAfter?.units || []).filter(Boolean);
      const remainingUnitId = remainingUnits.length > 0 ? remainingUnits[0] : null;

      const familyDocs = await FamilyMember.find({
        societyId,
        addedBy: targetUserId,
        isActive: true,
        $or: [{ unitId: unit._id }, ...(remainingUnitId ? [] : [{ unitId: null }])],
      }).lean();

      const famUserIds = familyDocs.map((f) => f.userId).filter(Boolean);
      famUserIds.forEach((id) => departedUserIds.push(String(id)));

      if (remainingUnitId) {
        await FamilyMember.updateMany(
          { societyId, addedBy: targetUserId, unitId: unit._id, isActive: true },
          { $set: { unitId: remainingUnitId } }
        );
        if (famUserIds.length > 0) {
          await Membership.updateMany(
            { societyId, userId: { $in: famUserIds } },
            { $pull: { units: unit._id } }
          );
          await Membership.updateMany(
            { societyId, userId: { $in: famUserIds } },
            { $addToSet: { units: remainingUnitId } }
          );
        }
      } else {
        await FamilyMember.updateMany(
          {
            societyId,
            addedBy: targetUserId,
            isActive: true,
            $or: [{ unitId: unit._id }, { unitId: null }],
          },
          { $set: { unitId: null, isActive: false } }
        );
        if (famUserIds.length > 0) {
          await Membership.updateMany(
            { societyId, userId: { $in: famUserIds } },
            { $pull: { units: unit._id } }
          );
          await Membership.updateMany(
            {
              societyId,
              userId: { $in: famUserIds },
              role: "resident",
              $or: [{ units: { $exists: false } }, { units: { $size: 0 } }],
            },
            { $set: { isActive: false } }
          );
        }
      }
    } catch (_) {}

    // Clear votes/responses cast by the departing household on currently ACTIVE (open & unexpired)
    // polls/surveys for this unit so an incoming resident can still participate.
    // Closed/expired polls & surveys remain untouched to preserve historical results.
    try {
      const { Poll, PollVote } = require("../poll/poll.model");
      const activePolls = await Poll.find({
        societyId,
        isActive: true,
        status: "active",
        endDate: { $gt: now },
      })
        .select("_id")
        .lean();
      if (activePolls.length > 0) {
        const activePollIds = activePolls.map((p) => p._id);
        const votesToRemove = await PollVote.find({
          societyId,
          pollId: { $in: activePollIds },
          unitId: unit._id,
          userId: { $in: departedUserIds },
        }).lean();
        if (votesToRemove.length > 0) {
          const pollOps = votesToRemove.map((v) => {
            const updatePath = `options.${v.selectedOptionIndex}.votes`;
            return {
              updateOne: {
                filter: { _id: v.pollId, [updatePath]: { $gt: 0 } },
                update: { $inc: { [updatePath]: -1 } },
              },
            };
          });
          await Promise.all([
            Poll.bulkWrite(pollOps),
            PollVote.deleteMany({ _id: { $in: votesToRemove.map((v) => v._id) } }),
          ]);
        }
      }
    } catch (_) {}

    try {
      const { Survey, SurveyResponse } = require("../survey/survey.model");
      const activeSurveys = await Survey.find({
        societyId,
        isActive: true,
        status: "active",
        endDate: { $gt: now },
      })
        .select("_id")
        .lean();
      if (activeSurveys.length > 0) {
        await SurveyResponse.deleteMany({
          societyId,
          surveyId: { $in: activeSurveys.map((s) => s._id) },
          unitId: unit._id,
          userId: { $in: departedUserIds },
        });
      }
    } catch (_) {}
  }

  async assignOwner(societyId, unitId, payload, actorUserId = null) {
    const unit = await this.findUnitInSociety(societyId, unitId);
    const isRenter = payload.residentType === "renter";

    if (isRenter) {
      if (unit.tenantId) {
        throw new AppError("This house already has a renter", 409);
      }
      // Allow renter even if owner exists (owner + renter can co-exist)
    } else if (unit.ownerId) {
      throw new AppError("This house already has an owner assigned", 409);
    }

    const { user, credentialsCreated } = await this.createOrFindOwner(payload);

    if (isRenter) {
      await this.linkOwnerToUnit(user, unit, "tenant");
      unit.tenantId = user._id;
    } else {
      await this.linkOwnerToUnit(user, unit, "owner");
      unit.ownerId = user._id;
    }
    await this.applyResidentProfile(user._id, payload, societyId);
    unit.inviteToken = null;
    unit.inviteExpiresAt = null;
    await unit.save();
    await this.recordUnitAssignmentHistory({
      societyId,
      unitId: unit._id,
      user,
      residentType: isRenter ? "tenant" : "owner",
      assignedBy: actorUserId,
    });
    await unit.populate("ownerId", "name email phone vehicles familyMembers occupation isActive createdAt");
    await unit.populate("tenantId", "name email phone vehicles familyMembers occupation isActive createdAt");
    await this.attachMembershipToUnits(societyId, [unit]);

    try {
      const { FamilyMember } = require("../family-member/family-member.model");
      await FamilyMember.updateMany(
        { addedBy: user._id, isActive: true, $or: [{ societyId: null }, { unitId: null }] },
        { $set: { societyId, unitId: unit._id } }
      );
    } catch (_) {}

    return {
      unit: this.mapUnitCard(unit),
      credentialsCreated,
      loginUsername: user.phone,
      temporaryPassword: credentialsCreated ? normalizePhone(user.phone) : null,
      message: credentialsCreated
        ? `${isRenter ? "Renter" : "Owner"} account created. Login username and password are both ${user.phone}.`
        : `${user.name} already had an account. Their existing credentials still work.`,
    };
  }

  async unassignOwner(societyId, unitId, residentType, actorUserId = null) {
    const unit = await this.findUnitInSociety(societyId, unitId);

    if (residentType === "renter") {
      if (!unit.tenantId) throw new AppError("No renter assigned to this house", 409);
      await this.cleanupResidentUnitLinks({
        societyId,
        unit,
        targetUserId: unit.tenantId,
        role: "tenant",
        unassignedBy: actorUserId,
      });
      unit.tenantId = null;
    } else if (residentType === "owner") {
      if (!unit.ownerId) throw new AppError("No owner assigned to this house", 409);
      await this.cleanupResidentUnitLinks({
        societyId,
        unit,
        targetUserId: unit.ownerId,
        role: "owner",
        unassignedBy: actorUserId,
      });
      unit.ownerId = null;
    } else {
      if (!unit.ownerId && !unit.tenantId) {
        throw new AppError("This house has no resident assigned", 409);
      }
      if (unit.ownerId) {
        await this.cleanupResidentUnitLinks({
          societyId,
          unit,
          targetUserId: unit.ownerId,
          role: "owner",
          unassignedBy: actorUserId,
        });
        unit.ownerId = null;
      }
      if (unit.tenantId) {
        await this.cleanupResidentUnitLinks({
          societyId,
          unit,
          targetUserId: unit.tenantId,
          role: "tenant",
          unassignedBy: actorUserId,
        });
        unit.tenantId = null;
      }
    }

    unit.inviteToken = null;
    unit.inviteExpiresAt = null;
    await unit.save();

    return this.mapUnitCard(unit);
  }

  async createInviteLink(societyId, unitId, frontendUrl, residentType = "owner") {
    const unit = await this.findUnitInSociety(societyId, unitId);
    const isRenter = residentType === "renter";
    if (isRenter) {
      if (unit.tenantId) throw new AppError("This house already has a renter", 409);
    } else {
      if (unit.ownerId) throw new AppError("This house already has an owner assigned", 409);
    }

    unit.inviteToken = crypto.randomBytes(24).toString("hex");
    unit.inviteExpiresAt = new Date(Date.now() + INVITE_EXPIRY_DAYS * 24 * 60 * 60 * 1000);
    unit.inviteResidentType = residentType === "renter" ? "renter" : "owner";
    await unit.save();

    const base = (frontendUrl || "").replace(/\/$/, "");
    return {
      inviteUrl: `${base}/house-invite/${unit.inviteToken}`,
      expiresAt: unit.inviteExpiresAt,
    };
  }

  async getInvitePreview(token) {
    const unit = await Unit.findOne({ inviteToken: token }).lean();
    if (!unit || !unit.inviteExpiresAt || new Date(unit.inviteExpiresAt) < new Date()) {
      throw new AppError("This invite link is invalid or has expired", 410);
    }
    const society = await Society.findById(unit.societyId).lean();
    return {
      societyName: society ? society.name : "",
      houseNumber: unit.label,
      residentType: unit.inviteResidentType || "owner",
    };
  }

  async submitInvite(token, payload) {
    const unit = await Unit.findOne({ inviteToken: token });
    if (!unit || !unit.inviteExpiresAt || new Date(unit.inviteExpiresAt) < new Date()) {
      throw new AppError("This invite link is invalid or has expired", 410);
    }
    const isRenter = (unit.inviteResidentType || "owner") === "renter";
    if (isRenter && unit.tenantId) {
      const tenantExists = await User.exists({ _id: unit.tenantId });
      if (!tenantExists) {
        unit.tenantId = null;
        await unit.save();
      }
    }
    if (!isRenter && unit.ownerId) {
      const ownerExists = await User.exists({ _id: unit.ownerId });
      if (!ownerExists) {
        unit.ownerId = null;
        await unit.save();
      }
    }
    if ((isRenter && unit.tenantId) || (!isRenter && unit.ownerId)) {
      throw new AppError("This house has already been claimed", 409);
    }

    const { user, credentialsCreated } = await this.createOrFindOwner(payload);

    await this.linkOwnerToUnit(user, unit, isRenter ? "tenant" : "owner");
    await this.applyResidentProfile(user._id, payload, unit.societyId);
    if (isRenter) {
      unit.tenantId = user._id;
    } else {
      unit.ownerId = user._id;
    }
    unit.inviteToken = null;
    unit.inviteExpiresAt = null;
    unit.inviteResidentType = "owner";
    await unit.save();
    await this.recordUnitAssignmentHistory({
      societyId: unit.societyId,
      unitId: unit._id,
      user,
      residentType: isRenter ? "tenant" : "owner",
    });

    try {
      const { FamilyMember } = require("../family-member/family-member.model");
      await FamilyMember.updateMany(
        { addedBy: user._id, isActive: true, $or: [{ societyId: null }, { unitId: null }] },
        { $set: { societyId: unit.societyId, unitId: unit._id } }
      );
    } catch (_) {}

    return {
      name: user.name,
      loginUsername: user.phone,
      credentialsCreated,
      message: credentialsCreated
        ? `Welcome ${user.name}! Your account is ready. Login username and password are both your phone number (${user.phone}).`
        : `Welcome back ${user.name}! House ${unit.label} is now linked to your existing account.`,
    };
  }

  async updateUnit(societyId, unitId, data) {
    const unit = await Unit.findOne({ _id: unitId, societyId, isActive: true });
    if (!unit) throw new AppError("Unit not found", 404);

    if (data.label !== undefined) unit.label = data.label.trim();
    if (data.doorNo !== undefined) unit.doorNo = data.doorNo ? data.doorNo.trim() : null;
    if (data.block !== undefined) unit.block = data.block ? data.block.trim() : null;
    if (data.floor !== undefined) unit.floor = data.floor;
    if (data.propertyType !== undefined) unit.propertyType = data.propertyType;
    if (data.unitType !== undefined) unit.unitType = data.unitType ? data.unitType.trim() : "2bhk";

    await unit.save();

    try {
      const s = require("../../socket");
      if (s.emitToSociety) s.emitToSociety(String(societyId), "unit:change", { action: "update", id: unit._id });
    } catch (_) {}

    return this.getUnitDetail(societyId, unit._id);
  }

  async deleteUnit(societyId, unitId) {
    const unit = await Unit.findOne({ _id: unitId, societyId, isActive: true });
    if (!unit) throw new AppError("Unit not found", 404);

    await Membership.updateMany(
      { societyId, units: unit._id },
      { $pull: { units: unit._id } }
    );

    const { FamilyMember } = require("../family-member/family-member.model");
    await FamilyMember.updateMany({ societyId, unitId: unit._id }, { $set: { unitId: null } });

    await Unit.findByIdAndDelete(unit._id);

    try {
      const s = require("../../socket");
      if (s.emitToSociety) s.emitToSociety(String(societyId), "unit:change", { action: "delete", id: unit._id });
    } catch (_) {}

    return { id: unit._id, deleted: true };
  }

  async getSocietyVehicles(societyId, query = {}) {
    const { Visitor } = require("../visitor/visitor.model");
    const search = String(query.search || "").trim().toLowerCase();
    const typeFilter = String(query.type || "all").toLowerCase();

    // 1. Fetch all Units in society to map resident vehicles
    const units = await Unit.find({ societyId, isActive: true })
      .populate("ownerId", "name email phone vehicles")
      .populate("tenantId", "name email phone vehicles")
      .lean();
    await this.attachMembershipToUnits(societyId, units);

    const residentMap = new Map();

    units.forEach((u) => {
      const flatLabel = `Flat ${u.label || u.unitNumber || u.doorNo || ""}`.trim();

      const processResident = (resUser, roleName) => {
        if (!resUser || !Array.isArray(resUser.vehicles)) return;

        resUser.vehicles.forEach((vStr) => {
          if (!vStr || typeof vStr !== "string") return;
          const plate = vStr.trim().toUpperCase();
          if (!plate) return;

          if (!residentMap.has(plate)) {
            residentMap.set(plate, {
              id: `res_${resUser._id}_${plate}`,
              plateNumber: plate,
              type: "resident",
              ownerId: resUser._id,
              ownerName: resUser.name || "Resident",
              ownerPhone: resUser.phone || "",
              role: roleName,
              flats: [flatLabel],
            });
          } else {
            const existing = residentMap.get(plate);
            if (!existing.flats.includes(flatLabel)) {
              existing.flats.push(flatLabel);
            }
          }
        });
      };

      processResident(u.ownerId, "Owner");
      processResident(u.tenantId, "Tenant");
    });

    let residentVehicles = Array.from(residentMap.values());

    // 2. Fetch Active Visitors currently inside the society (status = "inside")
    const activeVisitors = await Visitor.find({
      societyId,
      status: "inside",
      vehicleNumber: { $ne: "" },
    })
      .populate("unitId", "label doorNo unitNumber block")
      .populate("hostUserId", "name phone")
      .sort({ checkedInAt: -1, createdAt: -1 })
      .lean();

    const visitorVehicles = activeVisitors.map((v) => {
      const hostLabel = v.unitId ? `Flat ${v.unitId.label || v.unitId.unitNumber || ""}` : "";
      return {
        id: String(v._id),
        plateNumber: (v.vehicleNumber || "").trim().toUpperCase(),
        type: "visitor",
        visitorName: v.name || "Visitor",
        visitorPhone: v.phone || "",
        visitorType: v.visitorType || "guest",
        company: v.company || "",
        hostName: v.hostUserId?.name || "",
        visitingFlat: hostLabel,
        checkedInAt: v.checkedInAt || v.createdAt,
        status: v.status,
      };
    });

    // 3. Search Filter
    if (search) {
      residentVehicles = residentVehicles.filter((r) => {
        const plateMatch = r.plateNumber.toLowerCase().includes(search);
        const nameMatch = r.ownerName.toLowerCase().includes(search);
        const flatMatch = r.flats.some((f) => f.toLowerCase().includes(search));
        return plateMatch || nameMatch || flatMatch;
      });
    }

    let filteredVisitors = visitorVehicles;
    if (search) {
      filteredVisitors = visitorVehicles.filter((v) => {
        const plateMatch = v.plateNumber.toLowerCase().includes(search);
        const nameMatch = v.visitorName.toLowerCase().includes(search);
        const flatMatch = v.visitingFlat.toLowerCase().includes(search);
        const hostMatch = v.hostName.toLowerCase().includes(search);
        return plateMatch || nameMatch || flatMatch || hostMatch;
      });
    }

    let resultList = [];
    if (typeFilter === "resident") {
      resultList = residentVehicles;
    } else if (typeFilter === "visitor") {
      resultList = filteredVisitors;
    } else {
      resultList = [...residentVehicles, ...filteredVisitors];
    }

    return {
      residentVehicles,
      visitorVehicles: filteredVisitors,
      allVehicles: resultList,
      totalCount: resultList.length,
      residentCount: residentVehicles.length,
      visitorCount: filteredVisitors.length,
    };
  }

  async generateHousesExcelBuffer(societyId, options = {}) {
    const filter = options.filter || "all";
    const society = await Society.findById(societyId).select("name").lean();
    const societyName = society?.name || "Society";

    const { FamilyMember } = require("../family-member/family-member.model");

    // Fetch units and family members in parallel.
    // Intentionally UNPAGINATED: unlike the directory listing (page/limit), the
    // Excel export must include every active unit in the society, filtered only
    // by the requested occupancy option below. Do not add skip/limit here.
    const [units, familyMembers] = await Promise.all([
      Unit.find({ societyId, isActive: true })
        .populate("ownerId", "name phone email vehicles")
        .populate("tenantId", "name phone email vehicles")
        .sort({ block: 1, unitNumber: 1, label: 1 })
        .lean(),
      FamilyMember.find({ societyId, isActive: true })
        .populate("addedBy", "_id name")
        .populate("unitId", "_id label")
        .lean(),
    ]);

    // Apply Filter
    let filteredUnits = units;
    if (filter === "owner") {
      filteredUnits = units.filter((u) => u.ownerId && !u.tenantId);
    } else if (filter === "renter") {
      filteredUnits = units.filter((u) => Boolean(u.tenantId));
    } else if (filter === "vacant") {
      filteredUnits = units.filter((u) => !u.ownerId && !u.tenantId);
    }

    // Rules implementation:
    // Rule 1: If someone has >1 house, we show their details on every house, BUT their family members are assigned ONLY to their primary house (so family members are NOT added a 2nd time).
    // Rule 2: If a house is rented, we count and show ONLY the tenant's (renter's) family members, ignoring the non-resident owner's family members.
    // Rule 3: Total House Resident Count = 1 (Head/Resident: Owner or Tenant) + Family Member Count.

    const seenResidentIds = new Set();
    let totalSocietyPrimaryCount = 0;
    let totalSocietyFamilyCount = 0;

    const houseProcessedData = filteredUnits.map((unit) => {
      const isRented = Boolean(unit.tenantId);
      const isOwner = Boolean(unit.ownerId);
      const isVacant = !isRented && !isOwner;

      // Active resident living in the house (Rule 2: Tenant if rented, Owner if owned & occupied)
      const activeResident = isRented ? unit.tenantId : isOwner ? unit.ownerId : null;
      const activeResidentId = activeResident ? String(activeResident._id || activeResident) : null;

      let famList = [];

      if (activeResidentId) {
        if (!seenResidentIds.has(activeResidentId)) {
          seenResidentIds.add(activeResidentId);

          // Rule 2: Fetch family members belonging to active resident (tenant if rented, owner if owned)
          famList = familyMembers.filter(
            (m) => String(m.addedBy?._id || m.addedBy) === activeResidentId
          );
        } else {
          // Rule 1: Resident seen on a previous house. Do NOT add family members a 2nd time!
          famList = [];
        }
      }

      const famCount = famList.length;
      // Rule 3: Include the resident (Head of house) + family member count
      const headCount = isVacant ? 0 : 1;
      const totalHouseResidents = headCount + famCount;

      if (headCount > 0) totalSocietyPrimaryCount += 1;
      totalSocietyFamilyCount += famCount;

      return {
        unit,
        isRented,
        isVacant,
        status: isRented ? "Rented" : isOwner ? "Owner" : UNASSIGNED_LABEL,
        resident: activeResident || {},
        owner: unit.ownerId || {},
        tenant: unit.tenantId || {},
        famList,
        famCount,
        headCount,
        totalHouseResidents,
      };
    });

    const grandTotalSocietyResidents = totalSocietyPrimaryCount + totalSocietyFamilyCount;
    const unassignedCount = houseProcessedData.filter((item) => item.isVacant).length;
    const rentedCount = houseProcessedData.filter((item) => item.isRented).length;
    const ownerCount = houseProcessedData.filter((item) => !item.isVacant && !item.isRented).length;

    const workbook = new ExcelJS.Workbook();
    workbook.creator = "ResidentOne";
    workbook.created = new Date();

    const sheet = workbook.addWorksheet("Houses & Residents", {
      views: [{ state: "frozen", ySplit: 4 }],
    });

    // Page Title (Row 1)
    sheet.mergeCells(1, 1, 1, 17);
    const titleCell = sheet.getCell("A1");
    titleCell.value = sanitizeExcelValue(`${societyName}  —  Houses & Residents Directory`);
    titleCell.font = { size: 14, bold: true, color: { argb: "FF006948" } };
    titleCell.alignment = { horizontal: "center", vertical: "middle" };
    sheet.getRow(1).height = 28;

    // Subtitle (Row 2) - Demographics summary line
    sheet.mergeCells(2, 1, 2, 17);
    const subCell = sheet.getCell("A2");
    const dateStr = new Date().toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric" });
    const filterLabel = filter === "owner" ? "Owned Houses" : filter === "renter" ? "Rented Houses" : filter === "vacant" ? "Vacant Houses" : "All Houses";
    subCell.value = `Filter: ${filterLabel}  •  Total Units: ${filteredUnits.length}  •  Unassigned: ${unassignedCount}  •  Total Residents: ${grandTotalSocietyResidents} (${totalSocietyPrimaryCount} Primary + ${totalSocietyFamilyCount} Family)  •  Exported on ${dateStr}`;
    subCell.font = { size: 10, italic: true, color: { argb: "FF49454F" } };
    subCell.alignment = { horizontal: "center", vertical: "middle" };
    sheet.getRow(2).height = 20;

    // Blank row 3
    sheet.mergeCells(3, 1, 3, 17);
    sheet.getRow(3).height = 8;

    // Header (Row 4) - 17 Columns
    const headers = [
      "Sr No",
      "Flat Number",
      "Block / Wing",
      "Floor",
      "Occupancy Status",
      "Resident Name",
      "Resident Phone",
      "Resident Email",
      "Owner Name",
      "Owner Phone",
      "Tenant Name",
      "Tenant Phone",
      "Vehicles",
      "Family Member Count",
      "Total House Residents",
      "Family Member Name",
      "Relation",
    ];

    const headerRow = sheet.getRow(4);
    headerRow.values = headers;
    headerRow.font = { bold: true, color: { argb: "FFFFFFFF" }, size: 11 };
    headerRow.alignment = { horizontal: "center", vertical: "middle", wrapText: true };
    headerRow.height = 26;
    headerRow.eachCell((cell) => {
      cell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FF006948" } };
      cell.border = {
        top: { style: "thin", color: { argb: "FF86EFAC" } },
        left: { style: "thin", color: { argb: "FF86EFAC" } },
        bottom: { style: "thin", color: { argb: "FF86EFAC" } },
        right: { style: "thin", color: { argb: "FF86EFAC" } },
      };
    });

    // Enable Excel Header AutoFilter
    sheet.autoFilter = { from: "A4", to: "Q4" };

    let currentExcelRow = 5;
    let assignedHouseIdx = 0;
    const unassignedRows = new Set();
    const lightGreenRows = new Set();

    houseProcessedData.forEach((item, idx) => {
      const { unit, isVacant, status, resident, owner, tenant, famList, famCount, totalHouseResidents } = item;
      const useLightGreen = !isVacant && assignedHouseIdx % 2 === 1;
      if (!isVacant) assignedHouseIdx++;

      const vehicles = isVacant
        ? UNASSIGNED_MASK
        : [
            ...(owner.vehicles || []),
            ...(tenant.vehicles || []),
          ]
            .filter(Boolean)
            .join(", ") || "—";

      const startRow = currentExcelRow;

      if (famCount === 0) {
        const maskOr = (val) => (isVacant ? UNASSIGNED_MASK : val || "-");
        const rowData = [
          idx + 1,
          unit.label || "-",
          unit.block || unit.wing || "-",
          unit.floor !== undefined && unit.floor !== null ? unit.floor : "-",
          status,
          maskOr(resident.name),
          maskOr(resident.phone),
          maskOr(resident.email),
          maskOr(owner.name),
          maskOr(owner.phone),
          maskOr(tenant.name),
          maskOr(tenant.phone),
          vehicles,
          0,
          totalHouseResidents,
          isVacant ? UNASSIGNED_MASK : "—",
          isVacant ? UNASSIGNED_MASK : "—",
        ];
        const row = sheet.addRow(sanitizeRowValues(rowData));
        row.height = 20;
        if (isVacant) unassignedRows.add(currentExcelRow);
        else if (useLightGreen) lightGreenRows.add(currentExcelRow);
        currentExcelRow++;
      } else {
        famList.forEach((m) => {
          const rowData = [
            idx + 1,
            unit.label || "-",
            unit.block || unit.wing || "-",
            unit.floor !== undefined && unit.floor !== null ? unit.floor : "-",
            status,
            resident.name || "-",
            resident.phone || "-",
            resident.email || "-",
            owner.name || "-",
            owner.phone || "-",
            tenant.name || "-",
            tenant.phone || "-",
            vehicles,
            famCount,
            totalHouseResidents,
            m.name || "-",
            m.relation || "Member",
          ];
          const row = sheet.addRow(sanitizeRowValues(rowData));
          row.height = 20;
          if (useLightGreen) lightGreenRows.add(currentExcelRow);
          currentExcelRow++;
        });

        const endRow = currentExcelRow - 1;

        // OPTION B: Vertically merge cells for House details across the family sub-rows
        if (endRow > startRow) {
          for (let col = 1; col <= 15; col++) {
            sheet.mergeCells(startRow, col, endRow, col);
          }
        }
      }
    });

    // Formatting cell styles & borders
    for (let r = 5; r < currentExcelRow; r++) {
      const row = sheet.getRow(r);
      const rowBgColor = lightGreenRows.has(r) ? "FFF0FDF4" : "FFFFFFFF";
      row.font = { size: 10, color: { argb: "FF1D1B20" } };
      row.alignment = { vertical: "middle", horizontal: "center", wrapText: true };
      row.getCell(6).alignment = { vertical: "middle", horizontal: "left" };
      row.getCell(8).alignment = { vertical: "middle", horizontal: "left" };
      row.getCell(9).alignment = { vertical: "middle", horizontal: "left" };
      row.getCell(11).alignment = { vertical: "middle", horizontal: "left" };
      row.getCell(15).font = { size: 10, bold: true, color: { argb: "FF006948" } };
      row.getCell(16).alignment = { vertical: "middle", horizontal: "left" };
      row.getCell(16).font = { size: 10, bold: true, color: { argb: "FF1D1B20" } };
      row.getCell(17).alignment = { vertical: "middle", horizontal: "center" };

      row.eachCell((cell) => {
        cell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: rowBgColor } };
        cell.border = {
          top: { style: "thin", color: { argb: "FFE2E8F0" } },
          left: { style: "thin", color: { argb: "FFE2E8F0" } },
          bottom: { style: "thin", color: { argb: "FFE2E8F0" } },
          right: { style: "thin", color: { argb: "FFE2E8F0" } },
        };
      });

      if (unassignedRows.has(r)) {
        applyUnassignedRowStyle(row, {
          statusCol: 5,
          maskCols: [6, 7, 8, 9, 10, 11, 12, 13, 16, 17],
          boldCols: [2],
        });
      }
    }

    if (houseProcessedData.length > 0) {
      sheet.addRow([]);
      const summaryRowNum = sheet.lastRow.number + 1;
      sheet.mergeCells(summaryRowNum, 1, summaryRowNum, 17);
      const summaryCell = sheet.getCell(`A${summaryRowNum}`);
      summaryCell.value = `Total Houses: ${filteredUnits.length}   •   Owner: ${ownerCount}   •   Rented: ${rentedCount}   •   Unassigned: ${unassignedCount}   •   Total Residents: ${grandTotalSocietyResidents} (${totalSocietyPrimaryCount} Primary + ${totalSocietyFamilyCount} Family)`;
      summaryCell.font = { size: 10, bold: true, color: { argb: "FF006948" } };
      summaryCell.alignment = { horizontal: "center", vertical: "middle" };
      summaryCell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FFF0FDF4" } };
      summaryCell.border = {
        top: { style: "thin", color: { argb: "FF86EFAC" } },
        left: { style: "thin", color: { argb: "FF86EFAC" } },
        bottom: { style: "thin", color: { argb: "FF86EFAC" } },
        right: { style: "thin", color: { argb: "FF86EFAC" } },
      };
      sheet.getRow(summaryRowNum).height = 22;
    }

    // Set Column Widths
    const widths = [8, 14, 14, 10, 16, 22, 16, 24, 22, 16, 22, 16, 22, 18, 20, 22, 16];
    widths.forEach((w, colIdx) => {
      sheet.getColumn(colIdx + 1).width = w;
    });

    if (filter === "all" && unassignedCount > 0) {
      const unassignedSheet = workbook.addWorksheet("Unassigned Houses", {
        properties: { tabColor: { argb: "FF991B1B" } },
        views: [{ state: "frozen", ySplit: 4 }],
      });

      unassignedSheet.mergeCells(1, 1, 1, 5);
      const uTitleCell = unassignedSheet.getCell("A1");
      uTitleCell.value = sanitizeExcelValue(`${societyName}  —  Unassigned Houses`);
      uTitleCell.font = { size: 14, bold: true, color: { argb: "FF991B1B" } };
      uTitleCell.alignment = { horizontal: "center", vertical: "middle" };
      unassignedSheet.getRow(1).height = 28;

      unassignedSheet.mergeCells(2, 1, 2, 5);
      const uSubCell = unassignedSheet.getCell("A2");
      uSubCell.value = `Total Unassigned: ${unassignedCount}  •  Exported on ${dateStr}`;
      uSubCell.font = { size: 10, italic: true, color: { argb: "FF49454F" } };
      uSubCell.alignment = { horizontal: "center", vertical: "middle" };
      unassignedSheet.getRow(2).height = 20;

      unassignedSheet.mergeCells(3, 1, 3, 5);
      unassignedSheet.getRow(3).height = 8;

      const uHeaderRow = unassignedSheet.getRow(4);
      uHeaderRow.values = ["Sr No", "Flat Number", "Block / Wing", "Floor", "Occupancy Status"];
      uHeaderRow.font = { bold: true, color: { argb: "FFFFFFFF" }, size: 11 };
      uHeaderRow.alignment = { horizontal: "center", vertical: "middle", wrapText: true };
      uHeaderRow.height = 24;
      uHeaderRow.eachCell((cell) => {
        cell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FF991B1B" } };
        cell.border = {
          top: { style: "thin", color: { argb: "FFFCA5A5" } },
          left: { style: "thin", color: { argb: "FFFCA5A5" } },
          bottom: { style: "thin", color: { argb: "FFFCA5A5" } },
          right: { style: "thin", color: { argb: "FFFCA5A5" } },
        };
      });
      unassignedSheet.autoFilter = { from: "A4", to: "E4" };

      const unassignedItems = houseProcessedData.filter((item) => item.isVacant);
      unassignedItems.forEach((item, uIdx) => {
        const { unit } = item;
        const row = unassignedSheet.addRow(
          sanitizeRowValues([
            uIdx + 1,
            unit.label || "-",
            unit.block || unit.wing || "-",
            unit.floor !== undefined && unit.floor !== null ? unit.floor : "-",
            UNASSIGNED_LABEL,
          ])
        );
        row.height = 20;
        row.alignment = { vertical: "middle", horizontal: "center", wrapText: true };
        const bg = uIdx % 2 === 0 ? "FFFEE2E2" : "FFFFF5F5";
        row.eachCell((cell, colNumber) => {
          cell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: bg } };
          cell.border = {
            top: { style: "thin", color: { argb: "FFFCA5A5" } },
            left: { style: "thin", color: { argb: "FFFCA5A5" } },
            bottom: { style: "thin", color: { argb: "FFFCA5A5" } },
            right: { style: "thin", color: { argb: "FFFCA5A5" } },
          };
          if (colNumber === 2) {
            cell.font = { size: 10, bold: true, color: { argb: "FF1D1B20" } };
          } else if (colNumber === 5) {
            cell.font = { size: 10, bold: true, color: { argb: "FF991B1B" } };
          } else {
            cell.font = { size: 10, color: { argb: "FF1D1B20" } };
          }
        });
      });

      [8, 18, 18, 12, 18].forEach((w, colIdx) => {
        unassignedSheet.getColumn(colIdx + 1).width = w;
      });
    }

    return workbook.xlsx.writeBuffer();
  }
}

module.exports = new UnitService();
