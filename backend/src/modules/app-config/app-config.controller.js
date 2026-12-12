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
      const { enabled, text, author } = req.body;
      const data = await appConfigService.updateDailyThought(
        { enabled, text, author },
        req.user?._id
      );
      res.json({
        success: true,
        message: "Daily Hindi thought updated successfully.",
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
