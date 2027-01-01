const express = require("express");
const mongoose = require("mongoose");
const logger = require("../../config/logger");
const { isRedisReady } = require("../../config/redis");
const { getLatencySnapshot } = require("../../shared/utils/metrics");
const { getAllCircuitBreakerStatuses } = require("../../shared/utils/circuit-breaker");
const { getDeadLetterJobs, retryDeadLetterJob } = require("../../shared/queues/job-queue");
const { getRecentAlerts } = require("../../shared/utils/alerts");

const router = express.Router();

// Permissive CORS & cache prevention specifically for health probes
// Preserve specific origin + credentials headers when already set by global cors()
router.use((_req, res, next) => {
  if (!res.getHeader("Access-Control-Allow-Origin")) {
    res.set("Access-Control-Allow-Origin", "*");
    res.set("Access-Control-Allow-Methods", "GET, HEAD, OPTIONS");
    res.set("Access-Control-Allow-Headers", "Content-Type, Authorization, x-requested-with, x-keep-alive");
  }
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

  const metrics = getLatencySnapshot();

  res.status(200).json({
    status: "ok",
    success: true,
    data: {
      name: "ResidentOne API",
      version: "1.0.0",
      status: "running",
      database: states[dbState] || "unknown",
      redis: isRedisReady() ? "connected" : "fallback-memory",
      uptime: Math.floor(process.uptime()),
      timestamp: new Date().toISOString(),
      latencyMs: metrics.latencyMs,
      memory: {
        heapUsedMB: Math.round(process.memoryUsage().heapUsed / 1024 / 1024),
        rssMB: Math.round(process.memoryUsage().rss / 1024 / 1024),
      },
    },
  });
});

// Rolling p50/p95/p99 latency, alerts, DLQ & circuit breaker observability endpoint
router.get("/metrics", async (_req, res) => {
  const dlqJobs = await getDeadLetterJobs().catch(() => []);
  res.status(200).json({
    success: true,
    data: {
      uptimeSeconds: Math.floor(process.uptime()),
      redisConnected: isRedisReady(),
      ...getLatencySnapshot(),
      circuitBreakers: getAllCircuitBreakerStatuses(),
      deadLetterQueueCount: dlqJobs.length,
      recentAlerts: getRecentAlerts().slice(0, 10),
    },
  });
});

// Dead-letter queue inspection & retry endpoints
router.get("/dlq", async (_req, res) => {
  const jobs = await getDeadLetterJobs();
  res.status(200).json({ success: true, data: jobs });
});

router.post("/dlq/:id/retry", async (req, res) => {
  const retried = await retryDeadLetterJob(req.params.id);
  if (!retried) {
    return res.status(404).json({ success: false, error: { code: "NOT_FOUND", message: "DLQ job not found" } });
  }
  res.status(200).json({ success: true, data: retried });
});

// Client crash reporting ingestion (Web & Mobile ErrorBoundary / unhandled exceptions)
router.post("/client-errors", (req, res) => {
  const { platform, message, stack, url, componentStack, release } = req.body || {};
  logger.error(
    {
      clientCrash: true,
      platform: String(platform || "unknown").slice(0, 32),
      message: String(message || "Unknown client error").slice(0, 500),
      stack: typeof stack === "string" ? stack.slice(0, 2000) : undefined,
      componentStack: typeof componentStack === "string" ? componentStack.slice(0, 1500) : undefined,
      url: typeof url === "string" ? url.slice(0, 300) : undefined,
      release: typeof release === "string" ? release.slice(0, 64) : undefined,
      userAgent: req.headers["user-agent"],
    },
    "Client crash report received"
  );
  res.status(202).json({ success: true, received: true });
});

// Minimal ping endpoint for instant ping-pong
router.get("/ping", (_req, res) => {
  res.status(200).send("pong");
});

module.exports = router;
