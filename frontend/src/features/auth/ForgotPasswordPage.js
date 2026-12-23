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
    <div className="flex min-h-[calc(100vh-67px)] w-full items-center justify-center bg-[#f4f6f5] px-4 py-12 sm:py-16">
      <SEO
        title="Forgot Password"
        description="Reset your ResidentOne account password using the email linked to your registered mobile number."
        canonicalPath="/forgot-password"
      />

      <div className="w-full max-w-[440px]">
        <div className="border border-black/[0.10] bg-white">
          <div className="p-6 sm:p-8">
            <div className="mb-5 flex h-11 w-11 items-center justify-center border border-primary/20 bg-surface-container-low">
              <span className="material-symbols-outlined text-[22px] text-primary">
                {sentInfo ? "mark_email_read" : "lock_reset"}
              </span>
            </div>

            {/* Conditional card content: mobile entry form vs. confirmation instructions */}
            {!sentInfo ? (
              <>
                <h1 className="font-display text-2xl font-bold tracking-tight text-on-surface">
                  Forgot password?
                </h1>
                <p className="mt-2 text-sm leading-relaxed text-on-surface-variant">
                  Enter your registered mobile number. We&apos;ll send a secure reset link to the email address linked to your account.
                </p>

                {error && (
                  <div className="mt-5 flex gap-3 border border-error/20 bg-error-container px-4 py-3.5">
                    <span className="material-symbols-outlined mt-0.5 shrink-0 text-[18px] text-error">error</span>
                    <p className="break-words text-sm leading-snug text-on-error-container">{error}</p>
                  </div>
                )}

                <form onSubmit={sendResetLink} className="mt-6 space-y-5" noValidate>
                  <div>
                    <label
                      htmlFor="forgot-phone"
                      className="mb-2 block text-[11px] font-semibold uppercase tracking-[0.14em] text-on-surface-variant"
                    >
                      Registered mobile number
                    </label>
                    <div className="flex items-center gap-2.5">
                      <div className="flex shrink-0 items-center gap-1.5 rounded-md border border-black/[0.12] bg-[#fbfcfb] px-3 py-3 text-sm font-semibold text-on-surface">
                        <span aria-hidden="true">🇮🇳</span> +91
                      </div>
                      <div className="group relative flex-1">
                        <span className="material-symbols-outlined pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-[19px] text-on-surface-variant/60 transition-colors group-focus-within:text-primary">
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
                          className="w-full rounded-md border border-black/[0.12] bg-white py-3 pl-10 pr-4 text-sm text-on-surface placeholder:text-on-surface-variant/50 transition-colors focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/15"
                        />
                      </div>
                    </div>
                  </div>

                  <button
                    type="submit"
                    disabled={loading}
                    className="flex w-full items-center justify-center gap-2 rounded bg-primary py-3 text-sm font-semibold text-white transition-colors hover:bg-primary-hover disabled:cursor-not-allowed disabled:bg-primary/60"
                  >
                    {loading ? (
                      <>
                        <span className="h-4 w-4 animate-spin rounded-full border-2 border-white/30 border-t-white" />
                        Sending reset link...
                      </>
                    ) : (
                      <>
                        Send reset link
                        <span className="material-symbols-outlined text-[18px]">send</span>
                      </>
                    )}
                  </button>
                </form>
              </>
            ) : (
              /* Email-sent confirmation state with masked recipient, expiry notice, and resend controls */
              <>
                <h1 className="font-display text-2xl font-bold tracking-tight text-on-surface">
                  Check your email
                </h1>
                <p className="mt-2 text-sm leading-relaxed text-on-surface-variant">
                  We&apos;ve sent a password reset link to{" "}
                  <span className="font-semibold text-on-surface">{sentInfo.maskedEmail}</span>.
                </p>

                <div className="mt-5 space-y-2 border-l-2 border-primary bg-surface-container-low p-4 text-xs text-on-surface">
                  <div className="flex items-center gap-2 font-semibold">
                    <span className="material-symbols-outlined text-[16px] text-primary">schedule</span>
                    Link expires in {sentInfo.expiresInMinutes} minutes
                  </div>
                  <p className="leading-relaxed text-on-surface-variant">
                    Open the email and click the <strong>Reset Password</strong> button. If you don&apos;t see it within a minute, check your Spam or Promotions folder.
                  </p>
                </div>

                {error && (
                  <div className="mt-4 border border-error/20 bg-error-container px-4 py-3 text-sm text-on-error-container">
                    {error}
                  </div>
                )}

                <div className="mt-6 space-y-3">
                  <button
                    type="button"
                    disabled={loading || cooldown > 0}
                    onClick={sendResetLink}
                    className="w-full rounded border border-black/[0.12] bg-white py-2.5 text-sm font-semibold text-on-surface transition-colors hover:bg-surface-container-low disabled:cursor-not-allowed disabled:opacity-60"
                  >
                    {loading
                      ? "Resending..."
                      : cooldown > 0
                      ? `Resend link in ${cooldown}s`
                      : "Resend reset link"}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setSentInfo(null);
                      setError("");
                    }}
                    className="w-full py-1 text-xs font-semibold text-primary hover:underline"
                  >
                    Use a different mobile number
                  </button>
                </div>
              </>
            )}

            {/* Footer link back to sign in */}
            <div className="mt-6 border-t border-black/[0.08] pt-5 text-center">
              <Link
                to="/login"
                className="inline-flex items-center gap-1.5 text-sm font-semibold text-primary hover:underline"
              >
                <span className="material-symbols-outlined text-[16px]">arrow_back</span>
                Back to sign in
              </Link>
            </div>
          </div>
        </div>
        <p className="mt-4 text-center text-[11px] leading-relaxed text-on-surface-variant/70">
          For security, reset links are sent only to the email linked to your registered mobile number.
          ResidentOne is a product of Inoverse Technologies.
        </p>
      </div>
    </div>
  );
}
