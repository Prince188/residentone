const { MaintenancePayment } = require("../maintenance/maintenance.model");
const { Donation } = require("../donations/donation.model");
const { CollectionPayment } = require("../collections/collection.model");
const Expense = require("../expenses/expense.model");
const { Booking } = require("../amenity/amenity.model");
const { SocietyEvent } = require("../events/event.model");
const { buildUnitHistoryIndex, resolveRecordDisplayResident } = require("../../shared/utils/resident-snapshot");

class WalletService {
  async getSummary(societyId) {
    try {
      const { recurringExpenseService } = require("../expenses/recurring-expense.service");
      await recurringExpenseService.processDueForSocietyIfNeeded(societyId);
    } catch (_) {}

    // 1. Maintenance Income
    const maintenancePayments = await MaintenancePayment.find({
      societyId,
      isActive: { $ne: false },
      gatewayStatus: { $in: ["paid", "cash"] },
    }).populate("unitId", "label unitNumber block");
    const totalMaintenanceIncome = maintenancePayments.reduce((sum, p) => sum + (p.totalAmount || p.amount || 0), 0);

    // 2. Donations Income
    const donations = await Donation.find({
      societyId,
      isActive: { $ne: false },
      isReversed: { $ne: true },
    })
      .populate("unitId", "label unitNumber block")
      .populate("eventId", "name");
    const totalDonationsIncome = donations.reduce((sum, d) => sum + (d.amount || 0), 0);

    // 3. Special Collections Income
    const collectionPayments = await CollectionPayment.find({
      societyId,
      isActive: { $ne: false },
      isReversed: { $ne: true },
      gatewayStatus: { $in: ["paid", "cash"] },
    })
      .populate("unitId", "label unitNumber block")
      .populate({ path: "collectionId", populate: { path: "eventId", select: "name" } });
    const totalCollectionsIncome = collectionPayments.reduce((sum, cp) => sum + (cp.amount || 0), 0);

    // 4. Paid Amenity Bookings Income
    const bookings = await Booking.find({
      societyId,
      status: "booked",
      isActive: { $ne: false },
      amount: { $gt: 0 },
    })
      .populate("amenityId", "name")
      .populate("userId", "name phone")
      .populate({
        path: "unitId",
        select: "label unitNumber block doorNo ownerId tenantId",
        populate: [
          { path: "ownerId", select: "name phone" },
          { path: "tenantId", select: "name phone" },
        ],
      });
    const totalAmenitiesIncome = bookings.reduce((sum, b) => sum + (b.amount || 0), 0);

    const bookingUnitIds = [
      ...new Set(
        bookings
          .filter((b) => b.unitId && !b.residentName && !b.ownerName && !b.tenantName)
          .map((b) => String(b.unitId._id || b.unitId))
      ),
    ];
    const bookingHistoryIndex = bookingUnitIds.length
      ? await buildUnitHistoryIndex(societyId, bookingUnitIds)
      : new Map();

    // 5. Expenses Outflow
    const expenses = await Expense.find({
      societyId,
      isActive: { $ne: false },
      isCancelled: { $ne: true },
    })
      .populate("createdById", "name")
      .populate("eventId", "name");
    const totalExpenses = expenses.reduce((sum, e) => sum + (e.amount || 0), 0);

    // 6. Master Events & Fund Breakdown
    const events = await SocietyEvent.find({ societyId, isActive: true }).lean();
    const eventBreakdownMap = new Map();

    events.forEach((ev) => {
      eventBreakdownMap.set(String(ev._id), { id: String(ev._id), name: ev.name, income: 0, expenses: 0, surplus: 0 });
    });

    donations.forEach((d) => {
      const evId = d.eventId?._id ? String(d.eventId._id) : null;
      if (evId && eventBreakdownMap.has(evId)) {
        const item = eventBreakdownMap.get(evId);
        item.income += d.amount || 0;
      }
    });

    collectionPayments.forEach((cp) => {
      const evId = cp.collectionId?.eventId?._id ? String(cp.collectionId.eventId._id) : null;
      if (evId && eventBreakdownMap.has(evId)) {
        const item = eventBreakdownMap.get(evId);
        item.income += cp.amount || 0;
      }
    });

    expenses.forEach((e) => {
      const evId = e.eventId?._id ? String(e.eventId._id) : null;
      if (evId && eventBreakdownMap.has(evId)) {
        const item = eventBreakdownMap.get(evId);
        item.expenses += e.amount || 0;
      }
    });

    const eventSummaries = [];
    for (const item of eventBreakdownMap.values()) {
      item.surplus = item.income - item.expenses;
      eventSummaries.push(item);
    }

    // Total Income & Net Wallet Balance
    const totalIncome = totalMaintenanceIncome + totalDonationsIncome + totalCollectionsIncome + totalAmenitiesIncome;
    const netBalance = totalIncome - totalExpenses;

    // 7. Build Unified Transaction Stream
    const transactions = [];

    maintenancePayments.forEach((p) => {
      const unitLabel = p.unitId ? `Flat ${p.unitId.label || p.unitId.unitNumber}` : "Maintenance";
      transactions.push({
        id: p._id,
        type: "income",
        source: "Maintenance",
        title: `Maintenance Payment — ${unitLabel}`,
        amount: p.totalAmount || p.amount || 0,
        date: p.paidOn || p.createdAt,
        receiptNo: p.receiptNo || "PAY-REC",
        meta: { method: p.method || "Cash", unitLabel },
      });
    });

    donations.forEach((d) => {
      const unitLabel = d.unitLabel || (d.unitId ? `Flat ${d.unitId.label || d.unitId.unitNumber}` : "Resident");
      const eventName = d.eventId?.name || d.event;
      transactions.push({
        id: d._id,
        type: "income",
        source: "Donation",
        title: `Cash Donation — ${unitLabel}`,
        subtitle: eventName ? `Event: ${eventName}` : (d.purpose || "Donation"),
        amount: d.amount || 0,
        date: d.collectedAt || d.createdAt,
        receiptNo: d.receiptNo || "DON-REC",
        meta: { purpose: d.purpose, event: d.event, eventName },
      });
    });

    collectionPayments.forEach((cp) => {
      const unitLabel = cp.unitId ? `Flat ${cp.unitId.label || cp.unitId.unitNumber}` : "Resident";
      const eventName = cp.collectionId?.eventId?.name;
      transactions.push({
        id: cp._id,
        type: "income",
        source: "Collection",
        title: `Special Collection — ${unitLabel}`,
        subtitle: cp.collectionId?.title ? `${cp.collectionId.title}${eventName ? ` (${eventName})` : ''}` : "Collection",
        amount: cp.amount || 0,
        date: cp.paidOn || cp.createdAt,
        receiptNo: cp.receiptNo || "COL-REC",
        meta: { method: cp.method || "Cash", unitLabel },
      });
    });

    bookings.forEach((b) => {
      const amenityName = b.amenityId?.name || "Amenity";
      const display = resolveRecordDisplayResident(
        b,
        b.unitId,
        b.unitId ? bookingHistoryIndex.get(String(b.unitId._id || b.unitId)) : [],
        b.paidOn || b.createdAt
      );
      const flatName = b.unitLabel || b.unitId?.label || b.unitId?.unitNumber || b.unitId?.doorNo;
      const residentDisplay = b.residentName || display.residentName || b.userId?.name || "Resident";
      const unitLabel = flatName ? `Flat ${flatName}` : residentDisplay;
      transactions.push({
        id: b._id,
        type: "income",
        source: "Amenity",
        title: `${amenityName} Booking — ${unitLabel}`,
        subtitle: `Date: ${b.date} (${b.slot})${flatName && residentDisplay ? ` · ${residentDisplay}` : ""}`,
        amount: b.amount || 0,
        date: b.paidOn || b.createdAt || new Date(b.date),
        receiptNo: b.receiptNo || "AMN-BOOK",
        meta: {
          amenityName,
          date: b.date,
          slot: b.slot,
          method: b.method || "Cash",
          residentName: residentDisplay,
          ownerName: b.ownerName || display.ownerName || null,
        },
      });
    });

    expenses.forEach((e) => {
      const eventName = e.eventId?.name || e.eventTag;
      const isRecurring = Boolean(e.isRecurring || e.recurringExpenseId);
      const categoryLabel = e.category ? e.category.replace("_", " ").toUpperCase() : "Expense";
      transactions.push({
        id: e._id,
        type: "expense",
        source: isRecurring ? "Recurring Expense" : "Expense",
        title: e.title,
        subtitle: eventName
          ? `Event: ${eventName}`
          : isRecurring
          ? `Monthly Fixed · ${categoryLabel}`
          : categoryLabel,
        amount: e.amount || 0,
        date: e.expenseDate || e.createdAt,
        receiptNo: e.vendorName ? `Paid to: ${e.vendorName}` : isRecurring ? "MONTHLY FIXED" : "EXPENSE",
        meta: {
          category: e.category,
          paymentMode: e.paymentMode,
          vendorName: e.vendorName,
          billUrl: e.billUrl,
          eventName,
          isRecurring,
          recurringPeriodKey: e.recurringPeriodKey || null,
        },
      });
    });

    // Sort transactions date descending
    transactions.sort((a, b) => new Date(b.date) - new Date(a.date));

    return {
      wallet: {
        netBalance,
        totalIncome,
        totalExpenses,
        breakdown: {
          maintenance: totalMaintenanceIncome,
          donations: totalDonationsIncome,
          collections: totalCollectionsIncome,
          amenities: totalAmenitiesIncome,
          expenses: totalExpenses,
        },
        eventSummaries,
      },
      recentTransactions: transactions.slice(0, 50),
    };
  }
}

module.exports = new WalletService();
