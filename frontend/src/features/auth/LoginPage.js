/**
 * LoginPage
 *
 * Member sign-in screen featuring a split desktop layout: an editorial brand/trust
 * panel on the left and the credential form card on the right.
 *
 * Store usage:
 * - `useAuthStore((state) => state.login)` authenticates with email or phone + password.
 *
 * User flows:
 * - Submits credentials and navigates to `/dashboard` on success.
 * - Surfaces API error messages in a dismissible inline alert banner.
 * - Links to `/forgot-password` (forwarding current input as `state.phone`) and `/register`.
 */
import { useState } from "react";
import { useNavigate, Link } from "react-router-dom";
import useAuthStore from "../../stores/auth.store";
import SEO from "../../components/SEO";
import CommunityIllustration from "../landing/CommunityIllustration";

const trustPoints = [
  {
    icon: "verified_user",
    title: "Bank-grade security",
    desc: "Encrypted connections & role-based access",
  },
  {
    icon: "bolt",
    title: "Lightning fast",
    desc: "Everyday society tasks done in a few taps",
  },
  {
    icon: "support_agent",
    title: "Human support",
    desc: "Average response time under 4 hours",
  },
];

const inputClass =
  "w-full rounded-md border border-black/[0.12] bg-white py-3 pl-10 pr-4 text-sm text-on-surface placeholder:text-on-surface-variant/50 transition-colors focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/15";

export default function LoginPage() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [remember, setRemember] = useState(true);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const login = useAuthStore((state) => state.login);
  const navigate = useNavigate();

  // Authenticate the user via auth store and redirect into the main dashboard.
  const handleSubmit = async (e) => {
    e.preventDefault();
    setError("");
    setLoading(true);
    try {
      await login(email, password);
      navigate("/dashboard");
    } catch (err) {
      setError(err.response?.data?.error?.message || "Invalid credentials. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="w-full bg-white">
      <SEO
        title="Member Sign In"
        description="Sign in to your ResidentOne account to manage society dues, approve visitors, lodge complaints, and view notices."
        canonicalPath="/login"
      />
      <div className="mx-auto grid min-h-[calc(100vh-67px)] w-full max-w-container grid-cols-1 lg:grid-cols-12">
        {/* Left — editorial panel with hand-drawn community scene */}
        <aside className="relative hidden flex-col overflow-hidden border-r border-black/[0.08] bg-[#f4f6f5] px-10 py-12 lg:col-span-6 lg:flex xl:col-span-7 xl:px-14">
          <div className="mt-2 max-w-xl">
            <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-primary">
              One secure workspace for your society
            </p>
            <h1 className="mt-4 font-display text-[38px] font-bold leading-[1.04] tracking-[-0.03em] text-on-surface xl:text-[48px]">
              Welcome back to your community.
            </h1>
            <p className="mt-4 max-w-md text-sm leading-relaxed text-on-surface-variant">
              Sign in to manage maintenance, visitors, complaints and stay connected with your society — all in one secure place.
            </p>
          </div>

          <div className="mt-8 max-w-[560px]">
            <CommunityIllustration />
          </div>

          <div className="mt-auto grid grid-cols-3 border-t border-black/[0.10] pt-6">
            {trustPoints.map((f) => (
              <div key={f.title} className="pr-5">
                <span className="material-symbols-outlined text-[20px] text-primary">{f.icon}</span>
                <div className="mt-1.5 text-sm font-semibold text-on-surface">{f.title}</div>
                <div className="mt-0.5 text-xs leading-relaxed text-on-surface-variant">{f.desc}</div>
              </div>
            ))}
          </div>
        </aside>

        {/* Right — sign-in form */}
        <div className="flex items-start justify-center px-4 py-10 sm:px-6 lg:col-span-6 lg:items-center lg:px-10 xl:col-span-5 xl:px-14">
          <div className="w-full max-w-[420px]">
            <p className="mb-4 text-[11px] font-semibold uppercase tracking-[0.14em] text-primary lg:hidden">
              ResidentOne account
            </p>

            <div className="border border-black/[0.10] bg-white">
              <div className="border-b border-black/[0.08] px-6 py-6 sm:px-8">
                <h2 className="font-display text-2xl font-bold tracking-tight text-on-surface">
                  Sign in
                </h2>
                <p className="mt-1.5 text-sm leading-relaxed text-on-surface-variant">
                  Welcome back — please enter your details to access your dashboard.
                </p>
              </div>

              <div className="p-6 sm:p-8">
                {/* Dismissible inline authentication error banner */}
                {error && (
                  <div className="mb-6 flex gap-3 border border-error/20 bg-error-container px-4 py-3.5">
                    <span className="material-symbols-outlined mt-0.5 shrink-0 text-[18px] text-error">error</span>
                    <div className="min-w-0 flex-1">
                      <p className="text-sm font-semibold text-on-error-container">Unable to sign in</p>
                      <p className="mt-1 break-words text-sm leading-snug text-on-error-container/80">{error}</p>
                    </div>
                    <button
                      type="button"
                      onClick={() => setError("")}
                      className="flex h-7 w-7 shrink-0 items-center justify-center text-on-error-container/60 transition-colors hover:text-on-error-container"
                      aria-label="Dismiss error"
                    >
                      <span className="material-symbols-outlined text-[18px]">close</span>
                    </button>
                  </div>
                )}

                {/* Sign-in credentials form (uses custom handling with native validation disabled) */}
                <form onSubmit={handleSubmit} className="space-y-5" noValidate>
                  <div>
                    <label
                      htmlFor="email"
                      className="mb-2 block text-[11px] font-semibold uppercase tracking-[0.14em] text-on-surface-variant"
                    >
                      Email or phone
                    </label>
                    <div className="group relative">
                      <span className="material-symbols-outlined pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-[20px] text-on-surface-variant/60 transition-colors group-focus-within:text-primary">
                        mail
                      </span>
                      <input
                        id="email"
                        name="email"
                        type="text"
                        autoComplete="username"
                        placeholder="Enter your email or number"
                        value={email}
                        onChange={(e) => setEmail(e.target.value)}
                        required
                        className={inputClass}
                      />
                    </div>
                  </div>

                  <div>
                    <div className="mb-2 flex items-center justify-between">
                      <label
                        htmlFor="password"
                        className="block text-[11px] font-semibold uppercase tracking-[0.14em] text-on-surface-variant"
                      >
                        Password
                      </label>
                      <Link
                        to="/forgot-password"
                        state={{ phone: email }}
                        className="text-xs font-semibold text-primary hover:underline"
                      >
                        Forgot password?
                      </Link>
                    </div>
                    <div className="group relative">
                      <span className="material-symbols-outlined pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-[20px] text-on-surface-variant/60 transition-colors group-focus-within:text-primary">
                        lock
                      </span>
                      <input
                        id="password"
                        name="password"
                        type={showPassword ? "text" : "password"}
                        autoComplete="current-password"
                        placeholder="••••••••"
                        value={password}
                        onChange={(e) => setPassword(e.target.value)}
                        required
                        className={`${inputClass} pr-11`}
                      />
                      <button
                        type="button"
                        onClick={() => setShowPassword(!showPassword)}
                        className="absolute right-2 top-1/2 flex h-8 w-8 -translate-y-1/2 items-center justify-center text-on-surface-variant transition-colors hover:text-primary"
                        aria-label={showPassword ? "Hide password" : "Show password"}
                      >
                        <span className="material-symbols-outlined text-[20px]">
                          {showPassword ? "visibility_off" : "visibility"}
                        </span>
                      </button>
                    </div>
                  </div>

                  {/* Remember-me checkbox (local UI toggle) and encryption note */}
                  <label className="group flex cursor-pointer select-none items-center gap-3 py-1">
                    <div className="relative flex items-center">
                      <input
                        type="checkbox"
                        checked={remember}
                        onChange={(e) => setRemember(e.target.checked)}
                        className="peer h-[18px] w-[18px] appearance-none rounded-sm border border-black/20 bg-white transition-colors checked:border-primary checked:bg-primary"
                      />
                      <span className="material-symbols-outlined pointer-events-none absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 text-[14px] font-bold text-white opacity-0 peer-checked:opacity-100">
                        check
                      </span>
                    </div>
                    <span className="text-sm font-medium text-on-surface">Remember for 30 days</span>
                    <span className="ml-auto flex items-center gap-1 text-xs text-on-surface-variant">
                      <span className="material-symbols-outlined text-[15px] text-primary">verified_user</span>
                      256-bit TLS
                    </span>
                  </label>

                  <button
                    type="submit"
                    disabled={loading}
                    className="flex w-full items-center justify-center gap-2 rounded bg-primary py-3 text-sm font-semibold text-white transition-colors hover:bg-primary-hover disabled:cursor-not-allowed disabled:bg-primary/60"
                  >
                    {loading ? (
                      <>
                        <span className="h-4 w-4 animate-spin rounded-full border-2 border-white/30 border-t-white" />
                        Signing in...
                      </>
                    ) : (
                      <>
                        Sign in
                        <span className="material-symbols-outlined text-[18px]">arrow_forward</span>
                      </>
                    )}
                  </button>
                </form>

                <div className="mt-6 border-t border-black/[0.08] pt-5 text-center">
                  <p className="text-sm text-on-surface-variant">
                    Don&apos;t have an account?{" "}
                    <Link to="/register" className="font-semibold text-primary hover:underline">
                      Create account
                    </Link>
                  </p>
                </div>
              </div>

              {/* Bottom trust bar */}
              <div className="flex items-center justify-center gap-1.5 border-t border-black/[0.08] bg-[#fbfcfb] px-6 py-3.5 text-xs text-on-surface-variant">
                <span className="material-symbols-outlined text-[16px] text-primary">verified_user</span>
                Protected by 256-bit encryption ·
                <a
                  href="#privacy"
                  onClick={(e) => e.preventDefault()}
                  className="underline underline-offset-4 hover:text-on-surface"
                >
                  Privacy
                </a>{" "}
                &amp;{" "}
                <a
                  href="#terms"
                  onClick={(e) => e.preventDefault()}
                  className="underline underline-offset-4 hover:text-on-surface"
                >
                  Terms
                </a>
              </div>
            </div>

            <p className="mt-4 text-center text-[11px] leading-relaxed text-on-surface-variant/70">
              By signing in you agree to our Terms and acknowledge our Privacy Policy.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
