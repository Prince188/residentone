const { AppError } = require("../shared/utils/errors");
const logger = require("../config/logger");

function errorHandler(err, req, res, _next) {
  const traceId = req?.traceId || undefined;

  if (err instanceof AppError) {
    return res.status(err.statusCode).json({
      success: false,
      error: { code: err.code, message: err.message, traceId },
    });
  }

  if (err.name === "ValidationError") {
    const message =
      Object.values(err.errors || {})
        .map((val) => val.message)
        .join(", ") || err.message;
    return res.status(400).json({
      success: false,
      error: { code: "VALIDATION_ERROR", message, traceId },
    });
  }

  if (err.name === "CastError") {
    return res.status(400).json({
      success: false,
      error: { code: "INVALID_ID", message: `Invalid ${err.path}: ${err.value}`, traceId },
    });
  }

  logger.error({ err, traceId, method: req?.method, path: req?.originalUrl }, "Unhandled error: " + err.message);

  res.status(500).json({
    success: false,
    error: {
      code: "INTERNAL_ERROR",
      message: process.env.NODE_ENV === "production" ? "An unexpected error occurred" : err.message,
      traceId,
      stack: process.env.NODE_ENV === "production" ? undefined : err.stack,
    },
  });
}

module.exports = { errorHandler };
