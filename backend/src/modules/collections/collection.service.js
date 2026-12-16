const { Collection, CollectionPayment } = require("./collection.model");
const { Unit } = require("../unit/unit.model");
const { AppError } = require("../../shared/utils/errors");
const { Society } = require("../society/society.model");
const { resolveCollectorSnapshot } = require("../../shared/utils/collector-snapshot");
const {
  resolveUnitResidentSnapshot,
  buildUnitHistoryIndex,
  resolveRecordDisplayResident,
  canAccessUnitPayment,
} = require("../../shared/utils/resident-snapshot");
const { hasPermission } = require("../../shared/permissions");
const { parsePagination, buildPaginationMeta } = require("../../shared/utils/pagination");
const ExcelJS = require("exceljs");

async function hasCollectionPermission(societyId, role) {
  if (["super_admin", "society_admin"].includes(role)) return true;
  try {
    const society = await Society.findById(societyId).select("rolePermissions").lean();
    return hasPermission(role, "manage_collections", society?.rolePermissions) || hasPermission(role, "manage_maintenance", society?.rolePermissions);
  } catch {
    return false;
  }
}

function getCalendarDayStr(d, timeZone = "Asia/Kolkata") {
  if (!d) return "";
  try {
    return new Intl.DateTimeFormat("en-CA", { timeZone }).format(new Date(d));
  } catch (_) {
    return new Date(d).toISOString().slice(0, 10);
  }
}

function isAfterDueDay(date, dueDate) {
  if (!dueDate) return false;
  const currentDay = getCalendarDayStr(date || new Date());
  const dueDay = getCalendarDayStr(dueDate);
  return currentDay > dueDay;
}

class CollectionService {
  async create(societyId, userId, data) {
    const totalUnits = await Unit.countDocuments({ societyId, isActive: true });
    const amount = Number(data.amount || data.amountPerHouse || 0);
    let targetAmount =
      data.targetAmount !== undefined && data.targetAmount !== null && data.targetAmount !== "" && Number(data.targetAmount) > 0
        ? Number(data.targetAmount)
        : amount * (totalUnits || 0);

    const collection = await Collection.create({
      societyId,
      createdBy: userId,
      title: data.title.trim(),
      description: (data.description || "").trim(),
      category: data.category || "festival",
      amount,
      targetAmount,
      dueDate: new Date(data.dueDate),
      status: "active",
      eventId: data.eventId || null,
      eventTag: data.eventTag || data.event || "",
    });
    try {
      const socketHelper = require("../../socket");
      socketHelper.emitToSociety(String(societyId), "collection:change", { id: collection._id, action: "create" });
      const { notificationService } = require("../notification/notification.service");
      notificationService.broadcastNotification({
        societyId,
        title: `New Collection Fund: ${collection.title}`,
        body: `Target per unit: ₹${collection.amount}. Due: ${new Date(collection.dueDate).toLocaleDateString()}.`,
        type: "collection",
        link: `/collections/${collection._id}`,
        metadata: { collectionId: String(collection._id) },
      }).catch(() => {});
    } catch (_) {}
    return collection;
  }

  async list(societyId, query = {}) {
    const filter = { societyId, isActive: true };
    if (query.status && query.status !== "all") {
      filter.status = query.status;
    }

    const { page, limit, skip, isAll } = parsePagination(query, 20);

    const [collections, totalCount, totalUnits] = await Promise.all([
      (isAll || !limit
        ? Collection.find(filter).populate("createdBy", "name").sort({ createdAt: -1 })
        : Collection.find(filter).populate("createdBy", "name").sort({ createdAt: -1 }).skip(skip).limit(limit)
      ).lean(),
      Collection.countDocuments(filter),
      Unit.countDocuments({ societyId, isActive: true }),
    ]);

    const collectionIds = collections.map((c) => c._id);

    const payments = collectionIds.length > 0
      ? await CollectionPayment.find({
          societyId,
          collectionId: { $in: collectionIds },
          isActive: true,
          gatewayStatus: { $in: ["paid", "cash"] },
        }).lean()
      : [];

    const paymentStatsMap = new Map();
    for (const p of payments) {
      const colIdStr = String(p.collectionId);
      const existing = paymentStatsMap.get(colIdStr) || { totalCollected: 0, paidCount: 0 };
      existing.totalCollected += Number(p.totalAmount || p.amount || 0);
      existing.paidCount += 1;
      paymentStatsMap.set(colIdStr, existing);
    }

    const items = collections.map((c) => {
      const stats = paymentStatsMap.get(String(c._id)) || { totalCollected: 0, paidCount: 0 };
      const base = this.mapCollection(c);
      const targetGoal = Number(c.targetAmount || (c.amount || 0) * totalUnits);
      const totalCollected = stats.totalCollected || (stats.paidCount * (c.amount || 0));
      return {
        ...base,
        totalUnits,
        paidCount: stats.paidCount,
        pendingCount: Math.max(0, totalUnits - stats.paidCount),
        totalCollected,
        collectedAmount: totalCollected,
        targetAmount: targetGoal,
        targetGoal,
        progressPercent: targetGoal > 0 ? Math.min(100, Math.round((totalCollected / targetGoal) * 100)) : 0,
      };
    });

    return {
      items,
      pagination: buildPaginationMeta(totalCount, page, limit),
    };
  }

  async getById(societyId, collectionId) {
    const collection = await Collection.findOne({ _id: collectionId, societyId, isActive: true })
      .populate("createdBy", "name")
      .lean();
    if (!collection) throw new AppError("Collection not found", 404);

    const totalUnits = await Unit.countDocuments({ societyId, isActive: true });

    const payments = await CollectionPayment.find({
      societyId,
      collectionId: collection._id,
      isActive: true,
      gatewayStatus: { $in: ["paid", "cash"] },
    }).lean();

    let totalCollected = 0;
    let paidCount = 0;
    for (const p of payments) {
      totalCollected += Number(p.totalAmount || p.amount || 0);
      paidCount += 1;
    }

    const base = this.mapCollection(collection);
    const targetAmount = Number(collection.targetAmount || ((collection.amount || 0) * totalUnits));
    const collectedAmount = totalCollected || (paidCount * (collection.amount || 0));
    const progressPercent = targetAmount > 0 ? Math.min(100, Math.round((collectedAmount / targetAmount) * 100)) : 0;

    return {
      ...base,
      totalUnits,
      paidCount,
      pendingCount: Math.max(0, totalUnits - paidCount),
      totalCollected: collectedAmount,
      collectedAmount,
      targetAmount,
      targetGoal: targetAmount,
      progressPercent,
      progress: progressPercent,
    };
  }

  async getRawById(societyId, collectionId) {
    const collection = await Collection.findOne({ _id: collectionId, societyId, isActive: true }).lean();
    if (!collection) throw new AppError("Collection not found", 404);
    return collection;
  }

  mapCollection(c) {
    const isOverdue = isAfterDueDay(new Date(), c.dueDate) && c.status === "active";
    return {
      id: c._id,
      title: c.title,
      description: c.description,
      category: c.category,
      amount: c.amount,
      amountPerHouse: c.amount,
      targetAmount: c.targetAmount || 0,
      dueDate: c.dueDate,
      status: c.status,
      isOverdue,
      eventId: c.eventId || null,
      eventTag: c.eventTag || "",
      createdBy: c.createdBy?._id || c.createdBy,
      createdByName: c.createdBy?.name || "Admin",
      createdAt: c.createdAt,
      updatedAt: c.updatedAt,
    };
  }

  statusFor(payment, collection) {
    if (!payment) {
      return isAfterDueDay(new Date(), collection.dueDate) ? "overdue" : "pending";
    }
    return !isAfterDueDay(payment.paidOn, collection.dueDate) ? "paid" : "late_paid";
  }

  async getCollectionUnits(societyId, collection, query = {}) {
    const units = await Unit.find({ societyId, isActive: true })
      .populate("ownerId", "name phone")
      .populate("tenantId", "name phone")
      .sort({ unitNumber: 1, label: 1 })
      .lean();

    const [payments, historyIndex] = await Promise.all([
      CollectionPayment.find({
        societyId,
        collectionId: collection._id,
        isActive: true,
      })
        .populate("recordedBy", "name phone")
        .lean(),
      buildUnitHistoryIndex(societyId, units.map((u) => u._id)),
    ]);

    const collectorUserIds = [...new Set(payments.map((p) => p.recordedBy?._id || p.recordedBy).filter(Boolean))];
    let membershipMap = new Map();
    let collectorUnitMap = new Map();
    if (collectorUserIds.length > 0) {
      const { Membership } = require("../membership/membership.model");
      const [memberships, ownedUnits] = await Promise.all([
        Membership.find({ societyId, userId: { $in: collectorUserIds }, isActive: true })
          .populate("units", "label block doorNo")
          .lean(),
        Unit.find({
          societyId,
          $or: [{ ownerId: { $in: collectorUserIds } }, { tenantId: { $in: collectorUserIds } }],
          isActive: true,
        }).sort({ unitNumber: 1, label: 1 }).lean(),
      ]);
      membershipMap = new Map(memberships.map((m) => [String(m.userId), m]));
      ownedUnits.forEach((u) => {
        const ownerKey = u.ownerId ? String(u.ownerId) : null;
        const tenantKey = u.tenantId ? String(u.tenantId) : null;
        if (tenantKey && !collectorUnitMap.has(tenantKey)) collectorUnitMap.set(tenantKey, u);
        if (ownerKey && !collectorUnitMap.has(ownerKey)) collectorUnitMap.set(ownerKey, u);
      });
    }

    const paymentByUnit = new Map(payments.map((p) => [String(p.unitId), p]));

    let result = units.map((unit) => {
      const payment = paymentByUnit.get(String(unit._id));
      const refDate = payment?.paidOn || collection.dueDate || collection.createdAt;
      const display = resolveRecordDisplayResident(
        payment,
        unit,
        historyIndex.get(String(unit._id)),
        refDate
      );
      const displayName = display.residentName;
      const displayPhone = display.residentPhone || null;
      const status = this.statusFor(payment, collection);
      const isPaid = ["paid", "late_paid"].includes(status);

      let receivedBy = null;
      let recordedByName = null;
      let recordedByHouse = null;

      if (isPaid && payment) {
        if (payment.gatewayStatus === "paid" || (payment.method && payment.method.toLowerCase().includes("razorpay"))) {
          receivedBy = "Online (Cashfree)";
        } else if (payment.recordedByHouse) {
          recordedByHouse = payment.recordedByHouse;
          recordedByName = payment.recordedByName || payment.recordedBy?.name || "Admin";
          receivedBy = recordedByHouse;
        } else if (payment.recordedBy) {
          const recUser = payment.recordedBy;
          const recUserId = String(recUser._id || recUser);
          recordedByName = payment.recordedByName || recUser.name || "Admin";
          const recMembership = membershipMap.get(recUserId);
          const adminUnits = (recMembership?.units || []).filter(Boolean);
          const firstUnit = adminUnits[0] || collectorUnitMap.get(recUserId);
          recordedByHouse = firstUnit?.label
            ? (/^(house|flat)\b/i.test(firstUnit.label) ? firstUnit.label : `House ${firstUnit.label}`)
            : firstUnit?.doorNo
            ? `House ${firstUnit.doorNo}`
            : "Society Office";
          receivedBy = recordedByHouse;
        } else {
          receivedBy = "Society Office";
        }
      }

      return {
        unitId: unit._id,
        label: unit.label,
        ownerName: displayName,
        ownerPhone: displayPhone,
        ownerId: display.ownerId,
        tenantId: display.tenantId,
        isOccupied: display.isOccupied,
        isRenterOccupied: display.isRenterOccupied,
        amount: collection.amount,
        status,
        paidOn: payment?.paidOn || null,
        method: payment?.method || null,
        receiptNo: payment?.receiptNo || null,
        fee: payment?.fee || 0,
        totalAmount: payment?.totalAmount || collection.amount,
        gatewayStatus: payment?.gatewayStatus || "cash",
        receivedBy: receivedBy || "—",
        recordedByName,
        recordedByHouse,
        recordedByPhone: payment?.recordedByPhone || null,
        recordedByRole: payment?.recordedByRole || null,
      };
    });

    const totalUnitsCount = result.length;
    let paidUnitsCount = 0;
    let pendingUnitsCount = 0;
    let paidAmountTotal = 0;

    result.forEach((u) => {
      if (["paid", "late_paid"].includes(u.status)) {
        paidUnitsCount += 1;
        paidAmountTotal += Number(u.totalAmount || u.amount || collection.amount || 0);
      } else {
        pendingUnitsCount += 1;
      }
    });

    const counts = {
      all: totalUnitsCount,
      paid: paidUnitsCount,
      pending: pendingUnitsCount,
    };

    const targetAmount = Number(
      collection.targetAmount ||
      collection.targetGoal ||
      collection.target ||
      (Number(collection.amount || 0) * totalUnitsCount) ||
      0
    );

    const collectedAmount = Number(
      collection.collectedAmount !== undefined && collection.collectedAmount !== null && Number(collection.collectedAmount) > 0
        ? collection.collectedAmount
        : collection.totalCollected !== undefined && collection.totalCollected !== null && Number(collection.totalCollected) > 0
        ? collection.totalCollected
        : paidAmountTotal
    );

    const stats = {
      totalUnits: totalUnitsCount,
      paidUnits: paidUnitsCount,
      pendingUnits: pendingUnitsCount,
      targetAmount,
      collectedAmount,
    };

    let filtered = result;
    if (query.status && query.status !== "all") {
      if (query.status === "paid") {
        filtered = filtered.filter((u) => ["paid", "late_paid"].includes(u.status));
      } else if (query.status === "pending") {
        filtered = filtered.filter((u) => !["paid", "late_paid"].includes(u.status));
      } else {
        filtered = filtered.filter((u) => u.status === query.status);
      }
    }
    const searchTerm = query.q || query.search;
    if (searchTerm && String(searchTerm).trim()) {
      const term = String(searchTerm).trim().toLowerCase();
      filtered = filtered.filter(
        (u) =>
          (u.label && u.label.toLowerCase().includes(term)) ||
          (u.ownerName && u.ownerName.toLowerCase().includes(term)) ||
          (u.ownerPhone && u.ownerPhone.toLowerCase().includes(term))
      );
    }

    const { page, limit, skip, isAll } = parsePagination(query, 15);
    const filteredTotal = filtered.length;
    const paginated = isAll ? filtered : filtered.slice(skip, skip + limit);

    return {
      items: paginated,
      counts,
      stats,
      pagination: buildPaginationMeta(filteredTotal, page, isAll ? filteredTotal : limit),
    };
  }

  async getMyCollections(societyId, membership, collections) {
    const myUnitIds = (membership?.units || []).map((id) => String(id));
    if (!myUnitIds.length) return [];

    const result = [];
    for (const col of collections) {
      const payments = await CollectionPayment.find({
        societyId,
        collectionId: col._id,
        unitId: { $in: myUnitIds },
        isActive: true,
      }).lean();
      const paymentByUnit = new Map(payments.map((p) => [String(p.unitId), p]));
      const myUnits = myUnitIds.map((uid) => {
        const payment = paymentByUnit.get(uid);
        return {
          unitId: uid,
          status: this.statusFor(payment, col),
          paidOn: payment?.paidOn || null,
          receiptNo: payment?.receiptNo || null,
        };
      });
      const allPaid = myUnits.every((u) => ["paid", "late_paid"].includes(u.status));
      result.push({
        ...this.mapCollection(col),
        myUnits,
        allPaid,
        pendingCount: myUnits.filter((u) => !["paid", "late_paid"].includes(u.status)).length,
      });
    }
    return result;
  }

  async getUnitDetail(societyId, collection, unitId, membership) {
    const isAdmin = await hasCollectionPermission(societyId, membership.role);
    const myUnitIds = (membership.units || []).map((id) => String(id));
    const isMyUnit = myUnitIds.includes(String(unitId));

    const [unit, payment, historyIndex] = await Promise.all([
      Unit.findOne({ _id: unitId, societyId })
        .populate("ownerId", "name phone")
        .populate("tenantId", "name phone")
        .lean(),
      CollectionPayment.findOne({
        societyId,
        collectionId: collection._id,
        unitId,
        isActive: true,
      }).lean(),
      buildUnitHistoryIndex(societyId, [unitId]),
    ]);
    if (!unit) throw new AppError("House not found", 404);
    if (!isAdmin && !isMyUnit && !(payment && canAccessUnitPayment(payment, unit, membership.userId, myUnitIds, false))) {
      throw new AppError("This house is not assigned to you", 403);
    }

    let reversedPayment = null;
    if (!payment) {
      reversedPayment = await CollectionPayment.findOne({
        societyId,
        collectionId: collection._id,
        unitId,
        isReversed: true,
      })
        .sort({ reversedAt: -1, updatedAt: -1 })
        .lean();
    }

    const ownerIdStr = unit.ownerId ? String(unit.ownerId._id || unit.ownerId) : null;
    const tenantIdStr = unit.tenantId ? String(unit.tenantId._id || unit.tenantId) : null;
    const userIdStr = String(membership.userId);
    const isOwnerFlag = ownerIdStr ? ownerIdStr === userIdStr : false;
    const isTenantFlag = tenantIdStr ? tenantIdStr === userIdStr : false;

    const activePaymentOrReversed = payment || reversedPayment;
    const display = resolveRecordDisplayResident(
      activePaymentOrReversed,
      unit,
      historyIndex.get(String(unit._id)),
      activePaymentOrReversed?.paidOn || collection.dueDate || collection.createdAt
    );

    return {
      unitId: unit._id,
      label: unit.label,
      block: unit.block,
      floor: unit.floor,
      doorNo: unit.doorNo,
      ownerName: display.residentName,
      ownerPhone: display.residentPhone || null,
      isOwner: isOwnerFlag,
      isTenant: isTenantFlag,
      isRenterOccupied: display.isRenterOccupied,
      amount: collection.amount,
      dueAmount: collection.amount,
      status: this.statusFor(payment, collection),
      paidOn: payment?.paidOn || null,
      method: payment?.method || null,
      receiptNo: payment?.receiptNo || null,
      fee: payment?.fee || 0,
      totalAmount: payment?.totalAmount || collection.amount,
      gatewayStatus: payment?.gatewayStatus || "cash",
      recordedByName: payment?.recordedByName || null,
      recordedByPhone: payment?.recordedByPhone || null,
      recordedByRole: payment?.recordedByRole || null,
      recordedByHouse: payment?.recordedByHouse || null,
      reversal: reversedPayment
        ? {
            isReversed: true,
            reversedAt: reversedPayment.reversedAt,
            reversedByName: reversedPayment.reversedByName,
            reversedByPhone: reversedPayment.reversedByPhone,
            reversedByRole: reversedPayment.reversedByRole,
            reason: reversedPayment.reversalReason || "Payment cancelled or reversed by admin",
            previousReceiptNo: reversedPayment.receiptNo,
            previousAmount: reversedPayment.totalAmount || reversedPayment.amount,
            previousPaidOn: reversedPayment.paidOn,
            previousMethod: reversedPayment.method,
          }
        : null,
      collection: this.mapCollection(collection),
    };
  }

  async recordPayment(societyId, collection, unitId, userId, data) {
    const unit = await Unit.findOne({ _id: unitId, societyId, isActive: true })
      .populate("ownerId", "name phone")
      .populate("tenantId", "name phone");
    if (!unit) throw new AppError("House not found", 404);
    const paidOn = data.paidOn ? new Date(data.paidOn) : new Date();
    const receiptNo = `CC-${String(collection._id).slice(-4).toUpperCase()}-${String(unitId).slice(-4).toUpperCase()}-${Date.now().toString().slice(-6)}`;

    const [collector, residentSnap] = await Promise.all([
      resolveCollectorSnapshot(societyId, userId),
      resolveUnitResidentSnapshot(societyId, unit, null),
    ]);

    const payment = await CollectionPayment.findOneAndUpdate(
      { societyId, collectionId: collection._id, unitId },
      {
        societyId,
        collectionId: collection._id,
        unitId,
        ...residentSnap,
        paidOn,
        method: data.method || "Cash",
        amount: collection.amount,
        fee: 0,
        totalAmount: collection.amount,
        gatewayStatus: "cash",
        razorpayOrderId: null,
        razorpayPaymentId: null,
        receiptNo,
        recordedBy: userId,
        recordedByName: collector.name,
        recordedByPhone: collector.phone,
        recordedByRole: collector.role,
        recordedByHouse: collector.house,
        isActive: true,
        isReversed: false,
        reversedAt: null,
        reversedBy: null,
        reversedByName: null,
        reversedByPhone: null,
        reversedByRole: null,
        reversalReason: null,
      },
      { upsert: true, new: true, setDefaultsOnInsert: true }
    ).lean();

    await this.checkAndAutoCloseCollection(societyId, collection._id);
    return payment;
  }

  async checkAndAutoCloseCollection(societyId, collectionId) {
    try {
      const totalUnits = await Unit.countDocuments({ societyId, isActive: true });
      if (totalUnits === 0) return;
      const paidCount = await CollectionPayment.countDocuments({
        societyId,
        collectionId,
        isActive: true,
        gatewayStatus: { $in: ["paid", "cash"] },
      });
      if (paidCount >= totalUnits) {
        const col = await Collection.findOne({ _id: collectionId, societyId, isActive: true });
        if (col && col.status !== "closed") {
          col.status = "closed";
          await col.save();
          try {
            const s = require("../../socket");
            s.emitToSociety(String(societyId), "collection:change", { id: collectionId, action: "auto_close" });
          } catch (_) {}
        }
      }
    } catch (_) {}
  }

  async createRazorpayOrder(societyId, collection, unitId, userId) {
    const unit = await Unit.findOne({ _id: unitId, societyId, isActive: true });
    if (!unit) throw new AppError("House not found", 404);
    const existing = await CollectionPayment.findOne({
      societyId,
      collectionId: collection._id,
      unitId,
      isActive: true,
      gatewayStatus: "paid",
    }).lean();
    if (existing) throw new AppError("Payment already recorded for this house", 409);

    const cashfreeService = require("../../shared/services/cashfree.service");
    const { createOrder: createRazorpayOrder } = require("../../shared/services/razorpay.service");
    const receipt = `cc_${String(collection._id).slice(-6)}_${String(unitId).slice(-6)}`;

    let order = null;
    let paymentGateway = "cashfree";

    if (cashfreeService.isCashfreeConfigured()) {
      const { Society } = require("../society/society.model");
      const { User } = require("../user/user.model");
      const society = await Society.findById(societyId).select("name contactEmail contactPhone bankDetails cashfreeVendorId").lean();
      let vendorId = society?.cashfreeVendorId;
      if (!vendorId && society?.bankDetails?.accountNumber && society?.bankDetails?.ifsc) {
        vendorId = await cashfreeService.createOrUpdateVendor(society);
        if (vendorId) {
          await Society.findByIdAndUpdate(societyId, { cashfreeVendorId: vendorId });
        }
      }

      const user = await User.findById(userId).select("name email phone").lean();

      order = await cashfreeService.createOrder({
        amount: collection.amount,
        receipt,
        customer: {
          id: userId,
          name: user?.name,
          email: user?.email,
          phone: user?.phone,
        },
        splitVendorId: vendorId || null,
        splitAmount: collection.amount,
        orderNote: `Collection: ${collection.title || "Society Fund"}`,
      });
      order.gateway = "cashfree";
      paymentGateway = "cashfree";
    } else {
      order = await createRazorpayOrder({ amount: collection.amount, receipt });
      order.gateway = "razorpay";
      paymentGateway = "razorpay";
    }

    const residentSnap = await resolveUnitResidentSnapshot(societyId, unit, userId);
    await CollectionPayment.findOneAndUpdate(
      { societyId, collectionId: collection._id, unitId },
      {
        societyId,
        collectionId: collection._id,
        unitId,
        ...residentSnap,
        paidOn: new Date(),
        method: paymentGateway === "cashfree" ? "Cashfree" : "Razorpay",
        paymentGateway,
        amount: order.baseAmount,
        fee: order.fee,
        totalAmount: order.total,
        razorpayOrderId: order.id,
        cfOrderId: order.cfOrderId || null,
        paymentSessionId: order.paymentSessionId || null,
        gatewayStatus: "created",
        recordedBy: userId,
        isActive: false,
      },
      { upsert: true, new: true, setDefaultsOnInsert: true }
    );
    return order;
  }

  async verifyRazorpayPayment(societyId, collection, unitId, userId, data) {
    const orderId = data.razorpayOrderId || data.orderId || data.cfOrderId;
    let paymentId = data.razorpayPaymentId || data.paymentId || data.cfPaymentId;
    const signature = data.razorpaySignature || data.signature;

    if (!orderId) {
      throw new AppError("Missing payment order ID", 400);
    }

    const isCashfree = String(orderId).startsWith("cc_") || String(orderId).startsWith("cf_") || String(orderId).startsWith("split_");
    let isMock = String(orderId).includes("mock") || String(paymentId).includes("mock");

    if (isCashfree && !isMock) {
      const cashfreeService = require("../../shared/services/cashfree.service");
      const verification = await cashfreeService.verifyOrderPaid(orderId);
      if (!verification.paid) {
        throw new AppError("Payment not confirmed by Cashfree yet", 400);
      }
      if (!paymentId && verification.paymentId) {
        paymentId = verification.paymentId;
      }
    } else if (!isCashfree && !isMock) {
      if (!signature) throw new AppError("Missing payment signature", 400);
      const { verifySignature } = require("../../shared/services/razorpay.service");
      const isValid = verifySignature({ orderId, paymentId, signature });
      if (!isValid) throw new AppError("Invalid payment signature", 400);
    }

    const pending = await CollectionPayment.findOne({
      societyId,
      collectionId: collection._id,
      unitId,
      $or: [{ razorpayOrderId: orderId }, { cfOrderId: orderId }, { gatewayStatus: "created" }, { gatewayStatus: "pending" }],
    });
    if (!pending) throw new AppError("Order not found. Create order first.", 404);

    const receiptNo = `CC-${String(collection._id).slice(-4).toUpperCase()}-${String(unitId).slice(-4).toUpperCase()}-${Date.now().toString().slice(-6)}`;

    const [collector, residentSnap] = await Promise.all([
      resolveCollectorSnapshot(societyId, userId),
      resolveUnitResidentSnapshot(societyId, unitId, userId),
    ]);

    const updated = await CollectionPayment.findOneAndUpdate(
      { societyId, collectionId: collection._id, unitId },
      {
        societyId,
        collectionId: collection._id,
        unitId,
        ...residentSnap,
        paidOn: new Date(),
        method: isCashfree ? "Cashfree" : "Razorpay",
        paymentGateway: isCashfree ? "cashfree" : "razorpay",
        razorpayOrderId: orderId,
        razorpayPaymentId: paymentId || null,
        razorpaySignature: signature || null,
        cfOrderId: isCashfree ? orderId : null,
        cashfreePaymentId: isCashfree ? paymentId : null,
        gatewayStatus: "paid",
        receiptNo,
        recordedBy: userId,
        recordedByName: collector.name,
        recordedByPhone: collector.phone,
        recordedByRole: collector.role,
        recordedByHouse: collector.house,
        isActive: true,
        isReversed: false,
        reversedAt: null,
        reversedBy: null,
        reversedByName: null,
        reversedByPhone: null,
        reversedByRole: null,
        reversalReason: null,
      },
      { new: true }
    ).lean();
    if (!updated) throw new AppError("Failed to record payment", 500);
    await this.checkAndAutoCloseCollection(societyId, collection._id);

    try {
      const { notificationService } = require("../notification/notification.service");
      notificationService.createNotification({
        societyId,
        userId,
        title: "Collection Contribution Received",
        body: `Payment of ₹${updated.totalAmount || updated.amount} for "${collection.title}" confirmed. Receipt: ${receiptNo}.`,
        type: "collection",
        link: `/collections/${collection._id}`,
        metadata: { collectionId: String(collection._id), receiptNo },
      }).catch(() => {});
    } catch (_) {}

    return updated;
  }

  async removePayment(societyId, collection, unitId, userId, reason = "Payment cancelled or reversed by admin") {
    const reverser = await resolveCollectorSnapshot(societyId, userId);

    const result = await CollectionPayment.findOneAndUpdate(
      { societyId, collectionId: collection._id, unitId, isActive: true },
      {
        isActive: false,
        isReversed: true,
        reversedAt: new Date(),
        reversedBy: userId,
        reversedByName: reverser.name,
        reversedByPhone: reverser.phone,
        reversedByRole: reverser.role,
        reversalReason: reason || "Payment cancelled or reversed by admin",
      },
      { new: true }
    ).lean();
    if (!result) throw new AppError("No recorded payment found", 404);
    return result;
  }

  async getReceipt(societyId, collection, unitId, membership) {
    const isAdmin = await hasCollectionPermission(societyId, membership.role);
    const myUnitIds = (membership.units || []).map((id) => String(id));

    const [unit, payment, historyIndex] = await Promise.all([
      Unit.findOne({ _id: unitId, societyId })
        .populate("ownerId", "name phone email")
        .populate("tenantId", "name phone email")
        .lean(),
      CollectionPayment.findOne({
        societyId,
        collectionId: collection._id,
        unitId,
        isActive: true,
      }).lean(),
      buildUnitHistoryIndex(societyId, [unitId]),
    ]);
    if (!unit) throw new AppError("House not found", 404);
    if (!payment) throw new AppError("No payment found for this house", 404);

    if (!canAccessUnitPayment(payment, unit, membership.userId, myUnitIds, isAdmin)) {
      throw new AppError("You do not have access to this receipt", 403);
    }

    const status = this.statusFor(payment, collection);
    if (!["paid", "late_paid"].includes(status)) {
      throw new AppError("Payment not completed yet", 400);
    }

    const { Society } = require("../society/society.model");
    const society = await Society.findById(societyId).lean();

    let acceptedByInfo = null;
    if (payment.recordedBy) {
      const { Membership } = require("../membership/membership.model");
      const { User } = require("../user/user.model");
      const [recUser, recMembership] = await Promise.all([
        User.findById(payment.recordedBy).select("name phone").lean(),
        Membership.findOne({ societyId, userId: payment.recordedBy, isActive: true })
          .populate("units", "label block doorNo")
          .lean(),
      ]);

      const adminUnits = (recMembership?.units || []).filter(Boolean);
      const firstUnit = adminUnits[0];
      const houseLabel = firstUnit?.label
        ? (/^(house|flat)\b/i.test(firstUnit.label) ? firstUnit.label : `House ${firstUnit.label}`)
        : firstUnit?.doorNo
        ? `House ${firstUnit.doorNo}`
        : "Society Office";

      acceptedByInfo = {
        houseNumber: houseLabel,
      };
    }

    // Generate signed verification token for QR
    let verificationToken = null;
    let verificationUrl = null;
    try {
      const jwt = require("jsonwebtoken");
      const { config } = require("../../config");
      const secret = config.jwt.receiptSecret || config.jwt.accessSecret;
      const payload = {
        rid: payment.receiptNo,
        sid: String(societyId),
        a: payment.amount || collection.amount,
        t: payment.totalAmount || payment.amount || collection.amount,
        ts: Math.floor(new Date(payment.paidOn).getTime() / 1000),
        pid: String(payment._id),
        type: "collection",
      };
      verificationToken = jwt.sign(payload, secret, { expiresIn: "10y" });
      verificationUrl = `residentone://verify?t=${verificationToken}`;
    } catch (e) {
      console.warn("Failed to generate collection verificationToken", e?.message);
    }

    const display = resolveRecordDisplayResident(
      payment,
      unit,
      historyIndex.get(String(unit._id)),
      payment.paidOn || collection.dueDate || collection.createdAt
    );

    return {
      receiptNo: payment.receiptNo,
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
      unit: {
        id: unit._id,
        label: unit.label,
        block: unit.block,
        floor: unit.floor,
        doorNo: unit.doorNo,
        ownerName: display.ownerName || display.residentName || "Owner",
        ownerPhone: display.ownerPhone || display.residentPhone || "",
        renterName: display.tenantName || (display.isRenterOccupied ? display.residentName : null),
        renterPhone: display.tenantPhone || (display.isRenterOccupied ? display.residentPhone : ""),
        tenantName: display.tenantName || (display.isRenterOccupied ? display.residentName : null),
        tenantPhone: display.tenantPhone || (display.isRenterOccupied ? display.residentPhone : ""),
        isRented: Boolean(display.isRenterOccupied || display.tenantName),
      },
      collection: this.mapCollection(collection),
      payment: {
        amount: payment.amount || collection.amount,
        fee: payment.fee || 0,
        totalAmount: payment.totalAmount || payment.amount || collection.amount,
        method: payment.method,
        paidOn: payment.paidOn,
        receiptNo: payment.receiptNo,
        razorpayPaymentId: payment.razorpayPaymentId || null,
        razorpayOrderId: payment.razorpayOrderId || null,
        acceptedBy: acceptedByInfo,
        receivedBy: acceptedByInfo,
        recordedByName: payment.recordedByName || null,
        recordedByPhone: payment.recordedByPhone || null,
        recordedByRole: payment.recordedByRole || null,
        recordedByHouse: payment.recordedByHouse || null,
        isReversed: Boolean(payment.isReversed),
        reversedAt: payment.reversedAt || null,
        reversedByName: payment.reversedByName || null,
        reversalReason: payment.reversalReason || null,
      },
      status,
    };
  }

  async closeCollection(societyId, collectionId) {
    const col = await Collection.findOne({ _id: collectionId, societyId, isActive: true });
    if (!col) throw new AppError("Collection not found", 404);
    if (col.status === "closed") throw new AppError("Already closed", 400);
    col.status = "closed";
    await col.save();
    try { const s = require("../../socket"); s.emitToSociety(String(societyId), "collection:change", { id: collectionId, action: "close" }); } catch (_) {}
    return col;
  }

  async update(societyId, collectionId, data) {
    const col = await Collection.findOne({ _id: collectionId, societyId, isActive: true });
    if (!col) throw new AppError("Collection not found", 404);

    const paymentsCount = await CollectionPayment.countDocuments({ collectionId, societyId, isActive: true });

    if (data.amount !== undefined) {
      if (paymentsCount > 0) {
        throw new AppError(
          "Cannot modify amount because payments have already been collected for this fund. You can still update title, category, description, and due date.",
          400
        );
      }
      col.amount = Number(data.amount);
    }

    if (data.title !== undefined) col.title = data.title.trim();
    if (data.description !== undefined) col.description = data.description ? data.description.trim() : "";
    if (data.category !== undefined) col.category = data.category;
    if (data.dueDate !== undefined) col.dueDate = new Date(data.dueDate);
    if (data.targetAmount !== undefined && data.targetAmount !== null && Number(data.targetAmount) > 0) {
      col.targetAmount = Number(data.targetAmount);
    }

    await col.save();
    try {
      const s = require("../../socket");
      s.emitToSociety(String(societyId), "collection:change", { id: collectionId, action: "update" });
    } catch (_) {}
    return this.mapCollection({ ...col.toObject(), createdBy: col.createdBy });
  }

  async deleteCollection(societyId, collectionId) {
    const col = await Collection.findOne({ _id: collectionId, societyId, isActive: true });
    if (!col) throw new AppError("Collection not found", 404);

    const paymentsCount = await CollectionPayment.countDocuments({ collectionId, societyId, isActive: true });
    if (paymentsCount > 0) {
      throw new AppError("Cannot delete collection fund because payments have already been recorded.", 400);
    }

    col.isActive = false;
    await col.save();
    try {
      const s = require("../../socket");
      s.emitToSociety(String(societyId), "collection:change", { id: collectionId, action: "delete" });
    } catch (_) {}
    return { id: col._id, deleted: true };
  }

  async generateExcelBuffer(societyId, collection, options = {}) {
    const { from, to } = options || {};
    const unitsResult = await this.getCollectionUnits(societyId, collection, { all: true });
    const units = Array.isArray(unitsResult) ? unitsResult : (unitsResult?.items || []);

    let exportUnits = units;
    let filterPeriodLabel = "";
    if (from || to) {
      const fromTime = from ? new Date(`${from}T00:00:00.000Z`).getTime() : 0;
      const toTime = to ? new Date(`${to}T23:59:59.999Z`).getTime() : Infinity;
      exportUnits = units.filter((u) => {
        if (!u.paidOn) return false;
        const pTime = new Date(u.paidOn).getTime();
        return pTime >= fromTime && pTime <= toTime;
      });
      const fromStr = from ? new Date(from).toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric" }) : "Start";
      const toStr = to ? new Date(to).toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric" }) : "Present";
      filterPeriodLabel = `  •  Period: ${fromStr} to ${toStr}`;
    }

    const workbook = new ExcelJS.Workbook();
    workbook.creator = "ResidentOne";
    workbook.created = new Date();
    workbook.properties.date1904 = false;

    const sheet = workbook.addWorksheet("Collection", {
      properties: { tabColor: { argb: "FF6750A4" } },
      pageSetup: { paperSize: 9, orientation: "landscape", fitToPage: true, fitToWidth: 1, fitToHeight: 0 },
    });

    const totalCols = 9;

    // Column widths
    const widths = [8, 16, 14, 24, 14, 14, 18, 24, 20];
    widths.forEach((w, idx) => {
      sheet.getColumn(idx + 1).width = w;
    });

    // --- Title row (merged) : collection name ---
    sheet.mergeCells(1, 1, 1, totalCols);
    const titleCell = sheet.getCell("A1");
    titleCell.value = collection.title;
    titleCell.font = { size: 16, bold: true, color: { argb: "FF21005D" } };
    titleCell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FFF3F0FF" } };
    titleCell.alignment = { horizontal: "center", vertical: "middle", wrapText: true };
    titleCell.border = {
      top: { style: "thin", color: { argb: "FFEADDFF" } },
      left: { style: "thin", color: { argb: "FFEADDFF" } },
      bottom: { style: "thin", color: { argb: "FFEADDFF" } },
      right: { style: "thin", color: { argb: "FFEADDFF" } },
    };
    sheet.getRow(1).height = 30;

    // --- Subtitle row : category + amount + due date + status (+ filter period) ---
    sheet.mergeCells(2, 1, 2, totalCols);
    const subCell = sheet.getCell("A2");
    const dueStr = collection.dueDate ? new Date(collection.dueDate).toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric" }) : "-";
    const catLabel = collection.category ? collection.category.charAt(0).toUpperCase() + collection.category.slice(1) : "Collection";
    const amountStr = `₹${Number(collection.amount || 0).toLocaleString("en-IN")} per house`;
    const statusLabel = collection.status === "closed" ? "Closed" : collection.status === "active" ? "Active" : collection.status;
    subCell.value = `${catLabel}  •  ${amountStr}  •  Due ${dueStr}  •  ${statusLabel}${filterPeriodLabel}`;
    subCell.font = { size: 10, italic: true, color: { argb: "FF49454F" } };
    subCell.alignment = { horizontal: "center", vertical: "middle" };
    sheet.getRow(2).height = 20;

    // --- Blank spacer row ---
    sheet.mergeCells(3, 1, 3, totalCols);
    sheet.getCell("A3").value = "";
    sheet.getRow(3).height = 8;

    // --- Header row ---
    const headers = ["Sr No", "House Number", "Owner / Renter", "Name", "Amount", "Status", "Paid Date", "Received By", "Receipt No"];
    const headerRow = sheet.getRow(4);
    headerRow.values = headers;
    headerRow.font = { bold: true, color: { argb: "FFFFFFFF" }, size: 11 };
    headerRow.alignment = { horizontal: "center", vertical: "middle", wrapText: true };
    headerRow.height = 22;
    headerRow.eachCell((cell) => {
      cell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FF6750A4" } };
      cell.border = {
        top: { style: "thin", color: { argb: "FFCAC4D0" } },
        left: { style: "thin", color: { argb: "FFCAC4D0" } },
        bottom: { style: "thin", color: { argb: "FFCAC4D0" } },
        right: { style: "thin", color: { argb: "FFCAC4D0" } },
      };
    });
    sheet.views = [{ state: "frozen", ySplit: 4 }];
    sheet.autoFilter = { from: "A4", to: `I4` };

    // --- Data rows ---
    const statusMap = {
      paid: { label: "Paid", color: "FF0B6A2B" },
      pending: { label: "Pending", color: "FF7A4A00" },
      overdue: { label: "Overdue", color: "FFBA1A1A" },
      late_paid: { label: "Late Paid", color: "FF4F378B" },
    };

    exportUnits.forEach((unit, idx) => {
      const residentType = unit.isRenterOccupied || unit.tenantId ? "Renter" : (unit.ownerId || unit.ownerName) ? "Owner" : "Vacant";
      const name = unit.ownerName || "-";
      const paidDate = unit.paidOn ? new Date(unit.paidOn).toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric" }) : "-";
      const receiptNo = unit.receiptNo || "-";
      const amount = `₹${Number(unit.amount || 0).toLocaleString("en-IN")}`;
      const st = statusMap[unit.status] || { label: unit.status || "Pending", color: "FF1D1B20" };
      const receivedBy = unit.receivedBy || "—";

      const row = sheet.addRow([idx + 1, unit.label || "-", residentType, name, amount, st.label, paidDate, receivedBy, receiptNo]);
      row.height = 18;
      row.font = { size: 10, color: { argb: "FF1D1B20" } };
      row.alignment = { vertical: "middle", wrapText: true };
      // Alignments per cell
      row.getCell(1).alignment = { horizontal: "center", vertical: "middle" };
      row.getCell(2).alignment = { horizontal: "center", vertical: "middle" };
      row.getCell(3).alignment = { horizontal: "center", vertical: "middle" };
      row.getCell(4).alignment = { horizontal: "left", vertical: "middle" };
      row.getCell(5).alignment = { horizontal: "right", vertical: "middle" };
      row.getCell(6).alignment = { horizontal: "center", vertical: "middle" };
      row.getCell(6).font = { size: 10, bold: true, color: { argb: st.color } };
      row.getCell(7).alignment = { horizontal: "center", vertical: "middle" };
      row.getCell(8).alignment = { horizontal: "center", vertical: "middle" };
      row.getCell(9).alignment = { horizontal: "center", vertical: "middle" };

      // Borders and zebra striping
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
          cell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FFF3F0FF" } };
        }
      });
    });

    let paidCollectionSum = 0;
    exportUnits.forEach((u) => {
      if (["paid", "late_paid"].includes(u.status)) {
        paidCollectionSum += Number(u.amount || collection.amount || 0);
      }
    });

    // --- Summary footer ---
    if (exportUnits.length > 0) {
      const totalRow = sheet.addRow([
        "TOTAL COLLECTED (PAID ONLY)",
        "",
        "",
        "",
        `₹${paidCollectionSum.toLocaleString("en-IN")}`,
        "",
        "",
        "",
        "",
      ]);
      totalRow.height = 22;
      totalRow.font = { bold: true, size: 10, color: { argb: "FF21005D" } };
      sheet.mergeCells(totalRow.number, 1, totalRow.number, 4);
      totalRow.getCell(1).alignment = { horizontal: "right", vertical: "middle" };
      totalRow.getCell(5).alignment = { horizontal: "right", vertical: "middle" };
      totalRow.eachCell((cell) => {
        cell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FFF3F0FF" } };
        cell.border = {
          top: { style: "double", color: { argb: "FF6750A4" } },
          left: { style: "thin", color: { argb: "FFCAC4D0" } },
          bottom: { style: "double", color: { argb: "FF6750A4" } },
          right: { style: "thin", color: { argb: "FFCAC4D0" } },
        };
      });

      sheet.addRow([]);
      const paidCount = exportUnits.filter((u) => ["paid", "late_paid"].includes(u.status)).length;
      const pendingCount = exportUnits.length - paidCount;
      const lastRowNum = sheet.lastRow ? sheet.lastRow.number + 1 : 6;
      sheet.mergeCells(lastRowNum, 1, lastRowNum, totalCols);
      const summaryCell = sheet.getCell(`A${lastRowNum}`);
      const periodLabel = filterPeriodLabel ? `   •  ${filterPeriodLabel.replace(/^  •  /, "")}` : "";
      summaryCell.value = `Total Records: ${exportUnits.length}   •   Paid: ${paidCount}   •   Pending/Overdue: ${pendingCount}   •   Total Collected (Paid): ₹${paidCollectionSum.toLocaleString("en-IN")}${periodLabel}   •   Generated on ${new Date().toLocaleString("en-IN", { day: "2-digit", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" })}`;
      summaryCell.font = { size: 9, italic: true, color: { argb: "FF49454F" } };
      summaryCell.alignment = { horizontal: "center", vertical: "middle" };
      summaryCell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FFFFFBFE" } };
      summaryCell.border = {
        top: { style: "thin", color: { argb: "FFE7E0EC" } },
        left: { style: "thin", color: { argb: "FFE7E0EC" } },
        bottom: { style: "thin", color: { argb: "FFE7E0EC" } },
        right: { style: "thin", color: { argb: "FFE7E0EC" } },
      };
      sheet.getRow(lastRowNum).height = 18;
    } else {
      const row = sheet.addRow(["-", "-", "-", "No records found for selected period", "-", "-", "-", "-", "-"]);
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

    // Print settings
    sheet.pageSetup.printArea = `A1:I${sheet.rowCount}`;
    sheet.pageSetup.margins = { left: 0.3, right: 0.3, top: 0.4, bottom: 0.4, header: 0.2, footer: 0.2 };
    sheet.headerFooter.oddHeader = `&C&10${collection.title.replace(/&/g, "&&")}`;
    sheet.headerFooter.oddFooter = "&CPage &P of &N";

    const buffer = await workbook.xlsx.writeBuffer();
    return Buffer.from(buffer);
  }

  async update(societyId, collectionId, data) {
    const col = await Collection.findOne({ _id: collectionId, societyId, isActive: true });
    if (!col) throw new AppError("Collection fund not found", 404);

    const paymentsCount = await CollectionPayment.countDocuments({ collectionId, societyId, isActive: true, gatewayStatus: { $ne: "created" } });

    if (data.amount !== undefined && Number(data.amount) !== Number(col.amount)) {
      if (paymentsCount > 0) {
        throw new AppError(
          "Cannot modify collection target amount because payments have already been collected. You can still update the due date, title, and description.",
          400
        );
      }
      col.amount = Number(data.amount);
    }

    if (data.title !== undefined) col.title = data.title.trim();
    if (data.description !== undefined) col.description = (data.description || "").trim();
    if (data.category !== undefined) col.category = data.category;
    if (data.dueDate !== undefined) col.dueDate = new Date(data.dueDate);
    if (data.status !== undefined) col.status = data.status;

    await col.save();
    try {
      const socketHelper = require("../../socket");
      socketHelper.emitToSociety(String(societyId), "collection:change", { id: col._id, action: "update" });
    } catch (_) {}
    return this.mapCollection(col);
  }
}

module.exports = new CollectionService();
