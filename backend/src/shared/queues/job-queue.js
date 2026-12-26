const logger = require("../../config/logger");
const { isRedisReady, createRedisConnection, cacheGet, cacheSet } = require("../../config/redis");
const { sendOperationalAlert } = require("../utils/alerts");

let Queue = null;
let Worker = null;
try {
  ({ Queue, Worker } = require("bullmq"));
} catch (_) {}

const queues = new Map();
const workers = new Map();
const handlers = new Map();
const deadLetterMemory = [];
const MAX_DLQ_MEMORY = 100;
const DLQ_REDIS_KEY = "dlq:jobs";

async function recordDeadLetterJob({ queueName, jobName, jobId, payload, error }) {
  const entry = {
    id: jobId || `dlq_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
    queueName,
    jobName,
    payload,
    error: error?.message || String(error || "Unknown error"),
    failedAt: new Date().toISOString(),
  };

  deadLetterMemory.unshift(entry);
  if (deadLetterMemory.length > MAX_DLQ_MEMORY) {
    deadLetterMemory.pop();
  }

  const existing = (await cacheGet(DLQ_REDIS_KEY)) || [];
  const next = [entry, ...existing].slice(0, MAX_DLQ_MEMORY);
  await cacheSet(DLQ_REDIS_KEY, next, 7 * 24 * 60 * 60).catch(() => {});

  sendOperationalAlert(`dlq:${queueName}`, {
    severity: "error",
    title: `Dead-Letter Queue job failed (${queueName})`,
    message: `Job "${jobName}" exhausted retries: ${entry.error}`,
    metadata: { jobId: entry.id, queueName, jobName },
  }).catch(() => {});
}

async function getDeadLetterJobs() {
  const cached = await cacheGet(DLQ_REDIS_KEY);
  return Array.isArray(cached) && cached.length ? cached : [...deadLetterMemory];
}

async function retryDeadLetterJob(id) {
  const jobs = await getDeadLetterJobs();
  const idx = jobs.findIndex((j) => j.id === id);
  if (idx === -1) return null;
  const [target] = jobs.splice(idx, 1);
  await cacheSet(DLQ_REDIS_KEY, jobs, 7 * 24 * 60 * 60).catch(() => {});
  const memIdx = deadLetterMemory.findIndex((j) => j.id === id);
  if (memIdx !== -1) deadLetterMemory.splice(memIdx, 1);
  return enqueueJob(target.queueName, target.jobName, target.payload);
}

/**
 * Registers a background job processor and optional BullMQ worker.
 * Failed jobs that exhaust all attempts are moved into the Dead-Letter Queue.
 */
function registerJobProcessor(queueName, handler) {
  handlers.set(queueName, handler);

  if (isRedisReady() && Queue && Worker && !workers.has(queueName)) {
    const connection = createRedisConnection(`bullmq:${queueName}`);
    if (connection) {
      const queue = new Queue(queueName, { connection });
      const worker = new Worker(
        queueName,
        async (job) => handler(job.data, job),
        {
          connection: createRedisConnection(`bullmq-worker:${queueName}`),
          concurrency: Number(process.env.QUEUE_CONCURRENCY || 5),
        }
      );
      worker.on("failed", (job, err) => {
        logger.error(
          { queue: queueName, jobId: job?.id, err: err?.message },
          "Background queue job failed"
        );
        const maxAttempts = job?.opts?.attempts || 1;
        if ((job?.attemptsMade || 1) >= maxAttempts) {
          recordDeadLetterJob({
            queueName,
            jobName: job?.name || "job",
            jobId: job?.id,
            payload: job?.data,
            error: err,
          }).catch(() => {});
        }
      });
      queues.set(queueName, queue);
      workers.set(queueName, worker);
    }
  }
}

async function enqueueJob(queueName, jobName, payload = {}, options = {}) {
  const queue = queues.get(queueName);
  if (queue && isRedisReady()) {
    try {
      const job = await queue.add(jobName, payload, {
        attempts: options.attempts || 3,
        backoff: { type: "exponential", delay: 2000 },
        removeOnComplete: 100,
        removeOnFail: 200,
        ...options,
      });
      return { queued: true, mode: "bullmq", jobId: job.id };
    } catch (err) {
      logger.warn({ queue: queueName, err: err?.message }, "BullMQ enqueue failed, running async fallback");
    }
  }

  const handler = handlers.get(queueName);
  if (!handler) {
    throw new Error(`No handler registered for queue "${queueName}"`);
  }

  setImmediate(() => {
    Promise.resolve()
      .then(() => handler(payload, { name: jobName, id: `local-${Date.now()}` }))
      .catch((err) => {
        logger.error({ queue: queueName, jobName, err: err?.message }, "Local async job failed");
        recordDeadLetterJob({
          queueName,
          jobName,
          payload,
          error: err,
        }).catch(() => {});
      });
  });

  return { queued: true, mode: "in-process-async" };
}

async function closeAllQueues() {
  await Promise.all([
    ...Array.from(workers.values()).map((w) => w.close().catch(() => {})),
    ...Array.from(queues.values()).map((q) => q.close().catch(() => {})),
  ]);
  workers.clear();
  queues.clear();
}

module.exports = {
  registerJobProcessor,
  enqueueJob,
  getDeadLetterJobs,
  retryDeadLetterJob,
  recordDeadLetterJob,
  closeAllQueues,
};
