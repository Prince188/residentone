const { config } = require("./index");

const allowedOrigins = [
  config.cors?.origin,
  "http://localhost:3000",
  "http://localhost:5173",
  "http://localhost:5174",
  "http://localhost:8081",
  "http://localhost:19006",
  "http://localhost:8082",
  "https://residentone.vercel.app",
  "https://residentone.in",
  "https://www.residentone.in",
].filter(Boolean);

function isAllowedOrigin(origin) {
  if (!origin) return true;
  return (
    allowedOrigins.includes(origin) ||
    origin === "https://residentone.vercel.app" ||
    /^https:\/\/([a-z0-9-]+\.)?residentone\.vercel\.app$/.test(origin) ||
    origin.startsWith("http://localhost:") ||
    origin.startsWith("http://127.0.0.1:") ||
    origin === "http://localhost" ||
    origin === "http://127.0.0.1"
  );
}

const corsOptions = {
  origin: (origin, callback) => {
    if (isAllowedOrigin(origin)) {
      return callback(null, true);
    }
    return callback(null, false);
  },
  credentials: true,
  methods: ["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
  exposedHeaders: ["Content-Disposition", "x-request-id", "X-Idempotent-Replay"],
  maxAge: 86400,
};

module.exports = {
  allowedOrigins,
  isAllowedOrigin,
  corsOptions,
};
