const { User } = require("../user/user.model");
const { Membership } = require("../membership/membership.model");
const notificationService = require("./notification.service");
const { pushNotificationService } = require("../../shared/services/pushNotification.service");
const { getIstDateParts } = require("../../shared/utils/birthday");
const logger = require("../../config/logger");

const CHECK_INTERVAL_MS = 30 * 60 * 1000; // Every 30 minutes
const STARTUP_DELAY_MS = 15 * 1000; // 15 seconds after boot

let schedulerStarted = false;

function getSendHourIst() {
  const configuredHour = Number(process.env.BIRTHDAY_CRON_HOUR_IST ?? 8);
  return Number.isFinite(configuredHour) ? Math.max(0, Math.min(23, configuredHour)) : 8;
}

function isBirthdayToday(dobMonth, dobDay, { month, day, isLeapYear }) {
  if (!dobMonth || !dobDay) return false;
  if (dobMonth === month && dobDay === day) return true;
  // Celebrate Feb 29 birthdays on Feb 28 in non-leap years
  if (!isLeapYear && month === 2 && day === 28 && dobMonth === 2 && dobDay === 29) {
    return true;
  }
  return false;
}

function buildBirthdayMessage(user, year) {
  const firstName = String(user?.name || "Resident").trim().split(/\s+/)[0] || "Resident";
  const templates = [
    {
      title: `🎂 Happy Birthday, ${firstName}! 🎉`,
      body: `Wishing you a joyful year ahead filled with good health, happiness, and warm moments! — Team ResidentOne 💚`,
    },
    {
      title: `🎉 Warm Birthday Wishes, ${firstName}! 🎂`,
      body: `May your special day bring endless smiles and wonderful memories with your loved ones. Happy Birthday from ResidentOne! ✨`,
    },
    {
      title: `✨ Happy Birthday, ${firstName}! 🥳`,
      body: `Here’s to another bright, healthy, and prosperous year ahead. Have a fantastic celebration! — ResidentOne Community 💚`,
    },
  ];

  const index = Math.abs(year + firstName.charCodeAt(0)) % templates.length;
  return templates[index];
}

class BirthdayNotificationService {
  /**
   * Atomically claim the user for `year` and dispatch targeted FCM/Expo push + in-app wish.
   * Returns true if a notification was claimed and dispatched.
   */
  async _deliverBirthdayWishForUser(userId, { year, dateKey, extraFilter = {} }) {
    const claimedUser = await User.findOneAndUpdate(
      {
        _id: userId,
        isActive: true,
        lastBirthdayNotifiedYear: { $ne: year },
        ...extraFilter,
      },
      { $set: { lastBirthdayNotifiedYear: year } },
      { new: false }
    )
      .select("_id name dobMonth dobDay pushToken pushTokens")
      .lean();

    if (!claimedUser) return false;

    const uid = String(claimedUser._id);
    const { title, body } = buildBirthdayMessage(claimedUser, year);

    // 1. Targeted push notification (FCM via Expo Push) ONLY to this user
    await pushNotificationService.sendPushToUsers({
      userIds: [uid],
      title,
      body,
      data: {
        type: "birthday",
        screen: "Notifications",
        birthdayYear: year,
        dateKey,
      },
    });

    // 2. In-app notification record for each active society membership
    try {
      const memberships = await Membership.find({
        userId: claimedUser._id,
        isActive: true,
      })
        .select("societyId")
        .lean();

      const uniqueSocietyIds = [...new Set(memberships.map((m) => String(m.societyId)))];
      for (const societyId of uniqueSocietyIds) {
        await notificationService.createNotification({
          societyId,
          userId: uid,
          title,
          body,
          type: "birthday",
          metadata: { birthdayYear: year, dateKey },
        });
      }
    } catch (inAppErr) {
      logger.warn(`[Birthday] In-app notification failed for user ${uid}:`, inAppErr?.message);
    }

    return true;
  }

  /**
   * Check a single user (e.g. after updating DOB or registering a push token)
   * and send today's birthday wish if eligible.
   */
  async sendBirthdayToUserIfEligible(userId) {
    if (!userId) return { sent: false };
    const ist = getIstDateParts();
    if (ist.hour < getSendHourIst()) return { sent: false, reason: "before_send_hour" };

    const user = await User.findById(userId)
      .select("_id isActive dobMonth dobDay lastBirthdayNotifiedYear pushToken pushTokens")
      .lean();

    if (!user || !user.isActive || user.lastBirthdayNotifiedYear === ist.year) {
      return { sent: false };
    }
    if (!isBirthdayToday(user.dobMonth, user.dobDay, ist)) {
      return { sent: false };
    }

    const hasToken =
      Boolean(user.pushToken) || (Array.isArray(user.pushTokens) && user.pushTokens.length > 0);
    if (!hasToken) {
      // Wait until pushToken is registered (updatePushToken or next scheduler cycle)
      return { sent: false, reason: "no_push_token" };
    }

    const sent = await this._deliverBirthdayWishForUser(user._id, {
      year: ist.year,
      dateKey: ist.dateKey,
    });
    return { sent, dateKey: ist.dateKey };
  }

  /**
   * Find all active users whose birthday is today (IST) and who have not
   * yet received this year's birthday notification, then notify ONLY those users.
   */
  async sendTodaysBirthdays({ forceHourCheck = true } = {}) {
    const { year, month, day, hour, dateKey, isLeapYear } = getIstDateParts();
    const sendHourIst = getSendHourIst();

    if (forceHourCheck && hour < sendHourIst) {
      return { skipped: true, reason: "before_send_hour", dateKey, hour, sendHourIst };
    }

    const dateFilters = [{ dobMonth: month, dobDay: day }];
    if (!isLeapYear && month === 2 && day === 28) {
      dateFilters.push({ dobMonth: 2, dobDay: 29 });
    }

    const candidates = await User.find({
      isActive: true,
      $or: dateFilters,
      lastBirthdayNotifiedYear: { $ne: year },
    })
      .select("_id")
      .lean();

    if (!candidates.length) {
      return { sentCount: 0, dateKey };
    }

    let sentCount = 0;

    for (const candidate of candidates) {
      try {
        const sent = await this._deliverBirthdayWishForUser(candidate._id, {
          year,
          dateKey,
        });
        if (sent) sentCount += 1;
      } catch (err) {
        logger.warn(`[Birthday] Failed to process birthday wish for user ${candidate._id}:`, err?.message);
      }
    }

    if (sentCount > 0) {
      logger.info(`[Birthday] Sent ${sentCount} personalized birthday notification(s) for ${dateKey} (IST).`);
    }

    return { sentCount, dateKey };
  }
}

const birthdayNotificationService = new BirthdayNotificationService();

const { registerJobProcessor, enqueueJob } = require("../../shared/queues/job-queue");
const { getRedisClient } = require("../../config/redis");

registerJobProcessor("birthday-sweep", async () => {
  return birthdayNotificationService.sendTodaysBirthdays({ forceHourCheck: true });
});

function initBirthdayScheduler() {
  if (schedulerStarted) return;
  schedulerStarted = true;

  const runCheck = async () => {
    try {
      const redis = getRedisClient();
      if (redis) {
        const acquired = await redis.set("lock:birthday-sweep", process.pid, "NX", "EX", 1200);
        if (!acquired) return;
      }
      await enqueueJob("birthday-sweep", "daily-check", {});
    } catch (err) {
      logger.warn("[Birthday] Scheduled birthday check failed:", err?.message);
    }
  };

  const initialTimer = setTimeout(runCheck, STARTUP_DELAY_MS);
  if (initialTimer.unref) initialTimer.unref();

  const intervalTimer = setInterval(runCheck, CHECK_INTERVAL_MS);
  if (intervalTimer.unref) intervalTimer.unref();

  logger.info("[Birthday] Daily IST birthday notification scheduler initialized.");
}

module.exports = {
  birthdayNotificationService,
  BirthdayNotificationService,
  initBirthdayScheduler,
  buildBirthdayMessage,
};
