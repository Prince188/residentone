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

  const fieldClass =
    "w-full rounded-md border border-black/[0.12] bg-white py-3 pl-10 pr-11 text-sm text-on-surface placeholder:text-on-surface-variant/50 transition-colors focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/15";
  const labelClass =
    "mb-2 block text-[11px] font-semibold uppercase tracking-[0.14em] text-on-surface-variant";

  return (
    <div className="flex min-h-[calc(100vh-67px)] w-full items-center justify-center bg-[#f4f6f5] px-4 py-12 sm:py-16">
      <SEO
        title="Set New Password"
        description="Set a new password for your ResidentOne account."
        canonicalPath="/reset-password"
      />

      <div className="w-full max-w-[440px]">
        <div className="border border-black/[0.10] bg-white">
          <div className="p-6 sm:p-8">
            {/* Four mutually exclusive views: verifying, invalid link, updated, or reset form */}
            {checking ? (
              <div className="space-y-3 py-10 text-center">
                <div className="mx-auto h-8 w-8 animate-spin rounded-full border-2 border-primary/25 border-t-primary" />
                <p className="text-sm font-medium text-on-surface-variant">
                  Verifying your reset link...
                </p>
              </div>
            ) : linkError ? (
              /* Invalid, missing, or expired reset token view */
              <div className="py-3 text-center">
                <div className="mx-auto mb-4 flex h-11 w-11 items-center justify-center border border-error/25 bg-error-container">
                  <span className="material-symbols-outlined text-[24px] text-error">link_off</span>
                </div>
                <h1 className="font-display text-2xl font-bold tracking-tight text-on-surface">Reset link expired</h1>
                <p className="mt-2 text-sm leading-relaxed text-on-surface-variant">{linkError}</p>
                <div className="mt-6 space-y-3">
                  <Link
                    to="/forgot-password"
                    className="inline-flex w-full items-center justify-center gap-2 rounded bg-primary py-3 text-sm font-semibold text-white transition-colors hover:bg-primary-hover"
                  >
                    Request new reset link
                  </Link>
                  <div className="border-t border-black/[0.08] pt-4">
                    <Link to="/login" className="text-xs font-semibold text-primary hover:underline">
                      Back to sign in
                    </Link>
                  </div>
                </div>
              </div>
            ) : success ? (
              /* Password updated confirmation with web sign-in and mobile deep link */
              <div className="py-3 text-center">
                <div className="mx-auto mb-4 flex h-11 w-11 items-center justify-center border border-primary/20 bg-surface-container-low">
                  <span className="material-symbols-outlined text-[24px] text-primary">check_circle</span>
                </div>
                <h1 className="font-display text-2xl font-bold tracking-tight text-on-surface">Password updated</h1>
                <p className="mt-2 text-sm leading-relaxed text-on-surface-variant">
                  Your password has been changed successfully. You can now sign in on the web or mobile app with your new password.
                </p>
                <div className="mt-6 space-y-3">
                  <Link
                    to="/login"
                    className="inline-flex w-full items-center justify-center gap-2 rounded bg-primary py-3 text-sm font-semibold text-white transition-colors hover:bg-primary-hover"
                  >
                    Sign in now
                  </Link>
                  <a
                    href="residentone://login"
                    className="inline-flex w-full items-center justify-center gap-2 rounded border border-black/[0.12] bg-white py-2.5 text-xs font-semibold text-on-surface transition-colors hover:bg-surface-container-low"
                  >
                    Open ResidentOne app
                  </a>
                </div>
              </div>
            ) : (
              /* Valid token state: new password entry form with show/hide toggles */
              <>
                <div className="mb-5 flex h-11 w-11 items-center justify-center border border-primary/20 bg-surface-container-low">
                  <span className="material-symbols-outlined text-[22px] text-primary">password</span>
                </div>
                <h1 className="font-display text-2xl font-bold tracking-tight text-on-surface">
                  Set new password
                </h1>
                <p className="mt-2 text-sm leading-relaxed text-on-surface-variant">
                  {linkInfo?.name ? `Hi ${linkInfo.name}, choose` : "Choose"} a strong password for{" "}
                  <span className="font-semibold text-on-surface">
                    {linkInfo?.maskedEmail || "your account"}
                  </span>
                  .
                </p>

                {submitError && (
                  <div className="mt-5 flex gap-3 border border-error/20 bg-error-container px-4 py-3.5">
                    <span className="material-symbols-outlined mt-0.5 shrink-0 text-[18px] text-error">error</span>
                    <p className="break-words text-sm leading-snug text-on-error-container">{submitError}</p>
                  </div>
                )}

                <form onSubmit={handleReset} className="mt-6 space-y-4" noValidate>
                  <div>
                    <label htmlFor="new-password" className={labelClass}>
                      New password
                    </label>
                    <div className="relative">
                      <span className="material-symbols-outlined pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-[19px] text-on-surface-variant/60">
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
                        className={fieldClass}
                      />
                      <button
                        type="button"
                        onClick={() => setShowNew((s) => !s)}
                        className="absolute right-2 top-1/2 flex h-8 w-8 -translate-y-1/2 items-center justify-center text-on-surface-variant transition-colors hover:text-primary"
                        aria-label={showNew ? "Hide password" : "Show password"}
                      >
                        <span className="material-symbols-outlined text-[20px]">
                          {showNew ? "visibility_off" : "visibility"}
                        </span>
                      </button>
                    </div>
                  </div>

                  <div>
                    <label htmlFor="confirm-password" className={labelClass}>
                      Confirm password
                    </label>
                    <div className="relative">
                      <span className="material-symbols-outlined pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-[19px] text-on-surface-variant/60">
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
                        className={fieldClass}
                      />
                      <button
                        type="button"
                        onClick={() => setShowConfirm((s) => !s)}
                        className="absolute right-2 top-1/2 flex h-8 w-8 -translate-y-1/2 items-center justify-center text-on-surface-variant transition-colors hover:text-primary"
                        aria-label={showConfirm ? "Hide password" : "Show password"}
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
                    className="mt-2 flex w-full items-center justify-center gap-2 rounded bg-primary py-3 text-sm font-semibold text-white transition-colors hover:bg-primary-hover disabled:cursor-not-allowed disabled:bg-primary/60"
                  >
                    {submitting ? (
                      <>
                        <span className="h-4 w-4 animate-spin rounded-full border-2 border-white/30 border-t-white" />
                        Updating password...
                      </>
                    ) : (
                      <>
                        Update password
                        <span className="material-symbols-outlined text-[18px]">check</span>
                      </>
                    )}
                  </button>
                </form>

                {/* Optional mobile deep link to finish resetting inside the native app */}
                {token ? (
                  <div className="mt-5 border-t border-black/[0.08] pt-4 text-center">
                    <a
                      href={`residentone://reset-password?token=${encodeURIComponent(token)}`}
                      className="text-xs font-semibold text-primary hover:underline"
                    >
                      Prefer resetting inside the ResidentOne app? Open app
                    </a>
                  </div>
                ) : null}
              </>
            )}
          </div>
        </div>
        <p className="mt-4 text-center text-[11px] leading-relaxed text-on-surface-variant/70">
          Password reset links expire after a short time and can only be used once.
          ResidentOne is a product of Inoverse Technologies.
        </p>
      </div>
    </div>
  );
}
