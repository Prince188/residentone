const mongoose = require("mongoose");
const logger = require("../../config/logger");

/**
 * Executes `work(session)` inside an atomic MongoDB multi-document transaction
 * when connected to a replica set / Atlas cluster. Gracefully falls back to
 * direct execution on standalone local dev servers that do not support sessions.
 */
async function runInTransaction(work) {
  if (mongoose.connection.readyState !== 1) {
    return work(null);
  }

  let session = null;
  try {
    session = await mongoose.startSession();
    let result;
    await session.withTransaction(async () => {
      result = await work(session);
    });
    return result;
  } catch (err) {
    const msg = String(err?.message || "");
    if (
      msg.includes("Transaction numbers are only allowed on a replica set") ||
      msg.includes("sessions are not supported")
    ) {
      logger.warn("MongoDB standalone detected; executing operation without multi-doc transaction");
      return work(null);
    }
    throw err;
  } finally {
    if (session) {
      await session.endSession().catch(() => {});
    }
  }
}

module.exports = { runInTransaction };
