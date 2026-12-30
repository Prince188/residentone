const mongoose = require("mongoose");
const crypto = require("crypto");
const { Society } = require("./society.model");
const { SubscriptionPayment } = require("./subscription-payment.model");
const { User } = require("../user/user.model");
const { Membership } = require("../membership/membership.model");
const { AppError } = require("../../shared/utils/errors");
const {
  PLAN_RATES,
  SUBSCRIPTION_PLANS,
  SUBSCRIPTION_PER_UNIT_MONTHLY_RATE,
  SUBSCRIPTION_PRICING,
} = require("../../shared/types");
const unitService = require("../unit/unit.service");

function normalizeBillingCycle(billingCycle = "yearly") {
  if (["semi_annual", "half_yearly", "6months"].includes(billingCycle)) return "semi_annual";
  if (["24months", "two_years"].includes(billingCycle)) return "24months";
  if (["36months", "three_years"].includes(billingCycle)) return "36months";
  return "yearly";
}

function calculateStandardSubscriptionAmount(unitsCount = 1, billingCycle = "yearly") {
  const units = Math.max(1, Number(unitsCount) || 1);
  const normalized = normalizeBillingCycle(billingCycle);
  const pricing = SUBSCRIPTION_PRICING[normalized] || SUBSCRIPTION_PRICING.yearly;
  const months = pricing.months;
  const extraMonths = pricing.extraMonths || 0;
  const totalMonths = pricing.totalMonths || months + extraMonths;
  const ratePerUnitMonth = SUBSCRIPTION_PER_UNIT_MONTHLY_RATE;
  const amount = units * ratePerUnitMonth * months;
  return {
    units,
    billingCycle: normalized,
    isSemiAnnual: normalized === "semi_annual",
    months,
    extraMonths,
    totalMonths,
    ratePerUnitMonth,
    ratePerUnitPeriod: ratePerUnitMonth * months,
    amount,
    monthlyFee: units * ratePerUnitMonth,
  };
}

class SocietyService {
  async findById(id) {
    if (!mongoose.Types.ObjectId.isValid(id)) return null;
    return Society.findById(id).populate("approvedBy", "name email");
  }

  async findAll(filters = {}) {
    const query = {};
    if (filters.city) query.city = filters.city;
    if (filters.isActive !== undefined) query.isActive = filters.isActive;
    return Society.find(query);
  }

  async listForAdmin(filters = {}) {
    const query = {};
    if (filters.status) {
      if (filters.status === "active_paid") {
        query.status = "active";
        query.isSubscriptionPaid = true;
      } else if (filters.status === "approved") {
        query.status = "active";
      } else if (filters.status === "unpaid") {
        query.status = "active";
        query.isSubscriptionPaid = { $ne: true };
      } else if (filters.status === "expiring_soon") {
        query.status = "active";
        query.isSubscriptionPaid = true;
        const now = new Date();
        const in15d = new Date(Date.now() + 15 * 24 * 60 * 60 * 1000);
        query.subscriptionExpiresAt = { $gte: now, $lte: in15d };
      } else if (filters.status === "expired") {
        query.status = "active";
        query.isSubscriptionPaid = true;
        query.subscriptionExpiresAt = { $lt: new Date() };
      } else if (filters.status === "churned" || filters.status === "freeze") {
        query.status = { $in: ["churned", "archived"] };
      } else {
        query.status = filters.status;
      }
    }

    if (filters.paid === "true") {
      query.isSubscriptionPaid = true;
    } else if (filters.paid === "false") {
      query.isSubscriptionPaid = { $ne: true };
    }

    if (filters.search) {
      const rx = new RegExp(filters.search.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), "i");
      query.$or = [{ name: rx }, { city: rx }];
    }
    return Society.find(query).sort({ createdAt: -1 });
  }

  async countByStatus(status) {
    const query = status ? { status } : {};
    return Society.countDocuments(query);
  }

  async stats() {
    const { Unit } = require("../unit/unit.model");
    const { User } = require("../user/user.model");
    const { Membership } = require("../membership/membership.model");
    const { Visitor } = require("../visitor/visitor.model");
    const { Notice } = require("../notice/notice.model");
    const { Complaint } = require("../complaint/complaint.model");
    const { Notification } = require("../notification/notification.model");
    const { MaintenancePayment } = require("../maintenance/maintenance.model");
    const { Collection, CollectionPayment } = require("../collections/collection.model");
    const { OtpLog } = require("../otp/otp.model");
    const { SubscriptionPayment } = require("./subscription-payment.model");

    const now = new Date();
    const startOfThisMonth = new Date(now.getFullYear(), now.getMonth(), 1);
    const startOfLastMonth = new Date(now.getFullYear(), now.getMonth() - 1, 1);
    const endOfLastMonth = new Date(now.getFullYear(), now.getMonth(), 0, 23, 59, 59, 999);
    const last24h = new Date(Date.now() - 24 * 60 * 60 * 1000);
    const last30d = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000);
    const sevenDaysAgo = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000);

    const [
      totalSocieties,
      activeSocieties,
      pendingSocieties,
      trialSocieties,
      suspendedSocieties,
      churnedSocieties,
      archivedSocieties,
      rejectedSocieties,
      newSocietiesThisMonth,
      newSocietiesLastMonth,
      totalUnits,
      newUnitsThisMonth,
      totalRegisteredUsers,
      activeUsersCount,
      dau,
      mau,
      residentMemberships,
      newResidentsThisMonth,
      supportTickets,
      reportedIssues,
      failedPayments,
      overduePayments,
      visitorsLogged,
      deliveriesLogged,
      complaintsCreated,
      maintenanceTransactions,
      notificationsSent,
      paymentTotalsAgg,
      recentSocietiesRaw,
      recentComplaintsRaw,
      recentPaymentsRaw,
      allSocietiesRaw,
      monthlyPaymentsRaw,
      pendingAdminsCount,
      otpEmailSent,
      otpSmsSent,
      otpTotalSent,
      activeLinkedUsers,
      newSubscriptionsThisMonth,
      subscriptionTotalsAgg,
      monthlySubscriptionPaymentsRaw,
      paidSocietiesRaw,
      collectionTotalsAgg,
      activeCollectionDrivesCount,
    ] = await Promise.all([
      Society.countDocuments({}),
      Society.countDocuments({ status: "active" }),
      Society.countDocuments({ status: "pending" }),
      Society.countDocuments({ status: "trial" }),
      Society.countDocuments({ status: "suspended" }),
      Society.countDocuments({ status: { $in: ["churned", "archived"] } }),
      Society.countDocuments({ status: "archived" }),
      Society.countDocuments({ status: "rejected" }),
      Society.countDocuments({ createdAt: { $gte: startOfThisMonth } }),
      Society.countDocuments({ createdAt: { $gte: startOfLastMonth, $lte: endOfLastMonth } }),
      Unit.countDocuments({ isActive: true }).catch(() => 0),
      Unit.countDocuments({ createdAt: { $gte: startOfThisMonth } }).catch(() => 0),
      User.countDocuments({}).catch(() => 0),
      User.countDocuments({ isActive: true }).catch(() => 0),
      User.countDocuments({ updatedAt: { $gte: last24h } }).catch(() => 0),
      User.countDocuments({ updatedAt: { $gte: last30d } }).catch(() => 0),
      Membership.distinct("userId", { role: { $in: ["owner", "tenant"] }, isActive: true }).catch(() => []),
      Membership.distinct("userId", { role: { $in: ["owner", "tenant"] }, joinedAt: { $gte: startOfThisMonth } }).catch(() => []),
      Complaint.countDocuments({ status: { $in: ["open", "in_progress"] } }).catch(() => 0),
      Complaint.countDocuments({ priority: { $in: ["high", "urgent"] }, status: { $in: ["open", "in_progress"] } }).catch(() => 0),
      MaintenancePayment.countDocuments({ gatewayStatus: "failed" }).catch(() => 0),
      MaintenancePayment.countDocuments({
        gatewayStatus: "created",
        createdAt: { $lte: sevenDaysAgo },
      }).catch(() => 0),
      Visitor.countDocuments({ visitorType: { $ne: "delivery" } }).catch(() => 0),
      Visitor.countDocuments({ visitorType: "delivery" }).catch(() => 0),
      Complaint.countDocuments({}).catch(() => 0),
      MaintenancePayment.countDocuments({}).catch(() => 0),
      Notification.countDocuments({}).catch(() => 0),
      MaintenancePayment.aggregate([
        { $match: { gatewayStatus: { $in: ["paid", "cash"] }, isActive: { $ne: false } } },
        {
          $group: {
            _id: null,
            total: { $sum: "$amount" },
            count: { $sum: 1 },
            onlineTotal: {
              $sum: {
                $cond: [
                  { $or: [{ $eq: ["$gatewayStatus", "paid"] }, { $in: ["$paymentGateway", ["cashfree", "razorpay"]] }] },
                  "$amount",
                  0,
                ],
              },
            },
            onlineCount: {
              $sum: {
                $cond: [
                  { $or: [{ $eq: ["$gatewayStatus", "paid"] }, { $in: ["$paymentGateway", ["cashfree", "razorpay"]] }] },
                  1,
                  0,
                ],
              },
            },
            offlineTotal: {
              $sum: {
                $cond: [
                  { $and: [{ $ne: ["$gatewayStatus", "paid"] }, { $not: [{ $in: ["$paymentGateway", ["cashfree", "razorpay"]] }] }] },
                  "$amount",
                  0,
                ],
              },
            },
            offlineCount: {
              $sum: {
                $cond: [
                  { $and: [{ $ne: ["$gatewayStatus", "paid"] }, { $not: [{ $in: ["$paymentGateway", ["cashfree", "razorpay"]] }] }] },
                  1,
                  0,
                ],
              },
            },
          },
        },
      ]).read(require("../../config/database").getAnalyticsReadPreference()).catch(() => []),
      Society.find({}).sort({ createdAt: -1 }).limit(5).lean().catch(() => []),
      Complaint.find({ status: { $in: ["open", "in_progress"] } })
        .populate("societyId", "name")
        .sort({ createdAt: -1 })
        .limit(5)
        .lean()
        .catch(() => []),
      MaintenancePayment.find({})
        .populate("societyId", "name")
        .sort({ paidOn: -1 })
        .limit(5)
        .lean()
        .catch(() => []),
      Society.find({}, "name status city totalUnits subscriptionPlan subscriptionBilling subscriptionStartedAt subscriptionExpiresAt isSubscriptionPaid createdAt").lean().catch(() => []),
      MaintenancePayment.aggregate([
        { $match: { gatewayStatus: { $in: ["paid", "cash"] }, isActive: { $ne: false } } },
        {
          $group: {
            _id: {
              year: { $year: { $ifNull: ["$paidOn", "$createdAt"] } },
              month: { $month: { $ifNull: ["$paidOn", "$createdAt"] } },
            },
            total: { $sum: "$amount" },
            count: { $sum: 1 },
          },
        },
      ]).catch(() => []),
      Society.countDocuments({
        status: "active",
        $or: [{ societyAdmin: null }, { societyAdmin: { $exists: false } }],
      }).catch(() => 0),
      OtpLog.countDocuments({ channel: "email" }).catch(() => 0),
      OtpLog.countDocuments({ channel: "sms" }).catch(() => 0),
      OtpLog.countDocuments({}).catch(() => 0),
      Membership.distinct("userId", { isActive: true }).catch(() => []),
      Society.countDocuments({ status: "active", createdAt: { $gte: startOfThisMonth } }).catch(() => 0),
      SubscriptionPayment.aggregate([
        { $match: { status: "paid" } },
        {
          $group: {
            _id: null,
            total: { $sum: "$amount" },
            count: { $sum: 1 },
            onlineTotal: {
              $sum: {
                $cond: [
                  { $or: [{ $eq: ["$gatewayStatus", "paid"] }, { $in: ["$paymentGateway", ["cashfree", "razorpay"]] }] },
                  "$amount",
                  0,
                ],
              },
            },
            onlineCount: {
              $sum: {
                $cond: [
                  { $or: [{ $eq: ["$gatewayStatus", "paid"] }, { $in: ["$paymentGateway", ["cashfree", "razorpay"]] }] },
                  1,
                  0,
                ],
              },
            },
            offlineTotal: {
              $sum: {
                $cond: [
                  { $and: [{ $ne: ["$gatewayStatus", "paid"] }, { $not: [{ $in: ["$paymentGateway", ["cashfree", "razorpay"]] }] }] },
                  "$amount",
                  0,
                ],
              },
            },
            offlineCount: {
              $sum: {
                $cond: [
                  { $and: [{ $ne: ["$gatewayStatus", "paid"] }, { $not: [{ $in: ["$paymentGateway", ["cashfree", "razorpay"]] }] }] },
                  1,
                  0,
                ],
              },
            },
          },
        },
      ]).catch(() => []),
      SubscriptionPayment.aggregate([
        { $match: { status: "paid" } },
        {
          $group: {
            _id: {
              year: { $year: { $ifNull: ["$paidAt", "$createdAt"] } },
              month: { $month: { $ifNull: ["$paidAt", "$createdAt"] } },
            },
            total: { $sum: "$amount" },
            count: { $sum: 1 },
          },
        },
      ]).catch(() => []),
      SubscriptionPayment.distinct("societyId", { status: "paid" }).catch(() => []),
      CollectionPayment.aggregate([
        { $match: { gatewayStatus: { $in: ["paid", "cash"] }, isActive: { $ne: false }, isReversed: { $ne: true } } },
        {
          $group: {
            _id: null,
            total: { $sum: "$amount" },
            count: { $sum: 1 },
            onlineTotal: {
              $sum: {
                $cond: [
                  { $or: [{ $eq: ["$gatewayStatus", "paid"] }, { $in: ["$paymentGateway", ["cashfree", "razorpay"]] }] },
                  "$amount",
                  0,
                ],
              },
            },
            onlineCount: {
              $sum: {
                $cond: [
                  { $or: [{ $eq: ["$gatewayStatus", "paid"] }, { $in: ["$paymentGateway", ["cashfree", "razorpay"]] }] },
                  1,
                  0,
                ],
              },
            },
            offlineTotal: {
              $sum: {
                $cond: [
                  { $and: [{ $ne: ["$gatewayStatus", "paid"] }, { $not: [{ $in: ["$paymentGateway", ["cashfree", "razorpay"]] }] }] },
                  "$amount",
                  0,
                ],
              },
            },
            offlineCount: {
              $sum: {
                $cond: [
                  { $and: [{ $ne: ["$gatewayStatus", "paid"] }, { $not: [{ $in: ["$paymentGateway", ["cashfree", "razorpay"]] }] }] },
                  1,
                  0,
                ],
              },
            },
          },
        },
      ]).catch(() => []),
      Collection.countDocuments({ status: "active", isActive: true }).catch(() => 0),
    ]);

    const totalResidents = residentMemberships.length;
    const newResidentsCount = newResidentsThisMonth.length;
    const activeLinkedUsersCount = activeLinkedUsers.length;

    // Platform Growth Rate calculation
    const societyGrowthRate =
      newSocietiesLastMonth > 0
        ? Math.round(((newSocietiesThisMonth - newSocietiesLastMonth) / newSocietiesLastMonth) * 100)
        : newSocietiesThisMonth > 0
        ? 100
        : 0;

    // Subscription Plans & Billing Breakdown
    const plansBreakdown = {
      standard: {
        plan: "standard",
        label: "Society All-In-One",
        rate: "₹6/unit/mo · ₹72/unit/yr",
        description: "Complete society management, automated billing, gates, notices & accounts (₹6/unit/month • ₹36/unit for 6 mos • ₹72/unit for 12 mos)",
        societiesCount: 0,
        activeSocietiesCount: 0,
        totalUnits: 0,
        estimatedMRR: 0,
        societies: [],
      },
      standard_semi_annual: {
        plan: "standard_semi_annual",
        label: "6 Months Plan",
        rate: "₹36/unit / 6 mos",
        description: "Semi-annual billing cycle (₹6/unit/mo × 6 months)",
        societiesCount: 0,
        activeSocietiesCount: 0,
        totalUnits: 0,
        estimatedMRR: 0,
        societies: [],
      },
      standard_yearly: {
        plan: "standard_yearly",
        label: "12 Months (Annual)",
        rate: "₹72/unit / 12 mos",
        description: "Annual billing cycle (₹6/unit/mo × 12 months)",
        societiesCount: 0,
        activeSocietiesCount: 0,
        totalUnits: 0,
        estimatedMRR: 0,
        societies: [],
      },
      standard_24_months: {
        plan: "standard_24_months",
        label: "24 Months Plan",
        rate: "₹144/unit / 24 mos",
        description: "2-year billing cycle (₹6/unit/mo × 24 months)",
        societiesCount: 0,
        activeSocietiesCount: 0,
        totalUnits: 0,
        estimatedMRR: 0,
        societies: [],
      },
      standard_36_months: {
        plan: "standard_36_months",
        label: "36 Months (+4 Mos Extra)",
        rate: "₹216/unit / 40 mos",
        description: "3-year billing cycle with 4 months extra free (₹6/unit/mo × 36 months = 40 months validity)",
        societiesCount: 0,
        activeSocietiesCount: 0,
        totalUnits: 0,
        estimatedMRR: 0,
        societies: [],
      },
      starter: {
        plan: "starter",
        label: "Basic (Legacy)",
        rate: PLAN_RATES.starter || 6,
        description: "Legacy tier - Essential billing & resident directories",
        societiesCount: 0,
        activeSocietiesCount: 0,
        totalUnits: 0,
        estimatedMRR: 0,
        societies: [],
      },
      professional: {
        plan: "professional",
        label: "Standard (Legacy)",
        rate: PLAN_RATES.professional || 10,
        description: "Legacy tier - Automated gate security & amenity booking",
        societiesCount: 0,
        activeSocietiesCount: 0,
        totalUnits: 0,
        estimatedMRR: 0,
        societies: [],
      },
      enterprise: {
        plan: "enterprise",
        label: "Premium (Legacy)",
        rate: PLAN_RATES.enterprise || 15,
        description: "Legacy tier - Deep compliance, ballots, vaults & dedicated manager",
        societiesCount: 0,
        activeSocietiesCount: 0,
        totalUnits: 0,
        estimatedMRR: 0,
        societies: [],
      },
    };

    // Filter strictly to societies that have paid their subscription
    const paidSocietyIdSet = new Set((paidSocietiesRaw || []).map((id) => String(id)));
    const paidSocietiesOnly = (allSocietiesRaw || []).filter(
      (soc) => soc.isSubscriptionPaid === true || paidSocietyIdSet.has(String(soc._id))
    );

    let calculatedMRR = 0;
    const effectiveUnits = totalUnits > 0 ? totalUnits : (allSocietiesRaw || []).reduce((acc, s) => acc + (s.totalUnits || 0), 0);

    // Only populate plansBreakdown and calculate subscription MRR for paid societies
    paidSocietiesOnly.forEach((soc) => {
      const rawPlan = soc.subscriptionPlan || "standard";
      const planKey = plansBreakdown[rawPlan] ? rawPlan : "standard";
      const planInfo = plansBreakdown[planKey];
      const units = soc.totalUnits || 0;
      const normalizedBilling = normalizeBillingCycle(soc.subscriptionBilling);

      let monthlyFee = 0;
      if (planKey === "standard") {
        const calc = calculateStandardSubscriptionAmount(units, soc.subscriptionBilling);
        monthlyFee = calc.monthlyFee;

        // Also track into specific duration breakdown
        const durationKeyMap = {
          semi_annual: "standard_semi_annual",
          yearly: "standard_yearly",
          "24months": "standard_24_months",
          "36months": "standard_36_months",
        };
        const durationKey = durationKeyMap[normalizedBilling] || "standard_yearly";
        const durationInfo = plansBreakdown[durationKey];
        if (durationInfo) {
          durationInfo.societiesCount += 1;
          durationInfo.totalUnits += units;
          if (soc.status === "active") {
            durationInfo.activeSocietiesCount += 1;
            durationInfo.estimatedMRR += monthlyFee;
          }
          durationInfo.societies.push({
            _id: soc._id,
            name: soc.name,
            city: soc.city,
            status: soc.status,
            totalUnits: units,
            monthlyFee,
            subscriptionBilling: normalizedBilling,
            subscriptionStartedAt: soc.subscriptionStartedAt,
            subscriptionExpiresAt: soc.subscriptionExpiresAt,
            createdAt: soc.createdAt,
          });
        }
      } else {
        const rate = typeof planInfo.rate === "number" ? planInfo.rate : (PLAN_RATES[planKey] || 6);
        monthlyFee = units * rate;
      }

      planInfo.societiesCount += 1;
      planInfo.totalUnits += units;
      if (soc.status === "active") {
        planInfo.activeSocietiesCount += 1;
        planInfo.estimatedMRR += monthlyFee;
        calculatedMRR += monthlyFee;
      }

      planInfo.societies.push({
        _id: soc._id,
        name: soc.name,
        city: soc.city,
        status: soc.status,
        totalUnits: units,
        monthlyFee,
        subscriptionBilling: soc.subscriptionBilling || normalizedBilling,
        subscriptionStartedAt: soc.subscriptionStartedAt,
        subscriptionExpiresAt: soc.subscriptionExpiresAt,
        createdAt: soc.createdAt,
      });
    });

    // Real dynamic calculation of expiring subscriptions within 14 days (only for active paid societies)
    const expiringSubscriptions = paidSocietiesOnly.filter((soc) => {
      if (soc.status !== "active") return false;
      let renewalDate;
      if (soc.subscriptionExpiresAt) {
        renewalDate = new Date(soc.subscriptionExpiresAt);
      } else {
        const started = soc.subscriptionStartedAt ? new Date(soc.subscriptionStartedAt) : new Date(soc.createdAt);
        const months = calculateStandardSubscriptionAmount(1, soc.subscriptionBilling).totalMonths;
        renewalDate = new Date(started);
        while (renewalDate <= now) {
          renewalDate.setMonth(renewalDate.getMonth() + months);
        }
      }
      const daysToRenewal = (renewalDate - now) / (1000 * 60 * 60 * 24);
      return daysToRenewal >= 0 && daysToRenewal <= 14;
    }).length;

    const expiredSubscriptions = paidSocietiesOnly.filter((soc) => {
      if (soc.status !== "active") return false;
      let renewalDate = soc.subscriptionExpiresAt ? new Date(soc.subscriptionExpiresAt) : null;
      return renewalDate && renewalDate < now;
    }).length;

    // Genuine subscription revenue mapping
    const monthlySubscriptionMap = new Map();
    (monthlySubscriptionPaymentsRaw || []).forEach((p) => {
      if (p._id?.year && p._id?.month) {
        const key = `${p._id.year}-${p._id.month}`;
        monthlySubscriptionMap.set(key, p.total || 0);
      }
    });

    const currentMonthKey = `${now.getFullYear()}-${now.getMonth() + 1}`;
    const revenueThisMonth = monthlySubscriptionMap.get(currentMonthKey) || 0;
    const totalPlatformRevenue = subscriptionTotalsAgg?.[0]?.total || 0;
    const activePaidCount = (paidSocietiesOnly || []).filter((s) => s.status === "active").length;
    const unpaidApprovedCount = Math.max(0, activeSocieties - activePaidCount);
    const trialSocietiesCount = trialSocieties;

    // Index DB monthly maintenance payments for resident operations tracking
    const monthlyPaymentsMap = new Map();
    (monthlyPaymentsRaw || []).forEach((p) => {
      if (p._id?.year && p._id?.month) {
        const key = `${p._id.year}-${p._id.month}`;
        monthlyPaymentsMap.set(key, p.total || 0);
      }
    });

    // Build 12-Month Dynamic Arrays strictly from genuine DB records
    const revenueLast12Months = [];
    const societyGrowthLast12Months = [];

    for (let i = 11; i >= 0; i--) {
      const monthDate = new Date(now.getFullYear(), now.getMonth() - i, 1);
      const monthEnd = new Date(now.getFullYear(), now.getMonth() - i + 1, 0, 23, 59, 59, 999);
      const monthLabel = monthDate.toLocaleDateString("en-US", { month: "short" });
      const year = monthDate.getFullYear();
      const monthNum = monthDate.getMonth() + 1; // 1-12

      // Genuine subscription sales revenue collected in this month
      const actualSubscriptionForMonth = monthlySubscriptionMap.get(`${year}-${monthNum}`) || 0;
      const actualDbMaintenanceForMonth = monthlyPaymentsMap.get(`${year}-${monthNum}`) || 0;

      // Societies registered on or before this month end
      const societiesUpToMonth = (allSocietiesRaw || []).filter(
        (s) => new Date(s.createdAt) <= monthEnd
      );
      const cumulativeCount = societiesUpToMonth.length;

      // Societies registered specifically within this month
      const newSocietiesInMonth = (allSocietiesRaw || []).filter(
        (s) => new Date(s.createdAt) >= monthDate && new Date(s.createdAt) <= monthEnd
      ).length;

      revenueLast12Months.push({
        label: `${monthLabel} '${String(year).slice(-2)}`,
        month: monthLabel,
        year,
        revenue: actualSubscriptionForMonth,
        saasRevenue: actualSubscriptionForMonth,
        maintenanceRevenue: actualDbMaintenanceForMonth,
      });

      societyGrowthLast12Months.push({
        label: `${monthLabel} '${String(year).slice(-2)}`,
        month: monthLabel,
        year,
        newSocieties: newSocietiesInMonth,
        cumulative: cumulativeCount,
      });
    }

    const maintStats = paymentTotalsAgg?.[0] || {};
    const totalMaintenancePayments = maintStats.total || 0;
    const maintenanceOnlineAmount = maintStats.onlineTotal || 0;
    const maintenanceOnlineCount = maintStats.onlineCount || 0;
    const maintenanceOfflineAmount = maintStats.offlineTotal || 0;
    const maintenanceOfflineCount = maintStats.offlineCount || 0;
    const maintenanceTotalCount = maintStats.count || 0;
    const maintenanceOnlinePercent = totalMaintenancePayments > 0 ? Math.round((maintenanceOnlineAmount / totalMaintenancePayments) * 100) : 0;
    const maintenanceOfflinePercent = totalMaintenancePayments > 0 ? Math.round((maintenanceOfflineAmount / totalMaintenancePayments) * 100) : 0;

    const collStats = collectionTotalsAgg?.[0] || {};
    const totalCollectionsAmount = collStats.total || 0;
    const collectionsOnlineAmount = collStats.onlineTotal || 0;
    const collectionsOnlineCount = collStats.onlineCount || 0;
    const collectionsOfflineAmount = collStats.offlineTotal || 0;
    const collectionsOfflineCount = collStats.offlineCount || 0;
    const collectionsTotalCount = collStats.count || 0;
    const collectionsOnlinePercent = totalCollectionsAmount > 0 ? Math.round((collectionsOnlineAmount / totalCollectionsAmount) * 100) : 0;
    const collectionsOfflinePercent = totalCollectionsAmount > 0 ? Math.round((collectionsOfflineAmount / totalCollectionsAmount) * 100) : 0;

    // Build Combined Recent Platform Activity Feed
    const recentActivity = [];

    (recentSocietiesRaw || []).forEach((soc) => {
      recentActivity.push({
        id: `soc-${soc._id}`,
        type: soc.status === "active" ? "society_approved" : "society_registered",
        societyName: soc.name || "Society",
        title: soc.status === "active" ? "Society Approved & Operational" : "New Society Registration",
        description: `${soc.city || "India"} · ${soc.totalUnits || 0} Units · Contact: ${soc.contactPersonName || "Admin"}`,
        status: soc.status,
        timestamp: soc.approvedAt || soc.createdAt || new Date(),
      });
    });

    (recentComplaintsRaw || []).forEach((c) => {
      recentActivity.push({
        id: `comp-${c._id}`,
        type: "reported_issue",
        societyName: c.societyId?.name || "Residential Society",
        title: `Helpdesk: ${c.title || "Complaint Logged"}`,
        description: `Priority: ${c.priority?.toUpperCase()} · Category: ${c.category}`,
        status: c.status,
        timestamp: c.createdAt || new Date(),
      });
    });

    (recentPaymentsRaw || []).forEach((p) => {
      recentActivity.push({
        id: `pay-${p._id}`,
        type: "payment_recorded",
        societyName: p.societyId?.name || "Residential Society",
        title: `Payment Received: ₹${(p.amount || 0).toLocaleString("en-IN")}`,
        description: `Method: ${p.method || "Online Gateway"} · Status: ${p.gatewayStatus?.toUpperCase() || "PAID"}`,
        status: p.gatewayStatus === "failed" ? "failed" : "success",
        timestamp: p.paidOn || p.createdAt || new Date(),
      });
    });

    recentActivity.sort((a, b) => new Date(b.timestamp) - new Date(a.timestamp));
    const topRecentActivity = recentActivity.slice(0, 8);

    return {
      // 1. Top-Level Platform Overview
      // Platform Maintenance Collections Overview across all societies
      maintenanceOverview: {
        totalCollected: totalMaintenancePayments,
        totalCount: maintenanceTotalCount,
        onlineCollected: maintenanceOnlineAmount,
        onlineCount: maintenanceOnlineCount,
        offlineCollected: maintenanceOfflineAmount,
        offlineCount: maintenanceOfflineCount,
        onlinePercent: maintenanceOnlinePercent,
        offlinePercent: maintenanceOfflinePercent,
      },

      collectionsOverview: {
        totalCollected: totalCollectionsAmount,
        totalCount: collectionsTotalCount,
        onlineCollected: collectionsOnlineAmount,
        onlineCount: collectionsOnlineCount,
        offlineCollected: collectionsOfflineAmount,
        offlineCount: collectionsOfflineCount,
        onlinePercent: collectionsOnlinePercent,
        offlinePercent: collectionsOfflinePercent,
        activeDrivesCount: activeCollectionDrivesCount || 0,
      },

      overview: {
        totalSocieties,
        totalUnits: effectiveUnits,
        totalResidents,
        activeUsers: activeLinkedUsersCount,
        registeredUsers: totalRegisteredUsers,
      },

      // 2. Society Overview (Aligning with user-defined lifecycle categories)
      societies: {
        total: totalSocieties,
        active: activePaidCount, // who paid money
        approved: activeSocieties, // all paid + approved operational societies
        pending: pendingSocieties,
        unpaid: unpaidApprovedCount, // approved but not paid
        suspended: suspendedSocieties,
        rejected: rejectedSocieties,
        churned: churnedSocieties, // freeze/churned (churned or archived)
        trial: trialSocieties,
        expiringSoon: expiringSubscriptions,
        expired: expiredSubscriptions,
        newThisMonth: newSocietiesThisMonth,
      },
      // Top-level aliases for direct component access
      total: totalSocieties,
      active: activePaidCount,
      approved: activeSocieties,
      pending: pendingSocieties,
      unpaid: unpaidApprovedCount,
      suspended: suspendedSocieties,
      rejected: rejectedSocieties,
      churned: churnedSocieties,
      trial: trialSocieties,
      expiringSoon: expiringSubscriptions,
      expired: expiredSubscriptions,

      // 3. Action Required
      actionRequired: {
        pendingSocieties,
        pendingAdmins: pendingAdminsCount,
        pendingKyc: pendingSocieties,
        supportTickets,
        reportedIssues,
        paymentIssues: failedPayments,
      },

      // 4. Financial & Subscription Overview
      financials: {
        mrr: activePaidCount > 0 ? calculatedMRR : 0,
        projectedMrr: calculatedMRR,
        revenueThisMonth,
        totalRevenue: totalPlatformRevenue,
        activeSubscriptions: activePaidCount,
        trialSubscriptions: trialSocietiesCount,
        expiringSubscriptions: activePaidCount > 0 ? expiringSubscriptions : 0,
        overduePayments,
        failedPayments,
        revenueLast12Months,
        plansBreakdown,
        societyMaintenanceVolume: totalMaintenancePayments,
      },

      // 5. Platform Growth
      growth: {
        newSocietiesThisMonth,
        newResidentsThisMonth: newResidentsCount,
        newUnitsThisMonth,
        newSubscriptions: newSubscriptionsThisMonth,
        churnedSocieties,
        societyGrowthRate,
        societyGrowthLast12Months,
      },

      // 6. Platform Usage
      usage: {
        activeResidents: totalResidents,
        registeredUsers: totalRegisteredUsers,
        activeLinkedUsers: activeLinkedUsersCount,
        dau,
        mau,
        visitorsLogged,
        deliveriesLogged,
        complaintsCreated,
        maintenanceTransactions,
        societyMaintenanceVolume: totalMaintenancePayments,
        notificationsSent,
        otpEmailSent,
        otpSmsSent,
        otpTotalSent,
      },

      // 7. Recent Platform Activity
      recentActivity: topRecentActivity,

      // Backward compatibility top-level fields
      total: totalSocieties,
      pending: pendingSocieties,
      active: activeSocieties,
      rejected: rejectedSocieties,
      suspended: suspendedSocieties,
      archived: archivedSocieties,
      totalUnits: effectiveUnits,
      totalUsers: totalRegisteredUsers,
    };
  }

  mapRegistrationPayload(data) {
    const {
      societyName,
      contactName,
      contactMobile,
      ...rest
    } = data;
    return {
      ...rest,
      name: societyName,
      contactPersonName: contactName,
      contactPhone: contactMobile,
    };
  }

  async registerPublic(data) {
    const { structure, ...restData } = data;
    const mapped = this.mapRegistrationPayload(restData);
    const existing = await Society.findOne({
      name: mapped.name.trim(),
      city: mapped.city.trim(),
      status: { $in: ["pending", "active"] },
    });
    if (existing) {
      throw new AppError(
        "A society with this name is already registered or awaiting review",
        409
      );
    }
    // If detailed wing structure provided, derive totalUnits from it to avoid mismatch (G=2, rest=4 cases)
    let effectiveMapped = { ...mapped };
    if (structure && Array.isArray(structure.wings) && structure.wings.length > 0) {
      let computed = 0;
      for (const w of structure.wings) {
        const hasGround = Boolean(w.hasGround);
        const groundFlats = Number.isInteger(w.groundFlats) ? w.groundFlats : (hasGround ? 2 : 0);
        const defaultPerFloor = Number.isInteger(w.defaultPerFloor) ? w.defaultPerFloor : 4;
        const floors = Number(w.floors) || 0;
        const perFloorMap = w.perFloorMap || {};
        for (let f = hasGround ? 0 : 1; f <= floors; f += 1) {
          if (f === 0) computed += groundFlats;
          else {
            const v = perFloorMap[String(f)];
            computed += v !== undefined ? Number(v) : defaultPerFloor;
          }
        }
      }
      if (computed > 0) effectiveMapped.totalUnits = computed;
    }
    if (!effectiveMapped.totalUnits || effectiveMapped.totalUnits <= 0) {
      effectiveMapped.totalUnits = 1;
    }
    // Resolve Promo Code (Coupon, Freelancer, or Resident Referral)
    const promo = await this.resolvePromoCode(restData, effectiveMapped.totalUnits);

    const society = await Society.create({
      ...effectiveMapped,
      status: "pending",
      source: "public_registration",
      appliedReferralCode: promo.appliedReferralCode,
      referredByFreelancer: promo.freelancerInfo?._id || null,
      referredByFreelancerCode: promo.freelancerInfo?.freelancerCode || null,
      referredByFreelancerName: promo.freelancerInfo?.name || null,
      referralType: promo.referralType || "none",
      appliedCouponCode: promo.appliedCouponCode,
      discountAppliedAmount: promo.discountAppliedAmount,
    });

    if (promo.freelancerInfo && promo.appliedReferralCode) {
      try {
        const freelancerService = require("../freelancer/freelancer.service");
        await freelancerService.recordReferredSociety(
          promo.freelancerInfo,
          society,
          promo.discountAppliedAmount
        );
      } catch (e) {
        console.error("Failed to create freelancer referral log:", e.message);
      }
    } else if (promo.referrerUserId && promo.appliedReferralCode) {
      try {
        const { Referral } = require("../referral/referral.model");
        await Referral.create({
          referrerUser: promo.referrerUserId,
          referredSociety: society._id,
          referralCodeUsed: promo.appliedReferralCode,
          status: "REGISTERED",
          discountAmountGiven: promo.discountAppliedAmount,
        });
      } catch (e) {
        console.error("Failed to create referral log:", e.message);
      }
    }
    if (structure && Array.isArray(structure.wings) && structure.wings.length > 0) {
      try {
        await unitService.bulkGenerateFromStructure(society._id, structure);
      } catch (e) {
        // Non-fatal: keep society, log
        console.error("bulkGenerateFromStructure failed", e.message);
      }
    }
    try {
      const s = require("../../socket");
      if (s.emitSocietyChange) s.emitSocietyChange("create", society);
      else if (s.emitToSuperAdmins) s.emitToSuperAdmins("society:change", { action: "create", society, id: society._id });
    } catch (_) {}
    return society;
  }

  async resolvePromoCode(data, totalUnits = 50) {
    let appliedReferralCode = null;
    let appliedCouponCode = null;
    let discountAppliedAmount = 0;
    let referrerUserId = null;
    let freelancerInfo = null;
    let referralType = "none";

    const promoCode = (data.promoCode || data.referralCode || data.couponCode || "").trim().toUpperCase();

    if (promoCode) {
      const estimatedUnits = Number(totalUnits) || 50;
      const estimatedPlanRate = 6;
      const estimatedOrderAmount = estimatedUnits * estimatedPlanRate;

      // 1. Try validating as a Coupon Code first
      try {
        const couponService = require("../coupon/coupon.service");
        const couponRes = await couponService.validateCoupon(promoCode, estimatedOrderAmount);
        if (couponRes.valid) {
          appliedCouponCode = couponRes.coupon.code;
          discountAppliedAmount = couponRes.discountAmount || 0;
        }
      } catch (couponErr) {
        console.warn(`Coupon validation failed for code '${promoCode}':`, couponErr.message);
        // 2. Try validating as a Freelancer Affiliate Code
        let matchedFreelancer = false;
        try {
          const freelancerService = require("../freelancer/freelancer.service");
          const flRes = await freelancerService.validateFreelancerCode(promoCode, {
            orderAmount: estimatedOrderAmount,
            contactEmail: data.contactEmail,
            contactPhone: data.contactMobile || data.contactPhone,
          });
          if (flRes.valid) {
            appliedReferralCode = flRes.code;
            freelancerInfo = flRes.freelancer;
            discountAppliedAmount = flRes.discountValue || 0;
            referralType = "freelancer";
            matchedFreelancer = true;
          }
        } catch (flErr) {
          if (flErr.message && flErr.message.includes("Self-referral")) {
            throw flErr;
          }
          console.warn(`Freelancer validation failed for code '${promoCode}':`, flErr.message);
        }

        // 3. Otherwise try validating as a Resident Referral Code
        if (!matchedFreelancer) {
          try {
            const referralService = require("../referral/referral.service");
            const refRes = await referralService.validateReferralCode(promoCode);
            if (refRes.valid) {
              appliedReferralCode = refRes.code;
              referrerUserId = refRes.referrer._id;
              discountAppliedAmount = refRes.discountValue || 0;
              referralType = "resident";
            }
          } catch (refErr) {
            console.warn(`Referral validation failed for code '${promoCode}':`, refErr.message);
          }
        }
      }
    }

    return {
      appliedReferralCode,
      appliedCouponCode,
      discountAppliedAmount,
      referrerUserId,
      freelancerInfo,
      referralType,
    };
  }

  async createByAdmin(data, adminId) {
    const mapped = this.mapRegistrationPayload(data);
    const promo = await this.resolvePromoCode(data, mapped.totalUnits);

    const society = await Society.create({
      ...mapped,
      status: "active",
      isActive: true,
      source: "manual",
      appliedReferralCode: promo.appliedReferralCode,
      referredByFreelancer: promo.freelancerInfo?._id || null,
      referredByFreelancerCode: promo.freelancerInfo?.freelancerCode || null,
      referredByFreelancerName: promo.freelancerInfo?.name || null,
      referralType: promo.referralType || "none",
      appliedCouponCode: promo.appliedCouponCode,
      discountAppliedAmount: promo.discountAppliedAmount,
      approvedAt: new Date(),
      approvedBy: adminId,
      updatedBy: adminId,
    });

    if (promo.freelancerInfo && promo.appliedReferralCode) {
      try {
        const freelancerService = require("../freelancer/freelancer.service");
        await freelancerService.recordReferredSociety(
          promo.freelancerInfo,
          society,
          promo.discountAppliedAmount
        );
      } catch (e) {
        console.error("Failed to create freelancer referral log:", e.message);
      }
    } else if (promo.referrerUserId && promo.appliedReferralCode) {
      try {
        const { Referral } = require("../referral/referral.model");
        await Referral.create({
          referrerUser: promo.referrerUserId,
          referredSociety: society._id,
          referralCodeUsed: promo.appliedReferralCode,
          status: "REGISTERED",
          discountAmountGiven: promo.discountAppliedAmount,
        });
      } catch (e) {
        console.error("Failed to create referral log:", e.message);
      }
    }
    let adminAccount = null;
    try {
      adminAccount = await this.onboardContactAsSocietyAdmin(society);
    } catch (error) {
      if (error.code === 11000) {
        throw new AppError(
          "A user with this email or phone already exists. Use a different contact.",
          409
        );
      }
      throw error;
    }
    await unitService.ensureUnitsForSociety(society._id);
    try {
      const s = require("../../socket");
      if (s.emitSocietyChange) s.emitSocietyChange("create", society);
      else if (s.emitToSuperAdmins) s.emitToSuperAdmins("society:change", { action: "create", society, id: society._id });
      if (adminAccount?.userId && s.emitToUser) {
        s.emitToUser(String(adminAccount.userId), "society:change", { action: "create", society, id: society._id });
      }
    } catch (_) {}
    return { society, adminAccount };
  }

  normalizePhoneDigits(value) {
    return String(value || "").replace(/\D/g, "");
  }

  async onboardContactAsSocietyAdmin(society) {
    const email = String(society.contactEmail || "").toLowerCase().trim();
    const phoneDigits = this.normalizePhoneDigits(society.contactPhone);

    const conditions = [];
    if (email) conditions.push({ email });
    if (phoneDigits) conditions.push({ phone: new RegExp(`${phoneDigits}$`) });
    if (conditions.length === 0) return null;

    let user = await User.findOne({ $or: conditions });
    let temporaryPassword = null;

    if (!user) {
      temporaryPassword = crypto.randomBytes(9).toString("base64url");
      user = await User.create({
        name: society.contactPersonName || "Society Admin",
        email,
        phone: society.contactPhone,
        passwordHash: temporaryPassword,
      });
    }

    const roles = Array.isArray(user.role) ? [...user.role] : user.role ? [user.role] : [];
    if (!roles.includes("society_admin")) roles.push("society_admin");
    await User.findByIdAndUpdate(user._id, { role: roles });

    // Enforce max 2 society_admin per society
    const existingMem = await Membership.findOne({ userId: user._id, societyId: society._id, isActive: true });
    const isAlreadyAdmin = existingMem && existingMem.role === "society_admin";
    if (!isAlreadyAdmin) {
      const adminCount = await Membership.countDocuments({ societyId: society._id, role: "society_admin", isActive: true });
      if (adminCount >= 2) {
        throw new AppError("Maximum 2 Society Admins allowed per society", 400);
      }
    }

    await Membership.findOneAndUpdate(
      { userId: user._id, societyId: society._id },
      {
        $set: { role: "society_admin", isActive: true, isPrimary: true },
        $setOnInsert: { joinedAt: new Date() },
      },
      { upsert: true, new: true, setDefaultsOnInsert: true }
    );

    await Society.findByIdAndUpdate(society._id, {
      societyAdmin: user._id,
    });

    return {
      userId: user._id,
      name: user.name,
      email: user.email,
      role: "society_admin",
      isPrimary: true,
      accountCreated: Boolean(temporaryPassword),
      temporaryPassword,
    };
  }

  async approve(id, adminId) {
    const current = await this.findRawById(id);
    if (!current) throw new AppError("Society not found", 404);
    if (!["pending", "rejected"].includes(current.status)) {
      throw new AppError("Only pending or rejected societies can be approved", 409);
    }

    let adminAccount = null;
    if (current.source === "public_registration" || !current.societyAdmin) {
      adminAccount = await this.onboardContactAsSocietyAdmin(current);
    }

    const society = await Society.findOneAndUpdate(
      { _id: id, status: { $in: ["pending", "rejected"] } },
      {
        $set: {
          status: "active",
          isActive: true,
          approvedAt: new Date(),
          approvedBy: adminId,
          updatedBy: adminId,
          rejectionReason: null,
        },
      },
      { new: true }
    );
    if (!society) {
      throw new AppError("Society could not be updated to active", 409);
    }

    // Ensure society admin membership is active if previously marked inactive
    if (society.societyAdmin) {
      await Membership.updateMany(
        { societyId: society._id, userId: society.societyAdmin },
        { $set: { isActive: true, role: "society_admin" } }
      );
    }

    await unitService.ensureUnitsForSociety(society._id);
    try {
      const s = require("../../socket");
      if (s.emitSocietyChange) s.emitSocietyChange("approve", society);
      else if (s.emitToSuperAdmins) s.emitToSuperAdmins("society:change", { action: "approve", society, id: society._id });
      // Real-time for the newly onboarded society admin (not in society room yet)
      if (adminAccount?.userId && s.emitToUser) {
        s.emitToUser(String(adminAccount.userId), "society:change", { action: "approve", society, id: society._id });
      }
    } catch (_) {}
    return { society, adminAccount };
  }

  async reject(id, adminId, reason) {
    const society = await Society.findOneAndUpdate(
      { _id: id, status: { $in: ["pending", "rejected"] } },
      {
        $set: {
          status: "rejected",
          isActive: false,
          rejectionReason: reason,
          updatedBy: adminId,
        },
      },
      { new: true }
    );
    if (!society) {
      const exists = await Society.findById(id);
      if (!exists) throw new AppError("Society not found", 404);
      throw new AppError("Only pending societies can be rejected", 409);
    }
    try {
      const s = require("../../socket");
      if (s.emitSocietyChange) s.emitSocietyChange("reject", society);
      else if (s.emitToSuperAdmins) s.emitToSuperAdmins("society:change", { action: "reject", society, id: society._id });
    } catch (_) {}
    return society;
  }

  async updateStatus(id, adminId, status) {
    const allowedTransitions = {
      suspend: ["active"],
      activate: ["suspended", "rejected"],
      archive: ["active", "suspended", "rejected"],
      unarchive: ["archived"],
    };
    const current = await this.findRawById(id);
    if (!current) throw new AppError("Society not found", 404);
    if (!allowedTransitions[status] || !allowedTransitions[status].includes(current.status)) {
      throw new AppError(`Cannot ${status} society with status '${current.status}'`, 409);
    }
    const updatePayload = {
      suspend: { status: "suspended", isActive: false, updatedBy: adminId },
      activate: { status: "active", isActive: true, rejectionReason: null, updatedBy: adminId },
      archive: { status: "archived", isActive: false, updatedBy: adminId },
      unarchive: { status: "active", isActive: true, updatedBy: adminId },
    }[status];

    const society = await Society.findByIdAndUpdate(id, { $set: updatePayload }, { new: true });

    // When archiving, deactivate memberships; when unarchiving, reactivate them
    if (status === "archive") {
      await Membership.updateMany({ societyId: society._id }, { $set: { isActive: false } });
    } else if (status === "unarchive") {
      await Membership.updateMany({ societyId: society._id }, { $set: { isActive: true } });
    }

    try {
      const s = require("../../socket");
      if (s.emitSocietyChange) s.emitSocietyChange(status, society);
      else if (s.emitToSuperAdmins) s.emitToSuperAdmins("society:change", { action: status, society, id: society._id });
      // Also push to all members' user rooms
      if (s.emitToUser) {
        const memberships = await Membership.find({ societyId: society._id }).select("userId").lean();
        memberships.forEach((m) => {
          if (m.userId) {
            try {
              s.emitToUser(String(m.userId), "society:change", { action: status, society, id: society._id });
            } catch (_) {}
          }
        });
      }
    } catch (_) {}
    return society;
  }

  async permanentDelete(id, adminId) {
    if (!mongoose.Types.ObjectId.isValid(id)) {
      throw new AppError("Invalid society ID", 400);
    }
    const current = await this.findRawById(id);
    if (!current) throw new AppError("Society not found", 404);

    const { Unit } = require("../unit/unit.model");
    const { MaintenanceCycle, MaintenancePayment } = require("../maintenance/maintenance.model");
    const { Collection, CollectionPayment } = require("../collections/collection.model");
    const { Document } = require("../document/document.model");
    const { Complaint } = require("../complaint/complaint.model");
    const { Amenity, Booking } = require("../amenity/amenity.model");
    const { Poll, PollVote } = require("../poll/poll.model");
    const { Survey, SurveyResponse } = require("../survey/survey.model");
    const { Notice } = require("../notice/notice.model");
    const { ChatGroup, ChatMessage, DirectMessage } = require("../chat/chat.model");
    const { BadgeSeen } = require("../dashboard/dashboard.model");
    const { FamilyMember } = require("../family-member/family-member.model");

    await Promise.all([
      Unit.deleteMany({ societyId: id }),
      Membership.deleteMany({ societyId: id }),
      MaintenanceCycle.deleteMany({ societyId: id }),
      MaintenancePayment.deleteMany({ societyId: id }),
      Collection.deleteMany({ societyId: id }),
      CollectionPayment.deleteMany({ societyId: id }),
      Document.deleteMany({ societyId: id }),
      Complaint.deleteMany({ societyId: id }),
      Amenity.deleteMany({ societyId: id }),
      Booking.deleteMany({ societyId: id }),
      Poll.deleteMany({ societyId: id }),
      PollVote.deleteMany({ societyId: id }),
      Survey.deleteMany({ societyId: id }),
      SurveyResponse.deleteMany({ societyId: id }),
      Notice.deleteMany({ societyId: id }),
      ChatGroup.deleteMany({ societyId: id }),
      ChatMessage.deleteMany({ societyId: id }),
      DirectMessage.deleteMany({ societyId: id }),
      BadgeSeen.deleteMany({ societyId: id }),
      FamilyMember.deleteMany({ societyId: id }),
      Society.findByIdAndDelete(id),
    ]);

    try {
      const s = require("../../socket");
      if (s.emitSocietyChange) s.emitSocietyChange("delete", { _id: id, id, name: current.name });
      if (s.emitToSuperAdmins) s.emitToSuperAdmins("society:change", { action: "delete", id, name: current.name });
    } catch (_) {}

    return { id, name: current.name, deleted: true };
  }

  async getRolePermissions(societyId) {
    const society = await Society.findById(societyId).select("rolePermissions");
    const perms = { ...(society?.rolePermissions || {}) };
    if (perms.wing_admin && !perms.wing_admin.includes("manage_maintenance")) {
      perms.wing_admin = [...perms.wing_admin, "manage_maintenance"];
    }
    return perms;
  }

  async updateRolePermissions(societyId, newPermissions, userId) {
    const { PERMISSIONS } = require("../../shared/permissions");
    const { SOCIETY_ROLES } = require("../../shared/types");
    const allKeys = PERMISSIONS.map((p) => p.key);
    const sanitized = {};
    for (const [role, perms] of Object.entries(newPermissions || {})) {
      if (!SOCIETY_ROLES.includes(role)) continue;
      if (["society_admin", "super_admin"].includes(role)) {
        sanitized[role] = allKeys;
      } else {
        sanitized[role] = (Array.isArray(perms) ? perms : []).filter((p) => allKeys.includes(p));
      }
    }
    sanitized["society_admin"] = allKeys;
    sanitized["super_admin"] = allKeys;
    const society = await Society.findByIdAndUpdate(
      societyId,
      { rolePermissions: sanitized, updatedBy: userId },
      { new: true, runValidators: true }
    ).select("rolePermissions");
    try {
      const { cacheDel } = require("../../config/redis");
      await cacheDel(`society:perms:${String(societyId)}`);
    } catch (_) {}
    try {
      const s = require("../../socket");
      if (s.emitToSociety) s.emitToSociety(String(societyId), "permissions:change", { societyId, rolePermissions: society.rolePermissions });
      if (s.emitToSuperAdmins) s.emitToSuperAdmins("permissions:change", { societyId, rolePermissions: society.rolePermissions });
    } catch (_) {}
    return society.rolePermissions;
  }

  async findRawById(id) {
    if (!mongoose.Types.ObjectId.isValid(id)) return null;
    return Society.findById(id);
  }

  async create(data) {
    return Society.create(data);
  }

  async update(id, data) {
    if (data.totalUnits !== undefined) {
      const current = await Society.findById(id).select("isSubscriptionPaid status totalUnits").lean();
      if (!current) throw new AppError("Society not found", 404);
      if (current.isSubscriptionPaid && Number(data.totalUnits) !== Number(current.totalUnits)) {
        throw new AppError(
          "Cannot update total units after subscription payment has been completed. Please contact support.",
          400
        );
      }
    }

    let society = await Society.findByIdAndUpdate(
      id,
      { ...data, updatedBy: data.updatedBy },
      { new: true, runValidators: true }
    );
    const { hasCompleteBankDetails, getBankApprovalMeta } = require("../../shared/utils/bank-status");
    if (society && hasCompleteBankDetails(society)) {
      try {
        const cashfreeService = require("../../shared/services/cashfree.service");
        const syncRes = await cashfreeService.syncVendor(society);
        if (syncRes) {
          const updatePatch = {
            cashfreeVendorStatus: syncRes.status || (syncRes.vendorId ? "PENDING" : "SYNC_FAILED"),
            cashfreeVendorRemarks: syncRes.remarks || "",
            cashfreeVendorDocs: Array.isArray(syncRes.docs) ? syncRes.docs : [],
            cashfreeLastSyncedAt: new Date(),
          };
          if (syncRes.vendorId && syncRes.vendorId !== society.cashfreeVendorId) {
            updatePatch.cashfreeVendorId = syncRes.vendorId;
          }
          society = await Society.findByIdAndUpdate(id, updatePatch, { new: true });
        }
      } catch (err) {}
    } else if (society && data.bankDetails !== undefined && !hasCompleteBankDetails(society)) {
      society = await Society.findByIdAndUpdate(
        id,
        {
          cashfreeVendorStatus: "NOT_CONFIGURED",
          cashfreeVendorRemarks: "",
          cashfreeVendorDocs: [],
          cashfreeLastSyncedAt: null,
        },
        { new: true }
      );
    }
    try {
      const s = require("../../socket");
      if (society && s.emitSocietyChange) s.emitSocietyChange("update", society);
      else if (society && s.emitToSuperAdmins) s.emitToSuperAdmins("society:change", { action: "update", society, id: society._id });
    } catch (_) {}
    if (society) {
      const obj = society.toObject ? society.toObject() : society;
      return { ...obj, ...getBankApprovalMeta(obj) };
    }
    return society;
  }

  async getBankStatus(societyId, { refresh = false } = {}) {
    if (!mongoose.Types.ObjectId.isValid(societyId)) {
      throw new AppError("Invalid society ID", 400);
    }
    let society = await Society.findById(societyId);
    if (!society) {
      throw new AppError("Society not found", 404);
    }

    const { hasCompleteBankDetails, getBankApprovalMeta } = require("../../shared/utils/bank-status");
    const cashfreeService = require("../../shared/services/cashfree.service");

    if (refresh && hasCompleteBankDetails(society) && cashfreeService.isCashfreeConfigured()) {
      const prevStatus = society.cashfreeVendorStatus;
      const prevRemarks = society.cashfreeVendorRemarks;
      const prevVendorId = society.cashfreeVendorId;

      let live = null;
      if (society.cashfreeVendorId) {
        live = await cashfreeService.getVendor(society.cashfreeVendorId);
      }
      if (!live || live.notFound) {
        live = await cashfreeService.syncVendor(society);
      }

      if (live) {
        const updatePatch = {
          cashfreeVendorStatus: live.status || (live.vendorId ? "PENDING" : "SYNC_FAILED"),
          cashfreeVendorRemarks: live.remarks || "",
          cashfreeVendorDocs: Array.isArray(live.docs) ? live.docs : [],
          cashfreeLastSyncedAt: new Date(),
        };
        if (live.vendorId) {
          updatePatch.cashfreeVendorId = live.vendorId;
        }
        society = await Society.findByIdAndUpdate(societyId, updatePatch, { new: true });

        if (
          society &&
          (society.cashfreeVendorStatus !== prevStatus ||
            society.cashfreeVendorRemarks !== prevRemarks ||
            society.cashfreeVendorId !== prevVendorId)
        ) {
          try {
            const s = require("../../socket");
            if (s.emitSocietyChange) s.emitSocietyChange("update", society);
          } catch (_) {}
        }
      }
    }

    return {
      societyId: String(society._id),
      ...getBankApprovalMeta(society),
    };
  }

  async createSubscriptionOrder(societyId, data = {}, userId = null) {
    const society = await this.findRawById(societyId);
    if (!society) {
      throw new AppError("Society not found", 404);
    }

    const requestedPlan = data.plan || society.subscriptionPlan || "standard";
    const requestedBillingCycle = data.billingCycle || society.subscriptionBilling || "yearly";
    const calc = calculateStandardSubscriptionAmount(
      data.units || society.totalUnits || 1,
      requestedBillingCycle
    );
    const units = calc.units;
    let amount = calc.amount;

    let appliedCouponInfo = null;
    let couponDiscountAmount = 0;

    if (data.couponCode) {
      const couponService = require("../coupon/coupon.service");
      let couponRes;
      try {
        couponRes = await couponService.validateCoupon(
          data.couponCode,
          amount,
          society._id
        );
      } catch (couponErr) {
        throw new AppError(couponErr.message || "Invalid coupon code", 400);
      }
      if (couponRes && couponRes.valid) {
        appliedCouponInfo = couponRes.coupon;
        couponDiscountAmount = couponRes.discountAmount || 0;
        amount = couponRes.finalAmount;
      }
    } else if (!society.isSubscriptionPaid && society.discountAppliedAmount > 0) {
      amount = Math.max(0, amount - society.discountAppliedAmount);
    }

    // Minimum Cashfree order amount check
    if (amount <= 0) amount = 1;

    const receipt = `sub_${String(society._id).slice(-6)}_${Date.now().toString().slice(-6)}`;
    const cashfreeService = require("../../shared/services/cashfree.service");

    let customer = {};
    if (userId) {
      const { User } = require("../user/user.model");
      const user = await User.findById(userId).select("name email phone").lean();
      if (user) {
        customer = {
          id: userId,
          name: user.name,
          email: user.email,
          phone: user.phone,
        };
      }
    }
    if (!customer.name) {
      customer = {
        id: `soc_${String(society._id).slice(-8)}`,
        name: society.contactPersonName || society.name || "Society Admin",
        email: society.contactEmail || "admin@residentone.com",
        phone: society.contactPhone || "9999999999",
      };
    }

    const order = await cashfreeService.createOrder({
      amount,
      receipt,
      customer,
      splitVendorId: null, // Subscriptions go 100% to ResidentOne master account
      orderNote: `ResidentOne Subscription (${requestedPlan} - ${requestedBillingCycle})`,
      includeFee: false, // Do not charge gateway fees on society subscriptions
    });

    return {
      orderId: order.id,
      cfOrderId: order.cfOrderId,
      paymentSessionId: order.paymentSessionId,
      orderAmount: order.orderAmount,
      total: order.total,
      baseAmount: amount,
      fee: order.fee,
      env: order.env,
      isMock: order.isMock,
      plan: requestedPlan,
      billingCycle: requestedBillingCycle,
      units,
    };
  }

  async paySubscription(societyId, data = {}, userId = null) {
    const society = await this.findRawById(societyId);
    if (!society) {
      throw new AppError("Society not found", 404);
    }
    const requestedPlan = data.plan || society.subscriptionPlan || "starter";
    const requestedBillingCycle = data.billingCycle || society.subscriptionBilling || "monthly";
    const units = Number(society.totalUnits || data.units || 1);
    const nowPay = new Date();

    const currentPlan = society.subscriptionPlan || "starter";
    const currentRate = PLAN_RATES[currentPlan] || 6;
    const requestedRate = PLAN_RATES[requestedPlan] || 6;

    // Check if society has an active, valid paid subscription with future expiry
    let existingExpiry = null;
    if (society.isSubscriptionPaid && society.subscriptionExpiresAt) {
      existingExpiry = new Date(society.subscriptionExpiresAt);
    } else if (society.isSubscriptionPaid) {
      const started = society.subscriptionStartedAt ? new Date(society.subscriptionStartedAt) : new Date(society.createdAt || nowPay);
      const prevBilling = society.subscriptionBilling || "monthly";
      const derivedExpiry = new Date(started);
      if (prevBilling === "monthly") derivedExpiry.setMonth(derivedExpiry.getMonth() + 1);
      else derivedExpiry.setMonth(derivedExpiry.getMonth() + calculateStandardSubscriptionAmount(1, prevBilling).totalMonths);
      existingExpiry = derivedExpiry;
    }

    const hasActiveSubscription = existingExpiry && existingExpiry > nowPay;
    const msLeft = hasActiveSubscription ? (existingExpiry.getTime() - nowPay.getTime()) : 0;
    const daysLeft = Math.ceil(msLeft / (1000 * 60 * 60 * 24));
    const isMidCycle = hasActiveSubscription && daysLeft > 15;

    let plan = requestedPlan;
    let billingCycle = requestedBillingCycle;
    let ratePerUnit = requestedRate;
    let amount = 0;
    let baseDate = nowPay;
    let expiresAt = null;
    let paymentType = "initial"; // "initial" | "renewal" | "upgrade"
    let notes = data.isDemoSimulation ? "Demo simulation payment" : "Online card/UPI payment";

    if (data.isUpgrade && isMidCycle && requestedRate > currentRate) {
      // Legitimate Mid-Cycle Upgrade (e.g. Basic -> Standard/Premium proration)
      paymentType = "upgrade";
      plan = requestedPlan;
      billingCycle = society.subscriptionBilling || "monthly"; // Keep cycle during remaining duration

      // Proration math based on remaining days
      const currentDailyRate = (units * currentRate) / 30; // Daily burn of old plan
      const newDailyRate = (units * requestedRate) / 30;     // Daily burn of new plan

      const unusedCredit = Math.round(currentDailyRate * daysLeft);
      const newPeriodCost = Math.round(newDailyRate * daysLeft);
      const upgradeDifference = Math.max(1, newPeriodCost - unusedCredit);

      amount = upgradeDifference;
      baseDate = nowPay;
      expiresAt = existingExpiry; // Expiry date remains unchanged

      notes = `Mid-cycle plan upgrade from ${currentPlan} to ${requestedPlan} for remaining ${daysLeft} days. Credit: ₹${unusedCredit}, New Cost: ₹${newPeriodCost}`;
    } else {
      // INITIAL, RENEWAL, OR ADVANCE PLAN EXTENSION FLOW
      // If currently active, advance payment extends time after the current expiration date
      paymentType = hasActiveSubscription ? "renewal" : "initial";
      plan = requestedPlan;
      billingCycle = requestedBillingCycle;

      // Per-unit pricing: ₹6/unit/month (₹36/unit for 6 mos, ₹72/unit for 12 mos, ₹144/unit for 24 mos, ₹216/unit for 36 mos + 4 mos extra)
      const calc = calculateStandardSubscriptionAmount(units, billingCycle);
      billingCycle = calc.billingCycle;
      const months = calc.totalMonths;
      amount = calc.amount;
      ratePerUnit = calc.ratePerUnitMonth;
      if (calc.extraMonths > 0) {
        notes += ` [+${calc.extraMonths} Months Extra Offer: ${calc.totalMonths} months total validity]`;
      }

      if (hasActiveSubscription) {
        baseDate = existingExpiry;
      } else {
        baseDate = nowPay;
      }

      expiresAt = new Date(baseDate);
      expiresAt.setMonth(expiresAt.getMonth() + months);
    }

    // Coupon / Referral promo discount processing
    let appliedCouponInfo = null;
    let couponDiscountAmount = 0;

    if (data.couponCode) {
      const couponService = require("../coupon/coupon.service");
      let couponRes;
      try {
        couponRes = await couponService.validateCoupon(
          data.couponCode,
          amount,
          society._id
        );
      } catch (couponErr) {
        throw new AppError(couponErr.message || "Invalid coupon code", 400);
      }
      if (couponRes && couponRes.valid) {
        appliedCouponInfo = couponRes.coupon;
        couponDiscountAmount = couponRes.discountAmount || 0;
        const originalAmount = amount;
        amount = couponRes.finalAmount;
        notes += ` [Coupon ${appliedCouponInfo.code} applied: -₹${couponDiscountAmount}. Original: ₹${originalAmount}]`;
      }
    } else if (paymentType === "initial" && society.discountAppliedAmount > 0) {
      const originalAmount = amount;
      amount = Math.max(0, amount - society.discountAppliedAmount);
      const codeText = society.appliedReferralCode || society.appliedCouponCode || "PROMO";
      notes += ` [Discount applied via ${codeText}: -₹${society.discountAppliedAmount}. Original: ₹${originalAmount}]`;
    }

    let cfVerifiedPaymentId = null;
    // If real online payment, verify with Cashfree
    if (!data.isDemoSimulation && data.orderId) {
      const cashfreeService = require("../../shared/services/cashfree.service");
      if (cashfreeService.isCashfreeConfigured()) {
        const verification = await cashfreeService.verifyOrderPaid(data.orderId);
        if (!verification.paid) {
          throw new AppError("Payment not confirmed by Cashfree yet", 400);
        }
        cfVerifiedPaymentId = verification.paymentId;
      }
    }

    const payment = await SubscriptionPayment.create({
      orderId: data.orderId || null,
      cfOrderId: data.cfOrderId || null,
      cashfreePaymentId: data.paymentId || data.cfPaymentId || cfVerifiedPaymentId || null,
      societyId: society._id,
      plan,
      billingCycle,
      units,
      ratePerUnit,
      amount,
      status: "paid",
      gateway: data.isDemoSimulation ? "Demo Simulator" : (data.gateway || "Cashfree"),
      transactionId: data.transactionId || `SUB-${Date.now()}-${crypto.randomBytes(4).toString("hex").toUpperCase()}`,
      paidAt: nowPay,
      periodStart: baseDate,
      periodEnd: expiresAt,
      notes,
    });

    society.isSubscriptionPaid = true;
    society.subscriptionPlan = plan;
    society.subscriptionBilling = billingCycle;
    society.subscriptionStartedAt = society.subscriptionStartedAt || nowPay;
    society.subscriptionExpiresAt = expiresAt;
    await society.save();

    // Trigger Referral / Coupon Status & Usage logging
    try {
      if (appliedCouponInfo) {
        const { Coupon } = require("../coupon/coupon.model");
        const { CouponRedemption } = require("../coupon/coupon-redemption.model");
        const coupon = await Coupon.findById(appliedCouponInfo._id);
        if (coupon) {
          coupon.usedCount = (coupon.usedCount || 0) + 1;
          await coupon.save();

          await CouponRedemption.create({
            couponId: coupon._id,
            societyId: society._id,
            userId,
            originalAmount: amount + couponDiscountAmount,
            discountAmount: couponDiscountAmount,
            finalAmount: amount,
            redeemedAt: nowPay,
          });
        }
      } else if (paymentType === "initial" && society.appliedCouponCode) {
        const { Coupon } = require("../coupon/coupon.model");
        const { CouponRedemption } = require("../coupon/coupon-redemption.model");
        const coupon = await Coupon.findOne({ code: society.appliedCouponCode });
        if (coupon) {
          coupon.usedCount = (coupon.usedCount || 0) + 1;
          await coupon.save();

          await CouponRedemption.create({
            couponId: coupon._id,
            societyId: society._id,
            userId,
            originalAmount: amount + (society.discountAppliedAmount || 0),
            discountAmount: society.discountAppliedAmount || 0,
            finalAmount: amount,
            redeemedAt: nowPay,
          });
        }
      }

      if (
        (paymentType === "initial" || paymentType === "renewal") &&
        (society.referredByFreelancer || society.referralType === "freelancer")
      ) {
        const freelancerService = require("../freelancer/freelancer.service");
        await freelancerService.markSocietyPaid(society._id, amount, nowPay, paymentType);
      } else if (paymentType === "initial" && society.appliedReferralCode) {
        const { Referral } = require("../referral/referral.model");
        const referral = await Referral.findOne({ referredSociety: society._id });
        if (referral && referral.status === "REGISTERED") {
          referral.status = "PAID";
          referral.paidAt = nowPay;
          referral.giftStatus = "PENDING_GIFT";
          await referral.save();
        }
      }
    } catch (e) {
      console.error("Failed to update referral/coupon on subscription payment:", e.message);
    }

    try {
      const s = require("../../socket");
      if (s.emitSocietyChange) s.emitSocietyChange("update", society);
      if (s.emitToSuperAdmins) s.emitToSuperAdmins("subscription:paid", { payment, society, paymentType });
    } catch (_) {}

    return { society, payment, paymentType, proratedDetails: paymentType === "upgrade" ? { daysLeft, amount } : null };
  }

  async extendSubscription(id, data = {}, adminUserId) {
    const crypto = require("crypto");
    const society = await this.findRawById(id);
    if (!society) throw new AppError("Society not found", 404);

    const { days = 0, months = 0, customDate, isSubscriptionPaid = true, notes, plan, billingCycle } = data;

    let targetExpiry;
    if (customDate) {
      targetExpiry = new Date(customDate);
    } else {
      let base = society.subscriptionExpiresAt && new Date(society.subscriptionExpiresAt) > new Date()
        ? new Date(society.subscriptionExpiresAt)
        : new Date();

      targetExpiry = new Date(base);
      if (Number(months) > 0) {
        targetExpiry.setMonth(targetExpiry.getMonth() + Number(months));
      }
      if (Number(days) > 0) {
        targetExpiry.setDate(targetExpiry.getDate() + Number(days));
      }
    }

    society.subscriptionExpiresAt = targetExpiry;
    society.isSubscriptionPaid = Boolean(isSubscriptionPaid);
    if (plan) society.subscriptionPlan = plan;
    if (billingCycle) society.subscriptionBilling = billingCycle;
    if (!society.subscriptionStartedAt) society.subscriptionStartedAt = new Date();

    await society.save();

    let payment = null;
    try {
      const { SubscriptionPayment } = require("./subscription-payment.model");
      payment = await SubscriptionPayment.create({
        societyId: society._id,
        plan: society.subscriptionPlan || "standard",
        billingCycle: society.subscriptionBilling || "yearly",
        units: Math.max(1, society.totalUnits || 1),
        ratePerUnit: 0,
        amount: Number(data.recordedAmount) || 0,
        status: "paid",
        gateway: data.paymentMode || "Super Admin Manual Grant",
        transactionId: `GRANT-${Date.now()}-${crypto.randomBytes(3).toString("hex").toUpperCase()}`,
        periodStart: new Date(),
        periodEnd: targetExpiry,
        notes: notes || `Super Admin grant: ${days ? `+${days}d ` : ""}${months ? `+${months}m ` : ""}${customDate ? `Until ${new Date(customDate).toLocaleDateString()}` : ""}`,
      });
    } catch (_) {}

    if (Boolean(isSubscriptionPaid) && Number(data.recordedAmount) > 0 && society.referredByFreelancer) {
      try {
        const freelancerService = require("../freelancer/freelancer.service");
        await freelancerService.markSocietyPaid(society._id, Number(data.recordedAmount), new Date());
      } catch (e) {
        console.error("Failed to mark freelancer commission paid on grant:", e.message);
      }
    }

    try {
      const s = require("../../socket");
      if (s.emitSocietyChange) s.emitSocietyChange("update", society);
      if (s.emitToSuperAdmins) s.emitToSuperAdmins("subscription:grant", { payment, society });
    } catch (_) {}

    return society;
  }

  async getHistoricalAnalytics({ startYear, endYear }) {
    const { MaintenancePayment } = require("../maintenance/maintenance.model");
    const { SubscriptionPayment } = require("./subscription-payment.model");
    const now = new Date();
    const currentYear = now.getFullYear();

    const fromYear = parseInt(startYear, 10) || currentYear - 2; // Default last 3 years e.g. 2024
    const toYear = parseInt(endYear, 10) || currentYear; // e.g. 2026

    const startDate = new Date(fromYear, 0, 1);
    const endDate = new Date(toYear, 11, 31, 23, 59, 59, 999);

    // Fetch all societies, genuine subscription sales, and resident maintenance payments
    const [allSocieties, subscriptionAgg, paymentsAgg] = await Promise.all([
      Society.find(
        {},
        "name status city totalUnits subscriptionPlan subscriptionBilling createdAt"
      ).lean(),
      SubscriptionPayment.aggregate([
        {
          $match: {
            status: "paid",
            $or: [
              { paidAt: { $gte: startDate, $lte: endDate } },
              { createdAt: { $gte: startDate, $lte: endDate } },
            ],
          },
        },
        {
          $group: {
            _id: {
              year: { $year: { $ifNull: ["$paidAt", "$createdAt"] } },
              month: { $month: { $ifNull: ["$paidAt", "$createdAt"] } },
            },
            totalRevenue: { $sum: "$amount" },
            transactionCount: { $sum: 1 },
          },
        },
      ]).catch(() => []),
      MaintenancePayment.aggregate([
        {
          $match: {
            gatewayStatus: { $in: ["paid", "cash"] },
            $or: [
              { paidOn: { $gte: startDate, $lte: endDate } },
              { createdAt: { $gte: startDate, $lte: endDate } },
            ],
          },
        },
        {
          $group: {
            _id: {
              year: { $year: { $ifNull: ["$paidOn", "$createdAt"] } },
              month: { $month: { $ifNull: ["$paidOn", "$createdAt"] } },
            },
            totalRevenue: { $sum: "$amount" },
            transactionCount: { $sum: 1 },
          },
        },
      ]).catch(() => []),
    ]);

    const subscriptionMap = new Map();
    (subscriptionAgg || []).forEach((p) => {
      if (p._id?.year && p._id?.month) {
        subscriptionMap.set(`${p._id.year}-${p._id.month}`, {
          revenue: p.totalRevenue || 0,
          transactions: p.transactionCount || 0,
        });
      }
    });

    const paymentMap = new Map();
    (paymentsAgg || []).forEach((p) => {
      if (p._id?.year && p._id?.month) {
        paymentMap.set(`${p._id.year}-${p._id.month}`, {
          revenue: p.totalRevenue || 0,
          transactions: p.transactionCount || 0,
        });
      }
    });

    const monthlyTimeline = [];
    let cumulativeSocieties = 0;
    let cumulativeUnits = 0;

    // Iterate through every month in the specified range
    for (let y = fromYear; y <= toYear; y++) {
      const maxMonth = (y === currentYear) ? now.getMonth() : 11;
      for (let m = 0; m <= maxMonth; m++) {
        const monthStart = new Date(y, m, 1);
        const monthEnd = new Date(y, m + 1, 0, 23, 59, 59, 999);
        const monthLabel = monthStart.toLocaleDateString("en-US", { month: "short" });
        const monthNum = m + 1;

        // Societies registered up to this month
        const societiesUpToMonth = (allSocieties || []).filter(
          (s) => new Date(s.createdAt) <= monthEnd
        );
        cumulativeSocieties = societiesUpToMonth.length;
        cumulativeUnits = societiesUpToMonth.reduce((sum, s) => sum + (s.totalUnits || 0), 0);

        // Societies joined in this specific month
        const societiesJoinedThisMonth = (allSocieties || []).filter(
          (s) => new Date(s.createdAt) >= monthStart && new Date(s.createdAt) <= monthEnd
        );
        const newSocieties = societiesJoinedThisMonth.length;
        const newUnits = societiesJoinedThisMonth.reduce((sum, s) => sum + (s.totalUnits || 0), 0);

        // Genuine subscription and maintenance payments recorded
        const subData = subscriptionMap.get(`${y}-${monthNum}`) || { revenue: 0, transactions: 0 };
        const payData = paymentMap.get(`${y}-${monthNum}`) || { revenue: 0, transactions: 0 };

        monthlyTimeline.push({
          periodKey: `${y}-${String(monthNum).padStart(2, "0")}`,
          year: y,
          month: monthLabel,
          monthNum,
          label: `${monthLabel} ${y}`,
          totalRevenue: subData.revenue,
          saasRevenue: subData.revenue,
          paymentRevenue: payData.revenue,
          transactionCount: payData.transactions,
          newSocieties,
          cumulativeSocieties,
          newUnits,
          cumulativeUnits,
        });
      }
    }

    // High level summary metrics
    const totalHistoricalRevenue = monthlyTimeline.reduce((acc, m) => acc + m.totalRevenue, 0);
    const totalTransactions = monthlyTimeline.reduce((acc, m) => acc + m.transactionCount, 0);
    const peakRevenue = Math.max(0, ...monthlyTimeline.map((m) => m.totalRevenue));
    const avgMonthlyRevenue = monthlyTimeline.length > 0 ? Math.round(totalHistoricalRevenue / monthlyTimeline.length) : 0;

    const earliestSocietyYear = (allSocieties || []).reduce((earliest, s) => {
      const yr = s.createdAt ? new Date(s.createdAt).getFullYear() : currentYear;
      return yr < earliest ? yr : earliest;
    }, currentYear);
    const minYear = Math.min(earliestSocietyYear, currentYear - 2);
    const availableYears = [];
    for (let y = minYear; y <= currentYear; y++) {
      availableYears.push(y);
    }

    return {
      timeRange: {
        fromYear,
        toYear,
        availableYears,
      },
      summary: {
        totalRevenue: totalHistoricalRevenue,
        avgMonthlyRevenue,
        peakRevenue,
        totalTransactions,
        currentSocieties: cumulativeSocieties,
        currentUnits: cumulativeUnits,
      },
      timeline: monthlyTimeline,
    };
  }

  async deactivate(id) {
    const society = await Society.findByIdAndUpdate(
      id,
      { isActive: false, status: "suspended" },
      { new: true }
    );
    try {
      const s = require("../../socket");
      if (society && s.emitSocietyChange) s.emitSocietyChange("deactivate", society);
      else if (society && s.emitToSuperAdmins) s.emitToSuperAdmins("society:change", { action: "deactivate", society, id: society._id });
    } catch (_) {}
    return society;
  }

  async getEmergencyContacts(societyId) {
    const society = await Society.findById(societyId).select(
      'name contactPhone contactPersonName emergencyContacts securityPhone liftHelpline'
    ).lean();
    if (!society) {
      throw new AppError('Society not found', 404);
    }

    const { Staff } = require('../staff/staff.model');
    const { Membership } = require('../membership/membership.model');

    // 1. Fetch assigned active Security Guard
    let autoGuard = null;
    try {
      const guardStaff = await Staff.findOne({
        societyId,
        staffType: 'security_guard',
        isActive: true,
      })
        .populate('userId', 'name phone')
        .sort({ updatedAt: -1, createdAt: -1 })
        .lean();

      if (guardStaff && guardStaff.userId?.phone) {
        autoGuard = {
          name: guardStaff.userId.name || 'Main Gate Guard',
          phone: guardStaff.userId.phone,
          source: 'staff',
          gate: guardStaff.gate || 'Main Security Gate',
        };
      } else {
        const guardMember = await Membership.findOne({
          societyId,
          $or: [{ role: 'security_guard' }, { additionalRoles: 'security_guard' }],
          isActive: true,
        })
          .populate('userId', 'name phone')
          .sort({ updatedAt: -1, createdAt: -1 })
          .lean();

        if (guardMember && guardMember.userId?.phone) {
          autoGuard = {
            name: guardMember.userId.name || 'Security Guard',
            phone: guardMember.userId.phone,
            source: 'membership',
            gate: 'Main Security Gate',
          };
        }
      }
    } catch (_) {}

    // 2. Fetch assigned active Society Manager
    let autoManager = null;
    try {
      const managerMember = await Membership.findOne({
        societyId,
        $or: [
          { role: 'manager' },
          { additionalRoles: 'manager' },
          { role: 'helpdesk_manager' },
          { additionalRoles: 'helpdesk_manager' },
        ],
        isActive: true,
      })
        .populate('userId', 'name phone')
        .sort({ updatedAt: -1, createdAt: -1 })
        .lean();

      if (managerMember && managerMember.userId?.phone) {
        autoManager = {
          name: managerMember.userId.name || 'Society Manager',
          phone: managerMember.userId.phone,
          source: 'membership',
          role: managerMember.role,
        };
      } else {
        const managerStaff = await Staff.findOne({
          societyId,
          staffType: { $in: ['manager', 'office'] },
          isActive: true,
        })
          .populate('userId', 'name phone')
          .sort({ updatedAt: -1, createdAt: -1 })
          .lean();

        if (managerStaff && managerStaff.userId?.phone) {
          autoManager = {
            name: managerStaff.userId.name || 'Facility Manager',
            phone: managerStaff.userId.phone,
            source: 'staff',
          };
        } else {
          // Society Admin fallback
          const adminMember = await Membership.findOne({
            societyId,
            $or: [{ role: 'society_admin' }, { additionalRoles: 'society_admin' }],
            isActive: true,
          })
            .populate('userId', 'name phone')
            .sort({ updatedAt: -1, createdAt: -1 })
            .lean();

          if (adminMember && adminMember.userId?.phone) {
            autoManager = {
              name: adminMember.userId.name || society.contactPersonName || 'Society Admin',
              phone: adminMember.userId.phone,
              source: 'society_admin',
            };
          }
        }
      }
    } catch (_) {}

    // 3. Fetch assigned Lift Technician / Helpline
    let autoLift = null;
    try {
      const liftStaff = await Staff.findOne({
        societyId,
        staffType: 'technician',
        isActive: true,
      })
        .populate('userId', 'name phone')
        .sort({ updatedAt: -1, createdAt: -1 })
        .lean();

      if (liftStaff && liftStaff.userId?.phone) {
        autoLift = {
          name: liftStaff.userId.name || 'Lift Technician',
          phone: liftStaff.userId.phone,
          source: 'staff',
        };
      }
    } catch (_) {}

    const custom = {
      securityPhone: String(society.emergencyContacts?.securityPhone || society.securityPhone || '').trim(),
      managerPhone: String(society.emergencyContacts?.managerPhone || '').trim(),
      liftHelpline: String(society.emergencyContacts?.liftHelpline || society.liftHelpline || '').trim(),
    };

    const effectiveSecurityPhone = custom.securityPhone || autoGuard?.phone || '020-27654321';
    const effectiveManagerPhone = custom.managerPhone || autoManager?.phone || society.contactPhone || '020-27654322';
    const effectiveLiftHelpline = custom.liftHelpline || autoLift?.phone || '1800-209-5438';

    return {
      securityPhone: effectiveSecurityPhone,
      managerPhone: effectiveManagerPhone,
      liftHelpline: effectiveLiftHelpline,
      custom,
      autoDetected: {
        guard: autoGuard,
        manager: autoManager,
        lift: autoLift,
      },
    };
  }

  async updateEmergencyContacts(societyId, data = {}, userId) {
    const society = await Society.findById(societyId);
    if (!society) {
      throw new AppError('Society not found', 404);
    }

    if (!society.emergencyContacts) {
      society.emergencyContacts = {};
    }

    if (data.securityPhone !== undefined) {
      society.emergencyContacts.securityPhone = String(data.securityPhone || '').trim();
      society.securityPhone = society.emergencyContacts.securityPhone;
    }
    if (data.managerPhone !== undefined) {
      society.emergencyContacts.managerPhone = String(data.managerPhone || '').trim();
    }
    if (data.liftHelpline !== undefined) {
      society.emergencyContacts.liftHelpline = String(data.liftHelpline || '').trim();
      society.liftHelpline = society.emergencyContacts.liftHelpline;
    }

    if (userId) {
      society.updatedBy = userId;
    }

    await society.save();
    return this.getEmergencyContacts(societyId);
  }

  async getMaintenanceAnalytics(query = {}) {
    const { MaintenancePayment } = require("../maintenance/maintenance.model");
    const { Society } = require("./society.model");

    const match = {
      gatewayStatus: { $in: ["paid", "cash"] },
      isActive: { $ne: false },
    };

    if (query.societyId) {
      const mongoose = require("mongoose");
      match.societyId = new mongoose.Types.ObjectId(query.societyId);
    }

    if (query.method === "online") {
      match.$or = [
        { gatewayStatus: "paid" },
        { paymentGateway: { $in: ["cashfree", "razorpay"] } },
      ];
    } else if (query.method === "offline" || query.method === "cash") {
      match.gatewayStatus = { $ne: "paid" };
      match.paymentGateway = { $nin: ["cashfree", "razorpay"] };
    }

    if (query.year) {
      const year = Number(query.year);
      const startOfYear = new Date(year, 0, 1);
      const endOfYear = new Date(year, 11, 31, 23, 59, 59, 999);
      match.paidOn = { $gte: startOfYear, $lte: endOfYear };
    }

    if (query.month && query.year) {
      const year = Number(query.year);
      const month = Number(query.month) - 1;
      const startOfMonth = new Date(year, month, 1);
      const endOfMonth = new Date(year, month + 1, 0, 23, 59, 59, 999);
      match.paidOn = { $gte: startOfMonth, $lte: endOfMonth };
    }

    // 1. Overall Summary
    const summaryAgg = await MaintenancePayment.aggregate([
      { $match: match },
      {
        $group: {
          _id: null,
          totalAmount: { $sum: "$amount" },
          totalCount: { $sum: 1 },
          onlineAmount: {
            $sum: {
              $cond: [
                { $or: [{ $eq: ["$gatewayStatus", "paid"] }, { $in: ["$paymentGateway", ["cashfree", "razorpay"]] }] },
                "$amount",
                0,
              ],
            },
          },
          onlineCount: {
            $sum: {
              $cond: [
                { $or: [{ $eq: ["$gatewayStatus", "paid"] }, { $in: ["$paymentGateway", ["cashfree", "razorpay"]] }] },
                1,
                0,
              ],
            },
          },
          offlineAmount: {
            $sum: {
              $cond: [
                { $and: [{ $ne: ["$gatewayStatus", "paid"] }, { $not: [{ $in: ["$paymentGateway", ["cashfree", "razorpay"]] }] }] },
                "$amount",
                0,
              ],
            },
          },
          offlineCount: {
            $sum: {
              $cond: [
                { $and: [{ $ne: ["$gatewayStatus", "paid"] }, { $not: [{ $in: ["$paymentGateway", ["cashfree", "razorpay"]] }] }] },
                1,
                0,
              ],
            },
          },
        },
      },
    ]);

    const s = summaryAgg[0] || {
      totalAmount: 0,
      totalCount: 0,
      onlineAmount: 0,
      onlineCount: 0,
      offlineAmount: 0,
      offlineCount: 0,
    };

    const summary = {
      totalAmount: s.totalAmount || 0,
      totalCount: s.totalCount || 0,
      onlineAmount: s.onlineAmount || 0,
      onlineCount: s.onlineCount || 0,
      offlineAmount: s.offlineAmount || 0,
      offlineCount: s.offlineCount || 0,
      onlinePercent: s.totalAmount > 0 ? Math.round((s.onlineAmount / s.totalAmount) * 100) : 0,
      offlinePercent: s.totalAmount > 0 ? Math.round((s.offlineAmount / s.totalAmount) * 100) : 0,
      avgAmount: s.totalCount > 0 ? Math.round(s.totalAmount / s.totalCount) : 0,
    };

    // 2. Society-wise Breakdown
    const bySocietyAgg = await MaintenancePayment.aggregate([
      { $match: match },
      {
        $group: {
          _id: "$societyId",
          totalAmount: { $sum: "$amount" },
          totalCount: { $sum: 1 },
          onlineAmount: {
            $sum: {
              $cond: [
                { $or: [{ $eq: ["$gatewayStatus", "paid"] }, { $in: ["$paymentGateway", ["cashfree", "razorpay"]] }] },
                "$amount",
                0,
              ],
            },
          },
          onlineCount: {
            $sum: {
              $cond: [
                { $or: [{ $eq: ["$gatewayStatus", "paid"] }, { $in: ["$paymentGateway", ["cashfree", "razorpay"]] }] },
                1,
                0,
              ],
            },
          },
          offlineAmount: {
            $sum: {
              $cond: [
                { $and: [{ $ne: ["$gatewayStatus", "paid"] }, { $not: [{ $in: ["$paymentGateway", ["cashfree", "razorpay"]] }] }] },
                "$amount",
                0,
              ],
            },
          },
          offlineCount: {
            $sum: {
              $cond: [
                { $and: [{ $ne: ["$gatewayStatus", "paid"] }, { $not: [{ $in: ["$paymentGateway", ["cashfree", "razorpay"]] }] }] },
                1,
                0,
              ],
            },
          },
          lastPaymentDate: { $max: "$paidOn" },
        },
      },
      { $sort: { totalAmount: -1 } },
    ]);

    const societyIds = bySocietyAgg.map((b) => b._id).filter(Boolean);
    const societiesList = await Society.find(
      { _id: { $in: societyIds } },
      "name city state totalUnits status"
    ).lean();
    const socMap = new Map(societiesList.map((soc) => [String(soc._id), soc]));

    const bySociety = bySocietyAgg.map((b) => {
      const soc = socMap.get(String(b._id)) || {};
      return {
        societyId: b._id,
        name: soc.name || "Unknown Society",
        city: soc.city || "N/A",
        state: soc.state || "",
        totalUnits: soc.totalUnits || 0,
        status: soc.status || "active",
        totalAmount: b.totalAmount,
        totalCount: b.totalCount,
        onlineAmount: b.onlineAmount,
        onlineCount: b.onlineCount,
        offlineAmount: b.offlineAmount,
        offlineCount: b.offlineCount,
        onlinePercent: b.totalAmount > 0 ? Math.round((b.onlineAmount / b.totalAmount) * 100) : 0,
        lastPaymentDate: b.lastPaymentDate,
      };
    });

    // 3. Monthly Trend (last 12 months)
    const now = new Date();
    const monthlyTrend = [];
    const monthlyAgg = await MaintenancePayment.aggregate([
      { $match: { gatewayStatus: { $in: ["paid", "cash"] }, isActive: { $ne: false } } },
      {
        $group: {
          _id: {
            year: { $year: { $ifNull: ["$paidOn", "$createdAt"] } },
            month: { $month: { $ifNull: ["$paidOn", "$createdAt"] } },
          },
          total: { $sum: "$amount" },
          online: {
            $sum: {
              $cond: [
                { $or: [{ $eq: ["$gatewayStatus", "paid"] }, { $in: ["$paymentGateway", ["cashfree", "razorpay"]] }] },
                "$amount",
                0,
              ],
            },
          },
          offline: {
            $sum: {
              $cond: [
                { $and: [{ $ne: ["$gatewayStatus", "paid"] }, { $not: [{ $in: ["$paymentGateway", ["cashfree", "razorpay"]] }] }] },
                "$amount",
                0,
              ],
            },
          },
          count: { $sum: 1 },
        },
      },
    ]);

    const monthMap = new Map(
      monthlyAgg.map((m) => [`${m._id.year}-${m._id.month}`, m])
    );

    for (let i = 11; i >= 0; i--) {
      const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
      const yr = d.getFullYear();
      const mo = d.getMonth() + 1;
      const key = `${yr}-${mo}`;
      const rec = monthMap.get(key) || { total: 0, online: 0, offline: 0, count: 0 };
      const label = d.toLocaleDateString("en-US", { month: "short" }) + " '" + String(yr).slice(-2);
      monthlyTrend.push({
        year: yr,
        month: mo,
        label,
        total: rec.total || 0,
        online: rec.online || 0,
        offline: rec.offline || 0,
        count: rec.count || 0,
      });
    }

    // 4. Paginated Transactions Log
    const page = Math.max(1, parseInt(query.page, 10) || 1);
    const limit = Math.max(1, Math.min(100, parseInt(query.limit, 10) || 20));
    const skip = (page - 1) * limit;

    let txQuery = MaintenancePayment.find(match)
      .populate("societyId", "name city state")
      .populate({
        path: "unitId",
        select: "label block ownerId tenantId",
        populate: [
          { path: "ownerId", select: "name phone" },
          { path: "tenantId", select: "name phone" },
        ],
      })
      .populate("recordedBy", "name phone")
      .sort({ paidOn: -1, createdAt: -1 })
      .skip(skip)
      .limit(limit)
      .lean();

    const [transactionsRaw, txTotal] = await Promise.all([
      txQuery,
      MaintenancePayment.countDocuments(match),
    ]);

    const transactions = transactionsRaw.map((tx) => {
      const isOnline =
        tx.gatewayStatus === "paid" ||
        ["cashfree", "razorpay"].includes(tx.paymentGateway);
      return {
        _id: tx._id,
        receiptNo: tx.receiptNo || "N/A",
        societyId: tx.societyId?._id,
        societyName: tx.societyId?.name || "Society",
        societyCity: tx.societyId?.city || "",
        unitId: tx.unitId?._id,
        unitLabel: tx.unitId?.label || "Unit",
        unitBlock: tx.unitId?.block || "",
        residentName: tx.residentName || tx.tenantName || tx.ownerName || tx.unitId?.tenantId?.name || tx.unitId?.ownerId?.name || "Resident",
        residentPhone: tx.residentPhone || tx.tenantPhone || tx.ownerPhone || tx.unitId?.tenantId?.phone || tx.unitId?.ownerId?.phone || "",
        amount: tx.amount,
        totalAmount: tx.totalAmount || tx.amount,
        isOnline,
        paymentGateway: isOnline ? (tx.paymentGateway === "cashfree" ? "Cashfree" : "Online Gateway") : "Cash",
        method: tx.method || (isOnline ? "Online" : "Cash"),
        paidOn: tx.paidOn || tx.createdAt,
        gatewayStatus: tx.gatewayStatus,
        recordedByName: tx.recordedByName || tx.recordedBy?.name || "Admin",
      };
    });

    return {
      summary,
      bySociety,
      monthlyTrend,
      transactions,
      pagination: {
        page,
        limit,
        total: txTotal,
        totalPages: Math.ceil(txTotal / limit),
      },
    };
  }
  async getCollectionsAnalytics(query = {}) {
    const { Collection, CollectionPayment } = require("../collections/collection.model");
    const { Society } = require("./society.model");

    const match = {
      gatewayStatus: { $in: ["paid", "cash"] },
      isActive: { $ne: false },
      isReversed: { $ne: true },
    };

    if (query.societyId) {
      const mongoose = require("mongoose");
      match.societyId = new mongoose.Types.ObjectId(query.societyId);
    }

    if (query.collectionId) {
      const mongoose = require("mongoose");
      match.collectionId = new mongoose.Types.ObjectId(query.collectionId);
    }

    if (query.method === "online") {
      match.$or = [
        { gatewayStatus: "paid" },
        { paymentGateway: { $in: ["cashfree", "razorpay"] } },
      ];
    } else if (query.method === "offline" || query.method === "cash") {
      match.gatewayStatus = { $ne: "paid" };
      match.paymentGateway = { $nin: ["cashfree", "razorpay"] };
    }

    if (query.year) {
      const year = Number(query.year);
      const startOfYear = new Date(year, 0, 1);
      const endOfYear = new Date(year, 11, 31, 23, 59, 59, 999);
      match.paidOn = { $gte: startOfYear, $lte: endOfYear };
    }

    if (query.month && query.year) {
      const year = Number(query.year);
      const month = Number(query.month) - 1;
      const startOfMonth = new Date(year, month, 1);
      const endOfMonth = new Date(year, month + 1, 0, 23, 59, 59, 999);
      match.paidOn = { $gte: startOfMonth, $lte: endOfMonth };
    }

    // 1. Overall Summary
    const summaryAgg = await CollectionPayment.aggregate([
      { $match: match },
      {
        $group: {
          _id: null,
          totalAmount: { $sum: "$amount" },
          totalCount: { $sum: 1 },
          onlineAmount: {
            $sum: {
              $cond: [
                { $or: [{ $eq: ["$gatewayStatus", "paid"] }, { $in: ["$paymentGateway", ["cashfree", "razorpay"]] }] },
                "$amount",
                0,
              ],
            },
          },
          onlineCount: {
            $sum: {
              $cond: [
                { $or: [{ $eq: ["$gatewayStatus", "paid"] }, { $in: ["$paymentGateway", ["cashfree", "razorpay"]] }] },
                1,
                0,
              ],
            },
          },
          offlineAmount: {
            $sum: {
              $cond: [
                { $and: [{ $ne: ["$gatewayStatus", "paid"] }, { $not: [{ $in: ["$paymentGateway", ["cashfree", "razorpay"]] }] }] },
                "$amount",
                0,
              ],
            },
          },
          offlineCount: {
            $sum: {
              $cond: [
                { $and: [{ $ne: ["$gatewayStatus", "paid"] }, { $not: [{ $in: ["$paymentGateway", ["cashfree", "razorpay"]] }] }] },
                1,
                0,
              ],
            },
          },
        },
      },
    ]);

    const activeDrivesCount = await Collection.countDocuments({
      status: "active",
      isActive: true,
      ...(query.societyId ? { societyId: query.societyId } : {}),
    }).catch(() => 0);

    const s = summaryAgg[0] || {
      totalAmount: 0,
      totalCount: 0,
      onlineAmount: 0,
      onlineCount: 0,
      offlineAmount: 0,
      offlineCount: 0,
    };

    const summary = {
      totalAmount: s.totalAmount || 0,
      totalCount: s.totalCount || 0,
      onlineAmount: s.onlineAmount || 0,
      onlineCount: s.onlineCount || 0,
      offlineAmount: s.offlineAmount || 0,
      offlineCount: s.offlineCount || 0,
      onlinePercent: s.totalAmount > 0 ? Math.round((s.onlineAmount / s.totalAmount) * 100) : 0,
      offlinePercent: s.totalAmount > 0 ? Math.round((s.offlineAmount / s.totalAmount) * 100) : 0,
      avgAmount: s.totalCount > 0 ? Math.round(s.totalAmount / s.totalCount) : 0,
      activeDrivesCount,
    };

    // 2. Collection Campaigns Breakdown
    const byCollectionAgg = await CollectionPayment.aggregate([
      { $match: match },
      {
        $group: {
          _id: "$collectionId",
          societyId: { $first: "$societyId" },
          totalAmount: { $sum: "$amount" },
          totalCount: { $sum: 1 },
          onlineAmount: {
            $sum: {
              $cond: [
                { $or: [{ $eq: ["$gatewayStatus", "paid"] }, { $in: ["$paymentGateway", ["cashfree", "razorpay"]] }] },
                "$amount",
                0,
              ],
            },
          },
          onlineCount: {
            $sum: {
              $cond: [
                { $or: [{ $eq: ["$gatewayStatus", "paid"] }, { $in: ["$paymentGateway", ["cashfree", "razorpay"]] }] },
                1,
                0,
              ],
            },
          },
          offlineAmount: {
            $sum: {
              $cond: [
                { $and: [{ $ne: ["$gatewayStatus", "paid"] }, { $not: [{ $in: ["$paymentGateway", ["cashfree", "razorpay"]] }] }] },
                "$amount",
                0,
              ],
            },
          },
          offlineCount: {
            $sum: {
              $cond: [
                { $and: [{ $ne: ["$gatewayStatus", "paid"] }, { $not: [{ $in: ["$paymentGateway", ["cashfree", "razorpay"]] }] }] },
                1,
                0,
              ],
            },
          },
          lastPaymentDate: { $max: "$paidOn" },
        },
      },
      { $sort: { totalAmount: -1 } },
    ]);

    const collectionIds = byCollectionAgg.map((b) => b._id).filter(Boolean);
    const collectionsList = await Collection.find(
      { _id: { $in: collectionIds } }
    ).populate("societyId", "name city").lean();
    const colMap = new Map(collectionsList.map((col) => [String(col._id), col]));

    const byCollection = byCollectionAgg.map((b) => {
      const col = colMap.get(String(b._id)) || {};
      const targetAmount = col.targetAmount || 0;
      const percentTarget = targetAmount > 0 ? Math.min(100, Math.round((b.totalAmount / targetAmount) * 100)) : 100;
      return {
        collectionId: b._id,
        title: col.title || "Collection Drive",
        category: col.category || "festival",
        targetAmount: col.targetAmount || 0,
        amountPerUnit: col.amount || 0,
        dueDate: col.dueDate,
        status: col.status || "active",
        societyId: b.societyId || col.societyId?._id,
        societyName: col.societyId?.name || "Society",
        societyCity: col.societyId?.city || "",
        totalAmount: b.totalAmount,
        totalCount: b.totalCount,
        onlineAmount: b.onlineAmount,
        onlineCount: b.onlineCount,
        offlineAmount: b.offlineAmount,
        offlineCount: b.offlineCount,
        onlinePercent: b.totalAmount > 0 ? Math.round((b.onlineAmount / b.totalAmount) * 100) : 0,
        percentTarget,
        lastPaymentDate: b.lastPaymentDate,
      };
    });

    // 3. Society-wise Breakdown
    const bySocietyAgg = await CollectionPayment.aggregate([
      { $match: match },
      {
        $group: {
          _id: "$societyId",
          totalAmount: { $sum: "$amount" },
          totalCount: { $sum: 1 },
          onlineAmount: {
            $sum: {
              $cond: [
                { $or: [{ $eq: ["$gatewayStatus", "paid"] }, { $in: ["$paymentGateway", ["cashfree", "razorpay"]] }] },
                "$amount",
                0,
              ],
            },
          },
          onlineCount: {
            $sum: {
              $cond: [
                { $or: [{ $eq: ["$gatewayStatus", "paid"] }, { $in: ["$paymentGateway", ["cashfree", "razorpay"]] }] },
                1,
                0,
              ],
            },
          },
          offlineAmount: {
            $sum: {
              $cond: [
                { $and: [{ $ne: ["$gatewayStatus", "paid"] }, { $not: [{ $in: ["$paymentGateway", ["cashfree", "razorpay"]] }] }] },
                "$amount",
                0,
              ],
            },
          },
          offlineCount: {
            $sum: {
              $cond: [
                { $and: [{ $ne: ["$gatewayStatus", "paid"] }, { $not: [{ $in: ["$paymentGateway", ["cashfree", "razorpay"]] }] }] },
                1,
                0,
              ],
            },
          },
          lastPaymentDate: { $max: "$paidOn" },
        },
      },
      { $sort: { totalAmount: -1 } },
    ]);

    const societyIds = bySocietyAgg.map((b) => b._id).filter(Boolean);
    const societiesList = await Society.find(
      { _id: { $in: societyIds } },
      "name city state totalUnits status"
    ).lean();
    const socMap = new Map(societiesList.map((soc) => [String(soc._id), soc]));

    const bySociety = bySocietyAgg.map((b) => {
      const soc = socMap.get(String(b._id)) || {};
      return {
        societyId: b._id,
        name: soc.name || "Unknown Society",
        city: soc.city || "N/A",
        state: soc.state || "",
        totalUnits: soc.totalUnits || 0,
        status: soc.status || "active",
        totalAmount: b.totalAmount,
        totalCount: b.totalCount,
        onlineAmount: b.onlineAmount,
        onlineCount: b.onlineCount,
        offlineAmount: b.offlineAmount,
        offlineCount: b.offlineCount,
        onlinePercent: b.totalAmount > 0 ? Math.round((b.onlineAmount / b.totalAmount) * 100) : 0,
        lastPaymentDate: b.lastPaymentDate,
      };
    });

    // 4. Monthly Trend (last 12 months)
    const now = new Date();
    const monthlyTrend = [];
    const monthlyAgg = await CollectionPayment.aggregate([
      { $match: { gatewayStatus: { $in: ["paid", "cash"] }, isActive: { $ne: false }, isReversed: { $ne: true } } },
      {
        $group: {
          _id: {
            year: { $year: { $ifNull: ["$paidOn", "$createdAt"] } },
            month: { $month: { $ifNull: ["$paidOn", "$createdAt"] } },
          },
          total: { $sum: "$amount" },
          online: {
            $sum: {
              $cond: [
                { $or: [{ $eq: ["$gatewayStatus", "paid"] }, { $in: ["$paymentGateway", ["cashfree", "razorpay"]] }] },
                "$amount",
                0,
              ],
            },
          },
          offline: {
            $sum: {
              $cond: [
                { $and: [{ $ne: ["$gatewayStatus", "paid"] }, { $not: [{ $in: ["$paymentGateway", ["cashfree", "razorpay"]] }] }] },
                "$amount",
                0,
              ],
            },
          },
          count: { $sum: 1 },
        },
      },
    ]);

    const monthMap = new Map(
      monthlyAgg.map((m) => [`${m._id.year}-${m._id.month}`, m])
    );

    for (let i = 11; i >= 0; i--) {
      const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
      const yr = d.getFullYear();
      const mo = d.getMonth() + 1;
      const key = `${yr}-${mo}`;
      const rec = monthMap.get(key) || { total: 0, online: 0, offline: 0, count: 0 };
      const label = d.toLocaleDateString("en-US", { month: "short" }) + " '" + String(yr).slice(-2);
      monthlyTrend.push({
        year: yr,
        month: mo,
        label,
        total: rec.total || 0,
        online: rec.online || 0,
        offline: rec.offline || 0,
        count: rec.count || 0,
      });
    }

    // 5. Paginated Transactions Log
    const page = Math.max(1, parseInt(query.page, 10) || 1);
    const limit = Math.max(1, Math.min(100, parseInt(query.limit, 10) || 20));
    const skip = (page - 1) * limit;

    let txQuery = CollectionPayment.find(match)
      .populate("societyId", "name city state")
      .populate("collectionId", "title category targetAmount status")
      .populate({
        path: "unitId",
        select: "label block ownerId tenantId",
        populate: [
          { path: "ownerId", select: "name phone" },
          { path: "tenantId", select: "name phone" },
        ],
      })
      .populate("recordedBy", "name phone")
      .sort({ paidOn: -1, createdAt: -1 })
      .skip(skip)
      .limit(limit)
      .lean();

    const [transactionsRaw, txTotal, allCollectionsList] = await Promise.all([
      txQuery,
      CollectionPayment.countDocuments(match),
      Collection.find({ isActive: true }, "title category status societyId").lean().catch(() => []),
    ]);

    const transactions = transactionsRaw.map((tx) => {
      const isOnline =
        tx.gatewayStatus === "paid" ||
        ["cashfree", "razorpay"].includes(tx.paymentGateway);
      return {
        _id: tx._id,
        receiptNo: tx.receiptNo || "N/A",
        collectionId: tx.collectionId?._id,
        collectionTitle: tx.collectionId?.title || "Fund Collection",
        collectionCategory: tx.collectionId?.category || "other",
        societyId: tx.societyId?._id,
        societyName: tx.societyId?.name || "Society",
        societyCity: tx.societyId?.city || "",
        unitId: tx.unitId?._id,
        unitLabel: tx.unitId?.label || "Unit",
        unitBlock: tx.unitId?.block || "",
        residentName: tx.residentName || tx.tenantName || tx.ownerName || tx.unitId?.tenantId?.name || tx.unitId?.ownerId?.name || "Resident",
        residentPhone: tx.residentPhone || tx.tenantPhone || tx.ownerPhone || tx.unitId?.tenantId?.phone || tx.unitId?.ownerId?.phone || "",
        amount: tx.amount,
        totalAmount: tx.amount,
        isOnline,
        paymentGateway: isOnline ? (tx.paymentGateway === "cashfree" ? "Cashfree" : "Online Gateway") : "Cash",
        method: tx.method || (isOnline ? "Online" : "Cash"),
        paidOn: tx.paidOn || tx.createdAt,
        gatewayStatus: tx.gatewayStatus,
        recordedByName: tx.recordedByName || tx.recordedBy?.name || "Admin",
      };
    });

    return {
      summary,
      byCollection,
      bySociety,
      monthlyTrend,
      transactions,
      allCollections: allCollectionsList,
      pagination: {
        page,
        limit,
        total: txTotal,
        totalPages: Math.ceil(txTotal / limit),
      },
    };
  }
}

module.exports = new SocietyService();