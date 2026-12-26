const mongoose = require("mongoose");
const { config } = require("./index");
const logger = require("./logger");

const ANALYTICS_READ_PREFERENCE = process.env.MONGODB_READ_PREFERENCE || "primary";

async function connectDatabase() {
  try {
    await mongoose.connect(config.mongodb.uri, {
      maxPoolSize: Number(process.env.MONGODB_MAX_POOL_SIZE || 30),
      minPoolSize: Number(process.env.MONGODB_MIN_POOL_SIZE || 5),
      serverSelectionTimeoutMS: Number(process.env.MONGODB_SERVER_SELECTION_TIMEOUT_MS || 10000),
      socketTimeoutMS: Number(process.env.MONGODB_SOCKET_TIMEOUT_MS || 30000),
      connectTimeoutMS: Number(process.env.MONGODB_CONNECT_TIMEOUT_MS || 10000),
      maxIdleTimeMS: 60000,
      readPreference: ANALYTICS_READ_PREFERENCE,
    });
    logger.info(
      {
        maxPoolSize: Number(process.env.MONGODB_MAX_POOL_SIZE || 30),
        readPreference: ANALYTICS_READ_PREFERENCE,
      },
      "Connected to MongoDB with tuned connection pool"
    );
  } catch (error) {
    logger.error("Failed to connect to MongoDB:", error);
    process.exit(1);
  }

  mongoose.connection.on("error", (error) => {
    logger.error("MongoDB connection error:", error);
  });

  mongoose.connection.on("disconnected", () => {
    logger.warn("MongoDB disconnected");
  });
}

function getAnalyticsReadPreference() {
  return process.env.MONGODB_ANALYTICS_READ_PREFERENCE || ANALYTICS_READ_PREFERENCE;
}

module.exports = { connectDatabase, getAnalyticsReadPreference };
