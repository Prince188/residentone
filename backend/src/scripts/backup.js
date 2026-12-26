/**
 * Automated MongoDB Backup Script for ResidentOne.
 *
 * Uses `mongodump --gzip` when MongoDB Database Tools are installed, and falls
 * back to a compressed JSON collection export via Mongoose so backups work on
 * any host. Automatically prunes backups older than `BACKUP_RETENTION_DAYS` (7).
 */
const fs = require("fs");
const path = require("path");
const zlib = require("zlib");
const { spawnSync } = require("child_process");
const mongoose = require("mongoose");
const { config } = require("../config");
const logger = require("../config/logger");

const BACKUP_DIR = process.env.BACKUP_DIR || path.resolve(__dirname, "../../backups");
const RETENTION_DAYS = Number(process.env.BACKUP_RETENTION_DAYS || 7);

function pruneOldBackups(dir, retentionDays) {
  if (!fs.existsSync(dir)) return 0;
  const cutoffMs = Date.now() - retentionDays * 24 * 60 * 60 * 1000;
  let removed = 0;

  for (const entry of fs.readdirSync(dir)) {
    const fullPath = path.join(dir, entry);
    const stat = fs.statSync(fullPath);
    if (stat.mtimeMs < cutoffMs) {
      fs.rmSync(fullPath, { recursive: true, force: true });
      removed += 1;
    }
  }
  return removed;
}

async function runJsonFallbackBackup(targetFile) {
  await mongoose.connect(config.mongodb.uri);
  try {
    const db = mongoose.connection.db;
    const collections = await db.listCollections().toArray();
    const dump = {
      createdAt: new Date().toISOString(),
      database: db.databaseName,
      collections: {},
    };

    for (const col of collections) {
      dump.collections[col.name] = await db.collection(col.name).find({}).toArray();
    }

    const compressed = zlib.gzipSync(JSON.stringify(dump));
    fs.writeFileSync(targetFile, compressed);
    return { mode: "mongoose-json-gzip", file: targetFile, collectionCount: collections.length };
  } finally {
    await mongoose.connection.close();
  }
}

async function runBackup() {
  fs.mkdirSync(BACKUP_DIR, { recursive: true });
  const stamp = new Date().toISOString().replace(/[:.]/g, "-");
  const archivePath = path.join(BACKUP_DIR, `residentone-${stamp}.archive.gz`);

  // Prefer native mongodump when available
  const mongodump = spawnSync(
    "mongodump",
    [`--uri=${config.mongodb.uri}`, `--archive=${archivePath}`, "--gzip"],
    { stdio: "pipe", encoding: "utf8" }
  );

  let result;
  if (mongodump.status === 0) {
    result = { mode: "mongodump", file: archivePath };
  } else {
    const jsonFile = path.join(BACKUP_DIR, `residentone-${stamp}.json.gz`);
    result = await runJsonFallbackBackup(jsonFile);
  }

  const pruned = pruneOldBackups(BACKUP_DIR, RETENTION_DAYS);
  logger.info({ ...result, prunedOldBackups: pruned }, "Automated database backup completed");
  return { ...result, prunedOldBackups: pruned };
}

if (require.main === module) {
  runBackup()
    .then(() => process.exit(0))
    .catch((err) => {
      logger.error({ err: err?.message }, "Automated database backup failed");
      process.exit(1);
    });
}

module.exports = { runBackup, pruneOldBackups };
