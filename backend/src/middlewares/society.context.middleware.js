const { AppError } = require("../shared/utils/errors");
const membershipService = require("../modules/membership/membership.service");
const { Society } = require("../modules/society/society.model");
const logger = require("../config/logger");

async function resolveSocietyContext(req, _res, next) {
  try {
    const requestedSocietyId =
      req.headers["x-society-id"] || req.query.societyId || req.params.societyId;

    if (!requestedSocietyId) {
      return next(new AppError("No society context. Please select a society.", 400));
    }

    let membership = await membershipService.findByUserAndSociety(
      req.userId,
      requestedSocietyId
    );

    // If user is a platform Super Admin, allow them to manage ANY registered society on the platform
    const isSuperAdmin = req.accountRole === "super_admin" || (req.roles && req.roles.includes("super_admin"));
    if (!membership && isSuperAdmin) {
      const society = await Society.findById(requestedSocietyId);
      if (society && society.status !== "rejected") {
        membership = {
          _id: `super-${req.userId}-${requestedSocietyId}`,
          userId: req.userId,
          societyId: requestedSocietyId,
          role: "super_admin",
          additionalRoles: ["society_admin"],
          assignedWings: [],
          units: [],
          isActive: true,
        };
      }
    }

    if (!membership) {
      logger.debug(`Membership check failed for user ${req.userId} in society ${requestedSocietyId}`);
      return next(new AppError("You do not have access to this society", 403));
    }

    req.societyId = (membership.societyId?._id || membership.societyId || requestedSocietyId).toString();
    req.membership = membership;
    const allRoles = [membership.role, ...(membership.additionalRoles || [])].filter(Boolean);
    req.roles = allRoles;
    req.role = allRoles.includes("super_admin")
      ? "super_admin"
      : allRoles.includes("society_admin")
      ? "society_admin"
      : membership.role;

    // Check if society is suspended or unpaid
    const targetSociety =
      typeof membership.societyId === "object" && membership.societyId?.status
        ? membership.societyId
        : await Society.findById(requestedSocietyId).select("status isActive name isSubscriptionPaid subscriptionExpiresAt");

    if (!isSuperAdmin) {
      if (targetSociety?.status === "suspended") {
        if (req.method !== "GET") {
          return next(
            new AppError(
              "This society is currently frozen. Please contact the administrator to restore services.",
              403
            )
          );
        }
      } else {
        const isExpired =
          Boolean(targetSociety?.isSubscriptionPaid) &&
          targetSociety?.subscriptionExpiresAt &&
          new Date(targetSociety.subscriptionExpiresAt) < new Date();

        if (!targetSociety?.isSubscriptionPaid || isExpired) {
          // Exclude society metadata and payment endpoints
          const isExempt = req.baseUrl?.includes("/societies") || req.path?.includes("/pay-subscription");
          if (!isExempt && req.method !== "GET") {
            const isSocietyAdmin = allRoles.includes("society_admin") || allRoles.includes("super_admin");
            const msg = isSocietyAdmin
              ? isExpired
                ? "Society subscription has expired. Please renew the subscription on the dashboard to unlock platform features."
                : "Subscription payment required. Please complete subscription payment on the dashboard to unlock platform features."
              : "Society portal is temporarily unavailable. Please contact your society administrator.";
            return next(new AppError(msg, 402));
          }
        }
      }
    }

    if (req.asyncContext) {
      req.asyncContext.societyId = req.societyId;
      req.asyncContext.role = req.role;
    }

    next();
  } catch (error) {
    next(error);
  }
}

module.exports = { resolveSocietyContext };
