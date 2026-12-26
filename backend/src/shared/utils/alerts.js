const logger = require("../../config/logger");

const ALERT_COOLDOWN_MS = Number(process.env.ALERT_COOLDOWN_MS || 60 * 1000);
const lastAlertByKey = new Map();
const recentAlerts = [];
const MAX_RECENT_ALERTS = 100;

/**
 * Dispatches operational alerts (circuit breaker open, high p95 latency, DLQ failures)
 * to structured logs and an optional webhook (`ALERT_WEBHOOK_URL`, e.g. Slack/Discord),
 * throttled per alert key to prevent alert storms.
 */
async function sendOperationalAlert(key, { severity = "warning", title, message, metadata = {} }) {
  const now = Date.now();
  const prev = lastAlertByKey.get(key) || 0;
  if (now - prev < ALERT_COOLDOWN_MS) {
    return { sent: false, throttled: true };
  }
  lastAlertByKey.set(key, now);

  const entry = {
    id: `alert_${now}_${Math.random().toString(36).slice(2, 7)}`,
    key,
    severity,
    title,
    message,
    metadata,
    timestamp: new Date(now).toISOString(),
  };

  recentAlerts.unshift(entry);
  if (recentAlerts.length > MAX_RECENT_ALERTS) {
    recentAlerts.pop();
  }

  logger.error({ alert: entry }, `[ALERT] ${title}: ${message}`);

  const webhookUrl = process.env.ALERT_WEBHOOK_URL;
  if (webhookUrl) {
    try {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 5000);
      if (timer.unref) timer.unref();
      await fetch(webhookUrl, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          text: `[ResidentOne ${severity.toUpperCase()}] ${title}\n${message}`,
          ...entry,
        }),
        signal: controller.signal,
      });
      clearTimeout(timer);
      return { sent: true, webhookDelivered: true };
    } catch (err) {
      logger.warn({ err: err?.message }, "Failed to deliver operational alert webhook");
    }
  }

  return { sent: true, webhookDelivered: false };
}

function getRecentAlerts() {
  return [...recentAlerts];
}

module.exports = {
  sendOperationalAlert,
  getRecentAlerts,
};
