const { MaintenancePayment, MaintenanceCycle } = require("../maintenance/maintenance.model");
const { CollectionUnitPayment, Collection } = require("../collections/collection.model");
const { SubscriptionPayment } = require("../society/subscription-payment.model");
const { Booking, Amenity } = require("../amenity/amenity.model");
const { Society } = require("../society/society.model");
const logger = require("../../config/logger");
const socketHelper = require("../../socket");
const { resolveUnitResidentSnapshot } = require("../../shared/utils/resident-snapshot");
const { runInTransaction } = require("../../shared/utils/db-transaction");

class PaymentService {
  /**
   * Process a verified Cashfree Webhook event
   */
  async processCashfreeWebhook(eventData) {
    const { type, data } = eventData || {};
    logger.info(`Received Cashfree webhook: type=${type}`);

    // Handle Easy Split Vendor Status Change webhooks
    const vendorPayload = data?.vendor || (data?.vendor_id ? data : null);
    if (
      vendorPayload?.vendor_id &&
      (String(type || "").includes("VENDOR") || (!data?.order && vendorPayload?.status))
    ) {
      return this.processVendorStatusWebhook(vendorPayload);
    }

    if (type !== "PAYMENT_SUCCESS_WEBHOOK" && type !== "ORDER_PAID") {
      logger.info(`Ignoring non-success Cashfree event: ${type}`);
      return { handled: false, reason: "event_ignored" };
    }

    const order = data?.order;
    const payment = data?.payment;
    const orderId = order?.order_id;
    const cfPaymentId = payment?.cf_payment_id ? String(payment.cf_payment_id) : null;

    if (!orderId) {
      logger.warn("Cashfree webhook missing order_id");
      return { handled: false, reason: "missing_order_id" };
    }

    // 1. Check if order matches a Maintenance payment
    const maintPayment = await MaintenancePayment.findOne({
      $or: [
        { cfOrderId: orderId },
        { razorpayOrderId: orderId },
      ],
    });

    if (maintPayment) {
      if (maintPayment.gatewayStatus === "paid") {
        logger.info(`Maintenance payment already marked paid for order ${orderId}`);
        return { handled: true, type: "maintenance", alreadyPaid: true };
      }

      const cycle = await MaintenanceCycle.findById(maintPayment.cycleId).lean();
      const year = cycle?.year || new Date().getFullYear();
      const month = String(cycle?.month || new Date().getMonth() + 1).padStart(2, "0");
      const unitSuffix = String(maintPayment.unitId).slice(-4).toUpperCase();
      const receiptNo = `RCPT-${year}${month}-${unitSuffix}`;

      maintPayment.gatewayStatus = "paid";
      maintPayment.paymentGateway = "cashfree";
      maintPayment.cashfreePaymentId = cfPaymentId;
      maintPayment.method = "Cashfree";
      maintPayment.paidOn = payment?.payment_time ? new Date(payment.payment_time) : new Date();
      maintPayment.receiptNo = maintPayment.receiptNo || receiptNo;
      maintPayment.isActive = true;
      if (!maintPayment.residentName && !maintPayment.ownerName) {
        const snap = await resolveUnitResidentSnapshot(maintPayment.societyId, maintPayment.unitId, maintPayment.recordedBy);
        Object.assign(maintPayment, snap);
      }
      await maintPayment.save();

      logger.info(`Maintenance payment marked paid via Cashfree webhook: ${maintPayment._id}`);

      // Realtime notification
      try {
        socketHelper.emitToSociety(String(maintPayment.societyId), "maintenance:payment_success", {
          paymentId: maintPayment._id,
          unitId: maintPayment.unitId,
          cycleId: maintPayment.cycleId,
          amount: maintPayment.totalAmount,
        });
      } catch (_) {}

      return { handled: true, type: "maintenance", paymentId: maintPayment._id };
    }

    // 2. Check if order matches a Collection unit payment
    const colPayment = await CollectionUnitPayment.findOne({
      $or: [
        { cfOrderId: orderId },
        { razorpayOrderId: orderId },
      ],
    });

    if (colPayment) {
      if (colPayment.gatewayStatus === "paid") {
        return { handled: true, type: "collection", alreadyPaid: true };
      }

      colPayment.gatewayStatus = "paid";
      colPayment.paymentGateway = "cashfree";
      colPayment.cashfreePaymentId = cfPaymentId;
      colPayment.method = "Cashfree";
      colPayment.paidOn = payment?.payment_time ? new Date(payment.payment_time) : new Date();
      colPayment.receiptNo = colPayment.receiptNo || `COL-${String(colPayment.unitId).slice(-4).toUpperCase()}-${Date.now().toString().slice(-4)}`;
      colPayment.isActive = true;
      if (!colPayment.residentName && !colPayment.ownerName) {
        const snap = await resolveUnitResidentSnapshot(colPayment.societyId, colPayment.unitId, colPayment.recordedBy);
        Object.assign(colPayment, snap);
      }
      await colPayment.save();

      logger.info(`Collection payment marked paid via Cashfree webhook: ${colPayment._id}`);

      return { handled: true, type: "collection", paymentId: colPayment._id };
    }

    // 3. Check if order matches a Society Subscription payment
    const subPayment = await SubscriptionPayment.findOne({
      $or: [
        { cfOrderId: orderId },
        { orderId: orderId },
        { transactionId: orderId },
      ],
    });

    if (subPayment) {
      if (subPayment.status === "paid") {
        return { handled: true, type: "subscription", alreadyPaid: true };
      }

      await runInTransaction(async (session) => {
        const opts = session ? { session } : {};
        subPayment.status = "paid";
        subPayment.gateway = "Cashfree";
        subPayment.cashfreePaymentId = cfPaymentId;
        subPayment.paidAt = payment?.payment_time ? new Date(payment.payment_time) : new Date();
        await subPayment.save(opts);

        await Society.findByIdAndUpdate(
          subPayment.societyId,
          {
            isSubscriptionPaid: true,
            subscriptionPlan: subPayment.plan,
            subscriptionBilling: subPayment.billingCycle,
            subscriptionExpiresAt: subPayment.periodEnd,
          },
          opts
        );
      });

      logger.info(`Society subscription marked paid via Cashfree webhook for society ${subPayment.societyId}`);

      // Sync freelancer/referral status on initial subscription payment
      try {
        const paidSociety = await Society.findById(subPayment.societyId).lean();
        if (paidSociety?.referredByFreelancer || paidSociety?.referralType === "freelancer") {
          const freelancerService = require("../freelancer/freelancer.service");
          await freelancerService.markSocietyPaid(
            subPayment.societyId,
            subPayment.amount,
            subPayment.paidAt || new Date()
          );
        } else if (paidSociety?.appliedReferralCode) {
          const { Referral } = require("../referral/referral.model");
          const referral = await Referral.findOne({ referredSociety: subPayment.societyId });
          if (referral && referral.status === "REGISTERED") {
            referral.status = "PAID";
            referral.paidAt = subPayment.paidAt || new Date();
            referral.giftStatus = "PENDING_GIFT";
            await referral.save();
          }
        }
      } catch (refErr) {
        logger.error("Failed to sync referral/freelancer on subscription webhook:", refErr.message);
      }

      return { handled: true, type: "subscription", paymentId: subPayment._id };
    }

    // 4. Check if order matches an Amenity Booking payment
    const amenityBooking = await Booking.findOne({
      $or: [
        { orderId: orderId },
        { cfOrderId: orderId },
        { razorpayOrderId: orderId },
      ],
    });

    if (amenityBooking) {
      if (amenityBooking.status === "booked" && amenityBooking.gatewayStatus === "paid") {
        logger.info(`Amenity booking already marked paid for order ${orderId}`);
        return { handled: true, type: "amenity", alreadyPaid: true };
      }

      const amenity = await Amenity.findById(amenityBooking.amenityId).lean();
      if (amenity) {
        const bookedCount = await Booking.countDocuments({
          societyId: amenityBooking.societyId,
          amenityId: amenityBooking.amenityId,
          date: amenityBooking.date,
          slot: amenityBooking.slot,
          status: "booked",
          isActive: true,
          _id: { $ne: amenityBooking._id },
        });
        if (bookedCount >= amenity.capacity) {
          logger.warn(`Amenity slot capacity exceeded on webhook for booking ${amenityBooking._id}`);
          return { handled: false, reason: "slot_capacity_exceeded" };
        }
      }

      amenityBooking.status = "booked";
      amenityBooking.isActive = true;
      amenityBooking.gatewayStatus = "paid";
      amenityBooking.paymentGateway = "cashfree";
      amenityBooking.method = "Cashfree";
      amenityBooking.cashfreePaymentId = cfPaymentId;
      amenityBooking.paidOn = payment?.payment_time ? new Date(payment.payment_time) : new Date();
      amenityBooking.receiptNo =
        amenityBooking.receiptNo ||
        `AMN-${String(amenityBooking.amenityId).slice(-4).toUpperCase()}-${Date.now().toString().slice(-6)}`;
      if (!amenityBooking.residentName && !amenityBooking.ownerName) {
        if (amenityBooking.unitId) {
          const snap = await resolveUnitResidentSnapshot(
            amenityBooking.societyId,
            amenityBooking.unitId,
            amenityBooking.userId || amenityBooking.recordedBy
          );
          Object.assign(amenityBooking, snap);
        }
        if (!amenityBooking.unitLabel && amenityBooking.unitId) {
          const { Unit } = require("../unit/unit.model");
          const unitDoc = await Unit.findById(amenityBooking.unitId).select("label doorNo block unitNumber").lean();
          if (unitDoc) {
            amenityBooking.unitLabel = unitDoc.label || unitDoc.doorNo || (unitDoc.unitNumber ? String(unitDoc.unitNumber) : null);
            amenityBooking.unitBlock = amenityBooking.unitBlock || unitDoc.block || null;
          }
        }
      }
      await amenityBooking.save();

      logger.info(`Amenity booking marked paid via Cashfree webhook: ${amenityBooking._id}`);

      try {
        socketHelper.emitToSociety(String(amenityBooking.societyId), "amenity:payment_success", {
          bookingId: amenityBooking._id,
          amenityId: amenityBooking.amenityId,
          userId: amenityBooking.userId,
          date: amenityBooking.date,
          slot: amenityBooking.slot,
          amount: amenityBooking.amount,
        });
      } catch (_) {}

      try {
        const { notificationService } = require("../notification/notification.service");
        const slotText = amenityBooking.slot === "full_day" ? "Full Day" : amenityBooking.slot;
        notificationService.createNotification({
          societyId: amenityBooking.societyId,
          userId: amenityBooking.userId,
          title: "Amenity Booking Confirmed",
          body: `Booking confirmed for ${amenity?.name || "Amenity"} on ${amenityBooking.date} (${slotText}). Amount ₹${amenityBooking.amount} (Cashfree).`,
          type: "amenity",
          link: "/amenities/history",
          metadata: {
            bookingId: String(amenityBooking._id),
            amenityId: String(amenityBooking.amenityId),
            receiptNo: amenityBooking.receiptNo,
          },
        }).catch(() => {});
      } catch (_) {}

      return { handled: true, type: "amenity", bookingId: amenityBooking._id };
    }

    logger.warn(`No pending payment found matching Cashfree orderId ${orderId}`);
    return { handled: false, reason: "order_not_found" };
  }

  /**
   * Process Cashfree Easy Split Vendor Status Change webhook events
   */
  async processVendorStatusWebhook(vendorPayload) {
    const vendorId = String(vendorPayload?.vendor_id || "").trim();
    if (!vendorId) {
      return { handled: false, reason: "missing_vendor_id" };
    }

    const rawStatus = String(vendorPayload?.status || "PENDING").trim().toUpperCase();
    const rawDocs = Array.isArray(vendorPayload?.related_docs) ? vendorPayload.related_docs : [];
    const docs = rawDocs.map((d) => ({
      docName: d.doc_name || d.docName || "",
      status: String(d.status || "").trim().toUpperCase(),
      remarks: String(d.remarks || "").trim(),
    }));
    const remarkParts = [];
    if (vendorPayload?.remarks && String(vendorPayload.remarks).trim()) {
      remarkParts.push(String(vendorPayload.remarks).trim());
    }
    for (const d of docs) {
      if (d.status && d.status !== "VERIFIED" && d.remarks) {
        const label = d.docName ? `${d.docName}: ${d.remarks}` : d.remarks;
        if (!remarkParts.includes(label)) remarkParts.push(label);
      }
    }
    const remarks = remarkParts.join(" · ");

    let society = await Society.findOne({ cashfreeVendorId: vendorId });
    if (!society && vendorId.startsWith("soc_")) {
      const candidateId = vendorId.slice(4);
      if (candidateId.length === 24) {
        society = await Society.findById(candidateId);
      }
    }

    if (!society) {
      logger.warn(`No society found matching Cashfree vendorId ${vendorId}`);
      return { handled: false, reason: "vendor_society_not_found" };
    }

    const prevStatus = society.cashfreeVendorStatus;
    society.cashfreeVendorId = vendorId;
    society.cashfreeVendorStatus = rawStatus;
    society.cashfreeVendorRemarks = remarks;
    if (docs.length > 0) {
      society.cashfreeVendorDocs = docs;
    }
    society.cashfreeLastSyncedAt = new Date();
    await society.save();

    try {
      if (socketHelper.emitSocietyChange) {
        socketHelper.emitSocietyChange("update", society);
      } else {
        socketHelper.emitToSociety(String(society._id), "society:change", {
          action: "update",
          id: society._id,
          society,
        });
      }
    } catch (_) {}

    if (prevStatus !== rawStatus && (rawStatus === "ACTIVE" || rawStatus !== "PENDING")) {
      try {
        const { Membership } = require("../membership/membership.model");
        const { notificationService } = require("../notification/notification.service");
        const adminMembers = await Membership.find({
          societyId: society._id,
          role: "society_admin",
          isActive: true,
        })
          .select("userId")
          .lean();

        const isApproved = rawStatus === "ACTIVE";
        const title = isApproved
          ? "Bank Details Approved by Cashfree"
          : "Cashfree Bank Verification Update";
        const body = isApproved
          ? `Your society bank account for ${society.name} is now verified and active on Cashfree. Online payments are enabled.`
          : `Cashfree updated your bank verification status to ${rawStatus.replace(/_/g, " ")}${remarks ? `: ${remarks}` : "."}`;

        for (const admin of adminMembers) {
          if (!admin.userId) continue;
          notificationService
            .createNotification({
              societyId: society._id,
              userId: admin.userId,
              title,
              body,
              type: isApproved ? "system" : "urgent",
              link: "/society/bank-details",
            })
            .catch(() => {});
        }
      } catch (_) {}
    }

    logger.info(`Updated society ${society._id} Cashfree vendor ${vendorId} status -> ${rawStatus}`);
    return { handled: true, type: "vendor_status", societyId: society._id, status: rawStatus };
  }
}

module.exports = new PaymentService();
