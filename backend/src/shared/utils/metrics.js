const { sendOperationalAlert } = require("./alerts");

const MAX_SAMPLES = 2000;

const samples = [];
const routeStats = new Map();
let totalRequests = 0;
let totalErrors = 0;
let slowRequests = 0;
const SLOW_THRESHOLD_MS = Number(process.env.SLOW_REQUEST_THRESHOLD_MS || 500);
const ALERT_P95_THRESHOLD_MS = Number(process.env.ALERT_P95_THRESHOLD_MS || 1500);

function percentile(sorted, p) {
  if (!sorted.length) return 0;
  const idx = Math.ceil((p / 100) * sorted.length) - 1;
  return Number(sorted[Math.max(0, Math.min(sorted.length - 1, idx))].toFixed(2));
}

function recordRequestMetric({ method, path, statusCode, durationMs }) {
  const ms = Number(durationMs) || 0;
  totalRequests += 1;
  if (statusCode >= 500) totalErrors += 1;
  if (ms >= SLOW_THRESHOLD_MS) slowRequests += 1;

  samples.push(ms);
  if (samples.length > MAX_SAMPLES) {
    samples.shift();
  }

  const routeKey = `${method} ${path}`;
  let entry = routeStats.get(routeKey);
  if (!entry) {
    if (routeStats.size > 300) {
      const oldestKey = routeStats.keys().next().value;
      if (oldestKey) routeStats.delete(oldestKey);
    }
    entry = { count: 0, errors: 0, durations: [] };
    routeStats.set(routeKey, entry);
  }
  entry.count += 1;
  if (statusCode >= 500) entry.errors += 1;
  entry.durations.push(ms);
  if (entry.durations.length > 200) entry.durations.shift();

  if (samples.length >= 20 && totalRequests % 20 === 0) {
    const sorted = [...samples].sort((a, b) => a - b);
    const currentP95 = percentile(sorted, 95);
    if (currentP95 > ALERT_P95_THRESHOLD_MS) {
      sendOperationalAlert("latency:p95", {
        severity: "warning",
        title: "High API p95 Latency Detected",
        message: `Rolling p95 latency reached ${currentP95}ms (threshold ${ALERT_P95_THRESHOLD_MS}ms)`,
        metadata: { p95Ms: currentP95, thresholdMs: ALERT_P95_THRESHOLD_MS },
      }).catch(() => {});
    }
  }
}

function getLatencySnapshot() {
  const sorted = [...samples].sort((a, b) => a - b);
  const avg = sorted.length
    ? Number((sorted.reduce((sum, v) => sum + v, 0) / sorted.length).toFixed(2))
    : 0;

  const p95 = percentile(sorted, 95);
  const topSlowRoutes = Array.from(routeStats.entries())
    .map(([route, s]) => {
      const rSorted = [...s.durations].sort((a, b) => a - b);
      return {
        route,
        count: s.count,
        errors: s.errors,
        p95Ms: percentile(rSorted, 95),
        maxMs: rSorted.length ? Number(rSorted[rSorted.length - 1].toFixed(2)) : 0,
      };
    })
    .sort((a, b) => b.p95Ms - a.p95Ms)
    .slice(0, 10);

  return {
    totalRequests,
    totalErrors,
    errorRatePercent: totalRequests ? Number(((totalErrors / totalRequests) * 100).toFixed(2)) : 0,
    slowRequestsOverMs: SLOW_THRESHOLD_MS,
    slowRequests,
    sampleWindowSize: sorted.length,
    latencyMs: {
      avg,
      p50: percentile(sorted, 50),
      p95,
      p99: percentile(sorted, 99),
      max: sorted.length ? Number(sorted[sorted.length - 1].toFixed(2)) : 0,
    },
    topSlowRoutes,
  };
}

function resetMetrics() {
  samples.length = 0;
  routeStats.clear();
  totalRequests = 0;
  totalErrors = 0;
  slowRequests = 0;
}

module.exports = {
  recordRequestMetric,
  getLatencySnapshot,
  resetMetrics,
};
