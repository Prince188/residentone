const { isAllowedOrigin } = require("../config/cors");

const CSRF_EXEMPT_PREFIXES = [
  "/api/v1/payments/cashfree-webhook",
  "/api/v1/contact",
];

/**
 * Verifies Origin / Referer on state-changing requests authenticated via httpOnly cookies.
 * Requests authenticating purely via `Authorization: Bearer ...` (mobile app / API clients)
 * or safe GET/HEAD/OPTIONS methods are unaffected.
 */
function csrfOriginMiddleware(req, res, next) {
  if (!["POST", "PUT", "PATCH", "DELETE"].includes(req.method)) {
    return next();
  }

  const origUrl = req.originalUrl || req.path || "";
  if (CSRF_EXEMPT_PREFIXES.some((prefix) => origUrl.startsWith(prefix))) {
    return next();
  }

  const hasAuthCookie = Boolean(req.cookies?.accessToken || req.cookies?.refreshToken);
  if (!hasAuthCookie) {
    return next();
  }

  const origin = req.headers.origin;
  const referer = req.headers.referer;

  if (origin) {
    if (!isAllowedOrigin(origin)) {
      return res.status(403).json({
        success: false,
        error: { code: "CSRF_ORIGIN_BLOCKED", message: "Cross-origin request blocked" },
      });
    }
    return next();
  }

  if (referer) {
    try {
      const refOrigin = new URL(referer).origin;
      if (!isAllowedOrigin(refOrigin)) {
        return res.status(403).json({
          success: false,
          error: { code: "CSRF_ORIGIN_BLOCKED", message: "Cross-origin referer blocked" },
        });
      }
    } catch (_) {
      return res.status(403).json({
        success: false,
        error: { code: "CSRF_ORIGIN_BLOCKED", message: "Invalid referer header" },
      });
    }
  }

  return next();
}

module.exports = { csrfOriginMiddleware };
