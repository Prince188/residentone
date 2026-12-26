const dotenv = require("dotenv");
dotenv.config();

function requireEnv(name) {
  const value = process.env[name];
  if (!value) {
    throw new Error(`Missing required environment variable: ${name}`);
  }
  return value;
}

if (process.env.NODE_ENV === "production") {
  if (
    process.env.JWT_ACCESS_SECRET?.includes("change-in-production") ||
    process.env.JWT_REFRESH_SECRET?.includes("change-in-production")
  ) {
    throw new Error(
      "FATAL SECURITY ERROR: Default JWT secrets detected in production environment! Please set a cryptographically secure JWT_ACCESS_SECRET and JWT_REFRESH_SECRET."
    );
  }
}

const config = {
  port: parseInt(process.env.PORT || "5000", 10),
  nodeEnv: process.env.NODE_ENV || "development",
  isProduction: process.env.NODE_ENV === "production",

  mongodb: {
    uri: requireEnv("MONGODB_URI"),
  },

  jwt: {
    accessSecret: requireEnv("JWT_ACCESS_SECRET"),
    refreshSecret: requireEnv("JWT_REFRESH_SECRET"),
    accessExpiry: process.env.JWT_ACCESS_EXPIRY || "15m",
    refreshExpiry: process.env.JWT_REFRESH_EXPIRY || "7d",
    receiptSecret: process.env.RECEIPT_SECRET || process.env.JWT_ACCESS_SECRET,
  },

  cors: {
    origin: process.env.FRONTEND_URL || "http://localhost:3000",
  },

  appUrl: (process.env.APP_WEB_URL || process.env.FRONTEND_URL || "https://residentone.vercel.app").replace(/\/+$/, ""),

  resend: {
    apiKey: process.env.RESEND_API_KEY || null,
    fromEmail: process.env.RESEND_FROM_EMAIL || "ResidentOne <inoversetechnologies@gmail.com>",
    replyTo: process.env.RESEND_REPLY_TO || "inoversetechnologies@gmail.com",
    contactToEmail: process.env.CONTACT_TO_EMAIL || "support@residentone.in",
  },

  razorpay: {
    keyId: process.env.RAZORPAY_KEY_ID || null,
    keySecret: process.env.RAZORPAY_KEY_SECRET || null,
    // 2% + 18% GST = 2.36% total fee passed to resident
    feePercent: parseFloat(process.env.RAZORPAY_FEE_PERCENT || "2"),
    gstOnFeePercent: parseFloat(process.env.RAZORPAY_GST_PERCENT || "18"),
  },

  cashfree: {
    appId: process.env.CASHFREE_APP_ID || null,
    secretKey: process.env.CASHFREE_SECRET_KEY || null,
    env: process.env.CASHFREE_ENV || "sandbox",
    apiVersion: process.env.CASHFREE_API_VERSION || "2023-08-01",
    baseUrl:
      process.env.CASHFREE_ENV === "production"
        ? "https://api.cashfree.com/pg"
        : "https://sandbox.cashfree.com/pg",
    feePercent: parseFloat(process.env.CASHFREE_FEE_PERCENT || "2"),
    gstOnFeePercent: parseFloat(process.env.CASHFREE_GST_PERCENT || "18"),
  },

  cloudinary: {
    cloudName: process.env.CLOUDINARY_CLOUD_NAME || null,
    apiKey: process.env.CLOUDINARY_API_KEY || null,
    apiSecret: process.env.CLOUDINARY_API_SECRET || null,
  },

  redis: {
    url: process.env.REDIS_URL || null,
  },

  cookies: {
    sameSite: process.env.COOKIE_SAME_SITE || (process.env.NODE_ENV === "production" ? "none" : "lax"),
    secure: process.env.NODE_ENV === "production",
  },

  requestTimeoutMs: parseInt(process.env.REQUEST_TIMEOUT_MS || "25000", 10),
};

module.exports = { config };
