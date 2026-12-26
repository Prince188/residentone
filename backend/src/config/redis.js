const logger = require("./logger");

let Redis = null;
try {
  Redis = require("ioredis");
} catch (_) {
  Redis = null;
}

let primaryClient = null;
let subscriberClient = null;
let redisAvailable = false;

// In-memory fallback cache used when REDIS_URL is not configured or Redis is unreachable
const memoryCache = new Map();
const MAX_MEMORY_CACHE_ENTRIES = 2000;

function cleanupMemoryCache() {
  const now = Date.now();
  for (const [key, entry] of memoryCache.entries()) {
    if (entry.expiresAt && entry.expiresAt <= now) {
      memoryCache.delete(key);
    }
  }
}

const gcTimer = setInterval(cleanupMemoryCache, 60 * 1000);
if (gcTimer.unref) gcTimer.unref();

function buildRedisClient(url, label = "primary") {
  if (!Redis || !url) return null;
  const client = new Redis(url, {
    maxRetriesPerRequest: null,
    enableReadyCheck: true,
    lazyConnect: true,
    retryStrategy(times) {
      if (times > 5) return null; // Stop hammering if local Redis is absent
      return Math.min(times * 250, 2000);
    },
  });

  client.on("ready", () => {
    redisAvailable = true;
    logger.info({ redisLabel: label }, `Redis (${label}) connected and ready`);
  });

  client.on("error", (err) => {
    redisAvailable = false;
    logger.warn({ err: err?.message, redisLabel: label }, `Redis (${label}) unavailable, using fallback`);
  });

  client.on("close", () => {
    if (label === "primary") redisAvailable = false;
  });

  return client;
}

/**
 * Initializes the shared Redis connection when REDIS_URL is configured.
 * Safe no-op when REDIS_URL is omitted so single-node / test environments keep running.
 */
async function initRedis() {
  const url = process.env.REDIS_URL;
  if (!url || !Redis) {
    logger.info("REDIS_URL not set; Redis caching/adapters running in local fallback mode");
    return null;
  }

  if (!primaryClient) {
    primaryClient = buildRedisClient(url, "primary");
    try {
      await primaryClient.connect();
      redisAvailable = primaryClient.status === "ready";
    } catch (err) {
      redisAvailable = false;
      logger.warn({ err: err?.message }, "Redis initial connection failed; falling back to in-memory cache");
    }
  }

  return primaryClient;
}

function getRedisClient() {
  return redisAvailable && primaryClient && primaryClient.status === "ready" ? primaryClient : null;
}

/**
 * Creates/returns a dedicated Redis connection for pub/sub or BullMQ workers.
 */
function createRedisConnection(label = "worker") {
  const url = process.env.REDIS_URL;
  if (!url || !Redis) return null;
  return buildRedisClient(url, label);
}

function getSubscriberClient() {
  if (!subscriberClient && process.env.REDIS_URL && Redis) {
    subscriberClient = buildRedisClient(process.env.REDIS_URL, "subscriber");
  }
  return subscriberClient;
}

function isRedisReady() {
  return Boolean(getRedisClient());
}

/**
 * Reads a JSON value from Redis (or in-memory fallback cache).
 */
async function cacheGet(key) {
  const client = getRedisClient();
  if (client) {
    try {
      const raw = await client.get(key);
      return raw ? JSON.parse(raw) : null;
    } catch (_) {}
  }

  const entry = memoryCache.get(key);
  if (!entry) return null;
  if (entry.expiresAt && entry.expiresAt <= Date.now()) {
    memoryCache.delete(key);
    return null;
  }
  return entry.value;
}

/**
 * Stores a JSON-serializable value with a TTL in seconds.
 */
async function cacheSet(key, value, ttlSeconds = 60) {
  const client = getRedisClient();
  if (client) {
    try {
      const serialized = JSON.stringify(value);
      if (ttlSeconds > 0) {
        await client.set(key, serialized, "EX", ttlSeconds);
      } else {
        await client.set(key, serialized);
      }
      return true;
    } catch (_) {}
  }

  if (memoryCache.size >= MAX_MEMORY_CACHE_ENTRIES) {
    const firstKey = memoryCache.keys().next().value;
    if (firstKey) memoryCache.delete(firstKey);
  }
  memoryCache.set(key, {
    value,
    expiresAt: ttlSeconds > 0 ? Date.now() + ttlSeconds * 1000 : null,
  });
  return true;
}

/**
 * Deletes one or more cache keys (supports prefix wildcard deletion via `delByPrefix`).
 */
async function cacheDel(key) {
  const client = getRedisClient();
  if (client) {
    try {
      await client.del(key);
    } catch (_) {}
  }
  memoryCache.delete(key);
}

async function cacheDelByPrefix(prefix) {
  for (const key of memoryCache.keys()) {
    if (key.startsWith(prefix)) {
      memoryCache.delete(key);
    }
  }
  const client = getRedisClient();
  if (client) {
    try {
      let cursor = "0";
      do {
        const [nextCursor, keys] = await client.scan(cursor, "MATCH", `${prefix}*`, "COUNT", 100);
        cursor = nextCursor;
        if (keys.length > 0) {
          await client.del(...keys);
        }
      } while (cursor !== "0");
    } catch (_) {}
  }
}

async function closeRedis() {
  const clients = [primaryClient, subscriberClient].filter(Boolean);
  primaryClient = null;
  subscriberClient = null;
  redisAvailable = false;
  await Promise.all(
    clients.map((c) => c.quit().catch(() => c.disconnect()))
  );
}

module.exports = {
  initRedis,
  getRedisClient,
  createRedisConnection,
  getSubscriberClient,
  isRedisReady,
  cacheGet,
  cacheSet,
  cacheDel,
  cacheDelByPrefix,
  closeRedis,
};
