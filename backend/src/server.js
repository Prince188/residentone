const mongoose = require("mongoose");
const socketHelper = require("./socket");

// Centralized real-time update triggers for all models
mongoose.plugin((schema) => {
  schema.post("save", function (doc) {
    if (doc && doc.societyId) {
      const modelName = doc.constructor && doc.constructor.modelName;
      if (modelName) {
        socketHelper.emitToSociety(String(doc.societyId), `${modelName.toLowerCase()}:change`, {
          id: doc._id,
          action: "save",
        });
      }
    }
  });

  schema.post("findOneAndUpdate", function (doc) {
    if (doc && doc.societyId) {
      const modelName = (this.model && this.model.modelName) || (doc.constructor && doc.constructor.modelName);
      if (modelName) {
        socketHelper.emitToSociety(String(doc.societyId), `${modelName.toLowerCase()}:change`, {
          id: doc._id,
          action: "save",
        });
      }
    }
  });
});

const http = require("http");
const app = require("./app");
const { config } = require("./config");
const { connectDatabase } = require("./config/database");
const { initSocket } = require("./socket");
const logger = require("./config/logger");
const { initKeepAlive } = require("./shared/utils/keepAlive");
const { initBirthdayScheduler } = require("./modules/notification/birthday.service");
const { initRecurringExpenseScheduler } = require("./modules/expenses/recurring-expense.service");

async function cleanupOrphanedUnitReferences() {
  try {
    const { Unit } = require("./modules/unit/unit.model");
    const { User } = require("./modules/user/user.model");

    const unitsWithResidents = await Unit.find({
      $or: [{ ownerId: { $ne: null } }, { tenantId: { $ne: null } }],
    })
      .select("_id ownerId tenantId")
      .lean();

    if (!unitsWithResidents.length) return;

    const candidateIds = new Set();
    unitsWithResidents.forEach((u) => {
      if (u.ownerId) candidateIds.add(String(u.ownerId));
      if (u.tenantId) candidateIds.add(String(u.tenantId));
    });

    const existingUsers = await User.find({ _id: { $in: Array.from(candidateIds) } })
      .select("_id")
      .lean();
    const existingUserSet = new Set(existingUsers.map((u) => String(u._id)));

    const orphanedOwnerUnits = [];
    const orphanedTenantUnits = [];

    unitsWithResidents.forEach((u) => {
      if (u.ownerId && !existingUserSet.has(String(u.ownerId))) {
        orphanedOwnerUnits.push(u._id);
      }
      if (u.tenantId && !existingUserSet.has(String(u.tenantId))) {
        orphanedTenantUnits.push(u._id);
      }
    });

    if (orphanedOwnerUnits.length > 0) {
      await Unit.updateMany({ _id: { $in: orphanedOwnerUnits } }, { $set: { ownerId: null } });
      logger.info(`[Auto-heal] Cleaned up ${orphanedOwnerUnits.length} orphaned unit owner references`);
    }
    if (orphanedTenantUnits.length > 0) {
      await Unit.updateMany({ _id: { $in: orphanedTenantUnits } }, { $set: { tenantId: null } });
      logger.info(`[Auto-heal] Cleaned up ${orphanedTenantUnits.length} orphaned unit tenant references`);
    }
  } catch (err) {
    logger.error("Failed to run orphaned unit cleanup:", err);
  }
}

async function ensureSparseEmailIndex() {
  try {
    const { User } = require("./modules/user/user.model");

    // Clean any empty/null email fields so sparse unique index never collides
    const unsetResult = await User.updateMany(
      { $or: [{ email: null }, { email: "" }] },
      { $unset: { email: 1 } }
    );
    if (unsetResult.modifiedCount > 0) {
      logger.info(`[Auto-heal] Unset empty email on ${unsetResult.modifiedCount} user(s)`);
    }

    const indexes = await User.collection.indexes();
    const emailIndex = indexes.find((idx) => idx.name === "email_1" || (idx.key && idx.key.email === 1));
    if (emailIndex && !emailIndex.sparse) {
      await User.collection.dropIndex(emailIndex.name);
      await User.collection.createIndex({ email: 1 }, { unique: true, sparse: true });
      logger.info("[Auto-heal] Recreated users.email_1 index as sparse unique");
    } else if (!emailIndex) {
      await User.collection.createIndex({ email: 1 }, { unique: true, sparse: true });
      logger.info("[Auto-heal] Created sparse unique users.email_1 index");
    }
  } catch (err) {
    logger.error("Failed to ensure sparse email index:", err);
  }
}

async function startServer() {
  await connectDatabase();
  await ensureSparseEmailIndex();
  await cleanupOrphanedUnitReferences();

  const server = http.createServer(app);
  initSocket(server);

  server.listen(config.port, () => {
    logger.info(`ResidentOne API running on port ${config.port}`);
    initKeepAlive();
    initBirthdayScheduler();
    initRecurringExpenseScheduler();
  });
}

startServer().catch((error) => {
  logger.error("Failed to start server:", error);
  process.exit(1);
});
