const authService = require("./auth.service");

class AuthController {
  async register(req, res, next) {
    try {
      const result = await authService.register(req.body);
      res.status(201).json({ success: true, data: result });
    } catch (error) {
      next(error);
    }
  }

  async login(req, res, next) {
    try {
      const { identifier, password } = req.body;
      const result = await authService.login(identifier, password);
      res.json({ success: true, data: result });
    } catch (error) {
      next(error);
    }
  }

  async refresh(req, res, next) {
    try {
      const { refreshToken } = req.body;
      const tokens = await authService.refreshTokens(refreshToken);
      res.json({ success: true, data: tokens });
    } catch (error) {
      next(error);
    }
  }

  async sendForgotOtp(req, res, next) {
    try {
      const { identifier } = req.body;
      const result = await authService.sendForgotOtp(identifier);
      res.json({ success: true, data: result });
    } catch (error) {
      next(error);
    }
  }

  async verifyForgotOtp(req, res, next) {
    try {
      const { identifier, otp } = req.body;
      const result = await authService.verifyForgotOtp(identifier, otp);
      res.json({ success: true, data: result });
    } catch (error) {
      next(error);
    }
  }

  async resetPassword(req, res, next) {
    try {
      const { resetToken, firebaseToken, identifier, newPassword } = req.body;
      const result = await authService.resetPasswordWithToken({
        resetToken,
        firebaseToken,
        identifier,
        newPassword,
      });
      res.json({ success: true, data: result });
    } catch (error) {
      next(error);
    }
  }

  async sendForgotPasswordLink(req, res, next) {
    try {
      const { phone, identifier } = req.body;
      const result = await authService.sendForgotPasswordLink(phone || identifier);
      res.json({ success: true, data: result });
    } catch (error) {
      next(error);
    }
  }

  async verifyForgotPasswordLink(req, res, next) {
    try {
      const token = req.query?.token || req.body?.token;
      const result = await authService.verifyForgotPasswordLink(token);
      res.json({ success: true, data: result });
    } catch (error) {
      next(error);
    }
  }

  async resetPasswordWithEmailLink(req, res, next) {
    try {
      const { token, newPassword } = req.body;
      const result = await authService.resetPasswordWithEmailLink({ token, newPassword });
      res.json({ success: true, data: result });
    } catch (error) {
      next(error);
    }
  }

  async forgotPassword(req, res, next) {
    try {
      const { identifier, newPassword } = req.body;
      const result = await authService.forgotPassword(identifier, newPassword);
      res.json({ success: true, data: result });
    } catch (error) {
      next(error);
    }
  }

  async setInitialPassword(req, res, next) {
    try {
      const { newPassword } = req.body;
      const result = await authService.setInitialPassword(req.userId, newPassword);
      res.json({ success: true, data: result });
    } catch (error) {
      next(error);
    }
  }
}

module.exports = new AuthController();
