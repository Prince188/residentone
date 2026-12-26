const authService = require("./auth.service");
const { config } = require("../../config");

const ACCESS_COOKIE_NAME = "accessToken";
const REFRESH_COOKIE_NAME = "refreshToken";

function setAuthCookies(res, { accessToken, refreshToken }) {
  const baseOptions = {
    httpOnly: true,
    secure: Boolean(config.cookies?.secure),
    sameSite: config.cookies?.sameSite || "lax",
    path: "/",
  };
  if (accessToken) {
    res.cookie(ACCESS_COOKIE_NAME, accessToken, {
      ...baseOptions,
      maxAge: 15 * 60 * 1000, // 15m
    });
  }
  if (refreshToken) {
    res.cookie(REFRESH_COOKIE_NAME, refreshToken, {
      ...baseOptions,
      maxAge: 7 * 24 * 60 * 60 * 1000, // 7d
    });
  }
}

function clearAuthCookies(res) {
  const baseOptions = {
    httpOnly: true,
    secure: Boolean(config.cookies?.secure),
    sameSite: config.cookies?.sameSite || "lax",
    path: "/",
  };
  res.clearCookie(ACCESS_COOKIE_NAME, baseOptions);
  res.clearCookie(REFRESH_COOKIE_NAME, baseOptions);
}

class AuthController {
  async register(req, res, next) {
    try {
      const result = await authService.register(req.body);
      setAuthCookies(res, result);
      res.status(201).json({ success: true, data: result });
    } catch (error) {
      next(error);
    }
  }

  async login(req, res, next) {
    try {
      const { identifier, password } = req.body;
      const result = await authService.login(identifier, password);
      setAuthCookies(res, result);
      res.json({ success: true, data: result });
    } catch (error) {
      next(error);
    }
  }

  async refresh(req, res, next) {
    try {
      const refreshToken = req.body?.refreshToken || req.cookies?.[REFRESH_COOKIE_NAME];
      const tokens = await authService.refreshTokens(refreshToken);
      setAuthCookies(res, tokens);
      res.json({ success: true, data: tokens });
    } catch (error) {
      next(error);
    }
  }

  async logout(req, res) {
    const refreshToken = req.body?.refreshToken || req.cookies?.[REFRESH_COOKIE_NAME];
    await authService.revokeRefreshToken(refreshToken).catch(() => {});
    clearAuthCookies(res);
    res.json({ success: true, message: "Logged out successfully" });
  }

  async logoutAll(req, res, next) {
    try {
      await authService.revokeAllSessions(req.userId);
      clearAuthCookies(res);
      res.json({ success: true, message: "Signed out of all devices successfully" });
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
      setAuthCookies(res, result);
      res.json({ success: true, data: result });
    } catch (error) {
      next(error);
    }
  }
}

module.exports = new AuthController();
