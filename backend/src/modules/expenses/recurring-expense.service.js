const Expense = require("./expense.model");
const RecurringExpense = require("./recurring-expense.model");
const auditLogService = require("../audit-log/audit-log.service");
const notificationService = require("../notification/notification.service");
const { pushNotificationService } = require("../../shared/services/pushNotification.service");
const { Membership } = require("../membership/membership.model");
const { resolveCollectorSnapshot } = require("../../shared/utils/collector-snapshot");
const { getIstDateParts } = require("../../shared/utils/birthday");
const { AppError } = require("../../shared/utils/errors");
const logger = require("../../config/logger");

const VALID_CATEGORIES = new Set(["utilities", "salaries", "repairs_amc", "events", "office_supplies", "others"]);
const VALID_PAYMENT_MODES = new Set(["cash", "bank_transfer", "cheque", "upi"]);

const CHECK_INTERVAL_MS = 30 * 60 * 1000; // Every 30 minutes
const STARTUP_DELAY_MS = 20 * 1000; // 20 seconds after boot
const SOCIETY_THROTTLE_MS = 60 * 1000; // Avoid redundant due-checks within 60s per society

const lastSocietyCheckAt = new Map();
let schedulerStarted = false;
let globalSweepInFlight = null;

function toPeriodKey(year, month) {
  return `${year}-${String(month).padStart(2, "0")}`;
}

function getNextPeriodKey(year, month) {
  if (month >= 12) return toPeriodKey(year + 1, 1);
  return toPeriodKey(year, month + 1);
}

function getBillingDateForPeriod(year, month, billingDay) {
  const safeDay = Math.min(28, Math.max(1, Number(billingDay) || 1));
  // 09:00 AM IST = 03:30 UTC
  return new Date(Date.UTC(year, month - 1, safeDay, 3, 30, 0));
}

function normalizeAndValidatePayload(data, { isUpdate = false } = {}) {
  const out = {};

  if (!isUpdate || data.title !== undefined) {
    const title = String(data.title || "").trim();
    if (!title) throw new AppError("Expense title is required", 400);
    out.title = title;
  }

  if (!isUpdate || data.amount !== undefined) {
    const amount = Number(data.amount);
    if (!Number.isFinite(amount) || amount <= 0) {
      throw new AppError("Amount must be greater than 0", 400);
    }
    out.amount = amount;
  }

  if (!isUpdate || data.billingDay !== undefined) {
    const day = Number(data.billingDay ?? 1);
    if (!Number.isInteger(day) || day < 1 || day > 28) {
      throw new AppError("Billing day must be an integer between 1 and 28", 400);
    }
    out.billingDay = day;
  }

  if (!isUpdate || data.category !== undefined) {
    const category = String(data.category || "utilities").trim();
    if (!VALID_CATEGORIES.has(category)) {
      throw new AppError("Invalid expense category", 400);
    }
    out.category = category;
  }

  if (!isUpdate || data.paymentMode !== undefined) {
    const paymentMode = String(data.paymentMode || "bank_transfer").trim();
    if (!VALID_PAYMENT_MODES.has(paymentMode)) {
      throw new AppError("Invalid payment mode", 400);
    }
    out.paymentMode = paymentMode;
  }

  if (data.vendorName !== undefined) {
    out.vendorName = String(data.vendorName || "").trim();
  } else if (!isUpdate) {
    out.vendorName = "";
  }

  if (data.notes !== undefined) {
    out.notes = String(data.notes || "").trim();
  } else if (!isUpdate) {
    out.notes = "";
  }

  if (data.isActive !== undefined) {
    out.isActive = Boolean(data.isActive);
  }

  return out;
}

class RecurringExpenseService {
  invalidateSocietyThrottle(societyId) {
    if (societyId) {
      lastSocietyCheckAt.delete(String(societyId));
    }
  }

  async _notifyAdminsOfPostedExpense(rule, expense, periodKey) {
    try {
      const societyId = rule.societyId;
      const memberships = await Membership.find({
        societyId,
        isActive: true,
        $or: [
          { role: { $in: ["society_admin", "super_admin", "manager", "treasurer", "accountant"] } },
          { additionalRoles: { $in: ["society_admin", "super_admin", "manager", "treasurer", "accountant"] } },
        ],
      })
        .select("userId")
        .lean();

      const recipientIds = [...new Set(memberships.map((m) => String(m.userId)).filter(Boolean))];
      if (!recipientIds.length) return;

      const formattedAmount = `₹${Number(expense.amount || 0).toLocaleString("en-IN")}`;
      const title = "🔁 Monthly Recurring Expense Posted";
      const body = `${expense.title} (${formattedAmount}) has been recorded for ${periodKey}.`;

      await notificationService.broadcastNotification({
        societyId,
        userIds: recipientIds,
        title,
        body,
        type: "expense",
        link: "/wallet",
        metadata: {
          screen: "SocietyWallet",
          recurringExpenseId: String(rule._id),
          expenseId: String(expense._id),
          periodKey,
          amount: expense.amount,
        },
      });

      await pushNotificationService.sendPushToUsers({
        userIds: recipientIds,
        title,
        body,
        data: {
          screen: "SocietyWallet",
          type: "expense",
          recurringExpenseId: String(rule._id),
          expenseId: String(expense._id),
          periodKey,
        },
      });
    } catch (err) {
      logger.warn("[RecurringExpense] Failed to dispatch notification:", err?.message);
    }
  }

  async _postRuleForPeriod(rule, ist, { triggeredByUserId = null, force = false } = {}) {
    const periodKey = toPeriodKey(ist.year, ist.month);

    if (!force) {
      if (rule.startPeriodKey && periodKey < rule.startPeriodKey) {
        return { posted: false, reason: "before_start_period" };
      }
      if (rule.billingDay > ist.day) {
        return { posted: false, reason: "billing_day_not_reached" };
      }
    }

    const existingExpense = await Expense.findOne({
      recurringExpenseId: rule._id,
      recurringPeriodKey: periodKey,
    }).lean();

    if (existingExpense) {
      if (rule.lastPostedPeriodKey !== periodKey) {
        await RecurringExpense.updateOne(
          { _id: rule._id },
          {
            $set: {
              lastPostedPeriodKey: periodKey,
              lastPostedAt: existingExpense.createdAt || new Date(),
              lastPostedExpenseId: existingExpense._id,
            },
          }
        );
      }
      return { posted: false, alreadyPosted: true, expense: existingExpense };
    }

    const expenseDate =
      force && rule.billingDay > ist.day
        ? new Date()
        : getBillingDateForPeriod(ist.year, ist.month, rule.billingDay);

    const periodNote = `Auto-posted monthly recurring expense (${periodKey})`;
    const notes = rule.notes ? `${rule.notes} · ${periodNote}` : periodNote;

    let createdExpense;
    try {
      createdExpense = await Expense.create({
        societyId: rule.societyId,
        createdById: triggeredByUserId || rule.createdById,
        createdByName: rule.createdByName || "Society Office",
        createdByPhone: rule.createdByPhone || "",
        createdByRole: rule.createdByRole || "society_admin",
        title: rule.title,
        category: rule.category || "utilities",
        amount: Number(rule.amount),
        expenseDate,
        paymentMode: rule.paymentMode || "bank_transfer",
        vendorName: rule.vendorName || "",
        billUrl: "",
        notes,
        eventId: null,
        eventTag: "",
        event: "",
        isRecurring: true,
        recurringExpenseId: rule._id,
        recurringPeriodKey: periodKey,
      });
    } catch (err) {
      // Mongo duplicate key from unique partial index -> another worker already posted it
      if (err && err.code === 11000) {
        const dupe = await Expense.findOne({
          recurringExpenseId: rule._id,
          recurringPeriodKey: periodKey,
        }).lean();
        return { posted: false, alreadyPosted: true, expense: dupe };
      }
      throw err;
    }

    await RecurringExpense.updateOne(
      { _id: rule._id },
      {
        $set: {
          lastPostedPeriodKey: periodKey,
          lastPostedAt: new Date(),
          lastPostedExpenseId: createdExpense._id,
        },
        $inc: { totalPostedCount: 1 },
      }
    );

    auditLogService.recordActivity({
      societyId: rule.societyId,
      userId: triggeredByUserId || rule.createdById,
      action: "RECURRING_EXPENSE_POSTED",
      entityType: "Expense",
      entityId: createdExpense._id,
      details: {
        recurringExpenseId: String(rule._id),
        title: createdExpense.title,
        amount: createdExpense.amount,
        periodKey,
        manualTrigger: Boolean(force),
      },
    });

    await this._notifyAdminsOfPostedExpense(rule, createdExpense, periodKey);

    return { posted: true, expense: createdExpense };
  }

  /**
   * Process all due recurring expenses (across all societies or a single society).
   */
  async processDueRecurringExpenses({ societyId = null } = {}) {
    const ist = getIstDateParts();
    const currentPeriod = toPeriodKey(ist.year, ist.month);

    const filter = {
      isDeleted: { $ne: true },
      isActive: true,
      billingDay: { $lte: ist.day },
      $and: [
        {
          $or: [
            { lastPostedPeriodKey: null },
            { lastPostedPeriodKey: { $exists: false } },
            { lastPostedPeriodKey: { $lt: currentPeriod } },
          ],
        },
        {
          $or: [
            { startPeriodKey: null },
            { startPeriodKey: { $exists: false } },
            { startPeriodKey: { $lte: currentPeriod } },
          ],
        },
      ],
    };

    if (societyId) {
      filter.societyId = societyId;
    }

    const dueRules = await RecurringExpense.find(filter).lean();
    if (!dueRules.length) {
      return { checked: 0, posted: 0, periodKey: currentPeriod };
    }

    let postedCount = 0;
    for (const rule of dueRules) {
      try {
        const res = await this._postRuleForPeriod(rule, ist);
        if (res.posted) postedCount += 1;
      } catch (err) {
        logger.error(`[RecurringExpense] Failed to post rule ${rule._id}:`, err);
      }
    }

    if (postedCount > 0) {
      logger.info(`[RecurringExpense] Auto-posted ${postedCount} expense(s) for ${currentPeriod}`);
    }

    return { checked: dueRules.length, posted: postedCount, periodKey: currentPeriod };
  }

  /**
   * Throttled per-society due check called during wallet/expense reads.
   */
  async processDueForSocietyIfNeeded(societyId) {
    if (!societyId) return;
    const key = String(societyId);
    const now = Date.now();
    const lastCheck = lastSocietyCheckAt.get(key) || 0;
    if (now - lastCheck < SOCIETY_THROTTLE_MS) return;

    lastSocietyCheckAt.set(key, now);
    try {
      await this.processDueRecurringExpenses({ societyId });
    } catch (err) {
      logger.warn(`[RecurringExpense] On-demand check failed for society ${key}:`, err?.message);
    }
  }

  async list(societyId, query = {}) {
    await this.processDueForSocietyIfNeeded(societyId);

    const ist = getIstDateParts();
    const currentPeriodKey = toPeriodKey(ist.year, ist.month);

    const filter = { societyId, isDeleted: { $ne: true } };
    if (query.status === "active") filter.isActive = true;
    if (query.status === "paused") filter.isActive = false;
    if (query.category && query.category !== "all") filter.category = query.category;
    if (query.search) {
      const q = String(query.search).trim();
      filter.$or = [
        { title: { $regex: q, $options: "i" } },
        { vendorName: { $regex: q, $options: "i" } },
        { notes: { $regex: q, $options: "i" } },
      ];
    }

    const recurringExpenses = await RecurringExpense.find(filter)
      .sort({ isActive: -1, billingDay: 1, createdAt: -1 })
      .lean();

    const activeCount = recurringExpenses.filter((r) => r.isActive !== false).length;
    const pausedCount = recurringExpenses.length - activeCount;
    const totalMonthlyCommitment = recurringExpenses.reduce(
      (sum, r) => (r.isActive === false ? sum : sum + (Number(r.amount) || 0)),
      0
    );

    const enriched = recurringExpenses.map((r) => ({
      ...r,
      postedForCurrentMonth: r.lastPostedPeriodKey === currentPeriodKey,
      currentPeriodKey,
    }));

    return {
      recurringExpenses: enriched,
      totalMonthlyCommitment,
      activeCount,
      pausedCount,
      count: enriched.length,
      currentPeriodKey,
    };
  }

  async create(societyId, userId, data) {
    const validated = normalizeAndValidatePayload(data, { isUpdate: false });
    const creator = await resolveCollectorSnapshot(societyId, userId);

    const ist = getIstDateParts();
    const currentPeriodKey = toPeriodKey(ist.year, ist.month);

    let startPeriodKey = currentPeriodKey;
    if (validated.billingDay < ist.day && !data.startFromCurrentMonth) {
      startPeriodKey = getNextPeriodKey(ist.year, ist.month);
    }

    const rule = await RecurringExpense.create({
      societyId,
      createdById: userId,
      createdByName: creator.name,
      createdByPhone: creator.phone,
      createdByRole: creator.role,
      ...validated,
      isActive: data.isActive !== undefined ? Boolean(data.isActive) : true,
      startPeriodKey,
    });

    this.invalidateSocietyThrottle(societyId);

    auditLogService.recordActivity({
      societyId,
      userId,
      userName: creator.name,
      userPhone: creator.phone,
      userRole: creator.role,
      action: "RECURRING_EXPENSE_CREATED",
      entityType: "RecurringExpense",
      entityId: rule._id,
      details: {
        title: rule.title,
        amount: rule.amount,
        billingDay: rule.billingDay,
        category: rule.category,
        startPeriodKey,
      },
    });

    let postedExpense = null;
    if (rule.isActive && startPeriodKey === currentPeriodKey && rule.billingDay <= ist.day) {
      const postRes = await this._postRuleForPeriod(rule, ist, { triggeredByUserId: userId });
      if (postRes.posted) postedExpense = postRes.expense;
    }

    const freshRule = await RecurringExpense.findById(rule._id).lean();
    return {
      recurringExpense: {
        ...freshRule,
        postedForCurrentMonth: freshRule?.lastPostedPeriodKey === currentPeriodKey,
        currentPeriodKey,
      },
      postedExpense,
    };
  }

  async update(societyId, id, userId, data) {
    const rule = await RecurringExpense.findOne({ _id: id, societyId, isDeleted: { $ne: true } });
    if (!rule) {
      throw new AppError("Recurring expense rule not found", 404);
    }

    const validated = normalizeAndValidatePayload(data, { isUpdate: true });
    Object.assign(rule, validated);
    await rule.save();

    this.invalidateSocietyThrottle(societyId);

    auditLogService.recordActivity({
      societyId,
      userId,
      action: "RECURRING_EXPENSE_UPDATED",
      entityType: "RecurringExpense",
      entityId: rule._id,
      details: {
        title: rule.title,
        amount: rule.amount,
        billingDay: rule.billingDay,
        isActive: rule.isActive,
      },
    });

    const ist = getIstDateParts();
    const currentPeriodKey = toPeriodKey(ist.year, ist.month);
    const obj = rule.toObject();
    return {
      ...obj,
      postedForCurrentMonth: obj.lastPostedPeriodKey === currentPeriodKey,
      currentPeriodKey,
    };
  }

  async toggleStatus(societyId, id, userId, explicitActive = undefined) {
    const rule = await RecurringExpense.findOne({ _id: id, societyId, isDeleted: { $ne: true } });
    if (!rule) {
      throw new AppError("Recurring expense rule not found", 404);
    }

    rule.isActive = explicitActive !== undefined ? Boolean(explicitActive) : !rule.isActive;
    await rule.save();

    this.invalidateSocietyThrottle(societyId);

    auditLogService.recordActivity({
      societyId,
      userId,
      action: rule.isActive ? "RECURRING_EXPENSE_RESUMED" : "RECURRING_EXPENSE_PAUSED",
      entityType: "RecurringExpense",
      entityId: rule._id,
      details: { title: rule.title, isActive: rule.isActive },
    });

    const ist = getIstDateParts();
    const currentPeriodKey = toPeriodKey(ist.year, ist.month);
    const obj = rule.toObject();
    return {
      ...obj,
      postedForCurrentMonth: obj.lastPostedPeriodKey === currentPeriodKey,
      currentPeriodKey,
    };
  }

  async postNow(societyId, id, userId) {
    const rule = await RecurringExpense.findOne({ _id: id, societyId, isDeleted: { $ne: true } });
    if (!rule) {
      throw new AppError("Recurring expense rule not found", 404);
    }
    if (rule.isActive === false) {
      throw new AppError("Resume this recurring expense before posting it", 400);
    }

    const ist = getIstDateParts();
    const currentPeriodKey = toPeriodKey(ist.year, ist.month);

    if (rule.lastPostedPeriodKey === currentPeriodKey) {
      throw new AppError(`Expense for ${currentPeriodKey} is already posted`, 400);
    }

    // Allow manual post for current month even if startPeriodKey was next month
    if (rule.startPeriodKey && rule.startPeriodKey > currentPeriodKey) {
      rule.startPeriodKey = currentPeriodKey;
      await rule.save();
    }

    const res = await this._postRuleForPeriod(rule.toObject(), ist, {
      triggeredByUserId: userId,
      force: true,
    });

    if (!res.posted && res.alreadyPosted) {
      throw new AppError(`Expense for ${currentPeriodKey} is already posted`, 400);
    }

    this.invalidateSocietyThrottle(societyId);

    const freshRule = await RecurringExpense.findById(rule._id).lean();
    return {
      recurringExpense: {
        ...freshRule,
        postedForCurrentMonth: freshRule?.lastPostedPeriodKey === currentPeriodKey,
        currentPeriodKey,
      },
      expense: res.expense,
    };
  }

  async delete(societyId, id, userId) {
    const rule = await RecurringExpense.findOne({ _id: id, societyId, isDeleted: { $ne: true } });
    if (!rule) {
      throw new AppError("Recurring expense rule not found", 404);
    }

    rule.isDeleted = true;
    rule.isActive = false;
    rule.deletedAt = new Date();
    rule.deletedBy = userId || null;
    await rule.save();

    this.invalidateSocietyThrottle(societyId);

    auditLogService.recordActivity({
      societyId,
      userId,
      action: "RECURRING_EXPENSE_DELETED",
      entityType: "RecurringExpense",
      entityId: rule._id,
      details: { title: rule.title, amount: rule.amount },
    });

    return { success: true, message: "Recurring expense removed successfully" };
  }
}

const recurringExpenseService = new RecurringExpenseService();

const { registerJobProcessor, enqueueJob } = require("../../shared/queues/job-queue");
const { getRedisClient } = require("../../config/redis");

registerJobProcessor("recurring-expense-sweep", async () => {
  return recurringExpenseService.processDueRecurringExpenses();
});

async function runScheduledRecurringExpenseCheck() {
  if (globalSweepInFlight) return globalSweepInFlight;
  const redis = getRedisClient();
  if (redis) {
    try {
      const acquired = await redis.set("lock:recurring-expense-sweep", process.pid, "NX", "EX", 1200);
      if (!acquired) return { checked: 0, posted: 0, skippedByLock: true };
    } catch (_) {}
  }
  globalSweepInFlight = enqueueJob("recurring-expense-sweep", "sweep", {})
    .catch((err) => {
      logger.error("[RecurringExpense] Scheduler sweep error:", err);
      return { checked: 0, posted: 0 };
    })
    .finally(() => {
      globalSweepInFlight = null;
    });
  return globalSweepInFlight;
}

function initRecurringExpenseScheduler() {
  if (schedulerStarted) return;
  schedulerStarted = true;

  setTimeout(() => {
    runScheduledRecurringExpenseCheck();
  }, STARTUP_DELAY_MS);

  const timer = setInterval(() => {
    runScheduledRecurringExpenseCheck();
  }, CHECK_INTERVAL_MS);

  if (typeof timer.unref === "function") {
    timer.unref();
  }

  logger.info("🔁 [RecurringExpense] Scheduler initialized (checks every 30 min IST)");
}

module.exports = {
  recurringExpenseService,
  initRecurringExpenseScheduler,
  runScheduledRecurringExpenseCheck,
};
