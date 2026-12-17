const { Amenity, Booking } = require("./amenity.model");
const { MaintenanceCycle, MaintenancePayment } = require("../maintenance/maintenance.model");
const { AppError } = require("../../shared/utils/errors");
const { Society } = require("../society/society.model");
const { User } = require("../user/user.model");
const { Unit } = require("../unit/unit.model");
const { hasPermission } = require("../../shared/permissions");
const socketHelper = require("../../socket");
const {
  resolveUnitResidentSnapshot,
  buildUnitHistoryIndex,
  resolveRecordDisplayResident,
} = require("../../shared/utils/resident-snapshot");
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

class AmenityService {
  async list(societyId) {
    return Amenity.find({ societyId, isActive: true }).sort({ createdAt: -1 }).lean();
  }

  async getById(societyId, id) {
    const amenity = await Amenity.findOne({ _id: id, societyId }).lean();
    if (!amenity) throw new AppError("Amenity not found", 404);
    return amenity;
  }

  async create(societyId, userId, data) {
    const existing = await Amenity.findOne({ societyId, name: data.name, isActive: true });
    if (existing) throw new AppError("Amenity with this name already exists", 409);
    const isFullDay = data.bookingMode === "full_day";
    const amenity = await Amenity.create({
      societyId,
      name: data.name,
      description: data.description || "",
      category: data.category || "general",
      type: data.type || "free",
      capacity: data.capacity || 1,
      price: data.type === "paid" ? (data.price || 0) : 0,
      bookingMode: data.bookingMode || "slot",
      slots: isFullDay ? ["full_day"] : (data.slots && data.slots.length ? data.slots : ["06:00-07:00", "07:00-08:00", "08:00-09:00", "18:00-19:00", "19:00-20:00"]),
      openTime: data.openTime || "06:00",
      closeTime: data.closeTime || "22:00",
      createdBy: userId,
    });
    return amenity;
  }

  async update(societyId, id, data) {
    const amenity = await Amenity.findOneAndUpdate({ _id: id, societyId }, data, { new: true });
    if (!amenity) throw new AppError("Amenity not found", 404);
    return amenity;
  }

  async remove(societyId, id) {
    const amenity = await Amenity.findOneAndUpdate({ _id: id, societyId }, { isActive: false }, { new: true });
    if (!amenity) throw new AppError("Amenity not found", 404);
    return amenity;
  }

  // Check defaulter: if user has any overdue/late maintenance (like MyGate defaulter block)
  async isDefaulter(societyId, membership) {
    if (!membership || !membership.units || membership.units.length === 0) return false;
    const latest = await MaintenanceCycle.findOne({ societyId, isActive: true }).sort({ year: -1, month: -1 }).lean();
    if (!latest) return false;
    // For each unit of user, check payment
    for (const unitId of membership.units) {
      const payment = await MaintenancePayment.findOne({ societyId, cycleId: latest._id, unitId, isActive: true }).lean();
      const isOverdue = !payment && isAfterDueDay(new Date(), latest.dueDate);
      if (isOverdue) return true;
      if (payment && new Date(payment.paidOn) > new Date(latest.dueDate)) {
        // late_paid still considered defaulter? For MVP treat overdue only
        continue;
      }
    }
    return false;
  }

  async getSlotsWithAvailability(societyId, amenityId, date) {
    const amenity = await this.getById(societyId, amenityId);
    if (amenity.bookingMode === "full_day") {
      const bookedCount = await Booking.countDocuments({ societyId, amenityId, date, status: "booked", isActive: true });
      return [{ slot: "full_day", booked: bookedCount, capacity: amenity.capacity, available: amenity.capacity - bookedCount, isFull: bookedCount >= amenity.capacity, label: "Whole Day" }];
    }
    const bookings = await Booking.find({ societyId, amenityId, date, status: "booked", isActive: true }).lean();
    const countBySlot = {};
    bookings.forEach((b) => {
      countBySlot[b.slot] = (countBySlot[b.slot] || 0) + 1;
    });
    return amenity.slots.map((slot) => ({
      slot,
      booked: countBySlot[slot] || 0,
      capacity: amenity.capacity,
      available: amenity.capacity - (countBySlot[slot] || 0),
      isFull: (countBySlot[slot] || 0) >= amenity.capacity,
    }));
  }

  async canManageAmenities(societyId, role) {
    if (["super_admin", "society_admin"].includes(role)) return true;
    try {
      const society = await Society.findById(societyId).select("rolePermissions").lean();
      return hasPermission(role, "manage_amenities", society?.rolePermissions);
    } catch (_) {
      return false;
    }
  }

  async validateBookingEligibility(societyId, amenityId, userId, membership, date, rawSlot) {
    const amenity = await this.getById(societyId, amenityId);
    if (!amenity.isActive) throw new AppError("Amenity is not available", 400);
    const slot = amenity.bookingMode === "full_day" ? "full_day" : rawSlot;
    if (amenity.bookingMode === "slot" && !amenity.slots.includes(slot)) {
      throw new AppError("Invalid slot for this amenity", 400);
    }

    // Date must be today or future, not past
    const today = getCalendarDayStr(new Date());
    if (date < today) throw new AppError("Cannot book past dates", 400);

    // Defaulter check - block if overdue
    const defaulter = await this.isDefaulter(societyId, membership);
    if (defaulter) throw new AppError("Your maintenance is overdue. Clear dues to book amenities.", 403);

    // Capacity check
    const bookedCount = await Booking.countDocuments({
      societyId,
      amenityId,
      date,
      slot,
      status: "booked",
      isActive: true,
    });
    if (bookedCount >= amenity.capacity) {
      throw new AppError(
        amenity.bookingMode === "full_day" ? "This date is fully booked" : "This slot is fully booked",
        409
      );
    }

    // Prevent double booking same user same amenity same slot same date
    const existing = await Booking.findOne({
      societyId,
      amenityId,
      userId,
      date,
      slot,
      status: "booked",
      isActive: true,
    });
    if (existing) {
      throw new AppError(
        amenity.bookingMode === "full_day" ? "You already booked this date" : "You already booked this slot",
        409
      );
    }

    const { unitId, unitLabel, unitBlock, residentSnap } = await this.resolveBookingUnitAndSnapshot(
      societyId,
      userId,
      membership
    );
    return { amenity, slot, unitId, unitLabel, unitBlock, residentSnap };
  }

  async resolveBookingUnitAndSnapshot(societyId, userId, membership) {
    let resolvedUnitId = membership?.units && membership.units[0] ? membership.units[0] : null;
    let unit = null;

    if (resolvedUnitId) {
      unit = await Unit.findOne({ _id: resolvedUnitId, societyId, isActive: true })
        .populate("ownerId", "name phone")
        .populate("tenantId", "name phone")
        .lean();
    }

    if (!unit && userId) {
      unit = await Unit.findOne({
        societyId,
        isActive: true,
        $or: [{ ownerId: userId }, { tenantId: userId }],
      })
        .sort({ unitNumber: 1, label: 1 })
        .populate("ownerId", "name phone")
        .populate("tenantId", "name phone")
        .lean();
      if (unit) resolvedUnitId = unit._id;
    }

    const residentSnap = unit
      ? await resolveUnitResidentSnapshot(societyId, unit, userId)
      : {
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

    // If user booked without a house/unit or as a family member whose name wasn't resolved via unit owner/tenant
    if (!residentSnap.residentName && userId) {
      const user = await User.findById(userId).select("name phone").lean();
      if (user) {
        residentSnap.residentId = user._id;
        residentSnap.residentName = user.name || null;
        residentSnap.residentPhone = user.phone || "";
      }
    }

    const unitLabel = unit
      ? unit.label || unit.doorNo || (unit.unitNumber ? String(unit.unitNumber) : null)
      : null;
    const unitBlock = unit?.block || null;

    return {
      unitId: unit?._id || resolvedUnitId || null,
      unitLabel,
      unitBlock,
      residentSnap,
    };
  }

  buildReceiptNo(amenityId) {
    return `AMN-${String(amenityId).slice(-4).toUpperCase()}-${Date.now().toString().slice(-6)}`;
  }

  notifyBookingConfirmed(societyId, userId, amenity, booking) {
    try {
      const { notificationService } = require("../notification/notification.service");
      const slotText = booking.slot === "full_day" ? "Full Day" : booking.slot;
      const paymentText = booking.amount > 0 ? ` Amount ₹${booking.amount} (${booking.method}).` : "";
      notificationService.createNotification({
        societyId,
        userId,
        title: "Amenity Booking Confirmed",
        body: `Booking confirmed for ${amenity.name} on ${booking.date} (${slotText}).${paymentText}`,
        type: "amenity",
        link: "/amenities/history",
        metadata: {
          bookingId: String(booking._id),
          amenityId: String(amenity._id || amenity.id),
          receiptNo: booking.receiptNo || undefined,
        },
      }).catch(() => {});
    } catch (_) {}
  }

  async book(societyId, amenityId, userId, membership, data) {
    const { amenity, slot, unitId, unitLabel, unitBlock, residentSnap } = await this.validateBookingEligibility(
      societyId,
      amenityId,
      userId,
      membership,
      data.date,
      data.slot
    );

    const isPaid = amenity.type === "paid" && Number(amenity.price) > 0;
    if (isPaid) {
      const isAdmin = await this.canManageAmenities(societyId, membership?.role);
      if (!isAdmin) {
        throw new AppError(
          "Online payment is required to book this paid amenity. Please pay online or visit the society office to pay in cash.",
          400
        );
      }
    }

    const amount = isPaid ? Number(amenity.price) : 0;
    const booking = await Booking.create({
      societyId,
      amenityId,
      userId,
      unitId,
      unitLabel,
      unitBlock,
      ...residentSnap,
      date: data.date,
      slot,
      status: "booked",
      amount,
      fee: 0,
      totalAmount: amount,
      method: isPaid ? "Cash" : "Free",
      paymentGateway: isPaid ? "cash" : "free",
      gatewayStatus: isPaid ? "cash" : "free",
      receiptNo: isPaid ? this.buildReceiptNo(amenityId) : null,
      paidOn: isPaid ? new Date() : null,
      recordedBy: userId,
      isActive: true,
    });

    this.notifyBookingConfirmed(societyId, userId, amenity, booking);
    return booking;
  }

  async createPaymentOrder(societyId, amenityId, userId, membership, data) {
    const { amenity, slot, unitId, unitLabel, unitBlock, residentSnap } = await this.validateBookingEligibility(
      societyId,
      amenityId,
      userId,
      membership,
      data.date,
      data.slot
    );

    const baseAmount = Number(amenity.price) || 0;
    if (amenity.type !== "paid" || baseAmount <= 0) {
      throw new AppError("This amenity is free and does not require online payment", 400);
    }

    const cashfreeService = require("../../shared/services/cashfree.service");
    const { createOrder: createRazorpayOrder } = require("../../shared/services/razorpay.service");
    const receipt = `amn_${String(amenityId).slice(-6)}_${String(userId).slice(-6)}`;

    let order = null;
    let paymentGateway = "cashfree";

    if (cashfreeService.isCashfreeConfigured()) {
      const society = await Society.findById(societyId)
        .select("name contactEmail contactPhone bankDetails cashfreeVendorId")
        .lean();
      let vendorId = society?.cashfreeVendorId;
      if (!vendorId && society?.bankDetails?.accountNumber && society?.bankDetails?.ifsc) {
        vendorId = await cashfreeService.createOrUpdateVendor(society);
        if (vendorId) {
          await Society.findByIdAndUpdate(societyId, { cashfreeVendorId: vendorId });
        }
      }

      const user = await User.findById(userId).select("name email phone").lean();
      order = await cashfreeService.createOrder({
        amount: baseAmount,
        receipt,
        customer: {
          id: userId,
          name: user?.name,
          email: user?.email,
          phone: user?.phone,
        },
        splitVendorId: vendorId || null,
        splitAmount: baseAmount,
        orderNote: `Amenity: ${amenity.name} (${data.date} ${slot})`,
      });
      order.gateway = "cashfree";
      paymentGateway = "cashfree";
    } else {
      order = await createRazorpayOrder({ amount: baseAmount, receipt });
      order.gateway = "razorpay";
      paymentGateway = "razorpay";
    }

    const pendingBooking = await Booking.create({
      societyId,
      amenityId,
      userId,
      unitId,
      unitLabel,
      unitBlock,
      ...residentSnap,
      date: data.date,
      slot,
      status: "pending_payment",
      amount: baseAmount,
      fee: order.fee || 0,
      totalAmount: order.total || baseAmount,
      method: paymentGateway === "cashfree" ? "Cashfree" : "Razorpay",
      paymentGateway,
      gatewayStatus: "created",
      orderId: order.id,
      cfOrderId: order.cfOrderId || null,
      paymentSessionId: order.paymentSessionId || null,
      razorpayOrderId: order.id,
      recordedBy: userId,
      isActive: false,
    });

    return {
      ...order,
      bookingId: pendingBooking._id,
      amenityName: amenity.name,
      date: data.date,
      slot,
    };
  }

  async verifyPayment(societyId, amenityId, userId, data) {
    const orderId = data.orderId || data.razorpayOrderId || data.cfOrderId;
    let paymentId = data.paymentId || data.cfPaymentId || data.razorpayPaymentId;
    const signature = data.signature || data.razorpaySignature;

    if (!orderId) {
      throw new AppError("Missing payment order ID", 400);
    }

    const pendingBooking = await Booking.findOne({
      societyId,
      amenityId,
      $or: [{ orderId }, { cfOrderId: orderId }, { razorpayOrderId: orderId }],
    });
    if (!pendingBooking) {
      throw new AppError("Booking payment order not found. Please initiate booking again.", 404);
    }

    if (String(pendingBooking.userId) !== String(userId)) {
      throw new AppError("Unauthorized to verify this booking payment", 403);
    }

    // Idempotent return if webhook already confirmed it
    if (pendingBooking.status === "booked" && pendingBooking.gatewayStatus === "paid") {
      return pendingBooking;
    }

    const isCashfree =
      pendingBooking.paymentGateway === "cashfree" ||
      String(orderId).startsWith("amn_") ||
      String(orderId).startsWith("cf_") ||
      String(orderId).startsWith("split_");
    const isMock = String(orderId).includes("mock") || String(paymentId).includes("mock");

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

    const amenity = await this.getById(societyId, amenityId);

    // Re-check slot capacity & duplicate user booking before confirming
    const [bookedCount, existingUserBooking] = await Promise.all([
      Booking.countDocuments({
        societyId,
        amenityId,
        date: pendingBooking.date,
        slot: pendingBooking.slot,
        status: "booked",
        isActive: true,
        _id: { $ne: pendingBooking._id },
      }),
      Booking.findOne({
        societyId,
        amenityId,
        userId: pendingBooking.userId,
        date: pendingBooking.date,
        slot: pendingBooking.slot,
        status: "booked",
        isActive: true,
        _id: { $ne: pendingBooking._id },
      }),
    ]);

    if (existingUserBooking) {
      return existingUserBooking;
    }
    if (bookedCount >= amenity.capacity) {
      throw new AppError(
        amenity.bookingMode === "full_day" ? "This date was just fully booked" : "This slot was just fully booked",
        409
      );
    }

    pendingBooking.status = "booked";
    pendingBooking.isActive = true;
    pendingBooking.gatewayStatus = "paid";
    pendingBooking.paymentGateway = isCashfree ? "cashfree" : "razorpay";
    pendingBooking.method = isCashfree ? "Cashfree" : "Razorpay";
    pendingBooking.cashfreePaymentId = isCashfree ? paymentId || null : null;
    pendingBooking.razorpayPaymentId = paymentId || null;
    pendingBooking.razorpaySignature = signature || null;
    pendingBooking.paidOn = new Date();
    pendingBooking.receiptNo = pendingBooking.receiptNo || this.buildReceiptNo(amenityId);
    // Preserve existing point-in-time snapshot; only backfill if missing
    if (!pendingBooking.residentName && !pendingBooking.ownerName) {
      const snap = await this.resolveBookingUnitAndSnapshot(societyId, pendingBooking.userId, null);
      if (!pendingBooking.unitId && snap.unitId) pendingBooking.unitId = snap.unitId;
      if (!pendingBooking.unitLabel && snap.unitLabel) pendingBooking.unitLabel = snap.unitLabel;
      if (!pendingBooking.unitBlock && snap.unitBlock) pendingBooking.unitBlock = snap.unitBlock;
      Object.assign(pendingBooking, snap.residentSnap);
    }
    await pendingBooking.save();

    try {
      socketHelper.emitToSociety(String(societyId), "amenity:payment_success", {
        bookingId: pendingBooking._id,
        amenityId: pendingBooking.amenityId,
        userId: pendingBooking.userId,
        date: pendingBooking.date,
        slot: pendingBooking.slot,
        amount: pendingBooking.amount,
      });
    } catch (_) {}

    this.notifyBookingConfirmed(societyId, userId, amenity, pendingBooking);
    return pendingBooking;
  }

  async cancel(societyId, bookingId, userId, role) {
    const booking = await Booking.findOne({ _id: bookingId, societyId, isActive: true });
    if (!booking) throw new AppError("Booking not found", 404);
    let isAdmin = ["super_admin", "society_admin"].includes(role);
    if (!isAdmin) {
      try {
        const society = await Society.findById(societyId).select("rolePermissions").lean();
        isAdmin = hasPermission(role, "manage_amenities", society?.rolePermissions);
      } catch {}
    }
    if (!isAdmin && String(booking.userId) !== String(userId)) {
      throw new AppError("You can only cancel your own bookings", 403);
    }
    if (booking.status === "cancelled") throw new AppError("Already cancelled", 400);

    booking.status = "cancelled";
    await booking.save();

    try {
      const { notificationService } = require("../notification/notification.service");
      notificationService.createNotification({
        societyId,
        userId: booking.userId,
        title: "Amenity Booking Cancelled",
        body: `Your booking for ${booking.date} (${booking.slot}) has been cancelled.`,
        type: "amenity",
        link: "/amenities/history",
        metadata: { bookingId: String(booking._id) },
      }).catch(() => {});
    } catch (_) {}

    return booking;
  }

  async enrichBookingsWithResidentSnapshot(societyId, bookings) {
    if (!Array.isArray(bookings) || bookings.length === 0) return [];

    const unitIdsNeedingHistory = [
      ...new Set(
        bookings
          .filter((b) => b.unitId && !b.residentName && !b.ownerName && !b.tenantName)
          .map((b) => String(b.unitId._id || b.unitId))
      ),
    ];
    const historyIndex = unitIdsNeedingHistory.length
      ? await buildUnitHistoryIndex(societyId, unitIdsNeedingHistory)
      : new Map();

    return bookings.map((b) => {
      const unitObj = b.unitId && typeof b.unitId === "object" ? b.unitId : null;
      const unitIdStr = unitObj?._id ? String(unitObj._id) : b.unitId ? String(b.unitId) : null;
      const display = resolveRecordDisplayResident(
        b,
        unitObj,
        unitIdStr ? historyIndex.get(unitIdStr) : [],
        b.paidOn || b.createdAt
      );

      const safeUnit = unitObj
        ? {
            _id: unitObj._id,
            label: unitObj.label,
            block: unitObj.block,
            doorNo: unitObj.doorNo,
            unitNumber: unitObj.unitNumber,
          }
        : b.unitId || null;

      return {
        ...b,
        unitId: safeUnit,
        unitLabel:
          b.unitLabel ||
          unitObj?.label ||
          unitObj?.doorNo ||
          (unitObj?.unitNumber ? String(unitObj.unitNumber) : null),
        unitBlock: b.unitBlock || unitObj?.block || null,
        residentName: b.residentName || display.residentName || b.userId?.name || "Resident",
        residentPhone: b.residentPhone || display.residentPhone || b.userId?.phone || "",
        residentRole: b.residentRole || display.residentRole || null,
        ownerName: b.ownerName || display.ownerName || null,
        ownerPhone: b.ownerPhone || display.ownerPhone || "",
        tenantName: b.tenantName || display.tenantName || null,
        tenantPhone: b.tenantPhone || display.tenantPhone || "",
      };
    });
  }

  async myBookings(societyId, userId) {
    const bookings = await Booking.find({
      societyId,
      userId,
      isActive: true,
      status: { $in: ["booked", "cancelled"] },
    })
      .populate("amenityId", "name type price capacity")
      .populate({
        path: "unitId",
        select: "label block doorNo unitNumber ownerId tenantId",
        populate: [
          { path: "ownerId", select: "name phone" },
          { path: "tenantId", select: "name phone" },
        ],
      })
      .sort({ date: -1, createdAt: -1 })
      .lean();
    return this.enrichBookingsWithResidentSnapshot(societyId, bookings);
  }

  async allBookings(societyId, amenityId, date) {
    const filter = { societyId, isActive: true, status: { $in: ["booked", "cancelled"] } };
    if (amenityId) filter.amenityId = amenityId;
    if (date) filter.date = date;
    const bookings = await Booking.find(filter)
      .populate("amenityId", "name type price")
      .populate("userId", "name phone")
      .populate({
        path: "unitId",
        select: "label block doorNo unitNumber ownerId tenantId",
        populate: [
          { path: "ownerId", select: "name phone" },
          { path: "tenantId", select: "name phone" },
        ],
      })
      .sort({ date: -1, slot: 1 })
      .lean();
    return this.enrichBookingsWithResidentSnapshot(societyId, bookings);
  }

  mapAmenity(a) {
    return {
      id: a._id,
      name: a.name,
      description: a.description,
      category: a.category,
      type: a.type,
      capacity: a.capacity,
      price: a.price,
      slots: a.slots,
      bookingMode: a.bookingMode || "slot",
      openTime: a.openTime,
      closeTime: a.closeTime,
      isActive: a.isActive,
      createdAt: a.createdAt,
    };
  }
}

module.exports = new AmenityService();
