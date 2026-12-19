/**
 * ForgotPasswordPage
 *
 * Allows a ResidentOne user to request a password reset link by entering their
 * registered 10-digit Indian (+91) mobile number. The backend emails a
 * time-limited reset link to the email address linked to that phone number.
 *
 * API usage:
 * - POST `/auth/forgot-password/send-link` with `{ phone }`
 *
 * User flows:
 * - Pre-fills up to 10 trailing digits if navigated from LoginPage with `location.state.phone`.
 * - Enforces a 45-second resend cooldown timer after each successful send.
 * - Toggles between the phone entry form and the email-sent confirmation view.
 */
import { useState, useEffect } from "react";
import { Link, useLocation } from "react-router-dom";
import api from "../../lib/api";
import SEO from "../../components/SEO";

export default function ForgotPasswordPage() {
  const location = useLocation();
  // Seed the input with the last 10 numeric digits passed via route state (e.g., from LoginPage).
  const initialDigits = String(location.state?.phone || "").replace(/\D/g, "").slice(-10);

  const [phone, setPhone] = useState(initialDigits);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [sentInfo, setSentInfo] = useState(null); // { maskedEmail, expiresInMinutes, message }
  const [cooldown, setCooldown] = useState(0);

  // Tick down the resend cooldown once per second until it reaches zero.
  useEffect(() => {
    if (cooldown <= 0) return;
    const t = setTimeout(() => setCooldown((c) => Math.max(0, c - 1)), 1000);
    return () => clearTimeout(t);
  }, [cooldown]);

  // Validates the 10-digit phone number and requests a reset link email from the API.
  // Also reused by the "Resend Reset Link" button on the confirmation state.
  const sendResetLink = async (e) => {
    if (e?.preventDefault) e.preventDefault();
    setError("");
    const digits = phone.replace(/\D/g, "");
    if (digits.length < 10) {
      setError("Please enter your registered 10-digit mobile number.");
      return;
    }

    setLoading(true);
    try {
      const res = await api.post("/auth/forgot-password/send-link", {
        phone: digits.slice(-10),
      });
      const data = res.data?.data || {};
      setSentInfo({
        maskedEmail: data.maskedEmail || "your linked email",
        expiresInMinutes: data.expiresInMinutes || 15,
        message: data.message,
      });
      setCooldown(45);
    } catch (err) {
      setError(
        err.response?.data?.error?.message ||
          err.response?.data?.message ||
          "Could not send password reset link. Please try again."
      );
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="w-full bg-surface-container-lowest pt-20 md:pt-28 pb-16 px-4 min-h-screen flex items-center justify-center">
      <SEO
        title="Forgot Password"
        description="Reset your ResidentOne account password using the email linked to your registered mobile number."
        canonicalPath="/forgot-password"
      />

      <div className="w-full max-w-[460px]">
        <div className="bg-white border border-outline-variant/30 rounded-[28px] shadow-[0_24px_64px_-24px_rgba(0,23,75,0.18),0_12px_32px_-16px_rgba(0,23,75,0.08)] overflow-hidden">
          <div className="h-1 w-full bg-gradient-to-r from-primary via-primary to-tertiary" />

          <div className="p-7 sm:p-8">
            <div className="w-12 h-12 rounded-2xl bg-emerald-50 border border-emerald-200 flex items-center justify-center mb-5">
              <span className="material-symbols-outlined text-primary text-[24px]">
                {sentInfo ? "mark_email_read" : "lock_reset"}
              </span>
            </div>

            {/* Conditional card content: mobile entry form vs. confirmation instructions */}
            {!sentInfo ? (
              <>
                <h1 className="text-[24px] sm:text-[26px] font-bold tracking-tight text-on-surface leading-tight">
                  Forgot password?
                </h1>
                <p className="text-on-surface-variant text-sm mt-2 leading-relaxed">
                  Enter your registered mobile number. We&apos;ll send a secure reset link to the email address linked to your account.
                </p>

                {error && (
                  <div className="mt-5 bg-error-container border border-error/15 rounded-2xl px-4 py-3.5 flex gap-3">
                    <span className="material-symbols-outlined text-error text-[18px] shrink-0 mt-0.5">
                      error
                    </span>
                    <p className="text-on-error-container text-sm leading-snug break-words">{error}</p>
                  </div>
                )}

                <form onSubmit={sendResetLink} className="mt-6 space-y-5" noValidate>
                  <div>
                    <label
                      htmlFor="forgot-phone"
                      className="block text-xs font-semibold tracking-widest uppercase text-on-surface-variant mb-2"
                    >
                      Registered Mobile Number
                    </label>
                    <div className="flex items-center gap-2.5">
                      <div className="bg-surface-container-low border border-outline-variant/40 rounded-xl px-3.5 py-3.5 text-sm font-semibold text-on-surface shrink-0">
                        🇮🇳 +91
                      </div>
                      <div className="relative flex-1 group">
                        <span className="material-symbols-outlined absolute left-3.5 top-1/2 -translate-y-1/2 text-on-surface-variant/50 group-focus-within:text-primary transition-colors text-[20px] pointer-events-none">
                          smartphone
                        </span>
                        <input
                          id="forgot-phone"
                          type="tel"
                          inputMode="numeric"
                          maxLength={10}
                          placeholder="Enter your number"
                          value={phone}
                          onChange={(e) => {
                            setPhone(e.target.value.replace(/\D/g, "").slice(0, 10));
                            if (error) setError("");
                          }}
                          required
                          className="w-full bg-surface-container-low border border-outline-variant/40 rounded-xl pl-11 pr-4 py-3.5 text-[15px] text-on-surface placeholder:text-on-surface-variant/50 focus:outline-none focus:bg-white focus:border-primary focus:ring-4 focus:ring-primary/10 transition-all"
                        />
                      </div>
                    </div>
                  </div>

                  <button
                    type="submit"
                    disabled={loading}
                    className="w-full bg-primary hover:bg-primary-container disabled:bg-primary/60 disabled:cursor-not-allowed text-white font-semibold py-3.5 rounded-xl shadow-[0_10px_24px_-10px_rgba(19,74,54,0.5)] transition-all flex items-center justify-center gap-2 text-[15px]"
                  >
                    {loading ? (
                      <>
                        <span className="w-5 h-5 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                        Sending Reset Link...
                      </>
                    ) : (
                      <>
                        Send Reset Link
                        <span className="material-symbols-outlined text-[18px]">send</span>
                      </>
                    )}
                  </button>
                </form>
              </>
            ) : (
              /* Email-sent confirmation state with masked recipient, expiry notice, and resend controls */
              <>
                <h1 className="text-[24px] font-bold tracking-tight text-on-surface leading-tight">
                  Check your email
                </h1>
                <p className="text-on-surface-variant text-sm mt-2.5 leading-relaxed">
                  We&apos;ve sent a password reset link to{" "}
                  <span className="font-bold text-on-surface">{sentInfo.maskedEmail}</span>.
                </p>

                <div className="mt-5 bg-emerald-50 border border-emerald-200 rounded-2xl p-4 space-y-2 text-xs text-emerald-900">
                  <div className="flex items-center gap-2 font-semibold">
                    <span className="material-symbols-outlined text-[16px] text-emerald-700">schedule</span>
                    Link expires in {sentInfo.expiresInMinutes} minutes
                  </div>
                  <p className="text-emerald-800/90 leading-relaxed">
                    Open the email and click the <strong>Reset Password</strong> button. If you don&apos;t see it within a minute, check your Spam or Promotions folder.
                  </p>
                </div>

                {error && (
                  <div className="mt-4 bg-error-container border border-error/15 rounded-xl px-4 py-3 text-sm text-on-error-container">
                    {error}
                  </div>
                )}

                <div className="mt-6 space-y-3">
                  <button
                    type="button"
                    disabled={loading || cooldown > 0}
                    onClick={sendResetLink}
                    className="w-full bg-surface-container-low hover:bg-surface-container border border-outline-variant/40 disabled:opacity-60 text-on-surface font-semibold py-3 rounded-xl transition-all text-sm"
                  >
                    {loading
                      ? "Resending..."
                      : cooldown > 0
                      ? `Resend link in ${cooldown}s`
                      : "Resend Reset Link"}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setSentInfo(null);
                      setError("");
                    }}
                    className="w-full text-xs font-semibold text-primary hover:underline py-1"
                  >
                    Use a different mobile number
                  </button>
                </div>
              </>
            )}

            {/* Footer link back to sign in */}
            <div className="mt-6 pt-5 border-t border-outline-variant/20 text-center">
              <Link
                to="/login"
                className="inline-flex items-center gap-1.5 text-sm font-semibold text-primary hover:underline underline-offset-4"
              >
                <span className="material-symbols-outlined text-[16px]">arrow_back</span>
                Back to Sign In
              </Link>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
