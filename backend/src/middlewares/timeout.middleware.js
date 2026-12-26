const logger = require("../config/logger");

/**
 * Guards every API request against hung connections / runaway DB queries.
 */
function requestTimeoutMiddleware(timeoutMs = Number(process.env.REQUEST_TIMEOUT_MS || 25000)) {
  return (req, res, next) => {
    if (!Number.isFinite(timeoutMs) || timeoutMs <= 0) return next();

    const timer = setTimeout(() => {
      if (res.headersSent) return;
      logger.warn(
        {
          traceId: req.traceId,
          method: req.method,
          path: req.originalUrl,
          timeoutMs,
        },
        "HTTP request timed out"
      );
      res.status(504).json({
        success: false,
        error: {
          code: "REQUEST_TIMEOUT",
          message: "The request took too long to complete. Please try again.",
          traceId: req.traceId,
        },
      });
    }, timeoutMs);

    if (timer.unref) timer.unref();

    const clear = () => clearTimeout(timer);
    res.on("finish", clear);
    res.on("close", clear);
    next();
  };
}

module.exports = { requestTimeoutMiddleware };
