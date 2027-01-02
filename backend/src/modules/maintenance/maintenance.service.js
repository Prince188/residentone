const { MaintenanceCycle, MaintenancePayment } = require("./maintenance.model");
const { Unit } = require("../unit/unit.model");
const { AppError } = require("../../shared/utils/errors");
const { Society } = require("../society/society.model");
const { Membership } = require("../membership/membership.model");
const { resolveCollectorSnapshot } = require("../../shared/utils/collector-snapshot");
const {
  resolveUnitResidentSnapshot,
  buildUnitHistoryIndex,
  resolveRecordDisplayResident,
  canAccessUnitPayment,
} = require("../../shared/utils/resident-snapshot");
const { hasPermission, hasPermissionForMembership, getMembershipRoles } = require("../../shared/permissions");
const { parsePagination, buildPaginationMeta } = require("../../shared/utils/pagination");
const ExcelJS = require("exceljs");
const {
  UNASSIGNED_LABEL,
  UNASSIGNED_MASK,
  isUnitUnassigned,
  applyUnassignedRowStyle,
  sanitizeRowValues,
} = require("../../shared/utils/excel-unassigned");

async function hasMaintenancePermission(societyId, membershipOrRole) {
  if (!membershipOrRole) return false;
  if (typeof membershipOrRole === "string") {
    if (["super_admin", "society_admin"].includes(membershipOrRole)) return true;
    try {
      const society = await Society.findById(societyId).select("rolePermissions").lean();
      return hasPermission(membershipOrRole, "manage_maintenance", society?.rolePermissions);
    } catch {
      return false;
    }
  }
  const roles = getMembershipRoles(membershipOrRole);
  if (roles.includes("super_admin") || roles.includes("society_admin")) return true;
  try {
    const society = await Society.findById(societyId).select("rolePermissions").lean();
    return hasPermissionForMembership(membershipOrRole, "manage_maintenance", society?.rolePermissions);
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

class MaintenanceService {
  // helper: get amount for a specific unit - renter priority if renter lives there
  getAmountForUnit(cycle, unit) {
    const hasTenant = unit && (unit.tenantId || unit.tenant);
    const hasOwner = unit && (unit.ownerId || unit.owner);

    // 1. If cycle has bhkRates, match with unit's unitType (e.g., '1bhk', '2bhk', '3bhk', '4bhk', 'penthouse')
    if (cycle && Array.isArray(cycle.bhkRates) && cycle.bhkRates.length > 0 && unit) {
      const uType = (unit.unitType || "2bhk").trim().toLowerCase();
      const matched = cycle.bhkRates.find(
        (r) => (r.bhkType || "").trim().toLowerCase() === uType
      );
      if (matched) {
        if (hasTenant && matched.renterAmount != null) return matched.renterAmount;
        if (hasOwner && matched.ownerAmount != null) return matched.ownerAmount;
        return hasTenant ? matched.renterAmount : matched.ownerAmount;
      }
    }

    // 2. Fallback to owner/renter split or flat amount
    if (hasTenant) {
      return cycle.renterAmount != null ? cycle.renterAmount : cycle.amount;
    }
    if (hasOwner) {
      return cycle.ownerAmount != null ? cycle.ownerAmount : cycle.amount;
    }
    return cycle.amount;
  }

  async createCycle(societyId, userId, data) {
    const society = await Society.findById(societyId).select("societyType").lean();
    const isRowHouse = society?.societyType === "row_house";

    let wing = null;
    let bhkRates = [];

    if (isRowHouse) {
      // Row house: strictly society-wide, no wings, no BHK configuration
      wing = null;
      bhkRates = [];
    } else {
      // Apartment: allow wing-specific and bhkRates
      if (data.wing && String(data.wing).trim()) {
        wing = String(data.wing).trim().toUpperCase();
      }

      // Check if user is a pure wing_admin restricted to assigned wings
      const membership = await Membership.findOne({ societyId, userId, isActive: true }).lean();
      if (membership) {
        const roles = [membership.role, ...(membership.additionalRoles || [])];
        const isSocietyAdmin = roles.includes("society_admin") || roles.includes("super_admin");
        const isWingAdmin = roles.includes("wing_admin");
        if (isWingAdmin && !isSocietyAdmin) {
          const assigned = (membership.assignedWings || []).map((w) => String(w).trim().toUpperCase());
          if (!wing || !assigned.includes(wing)) {
            throw new AppError(
              `As a Wing Admin, you can only create maintenance for your assigned wing (${assigned.join(", ") || "none"}).`,
              403
            );
          }
        }
      }

      if (Array.isArray(data.bhkRates) && data.bhkRates.length > 0) {
        bhkRates = data.bhkRates.map((r) => ({
          bhkType: String(r.bhkType).trim().toLowerCase(),
          ownerAmount: Number(r.ownerAmount) || 0,
          renterAmount: Number(r.renterAmount) || 0,
        }));
      }
    }

    const existing = await MaintenanceCycle.findOne({
      societyId,
      wing: wing || null,
      month: data.month,
      year: data.year,
      isActive: true,
    });
    if (existing) {
      const scopeLabel = wing ? `Wing ${wing}` : "Society-wide";
      throw new AppError(
        `Maintenance for ${scopeLabel} for this period already exists. Use a different month/year or wing.`,
        409
      );
    }

    // Clean up any previously soft-deleted inactive cycle for this scope before creating new one
    await MaintenanceCycle.deleteMany({
      societyId,
      wing: wing || null,
      month: data.month,
      year: data.year,
      isActive: false,
    });

    // Support both old single amount and new split: if owner/renter provided use them, else fallback to amount
    const amount = data.amount;
    let ownerAmount = data.ownerAmount;
    let renterAmount = data.renterAmount;

    // If bhkRates provided and no owner/renter amount, take first or average bhk rate as reference amount
    if (bhkRates.length > 0 && ownerAmount == null && renterAmount == null && amount == null) {
      ownerAmount = bhkRates[0].ownerAmount;
      renterAmount = bhkRates[0].renterAmount;
    }

    if (ownerAmount == null && renterAmount == null && amount != null) {
      ownerAmount = amount;
      renterAmount = amount;
    }
    // Ensure at least one is set
    const finalAmount = amount != null ? amount : (ownerAmount != null ? ownerAmount : 0);
    const finalOwner = ownerAmount != null ? ownerAmount : finalAmount;
    const finalRenter = renterAmount != null ? renterAmount : finalAmount;

    const created = await MaintenanceCycle.create({
      societyId,
      createdBy: userId,
      month: data.month,
      year: data.year,
      amount: finalAmount,
      ownerAmount: finalOwner,
      renterAmount: finalRenter,
      dueDate: data.dueDate,
      durationMonths: data.durationMonths || 1,
      lateCharge: data.lateCharge || 0,
      wing: wing || null,
      bhkRates,
    });

    // Auto-apply existing advances to this new cycle (for future cycles not yet existed at payment time)
    try {
      const advances = await MaintenancePayment.find({
        societyId,
        isActive: true,
        isAdvance: true,
        advanceMonths: { $gt: 1 },
        gatewayStatus: "paid",
      }).lean();
      for (const adv of advances) {
        // Find the cycle that this advance was originally for
        const advCycle = await MaintenanceCycle.findById(adv.cycleId).lean();
        if (!advCycle) continue;
        // Calculate month distance between advCycle and newly created cycle
        const advIndex = advCycle.year * 12 + advCycle.month;
        const newIndex = created.year * 12 + created.month;
        const diff = newIndex - advIndex;
        if (diff > 0 && diff < adv.advanceMonths) {
          // Within advance window: auto-create payment for new cycle for same unit
          const exists = await MaintenancePayment.findOne({
            societyId,
            cycleId: created._id,
            unitId: adv.unitId,
            isActive: true,
          }).lean();
          if (exists) continue;
          const unit = await Unit.findById(adv.unitId)
            .populate("ownerId", "name phone")
            .populate("tenantId", "name phone")
            .lean();
          const amt = unit ? this.getAmountForUnit(created, unit) : created.amount;
          const advResidentSnap = adv.residentName
            ? {
                residentId: adv.residentId || null,
                residentName: adv.residentName || null,
                residentPhone: adv.residentPhone || "",
                residentRole: adv.residentRole || null,
                ownerId: adv.ownerId || null,
                ownerName: adv.ownerName || null,
                ownerPhone: adv.ownerPhone || "",
                tenantId: adv.tenantId || null,
                tenantName: adv.tenantName || null,
                tenantPhone: adv.tenantPhone || "",
              }
            : await resolveUnitResidentSnapshot(societyId, unit, adv.recordedBy);
          await MaintenancePayment.create({
            societyId,
            cycleId: created._id,
            unitId: adv.unitId,
            ...advResidentSnap,
            paidOn: new Date(),
            method: adv.method || "Razorpay",
            amount: amt,
            fee: 0,
            totalAmount: amt,
            razorpayOrderId: adv.razorpayOrderId,
            razorpayPaymentId: adv.razorpayPaymentId ? `${adv.razorpayPaymentId}-auto${diff}` : null,
            gatewayStatus: "paid",
            receiptNo: `RCPT-${created.year}${String(created.month).padStart(2, "0")}-${String(adv.unitId).slice(-4).toUpperCase()}-ADV`,
            recordedBy: adv.recordedBy,
            recordedByName: adv.recordedByName || null,
            recordedByPhone: adv.recordedByPhone || null,
            recordedByRole: adv.recordedByRole || null,
            recordedByHouse: adv.recordedByHouse || null,
            isActive: true,
            advanceMonths: 1,
            isAdvance: true,
          });
        }
      }
    } catch (e) {
      console.error("Auto-apply advance on createCycle failed", e?.message);
    }

    try {
      const socketHelper = require("../../socket");
      if (socketHelper.emitToSociety) {
        socketHelper.emitToSociety(String(societyId), "maintenancecycle:change", { id: created._id, action: "create" });
      }
      const { notificationService } = require("../notification/notification.service");
      const monthNames = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
      const mName = monthNames[(created.month - 1) % 12] || `Month ${created.month}`;
      notificationService.broadcastNotification({
        societyId,
        title: `Maintenance Dues: ${mName} ${created.year}`,
        body: `New maintenance bill generated. Due date: ${new Date(created.dueDate).toLocaleDateString()}.`,
        type: "maintenance",
        link: "/maintenance",
        metadata: { cycleId: String(created._id), month: created.month, year: created.year },
      }).catch(() => {});
    } catch (_) {}

    return created;
  }

  async listCycles(societyId, wing = undefined, options = {}) {
    const query = { societyId, isActive: true };
    if (wing !== undefined) {
      query.wing = wing || null;
    }
    const q = MaintenanceCycle.find(query).sort({ year: -1, month: -1 });
    if (!options?.all) {
      q.limit(36);
    }
    return q.lean();
  }

  async getLatestCycle(societyId, wing = undefined) {
    const query = { societyId, isActive: true };
    if (wing !== undefined) {
      query.wing = wing || null;
    }
    return MaintenanceCycle.findOne(query)
      .sort({ year: -1, month: -1 })
      .lean();
  }

  async getUserUnitsForCycles(societyId, cycles, userId, membership) {
    const myUnitIds = (membership?.units || []).map((id) => String(id));
    if (!myUnitIds.length || !cycles || !cycles.length) return new Map();

    const userIdStr = String(userId);
    const units = await Unit.find({ _id: { $in: myUnitIds }, societyId, isActive: true })
      .populate("ownerId", "name phone")
      .populate("tenantId", "name phone")
      .sort({ block: 1, unitNumber: 1, label: 1 })
      .lean();

    if (!units.length) return new Map();

    const cycleIds = cycles.map((c) => c._id);
    const [payments, historyIndex] = await Promise.all([
      MaintenancePayment.find({
        societyId,
        cycleId: { $in: cycleIds },
        unitId: { $in: myUnitIds },
        isActive: true,
        gatewayStatus: { $in: ["paid", "cash"] },
      }).lean(),
      buildUnitHistoryIndex(societyId, myUnitIds),
    ]);

    const paymentMap = new Map();
    payments.forEach((p) => {
      paymentMap.set(`${String(p.cycleId)}_${String(p.unitId)}`, p);
    });

    const result = new Map();

    cycles.forEach((cycle) => {
      const cycleMyUnits = units.map((unit) => {
        const paymentKey = `${String(cycle._id)}_${String(unit._id)}`;
        const payment = paymentMap.get(paymentKey);

        const ownerIdStr = unit.ownerId ? String(unit.ownerId._id || unit.ownerId) : null;
        const tenantIdStr = unit.tenantId ? String(unit.tenantId._id || unit.tenantId) : null;
        const isOwner = ownerIdStr ? ownerIdStr === userIdStr : false;
        const isTenant = tenantIdStr ? tenantIdStr === userIdStr : false;

        const unitAmount = this.getAmountForUnit(cycle, unit);
        const status = this.statusFor(payment, cycle);
        const isLate = ["overdue", "late_paid"].includes(status);
        const appliedLateCharge = isLate ? (cycle.lateCharge || 0) : 0;

        const baseMaintAmount = payment && payment.amount != null ? Number(payment.amount) : Number(unitAmount || 0);
        let penaltyAmount = 0;
        let totalAmt = baseMaintAmount;

        if (payment) {
          if (payment.penalty !== undefined && payment.penalty !== null) {
            penaltyAmount = Number(payment.penalty || 0);
          } else if (payment.totalAmount && payment.amount && payment.totalAmount > payment.amount) {
            penaltyAmount = Number(payment.totalAmount - payment.amount);
          } else if (status === "late_paid") {
            penaltyAmount = Number(appliedLateCharge || 0);
          }
          totalAmt = Number(payment.totalAmount || (payment.amount ? payment.amount + penaltyAmount : baseMaintAmount + penaltyAmount));
        } else {
          penaltyAmount = isLate ? appliedLateCharge : 0;
          totalAmt = baseMaintAmount + penaltyAmount;
        }

        const refDate = payment?.paidOn || cycle.dueDate || cycle.createdAt;
        const display = resolveRecordDisplayResident(
          payment,
          unit,
          historyIndex.get(String(unit._id)),
          refDate
        );

        return {
          unitId: unit._id,
          label: unit.label,
          block: unit.block || null,
          floor: unit.floor || null,
          unitNumber: unit.unitNumber || null,
          ownerName: display.residentName,
          ownerPhone: display.residentPhone || null,
          ownerId: display.ownerId,
          tenantId: display.tenantId,
          isOwner,
          isTenant,
          houseRole: isOwner ? "owner" : isTenant ? "tenant" : membership.role,
          isOccupied: display.isOccupied,
          isRenterOccupied: display.isRenterOccupied,
          amount: baseMaintAmount,
          baseAmount: baseMaintAmount,
          penaltyAmount,
          totalAmount: totalAmt,
          status: status,
          paidOn: payment?.paidOn || null,
          method: payment?.method || null,
          receiptNo: payment?.receiptNo || null,
          cycleId: cycle._id,
        };
      });

      result.set(String(cycle._id), cycleMyUnits);
    });

    return result;
  }

  async getCycle(societyId, cycleId) {
    const cycle = await MaintenanceCycle.findOne({
      _id: cycleId,
      societyId,
      isActive: true,
    }).lean();
    if (!cycle) throw new AppError("Maintenance cycle not found", 404);
    return cycle;
  }

  mapCycle(cycle) {
    return {
      id: cycle._id,
      month: cycle.month,
      year: cycle.year,
      amount: cycle.amount,
      ownerAmount: cycle.ownerAmount != null ? cycle.ownerAmount : cycle.amount,
      renterAmount: cycle.renterAmount != null ? cycle.renterAmount : cycle.amount,
      dueDate: cycle.dueDate,
      durationMonths: cycle.durationMonths || 1,
      lateCharge: cycle.lateCharge || 0,
      wing: cycle.wing || null,
      bhkRates: cycle.bhkRates || [],
      createdAt: cycle.createdAt,
    };
  }

  statusFor(payment, cycle) {
    if (!payment || !["paid", "cash"].includes(payment.gatewayStatus) || payment.isActive === false) {
      return isAfterDueDay(new Date(), cycle.dueDate) ? "overdue" : "pending";
    }
    return !isAfterDueDay(payment.paidOn, cycle.dueDate)
      ? "paid"
      : "late_paid";
  }

  // All units of the society (or wing-specific if cycle is tied to a wing) with their payment state
  // FIX: populate both owner/tenant, expose block/floor/unitNumber and cycleId, support allWings
  async getCycleUnits(societyId, cycle, options = {}) {
    const allWings = options.allWings === true;
    let periodCycles = [cycle];

    const unitQuery = { societyId, isActive: true };
    if (!allWings && cycle && cycle.wing) {
      unitQuery.block = new RegExp(`^${cycle.wing}$`, "i");
    } else if (allWings && cycle) {
      // Find all cycles in the society for the same month and year
      periodCycles = await MaintenanceCycle.find({
        societyId,
        month: cycle.month,
        year: cycle.year,
        isActive: true,
      }).lean();
    }

    const units = await Unit.find(unitQuery)
      .populate("ownerId", "name phone")
      .populate("tenantId", "name phone")
      .sort({ block: 1, unitNumber: 1, label: 1 })
      .lean();

    const cycleIds = periodCycles.map((c) => c._id);
    const unitIds = units.map((u) => u._id);
    const [payments, historyIndex] = await Promise.all([
      MaintenancePayment.find({
        societyId,
        cycleId: { $in: cycleIds },
        isActive: true,
        gatewayStatus: { $in: ["paid", "cash"] },
      })
        .populate("recordedBy", "name phone")
        .lean(),
      buildUnitHistoryIndex(societyId, unitIds),
    ]);

    // Look up society memberships and owned/rented units of users who recorded payments
    const collectorIds = [...new Set(payments.map((p) => p.recordedBy?._id || p.recordedBy).filter(Boolean))];
    const { Membership } = require("../membership/membership.model");
    const [memberships, ownedUnits] = await Promise.all([
      collectorIds.length
        ? Membership.find({ societyId, userId: { $in: collectorIds }, isActive: true }).populate("units", "label doorNo block").lean()
        : [],
      collectorIds.length
        ? Unit.find({ societyId, $or: [{ ownerId: { $in: collectorIds } }, { tenantId: { $in: collectorIds } }], isActive: true }).sort({ unitNumber: 1, label: 1 }).lean()
        : [],
    ]);
    const membershipMap = new Map(memberships.map((m) => [String(m.userId), m]));
    const collectorUnitMap = new Map();
    ownedUnits.forEach((u) => {
      const ownerKey = u.ownerId ? String(u.ownerId) : null;
      const tenantKey = u.tenantId ? String(u.tenantId) : null;
      if (tenantKey && !collectorUnitMap.has(tenantKey)) collectorUnitMap.set(tenantKey, u);
      if (ownerKey && !collectorUnitMap.has(ownerKey)) collectorUnitMap.set(ownerKey, u);
    });

    // Index payments by `${cycleId}_${unitId}` and fallback by `unitId`
    const paymentMap = new Map();
    payments.forEach((p) => {
      paymentMap.set(`${String(p.cycleId)}_${String(p.unitId)}`, p);
      if (!paymentMap.has(String(p.unitId))) {
        paymentMap.set(String(p.unitId), p);
      }
    });

    // Map cycles by uppercase wing
    const cycleByWing = new Map();
    let societyWideCycle = null;
    periodCycles.forEach((c) => {
      if (c.wing) {
        cycleByWing.set(String(c.wing).toUpperCase().trim(), c);
      } else {
        societyWideCycle = c;
      }
    });

    const allUnits = units.map((unit) => {
      const uBlock = unit.block ? String(unit.block).toUpperCase().trim() : null;
      // Best matching cycle: specific wing cycle > society-wide cycle > base cycle
      const effectiveCycle = (uBlock && cycleByWing.get(uBlock)) || societyWideCycle || cycle;

      const paymentKey = `${String(effectiveCycle._id)}_${String(unit._id)}`;
      const payment = paymentMap.get(paymentKey) || paymentMap.get(String(unit._id));

      const unitAmount = this.getAmountForUnit(effectiveCycle, unit);
      const status = this.statusFor(payment, effectiveCycle);
      const isPaid = ["paid", "late_paid"].includes(status);
      const isLate = ["overdue", "late_paid"].includes(status);
      const appliedLateCharge = isLate ? (effectiveCycle.lateCharge || 0) : 0;

      const baseMaintAmount = payment && payment.amount != null
        ? Number(payment.amount)
        : Number(unitAmount || 0);
      let penaltyAmount = 0;
      let totalAmt = baseMaintAmount;

      if (payment) {
        if (payment.penalty !== undefined && payment.penalty !== null) {
          penaltyAmount = Number(payment.penalty || 0);
        } else if (status === "late_paid") {
          penaltyAmount = Number(appliedLateCharge || 0);
        } else {
          penaltyAmount = 0;
        }
        totalAmt = payment.totalAmount != null
          ? Number(payment.totalAmount)
          : baseMaintAmount + penaltyAmount;
      } else {
        penaltyAmount = isLate ? appliedLateCharge : 0;
        totalAmt = baseMaintAmount + penaltyAmount;
      }

      const refDate = payment?.paidOn || effectiveCycle.dueDate || effectiveCycle.createdAt;
      const display = resolveRecordDisplayResident(
        payment,
        unit,
        historyIndex.get(String(unit._id)),
        refDate
      );
      const displayName = display.residentName;
      const displayPhone = display.residentPhone || null;

      let receivedBy = "—";
      let recordedByHouse = null;
      if (isPaid && payment) {
        if (payment.gatewayStatus === "paid" || (payment.method && payment.method.toLowerCase().includes("razorpay"))) {
          receivedBy = "Online (Cashfree)";
        } else if (payment.recordedByHouse) {
          recordedByHouse = payment.recordedByHouse;
          receivedBy = recordedByHouse;
        } else if (payment.recordedBy) {
          const recUserId = String(payment.recordedBy._id || payment.recordedBy);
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
        block: unit.block || null,
        floor: unit.floor || null,
        unitNumber: unit.unitNumber || null,
        ownerName: displayName,
        ownerPhone: displayPhone,
        ownerId: display.ownerId,
        tenantId: display.tenantId,
        isOccupied: display.isOccupied,
        isRenterOccupied: display.isRenterOccupied,
        amount: baseMaintAmount,
        baseAmount: baseMaintAmount,
        penaltyAmount,
        totalAmount: totalAmt,
        status: status,
        paidOn: payment?.paidOn || null,
        method: payment?.method || null,
        receiptNo: payment?.receiptNo || null,
        receivedBy: receivedBy || "—",
        recordedByHouse: recordedByHouse || null,
        recordedByName: payment?.recordedByName || payment?.recordedBy?.name || null,
        recordedByPhone: payment?.recordedByPhone || payment?.recordedBy?.phone || null,
        recordedByRole: payment?.recordedByRole || null,
        cycleId: effectiveCycle._id,
        cycleWing: effectiveCycle.wing || null,
        cycleOwnerAmount: effectiveCycle.ownerAmount,
        cycleRenterAmount: effectiveCycle.renterAmount,
      };
    });

    const totalUnitsCount = allUnits.length;
    let paidCount = 0;
    let pendingCount = 0;
    let overdueCount = 0;
    let latePaidCount = 0;
    let totalCollected = 0;
    let totalDue = 0;

    allUnits.forEach((u) => {
      if (u.status === "paid") {
        paidCount++;
        totalCollected += Number(u.totalAmount || u.amount || 0);
      } else if (u.status === "late_paid") {
        latePaidCount++;
        totalCollected += Number(u.totalAmount || u.amount || 0);
      } else if (u.status === "overdue") {
        overdueCount++;
        totalDue += Number(u.totalAmount || u.amount || 0);
      } else {
        pendingCount++;
        totalDue += Number(u.totalAmount || u.amount || 0);
      }
    });

    const counts = {
      all: totalUnitsCount,
      paid: paidCount + latePaidCount,
      paidStrict: paidCount,
      pending: pendingCount,
      overdue: overdueCount,
      late_paid: latePaidCount,
    };

    const stats = {
      totalUnits: totalUnitsCount,
      paidUnits: paidCount + latePaidCount,
      pendingUnits: pendingCount + overdueCount,
      totalCollected,
      totalDue,
    };

    let filtered = allUnits;
    if (options.status && options.status !== "all") {
      if (options.status === "paid") {
        filtered = filtered.filter((u) => ["paid", "late_paid"].includes(u.status));
      } else if (options.status === "pending") {
        filtered = filtered.filter((u) => u.status === "pending");
      } else if (options.status === "overdue") {
        filtered = filtered.filter((u) => u.status === "overdue");
      } else if (options.status === "late_paid") {
        filtered = filtered.filter((u) => u.status === "late_paid");
      } else {
        filtered = filtered.filter((u) => u.status === options.status);
      }
    }

    if (options.wing && options.wing !== "all") {
      const targetWing = String(options.wing).trim().toUpperCase();
      filtered = filtered.filter((u) => u.block && String(u.block).trim().toUpperCase() === targetWing);
    }

    const searchTerm = options.search || options.q;
    if (searchTerm && String(searchTerm).trim()) {
      const term = String(searchTerm).trim().toLowerCase();
      filtered = filtered.filter(
        (u) =>
          (u.label && String(u.label).toLowerCase().includes(term)) ||
          (u.block && String(u.block).toLowerCase().includes(term)) ||
          (u.ownerName && String(u.ownerName).toLowerCase().includes(term)) ||
          (u.ownerPhone && String(u.ownerPhone).toLowerCase().includes(term))
      );
    }

    const { page, limit, skip, isAll } = parsePagination(options, 15);
    const filteredTotal = filtered.length;
    const paginated = isAll ? filtered : filtered.slice(skip, skip + limit);

    return {
      items: paginated,
      counts,
      stats,
      pagination: buildPaginationMeta(filteredTotal, page, isAll ? filteredTotal : limit),
    };
  }

  mapUnitRecord(record, cycle, membershipRole) {
    return {
      unitId: record.unitId,
      label: record.label,
      ownerName: record.ownerName,
      ownerPhone: record.ownerPhone,
      isOwner: record.isOwner ?? false,
      isTenant: record.isTenant ?? false,
      houseRole: record.houseRole || membershipRole,
      isRenterOccupied: record.isRenterOccupied ?? false,
      role: membershipRole,
      cycle: this.mapCycle(cycle),
      status: record.status,
      paidOn: record.paidOn,
      method: record.method,
      receiptNo: record.receiptNo,
      amount: record.amount || cycle.amount,
      baseAmount: record.baseAmount || record.amount || cycle.amount,
      penaltyAmount: record.penaltyAmount !== undefined ? record.penaltyAmount : 0,
      fee: record.fee || 0,
      totalAmount: record.totalAmount || record.amount || cycle.amount,
      gatewayStatus: record.gatewayStatus || "cash",
      recordedByName: record.recordedByName || null,
      recordedByRole: record.recordedByRole || null,
      recordedByPhone: record.recordedByPhone || null,
      recordedByHouse: record.recordedByHouse || null,
      reversal: record.reversal || null,
    };
  }

  // Single unit's record within a cycle — allowed for admin/permission or the assigned member
  async getCycleUnitDetail(societyId, cycle, unitId, membership) {
    const isAdmin = await hasMaintenancePermission(societyId, membership);
    const myUnitIds = (membership.units || []).map((id) => String(id));
    const isMyUnit = myUnitIds.includes(String(unitId));

    const unit = await Unit.findOne({ _id: unitId, societyId, isActive: true })
      .populate("ownerId", "name phone")
      .populate("tenantId", "name phone")
      .lean();
    if (!unit) throw new AppError("House not found", 404);

    const roles = [membership.role, ...(membership.additionalRoles || [])].filter(Boolean);
    const isWingAdmin = roles.includes("wing_admin");
    const assignedWings = (membership.assignedWings || []).map((w) => String(w).toUpperCase().trim());
    const isAssignedWing = isWingAdmin && unit.block && assignedWings.includes(String(unit.block).toUpperCase().trim());

    if (!isAdmin && !isMyUnit && !isAssignedWing) {
      const hasPaidUnit = await MaintenancePayment.exists({
        societyId,
        cycleId: cycle._id,
        unitId,
        isActive: true,
        $or: [
          { residentId: membership.userId },
          { ownerId: membership.userId },
          { tenantId: membership.userId },
          { recordedBy: membership.userId },
        ],
      });
      if (!hasPaidUnit) {
        throw new AppError("This house is not assigned to you", 403);
      }
    }

    const [payment, historyIndex] = await Promise.all([
      MaintenancePayment.findOne({
        societyId,
        cycleId: cycle._id,
        unitId,
        isActive: true,
        gatewayStatus: { $in: ["paid", "cash"] },
      }).lean(),
      buildUnitHistoryIndex(societyId, [unit._id]),
    ]);

    let reversedPayment = null;
    if (!payment) {
      reversedPayment = await MaintenancePayment.findOne({
        societyId,
        cycleId: cycle._id,
        unitId,
        isReversed: true,
      })
        .sort({ reversedAt: -1, updatedAt: -1 })
        .lean();
    }

    // FIX: handle populated ownerId object vs raw ObjectId, and also check tenant
    const ownerIdStr = unit.ownerId ? String(unit.ownerId._id || unit.ownerId) : null;
    const tenantIdStr = unit.tenantId ? String(unit.tenantId._id || unit.tenantId) : null;
    const userIdStr = String(membership.userId);
    const isOwnerFlag = ownerIdStr ? ownerIdStr === userIdStr : false;
    const isTenantFlag = tenantIdStr ? tenantIdStr === userIdStr : false;

    const unitAmount = this.getAmountForUnit(cycle, unit);
    const status = this.statusFor(payment, cycle);
    const isLate = ["overdue", "late_paid"].includes(status);
    const appliedLateCharge = isLate ? (cycle.lateCharge || 0) : 0;

    let penaltyVal = 0;
    if (payment) {
      if (payment.penalty !== undefined && payment.penalty !== null) {
        penaltyVal = Number(payment.penalty || 0);
      } else if (payment.totalAmount && payment.amount && payment.totalAmount > payment.amount) {
        penaltyVal = Number(payment.totalAmount - payment.amount);
      } else if (status === "late_paid") {
        penaltyVal = Number(appliedLateCharge || 0);
      }
    } else {
      penaltyVal = isLate ? appliedLateCharge : 0;
    }

    const baseMaintAmount = payment?.amount != null ? Number(payment.amount) : unitAmount;
    const calcTotalAmount = payment?.totalAmount != null ? Number(payment.totalAmount) : (baseMaintAmount + penaltyVal);

    const activePaymentOrReversed = payment || reversedPayment;
    const refDate = activePaymentOrReversed?.paidOn || cycle.dueDate || cycle.createdAt;
    const display = resolveRecordDisplayResident(
      activePaymentOrReversed,
      unit,
      historyIndex.get(String(unit._id)),
      refDate
    );

    const record = {
      unitId: unit._id,
      label: unit.label,
      block: unit.block,
      floor: unit.floor,
      doorNo: unit.doorNo,
      ownerName: display.residentName,
      ownerPhone: display.residentPhone || null,
      isOwner: isOwnerFlag,
      isTenant: isTenantFlag,
      houseRole: isTenantFlag ? "tenant" : isOwnerFlag ? "owner" : membership.role,
      isRenterOccupied: display.isRenterOccupied,
      amount: baseMaintAmount,
      baseAmount: baseMaintAmount,
      penaltyAmount: penaltyVal,
      dueAmount: calcTotalAmount,
      status: status,
      paidOn: payment?.paidOn || null,
      method: payment?.method || null,
      receiptNo: payment?.receiptNo || null,
      fee: payment?.fee || 0,
      totalAmount: calcTotalAmount,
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
    };

    return this.mapUnitRecord(record, cycle, membership.role);
  }

  // Payment history of one unit across all cycles
  async getUnitHistory(societyId, unitId, membership) {
    const isAdmin = await hasMaintenancePermission(societyId, membership);
    const myUnitIds = (membership.units || []).map((id) => String(id));
    const isCurrentUnitMember = myUnitIds.includes(String(unitId));
    if (!isAdmin && !isCurrentUnitMember) {
      const hasAnyPaid = await MaintenancePayment.exists({
        societyId,
        unitId,
        isActive: true,
        $or: [
          { residentId: membership.userId },
          { ownerId: membership.userId },
          { tenantId: membership.userId },
          { recordedBy: membership.userId },
        ],
      });
      if (!hasAnyPaid) {
        throw new AppError("This house is not assigned to you", 403);
      }
    }

    const unit = await Unit.findById(unitId)
      .populate("ownerId", "name phone")
      .populate("tenantId", "name phone")
      .lean();
    const cycleQuery = {
      societyId,
      isActive: true,
    };
    if (unit && unit.block) {
      cycleQuery.$or = [{ wing: unit.block.toUpperCase() }, { wing: null }];
    } else {
      cycleQuery.wing = null;
    }

    const [cycles, payments] = await Promise.all([
      MaintenanceCycle.find(cycleQuery)
        .sort({ year: -1, month: -1 })
        .lean(),
      MaintenancePayment.find({
        societyId,
        unitId,
        isActive: true,
      }).lean(),
    ]);

    const paymentByCycle = new Map(
      payments.map((p) => [String(p.cycleId), p])
    );

    const visibleCycles = (!isAdmin && !isCurrentUnitMember)
      ? cycles.filter((c) => {
          const p = paymentByCycle.get(String(c._id));
          return p && canAccessUnitPayment(p, unit, membership.userId, myUnitIds, false);
        })
      : cycles;

    return visibleCycles.map((cycle) => {
      const payment = paymentByCycle.get(String(cycle._id));
      const unitAmount = payment?.amount != null
        ? Number(payment.amount)
        : (unit ? this.getAmountForUnit(cycle, unit) : cycle.amount);
      return {
        cycleId: cycle._id,
        month: cycle.month,
        year: cycle.year,
        amount: unitAmount,
        ownerAmount: cycle.ownerAmount,
        renterAmount: cycle.renterAmount,
        dueDate: cycle.dueDate,
        durationMonths: cycle.durationMonths || 1,
        status: this.statusFor(payment, cycle),
        paidOn: payment?.paidOn || null,
        method: payment?.method || null,
        receiptNo: payment?.receiptNo || null,
        fee: payment?.fee || 0,
        totalAmount: payment?.totalAmount || payment?.amount || unitAmount,
        residentName: payment?.residentName || payment?.tenantName || payment?.ownerName || null,
      };
    });
  }

  // Admin records/updates a payment for a unit in a cycle (cash/manual)
  async recordPayment(societyId, cycle, unitId, userId, data = {}) {
    const unit = await Unit.findOne({ _id: unitId, societyId, isActive: true })
      .populate("ownerId", "name phone")
      .populate("tenantId", "name phone");
    if (!unit) throw new AppError("House not found", 404);

    const paidOn = data.paidOn || new Date();
    const receiptNo = `RCPT-${cycle.year}${String(cycle.month).padStart(2, "0")}-${String(unitId).slice(-4).toUpperCase()}`;
    const baseAmount = this.getAmountForUnit(cycle, unit);
    const isLate = isAfterDueDay(paidOn, cycle.dueDate);
    const waivePenalty = data.waivePenalty === true || data.includePenalty === false;
    const appliedLateCharge = (isLate && !waivePenalty) ? (cycle.lateCharge || 0) : 0;
    const finalAmount = baseAmount + appliedLateCharge;
    const [collector, residentSnap] = await Promise.all([
      resolveCollectorSnapshot(societyId, userId),
      resolveUnitResidentSnapshot(societyId, unit, null),
    ]);
    const recordedByHouse = data.recordedByHouse || collector.house;
    const recordedByName = collector.name;
    const recordedByPhone = collector.phone;
    const recordedByRole = collector.role;

    const paymentRecord = await MaintenancePayment.findOneAndUpdate(
      { societyId, cycleId: cycle._id, unitId },
      {
        societyId,
        cycleId: cycle._id,
        unitId,
        ...residentSnap,
        paidOn,
        method: data.method || "Cash",
        amount: baseAmount,
        fee: 0,
        penalty: appliedLateCharge,
        totalAmount: finalAmount,
        gatewayStatus: "cash",
        razorpayOrderId: null,
        razorpayPaymentId: null,
        receiptNo,
        recordedBy: userId,
        recordedByName,
        recordedByPhone,
        recordedByRole,
        recordedByHouse,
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

    try {
      const targetUser = unit.tenantId || unit.ownerId;
      if (targetUser) {
        const { notificationService } = require("../notification/notification.service");
        notificationService.createNotification({
          societyId,
          userId: targetUser,
          title: "Maintenance Payment Recorded",
          body: `Payment of ₹${finalAmount} recorded for Flat ${unit.label} (${receiptNo}).`,
          type: "maintenance",
          link: `/maintenance/${unitId}`,
          metadata: { cycleId: String(cycle._id), unitId: String(unitId), receiptNo },
        }).catch(() => {});
      }
    } catch (_) {}

    return paymentRecord;
  }

  // Razorpay: create order for online payment (fee passed to resident) - supports advance months
  async createRazorpayOrder(societyId, cycle, unitId, userId, months = 1) {
    const unit = await Unit.findOne({ _id: unitId, societyId, isActive: true });
    if (!unit) throw new AppError("House not found", 404);

    const advanceMonths = Math.max(1, Math.min(12, Number(months) || 1));

    const existing = await MaintenancePayment.findOne({
      societyId,
      cycleId: cycle._id,
      unitId,
      isActive: true,
      gatewayStatus: "paid",
    }).lean();
    if (existing) throw new AppError("Payment already recorded for this house", 409);

    const cashfreeService = require("../../shared/services/cashfree.service");
    const { createOrder: createRazorpayOrder } = require("../../shared/services/razorpay.service");
    const receipt = `rcpt_${cycle.year}${String(cycle.month).padStart(2, "0")}_${String(unitId).slice(-6)}${advanceMonths > 1 ? `_adv${advanceMonths}` : ""}`;
    const baseAmount = this.getAmountForUnit(cycle, unit);
    const isLate = isAfterDueDay(new Date(), cycle.dueDate);
    const appliedLateCharge = isLate ? (cycle.lateCharge || 0) : 0;
    const singleFinal = baseAmount + appliedLateCharge;
    // For advance, calculate total for N months (without late for future months)
    let finalAmount = singleFinal;
    if (advanceMonths > 1) {
      // Find next cycles to calculate proper total
      const allCycles = await MaintenanceCycle.find({ societyId, isActive: true }).sort({ year: 1, month: 1 }).lean();
      const idx = allCycles.findIndex((c) => String(c._id) === String(cycle._id));
      let total = 0;
      for (let i = 0; i < advanceMonths; i++) {
        const c = allCycles[idx + i];
        if (c) {
          const amt = this.getAmountForUnit(c, unit);
          const late = i === 0 && isAfterDueDay(new Date(), c.dueDate) ? (c.lateCharge || 0) : 0;
          total += amt + late;
        } else {
          // Future cycle not yet created: use current base
          total += baseAmount;
        }
      }
      finalAmount = total;
    }
    const { ensureApprovedSocietyForOnlinePayment } = require("../../shared/utils/bank-status");
    const approvedSociety = await ensureApprovedSocietyForOnlinePayment(societyId);

    let order = null;
    let paymentGateway = "cashfree";

    if (cashfreeService.isCashfreeConfigured()) {
      const { User } = require("../user/user.model");
      const vendorId = approvedSociety.cashfreeVendorId;

      const user = await User.findById(userId).select("name email phone").lean();

      order = await cashfreeService.createOrder({
        amount: finalAmount,
        receipt,
        customer: {
          id: userId,
          name: user?.name,
          email: user?.email,
          phone: user?.phone,
        },
        splitVendorId: vendorId || null,
        splitAmount: finalAmount,
        orderNote: `Maintenance ${cycle.month}/${cycle.year}`,
      });
      order.gateway = "cashfree";
      paymentGateway = "cashfree";
    } else {
      order = await createRazorpayOrder({ amount: finalAmount, receipt });
      order.gateway = "razorpay";
      paymentGateway = "razorpay";
    }

    // Create pending payment record with order id (for current cycle)
    const residentSnap = await resolveUnitResidentSnapshot(societyId, unit, userId);
    await MaintenancePayment.findOneAndUpdate(
      { societyId, cycleId: cycle._id, unitId },
      {
        societyId,
        cycleId: cycle._id,
        unitId,
        ...residentSnap,
        paidOn: new Date(),
        method: paymentGateway === "cashfree" ? "Cashfree" : "Razorpay",
        paymentGateway,
        amount: baseAmount,
        fee: order.fee,
        penalty: appliedLateCharge,
        totalAmount: finalAmount,
        razorpayOrderId: order.id,
        cfOrderId: order.cfOrderId || null,
        paymentSessionId: order.paymentSessionId || null,
        gatewayStatus: "created",
        recordedBy: userId,
        isActive: false,
        advanceMonths: advanceMonths,
        isAdvance: advanceMonths > 1,
      },
      { upsert: true, new: true, setDefaultsOnInsert: true }
    );

    // Attach advanceMonths to order for frontend
    order.advanceMonths = advanceMonths;
    order.months = advanceMonths;
    return order;
  }

  async verifyRazorpayPayment(societyId, cycle, unitId, userId, data) {
    const orderId = data.razorpayOrderId || data.orderId || data.cfOrderId;
    let paymentId = data.razorpayPaymentId || data.paymentId || data.cfPaymentId;
    const signature = data.razorpaySignature || data.signature;
    const months = data.months;

    if (!orderId) {
      throw new AppError("Missing payment order ID", 400);
    }

    const isCashfree = String(orderId).startsWith("rcpt_") || String(orderId).startsWith("cf_") || String(orderId).startsWith("split_");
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
      const isValid = verifySignature({
        orderId,
        paymentId,
        signature,
      });
      if (!isValid) throw new AppError("Invalid payment signature", 400);
    }

    const pending = await MaintenancePayment.findOne({
      societyId,
      cycleId: cycle._id,
      unitId,
      $or: [{ razorpayOrderId: orderId }, { cfOrderId: orderId }, { gatewayStatus: "created" }, { gatewayStatus: "pending" }],
    });
    if (!pending) throw new AppError("Order not found. Create order first.", 404);

    const advanceMonths = Math.max(1, Math.min(12, Number(months) || Number(pending.advanceMonths) || 1));
    const receiptNo = `RCPT-${cycle.year}${String(cycle.month).padStart(2, "0")}-${String(unitId).slice(-4).toUpperCase()}`;

    const unit = await Unit.findOne({ _id: unitId, societyId, isActive: true })
      .populate("ownerId", "name phone")
      .populate("tenantId", "name phone")
      .lean();
    const [collector, residentSnap] = await Promise.all([
      resolveCollectorSnapshot(societyId, userId),
      resolveUnitResidentSnapshot(societyId, unit, userId),
    ]);

    const updated = await MaintenancePayment.findOneAndUpdate(
      { societyId, cycleId: cycle._id, unitId },
      {
        societyId,
        cycleId: cycle._id,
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
        advanceMonths: advanceMonths,
        isAdvance: advanceMonths > 1,
      },
      { upsert: true, new: true, setDefaultsOnInsert: true }
    ).lean();

    if (!updated) throw new AppError("Failed to record payment", 500);

    // If advance >1, create payments for next N-1 cycles that already exist
    if (advanceMonths > 1) {
      try {
        const allCycles = await MaintenanceCycle.find({ societyId, isActive: true }).sort({ year: 1, month: 1 }).lean();
        const idx = allCycles.findIndex((c) => String(c._id) === String(cycle._id));
        const unit = await Unit.findOne({ _id: unitId, societyId, isActive: true }).lean();
        for (let i = 1; i < advanceMonths; i++) {
          const nextCycle = allCycles[idx + i];
          if (!nextCycle) break;
          const exists = await MaintenancePayment.findOne({ societyId, cycleId: nextCycle._id, unitId, isActive: true, gatewayStatus: "paid" }).lean();
          if (exists) continue;
          const amt = unit ? this.getAmountForUnit(nextCycle, unit) : nextCycle.amount;
          const nextReceipt = `RCPT-${nextCycle.year}${String(nextCycle.month).padStart(2, "0")}-${String(unitId).slice(-4).toUpperCase()}-ADV`;
          await MaintenancePayment.findOneAndUpdate(
            { societyId, cycleId: nextCycle._id, unitId },
            {
              societyId,
              cycleId: nextCycle._id,
              unitId,
              ...residentSnap,
              paidOn: new Date(),
              method: isCashfree ? "Cashfree" : "Razorpay",
              paymentGateway: isCashfree ? "cashfree" : "razorpay",
              amount: amt,
              fee: 0,
              totalAmount: amt,
              razorpayOrderId: orderId,
              razorpayPaymentId: paymentId ? `${paymentId}-adv${i}` : null,
              razorpaySignature: signature ? `${signature}-adv${i}` : null,
              cfOrderId: isCashfree ? orderId : null,
              cashfreePaymentId: isCashfree ? `${paymentId}-adv${i}` : null,
              gatewayStatus: "paid",
              receiptNo: nextReceipt,
              recordedBy: userId,
              recordedByName: collector.name,
              recordedByPhone: collector.phone,
              recordedByRole: collector.role,
              recordedByHouse: collector.house,
              isActive: true,
              advanceMonths: 1,
              isAdvance: true,
            },
            { upsert: true, new: true, setDefaultsOnInsert: true }
          );
        }
      } catch (e) {
        // Non-critical: log but don't fail main payment
        console.error("Advance auto-apply failed", e?.message);
      }
    }

    try {
      const { notificationService } = require("../notification/notification.service");
      notificationService.createNotification({
        societyId,
        userId,
        title: "Maintenance Payment Successful",
        body: `Payment of ₹${updated.totalAmount || updated.amount} for Flat ${unit.label} has been confirmed. Receipt: ${updated.receiptNo}.`,
        type: "maintenance",
        link: `/maintenance/${unitId}`,
        metadata: { cycleId: String(cycle._id), unitId: String(unitId), receiptNo: updated.receiptNo },
      }).catch(() => {});
    } catch (_) {}

    return updated;
  }

  async removePayment(societyId, cycle, unitId, userId, reason = "Payment cancelled or reversed by admin") {
    const reverser = await resolveCollectorSnapshot(societyId, userId);

    const result = await MaintenancePayment.findOneAndUpdate(
      { societyId, cycleId: cycle._id, unitId, isActive: true },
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

  async getReceipt(societyId, cycle, unitId, membership) {
    const isAdmin = await hasMaintenancePermission(societyId, membership);
    const myUnitIds = (membership.units || []).map((id) => String(id));

    const [unit, payment, historyIndex] = await Promise.all([
      Unit.findOne({ _id: unitId, societyId })
        .populate("ownerId", "name phone email")
        .populate("tenantId", "name phone email")
        .lean(),
      MaintenancePayment.findOne({
        societyId,
        cycleId: cycle._id,
        unitId,
        isActive: true,
        gatewayStatus: { $in: ["paid", "cash"] },
      }).lean(),
      buildUnitHistoryIndex(societyId, [unitId]),
    ]);
    if (!unit) throw new AppError("House not found", 404);
    if (!payment) throw new AppError("No payment found for this house", 404);

    if (!canAccessUnitPayment(payment, unit, membership.userId, myUnitIds, isAdmin)) {
      throw new AppError("You do not have access to this receipt", 403);
    }

    // Only allow receipt if paid
    const status = this.statusFor(payment, cycle);
    if (!["paid", "late_paid"].includes(status)) {
      throw new AppError("Payment not completed yet", 400);
    }

    // Fetch society for receipt header
    const { Society } = require("../society/society.model");
    const society = await Society.findById(societyId).lean();

    // Fetch acceptedBy info (admin / staff who recorded the payment)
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
      let firstUnit = adminUnits[0];
      if (!firstUnit) {
        firstUnit = await Unit.findOne({
          societyId,
          $or: [{ ownerId: payment.recordedBy }, { tenantId: payment.recordedBy }],
          isActive: true,
        }).sort({ unitNumber: 1, label: 1 }).lean();
      }
      const houseLabel = payment.recordedByHouse || (firstUnit?.label
        ? (/^(house|flat)\b/i.test(firstUnit.label) ? firstUnit.label : `House ${firstUnit.label}`)
        : firstUnit?.doorNo
        ? `House ${firstUnit.doorNo}`
        : "Society Office");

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
        a: payment.amount || cycle.amount,
        t: payment.totalAmount || payment.amount || cycle.amount,
        ts: Math.floor(new Date(payment.paidOn).getTime() / 1000),
        pid: String(payment._id),
        type: "maintenance",
      };
      verificationToken = jwt.sign(payload, secret, { expiresIn: "10y" });
      const base = process.env.BACKEND_URL || process.env.FRONTEND_URL || "";
      // Use residentone:// scheme for app, plus https fallback
      verificationUrl = `residentone://verify?t=${verificationToken}`;
    } catch (e) {
      console.warn("Failed to generate verificationToken", e?.message);
    }

    const penaltyVal = payment.penalty !== undefined && payment.penalty !== null
      ? payment.penalty
      : (payment.totalAmount && payment.amount ? Math.max(0, payment.totalAmount - payment.amount) : 0);

    const display = resolveRecordDisplayResident(
      payment,
      unit,
      historyIndex.get(String(unit._id)),
      payment.paidOn || cycle.dueDate || cycle.createdAt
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
        logoUrl: society?.logoUrl || null,
        address: society ? `${society.address}, ${society.city}, ${society.state} - ${society.pincode}` : "",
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
      cycle: this.mapCycle(cycle),
      payment: {
        amount: payment.amount || cycle.amount,
        fee: payment.fee || 0,
        lateFine: penaltyVal,
        penalty: penaltyVal,
        totalAmount: payment.totalAmount || payment.amount || cycle.amount,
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
        isReversed: Boolean(payment.isReversed),
        reversedAt: payment.reversedAt || null,
        reversedByName: payment.reversedByName || null,
        reversalReason: payment.reversalReason || null,
      },
      status,
    };
  }

  // Excel export for a cycle - same shape as collections with separate Maintenance & Penalty
  async generateExcelBuffer(societyId, cycle) {
    const unitsResult = await this.getCycleUnits(societyId, cycle, { all: true });
    const units = Array.isArray(unitsResult) ? unitsResult : (unitsResult?.items || []);

    const workbook = new ExcelJS.Workbook();
    workbook.creator = "ResidentOne";
    workbook.created = new Date();

    const sheet = workbook.addWorksheet("Maintenance", {
      properties: { tabColor: { argb: "FF6750A4" } },
      pageSetup: { paperSize: 9, orientation: "landscape", fitToPage: true, fitToWidth: 1, fitToHeight: 0 },
    });

    const totalCols = 11;
    const widths = [8, 16, 14, 26, 16, 14, 16, 14, 18, 18, 20];
    widths.forEach((w, idx) => {
      sheet.getColumn(idx + 1).width = w;
    });

    const MONTHS = ["Jan","Feb","Mar","Apr","May","Jun","Jul","Aug","Sep","Oct","Nov","Dec"];
    function periodLabel(month, year, durationMonths = 1) {
      if (!month || !year) return "—";
      if (durationMonths <= 1) return `${MONTHS[month - 1] || month} ${year}`;
      const endMonthIndex = (month - 1 + durationMonths - 1) % 12;
      const endYear = year + Math.floor((month - 1 + durationMonths - 1) / 12);
      return `${MONTHS[month - 1]} ${year} - ${MONTHS[endMonthIndex]} ${endYear}`;
    }

    const period = periodLabel(cycle.month, cycle.year, cycle.durationMonths || 1);
    const title = `${period} Maintenance`;

    // Title row
    sheet.mergeCells(1, 1, 1, totalCols);
    const titleCell = sheet.getCell("A1");
    titleCell.value = title;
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

    // Subtitle
    sheet.mergeCells(2, 1, 2, totalCols);
    const subCell = sheet.getCell("A2");
    const dueStr = cycle.dueDate ? new Date(cycle.dueDate).toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric" }) : "-";
    const ownerStr = `Owner ₹${Number(cycle.ownerAmount || cycle.amount || 0).toLocaleString("en-IN")}`;
    const renterStr = `Renter ₹${Number(cycle.renterAmount || cycle.amount || 0).toLocaleString("en-IN")}`;
    const unassignedCount = units.filter((u) => isUnitUnassigned(u)).length;
    subCell.value = `${period}  •  ${ownerStr} / ${renterStr}  •  Due ${dueStr}  •  Unassigned: ${unassignedCount}`;
    subCell.font = { size: 10, italic: true, color: { argb: "FF49454F" } };
    subCell.alignment = { horizontal: "center", vertical: "middle" };
    sheet.getRow(2).height = 20;

    sheet.mergeCells(3, 1, 3, totalCols);
    sheet.getCell("A3").value = "";
    sheet.getRow(3).height = 8;

    // Header
    const headers = ["Sr No", "House Number", "Owner / Renter", "Name", "Maintenance", "Penalty", "Total Amount", "Status", "Paid Date", "Received By", "Receipt No"];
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
    sheet.autoFilter = { from: "A4", to: `K4` };

    const statusMap = {
      paid: { label: "Paid", color: "FF0B6A2B" },
      pending: { label: "Pending", color: "FF7A4A00" },
      overdue: { label: "Overdue", color: "FFBA1A1A" },
      late_paid: { label: "Late Paid", color: "FF4F378B" },
    };

    units.forEach((unit, idx) => {
      const unassigned = isUnitUnassigned(unit);
      const residentType = unassigned
        ? UNASSIGNED_LABEL
        : unit.isRenterOccupied || unit.tenantId
        ? "Renter"
        : "Owner";
      const name = unassigned ? UNASSIGNED_MASK : unit.ownerName || "-";
      const paidDate = unit.paidOn ? new Date(unit.paidOn).toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric" }) : "-";
      const receiptNo = unit.receiptNo || "-";
      const maintNum = Number(unit.baseAmount || unit.amount || 0);
      const penaltyNum = Number(unit.penaltyAmount || 0);
      const totalNum = Number(unit.totalAmount || unit.amount || 0);
      const st = statusMap[unit.status] || { label: unit.status || "Pending", color: "FF1D1B20" };
      const receivedBy = unit.receivedBy || "—";
      const row = sheet.addRow(
        sanitizeRowValues([idx + 1, unit.label || "-", residentType, name, maintNum, penaltyNum, totalNum, st.label, paidDate, receivedBy, receiptNo])
      );
      row.height = 18;
      row.font = { size: 10, color: { argb: "FF1D1B20" } };
      row.alignment = { vertical: "middle", wrapText: true };
      row.getCell(1).alignment = { horizontal: "center", vertical: "middle" };
      row.getCell(2).alignment = { horizontal: "center", vertical: "middle" };
      row.getCell(3).alignment = { horizontal: "center", vertical: "middle" };
      row.getCell(4).alignment = { horizontal: "left", vertical: "middle" };
      row.getCell(5).numFmt = "₹#,##0";
      row.getCell(5).alignment = { horizontal: "right", vertical: "middle" };
      row.getCell(6).numFmt = '₹#,##0;-₹#,##0;"—"';
      row.getCell(6).alignment = { horizontal: "right", vertical: "middle" };
      row.getCell(7).numFmt = "₹#,##0";
      row.getCell(7).alignment = { horizontal: "right", vertical: "middle" };
      row.getCell(7).font = { size: 10, bold: true, color: { argb: "FF1D1B20" } };
      row.getCell(8).alignment = { horizontal: "center", vertical: "middle" };
      row.getCell(8).font = { size: 10, bold: true, color: { argb: st.color } };
      row.getCell(9).alignment = { horizontal: "center", vertical: "middle" };
      row.getCell(10).alignment = { horizontal: "center", vertical: "middle" };
      row.getCell(11).alignment = { horizontal: "center", vertical: "middle" };
      const isEven = idx % 2 === 0;
      row.eachCell((cell) => {
        cell.border = {
          top: { style: "thin", color: { argb: "FFE7E0EC" } },
          left: { style: "thin", color: { argb: "FFE7E0EC" } },
          bottom: { style: "thin", color: { argb: "FFE7E0EC" } },
          right: { style: "thin", color: { argb: "FFE7E0EC" } },
        };
        if (isEven) cell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FFFFFBFE" } };
        else cell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FFF3F0FF" } };
      });

      if (unassigned) {
        applyUnassignedRowStyle(row, {
          statusCol: 3,
          maskCols: [4],
          boldCols: [2],
          preserveFontCols: [7, 8],
        });
      }
    });

    let paidMaintSum = 0;
    let paidPenaltySum = 0;
    let paidTotalSum = 0;
    units.forEach((u) => {
      if (["paid", "late_paid"].includes(u.status)) {
        paidMaintSum += Number(u.baseAmount || u.amount || 0);
        paidPenaltySum += Number(u.penaltyAmount || 0);
        paidTotalSum += Number(u.totalAmount || (u.baseAmount || u.amount || 0) + (u.penaltyAmount || 0));
      }
    });

    if (units.length > 0) {
      const totalRow = sheet.addRow([
        "TOTAL COLLECTED (PAID ONLY)",
        "",
        "",
        "",
        paidMaintSum,
        paidPenaltySum,
        paidTotalSum,
        "",
        "",
        "",
        "",
      ]);
      totalRow.height = 22;
      totalRow.font = { bold: true, size: 10, color: { argb: "FF21005D" } };
      sheet.mergeCells(totalRow.number, 1, totalRow.number, 4);
      totalRow.getCell(1).alignment = { horizontal: "right", vertical: "middle" };
      totalRow.getCell(5).numFmt = "₹#,##0";
      totalRow.getCell(5).alignment = { horizontal: "right", vertical: "middle" };
      totalRow.getCell(6).numFmt = '₹#,##0;-₹#,##0;"—"';
      totalRow.getCell(6).alignment = { horizontal: "right", vertical: "middle" };
      totalRow.getCell(7).numFmt = "₹#,##0";
      totalRow.getCell(7).alignment = { horizontal: "right", vertical: "middle" };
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
      const paidCount = units.filter((u) => ["paid", "late_paid"].includes(u.status)).length;
      const pendingOccupiedCount = units.filter((u) => !["paid", "late_paid"].includes(u.status) && !isUnitUnassigned(u)).length;
      const pendingUnassignedCount = units.filter((u) => !["paid", "late_paid"].includes(u.status) && isUnitUnassigned(u)).length;
      const lastRowNum = sheet.lastRow ? sheet.lastRow.number + 1 : 6;
      sheet.mergeCells(lastRowNum, 1, lastRowNum, totalCols);
      const summaryCell = sheet.getCell(`A${lastRowNum}`);
      summaryCell.value = `Total Houses: ${units.length}   •   Unassigned: ${unassignedCount}   •   Paid: ${paidCount}   •   Pending (Occupied): ${pendingOccupiedCount}   •   Pending (Unassigned): ${pendingUnassignedCount}   •   Total Collected (Paid): ₹${paidTotalSum.toLocaleString("en-IN")}   •   Generated on ${new Date().toLocaleString("en-IN", { day: "2-digit", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" })}`;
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
      const row = sheet.addRow(["-", "-", "-", "No houses found", "-", "-", "-", "-", "-", "-", "-"]);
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

    sheet.pageSetup.printArea = `A1:K${sheet.rowCount}`;
    sheet.pageSetup.margins = { left: 0.3, right: 0.3, top: 0.4, bottom: 0.4, header: 0.2, footer: 0.2 };
    sheet.headerFooter.oddHeader = `&C&10${title.replace(/&/g, "&&")}`;
    sheet.headerFooter.oddFooter = "&CPage &P of &N";

    const buffer = await workbook.xlsx.writeBuffer();
    return Buffer.from(buffer);
  }

  async updateCycle(societyId, cycleId, data) {
    const cycle = await MaintenanceCycle.findOne({ _id: cycleId, societyId, isActive: true });
    if (!cycle) throw new AppError("Maintenance cycle not found", 404);

    const paymentsCount = await MaintenancePayment.countDocuments({ cycleId, societyId, isActive: true });

    const lateVal = data.lateCharge !== undefined ? data.lateCharge : data.lateFine;
    if (data.amount !== undefined || data.ownerAmount !== undefined || data.renterAmount !== undefined || lateVal !== undefined) {
      if (paymentsCount > 0) {
        throw new AppError(
          "Cannot modify billing amounts or late penalty because payments have already been collected for this cycle. You can still update the due date.",
          400
        );
      }
      if (data.amount !== undefined) cycle.amount = data.amount;
      if (data.ownerAmount !== undefined) cycle.ownerAmount = data.ownerAmount;
      if (data.renterAmount !== undefined) cycle.renterAmount = data.renterAmount;
      if (lateVal !== undefined) cycle.lateCharge = Math.max(0, Number(lateVal) || 0);
    }

    if (data.dueDate !== undefined) cycle.dueDate = new Date(data.dueDate);
    if (data.notes !== undefined) cycle.notes = data.notes;

    await cycle.save();
    return cycle;
  }

  async deleteCycle(societyId, cycleId) {
    const cycle = await MaintenanceCycle.findOne({ _id: cycleId, societyId, isActive: true });
    if (!cycle) throw new AppError("Maintenance cycle not found", 404);

    const paymentsCount = await MaintenancePayment.countDocuments({ cycleId, societyId, isActive: true });
    if (paymentsCount > 0) {
      throw new AppError("Cannot delete maintenance cycle because payments have already been recorded.", 400);
    }

    await MaintenanceCycle.deleteOne({ _id: cycleId, societyId });
    try {
      const socketHelper = require("../../socket");
      if (socketHelper.emitToSociety) {
        socketHelper.emitToSociety(String(societyId), "maintenancecycle:change", { id: cycleId, action: "delete" });
      }
    } catch (_) {}
    return { id: cycleId, deleted: true };
  }
}

module.exports = new MaintenanceService();
