/**
 * Point-in-time resident/owner snapshot helpers for financial records (Maintenance,
 * Collections, Donations, Transfer Fees) and historical unit residency lookups.
 * Ensures past payments, ledgers, and receipts permanently preserve who resided in
 * or owned the house at that time even after ownership/tenancy changes.
 */

const RESIDENT_SNAPSHOT_SCHEMA_FIELDS = {
  residentId: {
    type: require("mongoose").Schema.Types.ObjectId,
    ref: "User",
    default: null,
  },
  residentName: {
    type: String,
    default: null,
    trim: true,
  },
  residentPhone: {
    type: String,
    default: "",
    trim: true,
  },
  residentRole: {
    type: String,
    enum: ["owner", "tenant", "vacant", null],
    default: null,
  },
  ownerId: {
    type: require("mongoose").Schema.Types.ObjectId,
    ref: "User",
    default: null,
  },
  ownerName: {
    type: String,
    default: null,
    trim: true,
  },
  ownerPhone: {
    type: String,
    default: "",
    trim: true,
  },
  tenantId: {
    type: require("mongoose").Schema.Types.ObjectId,
    ref: "User",
    default: null,
  },
  tenantName: {
    type: String,
    default: null,
    trim: true,
  },
  tenantPhone: {
    type: String,
    default: "",
    trim: true,
  },
};

function extractUserBrief(userOrId) {
  if (!userOrId) return null;
  if (typeof userOrId === "object" && (userOrId.name || userOrId.phone || userOrId._id)) {
    return {
      id: userOrId._id || userOrId.id || null,
      name: userOrId.name || null,
      phone: userOrId.phone || "",
    };
  }
  return { id: userOrId, name: null, phone: "" };
}

async function resolveUnitResidentSnapshot(societyId, unitOrId, payerUserId = null) {
  const empty = {
    residentId: null,
    residentName: null,
    residentPhone: "",
    residentRole: null,
    ownerId: null,
    ownerName: null,
    ownerPhone: "",
    tenantId: null,
    tenantName: null,
    tenantPhone: "",
  };

  if (!unitOrId) return empty;

  try {
    const { Unit } = require("../../modules/unit/unit.model");
    let unit = unitOrId;

    const needsFetch =
      typeof unitOrId === "string" ||
      unitOrId.constructor?.name === "ObjectId" ||
      (unitOrId.ownerId && !unitOrId.ownerId.name) ||
      (unitOrId.tenantId && !unitOrId.tenantId.name);

    if (needsFetch) {
      const unitId = unitOrId._id || unitOrId.id || unitOrId;
      const query = societyId ? { _id: unitId, societyId } : { _id: unitId };
      unit = await Unit.findOne(query)
        .populate("ownerId", "name phone")
        .populate("tenantId", "name phone")
        .lean();
    }

    if (!unit) return empty;

    const owner = extractUserBrief(unit.ownerId);
    const tenant = extractUserBrief(unit.tenantId);

    // Determine primary resident at time of transaction:
    // If payerUserId explicitly matches owner or tenant, honor that; otherwise renter priority.
    const payerIdStr = payerUserId ? String(payerUserId) : null;
    let active = null;
    let activeRole = null;

    if (payerIdStr && tenant?.id && String(tenant.id) === payerIdStr) {
      active = tenant;
      activeRole = "tenant";
    } else if (payerIdStr && owner?.id && String(owner.id) === payerIdStr) {
      active = owner;
      activeRole = "owner";
    } else if (tenant?.id) {
      active = tenant;
      activeRole = "tenant";
    } else if (owner?.id) {
      active = owner;
      activeRole = "owner";
    } else {
      activeRole = "vacant";
    }

    return {
      residentId: active?.id || null,
      residentName: active?.name || null,
      residentPhone: active?.phone || "",
      residentRole: activeRole,
      ownerId: owner?.id || null,
      ownerName: owner?.name || null,
      ownerPhone: owner?.phone || "",
      tenantId: tenant?.id || null,
      tenantName: tenant?.name || null,
      tenantPhone: tenant?.phone || "",
    };
  } catch (_) {
    return empty;
  }
}

async function buildUnitHistoryIndex(societyId, unitIds = []) {
  const map = new Map();
  if (!societyId || !Array.isArray(unitIds) || unitIds.length === 0) return map;
  try {
    const { UnitHistory } = require("../../modules/unit/unit-history.model");
    const records = await UnitHistory.find({
      societyId,
      unitId: { $in: unitIds },
    })
      .sort({ assignedAt: -1, createdAt: -1 })
      .lean();

    for (const r of records) {
      const key = String(r.unitId);
      if (!map.has(key)) map.set(key, []);
      map.get(key).push(r);
    }
  } catch (_) {}
  return map;
}

function resolveHistoricalUnitResident(unit, historyList = [], refDate = null) {
  const refTime = refDate ? new Date(refDate).getTime() : null;

  if (refTime && Number.isFinite(refTime) && Array.isArray(historyList) && historyList.length > 0) {
    const matching = historyList.filter((h) => {
      const start = h.assignedAt ? new Date(h.assignedAt).getTime() : 0;
      const end = h.unassignedAt ? new Date(h.unassignedAt).getTime() : Infinity;
      return start <= refTime && refTime <= end;
    });

    if (matching.length > 0) {
      const tenantRec = matching.find((h) => h.residentType === "tenant");
      const ownerRec = matching.find((h) => h.residentType === "owner");
      const active = tenantRec || ownerRec;
      return {
        residentId: active?.userId ? String(active.userId) : null,
        residentName: active?.userName || null,
        residentPhone: active?.userPhone || "",
        residentRole: active?.residentType || null,
        ownerId: ownerRec?.userId ? String(ownerRec.userId) : null,
        ownerName: ownerRec?.userName || null,
        ownerPhone: ownerRec?.userPhone || "",
        tenantId: tenantRec?.userId ? String(tenantRec.userId) : null,
        tenantName: tenantRec?.userName || null,
        tenantPhone: tenantRec?.userPhone || "",
        isRenterOccupied: Boolean(tenantRec),
        isOccupied: Boolean(active),
        fromHistory: true,
      };
    }
  }

  const owner = extractUserBrief(unit?.ownerId);
  const tenant = extractUserBrief(unit?.tenantId);
  const active = tenant || owner;

  return {
    residentId: active?.id ? String(active.id) : null,
    residentName: active?.name || null,
    residentPhone: active?.phone || "",
    residentRole: tenant ? "tenant" : owner ? "owner" : null,
    ownerId: owner?.id ? String(owner.id) : null,
    ownerName: owner?.name || null,
    ownerPhone: owner?.phone || "",
    tenantId: tenant?.id ? String(tenant.id) : null,
    tenantName: tenant?.name || null,
    tenantPhone: tenant?.phone || "",
    isRenterOccupied: Boolean(tenant?.id),
    isOccupied: Boolean(owner?.id || tenant?.id),
    fromHistory: false,
  };
}

function resolveRecordDisplayResident(record, unit, historyList = [], refDate = null) {
  if (
    record &&
    (record.residentName || record.ownerName || record.tenantName || record.residentRole)
  ) {
    const isRenter = record.residentRole
      ? record.residentRole === "tenant"
      : Boolean(record.tenantName || record.tenantId);

    const displayName =
      record.residentName || record.tenantName || record.ownerName || null;
    const displayPhone =
      record.residentPhone || record.tenantPhone || record.ownerPhone || "";

    return {
      residentId: record.residentId ? String(record.residentId) : null,
      residentName: displayName,
      residentPhone: displayPhone,
      residentRole: record.residentRole || (isRenter ? "tenant" : displayName ? "owner" : null),
      ownerId: record.ownerId ? String(record.ownerId) : (unit?.ownerId ? String(unit.ownerId._id || unit.ownerId) : null),
      ownerName: record.ownerName || (!isRenter ? displayName : null) || null,
      ownerPhone: record.ownerPhone || (!isRenter ? displayPhone : "") || "",
      tenantId: record.tenantId ? String(record.tenantId) : null,
      tenantName: record.tenantName || (isRenter ? displayName : null) || null,
      tenantPhone: record.tenantPhone || (isRenter ? displayPhone : "") || "",
      isRenterOccupied: isRenter,
      isOccupied: Boolean(displayName || record.ownerId || record.tenantId || record.residentId),
      fromSnapshot: true,
    };
  }

  return resolveHistoricalUnitResident(unit, historyList, refDate);
}

function canAccessUnitPayment(payment, unit, userId, myUnitIds = [], isAdmin = false) {
  if (isAdmin) return true;
  const userIdStr = userId ? String(userId) : "";
  if (!userIdStr) return false;

  if (
    (payment?.residentId && String(payment.residentId) === userIdStr) ||
    (payment?.ownerId && String(payment.ownerId) === userIdStr) ||
    (payment?.tenantId && String(payment.tenantId) === userIdStr) ||
    (payment?.recordedBy && String(payment.recordedBy?._id || payment.recordedBy) === userIdStr) ||
    (payment?.collectedBy && String(payment.collectedBy?._id || payment.collectedBy) === userIdStr) ||
    (payment?.payerUserId && String(payment.payerUserId) === userIdStr)
  ) {
    return true;
  }

  const unitIdStr = String(payment?.unitId?._id || payment?.unitId || unit?._id || "");
  if (!unitIdStr || !myUnitIds.includes(unitIdStr)) {
    return false;
  }

  // If this payment has an explicit past resident snapshot, prevent a newly moved-in resident
  // from accessing the previous resident's personal receipt.
  if (payment?.residentId) {
    const currentUnitUsers = new Set(
      [
        unit?.ownerId?._id || unit?.ownerId,
        unit?.tenantId?._id || unit?.tenantId,
      ]
        .filter(Boolean)
        .map(String)
    );
    const snapIds = [payment.residentId, payment.ownerId, payment.tenantId]
      .filter(Boolean)
      .map(String);
    const sharesCurrentResident = snapIds.some((id) => currentUnitUsers.has(id));
    if (!sharesCurrentResident) {
      return false;
    }
  }

  return true;
}

module.exports = {
  RESIDENT_SNAPSHOT_SCHEMA_FIELDS,
  resolveUnitResidentSnapshot,
  buildUnitHistoryIndex,
  resolveHistoricalUnitResident,
  resolveRecordDisplayResident,
  canAccessUnitPayment,
};
