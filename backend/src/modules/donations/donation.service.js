const { Donation, DonationCounter } = require("./donation.model");
const { Unit } = require("../unit/unit.model");
const { Society } = require("../society/society.model");
const { AppError } = require("../../shared/utils/errors");
const { hasPermission } = require("../../shared/permissions");
const { parsePagination, buildPaginationMeta } = require("../../shared/utils/pagination");
const {
  resolveUnitResidentSnapshot,
  buildUnitHistoryIndex,
  resolveRecordDisplayResident,
  canAccessUnitPayment,
} = require("../../shared/utils/resident-snapshot");
const ExcelJS = require("exceljs");
const { sanitizeExcelValue, sanitizeRowValues } = require("../../shared/utils/excel-unassigned");

function getInitials(societyName) {
  if (!societyName || typeof societyName !== "string") return "DN";
  const words = societyName
    .trim()
    .split(/\s+/)
    .filter((w) => /^[A-Za-z]/.test(w));
  if (!words.length) return "DN";
  const initials = words.map((w) => w[0].toUpperCase()).join("");
  return initials.slice(0, 8) || "DN";
}

function formatYyyymmdd(date) {
  const d = new Date(date);
  const yyyy = d.getFullYear();
  const mm = String(d.getMonth() + 1).padStart(2, "0");
  const dd = String(d.getDate()).padStart(2, "0");
  return `${yyyy}${mm}${dd}`;
}

async function generateReceiptNo(societyId, societyName, collectedAt) {
  const initials = getInitials(societyName);
  const dateObj = new Date(collectedAt);
  const yyyy = dateObj.getFullYear();
  const dd = String(dateObj.getDate()).padStart(2, "0");
  const yyyymmdd = formatYyyymmdd(dateObj);

  const counter = await DonationCounter.findOneAndUpdate(
    { societyId, yyyymmdd },
    { $inc: { seq: 1 } },
    { upsert: true, new: true, setDefaultsOnInsert: true }
  );

  const seqStr = String(counter.seq).padStart(4, "0");
  return `${initials}-${yyyy}-${dd}${seqStr}`;
}

class DonationService {
  async create(societyId, userId, data) {
    const unitId = data.unitId;
    const unit = await Unit.findOne({ _id: unitId, societyId, isActive: true })
      .populate("ownerId", "name phone")
      .populate("tenantId", "name phone")
      .lean();
    if (!unit) throw new AppError("House not found in this society", 404);

    const collectedAtRaw = data.collectedAt || data.dueDate || data.date;
    const collectedAt = collectedAtRaw ? new Date(collectedAtRaw) : new Date();
    if (isNaN(collectedAt.getTime())) throw new AppError("Invalid date", 400);
    if (collectedAt > new Date()) throw new AppError("Date cannot be in the future", 400);

    const amount = Number(data.amount);
    if (!Number.isFinite(amount) || amount < 1) throw new AppError("Amount must be at least ₹1", 400);

    const purpose = (data.purpose || "").trim();
    if (purpose.length < 3) throw new AppError("Purpose must be at least 3 characters", 400);

    const event = (data.event || "").trim().slice(0, 100);

    const society = await Society.findById(societyId).select("name").lean();
    if (!society) throw new AppError("Society not found", 404);

    const receiptNo = await generateReceiptNo(societyId, society.name, collectedAt);

    const { resolveCollectorSnapshot } = require("../../shared/utils/collector-snapshot");
    const [collector, residentSnap] = await Promise.all([
      resolveCollectorSnapshot(societyId, userId),
      resolveUnitResidentSnapshot(societyId, unit, null),
    ]);

    const donation = await Donation.create({
      societyId,
      unitId,
      ...residentSnap,
      amount,
      purpose,
      event,
      collectedAt,
      receiptNo,
      collectedBy: userId,
      collectedByName: collector.name,
      collectedByPhone: collector.phone,
      collectedByRole: collector.role,
      collectedByHouse: collector.house,
      method: "Cash",
    });

    try {
      const socketHelper = require("../../socket");
      socketHelper.emitToSociety(String(societyId), "donation:change", { id: donation._id, action: "create", receiptNo });
      const { notificationService } = require("../notification/notification.service");
      notificationService
        .broadcastNotification({
          societyId,
          title: `Donation Received: ₹${amount.toLocaleString("en-IN")}`,
          body: `${purpose}${event ? ` (${event})` : ""} — House ${unit.label || ""}`,
          type: "donation",
          link: `/donations/${donation._id}`,
          metadata: { donationId: String(donation._id), receiptNo },
        })
        .catch(() => {});
    } catch (_) {}

    return this.mapDonation(donation, unit, society);
  }

  async cancel(societyId, donationId, userId, reason = "Donation cancelled by admin") {
    const donation = await Donation.findOne({ _id: donationId, societyId });
    if (!donation) throw new AppError("Donation record not found", 404);
    if (donation.isReversed) throw new AppError("Donation is already cancelled", 400);

    const { resolveCollectorSnapshot } = require("../../shared/utils/collector-snapshot");
    const adminSnapshot = userId ? await resolveCollectorSnapshot(societyId, userId) : {};

    donation.isActive = false;
    donation.isReversed = true;
    donation.reversedAt = new Date();
    donation.reversedBy = userId || null;
    donation.reversedByName = adminSnapshot.name || "Society Admin";
    donation.reversedByPhone = adminSnapshot.phone || "";
    donation.reversedByRole = adminSnapshot.role || "";
    donation.reversalReason = reason || "Donation cancelled by admin";

    await donation.save();

    try {
      const socketHelper = require("../../socket");
      socketHelper.emitToSociety(String(societyId), "donation:change", {
        id: donation._id,
        action: "cancel",
        receiptNo: donation.receiptNo,
      });
    } catch (_) {}

    try {
      const auditLogService = require("../audit-log/audit-log.service");
      auditLogService.recordActivity({
        societyId,
        performedBy: userId,
        action: "DONATION_CANCELLED",
        entityType: "DONATION",
        entityId: donationId,
        details: {
          receiptNo: donation.receiptNo,
          amount: donation.amount,
          purpose: donation.purpose,
          reason,
        },
      });
    } catch (_) {}

    return donation;
  }

  mapDonation(d, unit, society) {
    const obj = typeof d.toObject === "function" ? d.toObject() : d;
    const isCancelled = Boolean(obj.isReversed || obj.isActive === false);
    return {
      id: obj._id,
      _id: obj._id,
      receiptNo: obj.receiptNo,
      unitId: obj.unitId,
      amount: obj.amount,
      purpose: obj.purpose,
      event: obj.event || "",
      details: obj.purpose,
      collectedAt: obj.collectedAt,
      method: obj.method || "Cash",
      collectedBy: obj.collectedBy,
      collectedByName: obj.collectedByName || null,
      collectedByPhone: obj.collectedByPhone || null,
      collectedByRole: obj.collectedByRole || null,
      collectedByHouse: obj.collectedByHouse || null,
      isCancelled,
      isReversed: isCancelled,
      status: isCancelled ? "cancelled" : "collected",
      cancelledAt: obj.reversedAt || null,
      cancelledByName: obj.reversedByName || null,
      cancelledByPhone: obj.reversedByPhone || null,
      cancelledByRole: obj.reversedByRole || null,
      cancellationReason: obj.reversalReason || null,
      reversal: isCancelled
        ? {
            reversedAt: obj.reversedAt,
            reversedByName: obj.reversedByName,
            reversedByPhone: obj.reversedByPhone,
            reversedByRole: obj.reversedByRole,
            reason: obj.reversalReason,
          }
        : null,
      societyId: obj.societyId,
      createdAt: obj.createdAt,
      updatedAt: obj.updatedAt,
      unit: unit
        ? {
            id: unit._id,
            _id: unit._id,
            label: unit.label,
            block: unit.block,
            floor: unit.floor,
            doorNo: unit.doorNo,
            ownerName: obj.residentName || obj.ownerName || unit.ownerId?.name || unit.ownerName || null,
          }
        : null,
      society: society ? { name: society.name } : null,
    };
  }

  async list(societyId, query = {}) {
    const filter = { societyId };
    if (query.status === "active") {
      filter.isActive = { $ne: false };
      filter.isReversed = { $ne: true };
    } else if (query.status === "cancelled") {
      filter.$or = [{ isActive: false }, { isReversed: true }];
    }
    if (query.purpose && query.purpose !== "all") {
      filter.purpose = query.purpose;
    }
    if (query.q && String(query.q).trim()) {
      const regex = new RegExp(String(query.q).trim().replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), "i");
      filter.$or = [{ receiptNo: regex }, { purpose: regex }, { event: regex }];
    }

    const { page, limit, skip, isAll } = parsePagination(query, 20);

    const [totalCount, donations] = await Promise.all([
      Donation.countDocuments(filter),
      (isAll || !limit
        ? Donation.find(filter).populate("collectedBy", "name phone").sort({ collectedAt: -1, createdAt: -1 })
        : Donation.find(filter).populate("collectedBy", "name phone").sort({ collectedAt: -1, createdAt: -1 }).skip(skip).limit(limit)
      ).lean(),
    ]);

    if (!donations.length) {
      return {
        items: [],
        pagination: buildPaginationMeta(totalCount, page, limit),
      };
    }

    const unitIds = [...new Set(donations.map((d) => String(d.unitId)))];
    const [units, historyIndex] = await Promise.all([
      Unit.find({ _id: { $in: unitIds }, societyId })
        .populate("ownerId", "name phone")
        .populate("tenantId", "name phone")
        .lean(),
      buildUnitHistoryIndex(societyId, unitIds),
    ]);
    const unitMap = new Map(units.map((u) => [String(u._id), u]));

    const collectorUserIds = [...new Set(donations.map((d) => d.collectedBy?._id || d.collectedBy).filter(Boolean))];
    const { Membership } = require("../membership/membership.model");
    const [memberships, collectorOwnedUnits] = await Promise.all([
      collectorUserIds.length
        ? Membership.find({ societyId, userId: { $in: collectorUserIds }, isActive: true })
            .populate("units", "label block doorNo")
            .lean()
        : [],
      collectorUserIds.length
        ? Unit.find({ societyId, $or: [{ ownerId: { $in: collectorUserIds } }, { tenantId: { $in: collectorUserIds } }] })
            .select("label block doorNo ownerId tenantId")
            .lean()
        : [],
    ]);
    const membershipMap = new Map(memberships.map((m) => [String(m.userId), m]));
    const collectorUnitMap = new Map();
    collectorOwnedUnits.forEach((u) => {
      if (u.ownerId) collectorUnitMap.set(String(u.ownerId), u);
      if (u.tenantId) collectorUnitMap.set(String(u.tenantId), u);
    });

    const items = donations.map((d) => {
      const unit = unitMap.get(String(d.unitId));
      const display = resolveRecordDisplayResident(
        d,
        unit,
        historyIndex.get(String(d.unitId)),
        d.collectedAt || d.createdAt
      );
      const displayName = display.residentName;

      let collectorHouse = null;
      if (d.collectedBy) {
        const cId = String(d.collectedBy._id || d.collectedBy);
        const mem = membershipMap.get(cId);
        const memUnit = (mem?.units || []).filter(Boolean)[0];
        const ownedUnit = collectorUnitMap.get(cId);
        const bestUnit = memUnit || ownedUnit;
        if (bestUnit) {
          collectorHouse = bestUnit.label
            ? (/^(house|flat)\b/i.test(bestUnit.label) ? bestUnit.label : `House ${bestUnit.label}`)
            : bestUnit.doorNo
            ? `House ${bestUnit.doorNo}`
            : null;
        }
      }

      const methodLower = String(d.method || "").toLowerCase();
      let receivedByStr = "Society Office";
      if (methodLower.includes("razorpay") || methodLower.includes("online")) {
        receivedByStr = "Online (Cashfree)";
      } else if (collectorHouse) {
        receivedByStr = collectorHouse;
      }

      const isCancelled = Boolean(d.isReversed || d.isActive === false);

      return {
        id: d._id,
        _id: d._id,
        receiptNo: d.receiptNo,
        unitId: d.unitId,
        unitLabel: unit?.label || d.unitLabel || "",
        block: unit?.block || "",
        floor: unit?.floor || "",
        doorNo: unit?.doorNo || "",
        ownerName: displayName,
        ownerPhone: display.residentPhone || "",
        amount: d.amount,
        purpose: d.purpose,
        details: d.purpose,
        event: d.event || "",
        collectedAt: d.collectedAt,
        method: d.method || "Cash",
        collectedBy: d.collectedBy
          ? {
              id: d.collectedBy._id,
              name: d.collectedByName || d.collectedBy.name,
              houseNumber: d.collectedByHouse || collectorHouse || "Society Office",
              phone: d.collectedByPhone || "",
              role: d.collectedByRole || "",
            }
          : null,
        receivedBy: d.collectedByHouse || receivedByStr,
        isCancelled,
        isReversed: isCancelled,
        status: isCancelled ? "cancelled" : "collected",
        cancelledAt: d.reversedAt || null,
        cancelledByName: d.reversedByName || null,
        cancelledByPhone: d.reversedByPhone || null,
        cancelledByRole: d.reversedByRole || null,
        cancellationReason: d.reversalReason || null,
        reversal: isCancelled
          ? {
              reversedAt: d.reversedAt,
              reversedByName: d.reversedByName,
              reversedByPhone: d.reversedByPhone,
              reversedByRole: d.reversedByRole,
              reason: d.reversalReason,
            }
          : null,
        createdAt: d.createdAt,
      };
    });

    const totalCollected = items
      .filter((i) => !i.isCancelled)
      .reduce((sum, i) => sum + (Number(i.amount) || 0), 0);

    return {
      items,
      totalCollected,
      pagination: buildPaginationMeta(totalCount, page, limit),
    };
  }

  async listMy(societyId, membership, query = {}) {
    const myUnitIds = (membership?.units || []).map((id) => String(id));
    const userId = membership?.userId;
    const orConditions = [];
    if (userId) {
      orConditions.push(
        { residentId: userId },
        { ownerId: userId },
        { tenantId: userId }
      );
    }
    if (myUnitIds.length > 0) {
      orConditions.push({ unitId: { $in: myUnitIds } });
    }
    if (!orConditions.length) {
      return { items: [], pagination: buildPaginationMeta(0, 1, 20) };
    }
    const filter = { societyId, $or: orConditions };

    const { page, limit, skip, isAll } = parsePagination(query, 20);

    const allCandidateDonations = await Donation.find(filter)
      .populate("collectedBy", "name")
      .sort({ collectedAt: -1 })
      .lean();

    if (!allCandidateDonations.length) {
      return { items: [], pagination: buildPaginationMeta(0, page, limit) };
    }

    const unitIds = [...new Set(allCandidateDonations.map((d) => String(d.unitId)))];
    const units = await Unit.find({ _id: { $in: unitIds }, societyId }).lean();
    const unitMap = new Map(units.map((u) => [String(u._id), u]));

    const accessibleDonations = allCandidateDonations.filter((d) =>
      canAccessUnitPayment(d, unitMap.get(String(d.unitId)), userId, myUnitIds, false)
    );
    const totalCount = accessibleDonations.length;
    const donations = (isAll || !limit)
      ? accessibleDonations
      : accessibleDonations.slice(skip, skip + limit);

    const items = donations.map((d) => {
      const unit = unitMap.get(String(d.unitId));
      return {
        id: d._id,
        _id: d._id,
        receiptNo: d.receiptNo,
        unitId: d.unitId,
        unitLabel: unit?.label || "",
        block: unit?.block || "",
        amount: d.amount,
        purpose: d.purpose,
        details: d.purpose,
        event: d.event || "",
        collectedAt: d.collectedAt,
        method: d.method || "Cash",
        residentName: d.residentName || d.tenantName || d.ownerName || null,
        createdAt: d.createdAt,
      };
    });

    return {
      items,
      pagination: buildPaginationMeta(totalCount, page, limit),
    };
  }

  async getReceipt(societyId, donationId, membership) {
    const donation = await Donation.findOne({ _id: donationId, societyId, isActive: true }).lean();
    if (!donation) throw new AppError("Donation not found", 404);

    const isAdmin = await this.hasCollectPermission(societyId, membership);
    const myUnitIds = (membership?.units || []).map((id) => String(id));

    const [unit, society, historyIndex] = await Promise.all([
      Unit.findOne({ _id: donation.unitId, societyId }).populate("ownerId", "name phone email").populate("tenantId", "name phone email").lean(),
      Society.findById(societyId).lean(),
      buildUnitHistoryIndex(societyId, [donation.unitId]),
    ]);
    if (!unit) throw new AppError("House not found", 404);
    if (!canAccessUnitPayment(donation, unit, membership?.userId, myUnitIds, isAdmin)) {
      throw new AppError("This receipt is not assigned to you", 403);
    }

    let collectedByInfo = null;
    if (donation.collectedBy) {
      const { User } = require("../user/user.model");
      const { Membership } = require("../membership/membership.model");
      const [recUser, recMembership] = await Promise.all([
        User.findById(donation.collectedBy).select("name phone").lean(),
        Membership.findOne({ societyId, userId: donation.collectedBy, isActive: true }).populate("units", "label doorNo").lean(),
      ]);
      if (recUser) {
        let adminUnits = (recMembership?.units || []).filter(Boolean);
        if (!adminUnits.length) {
          const ownedUnits = await Unit.find({ societyId, $or: [{ ownerId: donation.collectedBy }, { tenantId: donation.collectedBy }] }).select("label doorNo").lean();
          if (ownedUnits.length) adminUnits = ownedUnits;
        }
        const firstUnit = adminUnits[0];
        const houseLabel = firstUnit?.label
          ? (/^(house|flat)\b/i.test(firstUnit.label) ? firstUnit.label : `House ${firstUnit.label}`)
          : firstUnit?.doorNo
          ? `House ${firstUnit.doorNo}`
          : "Society Office";
        collectedByInfo = { name: recUser.name, phone: recUser.phone, houseNumber: houseLabel };
      }
    }

    let verificationToken = null;
    let verificationUrl = null;
    try {
      const jwt = require("jsonwebtoken");
      const { config } = require("../../config");
      const secret = config.jwt.receiptSecret || config.jwt.accessSecret;
      const payload = {
        rid: donation.receiptNo,
        sid: String(societyId),
        a: donation.amount,
        t: donation.amount,
        ts: Math.floor(new Date(donation.collectedAt).getTime() / 1000),
        pid: String(donation._id),
        type: "donation",
      };
      verificationToken = jwt.sign(payload, secret, { expiresIn: "10y" });
      verificationUrl = `residentone://verify?t=${verificationToken}`;
    } catch (e) {
      console.warn("Failed to generate donation verificationToken", e?.message);
    }

    return {
      receiptNo: donation.receiptNo,
      verificationToken,
      verificationUrl,
      token: verificationToken,
      society: {
        id: society?._id || societyId,
        _id: society?._id || societyId,
        name: society?.name || "Society",
        address: society ? `${society.address}, ${society.city}, ${society.state} - ${society.pincode}` : "",
        logoUrl: society?.logoUrl || null,
      },
      unit: (() => {
        const display = resolveRecordDisplayResident(
          donation,
          unit,
          historyIndex.get(String(unit._id)),
          donation.collectedAt || donation.createdAt
        );
        return {
          id: unit._id,
          label: unit.label,
          block: unit.block,
          floor: unit.floor,
          doorNo: unit.doorNo,
          ownerName: display.ownerName || display.residentName || "Resident",
          ownerPhone: display.ownerPhone || display.residentPhone || "",
          renterName: display.tenantName || (display.isRenterOccupied ? display.residentName : null),
          isRented: Boolean(display.isRenterOccupied || display.tenantName),
        };
      })(),
      donation: {
        id: donation._id,
        amount: donation.amount,
        purpose: donation.purpose,
        details: donation.purpose,
        event: donation.event || "",
        collectedAt: donation.collectedAt,
        method: donation.method || "Cash",
        receiptNo: donation.receiptNo,
      },
      payment: {
        amount: donation.amount,
        totalAmount: donation.amount,
        fee: 0,
        method: donation.method || "Cash",
        paidOn: donation.collectedAt,
        receiptNo: donation.receiptNo,
        collectedBy: collectedByInfo,
      },
      collectedBy: collectedByInfo,
      status: "paid",
    };
  }

  async hasCollectPermission(societyId, membership) {
    if (!membership) return false;
    const roles = [membership.role, ...((membership.additionalRoles) || [])];
    if (roles.includes("society_admin") || roles.includes("super_admin")) return true;
    try {
      const society = await Society.findById(societyId).select("rolePermissions").lean();
      return hasPermission(membership.role, "collect_donations", society?.rolePermissions) || hasPermission(membership.role, "manage_collections", society?.rolePermissions) || hasPermission(membership.role, "manage_maintenance", society?.rolePermissions);
    } catch {
      return false;
    }
  }

  async generateExcelBuffer(societyId, options = {}) {
    const { from, to } = options || {};
    const query = { societyId, isActive: true };

    if (from || to) {
      query.collectedAt = {};
      if (from) query.collectedAt.$gte = new Date(`${from}T00:00:00.000Z`);
      if (to) query.collectedAt.$lte = new Date(`${to}T23:59:59.999Z`);
    }

    const [society, donations] = await Promise.all([
      Society.findById(societyId).select("name").lean(),
      Donation.find(query)
        .populate("collectedBy", "name phone")
        .sort({ collectedAt: -1, createdAt: -1 })
        .lean(),
    ]);

    const unitIds = [...new Set(donations.map((d) => String(d.unitId)).filter(Boolean))];
    const collectorUserIds = [...new Set(donations.map((d) => d.collectedBy?._id || d.collectedBy).filter(Boolean))];

    const [units, memberships, collectorOwnedUnits, historyIndex] = await Promise.all([
      unitIds.length ? Unit.find({ _id: { $in: unitIds }, societyId }).populate("ownerId", "name phone").populate("tenantId", "name phone").lean() : [],
      collectorUserIds.length
        ? require("../membership/membership.model").Membership.find({ societyId, userId: { $in: collectorUserIds }, isActive: true })
            .populate("units", "label block doorNo")
            .lean()
        : [],
      collectorUserIds.length
        ? Unit.find({ societyId, $or: [{ ownerId: { $in: collectorUserIds } }, { tenantId: { $in: collectorUserIds } }] })
            .select("label doorNo ownerId tenantId")
            .lean()
        : [],
      buildUnitHistoryIndex(societyId, unitIds),
    ]);

    const unitMap = new Map(units.map((u) => [String(u._id), u]));
    const membershipMap = new Map(memberships.map((m) => [String(m.userId), m]));
    const collectorUnitMap = new Map();
    collectorOwnedUnits.forEach((u) => {
      if (u.ownerId) collectorUnitMap.set(String(u.ownerId), u);
      if (u.tenantId) collectorUnitMap.set(String(u.tenantId), u);
    });

    const workbook = new ExcelJS.Workbook();
    workbook.creator = "ResidentOne";
    workbook.created = new Date();
    workbook.properties.date1904 = false;

    const sheet = workbook.addWorksheet("Donations", {
      properties: { tabColor: { argb: "FF006948" } },
      pageSetup: { paperSize: 9, orientation: "landscape", fitToPage: true, fitToWidth: 1, fitToHeight: 0 },
    });

    const totalCols = 9;
    const widths = [8, 18, 14, 22, 14, 26, 16, 24, 12];
    widths.forEach((w, idx) => {
      sheet.getColumn(idx + 1).width = w;
    });

    // Title row
    sheet.mergeCells(1, 1, 1, totalCols);
    const titleCell = sheet.getCell("A1");
    titleCell.value = sanitizeExcelValue(`${society?.name || "Society"} - Donations Report`);
    titleCell.font = { size: 16, bold: true, color: { argb: "FF002116" } };
    titleCell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FFE6F5EE" } };
    titleCell.alignment = { horizontal: "center", vertical: "middle", wrapText: true };
    titleCell.border = {
      top: { style: "thin", color: { argb: "FF85E0BA" } },
      left: { style: "thin", color: { argb: "FF85E0BA" } },
      bottom: { style: "thin", color: { argb: "FF85E0BA" } },
      right: { style: "thin", color: { argb: "FF85E0BA" } },
    };
    sheet.getRow(1).height = 30;

    // Subtitle row
    sheet.mergeCells(2, 1, 2, totalCols);
    const subCell = sheet.getCell("A2");
    let filterPeriodLabel = "All Dates";
    if (from && to) {
      filterPeriodLabel = `Period: ${new Date(from).toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric" })} to ${new Date(to).toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric" })}`;
    } else if (from) {
      filterPeriodLabel = `From: ${new Date(from).toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric" })}`;
    } else if (to) {
      filterPeriodLabel = `To: ${new Date(to).toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric" })}`;
    }
    const totalCollected = donations.reduce((sum, d) => sum + (Number(d.amount) || 0), 0);
    subCell.value = `${filterPeriodLabel}  •  Total Donations: ${donations.length}  •  Total Collected: ₹${totalCollected.toLocaleString("en-IN")}`;
    subCell.font = { size: 10, italic: true, color: { argb: "FF49454F" } };
    subCell.alignment = { horizontal: "center", vertical: "middle" };
    sheet.getRow(2).height = 20;

    // Spacer
    sheet.mergeCells(3, 1, 3, totalCols);
    sheet.getCell("A3").value = "";
    sheet.getRow(3).height = 8;

    // Header row
    const headers = ["Sr No", "Receipt No", "House Number", "Resident Name", "Amount", "Purpose / Event", "Date", "Received By", "Method"];
    const headerRow = sheet.getRow(4);
    headerRow.values = headers;
    headerRow.font = { bold: true, color: { argb: "FFFFFFFF" }, size: 11 };
    headerRow.alignment = { horizontal: "center", vertical: "middle", wrapText: true };
    headerRow.height = 22;
    headerRow.eachCell((cell) => {
      cell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FF006948" } };
      cell.border = {
        top: { style: "thin", color: { argb: "FF004D34" } },
        left: { style: "thin", color: { argb: "FF004D34" } },
        bottom: { style: "thin", color: { argb: "FF004D34" } },
        right: { style: "thin", color: { argb: "FF004D34" } },
      };
    });
    sheet.views = [{ state: "frozen", ySplit: 4 }];
    sheet.autoFilter = { from: "A4", to: "I4" };

    // Data rows
    donations.forEach((d, idx) => {
      const unit = unitMap.get(String(d.unitId));
      const display = resolveRecordDisplayResident(
        d,
        unit,
        historyIndex.get(String(d.unitId)),
        d.collectedAt || d.createdAt
      );
      const resName = display.residentName || "Resident";
      const houseLabel = unit?.label || "—";
      const amountStr = `₹${Number(d.amount || 0).toLocaleString("en-IN")}`;
      const purposeStr = d.event ? `${d.purpose} (${d.event})` : (d.purpose || "Donation");
      const dateStr = d.collectedAt ? new Date(d.collectedAt).toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric" }) : "-";

      let receivedBy = "Society Office";
      if (d.method && d.method.toLowerCase().includes("razorpay")) {
        receivedBy = "Online (Cashfree)";
      } else if (d.collectedBy) {
        const recUser = d.collectedBy;
        const recUserId = String(recUser._id || recUser);
        const recMembership = membershipMap.get(recUserId);
        const memUnit = (recMembership?.units || []).filter(Boolean)[0];
        const ownedUnit = collectorUnitMap.get(recUserId);
        const firstUnit = memUnit || ownedUnit;
        const houseStr = firstUnit?.label
          ? (/^(house|flat)\b/i.test(firstUnit.label) ? firstUnit.label : `House ${firstUnit.label}`)
          : firstUnit?.doorNo
          ? `House ${firstUnit.doorNo}`
          : "Society Office";
        receivedBy = houseStr;
      }

      const row = sheet.addRow(
        sanitizeRowValues([
          idx + 1,
          d.receiptNo || "—",
          houseLabel,
          resName,
          amountStr,
          purposeStr,
          dateStr,
          receivedBy,
          d.method || "Cash",
        ])
      );
      row.height = 18;
      row.font = { size: 10, color: { argb: "FF1D1B20" } };
      row.alignment = { vertical: "middle", wrapText: true };
      row.getCell(1).alignment = { horizontal: "center", vertical: "middle" };
      row.getCell(2).alignment = { horizontal: "center", vertical: "middle" };
      row.getCell(3).alignment = { horizontal: "center", vertical: "middle" };
      row.getCell(4).alignment = { horizontal: "left", vertical: "middle" };
      row.getCell(5).alignment = { horizontal: "right", vertical: "middle" };
      row.getCell(6).alignment = { horizontal: "left", vertical: "middle" };
      row.getCell(7).alignment = { horizontal: "center", vertical: "middle" };
      row.getCell(8).alignment = { horizontal: "center", vertical: "middle" };
      row.getCell(9).alignment = { horizontal: "center", vertical: "middle" };

      const isEven = idx % 2 === 0;
      row.eachCell((cell) => {
        cell.border = {
          top: { style: "thin", color: { argb: "FFE7E0EC" } },
          left: { style: "thin", color: { argb: "FFE7E0EC" } },
          bottom: { style: "thin", color: { argb: "FFE7E0EC" } },
          right: { style: "thin", color: { argb: "FFE7E0EC" } },
        };
        if (isEven) {
          cell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FFFFFBFE" } };
        } else {
          cell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FFF0FAF5" } };
        }
      });
    });

    // Summary footer
    if (donations.length > 0) {
      const totalRow = sheet.addRow([
        "TOTAL DONATIONS COLLECTED",
        "",
        "",
        "",
        `₹${totalCollected.toLocaleString("en-IN")}`,
        "",
        "",
        "",
        "",
      ]);
      totalRow.height = 22;
      totalRow.font = { bold: true, size: 10, color: { argb: "FF002116" } };
      sheet.mergeCells(totalRow.number, 1, totalRow.number, 4);
      totalRow.getCell(1).alignment = { horizontal: "right", vertical: "middle" };
      totalRow.getCell(5).alignment = { horizontal: "right", vertical: "middle" };
      totalRow.eachCell((cell) => {
        cell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FFD8FCEA" } };
        cell.border = {
          top: { style: "double", color: { argb: "FF006948" } },
          left: { style: "thin", color: { argb: "FF006948" } },
          bottom: { style: "double", color: { argb: "FF006948" } },
          right: { style: "thin", color: { argb: "FF006948" } },
        };
      });

      sheet.addRow([]);
      const lastRowNum = sheet.lastRow ? sheet.lastRow.number + 1 : 6;
      sheet.mergeCells(lastRowNum, 1, lastRowNum, totalCols);
      const summaryCell = sheet.getCell(`A${lastRowNum}`);
      summaryCell.value = `Total Donations: ${donations.length}   •   Total Amount: ₹${totalCollected.toLocaleString("en-IN")}   •   ${filterPeriodLabel}   •   Generated on ${new Date().toLocaleString("en-IN", { day: "2-digit", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" })}`;
      summaryCell.font = { size: 9, italic: true, color: { argb: "FF002116" }, bold: true };
      summaryCell.alignment = { horizontal: "center", vertical: "middle" };
      summaryCell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FFD8FCEA" } };
      summaryCell.border = {
        top: { style: "thin", color: { argb: "FF006948" } },
        left: { style: "thin", color: { argb: "FF006948" } },
        bottom: { style: "thin", color: { argb: "FF006948" } },
        right: { style: "thin", color: { argb: "FF006948" } },
      };
      sheet.getRow(lastRowNum).height = 20;
    } else {
      const row = sheet.addRow(["-", "-", "-", "No donations found for selected date range", "-", "-", "-", "-", "-"]);
      row.alignment = { horizontal: "center", vertical: "middle" };
      row.font = { italic: true, color: { argb: "FF49454F" } };
      row.eachCell((cell) => {
        cell.border = {
          top: { style: "thin", color: { argb: "FFE7E0EC" } },
          left: { style: "thin", color: { argb: "FFE7E0EC" } },
          bottom: { style: "thin", color: { argb: "FFE7E0EC" } },
          right: { style: "thin", color: { argb: "FFE7E0EC" } },
        };
      });
    }

    sheet.pageSetup.printArea = `A1:I${sheet.rowCount}`;
    sheet.pageSetup.margins = { left: 0.3, right: 0.3, top: 0.4, bottom: 0.4, header: 0.2, footer: 0.2 };
    sheet.headerFooter.oddHeader = `&C&10Donations Report - ${society?.name || "ResidentOne"}`;
    sheet.headerFooter.oddFooter = "&CPage &P of &N";

    const buffer = await workbook.xlsx.writeBuffer();
    return Buffer.from(buffer);
  }
}

module.exports = new DonationService();
