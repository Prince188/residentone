import { useState, useEffect, useCallback, useMemo } from "react";
import { useNavigate } from "react-router-dom";
import SEO from "../../components/SEO";
import {
  clearFreelancerSession,
  getFreelancerDashboard,
  isFreelancerAuthenticated,
  requestFreelancerPayout,
  updateFreelancerProfile,
} from "../../lib/freelancers";

const STAGE_BADGES = {
  REGISTERED: {
    label: "Registered (Pending Approval)",
    cls: "bg-slate-100 text-slate-700 border-slate-200",
    icon: "hourglass_top",
  },
  APPROVED_UNPAID: {
    label: "Approved • Payment Pending",
    cls: "bg-amber-50 text-amber-800 border-amber-200",
    icon: "pending",
  },
  PAID_PENDING_PAYOUT: {
    label: "Society Paid • Payout Pending",
    cls: "bg-blue-50 text-blue-800 border-blue-200",
    icon: "account_balance_wallet",
  },
  PAYOUT_REQUESTED: {
    label: "Payout Requested (In Queue)",
    cls: "bg-purple-50 text-purple-800 border-purple-200",
    icon: "schedule_send",
  },
  COMMISSION_PAID: {
    label: "Commission Paid",
    cls: "bg-emerald-50 text-emerald-800 border-emerald-200",
    icon: "check_circle",
  },
  REJECTED_OR_SUSPENDED: {
    label: "Rejected / Inactive",
    cls: "bg-red-50 text-red-700 border-red-200",
    icon: "cancel",
  },
};

const TIER_STYLES = {
  Starter: "bg-slate-100 text-slate-800 border-slate-300",
  Silver: "bg-zinc-100 text-zinc-800 border-zinc-400",
  Gold: "bg-amber-100 text-amber-900 border-amber-400",
  Platinum: "bg-emerald-100 text-emerald-900 border-emerald-400",
};

function generatePartnerCardPng({ name, code, link }) {
  const canvas = document.createElement("canvas");
  canvas.width = 1080;
  canvas.height = 620;
  const ctx = canvas.getContext("2d");

  // Deep emerald background
  const grad = ctx.createLinearGradient(0, 0, 1080, 620);
  grad.addColorStop(0, "#002b1d");
  grad.addColorStop(1, "#005a3c");
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 1080, 620);

  // Subtle decorative circles
  ctx.fillStyle = "rgba(255,255,255,0.05)";
  ctx.beginPath();
  ctx.arc(960, 100, 220, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.arc(120, 560, 180, 0, Math.PI * 2);
  ctx.fill();

  // Brand pill
  ctx.fillStyle = "rgba(16,185,129,0.2)";
  ctx.fillRect(64, 56, 360, 42);
  ctx.fillStyle = "#6ee7b7";
  ctx.font = "bold 20px sans-serif";
  ctx.fillText("RESIDENTONE PARTNER CARD", 84, 84);

  // Headline
  ctx.fillStyle = "#ffffff";
  ctx.font = "bold 46px sans-serif";
  ctx.fillText("Digitize Your Housing Society", 64, 175);

  ctx.fillStyle = "rgba(255,255,255,0.82)";
  ctx.font = "24px sans-serif";
  ctx.fillText("Maintenance Billing • Gate Security • UPI Payments • Complaints", 64, 225);

  // White inner card
  ctx.fillStyle = "#ffffff";
  ctx.fillRect(64, 280, 952, 230);

  ctx.fillStyle = "#64748b";
  ctx.font = "bold 18px sans-serif";
  ctx.fillText("AUTHORIZED REFERRAL PARTNER", 98, 330);

  ctx.fillStyle = "#0f172a";
  ctx.font = "bold 36px sans-serif";
  ctx.fillText(name || "ResidentOne Partner", 98, 378);

  ctx.fillStyle = "#006948";
  ctx.font = "bold 26px monospace";
  ctx.fillText(`REFERRAL CODE: ${code}`, 98, 430);

  ctx.fillStyle = "#475569";
  ctx.font = "20px sans-serif";
  ctx.fillText(`Register Society: ${link}`, 98, 476);

  // Footer line
  ctx.fillStyle = "rgba(255,255,255,0.75)";
  ctx.font = "20px sans-serif";
  ctx.fillText("Use the code above during society registration to claim your onboarding discount.", 64, 566);

  const url = canvas.toDataURL("image/png");
  const a = document.createElement("a");
  a.href = url;
  a.download = `ResidentOne-Partner-${code}.png`;
  a.click();
}

export default function FreelancerDashboardPage() {
  const navigate = useNavigate();
  const [loading, setLoading] = useState(true);
  const [data, setData] = useState(null);
  const [error, setError] = useState("");
  const [copiedKey, setCopiedKey] = useState("");
  const [filterTab, setFilterTab] = useState("ALL");
  const [search, setSearch] = useState("");
  const [pitchLang, setPitchLang] = useState("hinglish");
  const [requestingPayout, setRequestingPayout] = useState(false);
  const [actionMsg, setActionMsg] = useState("");

  // Profile / Payout details modal
  const [showProfileModal, setShowProfileModal] = useState(false);
  const [profileForm, setProfileForm] = useState({
    name: "",
    city: "",
    state: "",
    occupation: "",
    upiId: "",
    panNumber: "",
    accountHolderName: "",
    accountNumber: "",
    ifsc: "",
    bankName: "",
  });
  const [savingProfile, setSavingProfile] = useState(false);
  const [profileMsg, setProfileMsg] = useState("");

  const fetchDashboard = useCallback(async () => {
    if (!isFreelancerAuthenticated()) {
      navigate("/freelancer/login", { replace: true });
      return;
    }
    setLoading(true);
    setError("");
    try {
      const res = await getFreelancerDashboard();
      const d = res.data?.data;
      setData(d);
      if (d?.freelancer) {
        setProfileForm({
          name: d.freelancer.name || "",
          city: d.freelancer.city || "",
          state: d.freelancer.state || "",
          occupation: d.freelancer.occupation || "",
          upiId: d.freelancer.upiId || "",
          panNumber: d.freelancer.panNumber || "",
          accountHolderName: d.freelancer.bankDetails?.accountHolderName || "",
          accountNumber: d.freelancer.bankDetails?.accountNumber || "",
          ifsc: d.freelancer.bankDetails?.ifsc || "",
          bankName: d.freelancer.bankDetails?.bankName || "",
        });
      }
    } catch (err) {
      if (err.response?.status === 401) {
        clearFreelancerSession();
        navigate("/freelancer/login", { replace: true });
        return;
      }
      setError(err.response?.data?.error?.message || "Failed to load freelancer dashboard.");
    } finally {
      setLoading(false);
    }
  }, [navigate]);

  useEffect(() => {
    fetchDashboard();
  }, [fetchDashboard]);

  const handleCopy = async (text, key) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedKey(key);
      setTimeout(() => setCopiedKey(""), 2200);
    } catch (_) {}
  };

  const handleLogout = () => {
    clearFreelancerSession();
    navigate("/freelancer/login");
  };

  const handleRequestPayout = async () => {
    setActionMsg("");
    setRequestingPayout(true);
    try {
      const res = await requestFreelancerPayout();
      const info = res.data?.data;
      setActionMsg(
        `Payout request submitted for ${info?.requestedCount || 1} society (₹${(
          info?.requestedAmount || 0
        ).toLocaleString("en-IN")})!`
      );
      await fetchDashboard();
    } catch (err) {
      setActionMsg(err.response?.data?.error?.message || "Could not submit payout request.");
    } finally {
      setRequestingPayout(false);
    }
  };

  const handleProfileSave = async (e) => {
    e.preventDefault();
    setSavingProfile(true);
    setProfileMsg("");
    try {
      await updateFreelancerProfile({
        name: profileForm.name,
        city: profileForm.city,
        state: profileForm.state,
        occupation: profileForm.occupation,
        upiId: profileForm.upiId,
        panNumber: profileForm.panNumber,
        bankDetails: {
          accountHolderName: profileForm.accountHolderName,
          accountNumber: profileForm.accountNumber,
          ifsc: profileForm.ifsc,
          bankName: profileForm.bankName,
        },
      });
      setProfileMsg("Saved successfully!");
      await fetchDashboard();
      setTimeout(() => {
        setShowProfileModal(false);
        setProfileMsg("");
      }, 900);
    } catch (err) {
      setProfileMsg(
        err.response?.data?.error?.details?.[0]?.message ||
          err.response?.data?.error?.message ||
          "Failed to save profile"
      );
    } finally {
      setSavingProfile(false);
    }
  };

  const filteredSocieties = useMemo(() => {
    const list = data?.referredSocieties || [];
    return list.filter((item) => {
      if (filterTab === "PAID" && !item.isSubscriptionPaid) return false;
      if (filterTab === "UNPAID" && item.isSubscriptionPaid) return false;
      if (filterTab === "COMMISSION_PAID" && item.payoutStatus !== "PAYOUT_PAID") return false;
      if (search.trim()) {
        const q = search.trim().toLowerCase();
        const matchesName = (item.societyName || "").toLowerCase().includes(q);
        const matchesCity = (item.city || "").toLowerCase().includes(q);
        if (!matchesName && !matchesCity) return false;
      }
      return true;
    });
  }, [data, filterTab, search]);

  if (loading) {
    return (
      <div className="flex min-h-[60vh] flex-col items-center justify-center gap-3 bg-[#f4f6f5]">
        <span className="material-symbols-outlined animate-spin text-4xl text-primary">
          progress_activity
        </span>
        <p className="text-sm text-on-surface-variant">Loading your Freelancer Dashboard...</p>
      </div>
    );
  }

  if (error) {
    return (
      <div className="mx-auto max-w-xl px-4 py-16 text-center">
        <p className="text-sm font-medium text-error">{error}</p>
        <button
          onClick={fetchDashboard}
          className="mt-4 rounded-lg bg-primary px-5 py-2.5 text-sm font-semibold text-white"
        >
          Retry
        </button>
      </div>
    );
  }

  const freelancer = data?.freelancer || {};
  const stats = data?.stats || {};
  const program = data?.programInfo || {};
  const tierInfo = data?.tierInfo || { tierName: "Starter", tierBonusAmount: 0 };
  const funnel = data?.funnel || {
    linkClicks: 0,
    formOpens: 0,
    whatsappQuotes: 0,
    registered: 0,
    paid: 0,
    clickToRegisterPct: 0,
    clickToPaidPct: 0,
  };
  const leaderboard = data?.leaderboard || [];

  const originUrl = typeof window !== "undefined" ? window.location.origin : "https://residentone.in";
  const shareCreateLink = `${originUrl}/create-society?ref=${freelancer.freelancerCode}`;
  const shareHomeLink = `${originUrl}/?ref=${freelancer.freelancerCode}`;

  const pitchTemplates = {
    hinglish: `Namaste! Apni housing society ke maintenance billing, gate visitor security, complaints aur notices ko digital karne ke liye ResidentOne try karein.\n\nMere referral link se apni society register karein aur onboarding discount paayein:\n${shareCreateLink}\n\nReferral Code: ${freelancer.freelancerCode}`,
    hindi: `नमस्ते! अपनी हाउसिंग सोसाइटी के मेंटेनेंस बिलिंग, गेट सिक्योरिटी, शिकायतों और नोटिस को डिजिटल बनाने के लिए ResidentOne का उपयोग करें।\n\nमेरे लिंक से अपनी सोसाइटी रजिस्टर करें और विशेष छूट पाएं:\n${shareCreateLink}\n\nरेफरल कोड: ${freelancer.freelancerCode}`,
    english: `Hello! Looking to streamline your housing society's maintenance billing, visitor gate passes, UPI collections, and accounts? Try ResidentOne.\n\nRegister your society using my partner link for an onboarding discount:\n${shareCreateLink}\n\nPartner Code: ${freelancer.freelancerCode}`,
  };

  const activePitch = pitchTemplates[pitchLang] || pitchTemplates.hinglish;
  const whatsappUrl = `https://wa.me/?text=${encodeURIComponent(activePitch)}`;

  const commissionLabel =
    program.commissionType === "PERCENTAGE"
      ? `${program.commissionValue || 0}% per paid society`
      : `₹${program.commissionValue || 0} base / society`;

  const tierProgressPct = tierInfo.nextTierName
    ? Math.min(
        100,
        Math.round(((tierInfo.paidCount || 0) / Math.max(1, tierInfo.nextTierTarget || 1)) * 100)
      )
    : 100;

  return (
    <div className="min-h-[calc(100vh-76px)] bg-[#f4f6f5] py-8">
      <SEO
        title="Freelancer Partner Dashboard"
        description="Track your referred housing societies, funnel analytics, partner tier bonuses, and commission payouts on ResidentOne."
        canonicalPath="/freelancer/dashboard"
      />

      <div className="mx-auto max-w-container space-y-6 px-4 sm:px-6 md:px-8">
        {/* Top bar */}
        <div className="flex flex-col gap-4 rounded-2xl border border-black/[0.08] bg-white p-6 shadow-xs sm:flex-row sm:items-center sm:justify-between">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-1 rounded-full bg-primary/10 px-2.5 py-0.5 text-[11px] font-bold uppercase tracking-wider text-primary">
                Freelancer Partner
              </span>
              <span className="rounded-full border border-black/[0.08] bg-surface-container-low px-2.5 py-0.5 font-mono text-xs font-bold text-on-surface">
                {freelancer.freelancerCode}
              </span>
              <span
                className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-[11px] font-bold ${
                  TIER_STYLES[tierInfo.tierName] || TIER_STYLES.Starter
                }`}
              >
                <span className="material-symbols-outlined text-[14px]">workspace_premium</span>
                {tierInfo.tierName} Tier
              </span>
              {freelancer.kycStatus === "VERIFIED" && (
                <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/15 px-2.5 py-0.5 text-[11px] font-bold text-emerald-800">
                  <span className="material-symbols-outlined text-[14px]">verified</span>
                  KYC Verified
                </span>
              )}
            </div>
            <h1 className="mt-2 font-display text-2xl font-bold text-on-surface">
              Welcome, {freelancer.name}
            </h1>
            <p className="mt-0.5 text-xs text-on-surface-variant">
              {freelancer.email} • {freelancer.phone}
              {freelancer.upiId ? ` • UPI: ${freelancer.upiId}` : " • Add your UPI ID for fast payouts"}
              {freelancer.panNumber ? ` • PAN: ${freelancer.panNumber}` : ""}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={() =>
                generatePartnerCardPng({
                  name: freelancer.name,
                  code: freelancer.freelancerCode,
                  link: shareCreateLink,
                })
              }
              className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-primary/25 bg-primary/5 px-3.5 py-2 text-xs font-semibold text-primary hover:bg-primary/10"
            >
              <span className="material-symbols-outlined text-[18px]">download</span>
              Partner Card (PNG)
            </button>
            <button
              type="button"
              onClick={() => setShowProfileModal(true)}
              className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-black/[0.12] bg-white px-4 py-2 text-xs font-semibold text-on-surface hover:bg-surface-container-low"
            >
              <span className="material-symbols-outlined text-[18px]">account_balance</span>
              UPI, Bank &amp; PAN
            </button>
            <button
              type="button"
              onClick={handleLogout}
              className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-red-200 bg-red-50 px-4 py-2 text-xs font-semibold text-red-700 hover:bg-red-100"
            >
              <span className="material-symbols-outlined text-[18px]">logout</span>
              Sign Out
            </button>
          </div>
        </div>

        {/* Shareable Referral Link + Payout / Tier Summary */}
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          <div className="rounded-2xl border border-emerald-900/15 bg-emerald-950 p-6 text-white lg:col-span-8">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-xs font-bold uppercase tracking-wider text-emerald-300">
                Your Society Referral Link &amp; Pitch Kit
              </span>
              <span className="rounded-full bg-white/10 px-3 py-0.5 text-xs font-semibold text-emerald-200">
                {commissionLabel}
                {tierInfo.tierBonusAmount > 0 ? ` + ₹${tierInfo.tierBonusAmount} Tier Bonus` : ""}
              </span>
            </div>
            <h2 className="mt-2 font-display text-xl font-bold">
              Send this link to any Society Admin to create their society
            </h2>
            <p className="mt-1 text-xs text-white/75">
              Clicks and registrations via this link are saved for 30 days. Self-referrals are automatically blocked.
            </p>

            <div className="mt-4 flex flex-col gap-2.5 sm:flex-row">
              <div className="flex flex-1 items-center justify-between rounded-lg border border-white/15 bg-white/10 px-3.5 py-2.5">
                <span className="truncate font-mono text-xs text-white">{shareCreateLink}</span>
              </div>
              <button
                type="button"
                onClick={() => handleCopy(shareCreateLink, "createLink")}
                className="inline-flex cursor-pointer items-center justify-center gap-1.5 rounded-lg bg-white px-4 py-2.5 text-xs font-bold text-primary-deep hover:bg-emerald-50 shrink-0"
              >
                <span className="material-symbols-outlined text-[18px]">
                  {copiedKey === "createLink" ? "check" : "content_copy"}
                </span>
                {copiedKey === "createLink" ? "Copied!" : "Copy Create Link"}
              </button>
              <a
                href={whatsappUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center justify-center gap-1.5 rounded-lg bg-[#25D366] px-4 py-2.5 text-xs font-bold text-white no-underline hover:opacity-95 shrink-0"
              >
                <span className="material-symbols-outlined text-[18px]">share</span>
                Share on WhatsApp
              </a>
            </div>

            {/* Pitch Template Language Selector */}
            <div className="mt-4 rounded-xl border border-white/10 bg-white/5 p-3.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-1.5 text-[11px] font-semibold text-emerald-200">
                  <span>Pitch Message Language:</span>
                  {[
                    { k: "hinglish", label: "Hinglish" },
                    { k: "hindi", label: "हिंदी" },
                    { k: "english", label: "English" },
                  ].map((l) => (
                    <button
                      key={l.k}
                      type="button"
                      onClick={() => setPitchLang(l.k)}
                      className={`cursor-pointer rounded px-2 py-0.5 text-[11px] font-bold transition-colors ${
                        pitchLang === l.k ? "bg-white text-primary-deep" : "bg-white/10 text-white/80"
                      }`}
                    >
                      {l.label}
                    </button>
                  ))}
                </div>
                <button
                  type="button"
                  onClick={() => handleCopy(activePitch, "pitch")}
                  className="cursor-pointer text-[11px] font-semibold text-emerald-300 underline hover:text-white"
                >
                  {copiedKey === "pitch" ? "Pitch Copied!" : "Copy Pitch Message"}
                </button>
              </div>
              <p className="mt-2 whitespace-pre-line text-[11px] leading-relaxed text-white/80">
                {activePitch}
              </p>
            </div>

            <div className="mt-3 flex flex-wrap items-center gap-4 text-[11px] text-white/70">
              <button
                type="button"
                onClick={() => handleCopy(shareHomeLink, "homeLink")}
                className="inline-flex cursor-pointer items-center gap-1 text-emerald-200 underline hover:text-white"
              >
                {copiedKey === "homeLink" ? "Website link copied!" : "Copy main website link (?ref)"}
              </button>
              <button
                type="button"
                onClick={() => handleCopy(freelancer.freelancerCode, "code")}
                className="inline-flex cursor-pointer items-center gap-1 text-emerald-200 underline hover:text-white"
              >
                {copiedKey === "code" ? "Code copied!" : `Copy Code (${freelancer.freelancerCode})`}
              </button>
            </div>
          </div>

          {/* Payout & Withdraw Card */}
          <div className="flex flex-col justify-between rounded-2xl border border-black/[0.08] bg-white p-6 lg:col-span-4">
            <div>
              <p className="text-xs font-bold uppercase tracking-wider text-on-surface-muted">
                Commission &amp; Withdrawal
              </p>
              <div className="mt-2 flex items-baseline gap-2">
                <span className="font-display text-3xl font-bold text-on-surface">
                  ₹{(stats.totalEarned || 0).toLocaleString("en-IN")}
                </span>
                <span className="text-xs text-on-surface-variant">total earned</span>
              </div>

              <div className="mt-4 space-y-2 border-t border-black/[0.06] pt-3 text-xs">
                <div className="flex items-center justify-between">
                  <span className="text-on-surface-variant">Withdrawable Now</span>
                  <span className="font-bold text-emerald-700">
                    ₹{(stats.withdrawableAmount || 0).toLocaleString("en-IN")}
                  </span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-on-surface-variant">
                    In Hold Period ({program.payoutHoldDays ?? 7}d)
                  </span>
                  <span className="font-semibold text-amber-700">
                    ₹{(stats.lockedAmount || 0).toLocaleString("en-IN")}
                  </span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-on-surface-variant">Requested (In Queue)</span>
                  <span className="font-semibold text-purple-700">
                    ₹{(stats.requestedAmount || 0).toLocaleString("en-IN")}
                  </span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-on-surface-variant">Paid Out to You</span>
                  <span className="font-bold text-on-surface">
                    ₹{(stats.paidOutAmount || 0).toLocaleString("en-IN")}
                  </span>
                </div>
              </div>
            </div>

            <div className="mt-4 space-y-2">
              {actionMsg && (
                <p className="rounded-lg bg-primary/10 px-3 py-2 text-[11px] font-semibold text-primary">
                  {actionMsg}
                </p>
              )}

              {stats.withdrawableAmount > 0 ? (
                <button
                  type="button"
                  disabled={requestingPayout}
                  onClick={handleRequestPayout}
                  className="w-full cursor-pointer rounded-lg bg-primary py-2.5 text-xs font-bold text-white transition-colors hover:bg-primary-hover disabled:opacity-60"
                >
                  {requestingPayout
                    ? "Submitting Request..."
                    : `Request Payout (₹${stats.withdrawableAmount.toLocaleString("en-IN")})`}
                </button>
              ) : !freelancer.upiId && !freelancer.bankDetails?.accountNumber ? (
                <button
                  type="button"
                  onClick={() => setShowProfileModal(true)}
                  className="w-full cursor-pointer rounded-lg border border-amber-300 bg-amber-50 px-3 py-2 text-xs font-semibold text-amber-900 hover:bg-amber-100"
                >
                  + Add UPI / Bank details to enable withdrawals
                </button>
              ) : (
                <p className="text-center text-[11px] text-on-surface-muted">
                  Unlocked commissions become withdrawable here after the {program.payoutHoldDays ?? 7}-day hold period.
                </p>
              )}
            </div>
          </div>
        </div>

        {/* Tier Progress + Funnel Analytics */}
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          {/* Tier Progress */}
          <div className="rounded-2xl border border-black/[0.08] bg-white p-5 lg:col-span-5">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-[11px] font-bold uppercase tracking-wider text-on-surface-muted">
                  Partner Tier Milestone
                </p>
                <h3 className="mt-1 font-display text-lg font-bold text-on-surface">
                  {tierInfo.tierName} Partner
                </h3>
              </div>
              <span className="material-symbols-outlined text-3xl text-amber-500">
                workspace_premium
              </span>
            </div>

            <div className="mt-3 h-2.5 w-full overflow-hidden rounded-full bg-surface-container">
              <div
                className="h-full rounded-full bg-primary transition-all duration-500"
                style={{ width: `${tierProgressPct}%` }}
              />
            </div>

            <p className="mt-2 text-xs text-on-surface-variant">
              {tierInfo.nextTierName ? (
                <>
                  Onboard <b>{tierInfo.remainingForNext}</b> more paid society(ies) to unlock{" "}
                  <b>{tierInfo.nextTierName} Tier</b>!
                </>
              ) : (
                "You have reached the highest Platinum Partner tier!"
              )}
            </p>

            <div className="mt-3 grid grid-cols-3 gap-2 border-t border-black/[0.06] pt-3 text-center text-[11px]">
              <div className="rounded-lg bg-zinc-50 p-2">
                <div className="font-bold text-zinc-800">Silver ({program.tiers?.silverMinPaid ?? 3}+)</div>
                <div className="text-emerald-700">+₹{program.tiers?.silverBonus ?? 250}</div>
              </div>
              <div className="rounded-lg bg-amber-50 p-2">
                <div className="font-bold text-amber-900">Gold ({program.tiers?.goldMinPaid ?? 10}+)</div>
                <div className="text-emerald-700">+₹{program.tiers?.goldBonus ?? 500}</div>
              </div>
              <div className="rounded-lg bg-emerald-50 p-2">
                <div className="font-bold text-emerald-900">Platinum ({program.tiers?.platinumMinPaid ?? 25}+)</div>
                <div className="text-emerald-700">+₹{program.tiers?.platinumBonus ?? 1000}</div>
              </div>
            </div>
          </div>

          {/* Funnel Analytics */}
          <div className="rounded-2xl border border-black/[0.08] bg-white p-5 lg:col-span-7">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <p className="text-[11px] font-bold uppercase tracking-wider text-on-surface-muted">
                  Live Referral Funnel
                </p>
                <h3 className="mt-1 font-display text-lg font-bold text-on-surface">
                  Clicks → Leads → Paid Societies
                </h3>
              </div>
              <div className="flex items-center gap-2 text-xs">
                <span className="rounded-full bg-primary/10 px-2.5 py-1 font-semibold text-primary">
                  Register Conv: {funnel.clickToRegisterPct}%
                </span>
                <span className="rounded-full bg-emerald-500/10 px-2.5 py-1 font-semibold text-emerald-800">
                  Paid Conv: {funnel.clickToPaidPct}%
                </span>
              </div>
            </div>

            <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-5">
              {[
                { label: "Link Clicks", val: funnel.linkClicks, icon: "ads_click" },
                { label: "Form Opens", val: funnel.formOpens, icon: "edit_document" },
                { label: "WA Quotes", val: funnel.whatsappQuotes, icon: "chat" },
                { label: "Registered", val: funnel.registered, icon: "apartment" },
                { label: "Paid", val: funnel.paid, icon: "verified" },
              ].map((step) => (
                <div
                  key={step.label}
                  className="rounded-xl border border-black/[0.06] bg-surface-container-lowest p-3 text-center"
                >
                  <span className="material-symbols-outlined text-[20px] text-primary">
                    {step.icon}
                  </span>
                  <div className="mt-1 font-display text-xl font-bold text-on-surface">
                    {step.val}
                  </div>
                  <div className="text-[11px] text-on-surface-variant">{step.label}</div>
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* Referred Societies List + Leaderboard */}
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          <div className="overflow-hidden rounded-2xl border border-black/[0.08] bg-white lg:col-span-9">
            <div className="flex flex-col gap-3 border-b border-black/[0.06] p-4 sm:flex-row sm:items-center sm:justify-between">
              <div className="flex flex-wrap gap-2">
                {[
                  { key: "ALL", label: `All (${stats.totalReferred || 0})` },
                  { key: "PAID", label: `Paid (${stats.paidCount || 0})` },
                  { key: "UNPAID", label: `Not Paid (${stats.unpaidCount || 0})` },
                  { key: "COMMISSION_PAID", label: `Payout Done (${stats.payoutPaidCount || 0})` },
                ].map((t) => (
                  <button
                    key={t.key}
                    type="button"
                    onClick={() => setFilterTab(t.key)}
                    className={`cursor-pointer rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors ${
                      filterTab === t.key
                        ? "bg-primary text-white"
                        : "bg-surface-container-low text-on-surface-variant hover:bg-surface-container"
                    }`}
                  >
                    {t.label}
                  </button>
                ))}
              </div>

              <div className="relative w-full sm:w-56">
                <span className="material-symbols-outlined absolute left-3 top-2 text-[18px] text-on-surface-muted">
                  search
                </span>
                <input
                  type="text"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Search society or city..."
                  className="w-full rounded-lg border border-black/[0.12] bg-surface-container-lowest py-1.5 pl-9 pr-3 text-xs focus:border-primary focus:outline-none"
                />
              </div>
            </div>

            {filteredSocieties.length === 0 ? (
              <div className="p-12 text-center">
                <span className="material-symbols-outlined text-4xl text-on-surface-muted">
                  apartment
                </span>
                <p className="mt-2 text-sm font-semibold text-on-surface">
                  No societies in this view yet
                </p>
                <p className="mt-1 text-xs text-on-surface-variant">
                  Share your referral link with a society admin so they register using your code.
                </p>
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full border-collapse text-left text-xs">
                  <thead>
                    <tr className="border-b border-black/[0.06] bg-surface-container-low text-[11px] uppercase tracking-wider text-on-surface-muted">
                      <th className="px-4 py-3 font-semibold">Society</th>
                      <th className="px-4 py-3 font-semibold">Stage</th>
                      <th className="px-4 py-3 font-semibold">Subscription</th>
                      <th className="px-4 py-3 font-semibold">Commission</th>
                      <th className="px-4 py-3 font-semibold">Payout Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-black/[0.05]">
                    {filteredSocieties.map((item) => {
                      const badge = STAGE_BADGES[item.displayStage] || STAGE_BADGES.REGISTERED;
                      return (
                        <tr key={item._id} className="hover:bg-surface-container-lowest">
                          <td className="px-4 py-3.5">
                            <div className="font-semibold text-on-surface">{item.societyName}</div>
                            <div className="text-[11px] text-on-surface-variant">
                              {[item.city, item.state].filter(Boolean).join(", ") || "Location N/A"}
                              {item.totalUnits ? ` • ${item.totalUnits} units` : ""}
                            </div>
                            <div className="mt-0.5 text-[10px] text-on-surface-muted">
                              Referred: {new Date(item.registeredAt).toLocaleDateString()}
                            </div>
                          </td>
                          <td className="px-4 py-3.5">
                            <span
                              className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-1 text-[11px] font-semibold ${badge.cls}`}
                            >
                              <span className="material-symbols-outlined text-[14px]">
                                {badge.icon}
                              </span>
                              {badge.label}
                            </span>
                          </td>
                          <td className="px-4 py-3.5">
                            {item.isSubscriptionPaid ? (
                              <div>
                                <span className="font-semibold text-emerald-700">Paid</span>
                                {item.subscriptionAmount > 0 && (
                                  <span className="ml-1 text-on-surface-variant">
                                    (₹{item.subscriptionAmount.toLocaleString("en-IN")})
                                  </span>
                                )}
                                {item.paidAt && (
                                  <div className="text-[10px] text-on-surface-muted">
                                    on {new Date(item.paidAt).toLocaleDateString()}
                                  </div>
                                )}
                              </div>
                            ) : (
                              <span className="font-medium text-amber-700">Not Paid Yet</span>
                            )}
                          </td>
                          <td className="px-4 py-3.5">
                            <div className="font-semibold text-on-surface">
                              {item.commissionAmount > 0
                                ? `₹${item.commissionAmount.toLocaleString("en-IN")}`
                                : "—"}
                            </div>
                            {item.tierBonusAmount > 0 && (
                              <div className="text-[10px] text-emerald-700">
                                incl. ₹{item.tierBonusAmount} {item.tierName} bonus
                              </div>
                            )}
                          </td>
                          <td className="px-4 py-3.5">
                            {item.payoutStatus === "PAYOUT_PAID" ? (
                              <div>
                                <span className="font-semibold text-emerald-700">Transferred</span>
                                {item.payoutTransactionId && (
                                  <div className="font-mono text-[10px] text-on-surface-variant">
                                    Ref: {item.payoutTransactionId}
                                  </div>
                                )}
                              </div>
                            ) : item.payoutStatus === "PAYOUT_REQUESTED" ? (
                              <span className="font-semibold text-purple-700">
                                Withdrawal Requested
                              </span>
                            ) : item.payoutStatus === "PENDING_PAYOUT" ? (
                              item.isPayoutUnlocked ? (
                                <span className="font-semibold text-emerald-700">
                                  Ready to Withdraw
                                </span>
                              ) : (
                                <span className="text-[11px] text-amber-700">
                                  Unlocks {new Date(item.payoutEligibleAt).toLocaleDateString()}
                                </span>
                              )
                            ) : (
                              <span className="text-on-surface-muted">Waiting for payment</span>
                            )}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </div>

          {/* Leaderboard */}
          <div className="rounded-2xl border border-black/[0.08] bg-white p-5 lg:col-span-3">
            <div className="flex items-center gap-2">
              <span className="material-symbols-outlined text-[20px] text-amber-500">
                emoji_events
              </span>
              <h3 className="font-display text-sm font-bold text-on-surface">
                Top Partners
              </h3>
            </div>
            <p className="mt-0.5 text-[11px] text-on-surface-variant">
              Ranked by paid societies onboarded
            </p>

            {leaderboard.length === 0 ? (
              <p className="mt-6 text-center text-xs text-on-surface-muted">
                Be the first partner on the leaderboard!
              </p>
            ) : (
              <div className="mt-4 space-y-2.5">
                {leaderboard.map((row) => (
                  <div
                    key={row.freelancerId}
                    className={`flex items-center justify-between rounded-xl border p-3 text-xs ${
                      row.freelancerId === String(freelancer._id)
                        ? "border-primary/40 bg-primary/5"
                        : "border-black/[0.06] bg-surface-container-lowest"
                    }`}
                  >
                    <div className="flex items-center gap-2.5">
                      <span className="flex h-6 w-6 items-center justify-center rounded-full bg-surface-container font-bold text-on-surface">
                        #{row.rank}
                      </span>
                      <div>
                        <div className="font-semibold text-on-surface">
                          {row.displayName}
                          {row.freelancerId === String(freelancer._id) ? " (You)" : ""}
                        </div>
                        <div className="text-[10px] text-on-surface-muted">
                          {row.city || "India"} • {row.tierName}
                        </div>
                      </div>
                    </div>
                    <span className="font-bold text-primary">{row.paidCount} paid</span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Payout, PAN & Profile Modal */}
      {showProfileModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <button
            type="button"
            aria-label="Close"
            onClick={() => setShowProfileModal(false)}
            className="absolute inset-0 bg-black/40 backdrop-blur-xs"
          />
          <div className="relative w-full max-w-lg rounded-2xl border border-black/[0.08] bg-white p-6 shadow-xl">
            <div className="flex items-center justify-between border-b border-black/[0.06] pb-3">
              <h3 className="font-display text-lg font-bold text-on-surface">
                Payout, PAN &amp; Partner Profile
              </h3>
              <button
                type="button"
                onClick={() => setShowProfileModal(false)}
                className="rounded-full p-1 text-on-surface-variant hover:bg-surface-container"
              >
                <span className="material-symbols-outlined text-[20px]">close</span>
              </button>
            </div>

            <form onSubmit={handleProfileSave} className="mt-4 space-y-3.5 text-xs">
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block font-semibold text-on-surface-variant">Full Name</label>
                  <input
                    type="text"
                    required
                    value={profileForm.name}
                    onChange={(e) => setProfileForm((p) => ({ ...p, name: e.target.value }))}
                    className="w-full rounded-lg border border-black/[0.12] px-3 py-2"
                  />
                </div>
                <div>
                  <label className="mb-1 block font-semibold text-on-surface-variant">
                    UPI ID (Recommended)
                  </label>
                  <input
                    type="text"
                    value={profileForm.upiId}
                    onChange={(e) => setProfileForm((p) => ({ ...p, upiId: e.target.value }))}
                    placeholder="name@okicici"
                    className="w-full rounded-lg border border-black/[0.12] px-3 py-2"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block font-semibold text-on-surface-variant">
                    PAN Number (Optional, for TDS)
                  </label>
                  <input
                    type="text"
                    maxLength={10}
                    value={profileForm.panNumber}
                    onChange={(e) =>
                      setProfileForm((p) => ({ ...p, panNumber: e.target.value.toUpperCase() }))
                    }
                    placeholder="ABCDE1234F"
                    className="w-full rounded-lg border border-black/[0.12] px-3 py-2 font-mono uppercase"
                  />
                </div>
                <div>
                  <label className="mb-1 block font-semibold text-on-surface-variant">Occupation</label>
                  <input
                    type="text"
                    value={profileForm.occupation}
                    onChange={(e) => setProfileForm((p) => ({ ...p, occupation: e.target.value }))}
                    className="w-full rounded-lg border border-black/[0.12] px-3 py-2"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block font-semibold text-on-surface-variant">City</label>
                  <input
                    type="text"
                    value={profileForm.city}
                    onChange={(e) => setProfileForm((p) => ({ ...p, city: e.target.value }))}
                    className="w-full rounded-lg border border-black/[0.12] px-3 py-2"
                  />
                </div>
                <div>
                  <label className="mb-1 block font-semibold text-on-surface-variant">State</label>
                  <input
                    type="text"
                    value={profileForm.state}
                    onChange={(e) => setProfileForm((p) => ({ ...p, state: e.target.value }))}
                    className="w-full rounded-lg border border-black/[0.12] px-3 py-2"
                  />
                </div>
              </div>

              <div className="border-t border-black/[0.06] pt-3">
                <p className="mb-2 text-[11px] font-bold uppercase tracking-wider text-on-surface-muted">
                  Optional Bank Account Details
                </p>
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <input
                    type="text"
                    placeholder="Account Holder Name"
                    value={profileForm.accountHolderName}
                    onChange={(e) =>
                      setProfileForm((p) => ({ ...p, accountHolderName: e.target.value }))
                    }
                    className="w-full rounded-lg border border-black/[0.12] px-3 py-2"
                  />
                  <input
                    type="text"
                    placeholder="Bank Name"
                    value={profileForm.bankName}
                    onChange={(e) => setProfileForm((p) => ({ ...p, bankName: e.target.value }))}
                    className="w-full rounded-lg border border-black/[0.12] px-3 py-2"
                  />
                  <input
                    type="text"
                    placeholder="Account Number"
                    value={profileForm.accountNumber}
                    onChange={(e) =>
                      setProfileForm((p) => ({ ...p, accountNumber: e.target.value }))
                    }
                    className="w-full rounded-lg border border-black/[0.12] px-3 py-2"
                  />
                  <input
                    type="text"
                    placeholder="IFSC Code"
                    value={profileForm.ifsc}
                    onChange={(e) =>
                      setProfileForm((p) => ({ ...p, ifsc: e.target.value.toUpperCase() }))
                    }
                    className="w-full rounded-lg border border-black/[0.12] px-3 py-2 font-mono uppercase"
                  />
                </div>
              </div>

              {profileMsg && <p className="text-xs font-semibold text-primary">{profileMsg}</p>}

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowProfileModal(false)}
                  className="rounded-lg border border-black/[0.12] px-4 py-2 font-semibold text-on-surface"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={savingProfile}
                  className="rounded-lg bg-primary px-5 py-2 font-semibold text-white hover:bg-primary-hover disabled:opacity-60"
                >
                  {savingProfile ? "Saving..." : "Save Details"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
