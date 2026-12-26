const test = require("node:test");
const assert = require("node:assert/strict");
const request = require("supertest");

// Ensure deterministic test env before loading app modules
process.env.NODE_ENV = "test";
process.env.MONGODB_URI = process.env.MONGODB_URI || "mongodb://127.0.0.1:27017/residentone_test";
process.env.JWT_ACCESS_SECRET = process.env.JWT_ACCESS_SECRET || "test-access-secret-minimum-length";
process.env.JWT_REFRESH_SECRET = process.env.JWT_REFRESH_SECRET || "test-refresh-secret-minimum-length";

const express = require("express");
const app = require("../src/app");
const { User } = require("../src/modules/user/user.model");
const { CircuitBreaker, STATES } = require("../src/shared/utils/circuit-breaker");
const { idempotencyMiddleware } = require("../src/middlewares/idempotency.middleware");
const { requestTimeoutMiddleware } = require("../src/middlewares/timeout.middleware");
const { sanitizeMongoInput, preventParameterPollution } = require("../src/middlewares/security.middleware");
const { requireRole, requirePlatformAdmin } = require("../src/middlewares/auth.middleware");
const { hasPermission } = require("../src/shared/permissions");
const { resetMetrics } = require("../src/shared/utils/metrics");

test("1. Health & p95 latency metrics endpoints + x-request-id trace header", async () => {
  resetMetrics();

  const res = await request(app)
    .get("/api/v1/health")
    .set("x-request-id", "trace-integration-123")
    .expect(200);

  assert.equal(res.headers["x-request-id"], "trace-integration-123");
  assert.equal(res.body.success, true);
  assert.ok(res.body.data.redis);

  const metricsRes = await request(app)
    .get("/api/v1/health/metrics")
    .expect(200);

  assert.equal(metricsRes.body.success, true);
  assert.ok(metricsRes.body.data.latencyMs);
  assert.equal(typeof metricsRes.body.data.latencyMs.p95, "number");
  assert.ok(Array.isArray(metricsRes.body.data.circuitBreakers));
});

test("2. Brotli compression encodes large JSON responses when Accept-Encoding includes br", async () => {
  const mini = express();
  const { brotliOrGzipCompression } = require("../src/middlewares/compression.middleware");
  mini.use(brotliOrGzipCompression);
  mini.get("/big", (_req, res) => {
    res.json({ items: Array.from({ length: 120 }, (_, i) => ({ id: i, text: "residentone-brotli-check" })) });
  });

  const res = await request(mini)
    .get("/big")
    .set("Accept-Encoding", "br")
    .expect(200);

  assert.equal(res.headers["content-encoding"], "br");
  assert.equal(res.body.items.length, 120);
});

test("3. Argon2id password hashing and legacy bcrypt compatibility", async () => {
  const u = new User({
    name: "Test User",
    phone: "9999999999",
    passwordHash: "StrongPass@123",
  });

  // Trigger pre-save hashing logic directly
  const hooks = User.schema.s.hooks._pres.get("save") || [];
  for (const h of hooks) {
    await h.fn.call(u);
  }

  assert.ok(u.passwordHash.startsWith("$argon2id$"), `Expected argon2id hash, got ${u.passwordHash}`);
  assert.equal(await u.comparePassword("StrongPass@123"), true);
  assert.equal(await u.comparePassword("WrongPass"), false);
  assert.equal(u.needsPasswordRehash(), false);

  // Legacy bcrypt user should still verify and report needsPasswordRehash() === true
  const bcrypt = require("bcryptjs");
  u.passwordHash = await bcrypt.hash("LegacyPass@1", 8);
  assert.equal(await u.comparePassword("LegacyPass@1"), true);
  assert.equal(u.needsPasswordRehash(), true);
});

test("4. Secure httpOnly cookies set/cleared on auth logout endpoint", async () => {
  const res = await request(app)
    .post("/api/v1/auth/logout")
    .expect(200);

  assert.equal(res.body.success, true);
  const setCookies = res.headers["set-cookie"] || [];
  assert.ok(setCookies.some((c) => c.startsWith("accessToken=") && c.includes("HttpOnly")));
  assert.ok(setCookies.some((c) => c.startsWith("refreshToken=") && c.includes("HttpOnly")));
});

test("5. NoSQL injection sanitizer & HTTP parameter pollution middleware", async () => {
  const mini = express();
  mini.use(express.json());
  mini.use(sanitizeMongoInput);
  mini.use(preventParameterPollution(["societyId"]));
  mini.post("/echo", (req, res) => {
    res.json({ body: req.body, query: req.query });
  });

  const res = await request(mini)
    .post("/echo?societyId=soc1&societyId=soc2&$ne=1")
    .send({ email: "a@b.com", $gt: "", nested: { $ne: null, ok: "yes" } })
    .expect(200);

  assert.equal(res.body.body.$gt, undefined);
  assert.equal(res.body.body.nested.$ne, undefined);
  assert.equal(res.body.body.nested.ok, "yes");
  assert.equal(res.body.query.societyId, "soc2");
  assert.equal(res.body.query.$ne, undefined);
});

test("6. RBAC guards enforce role and permission boundaries", async () => {
  const mini = express();
  mini.use((req, _res, next) => {
    req.role = ["resident"];
    req.accountRole = null;
    next();
  });
  mini.get("/admin", requireRole("society_admin"), (_req, res) => res.json({ ok: true }));
  mini.get("/super", requirePlatformAdmin, (_req, res) => res.json({ ok: true }));

  await request(mini).get("/admin").expect(403);
  await request(mini).get("/super").expect(403);
  assert.equal(hasPermission("society_admin", "manage_wallet"), true);
  assert.equal(hasPermission("resident", "manage_wallet"), false);
});

test("7. Idempotency-Key replays cached mutation response without re-executing handler", async () => {
  const mini = express();
  mini.use(express.json());
  mini.use(idempotencyMiddleware({ ttlSeconds: 60 }));
  let executions = 0;
  mini.post("/pay", (_req, res) => {
    executions += 1;
    res.status(201).json({ success: true, executions });
  });

  const first = await request(mini)
    .post("/pay")
    .set("Idempotency-Key", "pay-key-001")
    .send({ amount: 500 })
    .expect(201);

  const second = await request(mini)
    .post("/pay")
    .set("Idempotency-Key", "pay-key-001")
    .send({ amount: 500 })
    .expect(201);

  assert.equal(first.body.executions, 1);
  assert.equal(second.body.executions, 1);
  assert.equal(second.headers["x-idempotent-replay"], "true");
  assert.equal(executions, 1);
});

test("8. CircuitBreaker opens after threshold failures and recovers after reset timeout", async () => {
  const breaker = new CircuitBreaker("test-gateway", {
    failureThreshold: 2,
    resetTimeoutMs: 60,
    timeoutMs: 500,
  });

  await assert.rejects(() => breaker.execute(async () => { throw new Error("down 1"); }));
  await assert.rejects(() => breaker.execute(async () => { throw new Error("down 2"); }));
  assert.equal(breaker.state, STATES.OPEN);

  await assert.rejects(
    () => breaker.execute(async () => "should-not-run"),
    (err) => err.code === "CIRCUIT_OPEN"
  );

  await new Promise((r) => setTimeout(r, 80));
  const result = await breaker.execute(async () => "recovered");
  assert.equal(result, "recovered");
  assert.equal(breaker.state, STATES.CLOSED);
});

test("9. API timeout middleware returns 504 on slow requests", async () => {
  const mini = express();
  mini.use(requestTimeoutMiddleware(40));
  mini.get("/slow", (_req, res) => {
    setTimeout(() => {
      if (!res.headersSent) res.json({ ok: true });
    }, 150);
  });

  const res = await request(mini).get("/slow").expect(504);
  assert.equal(res.body.error.code, "REQUEST_TIMEOUT");
});

test("10. Strict CORS allowlist and cookie CSRF origin middleware", async () => {
  const { isAllowedOrigin } = require("../src/config/cors");
  const { csrfOriginMiddleware } = require("../src/middlewares/csrf.middleware");
  const cookieParser = require("cookie-parser");

  assert.equal(isAllowedOrigin("https://residentone.vercel.app"), true);
  assert.equal(isAllowedOrigin("https://evil-phishing.example.com"), false);

  const mini = express();
  mini.use(cookieParser());
  mini.use(csrfOriginMiddleware);
  mini.post("/transfer", (_req, res) => res.json({ ok: true }));

  // Cookie-authenticated mutation from evil origin is blocked
  await request(mini)
    .post("/transfer")
    .set("Cookie", ["accessToken=fake-cookie"])
    .set("Origin", "https://evil-phishing.example.com")
    .expect(403);

  // Cookie-authenticated mutation from allowed origin succeeds
  await request(mini)
    .post("/transfer")
    .set("Cookie", ["accessToken=fake-cookie"])
    .set("Origin", "https://residentone.vercel.app")
    .expect(200);
});

test("11. Cursor pagination builder returns O(1) seek metadata", () => {
  const { parseCursorPagination, buildCursorMeta } = require("../src/shared/utils/pagination");
  const mongoose = require("mongoose");

  const validId = new mongoose.Types.ObjectId().toString();
  const parsed = parseCursorPagination({ cursor: validId, limit: "2" });
  assert.equal(parsed.limit, 2);
  assert.equal(String(parsed.cursor), validId);

  const docs = [{ _id: "3" }, { _id: "2" }, { _id: "1" }];
  const result = buildCursorMeta(docs, 2);
  assert.equal(result.items.length, 2);
  assert.equal(result.pagination.hasNextPage, true);
  assert.equal(result.pagination.nextCursor, "2");
});

test("12. Dead-Letter Queue captures failed jobs, triggers alert, and allows retry", async () => {
  const { recordDeadLetterJob, getDeadLetterJobs, retryDeadLetterJob, registerJobProcessor } = require("../src/shared/queues/job-queue");
  const { getRecentAlerts } = require("../src/shared/utils/alerts");

  let retried = false;
  registerJobProcessor("dlq-test-queue", async (payload) => {
    if (payload.ok) retried = true;
  });

  await recordDeadLetterJob({
    queueName: "dlq-test-queue",
    jobName: "send-receipt",
    jobId: "dlq-job-99",
    payload: { ok: true },
    error: new Error("SMTP timeout"),
  });

  const jobs = await getDeadLetterJobs();
  assert.ok(jobs.some((j) => j.id === "dlq-job-99"));
  assert.ok(getRecentAlerts().some((a) => a.key === "dlq:dlq-test-queue"));

  const dlqRes = await request(app).get("/api/v1/health/dlq").expect(200);
  assert.equal(dlqRes.body.success, true);

  await retryDeadLetterJob("dlq-job-99");
  await new Promise((r) => setTimeout(r, 30));
  assert.equal(retried, true);
});

test("13. Client crash ingestion endpoint logs error report", async () => {
  const res = await request(app)
    .post("/api/v1/health/client-errors")
    .send({ platform: "web", message: "Test crash", url: "https://residentone.in/dashboard" })
    .expect(202);

  assert.equal(res.body.success, true);
  assert.equal(res.body.received, true);
});
