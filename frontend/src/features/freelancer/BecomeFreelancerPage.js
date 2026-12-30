import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import SEO from "../../components/SEO";
import PhoneInput from "../../components/ui/PhoneInput";
import { freelancerRegister, isFreelancerAuthenticated } from "../../lib/freelancers";

const inputClass =
  "w-full rounded-md border border-black/[0.12] bg-white px-3.5 py-2.5 text-sm text-on-surface placeholder:text-on-surface-variant/50 transition-colors focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/15";

const labelClass =
  "mb-1.5 block text-[11px] font-semibold uppercase tracking-[0.14em] text-on-surface-variant";

const steps = [
  {
    num: "01",
    icon: "person_add",
    title: "Create your Freelancer account",
    desc: "Register in 30 seconds. Use the same email or phone as your resident account without any conflict.",
  },
  {
    num: "02",
    icon: "share",
    title: "Share your unique referral link",
    desc: "Send your link to housing society secretaries, committee members, or builders to register their society.",
  },
  {
    num: "03",
    icon: "payments",
    title: "Track & earn on every paid society",
    desc: "See every referred society live — who registered, who paid, and receive commission directly via UPI or bank.",
  },
];

export default function BecomeFreelancerPage() {
  const navigate = useNavigate();
  const alreadyLoggedIn = isFreelancerAuthenticated();

  const [form, setForm] = useState({
    name: "",
    email: "",
    phone: "",
    city: "",
    state: "",
    occupation: "",
    upiId: "",
    password: "",
    confirmPassword: "",
  });
  const [showPassword, setShowPassword] = useState(false);
  const [agree, setAgree] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const handleChange = (field) => (e) => {
    setForm((prev) => ({ ...prev, [field]: e.target.value }));
    if (error) setError("");
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError("");
    if (!agree) {
      setError("Please agree to the ResidentOne Terms of Service and Privacy Policy.");
      return;
    }
    if (form.password.length < 6) {
      setError("Password must be at least 6 characters.");
      return;
    }
    if (form.password !== form.confirmPassword) {
      setError("Passwords do not match.");
      return;
    }

    setLoading(true);
    try {
      await freelancerRegister({
        name: form.name.trim(),
        email: form.email.trim().toLowerCase(),
        phone: form.phone.trim(),
        city: form.city.trim(),
        state: form.state.trim(),
        occupation: form.occupation.trim(),
        upiId: form.upiId.trim(),
        password: form.password,
      });
      navigate("/freelancer/dashboard");
    } catch (err) {
      setError(
        err.response?.data?.error?.details?.[0]?.message ||
          err.response?.data?.error?.message ||
          "Could not create freelancer account. Please check your details."
      );
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="w-full bg-white">
      <SEO
        title="Become a Freelancer Partner — Earn with ResidentOne"
        description="Join the ResidentOne Freelancer & Affiliate Partner program. Refer housing societies with your unique link, track activations live, and earn commission on every paid society."
        canonicalPath="/become-freelancer"
      />

      <div className="mx-auto grid min-h-[calc(100vh-76px)] w-full max-w-container grid-cols-1 lg:grid-cols-12">
        {/* Left info panel */}
        <aside className="flex flex-col border-b border-black/[0.08] bg-[#f4f6f5] px-6 py-10 sm:px-10 lg:col-span-6 lg:border-b-0 lg:border-r lg:py-12 xl:px-14">
          <div className="inline-flex w-fit items-center gap-2 rounded-full border border-primary/20 bg-primary/10 px-3 py-1 text-xs font-semibold text-primary">
            <span className="material-symbols-outlined text-[16px]">handshake</span>
            Partner &amp; Affiliate Program
          </div>

          <h1 className="mt-5 font-display text-[34px] font-bold leading-[1.08] tracking-[-0.03em] text-on-surface sm:text-[42px]">
            Become a ResidentOne Freelancer.
          </h1>
          <p className="mt-4 max-w-lg text-sm leading-relaxed text-on-surface-variant">
            Know housing societies looking for maintenance billing, visitor gate passes, or accounting software? Refer them with your personal link and earn commission every time a society goes live on a paid plan.
          </p>

          <div className="mt-8 space-y-5">
            {steps.map((step) => (
              <div
                key={step.num}
                className="flex items-start gap-4 rounded-xl border border-black/[0.07] bg-white p-4 shadow-xs"
              >
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary">
                  <span className="material-symbols-outlined text-[20px]">{step.icon}</span>
                </div>
                <div>
                  <div className="text-[11px] font-bold uppercase tracking-wider text-primary">
                    Step {step.num}
                  </div>
                  <h2 className="text-sm font-semibold text-on-surface">{step.title}</h2>
                  <p className="mt-0.5 text-xs leading-relaxed text-on-surface-variant">{step.desc}</p>
                </div>
              </div>
            ))}
          </div>

          <div className="mt-8 rounded-xl border border-emerald-700/15 bg-emerald-950 p-5 text-white">
            <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-emerald-300">
              <span className="material-symbols-outlined text-[18px]">verified</span>
              Separate Freelancer Account
            </div>
            <p className="mt-1.5 text-xs leading-relaxed text-white/80">
              Your freelancer profile is completely separate from resident/society logins — so you can register using your existing Gmail or phone number without affecting your society membership.
            </p>
          </div>
        </aside>

        {/* Right signup / quick portal card */}
        <section className="flex flex-col justify-center px-6 py-10 sm:px-10 lg:col-span-6 xl:px-14">
          <div className="mx-auto w-full max-w-md">
            {alreadyLoggedIn && (
              <div className="mb-6 flex items-center justify-between gap-3 rounded-xl border border-emerald-500/30 bg-emerald-500/10 p-4">
                <div>
                  <p className="text-xs font-bold uppercase tracking-wider text-emerald-800">
                    Already signed in
                  </p>
                  <p className="text-xs text-emerald-900">
                    Open your Freelancer Dashboard to copy your link and check society status.
                  </p>
                </div>
                <Link
                  to="/freelancer/dashboard"
                  className="shrink-0 rounded-lg bg-primary px-3.5 py-2 text-xs font-semibold text-white no-underline hover:bg-primary-hover"
                >
                  Open Dashboard
                </Link>
              </div>
            )}

            <div className="flex items-center justify-between gap-3">
              <div>
                <h2 className="font-display text-2xl font-bold text-on-surface">
                  Create Freelancer Account
                </h2>
                <p className="mt-1 text-xs text-on-surface-variant">
                  Already a partner?{" "}
                  <Link to="/freelancer/login" className="font-semibold text-primary hover:underline">
                    Sign in to Freelancer Portal
                  </Link>
                </p>
              </div>
            </div>

            {error && (
              <div className="mt-4 flex items-start gap-2 rounded-lg border border-error-container bg-error-container/40 px-3.5 py-2.5 text-xs text-error">
                <span className="material-symbols-outlined mt-0.5 text-[16px]">error</span>
                <span>{error}</span>
              </div>
            )}

            <form onSubmit={handleSubmit} className="mt-5 space-y-4">
              <div>
                <label htmlFor="fl-name" className={labelClass}>
                  Full Name *
                </label>
                <input
                  id="fl-name"
                  type="text"
                  required
                  value={form.name}
                  onChange={handleChange("name")}
                  placeholder="Rahul Sharma"
                  className={inputClass}
                />
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label htmlFor="fl-email" className={labelClass}>
                    Email (Gmail allowed) *
                  </label>
                  <input
                    id="fl-email"
                    type="email"
                    required
                    value={form.email}
                    onChange={handleChange("email")}
                    placeholder="rahul@gmail.com"
                    className={inputClass}
                  />
                </div>
                <div>
                  <label htmlFor="fl-phone" className={labelClass}>
                    Mobile / WhatsApp *
                  </label>
                  <PhoneInput
                    id="fl-phone"
                    value={form.phone}
                    onChange={(e) => setForm((p) => ({ ...p, phone: e.target.value }))}
                    placeholder="9876543210"
                    showDigitCounter={false}
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label htmlFor="fl-city" className={labelClass}>
                    City
                  </label>
                  <input
                    id="fl-city"
                    type="text"
                    value={form.city}
                    onChange={handleChange("city")}
                    placeholder="Pune"
                    className={inputClass}
                  />
                </div>
                <div>
                  <label htmlFor="fl-state" className={labelClass}>
                    State
                  </label>
                  <input
                    id="fl-state"
                    type="text"
                    value={form.state}
                    onChange={handleChange("state")}
                    placeholder="Maharashtra"
                    className={inputClass}
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label htmlFor="fl-occupation" className={labelClass}>
                    Role / Background (Optional)
                  </label>
                  <input
                    id="fl-occupation"
                    type="text"
                    value={form.occupation}
                    onChange={handleChange("occupation")}
                    placeholder="Broker, CCTV, CA, Resident"
                    className={inputClass}
                  />
                </div>
                <div>
                  <label htmlFor="fl-upi" className={labelClass}>
                    UPI ID for Payouts (Optional)
                  </label>
                  <input
                    id="fl-upi"
                    type="text"
                    value={form.upiId}
                    onChange={handleChange("upiId")}
                    placeholder="rahul@okicici"
                    className={inputClass}
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label htmlFor="fl-password" className={labelClass}>
                    Password *
                  </label>
                  <div className="relative">
                    <input
                      id="fl-password"
                      type={showPassword ? "text" : "password"}
                      required
                      minLength={6}
                      value={form.password}
                      onChange={handleChange("password")}
                      placeholder="Min 6 characters"
                      className={`${inputClass} pr-10`}
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword((v) => !v)}
                      className="absolute right-2.5 top-2.5 text-on-surface-variant hover:text-on-surface"
                      aria-label={showPassword ? "Hide password" : "Show password"}
                    >
                      <span className="material-symbols-outlined text-[18px]">
                        {showPassword ? "visibility_off" : "visibility"}
                      </span>
                    </button>
                  </div>
                </div>
                <div>
                  <label htmlFor="fl-confirm" className={labelClass}>
                    Confirm Password *
                  </label>
                  <input
                    id="fl-confirm"
                    type={showPassword ? "text" : "password"}
                    required
                    value={form.confirmPassword}
                    onChange={handleChange("confirmPassword")}
                    placeholder="Re-enter password"
                    className={inputClass}
                  />
                </div>
              </div>

              <label className="flex items-start gap-2.5 pt-1 text-xs text-on-surface-variant cursor-pointer">
                <input
                  type="checkbox"
                  checked={agree}
                  onChange={(e) => setAgree(e.target.checked)}
                  className="mt-0.5 h-4 w-4 rounded border-black/20 text-primary focus:ring-primary"
                />
                <span>
                  I agree to the{" "}
                  <Link to="/terms" className="font-semibold text-primary hover:underline">
                    Terms of Service
                  </Link>{" "}
                  and{" "}
                  <Link to="/privacy" className="font-semibold text-primary hover:underline">
                    Privacy Policy
                  </Link>{" "}
                  and understand commissions apply only to verified paid societies (no self-referrals).
                </span>
              </label>

              <button
                type="submit"
                disabled={loading}
                className="w-full rounded-md bg-primary py-3 text-sm font-semibold text-white transition-colors hover:bg-primary-hover disabled:opacity-60 cursor-pointer"
              >
                {loading ? "Creating Freelancer Account..." : "Become a Freelancer & Get Referral Link"}
              </button>
            </form>
          </div>
        </section>
      </div>
    </div>
  );
}
