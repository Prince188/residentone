import { useState } from "react";
import useAuthStore from "../stores/auth.store";

/**
 * Blocking full-screen modal that forces newly provisioned or default-credential users
 * to replace their temporary password before interacting with the rest of the app.
 *
 * Layout role:
 * - Mounted globally as an overlay (`z-[9999]`) so it covers both layout chrome and page content.
 * - Renders `null` unless the authenticated user record has `requiresPasswordChange` set to true.
 * - Intentionally omits backdrop click and Escape dismissal; the user must either set a valid
 *   password or sign out.
 *
 * Props: None (reads `user`, `setInitialPassword`, and `logout` directly from `useAuthStore`).
 * Consumers: App root / authenticated shell where forced password rotation is enforced.
 */
export default function ForceChangePasswordModal() {
  // Pull current user flag and auth store actions needed to persist the password or sign out.
  const user = useAuthStore((s) => s.user);
  const setInitialPassword = useAuthStore((s) => s.setInitialPassword);
  const logout = useAuthStore((s) => s.logout);

  // Controlled form values, per-field visibility toggles, inline validation error, and submit state.
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showNewPassword, setShowNewPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  // Only display if user is logged in and requires password change
  if (!user || !user.requiresPasswordChange) return null;

  // Validates trimmed password inputs client-side (non-empty, >= 6 chars, confirmation match,
  // and not equal to the user's phone number), then submits via the auth store.
  const handleSubmit = async (e) => {
    e.preventDefault();
    setError("");

    const pass = newPassword.trim();
    const conf = confirmPassword.trim();

    if (!pass) {
      setError("Please enter a new password.");
      return;
    }
    if (pass.length < 6) {
      setError("Password must be at least 6 characters long.");
      return;
    }
    if (pass !== conf) {
      setError("Passwords do not match. Please re-enter.");
      return;
    }

    // Block default-style passwords that reuse the user's own phone number (ignoring formatting).
    // Compares the trailing 10 digits so country code prefixes like "+91" cannot bypass the check.
    const cleanPhone = (user.phone || "").replace(/[^0-9]/g, "");
    const cleanPass = pass.replace(/[^0-9]/g, "");
    const isPhoneFormat = /^[0-9+\-\s()]+$/.test(pass);
    if (
      isPhoneFormat &&
      cleanPhone.length >= 10 &&
      cleanPass.length >= 10 &&
      cleanPhone.slice(-10) === cleanPass.slice(-10)
    ) {
      setError("New password cannot be your phone number. Please choose a different, secure password.");
      return;
    }

    // Submit the new password and surface backend validation/network error messages if the call fails.
    setLoading(true);
    try {
      await setInitialPassword(pass);
    } catch (err) {
      setError(
        err.response?.data?.error?.message ||
          err.response?.data?.message ||
          "Failed to set password. Please try again."
      );
    } finally {
      setLoading(false);
    }
  };

  // Controls the green checkmark indicator on the confirm-password field for immediate match feedback.
  const passwordsMatch = newPassword.length >= 6 && newPassword === confirmPassword;

  return (
    <div className="fixed inset-0 z-[9999] flex items-center justify-center bg-slate-900/80 backdrop-blur-sm p-4 animate-fade-in">
      <div className="w-full max-w-md bg-white rounded-3xl shadow-2xl border border-slate-100 overflow-hidden">
        {/* Modal hero header with security shield badge and context message */}
        <div className="bg-gradient-to-r from-emerald-500 to-teal-600 px-6 py-6 text-white text-center">
          <div className="mx-auto w-14 h-14 bg-white/20 rounded-2xl flex items-center justify-center backdrop-blur-md mb-3">
            <svg className="w-8 h-8 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M9 12l2 2 4-4m5.618-4.016A11.955 11.955 0 0112 2.944a11.955 11.955 0 01-8.618 3.04A12.02 12.02 0 003 9c0 5.591 3.824 10.29 9 11.622 5.176-1.332 9-6.03 9-11.622 0-1.042-.133-2.052-.382-3.016z" />
            </svg>
          </div>
          <h2 className="text-xl font-bold tracking-tight">Secure Your Account</h2>
          <p className="text-emerald-100 text-xs mt-1 max-w-xs mx-auto">
            You are currently using temporary default credentials. For your privacy, please set a personal password.
          </p>
        </div>

        {/* Password setup form: error alert, password/confirm fields with visibility toggles, and actions */}
        <form onSubmit={handleSubmit} className="p-6 space-y-4">
          {/* Inline validation or API error banner */}
          {error && (
            <div className="bg-rose-50 border border-rose-200 text-rose-700 text-xs rounded-xl p-3 flex items-start gap-2">
              <svg className="w-4 h-4 text-rose-500 shrink-0 mt-0.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M12 8v4m0 4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
              </svg>
              <span>{error}</span>
            </div>
          )}

          {/* New password input with show/hide toggle */}
          <div>
            <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1.5">
              New Password
            </label>
            <div className="relative">
              <input
                type={showNewPassword ? "text" : "password"}
                value={newPassword}
                onChange={(e) => {
                  setNewPassword(e.target.value);
                  setError("");
                }}
                placeholder="At least 6 characters"
                className="w-full px-3.5 py-2.5 text-sm bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-500 text-slate-800 pr-10"
                required
              />
              <button
                type="button"
                onClick={() => setShowNewPassword(!showNewPassword)}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600"
              >
                {showNewPassword ? (
                  <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M13.875 18.825A10.05 10.05 0 0112 19c-4.478 0-8.268-2.943-9.543-7a9.97 9.97 0 011.563-3.029m5.858.908a3 3 0 114.243 4.243M9.878 9.878l4.242 4.242M9.88 9.88l-3.29-3.29m7.532 7.532l3.29 3.29M3 3l18 18" />
                  </svg>
                ) : (
                  <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M2.458 12C3.732 7.943 7.523 5 12 5c4.478 0 8.268 2.943 9.542 7-1.274 4.057-5.064 7-9.542 7-4.477 0-8.268-2.943-9.542-7z" />
                  </svg>
                )}
              </button>
            </div>
          </div>

          {/* Confirmation password input with match checkmark and show/hide toggle */}
          <div>
            <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1.5">
              Confirm New Password
            </label>
            <div className="relative">
              <input
                type={showConfirmPassword ? "text" : "password"}
                value={confirmPassword}
                onChange={(e) => {
                  setConfirmPassword(e.target.value);
                  setError("");
                }}
                placeholder="Re-enter your password"
                className="w-full px-3.5 py-2.5 text-sm bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-500 text-slate-800 pr-10"
                required
              />
              <div className="absolute right-3 top-1/2 -translate-y-1/2 flex items-center gap-1.5">
                {passwordsMatch && (
                  <svg className="w-4 h-4 text-emerald-500" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M5 13l4 4L19 7" />
                  </svg>
                )}
                <button
                  type="button"
                  onClick={() => setShowConfirmPassword(!showConfirmPassword)}
                  className="text-slate-400 hover:text-slate-600"
                >
                  {showConfirmPassword ? (
                    <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M13.875 18.825A10.05 10.05 0 0112 19c-4.478 0-8.268-2.943-9.543-7a9.97 9.97 0 011.563-3.029m5.858.908a3 3 0 114.243 4.243M9.878 9.878l4.242 4.242M9.88 9.88l-3.29-3.29m7.532 7.532l3.29 3.29M3 3l18 18" />
                    </svg>
                  ) : (
                    <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M2.458 12C3.732 7.943 7.523 5 12 5c4.478 0 8.268 2.943 9.542 7-1.274 4.057-5.064 7-9.542 7-4.477 0-8.268-2.943-9.542-7z" />
                    </svg>
                  )}
                </button>
              </div>
            </div>
          </div>

          {/* Primary submit action and escape-hatch sign-out button */}
          <div className="pt-2 space-y-2">
            <button
              type="submit"
              disabled={loading}
              className="w-full py-3 px-4 bg-emerald-600 hover:bg-emerald-700 active:bg-emerald-800 text-white font-bold rounded-xl transition duration-150 shadow-lg shadow-emerald-600/25 disabled:opacity-50 flex items-center justify-center gap-2 text-sm"
            >
              {loading ? (
                <>
                  <svg className="animate-spin h-4 w-4 text-white" fill="none" viewBox="0 0 24 24">
                    <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                    <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
                  </svg>
                  <span>Securing Account...</span>
                </>
              ) : (
                <span>Save & Secure Account</span>
              )}
            </button>

            <button
              type="button"
              onClick={logout}
              disabled={loading}
              className="w-full py-2 text-xs font-semibold text-slate-400 hover:text-slate-600 transition"
            >
              Sign Out Instead
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
