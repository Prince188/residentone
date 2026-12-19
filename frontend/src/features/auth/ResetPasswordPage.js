/**
 * ResetPasswordPage
 *
 * Landing page for emailed password reset links (`/reset-password?token=...`).
 * Verifies the token on mount before presenting the new-password form, and provides
 * deep links back into the ResidentOne mobile app (`residentone://`).
 *
 * API usage:
 * - GET `/auth/forgot-password/verify-link` with `{ params: { token } }`
 * - POST `/auth/forgot-password/reset-link` with `{ token, newPassword }`
 *
 * User flows:
 * - Checking state: spinner while validating the query-string token.
 * - Error state: explains missing/expired/invalid link with a CTA to `/forgot-password`.
 * - Form state: validates minimum 8-character password and exact confirmation match.
 * - Success state: confirms update with links to `/login` and the mobile app.
 */
import { useState, useEffect } from "react";
import { Link, useSearchParams } from "react-router-dom";
import api from "../../lib/api";
import SEO from "../../components/SEO";

export default function ResetPasswordPage() {
  const [searchParams] = useSearchParams();
  const token = String(searchParams.get("token") || "").trim();

  const [checking, setChecking] = useState(true);
  const [linkInfo, setLinkInfo] = useState(null); // { valid, maskedEmail, name }
  const [linkError, setLinkError] = useState("");

  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showNew, setShowNew] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState("");
  const [success, setSuccess] = useState(false);

  // Verify the reset token on mount; uses an `active` flag to avoid setting state after unmount.
  useEffect(() => {
    let active = true;
    async function verify() {
      if (!token) {
        setLinkError("Password reset link is missing or incomplete.");
        setChecking(false);
        return;
      }
      try {
        const res = await api.get("/auth/forgot-password/verify-link", {
          params: { token },
        });
        if (!active) return;
        setLinkInfo(res.data?.data || { valid: true });
      } catch (err) {
        if (!active) return;
        setLinkError(
          err.response?.data?.error?.message ||
            err.response?.data?.message ||
            "This password reset link is invalid or has expired."
        );
      } finally {
        if (active) setChecking(false);
      }
    }
    verify();
    return () => {
      active = false;
    };
  }, [token]);

  // Validate new password length (min 8) and confirmation match before submitting the reset token.
  const handleReset = async (e) => {
    e.preventDefault();
    setSubmitError("");

    if (newPassword.length < 8) {
      setSubmitError("Password must be at least 8 characters long.");
      return;
    }
    if (newPassword !== confirmPassword) {
      setSubmitError("Passwords do not match. Please enter the same password twice.");
      return;
    }

    setSubmitting(true);
    try {
      await api.post("/auth/forgot-password/reset-link", {
        token,
        newPassword,
      });
      setSuccess(true);
    } catch (err) {
      setSubmitError(
        err.response?.data?.error?.message ||
          err.response?.data?.message ||
          "Could not update password. Please request a new reset link."
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="w-full bg-surface-container-lowest pt-20 md:pt-28 pb-16 px-4 min-h-screen flex items-center justify-center">
      <SEO
        title="Set New Password"
        description="Set a new password for your ResidentOne account."
        canonicalPath="/reset-password"
      />

      <div className="w-full max-w-[460px]">
        <div className="bg-white border border-outline-variant/30 rounded-[28px] shadow-[0_24px_64px_-24px_rgba(0,23,75,0.18),0_12px_32px_-16px_rgba(0,23,75,0.08)] overflow-hidden">
          <div className="h-1 w-full bg-gradient-to-r from-primary via-primary to-tertiary" />

          <div className="p-7 sm:p-8">
            {/* Four mutually exclusive views: verifying, invalid link, updated, or reset form */}
            {checking ? (
              <div className="py-10 text-center space-y-3">
                <div className="w-8 h-8 border-2 border-primary/25 border-t-primary rounded-full animate-spin mx-auto" />
                <p className="text-sm font-medium text-on-surface-variant">
                  Verifying your reset link...
                </p>
              </div>
            ) : linkError ? (
              /* Invalid, missing, or expired reset token view */
              <div className="text-center py-3">
                <div className="w-12 h-12 rounded-2xl bg-error-container border border-error/20 flex items-center justify-center mx-auto mb-4">
                  <span className="material-symbols-outlined text-error text-[26px]">link_off</span>
                </div>
                <h1 className="text-[22px] font-bold text-on-surface">Reset link expired</h1>
                <p className="text-sm text-on-surface-variant mt-2 leading-relaxed">{linkError}</p>
                <div className="mt-6 space-y-3">
                  <Link
                    to="/forgot-password"
                    className="w-full inline-flex items-center justify-center gap-2 bg-primary hover:bg-primary-container text-white font-semibold py-3.5 rounded-xl transition-all text-sm"
                  >
                    Request New Reset Link
                  </Link>
                  <div>
                    <Link to="/login" className="text-xs font-semibold text-primary hover:underline">
                      Back to Sign In
                    </Link>
                  </div>
                </div>
              </div>
            ) : success ? (
              /* Password updated confirmation with web sign-in and mobile deep link */
              <div className="text-center py-3">
                <div className="w-12 h-12 rounded-2xl bg-emerald-50 border border-emerald-200 flex items-center justify-center mx-auto mb-4">
                  <span className="material-symbols-outlined text-emerald-700 text-[26px]">
                    check_circle
                  </span>
                </div>
                <h1 className="text-[22px] font-bold text-on-surface">Password Updated</h1>
                <p className="text-sm text-on-surface-variant mt-2 leading-relaxed">
                  Your password has been changed successfully. You can now sign in on the web or mobile app with your new password.
                </p>
                <div className="mt-6 space-y-3">
                  <Link
                    to="/login"
                    className="w-full inline-flex items-center justify-center gap-2 bg-primary hover:bg-primary-container text-white font-semibold py-3.5 rounded-xl transition-all text-sm"
                  >
                    Sign In Now
                  </Link>
                  <a
                    href="residentone://login"
                    className="w-full inline-flex items-center justify-center gap-2 bg-surface-container-low hover:bg-surface-container border border-outline-variant/40 text-on-surface font-semibold py-3 rounded-xl transition-all text-xs"
                  >
                    Open ResidentOne App
                  </a>
                </div>
              </div>
            ) : (
              /* Valid token state: new password entry form with show/hide toggles */
              <>
                <div className="w-12 h-12 rounded-2xl bg-emerald-50 border border-emerald-200 flex items-center justify-center mb-5">
                  <span className="material-symbols-outlined text-primary text-[24px]">
                    password
                  </span>
                </div>
                <h1 className="text-[24px] font-bold tracking-tight text-on-surface leading-tight">
                  Set new password
                </h1>
                <p className="text-on-surface-variant text-sm mt-2 leading-relaxed">
                  {linkInfo?.name ? `Hi ${linkInfo.name}, choose` : "Choose"} a strong password for{" "}
                  <span className="font-semibold text-on-surface">
                    {linkInfo?.maskedEmail || "your account"}
                  </span>
                  .
                </p>

                {submitError && (
                  <div className="mt-5 bg-error-container border border-error/15 rounded-2xl px-4 py-3.5 flex gap-3">
                    <span className="material-symbols-outlined text-error text-[18px] shrink-0 mt-0.5">
                      error
                    </span>
                    <p className="text-on-error-container text-sm leading-snug break-words">
                      {submitError}
                    </p>
                  </div>
                )}

                <form onSubmit={handleReset} className="mt-6 space-y-4" noValidate>
                  <div>
                    <label
                      htmlFor="new-password"
                      className="block text-xs font-semibold tracking-widest uppercase text-on-surface-variant mb-2"
                    >
                      New Password
                    </label>
                    <div className="relative">
                      <span className="material-symbols-outlined absolute left-3.5 top-1/2 -translate-y-1/2 text-on-surface-variant/50 text-[20px] pointer-events-none">
                        lock
                      </span>
                      <input
                        id="new-password"
                        type={showNew ? "text" : "password"}
                        autoComplete="new-password"
                        placeholder="Minimum 8 characters"
                        value={newPassword}
                        onChange={(e) => {
                          setNewPassword(e.target.value);
                          if (submitError) setSubmitError("");
                        }}
                        required
                        className="w-full bg-surface-container-low border border-outline-variant/40 rounded-xl pl-11 pr-11 py-3.5 text-[15px] text-on-surface focus:outline-none focus:bg-white focus:border-primary focus:ring-4 focus:ring-primary/10 transition-all"
                      />
                      <button
                        type="button"
                        onClick={() => setShowNew((s) => !s)}
                        className="absolute right-2 top-1/2 -translate-y-1/2 w-8 h-8 flex items-center justify-center rounded-lg hover:bg-surface-container text-on-surface-variant"
                      >
                        <span className="material-symbols-outlined text-[20px]">
                          {showNew ? "visibility_off" : "visibility"}
                        </span>
                      </button>
                    </div>
                  </div>

                  <div>
                    <label
                      htmlFor="confirm-password"
                      className="block text-xs font-semibold tracking-widest uppercase text-on-surface-variant mb-2"
                    >
                      Confirm Password
                    </label>
                    <div className="relative">
                      <span className="material-symbols-outlined absolute left-3.5 top-1/2 -translate-y-1/2 text-on-surface-variant/50 text-[20px] pointer-events-none">
                        lock_check
                      </span>
                      <input
                        id="confirm-password"
                        type={showConfirm ? "text" : "password"}
                        autoComplete="new-password"
                        placeholder="Re-enter password"
                        value={confirmPassword}
                        onChange={(e) => {
                          setConfirmPassword(e.target.value);
                          if (submitError) setSubmitError("");
                        }}
                        required
                        className="w-full bg-surface-container-low border border-outline-variant/40 rounded-xl pl-11 pr-11 py-3.5 text-[15px] text-on-surface focus:outline-none focus:bg-white focus:border-primary focus:ring-4 focus:ring-primary/10 transition-all"
                      />
                      <button
                        type="button"
                        onClick={() => setShowConfirm((s) => !s)}
                        className="absolute right-2 top-1/2 -translate-y-1/2 w-8 h-8 flex items-center justify-center rounded-lg hover:bg-surface-container text-on-surface-variant"
                      >
                        <span className="material-symbols-outlined text-[20px]">
                          {showConfirm ? "visibility_off" : "visibility"}
                        </span>
                      </button>
                    </div>
                  </div>

                  <button
                    type="submit"
                    disabled={submitting}
                    className="w-full bg-primary hover:bg-primary-container disabled:bg-primary/60 text-white font-semibold py-3.5 rounded-xl shadow-[0_10px_24px_-10px_rgba(19,74,54,0.5)] transition-all flex items-center justify-center gap-2 text-[15px] mt-2"
                  >
                    {submitting ? (
                      <>
                        <span className="w-5 h-5 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                        Updating Password...
                      </>
                    ) : (
                      <>
                        Update Password
                        <span className="material-symbols-outlined text-[18px]">check</span>
                      </>
                    )}
                  </button>
                </form>

                {/* Optional mobile deep link to finish resetting inside the native app */}
                {token ? (
                  <div className="mt-5 text-center">
                    <a
                      href={`residentone://reset-password?token=${encodeURIComponent(token)}`}
                      className="text-xs font-semibold text-primary hover:underline"
                    >
                      Prefer resetting inside the ResidentOne Mobile App? Open App
                    </a>
                  </div>
                ) : null}
              </>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
