const crypto = require("crypto");
const logger = require("../config/logger");
const { runWithContext } = require("../shared/async-context");
const { recordRequestMetric } = require("../shared/utils/metrics");

/**
 * Generates or propagates `x-request-id` / `traceId` across AsyncLocalStorage,
 * logs structured request completion via Pino, and records rolling p95 latency metrics.
 */
function requestTraceMiddleware(req, res, next) {
  const incomingId = req.headers["x-request-id"] || req.headers["x-correlation-id"];
  const traceId = typeof incomingId === "string" && incomingId.trim()
    ? incomingId.trim().slice(0, 128)
    : crypto.randomUUID();

  req.traceId = traceId;
  res.setHeader("x-request-id", traceId);

  const startHr = process.hrtime.bigint();
  const context = {
    traceId,
    userId: null,
    societyId: null,
    role: null,
  };

  res.on("finish", () => {
    const durationMs = Number(process.hrtime.bigint() - startHr) / 1e6;
    const cleanPath = (req.baseUrl || "") + (req.route?.path || req.path || "");

    recordRequestMetric({
      method: req.method,
      path: cleanPath || req.originalUrl?.split("?")[0] || "/",
      statusCode: res.statusCode,
      durationMs,
    });

    if (cleanPath.startsWith("/health") || cleanPath === "/ping") {
      return;
    }

    const logPayload = {
      traceId,
      method: req.method,
      path: req.originalUrl,
      statusCode: res.statusCode,
      durationMs: Number(durationMs.toFixed(2)),
      userId: req.userId || context.userId || undefined,
      societyId: req.societyId || context.societyId || undefined,
      ip: req.ip,
    };

    if (res.statusCode >= 500) {
      logger.error(logPayload, "HTTP request failed");
    } else if (durationMs >= 1000) {
      logger.warn(logPayload, "Slow HTTP request");
    } else {
      logger.info(logPayload, "HTTP request completed");
    }
  });

  runWithContext(context, () => next());
}

module.exports = { requestTraceMiddleware };
