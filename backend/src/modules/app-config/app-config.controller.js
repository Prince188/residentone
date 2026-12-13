const appConfigService = require("./app-config.service");

class AppConfigController {
  async getMobileConfig(req, res, next) {
    try {
      const data = await appConfigService.getMobileConfig();
      res.json({
        success: true,
        data,
      });
    } catch (error) {
      next(error);
    }
  }

  async getAdminConfig(req, res, next) {
    try {
      const data = await appConfigService.getFullConfig();
      res.json({
        success: true,
        data,
      });
    } catch (error) {
      next(error);
    }
  }

  async updateLauncherIcon(req, res, next) {
    try {
      const { activeKey, enabled } = req.body;
      const data = await appConfigService.updateLauncherIcon(
        { activeKey, enabled },
        req.user?._id
      );
      res.json({
        success: true,
        message: "Launcher icon configuration updated successfully.",
        data,
      });
    } catch (error) {
      next(error);
    }
  }

  async updateDailyThought(req, res, next) {
    try {
      const { enabled, mode, text, author, overrideUntilDate } = req.body;
      const data = await appConfigService.updateDailyThought(
        { enabled, mode, text, author, overrideUntilDate },
        req.user?._id
      );
      res.json({
        success: true,
        message: "Daily Hindi thought configuration updated successfully.",
        data,
      });
    } catch (error) {
      next(error);
    }
  }

  async addLibraryThought(req, res, next) {
    try {
      const { text, author } = req.body;
      const data = await appConfigService.addLibraryThought(
        { text, author },
        req.user?._id
      );
      res.status(201).json({
        success: true,
        message: "Thought added to the daily rotation library.",
        data,
      });
    } catch (error) {
      next(error);
    }
  }

  async updateLibraryThought(req, res, next) {
    try {
      const { itemId } = req.params;
      const { text, author } = req.body;
      const data = await appConfigService.updateLibraryThought(
        itemId,
        { text, author },
        req.user?._id
      );
      res.json({
        success: true,
        message: "Thought updated in rotation library.",
        data,
      });
    } catch (error) {
      next(error);
    }
  }

  async deleteLibraryThought(req, res, next) {
    try {
      const { itemId } = req.params;
      const data = await appConfigService.deleteLibraryThought(
        itemId,
        req.user?._id
      );
      res.json({
        success: true,
        message: "Thought removed from rotation library.",
        data,
      });
    } catch (error) {
      next(error);
    }
  }

  async resetLibraryThoughts(req, res, next) {
    try {
      const data = await appConfigService.resetLibraryThoughts(req.user?._id);
      res.json({
        success: true,
        message: "365 Hindi thoughts library restored to defaults.",
        data,
      });
    } catch (error) {
      next(error);
    }
  }

  async updateHomeAds(req, res, next) {
    try {
      const { enabled, items } = req.body;
      const data = await appConfigService.updateHomeAds(
        { enabled, items },
        req.user?._id
      );
      res.json({
        success: true,
        message: "Home ads configuration updated successfully.",
        data,
      });
    } catch (error) {
      next(error);
    }
  }
}

module.exports = new AppConfigController();
