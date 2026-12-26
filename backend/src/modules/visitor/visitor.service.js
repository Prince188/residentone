const { Visitor } = require("./visitor.model");
const { Unit } = require("../unit/unit.model");
const { Society } = require("../society/society.model");
const { User } = require("../user/user.model");
const { Membership } = require("../membership/membership.model");
const { AppError } = require("../../shared/utils/errors");
const { hasPermission } = require("../../shared/permissions");
const { parsePagination, buildPaginationMeta } = require("../../shared/utils/pagination");
const { notificationService } = require("../notification/notification.service");
const { emitToSociety, emitToUser } = require("../../socket");

function generatePasscode() {
  return String(Math.floor(100000 + Math.random() * 900000));
}

function generateParcelCode() {
  return String(Math.floor(1000 + Math.random() * 9000));
}

function redactParcelPin(record) {
  if (!record || typeof record !== "object") return record;
  const clone = { ...record };
  if (clone.parcelDetails) {
    clone.parcelDetails = { ...clone.parcelDetails };
    delete clone.parcelDetails.parcelCode;
  }
  if (clone.status === "left_at_gate" || clone.parcelDetails?.isParcel) {
    delete clone.passcode;
  }
  return clone;
}

function redactVisitorPasscode(record) {
  if (!record || typeof record !== "object") return record;
  const clone = { ...record };
  delete clone.passcode;
  if (clone.parcelDetails) {
    clone.parcelDetails = { ...clone.parcelDetails };
    delete clone.parcelDetails.parcelCode;
  }
  return clone;
}

class VisitorService {
  async canManageVisitors(societyId, membership, guardUserId = null) {
    const targetUserId = guardUserId || membership?.userId;
    const roles = membership ? [membership.role, ...(membership.additionalRoles || [])].filter(Boolean) : [];

    // 1. Direct role check: Super admin, society admin, security guard, or guard
    if (roles.some((r) => ["super_admin", "society_admin", "security_guard", "guard"].includes(r))) {
      return true;
    }

    // 2. Check if registered as active security guard in Staff collection
    if (targetUserId) {
      try {
        const { Staff } = require("../staff/staff.model");
        const isStaffGuard = await Staff.exists({
          societyId,
          userId: targetUserId,
          staffType: "security_guard",
          isActive: true,
        });
        if (isStaffGuard) return true;
      } catch (_) {}

      // 3. Fallback: query membership if not supplied or lacked roles
      if (!roles.length) {
        try {
          const { Membership } = require("../membership/membership.model");
          const m = await Membership.findOne({ societyId, userId: targetUserId, isActive: true }).lean();
          if (m) {
            const mRoles = [m.role, ...(m.additionalRoles || [])].filter(Boolean);
            if (mRoles.some((r) => ["super_admin", "society_admin", "security_guard", "guard"].includes(r))) {
              return true;
            }
            roles.push(...mRoles);
          }
        } catch (_) {}
      }
    }

    // 4. Role permissions check
    try {
      const society = await Society.findById(societyId).select("rolePermissions").lean();
      for (const r of roles) {
        if (hasPermission(r, "manage_visitors", society?.rolePermissions)) return true;
      }
      return false;
    } catch {
      return false;
    }
  }

  async getMyUnitIds(membership, userId = null, societyId = null) {
    const unitSet = new Set((membership?.units || []).map((u) => String(u._id || u.id || u)));
    if (membership?.unitId) {
      unitSet.add(String(membership.unitId._id || membership.unitId));
    }
    if (userId && societyId) {
      try {
        const ownedOrRented = await Unit.find({
          societyId,
          isActive: true,
          $or: [{ ownerId: userId }, { tenantId: userId }],
        }).select("_id").lean();
        ownedOrRented.forEach((u) => unitSet.add(String(u._id)));
      } catch {
        // ignore fallback query error
      }
    }
    return [...unitSet];
  }

  async generateUniquePasscode(societyId) {
    let passcode = generatePasscode();
    let attempts = 0;
    while (attempts < 5) {
      const existing = await Visitor.findOne({
        societyId,
        passcode,
        status: { $in: ["approved", "pending_approval", "inside"] },
      })
        .select("_id")
        .lean();
      if (!existing) break;
      passcode = generatePasscode();
      attempts++;
    }
    return passcode;
  }

  async generateUniqueParcelCode(societyId) {
    let parcelCode = generateParcelCode();
    let attempts = 0;
    while (attempts < 10) {
      const existing = await Visitor.findOne({
        societyId,
        status: "left_at_gate",
        "parcelDetails.collectedAt": null,
        $or: [
          { "parcelDetails.parcelCode": parcelCode },
          { passcode: parcelCode },
        ],
      })
        .select("_id")
        .lean();
      if (!existing) break;
      parcelCode = generateParcelCode();
      attempts++;
    }
    return parcelCode;
  }

  async createPreApproval(societyId, userId, membership, data) {
    const targetUnitId = String(data.unitId).trim();
    const myUnitIds = await this.getMyUnitIds(membership);

    if (!myUnitIds.includes(targetUnitId)) {
      throw new AppError("You can only pre-approve visitors for your own assigned house", 403);
    }

    const unit = await Unit.findOne({ _id: targetUnitId, societyId, isActive: true })
      .populate("ownerId", "name phone")
      .populate("tenantId", "name phone")
      .lean();

    if (!unit) throw new AppError("House not found in this society", 404);

    const passcode = await this.generateUniquePasscode(societyId);

    const validFrom = data.validFrom ? new Date(data.validFrom) : new Date();
    let validUntil;
    if (data.validUntil) {
      validUntil = new Date(data.validUntil);
    } else {
      // Default: valid until end of the day (23:59:59)
      validUntil = new Date(validFrom);
      validUntil.setHours(23, 59, 59, 999);
    }

    const visitor = await Visitor.create({
      societyId,
      unitId: targetUnitId,
      hostUserId: userId,
      name: data.name.trim(),
      phone: data.phone.trim(),
      visitorType: data.visitorType || "guest",
      company: data.company?.trim() || "",
      vehicleNumber: data.vehicleNumber?.trim()?.toUpperCase() || "",
      passcode,
      passType: "pre_approved",
      status: "approved",
      validFrom,
      validUntil,
      notes: data.notes?.trim() || "",
    });

    const populated = await Visitor.findById(visitor._id)
      .populate("unitId", "label doorNo block floor")
      .populate("hostUserId", "name phone")
      .populate("societyId", "name address city")
      .lean();

    // Broadcast real-time event to society gate (redacting 6-digit passcode from society room)
    try {
      const societyPayload = redactVisitorPasscode(populated);
      emitToSociety(societyId, "visitor:pre_approved", societyPayload);
      emitToSociety(societyId, "visitor:change", societyPayload);
      if (userId) {
        emitToUser(String(userId), "visitor:pre_approved", populated);
      }
    } catch (_) {}

    try {
      const otpService = require("../otp/otp.service");
      otpService.recordOtpDispatch({
        channel: "sms",
        purpose: "visitor_passcode",
        recipient: data.phone.trim(),
        recipientName: data.name.trim(),
        status: "delivered",
        societyId,
        userId,
        provider: "Twilio SMS",
        metadata: { visitorId: visitor._id, passcode },
      });
    } catch (_) {}

    return populated;
  }

  async getUnitTargetUserIds(societyId, unitId, hostUserId = null) {
    const unitMemberships = await Membership.find({
      societyId,
      units: unitId,
      status: "active",
    })
      .select("userId")
      .lean();

    const targetUserIds = new Set();
    if (hostUserId) targetUserIds.add(String(hostUserId));
    unitMemberships.forEach((m) => {
      if (m.userId) targetUserIds.add(String(m.userId));
    });
    return [...targetUserIds];
  }

  async createWalkIn(societyId, guardUserId, membership, data) {
    const canManage = await this.canManageVisitors(societyId, membership, guardUserId);
    if (!canManage) {
      throw new AppError("Only security guards or society admins can log walk-in visitors", 403);
    }

    const targetUnitId = String(data.unitId).trim();
    const unit = await Unit.findOne({ _id: targetUnitId, societyId, isActive: true })
      .populate("ownerId", "name phone")
      .populate("tenantId", "name phone")
      .lean();

    if (!unit) throw new AppError("House not found in this society", 404);

    const hostUserId = unit.tenantId?._id || unit.ownerId?._id;
    if (!hostUserId) {
      throw new AppError("This house is currently vacant. Cannot assign a visitor without a resident.", 400);
    }

    const passcode = await this.generateUniquePasscode(societyId);
    const validFrom = new Date();
    const validUntil = new Date(validFrom.getTime() + 4 * 60 * 60 * 1000); // 4 hours validity

    const isParcel = Boolean(data.isParcel);
    let parcelDetails = { isParcel: false, parcelCode: "" };
    if (isParcel) {
      parcelDetails = {
        isParcel: true,
        parcelCode: generateParcelCode(),
        collectedAt: null,
      };
    }

    const visitor = await Visitor.create({
      societyId,
      unitId: targetUnitId,
      hostUserId,
      checkedInBy: guardUserId,
      name: data.name.trim(),
      phone: data.phone.trim(),
      visitorType: data.visitorType || (isParcel ? "delivery" : "guest"),
      company: data.company?.trim() || "",
      vehicleNumber: data.vehicleNumber?.trim()?.toUpperCase() || "",
      passcode,
      passType: "walk_in",
      status: "pending_approval",
      validFrom,
      validUntil,
      notes: data.notes?.trim() || "",
      parcelDetails,
    });

    const populated = await Visitor.findById(visitor._id)
      .populate("unitId", "label doorNo block floor")
      .populate("hostUserId", "name phone")
      .populate("societyId", "name address city")
      .populate("checkedInBy", "name")
      .lean();

    // Find all residents/family members attached to this specific house
    const targetUserIds = await this.getUnitTargetUserIds(societyId, targetUnitId, hostUserId);

    // Targeted socket emission ONLY to residents of this specific house
    try {
      targetUserIds.forEach((uid) => {
        emitToUser(uid, "visitor:approval_request", populated);
        emitToUser(uid, "visitor:change", populated);
      });
      // General update for list query invalidation across society (without ringing modal or passcodes)
      emitToSociety(societyId, "visitor:change", redactVisitorPasscode(populated));
    } catch (_) {}

    // Send in-app notification to all house residents
    try {
      const typeLabel = data.visitorType ? data.visitorType.toUpperCase() : "VISITOR";
      for (const uid of targetUserIds) {
        await notificationService.createNotification({
          societyId,
          userId: uid,
          type: "visitor",
          title: `Gate Alert: ${populated.name} at Main Gate`,
          message: `${populated.name} (${typeLabel}${populated.company ? ` · ${populated.company}` : ""}) is requesting entry to House ${unit.label}.`,
          link: "/visitors",
          metadata: {
            visitorId: String(populated._id),
            status: populated.status,
            visitorType: populated.visitorType,
            name: populated.name,
          },
        });
      }
    } catch (_) {}

    return redactVisitorPasscode(populated);
  }

  async respondApproval(societyId, visitorId, residentUserId, membership, action) {
    const existing = await Visitor.findOne({ _id: visitorId, societyId });
    if (!existing) throw new AppError("Visitor request not found", 404);

    const myUnitIds = await this.getMyUnitIds(membership, residentUserId, societyId);
    const isHost = String(existing.hostUserId) === String(residentUserId);
    const isUnitResident = myUnitIds.includes(String(existing.unitId));

    if (!isHost && !isUnitResident) {
      throw new AppError("Only a resident of this house can approve/deny visitors", 403);
    }

    if (existing.status !== "pending_approval") {
      throw new AppError(
        `This visitor request has already been ${existing.status.replace(/_/g, " ")}`,
        409
      );
    }

    const normAction = String(action || "").toLowerCase().trim();
    const updateFields = { approvedBy: residentUserId };

    if (normAction === "approve" || normAction === "approved") {
      // Keep walk-in in 'approved' until the guard confirms physical entry at the gate
      updateFields.status = "approved";
    } else if (
      normAction === "reject" ||
      normAction === "rejected" ||
      normAction === "deny" ||
      normAction === "denied"
    ) {
      updateFields.status = "rejected";
    } else if (normAction === "leave_at_gate" || normAction === "gate") {
      updateFields.status = "left_at_gate";
      if (!existing.parcelDetails?.parcelCode) {
        const parcelCode = await this.generateUniqueParcelCode(societyId);
        updateFields.parcelDetails = {
          isParcel: true,
          parcelCode,
          collectedAt: null,
          collectedBy: null,
        };
      }
    } else {
      throw new AppError("Invalid approval action", 400);
    }

    // Atomic status transition prevents concurrent residents from overwriting each other
    const visitor = await Visitor.findOneAndUpdate(
      { _id: visitorId, societyId, status: "pending_approval" },
      { $set: updateFields },
      { new: true }
    );

    if (!visitor) {
      throw new AppError("This visitor request was already handled by another resident or guard", 409);
    }

    const populated = await Visitor.findById(visitor._id)
      .populate("unitId", "label doorNo block floor")
      .populate("hostUserId", "name phone")
      .populate("approvedBy", "name")
      .populate("checkedInBy", "name")
      .lean();

    const targetUserIds = await this.getUnitTargetUserIds(
      societyId,
      String(visitor.unitId),
      visitor.hostUserId
    );

    // Broadcast real-time response to Gate Guards & Residents
    try {
      const societyPayload = redactVisitorPasscode(populated);
      emitToSociety(societyId, "visitor:approval_response", societyPayload);
      emitToSociety(societyId, "visitor:change", societyPayload);
      if (visitor.passType === "walk_in" && (normAction === "approve" || normAction === "approved")) {
        const guardId = visitor.checkedInBy
          ? String(visitor.checkedInBy._id || visitor.checkedInBy)
          : null;
        if (guardId) {
          emitToUser(guardId, "visitor:walkin_approved", societyPayload);
        } else {
          emitToSociety(societyId, "visitor:walkin_approved", societyPayload);
        }
      }
      targetUserIds.forEach((uid) => {
        emitToUser(uid, "visitor:approval_response", populated);
        if (visitor.status === "left_at_gate") {
          emitToUser(uid, "parcel:new", populated);
        }
      });
    } catch (_) {}

    // Notify all house residents with the 4-digit Pickup PIN when left at gate
    if (visitor.status === "left_at_gate") {
      try {
        const parcelCode = populated.parcelDetails?.parcelCode || populated.passcode;
        const label = populated.company || populated.name || "Delivery";
        for (const uid of targetUserIds) {
          await notificationService.createNotification({
            societyId,
            userId: uid,
            type: "visitor",
            title: `📦 ${label} Left at Gate`,
            message: `Package left at the security desk for House ${populated.unitId?.label || ""}. Show Pickup PIN [ ${parcelCode} ] to collect.`,
            link: "/visitors",
            metadata: {
              visitorId: String(populated._id),
              parcelId: String(populated._id),
              parcelCode,
              status: "left_at_gate",
              company: populated.company,
            },
          });
        }
      } catch (_) {}
    }

    return populated;
  }

  async verifyPasscode(societyId, passcode) {
    const code = String(passcode || "").trim();
    if (!code) throw new AppError("Please provide a passcode", 400);

    const visitor = await Visitor.findOne({
      societyId,
      passcode: code,
      status: { $in: ["approved", "pending_approval", "inside", "checked_out", "rejected"] },
    })
      .populate("unitId", "label doorNo block floor")
      .populate("hostUserId", "name phone")
      .populate("societyId", "name")
      .lean();

    if (!visitor) {
      throw new AppError("Invalid passcode or no pass found for this code", 404);
    }

    const now = new Date();
    const isExpired = new Date(visitor.validUntil) < now;
    const isNotYetActive = visitor.validFrom ? new Date(visitor.validFrom) > now : false;
    const isInside = visitor.status === "inside";
    const isApproved = visitor.status === "approved";
    const isCheckedOut = visitor.status === "checked_out";

    return {
      visitor,
      isExpired,
      isNotYetActive,
      isInside,
      isApproved,
      isCheckedOut,
      isValid: !isExpired && !isNotYetActive && isApproved,
    };
  }

  async checkIn(societyId, guardUserId, membership, visitorId) {
    const canManage = await this.canManageVisitors(societyId, membership, guardUserId);
    if (!canManage) {
      throw new AppError("Only security guards or society admins can check in visitors", 403);
    }

    const visitor = await Visitor.findOne({ _id: visitorId, societyId });
    if (!visitor) throw new AppError("Visitor not found", 404);

    if (visitor.status === "inside") {
      throw new AppError("This visitor is already checked in and inside the society", 400);
    }

    if (visitor.status === "checked_out") {
      throw new AppError("This pass has already been used and checked out", 400);
    }

    if (visitor.status === "rejected") {
      throw new AppError("This visitor was rejected by the resident", 400);
    }

    if (visitor.status === "pending_approval") {
      throw new AppError("This visitor is still waiting for resident approval", 400);
    }

    if (visitor.status === "left_at_gate") {
      throw new AppError("This entry is marked as a parcel left at gate, not a visitor check-in", 400);
    }

    if (visitor.status === "expired") {
      throw new AppError("This visitor pass has expired or been cancelled", 400);
    }

    if (visitor.status !== "approved") {
      throw new AppError(`Visitor cannot be checked in with status '${visitor.status}'`, 400);
    }

    const now = new Date();
    if (visitor.validFrom && new Date(visitor.validFrom) > now) {
      throw new AppError("This visitor pass is not active yet", 400);
    }
    if (visitor.validUntil && new Date(visitor.validUntil) < now) {
      visitor.status = "expired";
      await visitor.save();
      throw new AppError("This visitor pass has expired", 400);
    }

    visitor.status = "inside";
    visitor.checkInTime = new Date();
    visitor.checkedInBy = guardUserId;
    await visitor.save();

    const populated = await Visitor.findById(visitor._id)
      .populate("unitId", "label doorNo block floor")
      .populate("hostUserId", "name phone")
      .populate("checkedInBy", "name")
      .lean();

    // Broadcast socket event (redacted for society room, full for host)
    const guardSafePopulated = redactVisitorPasscode(populated);
    try {
      emitToSociety(societyId, "visitor:checked_in", guardSafePopulated);
      emitToSociety(societyId, "visitor:change", guardSafePopulated);
      if (visitor.hostUserId) {
        emitToUser(String(visitor.hostUserId), "visitor:checked_in", populated);
      }
    } catch (_) {}

    // Send in-app notification to resident
    try {
      await notificationService.createNotification({
        societyId,
        userId: visitor.hostUserId,
        type: "general",
        title: `Visitor Checked In: ${populated.name}`,
        message: `${populated.name} has passed the gate security and is heading to House ${populated.unitId?.label || ""}.`,
        link: "/visitors",
      });
    } catch (_) {}

    return guardSafePopulated;
  }

  async checkOut(societyId, guardUserId, membership, visitorId, notes) {
    const canManage = await this.canManageVisitors(societyId, membership, guardUserId);
    if (!canManage) {
      throw new AppError("Only security guards or society admins can check out visitors", 403);
    }

    const visitor = await Visitor.findOne({ _id: visitorId, societyId });
    if (!visitor) throw new AppError("Visitor not found", 404);

    visitor.status = "checked_out";
    visitor.checkOutTime = new Date();
    visitor.checkedOutBy = guardUserId;
    if (notes) visitor.notes = (visitor.notes ? visitor.notes + "\n" : "") + notes.trim();
    await visitor.save();

    const populated = await Visitor.findById(visitor._id)
      .populate("unitId", "label doorNo block floor")
      .populate("hostUserId", "name phone")
      .populate("checkedOutBy", "name")
      .lean();

    // Broadcast socket event (redacted for society room, full for host)
    const guardSafePopulated = redactVisitorPasscode(populated);
    try {
      emitToSociety(societyId, "visitor:checked_out", guardSafePopulated);
      emitToSociety(societyId, "visitor:change", guardSafePopulated);
      if (visitor.hostUserId) {
        emitToUser(String(visitor.hostUserId), "visitor:checked_out", populated);
      }
    } catch (_) {}

    return guardSafePopulated;
  }

  async resendWalkInRing(societyId, guardUserId, membership, visitorId) {
    const canManage = await this.canManageVisitors(societyId, membership, guardUserId);
    if (!canManage) {
      throw new AppError("Only security guards or society admins can re-ring residents", 403);
    }

    const visitor = await Visitor.findOne({ _id: visitorId, societyId });
    if (!visitor) throw new AppError("Visitor request not found", 404);

    if (visitor.status !== "pending_approval") {
      throw new AppError(
        `Cannot re-ring because this request is already '${visitor.status}'`,
        400
      );
    }

    const populated = await Visitor.findById(visitor._id)
      .populate("unitId", "label doorNo block floor")
      .populate("hostUserId", "name phone")
      .populate("societyId", "name address city")
      .populate("checkedInBy", "name")
      .lean();

    const targetUnitId = String(visitor.unitId);
    const targetUserIds = await this.getUnitTargetUserIds(
      societyId,
      targetUnitId,
      visitor.hostUserId
    );

    try {
      targetUserIds.forEach((uid) => {
        emitToUser(uid, "visitor:approval_request", populated);
      });
    } catch (_) {}

    return {
      visitor: redactVisitorPasscode(populated),
      targetUserIds,
    };
  }

  async cancelPass(societyId, userId, membership, visitorId) {
    const visitor = await Visitor.findOne({ _id: visitorId, societyId });
    if (!visitor) throw new AppError("Visitor pass not found", 404);

    const canManage = await this.canManageVisitors(societyId, membership, userId);
    const isHost = String(visitor.hostUserId) === String(userId);

    if (!canManage && !isHost) {
      throw new AppError("You can only cancel passes created by you", 403);
    }

    if (visitor.status === "inside") {
      throw new AppError("Cannot cancel pass for a visitor currently inside the society", 400);
    }

    const wasPending = visitor.status === "pending_approval";
    visitor.status = "expired";
    await visitor.save();

    try {
      const populated = await Visitor.findById(visitor._id)
        .populate("unitId", "label doorNo block floor")
        .populate("hostUserId", "name phone")
        .populate("checkedInBy", "name")
        .lean();
      const societyPayload = redactVisitorPasscode(populated);
      emitToSociety(societyId, "visitor:change", societyPayload);
      if (wasPending) {
        emitToSociety(societyId, "visitor:approval_response", societyPayload);
        const targetUserIds = await this.getUnitTargetUserIds(
          societyId,
          String(visitor.unitId),
          visitor.hostUserId
        );
        targetUserIds.forEach((uid) => {
          emitToUser(uid, "visitor:approval_response", societyPayload);
        });
      }
    } catch (_) {}

    return { message: "Pass cancelled successfully" };
  }

  async list(societyId, userId, membership, query) {
    const canManage = await this.canManageVisitors(societyId, membership, userId);
    const myUnitIds = await this.getMyUnitIds(membership, userId, societyId);

    const filter = { societyId };

    // Scope filter: if regular resident, restrict to their houses or passes created by them
    if (!canManage) {
      filter.$or = [
        { unitId: { $in: myUnitIds } },
        { hostUserId: userId },
      ];
    }

    // Status filtering
    if (query.status) {
      if (query.status === "inside") {
        filter.status = "inside";
      } else if (query.status === "expected") {
        filter.status = "approved";
        filter.checkInTime = null;
        filter.validUntil = { $gte: new Date() };
      } else if (query.status === "pending") {
        filter.status = "pending_approval";
      } else if (query.status === "history") {
        filter.status = { $in: ["checked_out", "rejected", "expired", "left_at_gate"] };
      } else if (query.status !== "all") {
        filter.status = query.status;
      }
    }

    if (query.visitorType && query.visitorType !== "all") {
      filter.visitorType = query.visitorType;
    }

    if (query.unitId) {
      filter.unitId = query.unitId;
    }

    if (query.search) {
      const rx = new RegExp(query.search.trim(), "i");
      const searchFields = [
        { name: rx },
        { phone: rx },
        { company: rx },
        { vehicleNumber: rx },
      ];
      if (!canManage) {
        searchFields.push({ passcode: rx });
      }
      filter.$and = filter.$and || [];
      filter.$and.push({ $or: searchFields });
    }

    const { parseCursorPagination, buildCursorMeta } = require("../../shared/utils/pagination");

    if (query.cursor !== undefined) {
      const { cursor, limit } = parseCursorPagination(query, 20);
      const cursorFilter = cursor ? { ...filter, _id: { $lt: cursor } } : filter;
      const docs = await Visitor.find(cursorFilter)
        .populate("unitId", "label doorNo block floor")
        .populate("hostUserId", "name phone")
        .populate("checkedInBy", "name")
        .populate("checkedOutBy", "name")
        .populate("approvedBy", "name")
        .sort({ _id: -1 })
        .limit(limit + 1)
        .lean();

      const safeDocs = canManage
        ? docs.map((item) => {
            const itemUnitId = String(item.unitId?._id || item.unitId || "");
            const itemHostId = String(item.hostUserId?._id || item.hostUserId || "");
            const isOwn =
              (itemUnitId && myUnitIds.includes(itemUnitId)) ||
              (userId && itemHostId === String(userId));
            return isOwn ? item : redactVisitorPasscode(item);
          })
        : docs;

      return buildCursorMeta(safeDocs, limit);
    }

    const page = Number(query.page) || 1;
    const limit = Number(query.limit) || 20;
    const skip = (page - 1) * limit;

    const [items, total] = await Promise.all([
      Visitor.find(filter)
        .populate("unitId", "label doorNo block floor")
        .populate("hostUserId", "name phone")
        .populate("checkedInBy", "name")
        .populate("checkedOutBy", "name")
        .populate("approvedBy", "name")
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(limit)
        .lean(),
      Visitor.countDocuments(filter),
    ]);

    const safeItems = canManage
      ? items.map((item) => {
          const itemUnitId = String(item.unitId?._id || item.unitId || "");
          const itemHostId = String(item.hostUserId?._id || item.hostUserId || "");
          const isOwn =
            (itemUnitId && myUnitIds.includes(itemUnitId)) ||
            (userId && itemHostId === String(userId));
          if (!isOwn) {
            return redactVisitorPasscode(item);
          }
          return item;
        })
      : items;

    return {
      items: safeItems,
      pagination: {
        page,
        limit,
        total,
        totalPages: Math.ceil(total / limit) || 1,
      },
    };
  }

  async getStats(societyId, userId, membership) {
    const canManage = await this.canManageVisitors(societyId, membership, userId);
    const myUnitIds = await this.getMyUnitIds(membership, userId, societyId);

    const baseFilter = { societyId };
    if (!canManage) {
      baseFilter.$or = [
        { unitId: { $in: myUnitIds } },
        { hostUserId: userId },
      ];
    }

    const startOfToday = new Date();
    startOfToday.setHours(0, 0, 0, 0);

    const endOfToday = new Date();
    endOfToday.setHours(23, 59, 59, 999);

    const [inside, expected, pending, todayTotal] = await Promise.all([
      Visitor.countDocuments({ ...baseFilter, status: "inside" }),
      Visitor.countDocuments({
        ...baseFilter,
        status: "approved",
        checkInTime: null,
        validUntil: { $gte: new Date() },
      }),
      Visitor.countDocuments({ ...baseFilter, status: "pending_approval" }),
      Visitor.countDocuments({
        ...baseFilter,
        createdAt: { $gte: startOfToday, $lte: endOfToday },
      }),
    ]);

    return {
      inside,
      expected,
      pending,
      todayTotal,
    };
  }

  async getPublicPass(visitorId) {
    const cleanId = String(visitorId || "").trim();
    if (!cleanId || !mongoose.Types.ObjectId.isValid(cleanId)) {
      throw new AppError("Invalid digital pass link", 400);
    }

    const visitor = await Visitor.findById(cleanId)
      .populate("unitId", "label doorNo block floor")
      .populate("hostUserId", "name")
      .populate("societyId", "name address city state pincode")
      .lean();

    if (!visitor) throw new AppError("Digital pass not found", 404);

    // Mask phone number for privacy against scraping
    let maskedPhone = "";
    if (visitor.phone) {
      const p = String(visitor.phone).trim();
      maskedPhone = p.length > 5 ? p.slice(0, 2) + "*****" + p.slice(-3) : "*****";
    }

    return {
      id: visitor._id,
      name: visitor.name,
      phone: maskedPhone,
      visitorType: visitor.visitorType,
      company: visitor.company,
      vehicleNumber: visitor.vehicleNumber,
      passcode: visitor.passcode,
      status: visitor.status,
      validFrom: visitor.validFrom,
      validUntil: visitor.validUntil,
      checkInTime: visitor.checkInTime,
      checkOutTime: visitor.checkOutTime,
      unit: {
        label: visitor.unitId?.label,
        block: visitor.unitId?.block,
        floor: visitor.unitId?.floor,
      },
      host: {
        name: visitor.hostUserId?.name,
      },
      society: {
        name: visitor.societyId?.name,
        address: visitor.societyId?.address,
        city: visitor.societyId?.city,
        state: visitor.societyId?.state,
      },
    };
  }

  /**
   * Guard directly logs an incoming parcel delivery left at gate
   */
  async logParcel(societyId, guardUserId, membership, data) {
    const canManage = await this.canManageVisitors(societyId, membership, guardUserId);
    if (!canManage) {
      throw new AppError("Only security guards or society admins can log parcels", 403);
    }

    const targetUnitId = String(data.unitId).trim();
    const unit = await Unit.findOne({ _id: targetUnitId, societyId, isActive: true })
      .populate("ownerId", "name phone")
      .populate("tenantId", "name phone")
      .lean();

    if (!unit) throw new AppError("Destination house not found", 404);

    const hostUserId = unit.tenantId?._id || unit.ownerId?._id;
    if (!hostUserId) {
      throw new AppError("No resident registered to this house. Please assign an owner/tenant first.", 400);
    }

    const parcelCode = await this.generateUniqueParcelCode(societyId);
    const validUntil = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000); // 7 days storage

    const parcel = await Visitor.create({
      societyId,
      unitId: targetUnitId,
      hostUserId,
      name: data.name?.trim() || `${data.company || "Courier"} Delivery`,
      phone: data.phone?.trim() || "0000000000",
      visitorType: "delivery",
      company: data.company?.trim() || "Delivery",
      vehicleNumber: "",
      passcode: parcelCode,
      passType: "walk_in",
      status: "left_at_gate",
      validFrom: new Date(),
      validUntil,
      notes: data.notes?.trim() || (data.packageCount ? `${data.packageCount} package(s)` : "Parcel left at security gate"),
      parcelDetails: {
        isParcel: true,
        parcelCode,
        collectedAt: null,
        collectedBy: null,
      },
    });

    try {
      const otpService = require("../otp/otp.service");
      otpService.recordOtpDispatch({
        channel: "sms",
        purpose: "gate_entry",
        recipient: data.phone?.trim() || "Delivery Partner",
        recipientName: data.name?.trim() || `${data.company || "Courier"} Delivery`,
        status: "delivered",
        societyId,
        userId: hostUserId,
        provider: "Msg91 Gateway",
        metadata: { parcelId: parcel._id, parcelCode },
      });
    } catch (_) {}

    const populated = await Visitor.findById(parcel._id)
      .populate("unitId", "label doorNo block floor")
      .populate("hostUserId", "name phone")
      .populate("societyId", "name address city")
      .lean();

    // Find all residents of this house
    const targetUserIds = await this.getUnitTargetUserIds(societyId, targetUnitId, hostUserId);

    // Broadcast real-time socket events (residents get PIN; society room gets redacted payload)
    try {
      targetUserIds.forEach((uid) => {
        emitToUser(uid, "parcel:new", populated);
        emitToUser(uid, "visitor:change", populated);
      });
      const societyPayload = redactParcelPin(populated);
      emitToSociety(societyId, "parcel:change", societyPayload);
      emitToSociety(societyId, "visitor:change", societyPayload);
    } catch (_) {}

    // Send in-app notification with Pickup PIN to all residents of this flat
    try {
      const companyLabel = data.company ? data.company.toUpperCase() : "COURIER";
      for (const uid of targetUserIds) {
        await notificationService.createNotification({
          societyId,
          userId: uid,
          type: "visitor",
          title: `📦 Package Arrived from ${companyLabel} at Main Gate`,
          message: `Your package (${companyLabel}) was received at the security gate. Show Pickup PIN [ ${parcelCode} ] to collect.`,
          link: "/visitors",
          metadata: {
            visitorId: String(populated._id),
            parcelId: String(populated._id),
            parcelCode,
            status: "left_at_gate",
            company: populated.company,
          },
        });
      }
    } catch (_) {}

    return populated;
  }

  /**
   * Get parcels at gate (guards see all active in society; residents/admins on personal dashboard see only their own flat's packages)
   */
  async getParcels(societyId, userId, membership, params = {}) {
    const canManage = await this.canManageVisitors(societyId, membership, userId);
    const myUnitIds = await this.getMyUnitIds(membership, userId, societyId);

    const conditions = [{ societyId }];

    // If scope is explicitly "society" or "all" AND user has manage permission, return society parcels (for gate desk).
    // Otherwise (default for dashboard/home screen, scope="my", or regular resident), return ONLY user's parcels.
    const isSocietyScope = (params.scope === "society" || params.scope === "all") && canManage;
    const isMineOnly =
      params.scope === "my" ||
      params.scope === "mine" ||
      params.mine === "true" ||
      params.mine === true ||
      !isSocietyScope;

    if (isMineOnly) {
      // Regular resident or admin viewing their personal parcels:
      // only see parcels for their assigned units or hosted by them
      conditions.push({
        $or: [
          { hostUserId: userId },
          { unitId: { $in: myUnitIds } },
        ],
      });
    } else if (params.unitId) {
      conditions.push({ unitId: params.unitId });
    }

    if (params.status === "collected") {
      conditions.push({ "parcelDetails.collectedAt": { $ne: null } });
    } else if (params.status === "all") {
      conditions.push({
        $or: [
          { "parcelDetails.isParcel": true },
          { status: "left_at_gate" },
        ],
      });
    } else {
      // Default: uncollected waiting at gate
      conditions.push({
        status: "left_at_gate",
        "parcelDetails.collectedAt": null,
      });
    }

    const filter = conditions.length === 1 ? conditions[0] : { $and: conditions };

    const { page, limit, skip, isAll } = parsePagination(params, 20);

    let parcelQuery = Visitor.find(filter)
      .populate("unitId", "label doorNo block floor")
      .populate("hostUserId", "name phone")
      .populate("checkedInBy", "name")
      .populate("parcelDetails.collectedBy", "name")
      .sort({ createdAt: -1 });

    if (!isAll && limit) {
      parcelQuery = parcelQuery.skip(skip).limit(limit);
    }

    const [parcels, totalParcels] = await Promise.all([
      parcelQuery.lean(),
      Visitor.countDocuments(filter),
    ]);

    const countWaitingFilter = {
      societyId,
      status: "left_at_gate",
      "parcelDetails.collectedAt": null,
    };
    if (isMineOnly) {
      countWaitingFilter.$or = [{ hostUserId: userId }, { unitId: { $in: myUnitIds } }];
    }

    const countWaiting = await Visitor.countDocuments(countWaitingFilter);

    return {
      parcels: isMineOnly ? parcels : parcels.map(redactParcelPin),
      countWaiting,
      pagination: buildPaginationMeta(totalParcels, page, isAll ? totalParcels : limit),
    };
  }

  /**
   * Verify a 4-digit pickup code entered by guard
   */
  async verifyParcelPickup(societyId, parcelCode) {
    const code = String(parcelCode || "").trim();
    if (!code) throw new AppError("Enter valid 4-digit pickup PIN", 400);

    const parcel = await Visitor.findOne({
      societyId,
      status: "left_at_gate",
      $or: [
        { "parcelDetails.parcelCode": code },
        { passcode: code },
      ],
      "parcelDetails.collectedAt": null,
    })
      .populate("unitId", "label doorNo block floor")
      .populate("hostUserId", "name phone")
      .lean();

    if (!parcel) {
      throw new AppError("No waiting parcel found with this pickup PIN. Please check the code.", 404);
    }

    return parcel;
  }

  /**
   * Mark parcel as collected / handed over
   */
  async collectParcel(societyId, parcelId, guardUserId, membership, parcelCode = null) {
    const canManage = await this.canManageVisitors(societyId, membership, guardUserId);
    const myUnitIds = await this.getMyUnitIds(membership, guardUserId, societyId);

    const parcel = await Visitor.findOne({ _id: parcelId, societyId });
    if (!parcel) throw new AppError("Parcel not found", 404);

    const isHost = String(parcel.hostUserId) === String(guardUserId);
    const isUnitResident = myUnitIds.includes(String(parcel.unitId));
    const isOwnParcel = isHost || isUnitResident;

    if (!canManage && !isOwnParcel) {
      throw new AppError("You do not have permission to mark this parcel collected", 403);
    }

    if (parcel.status !== "left_at_gate" && !parcel.parcelDetails?.isParcel) {
      throw new AppError("This record is not a gate parcel", 400);
    }

    if (parcel.parcelDetails?.collectedAt) {
      throw new AppError("This parcel has already been collected", 400);
    }

    // Guards/admins handing over another flat's parcel MUST provide the resident's 4-digit pickup PIN
    if (!isOwnParcel) {
      const submittedCode = String(parcelCode || "").trim();
      const expectedCode = String(parcel.parcelDetails?.parcelCode || parcel.passcode || "").trim();
      if (!submittedCode || !expectedCode || submittedCode !== expectedCode) {
        throw new AppError("Valid 4-digit pickup PIN is required to hand over this parcel", 403);
      }
    }

    parcel.status = "checked_out";
    parcel.checkOutTime = new Date();
    parcel.checkedOutBy = guardUserId;
    if (!parcel.parcelDetails) {
      parcel.parcelDetails = { isParcel: true, parcelCode: parcel.passcode || "" };
    }
    parcel.parcelDetails.collectedAt = new Date();
    parcel.parcelDetails.collectedBy = guardUserId;

    await parcel.save();

    const populated = await Visitor.findById(parcel._id)
      .populate("unitId", "label doorNo block floor")
      .populate("hostUserId", "name phone")
      .populate("parcelDetails.collectedBy", "name")
      .lean();

    const guardSafePopulated = redactVisitorPasscode(populated);

    // Broadcast real-time handover events (redacted for society room, full for host)
    try {
      emitToSociety(societyId, "parcel:collected", guardSafePopulated);
      emitToSociety(societyId, "parcel:change", guardSafePopulated);
      emitToSociety(societyId, "visitor:change", guardSafePopulated);
      if (parcel.hostUserId) {
        emitToUser(String(parcel.hostUserId), "parcel:collected", populated);
      }
    } catch (_) {}

    return isOwnParcel ? populated : guardSafePopulated;
  }
}

const visitorService = new VisitorService();
visitorService.redactParcelPin = redactParcelPin;
visitorService.redactVisitorPasscode = redactVisitorPasscode;
module.exports = visitorService;
