const express = require("express");
const mongoose = require("mongoose");

const router = express.Router();

// Permissive CORS & cache prevention specifically for health probes
router.use((_req, res, next) => {
  res.set("Access-Control-Allow-Origin", "*");
  res.set("Access-Control-Allow-Methods", "GET, HEAD, OPTIONS");
  res.set("Access-Control-Allow-Headers", "Content-Type, Authorization, x-requested-with, x-keep-alive");
  res.set("Cache-Control", "no-store, no-cache, must-revalidate, proxy-revalidate");
  next();
});

// Fast HEAD check for uptime monitors & lightweight pingers
router.head("/", (_req, res) => {
  res.status(200).end();
});

router.get("/", async (_req, res) => {
  const dbState = mongoose.connection.readyState;
  const states = {
    0: "disconnected",
    1: "connected",
    2: "connecting",
    3: "disconnecting",
  };

  res.status(200).json({
    status: "ok",
    success: true,
    data: {
      name: "ResidentOne API",
      version: "1.0.0",
      status: "running",
      database: states[dbState] || "unknown",
      uptime: Math.floor(process.uptime()),
      timestamp: new Date().toISOString(),
      memory: {
        heapUsedMB: Math.round(process.memoryUsage().heapUsed / 1024 / 1024),
        rssMB: Math.round(process.memoryUsage().rss / 1024 / 1024),
      },
    },
  });
});

// Minimal ping endpoint for instant ping-pong
router.get("/ping", (_req, res) => {
  res.status(200).send("pong");
});

module.exports = router;
