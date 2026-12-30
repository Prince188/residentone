import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import SEO from "../../components/SEO";
import { freelancerLogin } from "../../lib/freelancers";

const inputClass =
  "w-full rounded-md border border-black/[0.12] bg-white px-3.5 py-3 text-sm text-on-surface placeholder:text-on-surface-variant/50 transition-colors focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/15";

export default function FreelancerLoginPage() {
  const navigate = useNavigate();
  const [identifier, setIdentifier] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError("");
    setLoading(true);
    try {
      await freelancerLogin({ identifier: identifier.trim(), password });
      navigate("/freelancer/dashboard");
    } catch (err) {
      setError(err.response?.data?.error?.message || "Invalid email/phone or password.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="flex min-h-[calc(100vh-76px)] items-center justify-center bg-[#f4f6f5] px-4 py-12">
      <SEO
        title="Freelancer Partner Sign In"
        description="Sign in to your ResidentOne Freelancer Partner portal to track referred societies and commission payouts."
        canonicalPath="/freelancer/login"
      />
      <div className="w-full max-w-md rounded-2xl border border-black/[0.08] bg-white p-7 shadow-sm sm:p-8">
        <div className="inline-flex items-center gap-2 rounded-full bg-primary/10 px-3 py-1 text-xs font-semibold text-primary">
          <span className="material-symbols-outlined text-[16px]">handshake</span>
          Freelancer Portal
        </div>

        <h1 className="mt-4 font-display text-2xl font-bold text-on-surface">
          Partner Sign In
        </h1>
        <p className="mt-1 text-xs text-on-surface-variant">
          Track the societies you referred, payment status, and your commission payouts.
        </p>

        {error && (
          <div className="mt-4 flex items-start gap-2 rounded-lg border border-error-container bg-error-container/40 px-3.5 py-2.5 text-xs text-error">
            <span className="material-symbols-outlined mt-0.5 text-[16px]">error</span>
            <span>{error}</span>
          </div>
        )}

        <form onSubmit={handleSubmit} className="mt-5 space-y-4">
          <div>
            <label
              htmlFor="fl-login-id"
              className="mb-1.5 block text-[11px] font-semibold uppercase tracking-[0.14em] text-on-surface-variant"
            >
              Email or Mobile Number
            </label>
            <input
              id="fl-login-id"
              type="text"
              required
              value={identifier}
              onChange={(e) => setIdentifier(e.target.value)}
              placeholder="rahul@gmail.com or 9876543210"
              className={inputClass}
            />
          </div>

          <div>
            <label
              htmlFor="fl-login-pw"
              className="mb-1.5 block text-[11px] font-semibold uppercase tracking-[0.14em] text-on-surface-variant"
            >
              Password
            </label>
            <div className="relative">
              <input
                id="fl-login-pw"
                type={showPassword ? "text" : "password"}
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Enter your password"
                className={`${inputClass} pr-10`}
              />
              <button
                type="button"
                onClick={() => setShowPassword((v) => !v)}
                className="absolute right-3 top-3 text-on-surface-variant hover:text-on-surface"
                aria-label={showPassword ? "Hide password" : "Show password"}
              >
                <span className="material-symbols-outlined text-[18px]">
                  {showPassword ? "visibility_off" : "visibility"}
                </span>
              </button>
            </div>
          </div>

          <button
            type="submit"
            disabled={loading}
            className="w-full rounded-md bg-primary py-3 text-sm font-semibold text-white transition-colors hover:bg-primary-hover disabled:opacity-60 cursor-pointer"
          >
            {loading ? "Signing in..." : "Sign in to Freelancer Dashboard"}
          </button>
        </form>

        <div className="mt-6 border-t border-black/[0.06] pt-4 text-center text-xs text-on-surface-variant">
          New to ResidentOne Affiliate Program?{" "}
          <Link to="/become-freelancer" className="font-semibold text-primary hover:underline">
            Become a Freelancer
          </Link>
        </div>
      </div>
    </div>
  );
}
