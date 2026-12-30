const jwt = require("jsonwebtoken");
const { config } = require("../../config");
const { AppError } = require("../../shared/utils/errors");
const { Freelancer } = require("./freelancer.model");

async function authenticateFreelancer(req, _res, next) {
  const authHeader = req.headers.authorization;
  const bearerToken = authHeader?.startsWith("Bearer ") ? authHeader.split(" ")[1] : null;
  if (!bearerToken) {
    return next(new AppError("Freelancer authentication required", 401));
  }

  try {
    const decoded = jwt.verify(bearerToken, config.jwt.accessSecret);
    if (decoded.tokenType !== "freelancer" || !decoded.freelancerId) {
      return next(new AppError("Invalid freelancer token", 401));
    }

    const freelancer = await Freelancer.findById(decoded.freelancerId)
      .select("isActive tokenVersion")
      .lean();
    if (!freelancer) {
      return next(new AppError("Freelancer account no longer exists", 401));
    }
    if (!freelancer.isActive) {
      return next(new AppError("Freelancer account is inactive or disabled", 403));
    }

    const currentVersion = typeof freelancer.tokenVersion === "number" ? freelancer.tokenVersion : 0;
    if (decoded.tokenVersion !== undefined && decoded.tokenVersion !== currentVersion) {
      return next(new AppError("Session expired. Please log in again.", 401));
    }

    req.freelancerId = decoded.freelancerId;
    next();
  } catch (err) {
    if (err instanceof AppError) return next(err);
    next(new AppError("Invalid or expired freelancer token", 401));
  }
}

module.exports = { authenticateFreelancer };
