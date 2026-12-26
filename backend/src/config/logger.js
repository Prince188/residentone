const pino = require("pino");
const { config } = require("./index");
const { getContext } = require("../shared/async-context");

const logger = pino({
  level: config.isProduction ? "info" : "debug",
  base: {
    service: "residentone-api",
    env: config.nodeEnv,
  },
  mixin() {
    const ctx = getContext();
    if (!ctx) return {};
    const fields = {};
    if (ctx.traceId) fields.traceId = ctx.traceId;
    if (ctx.userId) fields.userId = ctx.userId;
    if (ctx.societyId) fields.societyId = ctx.societyId;
    return fields;
  },
  transport: config.isProduction
    ? undefined
    : { target: "pino-pretty", options: { colorize: true } },
});

module.exports = logger;
