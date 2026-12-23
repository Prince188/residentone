/**
 * RegisterPage
 *
 * Account creation page with a split desktop layout: onboarding highlights and
 * social proof on the left, and the registration form card on the right.
 *
 * Store usage:
 * - `useAuthStore((state) => state.register)` creates a new user account and starts a session.
 *
 * User flows:
 * - Collects name, email, optional phone (via `PhoneInput`), optional date of birth,
 *   and password with live strength meter and confirmation matching.
 * - Validates Terms/Privacy agreement, password match, and minimum length (6 chars)
 *   before calling the register store action and redirecting to `/dashboard`.
 */
import { useState, useMemo } from "react";
import { useNavigate, Link } from "react-router-dom";
import useAuthStore from "../../stores/auth.store";
import SEO from "../../components/SEO";
import PhoneInput from "../../components/ui/PhoneInput";
import { LedgerIllustration } from "../landing/Illustrations";

/**
 * Computes a simple 0–5 password strength score from length and character-class variety,
 * returning progress bar styling and a human-readable label for the inline meter.
 */
function getPasswordStrength(pw) {
  if (!pw) return { score: 0, label: "", color: "", width: "0%" };
  let score = 0;
  if (pw.length >= 6) score++;
  if (pw.length >= 10) score++;
  if (/[A-Z]/.test(pw)) score++;
  if (/[0-9]/.test(pw)) score++;
  if (/[^A-Za-z0-9]/.test(pw)) score++;
  if (score <= 2) return { score, label: "Weak", color: "bg-error", width: "25%" };
  if (score === 3) return { score, label: "Fair", color: "bg-amber-500", width: "50%" };
  if (score === 4) return { score, label: "Good", color: "bg-emerald-500", width: "75%" };
  return { score, label: "Strong", color: "bg-emerald-600", width: "100%" };
}

const onboardingSteps = [
  {
    icon: "rocket_launch",
    title: "Set up in 5 minutes",
    desc: "Create your society and invite residents instantly",
    step: "01",
  },
  {
    icon: "group_add",
    title: "Invite & onboard",
    desc: "Bulk import residents or share a secure invite link",
    step: "02",
  },
  {
    icon: "insights",
    title: "Go live with confidence",
    desc: "Billing, complaints, visitors — everything just works",
    step: "03",
  },
];

const inputClass =
  "w-full rounded-md border border-black/[0.12] bg-white px-3.5 py-3 text-sm text-on-surface placeholder:text-on-surface-variant/50 transition-colors focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/15";

const labelClass =
  "mb-2 block text-[11px] font-semibold uppercase tracking-[0.14em] text-on-surface-variant";

export default function RegisterPage() {
  const [firstName, setFirstName] = useState("");
  const [lastName, setLastName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [dateOfBirth, setDateOfBirth] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);
  const [agree, setAgree] = useState(false);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const register = useAuthStore((state) => state.register);
  const navigate = useNavigate();

  // Derived validation helpers for the live password strength meter and match warning.
  const strength = useMemo(() => getPasswordStrength(password), [password]);
  const passwordsMatch = !confirmPassword || password === confirmPassword;

  // Client-side validation checks precede the store registration request; navigates to
  // `/dashboard` on success or displays the server error message in the banner.
  const handleSubmit = async (e) => {
    e.preventDefault();
    setError("");

    if (!agree) {
      setError("Please agree to the Terms of Service and Privacy Policy.");
      return;
    }
    if (password !== confirmPassword) {
      setError("Passwords do not match.");
      return;
    }
    if (password.length < 6) {
      setError("Password must be at least 6 characters.");
      return;
    }

    setLoading(true);
    try {
      const fullName = [firstName.trim(), lastName.trim()].filter(Boolean).join(" ");
      await register(fullName, email, phone, password, dateOfBirth || null);
      navigate("/dashboard");
    } catch (err) {
      setError(err.response?.data?.error?.message || "Registration failed. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="w-full bg-white">
      <SEO
        title="Create Society Account — 30 Days Free Trial"
        description="Register your housing society or apartment complex with ResidentOne. Get started in 5 minutes with a 30-day free trial, no credit card required."
        canonicalPath="/register"
      />
      <div className="mx-auto grid min-h-[calc(100vh-67px)] w-full max-w-container grid-cols-1 lg:grid-cols-12">
        {/* Left — onboarding editorial panel with hand-drawn ledger scene */}
        <aside className="relative hidden flex-col overflow-hidden border-r border-black/[0.08] bg-[#f4f6f5] px-10 py-12 lg:col-span-6 lg:flex xl:col-span-7 xl:px-14">
          <div className="mt-2 max-w-xl">
            <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-primary">
              New societies get 30 days free · No card required
            </p>
            <h1 className="mt-4 font-display text-[38px] font-bold leading-[1.04] tracking-[-0.03em] text-on-surface xl:text-[48px]">
              Join your digital community.
            </h1>
            <p className="mt-4 max-w-md text-sm leading-relaxed text-on-surface-variant">
              A calmer way to run maintenance, gate security, notices and records — with transparency built in from day one.
            </p>
          </div>

          <div className="mt-8 grid max-w-xl grid-cols-1 gap-0 border-t border-black/[0.10] sm:grid-cols-3 lg:grid-cols-1">
            {onboardingSteps.map((f) => (
              <div key={f.title} className="flex items-start gap-3 border-b border-black/[0.08] py-3 lg:items-center lg:gap-4">
                <span className="flex h-9 w-9 shrink-0 items-center justify-center border border-primary/20 bg-white text-primary">
                  <span className="material-symbols-outlined text-[19px]">{f.icon}</span>
                </span>
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-2 text-sm font-semibold text-on-surface">
                    {f.title}
                    <span className="font-mono text-[10px] tracking-widest text-on-surface-variant/60">{f.step}</span>
                  </div>
                  <div className="mt-0.5 text-xs leading-relaxed text-on-surface-variant">{f.desc}</div>
                </div>
              </div>
            ))}
          </div>

          <div className="mt-6 max-w-[400px]">
            <LedgerIllustration className="h-auto w-full" />
          </div>

          <div className="mt-auto grid grid-cols-3 border-t border-black/[0.10] pt-5">
            {[
              { k: "₹0", v: "Setup Fees" },
              { k: "UPI", v: "Cashfree Collection" },
              { k: "All", v: "Modules Included" },
            ].map((s) => (
              <div key={s.v}>
                <div className="font-display text-xl font-bold leading-none text-on-surface">{s.k}</div>
                <div className="mt-1 text-[10px] font-semibold uppercase tracking-wider text-on-surface-variant">
                  {s.v}
                </div>
              </div>
            ))}
          </div>
        </aside>

        {/* Right — registration form */}
        <div className="flex items-start justify-center px-4 py-10 sm:px-6 lg:col-span-6 lg:px-10 xl:col-span-5 xl:px-14">
          <div className="w-full max-w-[460px]">
            <p className="mb-4 text-[11px] font-semibold uppercase tracking-[0.14em] text-primary lg:hidden">
              Create your society account
            </p>

            <div className="border border-black/[0.10] bg-white">
              <div className="border-b border-black/[0.08] px-6 py-6 sm:px-8">
                <h2 className="font-display text-2xl font-bold tracking-tight text-on-surface">
                  Create account
                </h2>
                <p className="mt-1.5 text-sm leading-relaxed text-on-surface-variant">
                  Start managing your society operations efficiently. No credit card required.
                </p>
              </div>

              <div className="p-6 sm:p-8">
                {/* Dismissible inline registration error alert */}
                {error && (
                  <div className="mb-6 flex gap-3 border border-error/20 bg-error-container px-4 py-3.5">
                    <span className="material-symbols-outlined mt-0.5 shrink-0 text-[18px] text-error">error</span>
                    <div className="min-w-0 flex-1">
                      <p className="text-sm font-semibold text-on-error-container">Unable to create account</p>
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

                {/* New account form: name, email, optional phone/DOB, password, terms */}
                <form onSubmit={handleSubmit} className="space-y-4" noValidate>
                  <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                    <div>
                      <label htmlFor="firstName" className={labelClass}>
                        First name <span className="text-error">*</span>
                      </label>
                      <div className="group relative">
                        <span className="material-symbols-outlined pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-[19px] text-on-surface-variant/60 transition-colors group-focus-within:text-primary">
                          person
                        </span>
                        <input
                          id="firstName"
                          name="firstName"
                          type="text"
                          autoComplete="given-name"
                          placeholder="Rahul"
                          value={firstName}
                          onChange={(e) => setFirstName(e.target.value)}
                          required
                          className={`${inputClass} pl-10`}
                        />
                      </div>
                    </div>
                    <div>
                      <label htmlFor="lastName" className={labelClass}>
                        Last name
                      </label>
                      <input
                        id="lastName"
                        name="lastName"
                        type="text"
                        autoComplete="family-name"
                        placeholder="Sharma"
                        value={lastName}
                        onChange={(e) => setLastName(e.target.value)}
                        className={inputClass}
                      />
                    </div>
                  </div>

                  <div>
                    <label htmlFor="email" className={labelClass}>
                      Email address <span className="text-error">*</span>
                    </label>
                    <div className="group relative">
                      <span className="material-symbols-outlined pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-[19px] text-on-surface-variant/60 transition-colors group-focus-within:text-primary">
                        mail
                      </span>
                      <input
                        id="email"
                        name="email"
                        type="email"
                        autoComplete="email"
                        placeholder="Enter your email"
                        value={email}
                        onChange={(e) => setEmail(e.target.value)}
                        required
                        className={`${inputClass} pl-10`}
                      />
                    </div>
                  </div>

                  <div>
                    <label htmlFor="phone" className={labelClass}>
                      Phone number{" "}
                      <span className="font-normal normal-case tracking-normal text-on-surface-variant/60">
                        (optional)
                      </span>
                    </label>
                    <PhoneInput
                      id="phone"
                      name="phone"
                      value={phone}
                      onChange={(e) => setPhone(e.target.value)}
                      placeholder="Enter your number"
                      size="lg"
                      showDigitCounter={true}
                      inputClassName="border-black/[0.12] bg-white py-2.5 text-sm"
                    />
                  </div>

                  <div>
                    <label htmlFor="dateOfBirth" className={labelClass}>
                      Date of birth{" "}
                      <span className="font-normal normal-case tracking-normal text-on-surface-variant/60">
                        (optional · for birthday wishes)
                      </span>
                    </label>
                    <div className="group relative">
                      <span className="material-symbols-outlined pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-[19px] text-on-surface-variant/60 transition-colors group-focus-within:text-primary">
                        cake
                      </span>
                      <input
                        id="dateOfBirth"
                        name="dateOfBirth"
                        type="date"
                        max={new Date().toISOString().split("T")[0]}
                        value={dateOfBirth}
                        onChange={(e) => setDateOfBirth(e.target.value)}
                        className={`${inputClass} pl-10`}
                      />
                    </div>
                  </div>

                  <div>
                    <label htmlFor="password" className={labelClass}>
                      Password <span className="text-error">*</span>
                    </label>
                    <div className="group relative">
                      <span className="material-symbols-outlined pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-[19px] text-on-surface-variant/60 transition-colors group-focus-within:text-primary">
                        lock
                      </span>
                      <input
                        id="password"
                        name="password"
                        type={showPassword ? "text" : "password"}
                        autoComplete="new-password"
                        placeholder="At least 6 characters"
                        value={password}
                        onChange={(e) => setPassword(e.target.value)}
                        required
                        minLength={6}
                        className={`${inputClass} pl-10 pr-11`}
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
                    {/* Live password strength bar shown once user starts typing */}
                    {password && (
                      <div className="mt-3">
                        <div className="mb-1.5 flex items-center justify-between">
                          <span className="text-xs font-medium text-on-surface-variant">Password strength</span>
                          <span
                            className={`text-xs font-bold ${
                              strength.label === "Weak"
                                ? "text-error"
                                : strength.label === "Fair"
                                ? "text-amber-600"
                                : "text-emerald-600"
                            }`}
                          >
                            {strength.label}
                          </span>
                        </div>
                        <div className="h-1.5 w-full overflow-hidden rounded-sm bg-surface-container">
                          <div
                            className={`h-full ${strength.color} transition-all duration-500`}
                            style={{ width: strength.width }}
                          />
                        </div>
                        <p className="mt-1.5 text-[11px] leading-relaxed text-on-surface-variant/70">
                          Use 8+ characters with a mix of letters, numbers &amp; symbols.
                        </p>
                      </div>
                    )}
                  </div>

                  <div>
                    <label htmlFor="confirmPassword" className={labelClass}>
                      Confirm password <span className="text-error">*</span>
                    </label>
                    <div className="group relative">
                      <span className="material-symbols-outlined pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-[19px] text-on-surface-variant/60 transition-colors group-focus-within:text-primary">
                        lock_reset
                      </span>
                      <input
                        id="confirmPassword"
                        name="confirmPassword"
                        type={showConfirm ? "text" : "password"}
                        autoComplete="new-password"
                        placeholder="Repeat your password"
                        value={confirmPassword}
                        onChange={(e) => setConfirmPassword(e.target.value)}
                        required
                        className={`${inputClass} pl-10 pr-11 ${
                          !passwordsMatch ? "border-error focus:border-error focus:ring-error/15" : ""
                        }`}
                      />
                      <button
                        type="button"
                        onClick={() => setShowConfirm(!showConfirm)}
                        className="absolute right-2 top-1/2 flex h-8 w-8 -translate-y-1/2 items-center justify-center text-on-surface-variant transition-colors hover:text-primary"
                        aria-label={showConfirm ? "Hide password" : "Show password"}
                      >
                        <span className="material-symbols-outlined text-[20px]">
                          {showConfirm ? "visibility_off" : "visibility"}
                        </span>
                      </button>
                    </div>
                    {!passwordsMatch && (
                      <p className="mt-1.5 flex items-center gap-1 text-xs text-error">
                        <span className="material-symbols-outlined text-[14px]">error</span>
                        Passwords do not match
                      </p>
                    )}
                  </div>

                  {/* Terms of Service & Privacy Policy acceptance checkbox */}
                  <label className="group flex cursor-pointer select-none items-start gap-3 py-1">
                    <div className="relative mt-0.5 flex items-center">
                      <input
                        type="checkbox"
                        checked={agree}
                        onChange={(e) => setAgree(e.target.checked)}
                        className="peer h-[18px] w-[18px] appearance-none rounded-sm border border-black/20 bg-white transition-colors checked:border-primary checked:bg-primary"
                      />
                      <span className="material-symbols-outlined pointer-events-none absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 text-[14px] font-bold text-white opacity-0 peer-checked:opacity-100">
                        check
                      </span>
                    </div>
                    <span className="text-sm leading-relaxed text-on-surface-variant">
                      I agree to the{" "}
                      <Link to="/terms" target="_blank" className="font-semibold text-on-surface underline underline-offset-4 hover:text-primary">
                        Terms of Service
                      </Link>{" "}
                      and{" "}
                      <Link to="/privacy" target="_blank" className="font-semibold text-on-surface underline underline-offset-4 hover:text-primary">
                        Privacy Policy
                      </Link>
                      .
                    </span>
                  </label>

                  <button
                    type="submit"
                    disabled={loading}
                    className="mt-2 flex w-full items-center justify-center gap-2 rounded bg-primary py-3 text-sm font-semibold text-white transition-colors hover:bg-primary-hover disabled:cursor-not-allowed disabled:bg-primary/60"
                  >
                    {loading ? (
                      <>
                        <span className="h-4 w-4 animate-spin rounded-full border-2 border-white/30 border-t-white" />
                        Creating account...
                      </>
                    ) : (
                      <>
                        Create account
                        <span className="material-symbols-outlined text-[18px]">arrow_forward</span>
                      </>
                    )}
                  </button>
                </form>

                <div className="mt-6 border-t border-black/[0.08] pt-5 text-center">
                  <p className="text-sm text-on-surface-variant">
                    Already have an account?{" "}
                    <Link to="/login" className="font-semibold text-primary hover:underline">
                      Log in
                    </Link>
                  </p>
                </div>
              </div>

              <div className="flex items-center justify-center gap-1.5 border-t border-black/[0.08] bg-[#fbfcfb] px-6 py-3.5 text-center text-xs text-on-surface-variant">
                <span className="material-symbols-outlined shrink-0 text-[16px] text-primary">verified_user</span>
                <span>Protected by 256-bit encryption · Privacy-first by design</span>
              </div>
            </div>

            <p className="mt-4 px-4 text-center text-[11px] leading-relaxed text-on-surface-variant/70">
              By creating an account you agree to our Terms and confirm you have read our Privacy Policy.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
