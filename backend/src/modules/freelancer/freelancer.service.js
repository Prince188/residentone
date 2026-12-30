const jwt = require("jsonwebtoken");
const crypto = require("crypto");
const argon2 = require("argon2");
const { config } = require("../../config");
const { AppError } = require("../../shared/utils/errors");
const { Freelancer } = require("./freelancer.model");
const { FreelancerSetting } = require("./freelancer-setting.model");
const { FreelancerCommission } = require("./freelancer-commission.model");

const DUMMY_ARGON2_HASH =
  "$argon2id$v=19$m=19456,t=2,p=1$c29tZXNhbHR2YWx1ZQ$AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA";

function normalizePhoneDigits(phone) {
  return String(phone || "").replace(/\D/g, "");
}

function phonesMatch(phoneA, phoneB) {
  const digitsA = normalizePhoneDigits(phoneA);
  const digitsB = normalizePhoneDigits(phoneB);
  if (digitsA.length < 10 || digitsB.length < 10) return false;
  return digitsA.slice(-10) === digitsB.slice(-10);
}

function sanitizeFreelancer(doc) {
  const obj = typeof doc.toObject === "function" ? doc.toObject() : { ...doc };
  delete obj.passwordHash;
  delete obj.failedLoginAttempts;
  delete obj.lockUntil;
  return obj;
}

async function getOrCreateFreelancerSetting() {
  let setting = await FreelancerSetting.findOne();
  if (!setting) {
    setting = await FreelancerSetting.create({
      isProgramActive: true,
      commissionType: "FLAT",
      commissionValue: 1000,
      societyDiscountType: "FLAT",
      societyDiscountValue: 500,
      payoutHoldDays: 7,
      renewalCommissionPercent: 0,
      silverMinPaid: 3,
      silverBonus: 250,
      goldMinPaid: 10,
      goldBonus: 500,
      platinumMinPaid: 25,
      platinumBonus: 1000,
    });
  }
  return setting;
}

function resolveTierForPaidCount(paidCount, setting) {
  const count = Number(paidCount) || 0;
  const silverMin = Number(setting?.silverMinPaid ?? 3);
  const silverBonus = Number(setting?.silverBonus ?? 250);
  const goldMin = Number(setting?.goldMinPaid ?? 10);
  const goldBonus = Number(setting?.goldBonus ?? 500);
  const platinumMin = Number(setting?.platinumMinPaid ?? 25);
  const platinumBonus = Number(setting?.platinumBonus ?? 1000);

  if (count >= platinumMin) {
    return {
      tierName: "Platinum",
      tierBonusAmount: platinumBonus,
      nextTierName: null,
      nextTierTarget: platinumMin,
      remainingForNext: 0,
    };
  }
  if (count >= goldMin) {
    return {
      tierName: "Gold",
      tierBonusAmount: goldBonus,
      nextTierName: "Platinum",
      nextTierTarget: platinumMin,
      remainingForNext: Math.max(0, platinumMin - count),
    };
  }
  if (count >= silverMin) {
    return {
      tierName: "Silver",
      tierBonusAmount: silverBonus,
      nextTierName: "Gold",
      nextTierTarget: goldMin,
      remainingForNext: Math.max(0, goldMin - count),
    };
  }
  return {
    tierName: "Starter",
    tierBonusAmount: 0,
    nextTierName: "Silver",
    nextTierTarget: silverMin,
    remainingForNext: Math.max(0, silverMin - count),
  };
}

function generateTokens(freelancer) {
  const tokenVersion = typeof freelancer.tokenVersion === "number" ? freelancer.tokenVersion : 0;
  const basePayload = {
    tokenType: "freelancer",
    freelancerId: String(freelancer._id),
    tokenVersion,
  };
  const accessToken = jwt.sign(basePayload, config.jwt.accessSecret, {
    expiresIn: config.jwt.accessExpiry,
  });
  const refreshToken = jwt.sign(
    { ...basePayload, jti: crypto.randomUUID() },
    config.jwt.refreshSecret,
    { expiresIn: config.jwt.refreshExpiry }
  );
  return { accessToken, refreshToken };
}

async function register(data) {
  const cleanEmail = String(data.email || "").trim().toLowerCase();
  const cleanPhone = String(data.phone || "").trim();

  const existingEmail = await Freelancer.findOne({ email: cleanEmail });
  if (existingEmail) {
    throw new AppError("A freelancer account with this email already exists", 409);
  }

  const digits = normalizePhoneDigits(cleanPhone);
  const phoneQuery = digits.length >= 10
    ? { $or: [{ phone: cleanPhone }, { phone: new RegExp(`${digits.slice(-10)}$`) }] }
    : { phone: cleanPhone };
  const existingPhone = await Freelancer.findOne(phoneQuery);
  if (existingPhone) {
    throw new AppError("A freelancer account with this phone number already exists", 409);
  }

  const freelancer = await Freelancer.create({
    name: data.name,
    email: cleanEmail,
    phone: cleanPhone,
    passwordHash: data.password,
    city: data.city || "",
    state: data.state || "",
    occupation: data.occupation || "",
    upiId: data.upiId || "",
  });

  const tokens = generateTokens(freelancer);
  return {
    freelancer: sanitizeFreelancer(freelancer),
    ...tokens,
  };
}

async function login(identifier, password) {
  const value = String(identifier || "").trim();
  const isEmail = value.includes("@");
  let freelancer = null;

  if (isEmail) {
    freelancer = await Freelancer.findOne({ email: value.toLowerCase() }).select("+passwordHash");
  } else {
    const digits = normalizePhoneDigits(value);
    const query = digits.length >= 10
      ? { $or: [{ phone: value }, { phone: new RegExp(`${digits.slice(-10)}$`) }] }
      : { phone: value };
    freelancer = await Freelancer.findOne(query).select("+passwordHash");
  }

  if (!freelancer) {
    await argon2.verify(DUMMY_ARGON2_HASH, password || "").catch(() => false);
    throw new AppError("Invalid email/phone or password", 401);
  }

  if (!freelancer.isActive) {
    throw new AppError("Your freelancer account has been deactivated. Contact support.", 403);
  }

  if (freelancer.isLocked()) {
    const remainingMin = Math.ceil((freelancer.lockUntil.getTime() - Date.now()) / 60000);
    throw new AppError(`Too many failed attempts. Try again in ${remainingMin} minute(s).`, 429);
  }

  const valid = await freelancer.comparePassword(password);
  if (!valid) {
    freelancer.failedLoginAttempts = (freelancer.failedLoginAttempts || 0) + 1;
    if (freelancer.failedLoginAttempts >= 5) {
      freelancer.lockUntil = new Date(Date.now() + 15 * 60 * 1000);
      freelancer.failedLoginAttempts = 0;
    }
    await freelancer.save();
    throw new AppError("Invalid email/phone or password", 401);
  }

  if (freelancer.failedLoginAttempts > 0 || freelancer.lockUntil) {
    freelancer.failedLoginAttempts = 0;
    freelancer.lockUntil = null;
    await freelancer.save();
  }

  const tokens = generateTokens(freelancer);
  return {
    freelancer: sanitizeFreelancer(freelancer),
    ...tokens,
  };
}

async function refreshTokens(refreshToken) {
  let decoded;
  try {
    decoded = jwt.verify(refreshToken, config.jwt.refreshSecret);
  } catch (_) {
    throw new AppError("Invalid or expired refresh token", 401);
  }

  if (decoded.tokenType !== "freelancer" || !decoded.freelancerId) {
    throw new AppError("Invalid freelancer refresh token", 401);
  }

  const freelancer = await Freelancer.findById(decoded.freelancerId);
  if (!freelancer || !freelancer.isActive) {
    throw new AppError("Freelancer account unavailable", 401);
  }

  const currentVersion = typeof freelancer.tokenVersion === "number" ? freelancer.tokenVersion : 0;
  if (decoded.tokenVersion !== undefined && decoded.tokenVersion !== currentVersion) {
    throw new AppError("Session revoked. Please log in again.", 401);
  }

  return generateTokens(freelancer);
}

function computeDiscountAmount(setting, orderAmount = 0) {
  const value = Number(setting.societyDiscountValue) || 0;
  if (value <= 0) return 0;
  if (setting.societyDiscountType === "PERCENTAGE") {
    if (!orderAmount || orderAmount <= 0) return 0;
    return Math.round((orderAmount * value) / 100);
  }
  return value;
}

function computeCommissionAmount(freelancer, setting, subscriptionAmount = 0) {
  const type = freelancer?.commissionOverrideType || setting.commissionType || "FLAT";
  const value =
    freelancer?.commissionOverrideValue !== null && freelancer?.commissionOverrideValue !== undefined
      ? Number(freelancer.commissionOverrideValue)
      : Number(setting.commissionValue) || 0;

  if (value <= 0) return 0;
  if (type === "PERCENTAGE") {
    if (!subscriptionAmount || subscriptionAmount <= 0) return 0;
    return Math.round((subscriptionAmount * value) / 100);
  }
  return value;
}

async function validateFreelancerCode(code, options = {}) {
  if (!code || typeof code !== "string") {
    throw new AppError("Freelancer referral code is required", 400);
  }

  const cleanCode = code.trim().toUpperCase();
  const setting = await getOrCreateFreelancerSetting();
  if (!setting.isProgramActive) {
    throw new AppError("Freelancer referral program is currently inactive", 400);
  }

  const freelancer = await Freelancer.findOne({ freelancerCode: cleanCode, isActive: true });
  if (!freelancer) {
    throw new AppError("Invalid or inactive freelancer referral code", 400);
  }

  const contactEmail = String(options.contactEmail || "").trim().toLowerCase();
  const contactPhone = String(options.contactPhone || "").trim();
  if (
    (contactEmail && contactEmail === freelancer.email) ||
    (contactPhone && phonesMatch(contactPhone, freelancer.phone))
  ) {
    throw new AppError(
      "Self-referral is not allowed: freelancer contact cannot match the society contact",
      400
    );
  }

  const discountAmount = computeDiscountAmount(setting, Number(options.orderAmount) || 0);

  return {
    valid: true,
    code: cleanCode,
    freelancer: {
      _id: freelancer._id,
      name: freelancer.name,
      freelancerCode: freelancer.freelancerCode,
    },
    discountType: setting.societyDiscountType,
    discountValue: discountAmount,
  };
}

async function trackFunnelEvent(code, eventType) {
  const cleanCode = String(code || "").trim().toUpperCase();
  if (!cleanCode) return { tracked: false };

  const fieldMap = {
    LINK_CLICK: "linkClicks",
    FORM_OPENED: "formOpens",
    WHATSAPP_QUOTE: "whatsappQuotes",
  };
  const field = fieldMap[eventType];
  if (!field) return { tracked: false };

  const res = await Freelancer.findOneAndUpdate(
    { freelancerCode: cleanCode, isActive: true },
    { $inc: { [field]: 1 } },
    { new: true }
  ).select("_id");

  return { tracked: Boolean(res) };
}

async function recordReferredSociety(freelancerInfo, society, discountAmountGiven = 0) {
  if (!freelancerInfo?._id || !society?._id) return null;

  const existing = await FreelancerCommission.findOne({ referredSociety: society._id });
  if (existing) return existing;

  return FreelancerCommission.create({
    freelancer: freelancerInfo._id,
    referredSociety: society._id,
    freelancerCodeUsed: freelancerInfo.freelancerCode,
    freelancerNameSnapshot: freelancerInfo.name || "",
    societyNameSnapshot: society.name || "",
    societyStatus: "REGISTERED",
    discountAmountGiven: Number(discountAmountGiven) || 0,
    commissionAmount: 0,
    baseCommissionAmount: 0,
    tierBonusAmount: 0,
    tierName: "Starter",
    payoutStatus: "NOT_ELIGIBLE",
  });
}

async function markSocietyPaid(
  societyId,
  subscriptionAmount = 0,
  paidAt = new Date(),
  paymentType = "initial"
) {
  if (!societyId) return null;

  const commission = await FreelancerCommission.findOne({ referredSociety: societyId });
  if (!commission) return null;

  const [freelancer, setting] = await Promise.all([
    Freelancer.findById(commission.freelancer).lean(),
    getOrCreateFreelancerSetting(),
  ]);

  const amountPaid = Number(subscriptionAmount) || 0;
  const paidDate = paidAt instanceof Date ? paidAt : new Date(paidAt || Date.now());

  if (commission.societyStatus !== "PAID") {
    const priorPaidCount = await FreelancerCommission.countDocuments({
      freelancer: commission.freelancer,
      societyStatus: "PAID",
    });
    const baseEarned = computeCommissionAmount(freelancer, setting, amountPaid);
    const tier = resolveTierForPaidCount(priorPaidCount + 1, setting);
    const tierBonus = baseEarned > 0 ? tier.tierBonusAmount : 0;
    const totalEarned = baseEarned + tierBonus;

    const holdDays = Number(setting.payoutHoldDays) || 0;
    const eligibleAt = new Date(paidDate.getTime() + holdDays * 24 * 60 * 60 * 1000);

    commission.societyStatus = "PAID";
    commission.subscriptionAmount = amountPaid;
    commission.baseCommissionAmount = baseEarned;
    commission.tierBonusAmount = tierBonus;
    commission.tierName = tier.tierName;
    commission.commissionAmount = totalEarned;
    commission.paidAt = paidDate;
    commission.payoutEligibleAt = eligibleAt;
    commission.payoutStatus = "PENDING_PAYOUT";

    await commission.save();
    return commission;
  }

  const renewalPercent = Number(setting.renewalCommissionPercent) || 0;
  if (paymentType === "renewal" && renewalPercent > 0 && amountPaid > 0) {
    const renewalCommission = Math.round((amountPaid * renewalPercent) / 100);
    if (renewalCommission > 0) {
      commission.renewalCredits = commission.renewalCredits || [];
      commission.renewalCredits.push({
        subscriptionAmount: amountPaid,
        commissionAmount: renewalCommission,
        paidAt: paidDate,
        notes: `Renewal commission (${renewalPercent}%)`,
      });
      commission.commissionAmount = (commission.commissionAmount || 0) + renewalCommission;
      if (commission.payoutStatus === "PAYOUT_PAID") {
        commission.payoutStatus = "PENDING_PAYOUT";
        commission.payoutEligibleAt = new Date(
          paidDate.getTime() + (Number(setting.payoutHoldDays) || 0) * 24 * 60 * 60 * 1000
        );
      }
      await commission.save();
    }
  }

  return commission;
}

function resolveDisplayStage(commission, societyDoc) {
  const socStatus = societyDoc?.status || "pending";
  const isPaid = Boolean(societyDoc?.isSubscriptionPaid) || commission.societyStatus === "PAID";

  if (["rejected", "suspended", "archived"].includes(socStatus)) {
    return "REJECTED_OR_SUSPENDED";
  }
  if (commission.payoutStatus === "PAYOUT_PAID") {
    return "COMMISSION_PAID";
  }
  if (commission.payoutStatus === "PAYOUT_REQUESTED") {
    return "PAYOUT_REQUESTED";
  }
  if (isPaid) {
    return "PAID_PENDING_PAYOUT";
  }
  if (socStatus === "active") {
    return "APPROVED_UNPAID";
  }
  return "REGISTERED";
}

async function requestPayout(freelancerId, commissionIds = []) {
  const freelancer = await Freelancer.findById(freelancerId).lean();
  if (!freelancer) {
    throw new AppError("Freelancer account not found", 404);
  }
  if (!freelancer.upiId && !freelancer.bankDetails?.accountNumber) {
    throw new AppError("Please add your UPI ID or Bank Account details before requesting payout", 400);
  }

  const now = new Date();
  const query = {
    freelancer: freelancerId,
    societyStatus: "PAID",
    payoutStatus: "PENDING_PAYOUT",
    $or: [{ payoutEligibleAt: null }, { payoutEligibleAt: { $lte: now } }],
  };
  if (Array.isArray(commissionIds) && commissionIds.length > 0) {
    query._id = { $in: commissionIds };
  }

  const eligibleDocs = await FreelancerCommission.find(query);
  if (eligibleDocs.length === 0) {
    throw new AppError(
      "No unlocked commissions are ready for withdrawal yet (check hold period).",
      400
    );
  }

  let requestedAmount = 0;
  for (const doc of eligibleDocs) {
    doc.payoutStatus = "PAYOUT_REQUESTED";
    doc.payoutRequestedAt = now;
    requestedAmount += doc.commissionAmount || 0;
    await doc.save();
  }

  return {
    requestedCount: eligibleDocs.length,
    requestedAmount,
  };
}

async function getLeaderboard(setting, limit = 5) {
  const agg = await FreelancerCommission.aggregate([
    { $match: { societyStatus: "PAID" } },
    {
      $group: {
        _id: "$freelancer",
        paidCount: { $sum: 1 },
        totalEarned: { $sum: "$commissionAmount" },
      },
    },
    { $sort: { paidCount: -1, totalEarned: -1 } },
    { $limit: limit },
  ]);

  if (agg.length === 0) return [];
  const ids = agg.map((a) => a._id);
  const partners = await Freelancer.find({ _id: { $in: ids }, isActive: true })
    .select("name city state")
    .lean();
  const pMap = new Map(partners.map((p) => [String(p._id), p]));

  return agg
    .map((row, idx) => {
      const p = pMap.get(String(row._id));
      if (!p) return null;
      const tier = resolveTierForPaidCount(row.paidCount, setting);
      const firstName = String(p.name || "Partner").split(" ")[0];
      return {
        rank: idx + 1,
        freelancerId: String(row._id),
        displayName: firstName,
        city: p.city || "",
        paidCount: row.paidCount,
        tierName: tier.tierName,
      };
    })
    .filter(Boolean);
}

async function getMyDashboard(freelancerId) {
  const [freelancer, setting, commissions] = await Promise.all([
    Freelancer.findById(freelancerId),
    getOrCreateFreelancerSetting(),
    FreelancerCommission.find({ freelancer: freelancerId })
      .populate(
        "referredSociety",
        "name city state totalUnits status isSubscriptionPaid subscriptionPlan subscriptionBilling createdAt"
      )
      .sort({ createdAt: -1 })
      .lean(),
  ]);

  if (!freelancer) {
    throw new AppError("Freelancer account not found", 404);
  }

  const now = new Date();
  const referredSocieties = commissions.map((c) => {
    const soc = c.referredSociety || {};
    const stage = resolveDisplayStage(c, soc);
    const eligibleDate = c.payoutEligibleAt ? new Date(c.payoutEligibleAt) : null;
    const isPayoutUnlocked =
      c.payoutStatus === "PENDING_PAYOUT" && (!eligibleDate || eligibleDate <= now);

    return {
      _id: c._id,
      societyId: soc._id || null,
      societyName: soc.name || c.societyNameSnapshot || "Society",
      city: soc.city || "",
      state: soc.state || "",
      totalUnits: soc.totalUnits || 0,
      societyAccountStatus: soc.status || "pending",
      isSubscriptionPaid: Boolean(soc.isSubscriptionPaid) || c.societyStatus === "PAID",
      subscriptionPlan: soc.subscriptionPlan || "standard",
      subscriptionBilling: soc.subscriptionBilling || "yearly",
      subscriptionAmount: c.subscriptionAmount || 0,
      discountAmountGiven: c.discountAmountGiven || 0,
      commissionAmount: c.commissionAmount || 0,
      baseCommissionAmount: c.baseCommissionAmount ?? c.commissionAmount ?? 0,
      tierBonusAmount: c.tierBonusAmount || 0,
      tierName: c.tierName || "Starter",
      renewalCreditsCount: Array.isArray(c.renewalCredits) ? c.renewalCredits.length : 0,
      payoutStatus: c.payoutStatus,
      isPayoutUnlocked,
      displayStage: stage,
      registeredAt: soc.createdAt || c.createdAt,
      paidAt: c.paidAt,
      payoutEligibleAt: c.payoutEligibleAt,
      payoutRequestedAt: c.payoutRequestedAt,
      payoutPaidAt: c.payoutPaidAt,
      payoutTransactionId: c.payoutTransactionId || "",
      payoutMethod: c.payoutMethod || "",
    };
  });

  const stats = referredSocieties.reduce(
    (acc, item) => {
      acc.totalReferred += 1;
      if (item.isSubscriptionPaid) {
        acc.paidCount += 1;
        acc.totalEarned += item.commissionAmount || 0;
        if (item.payoutStatus === "PAYOUT_PAID") {
          acc.payoutPaidCount += 1;
          acc.paidOutAmount += item.commissionAmount || 0;
        } else if (item.payoutStatus === "PAYOUT_REQUESTED") {
          acc.requestedCount += 1;
          acc.requestedAmount += item.commissionAmount || 0;
          acc.pendingPayoutAmount += item.commissionAmount || 0;
        } else if (item.payoutStatus === "PENDING_PAYOUT") {
          acc.payoutPendingCount += 1;
          acc.pendingPayoutAmount += item.commissionAmount || 0;
          if (item.isPayoutUnlocked) {
            acc.withdrawableCount += 1;
            acc.withdrawableAmount += item.commissionAmount || 0;
          } else {
            acc.lockedAmount += item.commissionAmount || 0;
          }
        }
      } else {
        acc.unpaidCount += 1;
        if (item.displayStage === "APPROVED_UNPAID") {
          acc.approvedUnpaidCount += 1;
        } else if (item.displayStage === "REGISTERED") {
          acc.pendingApprovalCount += 1;
        }
      }
      return acc;
    },
    {
      totalReferred: 0,
      paidCount: 0,
      unpaidCount: 0,
      pendingApprovalCount: 0,
      approvedUnpaidCount: 0,
      payoutPendingCount: 0,
      payoutPaidCount: 0,
      requestedCount: 0,
      requestedAmount: 0,
      withdrawableCount: 0,
      withdrawableAmount: 0,
      lockedAmount: 0,
      totalEarned: 0,
      pendingPayoutAmount: 0,
      paidOutAmount: 0,
    }
  );

  const tier = resolveTierForPaidCount(stats.paidCount, setting);
  const linkClicks = freelancer.linkClicks || 0;
  const formOpens = freelancer.formOpens || 0;
  const whatsappQuotes = freelancer.whatsappQuotes || 0;
  const funnel = {
    linkClicks,
    formOpens,
    whatsappQuotes,
    registered: stats.totalReferred,
    paid: stats.paidCount,
    clickToRegisterPct:
      linkClicks > 0 ? Math.min(100, Math.round((stats.totalReferred / linkClicks) * 100)) : 0,
    clickToPaidPct:
      linkClicks > 0 ? Math.min(100, Math.round((stats.paidCount / linkClicks) * 100)) : 0,
  };

  const leaderboard = await getLeaderboard(setting, 5);

  const baseUrl = config.appUrl;
  const referralLink = `${baseUrl}/?ref=${freelancer.freelancerCode}`;
  const createSocietyLink = `${baseUrl}/create-society?ref=${freelancer.freelancerCode}`;

  const effectiveCommissionType = freelancer.commissionOverrideType || setting.commissionType;
  const effectiveCommissionValue =
    freelancer.commissionOverrideValue !== null && freelancer.commissionOverrideValue !== undefined
      ? freelancer.commissionOverrideValue
      : setting.commissionValue;

  return {
    freelancer: sanitizeFreelancer(freelancer),
    referralLink,
    createSocietyLink,
    programInfo: {
      isProgramActive: setting.isProgramActive,
      commissionType: effectiveCommissionType,
      commissionValue: effectiveCommissionValue,
      societyDiscountType: setting.societyDiscountType,
      societyDiscountValue: setting.societyDiscountValue,
      payoutHoldDays: setting.payoutHoldDays,
      renewalCommissionPercent: setting.renewalCommissionPercent || 0,
      tiers: {
        silverMinPaid: setting.silverMinPaid ?? 3,
        silverBonus: setting.silverBonus ?? 250,
        goldMinPaid: setting.goldMinPaid ?? 10,
        goldBonus: setting.goldBonus ?? 500,
        platinumMinPaid: setting.platinumMinPaid ?? 25,
        platinumBonus: setting.platinumBonus ?? 1000,
      },
    },
    tierInfo: {
      ...tier,
      paidCount: stats.paidCount,
    },
    funnel,
    leaderboard,
    stats,
    referredSocieties,
  };
}

async function updateMyProfile(freelancerId, data) {
  const freelancer = await Freelancer.findById(freelancerId);
  if (!freelancer) {
    throw new AppError("Freelancer account not found", 404);
  }

  const updatable = ["name", "city", "state", "occupation", "upiId", "panNumber"];
  for (const field of updatable) {
    if (data[field] !== undefined) {
      freelancer[field] = data[field];
    }
  }
  if (data.bankDetails) {
    freelancer.bankDetails = {
      ...(freelancer.bankDetails?.toObject?.() || freelancer.bankDetails || {}),
      ...data.bankDetails,
    };
  }

  await freelancer.save();
  return sanitizeFreelancer(freelancer);
}

async function getAdminFreelancers({ page = 1, limit = 20, search = "", isActive = "" }) {
  const query = {};
  if (isActive === "true") query.isActive = true;
  if (isActive === "false") query.isActive = false;

  if (search) {
    const regex = new RegExp(search.trim().replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), "i");
    query.$or = [
      { name: regex },
      { email: regex },
      { phone: regex },
      { freelancerCode: regex },
      { city: regex },
    ];
  }

  const p = Math.max(1, Number(page) || 1);
  const l = Math.min(100, Math.max(1, Number(limit) || 20));
  const skip = (p - 1) * l;

  const [freelancers, total, aggStats, setting] = await Promise.all([
    Freelancer.find(query).sort({ createdAt: -1 }).skip(skip).limit(l).lean(),
    Freelancer.countDocuments(query),
    FreelancerCommission.aggregate([
      {
        $group: {
          _id: "$freelancer",
          totalReferred: { $sum: 1 },
          paidCount: { $sum: { $cond: [{ $eq: ["$societyStatus", "PAID"] }, 1, 0] } },
          totalEarned: { $sum: "$commissionAmount" },
          pendingPayout: {
            $sum: {
              $cond: [
                { $in: ["$payoutStatus", ["PENDING_PAYOUT", "PAYOUT_REQUESTED"]] },
                "$commissionAmount",
                0,
              ],
            },
          },
          paidOut: {
            $sum: { $cond: [{ $eq: ["$payoutStatus", "PAYOUT_PAID"] }, "$commissionAmount", 0] },
          },
        },
      },
    ]),
    getOrCreateFreelancerSetting(),
  ]);

  const statsMap = new Map(aggStats.map((s) => [String(s._id), s]));
  const items = freelancers.map((f) => {
    const st = statsMap.get(String(f._id)) || {
      totalReferred: 0,
      paidCount: 0,
      totalEarned: 0,
      pendingPayout: 0,
      paidOut: 0,
    };
    const tier = resolveTierForPaidCount(st.paidCount, setting);
    return {
      ...f,
      tierName: tier.tierName,
      stats: st,
    };
  });

  return {
    freelancers: items,
    pagination: {
      total,
      page: p,
      limit: l,
      totalPages: Math.ceil(total / l),
    },
  };
}

async function getAdminCommissions({
  page = 1,
  limit = 20,
  search = "",
  payoutStatus = "",
  societyStatus = "",
}) {
  const query = {};
  if (payoutStatus) query.payoutStatus = payoutStatus;
  if (societyStatus) query.societyStatus = societyStatus;

  let records = await FreelancerCommission.find(query)
    .populate("freelancer", "name email phone freelancerCode upiId panNumber kycStatus bankDetails")
    .populate(
      "referredSociety",
      "name city state totalUnits status isSubscriptionPaid subscriptionPlan subscriptionBilling createdAt"
    )
    .sort({ payoutRequestedAt: -1, createdAt: -1 })
    .lean();

  if (search) {
    const s = search.trim().toLowerCase();
    records = records.filter((r) => {
      const fName = r.freelancer?.name?.toLowerCase() || "";
      const fEmail = r.freelancer?.email?.toLowerCase() || "";
      const fPhone = r.freelancer?.phone?.toLowerCase() || "";
      const fCode = r.freelancerCodeUsed?.toLowerCase() || "";
      const sName = (r.referredSociety?.name || r.societyNameSnapshot || "").toLowerCase();
      const sCity = r.referredSociety?.city?.toLowerCase() || "";
      return (
        fName.includes(s) ||
        fEmail.includes(s) ||
        fPhone.includes(s) ||
        fCode.includes(s) ||
        sName.includes(s) ||
        sCity.includes(s)
      );
    });
  }

  const total = records.length;
  const p = Math.max(1, Number(page) || 1);
  const l = Math.min(100, Math.max(1, Number(limit) || 20));
  const paginated = records.slice((p - 1) * l, p * l);

  const [allDocs, totalFreelancers, clickAgg] = await Promise.all([
    FreelancerCommission.find().lean(),
    Freelancer.countDocuments(),
    Freelancer.aggregate([
      {
        $group: {
          _id: null,
          totalClicks: { $sum: "$linkClicks" },
          totalFormOpens: { $sum: "$formOpens" },
          totalQuotes: { $sum: "$whatsappQuotes" },
        },
      },
    ]),
  ]);

  const summary = allDocs.reduce(
    (acc, d) => {
      acc.totalReferred += 1;
      if (d.societyStatus === "PAID") acc.paidSocieties += 1;
      else acc.unpaidSocieties += 1;
      if (d.payoutStatus === "PENDING_PAYOUT" || d.payoutStatus === "PAYOUT_REQUESTED") {
        acc.pendingPayoutCount += 1;
        acc.pendingPayoutAmount += d.commissionAmount || 0;
        if (d.payoutStatus === "PAYOUT_REQUESTED") {
          acc.requestedPayoutCount += 1;
          acc.requestedPayoutAmount += d.commissionAmount || 0;
        }
      } else if (d.payoutStatus === "PAYOUT_PAID") {
        acc.paidOutCount += 1;
        acc.paidOutAmount += d.commissionAmount || 0;
      }
      return acc;
    },
    {
      totalFreelancers,
      totalClicks: clickAgg[0]?.totalClicks || 0,
      totalFormOpens: clickAgg[0]?.totalFormOpens || 0,
      totalQuotes: clickAgg[0]?.totalQuotes || 0,
      totalReferred: 0,
      paidSocieties: 0,
      unpaidSocieties: 0,
      pendingPayoutCount: 0,
      pendingPayoutAmount: 0,
      requestedPayoutCount: 0,
      requestedPayoutAmount: 0,
      paidOutCount: 0,
      paidOutAmount: 0,
    }
  );

  return {
    commissions: paginated,
    summary,
    pagination: {
      total,
      page: p,
      limit: l,
      totalPages: Math.ceil(total / l),
    },
  };
}

async function markPayoutPaidAdmin(commissionId, payload) {
  const commission = await FreelancerCommission.findById(commissionId);
  if (!commission) {
    throw new AppError("Commission record not found", 404);
  }
  if (commission.societyStatus !== "PAID") {
    throw new AppError("Commission can only be paid after the referred society has paid", 400);
  }

  if (payload.commissionAmount !== undefined) {
    commission.commissionAmount = Number(payload.commissionAmount);
  }
  commission.payoutStatus = "PAYOUT_PAID";
  commission.payoutTransactionId = payload.payoutTransactionId;
  commission.payoutMethod = payload.payoutMethod || "UPI";
  commission.payoutNotes = payload.payoutNotes || "";
  commission.payoutPaidAt = new Date();

  await commission.save();
  return commission;
}

async function updateFreelancerAdmin(freelancerId, payload) {
  const freelancer = await Freelancer.findById(freelancerId);
  if (!freelancer) {
    throw new AppError("Freelancer not found", 404);
  }

  if (typeof payload.isActive === "boolean") {
    freelancer.isActive = payload.isActive;
    if (!payload.isActive) {
      freelancer.tokenVersion = (freelancer.tokenVersion || 0) + 1;
    }
  }
  if (payload.kycStatus) {
    freelancer.kycStatus = payload.kycStatus;
  }
  if (payload.commissionOverrideType !== undefined) {
    freelancer.commissionOverrideType = payload.commissionOverrideType;
  }
  if (payload.commissionOverrideValue !== undefined) {
    freelancer.commissionOverrideValue = payload.commissionOverrideValue;
  }

  await freelancer.save();
  return sanitizeFreelancer(freelancer);
}

async function updateSettings(payload) {
  const setting = await getOrCreateFreelancerSetting();
  if (typeof payload.isProgramActive === "boolean") setting.isProgramActive = payload.isProgramActive;
  if (payload.commissionType) setting.commissionType = payload.commissionType;
  if (payload.commissionValue !== undefined) setting.commissionValue = Number(payload.commissionValue);
  if (payload.societyDiscountType) setting.societyDiscountType = payload.societyDiscountType;
  if (payload.societyDiscountValue !== undefined) {
    setting.societyDiscountValue = Number(payload.societyDiscountValue);
  }
  if (payload.payoutHoldDays !== undefined) setting.payoutHoldDays = Number(payload.payoutHoldDays);
  if (payload.renewalCommissionPercent !== undefined) {
    setting.renewalCommissionPercent = Number(payload.renewalCommissionPercent);
  }
  if (payload.silverMinPaid !== undefined) setting.silverMinPaid = Number(payload.silverMinPaid);
  if (payload.silverBonus !== undefined) setting.silverBonus = Number(payload.silverBonus);
  if (payload.goldMinPaid !== undefined) setting.goldMinPaid = Number(payload.goldMinPaid);
  if (payload.goldBonus !== undefined) setting.goldBonus = Number(payload.goldBonus);
  if (payload.platinumMinPaid !== undefined) setting.platinumMinPaid = Number(payload.platinumMinPaid);
  if (payload.platinumBonus !== undefined) setting.platinumBonus = Number(payload.platinumBonus);
  await setting.save();
  return setting;
}

module.exports = {
  getOrCreateFreelancerSetting,
  resolveTierForPaidCount,
  register,
  login,
  refreshTokens,
  validateFreelancerCode,
  trackFunnelEvent,
  recordReferredSociety,
  markSocietyPaid,
  requestPayout,
  getMyDashboard,
  updateMyProfile,
  getAdminFreelancers,
  getAdminCommissions,
  markPayoutPaidAdmin,
  updateFreelancerAdmin,
  updateSettings,
};
