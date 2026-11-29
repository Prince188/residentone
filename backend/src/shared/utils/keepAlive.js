const https = require("https");
const http = require("http");
const logger = require("../../config/logger");

/**
 * Keep-Alive Service for Render Free Tier.
 *
 * Render spins down free Web Services after 15 minutes of inactivity.
 * This service automatically pings the server's public endpoint every 13 minutes,
 * generating inbound network traffic that resets Render's idle timer.
 */
function initKeepAlive() {
  const targetUrl =
    process.env.RENDER_EXTERNAL_URL ||
    process.env.BACKEND_URL ||
    process.env.KEEP_ALIVE_URL ||
    (process.env.NODE_ENV === "production" ? "https://residentone.onrender.com" : null);

  if (!targetUrl) {
    logger.info("[KeepAlive] No external URL configured; self-ping disabled for local environment.");
    return;
  }

  // Ensure target has health endpoint
  const pingUrl = targetUrl.endsWith("/health")
    ? targetUrl
    : `${targetUrl.replace(/\/+$/, "")}/health`;

  // 13 minutes interval (safely below 15-minute shutdown limit)
  const INTERVAL_MS = 13 * 60 * 1000;

  logger.info(`[KeepAlive] Service started. Pinging ${pingUrl} every 13 minutes.`);

  const ping = () => {
    try {
      const client = pingUrl.startsWith("https") ? https : http;
      const req = client.get(pingUrl, { timeout: 15000 }, (res) => {
        // Discard data to release socket and prevent memory accumulation
        res.resume();
        logger.info(`[KeepAlive] Ping successful! Status: ${res.statusCode}`);
      });

      req.on("error", (err) => {
        logger.warn(`[KeepAlive] Ping failed: ${err.message}`);
      });

      req.on("timeout", () => {
        req.destroy();
        logger.warn("[KeepAlive] Ping request timed out.");
      });
    } catch (err) {
      logger.warn(`[KeepAlive] Unexpected error during ping: ${err.message}`);
    }
  };

  // Schedule initial ping 45 seconds after launch to let server fully initialize
  const initialTimer = setTimeout(ping, 45 * 1000);
  if (initialTimer.unref) initialTimer.unref();

  const intervalTimer = setInterval(ping, INTERVAL_MS);
  if (intervalTimer.unref) intervalTimer.unref();
}

module.exports = { initKeepAlive };
