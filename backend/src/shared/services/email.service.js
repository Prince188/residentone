const { Resend } = require("resend");
const { config } = require("../../config");
const logger = require("../../config/logger");
const { AppError } = require("../utils/errors");

function escapeHtml(str) {
  return String(str || "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

class EmailService {
  getClient() {
    if (!config.resend?.apiKey) {
      throw new AppError(
        "Email delivery service is not configured. Please contact support.",
        503
      );
    }
    if (!this._client || this._apiKey !== config.resend.apiKey) {
      this._apiKey = config.resend.apiKey;
      this._client = new Resend(this._apiKey);
    }
    return this._client;
  }

  async sendPasswordResetEmail({ toEmail, name, resetUrl, expiresMinutes = 15 }) {
    const resend = this.getClient();
    const safeName = escapeHtml(name || "Resident");
    const safeUrl = escapeHtml(resetUrl);
    const fromEmail = config.resend.fromEmail;

    const html = `
<!DOCTYPE html>
<html>
  <head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <title>Reset Your ResidentOne Password</title>
  </head>
  <body style="margin:0;padding:0;background-color:#EEF5F1;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;color:#0F241D;">
    <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="padding:32px 16px;">
      <tr>
        <td align="center">
          <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width:540px;background-color:#FFFFFF;border-radius:20px;border:1px solid #D1E7DD;overflow:hidden;">
            <tr>
              <td style="background:linear-gradient(135deg,#004730,#006948);padding:26px 28px;text-align:left;">
                <div style="font-size:12px;font-weight:700;letter-spacing:1.5px;text-transform:uppercase;color:#A7F3D0;">RESIDENTONE SECURITY</div>
                <h1 style="margin:8px 0 0;font-size:22px;font-weight:800;color:#FFFFFF;line-height:1.25;">Reset Your Password</h1>
              </td>
            </tr>
            <tr>
              <td style="padding:28px;">
                <p style="margin:0 0 14px;font-size:15px;line-height:1.6;color:#1E293B;">
                  Hi <strong>${safeName}</strong>,
                </p>
                <p style="margin:0 0 22px;font-size:15px;line-height:1.6;color:#334155;">
                  We received a request to reset the password for your ResidentOne account. Click the button below to choose a new password.
                </p>
                <table role="presentation" cellspacing="0" cellpadding="0" style="margin:0 0 24px;">
                  <tr>
                    <td align="center" style="border-radius:12px;background-color:#006948;">
                      <a href="${safeUrl}" target="_blank" style="display:inline-block;padding:14px 28px;font-size:15px;font-weight:700;color:#FFFFFF;text-decoration:none;border-radius:12px;">
                        Reset Password
                      </a>
                    </td>
                  </tr>
                </table>
                <div style="background-color:#F8FAFC;border:1px solid #E2E8F0;border-radius:12px;padding:14px 16px;margin-bottom:20px;">
                  <div style="font-size:12px;font-weight:700;color:#475569;margin-bottom:6px;">
                    This link expires in ${expiresMinutes} minutes and can only be used once.
                  </div>
                  <div style="font-size:12px;color:#64748B;line-height:1.5;word-break:break-all;">
                    If the button does not work, copy and paste this link into your browser:<br />
                    <a href="${safeUrl}" style="color:#006948;text-decoration:underline;">${safeUrl}</a>
                  </div>
                </div>
                <p style="margin:0;font-size:13px;line-height:1.55;color:#64748B;">
                  If you did not request a password reset, you can safely ignore this email—your current password will remain unchanged.
                </p>
              </td>
            </tr>
            <tr>
              <td style="background-color:#F8FAFC;border-top:1px solid #E2E8F0;padding:16px 28px;font-size:12px;color:#64748B;text-align:center;">
                ResidentOne Society Management Platform
              </td>
            </tr>
          </table>
        </td>
      </tr>
    </table>
  </body>
</html>`.trim();

    const text = [
      `Hi ${name || "Resident"},`,
      "",
      "We received a request to reset your ResidentOne password.",
      `Open this link within ${expiresMinutes} minutes to set a new password:`,
      resetUrl,
      "",
      "If you did not request this, you can safely ignore this email.",
    ].join("\n");

    const payload = {
      from: fromEmail,
      to: [toEmail],
      subject: "Reset Your ResidentOne Password",
      html,
      text,
    };
    if (config.resend.replyTo) {
      payload.replyTo = config.resend.replyTo;
    }

    let response = await resend.emails.send(payload);
    if (
      response?.error &&
      !String(fromEmail).toLowerCase().includes("@resend.dev") &&
      /domain is not verified|gmail\.com/i.test(String(response.error.message || ""))
    ) {
      logger.warn(
        { fromEmail, reason: response.error.message },
        "Primary sender domain unverified in Resend; retrying with onboarding@resend.dev"
      );
      response = await resend.emails.send({
        ...payload,
        from: "ResidentOne <onboarding@resend.dev>",
      });
    }

    if (response?.error) {
      const msg = response.error.message || "Failed to send password reset email.";
      logger.error({ resendError: response.error, toEmail, fromEmail }, "Resend password reset email failed");
      throw new AppError(
        `Email service error: ${msg}`,
        response.error.statusCode && response.error.statusCode >= 400 && response.error.statusCode < 500
          ? 400
          : 502
      );
    }

    logger.info({ emailId: response?.data?.id, toEmail }, "Password reset link sent via Resend");
    return response?.data;
  }
}

module.exports = new EmailService();
