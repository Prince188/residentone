const { cacheGet, cacheSet, cacheDel } = require("../config/redis");

const IN_FLIGHT = new Set();

/**
 * Enforces idempotent execution when the client supplies an `Idempotency-Key` header.
 * Scoped per user (or IP) + HTTP method + path so identical retries return the cached response
 * instead of creating duplicate payments, orders, or records.
 */
function idempotencyMiddleware({ ttlSeconds = 300 } = {}) {
  return async (req, res, next) => {
    if (!["POST", "PUT", "PATCH"].includes(req.method)) return next();

    const rawKey = req.headers["idempotency-key"];
    if (!rawKey || typeof rawKey !== "string" || !rawKey.trim()) {
      return next();
    }

    const cleanKey = rawKey.trim().slice(0, 128);
    const actor = req.userId ? `u:${req.userId}` : `ip:${req.ip || "anon"}`;
    const cacheKey = `idem:${actor}:${req.method}:${req.originalUrl.split("?")[0]}:${cleanKey}`;

    const cached = await cacheGet(cacheKey);
    if (cached && cached.statusCode) {
      res.setHeader("X-Idempotent-Replay", "true");
      return res.status(cached.statusCode).json(cached.body);
    }

    if (IN_FLIGHT.has(cacheKey)) {
      return res.status(409).json({
        success: false,
        error: {
          code: "IDEMPOTENCY_IN_PROGRESS",
          message: "A request with this Idempotency-Key is already being processed.",
        },
      });
    }

    IN_FLIGHT.add(cacheKey);
    const originalJson = res.json.bind(res);

    res.json = function (body) {
      IN_FLIGHT.delete(cacheKey);
      if (res.statusCode >= 200 && res.statusCode < 500) {
        cacheSet(cacheKey, { statusCode: res.statusCode, body }, ttlSeconds).catch(() => {});
      } else {
        cacheDel(cacheKey).catch(() => {});
      }
      return originalJson(body);
    };

    res.on("close", () => {
      IN_FLIGHT.delete(cacheKey);
    });

    next();
  };
}

module.exports = { idempotencyMiddleware };
