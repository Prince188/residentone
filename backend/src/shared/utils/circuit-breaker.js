const logger = require("../../config/logger");
const { sendOperationalAlert } = require("./alerts");

const STATES = {
  CLOSED: "CLOSED",
  OPEN: "OPEN",
  HALF_OPEN: "HALF_OPEN",
};

const registry = new Map();

/**
 * Lightweight Circuit Breaker protecting outbound HTTP/SDK integrations.
 * Opens after `failureThreshold` consecutive failures and waits `resetTimeoutMs`
 * before allowing a probe request in HALF_OPEN state.
 */
class CircuitBreaker {
  constructor(name, options = {}) {
    this.name = name;
    this.failureThreshold = options.failureThreshold ?? 5;
    this.resetTimeoutMs = options.resetTimeoutMs ?? 30000;
    this.timeoutMs = options.timeoutMs ?? 12000;
    this.state = STATES.CLOSED;
    this.failureCount = 0;
    this.successCount = 0;
    this.openedAt = null;
    this.lastError = null;
    registry.set(name, this);
  }

  _canAttempt() {
    if (this.state === STATES.CLOSED) return true;
    if (this.state === STATES.OPEN) {
      if (Date.now() - this.openedAt >= this.resetTimeoutMs) {
        this.state = STATES.HALF_OPEN;
        logger.info({ breaker: this.name }, `Circuit breaker ${this.name} transitioned to HALF_OPEN`);
        return true;
      }
      return false;
    }
    return true;
  }

  _recordSuccess() {
    this.failureCount = 0;
    this.successCount += 1;
    if (this.state !== STATES.CLOSED) {
      this.state = STATES.CLOSED;
      this.openedAt = null;
      logger.info({ breaker: this.name }, `Circuit breaker ${this.name} recovered -> CLOSED`);
    }
  }

  _recordFailure(err) {
    this.failureCount += 1;
    this.lastError = err?.message || "Unknown error";
    if (this.state === STATES.HALF_OPEN || this.failureCount >= this.failureThreshold) {
      this.state = STATES.OPEN;
      this.openedAt = Date.now();
      logger.warn(
        { breaker: this.name, failureCount: this.failureCount, error: this.lastError },
        `Circuit breaker ${this.name} OPENED`
      );
      sendOperationalAlert(`circuit:${this.name}`, {
        severity: "critical",
        title: `Circuit Breaker OPEN (${this.name})`,
        message: `External dependency "${this.name}" tripped after ${this.failureCount} consecutive failures: ${this.lastError}`,
        metadata: { breaker: this.name, failureCount: this.failureCount },
      }).catch(() => {});
    }
  }

  async execute(fn, fallback = null) {
    if (!this._canAttempt()) {
      const openErr = new Error(`Service temporarily unavailable (${this.name} circuit open)`);
      openErr.code = "CIRCUIT_OPEN";
      openErr.statusCode = 503;
      if (typeof fallback === "function") {
        return fallback(openErr);
      }
      throw openErr;
    }

    let timer = null;
    try {
      const result = await Promise.race([
        Promise.resolve().then(fn),
        new Promise((_, reject) => {
          timer = setTimeout(() => {
            const timeoutErr = new Error(`${this.name} request timed out after ${this.timeoutMs}ms`);
            timeoutErr.code = "CIRCUIT_TIMEOUT";
            timeoutErr.statusCode = 504;
            reject(timeoutErr);
          }, this.timeoutMs);
          if (timer.unref) timer.unref();
        }),
      ]);
      clearTimeout(timer);
      this._recordSuccess();
      return result;
    } catch (err) {
      if (timer) clearTimeout(timer);
      this._recordFailure(err);
      if (typeof fallback === "function") {
        return fallback(err);
      }
      throw err;
    }
  }

  getStatus() {
    return {
      name: this.name,
      state: this.state,
      failureCount: this.failureCount,
      successCount: this.successCount,
      openedAt: this.openedAt ? new Date(this.openedAt).toISOString() : null,
      lastError: this.lastError,
    };
  }
}

function getAllCircuitBreakerStatuses() {
  return Array.from(registry.values()).map((b) => b.getStatus());
}

module.exports = {
  CircuitBreaker,
  STATES,
  getAllCircuitBreakerStatuses,
};
