const jwt = require("jsonwebtoken");
const { config } = require("../config");
const { AppError } = require("../shared/utils/errors");
const { createContext, getContext } = require("../shared/async-context");
const logger = require("../config/logger");
const { User } = require("../modules/user/user.model");
const { cacheGet, cacheSet, cacheDel } = require("../config/redis");

const CACHE_TTL_SEC = 10;

function invalidateUserSecurityCache(userId) {
  if (userId) {
    cacheDel(`auth:sec:${String(userId)}`).catch(() => {});
  }
}

async function getUserSecurityData(userId) {
  const cacheKey = `auth:sec:${String(userId)}`;
  const cached = await cacheGet(cacheKey);
  if (cached) {
    return cached;
  }
  const user = await User.findById(userId).select("isActive tokenVersion").lean();
  if (user) {
    await cacheSet(cacheKey, user, CACHE_TTL_SEC);
  }
  return user;
}

async function authenticate(req, _res, next) {
  const authHeader = req.headers.authorization;
  const bearerToken = authHeader?.startsWith("Bearer ") ? authHeader.split(" ")[1] : null;
  const token = bearerToken || req.cookies?.accessToken || null;
  if (!token) {
    return next(new AppError("No token provided", 401));
  }

  try {
    const decoded = jwt.verify(token, config.jwt.accessSecret);

    // Verify user status and tokenVersion against database / cache
    const user = await getUserSecurityData(decoded.userId);
    if (!user) {
      return next(new AppError("User account no longer exists", 401));
    }
    if (!user.isActive) {
      return next(new AppError("Account is inactive or disabled", 403));
    }

    // Instant Token Revocation Check:
    // If the token has a tokenVersion and it doesn't match user.tokenVersion, session was revoked!
    // Backward compatibility: If decoded.tokenVersion is undefined (legacy active session), allow through.
    const userTokenVersion = typeof user.tokenVersion === "number" ? user.tokenVersion : 0;
    if (decoded.tokenVersion !== undefined && decoded.tokenVersion !== userTokenVersion) {
      return next(new AppError("Session has expired or was revoked. Please log in again.", 401));
    }

    req.userId = decoded.userId;
    req.societyId = decoded.societyId;
    req.roles = Array.isArray(decoded.role)
      ? decoded.role
      : decoded.role
        ? [decoded.role]
        : [];
    req.role = req.roles;
    req.accountRole = req.roles.includes("super_admin") ? "super_admin" : null;

    const existingCtx = getContext();
    if (existingCtx) {
      existingCtx.userId = decoded.userId;
      existingCtx.societyId = decoded.societyId;
      existingCtx.role = decoded.role;
      req.asyncContext = existingCtx;
    } else {
      req.asyncContext = createContext({
        userId: decoded.userId,
        societyId: decoded.societyId,
        role: decoded.role,
      });
    }

    next();
  } catch (error) {
    if (error instanceof AppError) {
      return next(error);
    }
    logger.debug("Invalid or expired token");
    next(new AppError("Invalid or expired token", 401));
  }
}

function requireSociety(req, _res, next) {
  if (!req.societyId) {
    return next(new AppError("No society context. Please select a society.", 400));
  }
  next();
}

function requireRole(...allowedRoles) {
  return (req, _res, next) => {
    const roles = Array.isArray(req.role) ? req.role : req.role ? [req.role] : [];
    if (!roles.some((r) => allowedRoles.includes(r))) {
      return next(new AppError("Insufficient permissions", 403));
    }
    next();
  };
}

function requirePlatformAdmin(req, _res, next) {
  if (req.accountRole !== "super_admin") {
    return next(new AppError("Super Admin access required", 403));
  }
  next();
}

module.exports = {
  authenticate,
  requireSociety,
  requireRole,
  requirePlatformAdmin,
  invalidateUserSecurityCache,
};
