const mongoose = require("mongoose");

const ALLOWED_ICON_KEYS = [
  "default",
  "diwali",
  "navratri",
  "new_year",
  "anniversary",
  "independence_day",
  "republic_day",
  "holi",
  "christmas",
];

const homeAdItemSchema = new mongoose.Schema(
  {
    title: { type: String, trim: true, maxlength: 120, default: "" },
    imageUrl: { type: String, trim: true, maxlength: 2000, required: true },
    ctaLabel: { type: String, trim: true, maxlength: 40, default: "" },
    targetUrl: { type: String, trim: true, maxlength: 2000, default: "" },
    isActive: { type: Boolean, default: true },
    order: { type: Number, default: 0 },
  },
  { _id: true }
);

const dailyThoughtItemSchema = new mongoose.Schema(
  {
    text: { type: String, trim: true, maxlength: 500, required: true },
    author: { type: String, trim: true, maxlength: 100, default: "सुविचार" },
  },
  { _id: true }
);

const appConfigSchema = new mongoose.Schema(
  {
    key: {
      type: String,
      default: "global_app_config",
      unique: true,
      index: true,
    },
    launcherIcon: {
      enabled: {
        type: Boolean,
        default: true,
      },
      activeKey: {
        type: String,
        enum: ALLOWED_ICON_KEYS,
        default: "default",
      },
      version: {
        type: Number,
        default: 1,
      },
      updatedAt: {
        type: Date,
        default: Date.now,
      },
      updatedBy: {
        type: mongoose.Schema.Types.ObjectId,
        ref: "User",
        default: null,
      },
    },
    dailyThought: {
      enabled: {
        type: Boolean,
        default: true,
      },
      mode: {
        type: String,
        enum: ["auto", "custom"],
        default: "auto",
      },
      text: {
        type: String,
        trim: true,
        maxlength: 500,
        default: "",
      },
      author: {
        type: String,
        trim: true,
        maxlength: 100,
        default: "",
      },
      overrideUntilDate: {
        type: String,
        trim: true,
        maxlength: 10,
        default: "",
      },
      library: {
        type: [dailyThoughtItemSchema],
        default: [],
      },
      updatedAt: {
        type: Date,
        default: Date.now,
      },
      updatedBy: {
        type: mongoose.Schema.Types.ObjectId,
        ref: "User",
        default: null,
      },
    },
    homeAds: {
      enabled: {
        type: Boolean,
        default: true,
      },
      items: {
        type: [homeAdItemSchema],
        default: [],
      },
      updatedAt: {
        type: Date,
        default: Date.now,
      },
      updatedBy: {
        type: mongoose.Schema.Types.ObjectId,
        ref: "User",
        default: null,
      },
    },
  },
  { timestamps: true }
);

const AppConfig = mongoose.model("AppConfig", appConfigSchema);

module.exports = {
  AppConfig,
  ALLOWED_ICON_KEYS,
};
