const { AppConfig, ALLOWED_ICON_KEYS } = require("./app-config.model");
const { AppError } = require("../../shared/utils/errors");
const { DEFAULT_365_HINDI_THOUGHTS } = require("./daily-thoughts.catalog");

const IST_OFFSET_MS = 330 * 60 * 1000; // Asia/Kolkata (UTC+05:30)
const DATE_KEY_REGEX = /^\d{4}-\d{2}-\d{2}$/;

function getIstDateInfo(date = new Date()) {
  const ist = new Date(date.getTime() + IST_OFFSET_MS);
  const year = ist.getUTCFullYear();
  const month = ist.getUTCMonth();
  const day = ist.getUTCDate();
  const epochDays = Math.floor(Date.UTC(year, month, day) / 86400000);

  const nextIst = new Date(Date.UTC(year, month, day + 1));
  const formatKey = (y, m, d) =>
    `${y}-${String(m + 1).padStart(2, "0")}-${String(d).padStart(2, "0")}`;

  return {
    dateKey: formatKey(year, month, day),
    nextDateKey: formatKey(
      nextIst.getUTCFullYear(),
      nextIst.getUTCMonth(),
      nextIst.getUTCDate()
    ),
    epochDays,
  };
}

function serializeLibraryItem(item, index = 0) {
  return {
    id: item._id ? String(item._id) : String(item.id || index),
    dayNumber: index + 1,
    text: item.text || "",
    author: item.author || "सुविचार",
  };
}

function resolveDailyThought(dailyThought = {}, date = new Date()) {
  const { dateKey, nextDateKey, epochDays } = getIstDateInfo(date);
  const rawLibrary =
    Array.isArray(dailyThought?.library) && dailyThought.library.length > 0
      ? dailyThought.library
      : DEFAULT_365_HINDI_THOUGHTS;

  const total = rawLibrary.length;
  const todayIndex = ((epochDays % total) + total) % total;
  const tomorrowIndex = (((epochDays + 1) % total) + total) % total;

  const todayAutoItem = rawLibrary[todayIndex];
  const tomorrowAutoItem = rawLibrary[tomorrowIndex];

  const autoToday = {
    text: todayAutoItem?.text || "",
    author: todayAutoItem?.author || "सुविचार",
    dayNumber: todayIndex + 1,
  };
  const autoTomorrow = {
    text: tomorrowAutoItem?.text || "",
    author: tomorrowAutoItem?.author || "सुविचार",
    dayNumber: tomorrowIndex + 1,
  };

  const customText = String(dailyThought?.text || "").trim();
  const customAuthor = String(dailyThought?.author || "").trim() || "सुविचार";
  const overrideUntilDate = String(dailyThought?.overrideUntilDate || "").trim();
  const rawMode = dailyThought?.mode;
  const effectiveMode =
    rawMode === "auto" || rawMode === "custom"
      ? rawMode
      : customText
      ? "custom"
      : "auto";

  const hasValidCustom = effectiveMode === "custom" && Boolean(customText);
  const isOverrideNotExpired = !overrideUntilDate || dateKey <= overrideUntilDate;
  const isOverrideActive = hasValidCustom && isOverrideNotExpired;
  const overrideExpired = hasValidCustom && !isOverrideNotExpired;

  const isTomorrowOverrideActive =
    hasValidCustom && (!overrideUntilDate || nextDateKey <= overrideUntilDate);

  const active = isOverrideActive
    ? {
        text: customText,
        author: customAuthor,
        dayNumber: null,
        source: "override",
      }
    : {
        ...autoToday,
        source: "auto_rotation",
      };

  const nextThought = isTomorrowOverrideActive
    ? {
        text: customText,
        author: customAuthor,
        dayNumber: null,
        source: "override",
      }
    : {
        ...autoTomorrow,
        source: "auto_rotation",
      };

  return {
    enabled: dailyThought?.enabled ?? true,
    mode: isOverrideActive ? "custom" : "auto",
    dateKey,
    nextDateKey,
    totalThoughts: total,
    todayIndex,
    tomorrowIndex,
    isOverrideActive,
    overrideExpired,
    overrideUntilDate,
    active,
    nextThought,
    autoToday,
    autoTomorrow,
  };
}

function isValidHttpUrl(value) {
  try {
    const parsed = new URL(value);
    return parsed.protocol === "http:" || parsed.protocol === "https:";
  } catch {
    return false;
  }
}

function serializeHomeAd(item, index = 0) {
  return {
    id: item._id ? String(item._id) : String(item.id || index),
    imageUrl: item.imageUrl || "",
    title: item.title || "",
    ctaLabel: item.ctaLabel || "",
    targetUrl: item.targetUrl || "",
    isActive: item.isActive !== false,
    order: typeof item.order === "number" ? item.order : index,
  };
}

class AppConfigService {
  async getOrCreateConfig() {
    let config = await AppConfig.findOne({ key: "global_app_config" });
    if (!config) {
      config = await AppConfig.create({
        key: "global_app_config",
        launcherIcon: {
          enabled: true,
          activeKey: "default",
          version: 1,
          updatedAt: new Date(),
          updatedBy: null,
        },
        dailyThought: {
          enabled: true,
          mode: "auto",
          text: "",
          author: "",
          overrideUntilDate: "",
          library: DEFAULT_365_HINDI_THOUGHTS,
          updatedAt: new Date(),
          updatedBy: null,
        },
        homeAds: {
          enabled: true,
          items: [],
          updatedAt: new Date(),
          updatedBy: null,
        },
      });
    } else if (
      !Array.isArray(config.dailyThought?.library) ||
      config.dailyThought.library.length === 0
    ) {
      config.dailyThought = {
        enabled: config.dailyThought?.enabled ?? true,
        mode:
          config.dailyThought?.mode ||
          (config.dailyThought?.text ? "custom" : "auto"),
        text: config.dailyThought?.text || "",
        author: config.dailyThought?.author || "",
        overrideUntilDate: config.dailyThought?.overrideUntilDate || "",
        library: DEFAULT_365_HINDI_THOUGHTS,
        updatedAt: config.dailyThought?.updatedAt || new Date(),
        updatedBy: config.dailyThought?.updatedBy || null,
      };
      await config.save();
    }
    return config;
  }

  async getMobileConfig() {
    const config = await this.getOrCreateConfig();
    const adsEnabled = config.homeAds?.enabled ?? true;
    const rawAds = Array.isArray(config.homeAds?.items) ? config.homeAds.items : [];
    const activeAds = adsEnabled
      ? rawAds
          .filter((item) => item.isActive !== false && item.imageUrl)
          .sort((a, b) => (a.order ?? 0) - (b.order ?? 0))
          .map((item, idx) => ({
            id: item._id ? String(item._id) : String(idx),
            imageUrl: item.imageUrl,
            title: item.title || "",
            ctaLabel: item.ctaLabel || "",
            targetUrl: item.targetUrl || "",
          }))
      : [];

    const resolvedThought = resolveDailyThought(config.dailyThought);

    return {
      launcherIcon: {
        enabled: config.launcherIcon?.enabled ?? true,
        activeKey: config.launcherIcon?.activeKey || "default",
        version: config.launcherIcon?.version || 1,
      },
      dailyThought: {
        enabled: resolvedThought.enabled,
        mode: resolvedThought.mode,
        source: resolvedThought.active.source,
        text: resolvedThought.active.text,
        author: resolvedThought.active.author,
        dayNumber: resolvedThought.active.dayNumber,
        totalThoughts: resolvedThought.totalThoughts,
        dateKey: resolvedThought.dateKey,
        nextDateKey: resolvedThought.nextDateKey,
        nextThought: resolvedThought.nextThought,
        updatedAt: config.dailyThought?.updatedAt || null,
      },
      homeAds: {
        enabled: adsEnabled,
        items: activeAds,
        updatedAt: config.homeAds?.updatedAt || null,
      },
    };
  }

  async getFullConfig() {
    const config = await this.getOrCreateConfig();
    const populated = await AppConfig.findById(config._id)
      .populate("launcherIcon.updatedBy", "name email")
      .populate("dailyThought.updatedBy", "name email")
      .populate("homeAds.updatedBy", "name email");

    const rawAds = Array.isArray(populated.homeAds?.items) ? populated.homeAds.items : [];
    const sortedAds = [...rawAds]
      .sort((a, b) => (a.order ?? 0) - (b.order ?? 0))
      .map((item, idx) => serializeHomeAd(item, idx));

    const rawLibrary = Array.isArray(populated.dailyThought?.library)
      ? populated.dailyThought.library
      : [];
    const serializedLibrary = rawLibrary.map((item, idx) =>
      serializeLibraryItem(item, idx)
    );
    const resolvedThought = resolveDailyThought(populated.dailyThought);

    return {
      launcherIcon: populated.launcherIcon,
      dailyThought: {
        enabled: resolvedThought.enabled,
        mode: resolvedThought.mode,
        text: resolvedThought.isOverrideActive
          ? String(populated.dailyThought?.text || "").trim()
          : "",
        author: resolvedThought.isOverrideActive
          ? String(populated.dailyThought?.author || "").trim()
          : "",
        overrideUntilDate: resolvedThought.isOverrideActive
          ? resolvedThought.overrideUntilDate
          : "",
        isOverrideActive: resolvedThought.isOverrideActive,
        overrideExpired: resolvedThought.overrideExpired,
        dateKey: resolvedThought.dateKey,
        nextDateKey: resolvedThought.nextDateKey,
        totalThoughts: resolvedThought.totalThoughts,
        todayIndex: resolvedThought.todayIndex,
        tomorrowIndex: resolvedThought.tomorrowIndex,
        activeThought: resolvedThought.active,
        nextThought: resolvedThought.nextThought,
        autoToday: resolvedThought.autoToday,
        autoTomorrow: resolvedThought.autoTomorrow,
        library: serializedLibrary,
        updatedAt: populated.dailyThought?.updatedAt || null,
        updatedBy: populated.dailyThought?.updatedBy || null,
      },
      homeAds: {
        enabled: populated.homeAds?.enabled ?? true,
        items: sortedAds,
        updatedAt: populated.homeAds?.updatedAt || null,
        updatedBy: populated.homeAds?.updatedBy || null,
      },
      availableIcons: ALLOWED_ICON_KEYS,
    };
  }

  async updateLauncherIcon({ activeKey, enabled = true }, userId) {
    if (!activeKey || !ALLOWED_ICON_KEYS.includes(activeKey)) {
      throw new AppError(
        `Invalid icon key. Allowed keys: ${ALLOWED_ICON_KEYS.join(", ")}`,
        400
      );
    }

    const config = await this.getOrCreateConfig();
    const currentVersion = config.launcherIcon?.version || 1;
    const nextVersion = currentVersion + 1;

    config.launcherIcon = {
      enabled: Boolean(enabled),
      activeKey: activeKey,
      version: nextVersion,
      updatedAt: new Date(),
      updatedBy: userId || null,
    };

    await config.save();
    return this.getFullConfig();
  }

  async updateDailyThought(
    { enabled = true, mode, text = "", author = "", overrideUntilDate = "" },
    userId
  ) {
    const cleanText = String(text || "").trim();
    const cleanAuthor = String(author || "").trim();
    const cleanUntil = String(overrideUntilDate || "").trim();
    const isEnabled = Boolean(enabled);

    let resolvedMode = mode;
    if (resolvedMode !== "auto" && resolvedMode !== "custom") {
      resolvedMode = cleanText ? "custom" : "auto";
    }

    if (resolvedMode === "custom") {
      if (isEnabled && !cleanText) {
        throw new AppError(
          "Please enter a Hindi thought before pinning a custom quote.",
          400
        );
      }
      if (cleanText.length > 500) {
        throw new AppError(
          "Daily thought must be 500 characters or less.",
          400
        );
      }
      if (cleanAuthor.length > 100) {
        throw new AppError("Author name must be 100 characters or less.", 400);
      }
      if (cleanUntil && !DATE_KEY_REGEX.test(cleanUntil)) {
        throw new AppError(
          "Override expiry date must be in YYYY-MM-DD format.",
          400
        );
      }
    }

    const config = await this.getOrCreateConfig();
    if (
      !Array.isArray(config.dailyThought?.library) ||
      config.dailyThought.library.length === 0
    ) {
      config.dailyThought.library = DEFAULT_365_HINDI_THOUGHTS;
    }

    config.dailyThought.enabled = isEnabled;
    config.dailyThought.mode = resolvedMode;
    config.dailyThought.text = resolvedMode === "custom" ? cleanText : "";
    config.dailyThought.author = resolvedMode === "custom" ? cleanAuthor : "";
    config.dailyThought.overrideUntilDate =
      resolvedMode === "custom" ? cleanUntil : "";
    config.dailyThought.updatedAt = new Date();
    config.dailyThought.updatedBy = userId || null;

    await config.save();
    return this.getFullConfig();
  }

  async addLibraryThought({ text = "", author = "सुविचार" }, userId) {
    const cleanText = String(text || "").trim();
    const cleanAuthor = String(author || "").trim() || "सुविचार";

    if (!cleanText) {
      throw new AppError("Please enter a Hindi thought.", 400);
    }
    if (cleanText.length > 500) {
      throw new AppError("Thought must be 500 characters or less.", 400);
    }
    if (cleanAuthor.length > 100) {
      throw new AppError("Author name must be 100 characters or less.", 400);
    }

    const config = await this.getOrCreateConfig();
    if (config.dailyThought.library.length >= 500) {
      throw new AppError(
        "Thought library cannot exceed 500 entries.",
        400
      );
    }

    config.dailyThought.library.push({
      text: cleanText,
      author: cleanAuthor,
    });
    config.dailyThought.updatedAt = new Date();
    config.dailyThought.updatedBy = userId || null;

    await config.save();
    return this.getFullConfig();
  }

  async updateLibraryThought(itemId, { text = "", author = "सुविचार" }, userId) {
    const cleanText = String(text || "").trim();
    const cleanAuthor = String(author || "").trim() || "सुविचार";

    if (!cleanText) {
      throw new AppError("Thought text cannot be empty.", 400);
    }
    if (cleanText.length > 500) {
      throw new AppError("Thought must be 500 characters or less.", 400);
    }
    if (cleanAuthor.length > 100) {
      throw new AppError("Author name must be 100 characters or less.", 400);
    }

    const config = await this.getOrCreateConfig();
    const item = config.dailyThought?.library?.id(itemId);
    if (!item) {
      throw new AppError("Thought entry not found in library.", 404);
    }

    item.text = cleanText;
    item.author = cleanAuthor;
    config.dailyThought.updatedAt = new Date();
    config.dailyThought.updatedBy = userId || null;

    await config.save();
    return this.getFullConfig();
  }

  async deleteLibraryThought(itemId, userId) {
    const config = await this.getOrCreateConfig();
    const library = config.dailyThought?.library;
    if (!library || library.length <= 1) {
      throw new AppError(
        "At least one thought must remain in the rotation library.",
        400
      );
    }

    const item = library.id(itemId);
    if (!item) {
      throw new AppError("Thought entry not found in library.", 404);
    }

    item.deleteOne();
    config.dailyThought.updatedAt = new Date();
    config.dailyThought.updatedBy = userId || null;

    await config.save();
    return this.getFullConfig();
  }

  async resetLibraryThoughts(userId) {
    const config = await this.getOrCreateConfig();
    config.dailyThought.library = DEFAULT_365_HINDI_THOUGHTS;
    config.dailyThought.updatedAt = new Date();
    config.dailyThought.updatedBy = userId || null;

    await config.save();
    return this.getFullConfig();
  }

  async updateHomeAds({ enabled = true, items = [] }, userId) {
    if (!Array.isArray(items)) {
      throw new AppError("Ad items must be an array.", 400);
    }
    if (items.length > 20) {
      throw new AppError("You can configure up to 20 home ads.", 400);
    }

    const normalizedItems = items.map((raw, index) => {
      const imageUrl = String(raw?.imageUrl || "").trim();
      const title = String(raw?.title || "").trim();
      const ctaLabel = String(raw?.ctaLabel || "").trim();
      const targetUrl = String(raw?.targetUrl || "").trim();

      if (!imageUrl || !isValidHttpUrl(imageUrl)) {
        throw new AppError(
          `Ad #${index + 1} must have a valid http(s) image URL.`,
          400
        );
      }
      if (imageUrl.length > 2000) {
        throw new AppError(`Ad #${index + 1} image URL is too long.`, 400);
      }
      if (title.length > 120) {
        throw new AppError(
          `Ad #${index + 1} title must be 120 characters or less.`,
          400
        );
      }
      if (ctaLabel.length > 40) {
        throw new AppError(
          `Ad #${index + 1} CTA label must be 40 characters or less.`,
          400
        );
      }
      if (targetUrl && !isValidHttpUrl(targetUrl)) {
        throw new AppError(
          `Ad #${index + 1} target URL must start with http:// or https://.`,
          400
        );
      }
      if (targetUrl.length > 2000) {
        throw new AppError(`Ad #${index + 1} target URL is too long.`, 400);
      }

      return {
        imageUrl,
        title,
        ctaLabel,
        targetUrl,
        isActive: raw?.isActive !== false,
        order: index,
      };
    });

    const config = await this.getOrCreateConfig();
    config.homeAds = {
      enabled: Boolean(enabled),
      items: normalizedItems,
      updatedAt: new Date(),
      updatedBy: userId || null,
    };

    await config.save();
    return this.getFullConfig();
  }
}

module.exports = new AppConfigService();
