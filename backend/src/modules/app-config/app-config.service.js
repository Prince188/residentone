const { AppConfig, ALLOWED_ICON_KEYS } = require("./app-config.model");
const { AppError } = require("../../shared/utils/errors");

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
          text: "",
          author: "",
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

    return {
      launcherIcon: {
        enabled: config.launcherIcon?.enabled ?? true,
        activeKey: config.launcherIcon?.activeKey || "default",
        version: config.launcherIcon?.version || 1,
      },
      dailyThought: {
        enabled: config.dailyThought?.enabled ?? true,
        text: config.dailyThought?.text || "",
        author: config.dailyThought?.author || "",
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

    return {
      launcherIcon: populated.launcherIcon,
      dailyThought: populated.dailyThought || {
        enabled: true,
        text: "",
        author: "",
        updatedAt: null,
        updatedBy: null,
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

  async updateDailyThought({ enabled = true, text = "", author = "" }, userId) {
    const cleanText = String(text || "").trim();
    const cleanAuthor = String(author || "").trim();
    const isEnabled = Boolean(enabled);

    if (isEnabled && !cleanText) {
      throw new AppError("Please enter a Hindi thought before publishing.", 400);
    }
    if (cleanText.length > 500) {
      throw new AppError("Daily thought must be 500 characters or less.", 400);
    }
    if (cleanAuthor.length > 100) {
      throw new AppError("Author name must be 100 characters or less.", 400);
    }

    const config = await this.getOrCreateConfig();
    config.dailyThought = {
      enabled: isEnabled,
      text: cleanText,
      author: cleanAuthor,
      updatedAt: new Date(),
      updatedBy: userId || null,
    };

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
