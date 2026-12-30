import { useState, useEffect, useCallback } from "react";
import {
  getAdminFreelancers,
  getAdminFreelancerCommissions,
  markFreelancerPayoutPaid,
  updateAdminFreelancer,
  getFreelancerSettings,
  updateFreelancerSettings,
} from "../../lib/freelancers";

export default function AdminFreelancersPage() {
  const [activeTab, setActiveTab] = useState("commissions");
  const [loading, setLoading] = useState(true);
  const [commData, setCommData] = useState(null);
  const [partnersData, setPartnersData] = useState(null);

  const [search, setSearch] = useState("");
  const [payoutFilter, setPayoutFilter] = useState("");
  const [societyStatusFilter, setSocietyStatusFilter] = useState("");
  const [page, setPage] = useState(1);

  const [selectedCommission, setSelectedCommission] = useState(null);
  const [payoutForm, setPayoutForm] = useState({
    payoutTransactionId: "",
    payoutMethod: "UPI",
    payoutNotes: "",
    commissionAmount: "",
  });
  const [payoutLoading, setPayoutLoading] = useState(false);

  const [showSettingsModal, setShowSettingsModal] = useState(false);
  const [settings, setSettings] = useState({
    isProgramActive: true,
    commissionType: "FLAT",
    commissionValue: 1000,
    societyDiscountType: "FLAT",
    societyDiscountValue: 500,
    payoutHoldDays: 7,
    renewalCommissionPercent: 0,
    silverMinPaid: 3,
    silverBonus: 250,
    goldMinPaid: 10,
    goldBonus: 500,
    platinumMinPaid: 25,
    platinumBonus: 1000,
  });
  const [settingsLoading, setSettingsLoading] = useState(false);

  const fetchData = useCallback(async () => {
    setLoading(true);
    try {
      if (activeTab === "commissions") {
        const res = await getAdminFreelancerCommissions({
          page,
          limit: 20,
          search,
          payoutStatus: payoutFilter,
          societyStatus: societyStatusFilter,
        });
        setCommData(res.data?.data || null);
      } else {
        const res = await getAdminFreelancers({ page, limit: 20, search });
        setPartnersData(res.data?.data || null);
      }
    } catch (err) {
      console.error("Failed to load freelancer admin data:", err);
    } finally {
      setLoading(false);
    }
  }, [activeTab, page, search, payoutFilter, societyStatusFilter]);

  const fetchSettings = useCallback(async () => {
    try {
      const res = await getFreelancerSettings();
      if (res.data?.data) setSettings((prev) => ({ ...prev, ...res.data.data }));
    } catch (err) {
      console.error("Failed to load freelancer settings:", err);
    }
  }, []);

  useEffect(() => {
    fetchData();
  }, [fetchData]);

  useEffect(() => {
    fetchSettings();
  }, [fetchSettings]);

  const openMarkPaidModal = (item) => {
    setSelectedCommission(item);
    setPayoutForm({
      payoutTransactionId: "",
      payoutMethod: item.freelancer?.upiId ? "UPI" : "Bank Transfer",
      payoutNotes: "",
      commissionAmount: String(item.commissionAmount ?? ""),
    });
  };

  const handleMarkPaidSubmit = async (e) => {
    e.preventDefault();
    if (!selectedCommission) return;
    setPayoutLoading(true);
    try {
      await markFreelancerPayoutPaid(selectedCommission._id, {
        payoutTransactionId: payoutForm.payoutTransactionId.trim(),
        payoutMethod: payoutForm.payoutMethod,
        payoutNotes: payoutForm.payoutNotes.trim(),
        commissionAmount:
          payoutForm.commissionAmount !== "" ? Number(payoutForm.commissionAmount) : undefined,
      });
      setSelectedCommission(null);
      fetchData();
    } catch (err) {
      alert(err.response?.data?.error?.message || "Failed to mark payout as paid");
    } finally {
      setPayoutLoading(false);
    }
  };

  const handleToggleFreelancerActive = async (freelancer) => {
    try {
      await updateAdminFreelancer(freelancer._id, { isActive: !freelancer.isActive });
      fetchData();
    } catch (err) {
      alert(err.response?.data?.error?.message || "Failed to update freelancer status");
    }
  };

  const handleToggleKyc = async (freelancer) => {
    const nextKyc = freelancer.kycStatus === "VERIFIED" ? "UNVERIFIED" : "VERIFIED";
    try {
      await updateAdminFreelancer(freelancer._id, { kycStatus: nextKyc });
      fetchData();
    } catch (err) {
      alert(err.response?.data?.error?.message || "Failed to update KYC status");
    }
  };

  const handleSettingsSubmit = async (e) => {
    e.preventDefault();
    setSettingsLoading(true);
    try {
      await updateFreelancerSettings({
        ...settings,
        commissionValue: Number(settings.commissionValue),
        societyDiscountValue: Number(settings.societyDiscountValue),
        payoutHoldDays: Number(settings.payoutHoldDays),
        renewalCommissionPercent: Number(settings.renewalCommissionPercent),
        silverMinPaid: Number(settings.silverMinPaid),
        silverBonus: Number(settings.silverBonus),
        goldMinPaid: Number(settings.goldMinPaid),
        goldBonus: Number(settings.goldBonus),
        platinumMinPaid: Number(settings.platinumMinPaid),
        platinumBonus: Number(settings.platinumBonus),
      });
      setShowSettingsModal(false);
      alert("Freelancer program settings updated!");
    } catch (err) {
      alert(err.response?.data?.error?.message || "Failed to update settings");
    } finally {
      setSettingsLoading(false);
    }
  };

  const summary = commData?.summary || {
    totalFreelancers: 0,
    totalClicks: 0,
    totalFormOpens: 0,
    totalQuotes: 0,
    totalReferred: 0,
    paidSocieties: 0,
    unpaidSocieties: 0,
    pendingPayoutCount: 0,
    pendingPayoutAmount: 0,
    requestedPayoutCount: 0,
    requestedPayoutAmount: 0,
    paidOutCount: 0,
    paidOutAmount: 0,
  };

  return (
    <div className="mx-auto max-w-7xl space-y-6 p-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h1 className="flex items-center gap-2 text-2xl font-bold text-on-surface">
            <span className="material-symbols-outlined text-3xl text-primary">handshake</span>
            Freelancer Affiliates &amp; Payouts
          </h1>
          <p className="text-sm text-on-surface-variant">
            Funnel analytics, tier rewards, KYC verification, withdrawal requests, and payout settlement.
          </p>
        </div>
        <button
          type="button"
          onClick={() => setShowSettingsModal(true)}
          className="inline-flex cursor-pointer items-center gap-2 rounded-xl border border-outline-variant bg-surface-container-high px-4 py-2.5 text-sm font-medium text-on-surface shadow-sm transition-colors hover:bg-surface-container"
        >
          <span className="material-symbols-outlined text-[20px]">settings</span>
          Commission &amp; Tier Settings
        </button>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="flex items-center justify-between rounded-2xl border border-outline-variant bg-surface-container-lowest p-5 shadow-sm">
          <div>
            <p className="text-xs font-medium uppercase tracking-wider text-outline">
              Funnel &amp; Societies
            </p>
            <h3 className="mt-1 text-2xl font-bold text-on-surface">{summary.totalReferred}</h3>
            <p className="mt-1 text-xs text-on-surface-variant">
              <span className="font-semibold text-emerald-600">{summary.paidSocieties} Paid</span> •{" "}
              {summary.totalClicks} Clicks • {summary.totalQuotes} WA Quotes
            </p>
          </div>
          <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-primary-container text-on-primary-container">
            <span className="material-symbols-outlined text-2xl">insights</span>
          </div>
        </div>

        <div className="flex items-center justify-between rounded-2xl border border-purple-500/20 bg-purple-500/10 p-5 shadow-sm">
          <div>
            <p className="text-xs font-medium uppercase tracking-wider text-purple-800">
              Withdrawal Requests
            </p>
            <h3 className="mt-1 text-2xl font-bold text-purple-950">
              ₹{(summary.requestedPayoutAmount || 0).toLocaleString("en-IN")}
            </h3>
            <p className="mt-1 text-xs text-purple-800/80">
              {summary.requestedPayoutCount} requested • {summary.pendingPayoutCount} total pending
            </p>
          </div>
          <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-purple-600 text-white shadow-sm">
            <span className="material-symbols-outlined text-2xl">schedule_send</span>
          </div>
        </div>

        <div className="flex items-center justify-between rounded-2xl border border-emerald-500/20 bg-emerald-500/10 p-5 shadow-sm">
          <div>
            <p className="text-xs font-medium uppercase tracking-wider text-emerald-800">
              Total Paid Out
            </p>
            <h3 className="mt-1 text-2xl font-bold text-emerald-950">
              ₹{(summary.paidOutAmount || 0).toLocaleString("en-IN")}
            </h3>
            <p className="mt-1 text-xs text-emerald-800/80">
              {summary.paidOutCount} payout(s) settled
            </p>
          </div>
          <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-emerald-600 text-white shadow-sm">
            <span className="material-symbols-outlined text-2xl">paid</span>
          </div>
        </div>

        <div className="flex items-center justify-between rounded-2xl border border-outline-variant bg-surface-container-lowest p-5 shadow-sm">
          <div>
            <p className="text-xs font-medium uppercase tracking-wider text-outline">
              Base Commission
            </p>
            <h3 className="mt-1 text-2xl font-bold text-on-surface">
              {settings.commissionType === "PERCENTAGE"
                ? `${settings.commissionValue}%`
                : `₹${settings.commissionValue}`}
            </h3>
            <p className="mt-1 text-xs text-on-surface-variant">
              {summary.totalFreelancers} partners • {settings.renewalCommissionPercent || 0}% renewal
            </p>
          </div>
          <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-secondary-container text-on-secondary-container">
            <span className="material-symbols-outlined text-2xl">percent</span>
          </div>
        </div>
      </div>

      {/* Tabs + Filters */}
      <div className="flex flex-col justify-between gap-4 rounded-2xl border border-outline-variant bg-surface-container-lowest p-4 shadow-sm md:flex-row md:items-center">
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => {
              setActiveTab("commissions");
              setPage(1);
            }}
            className={`cursor-pointer rounded-xl px-4 py-2 text-xs font-bold transition-colors ${
              activeTab === "commissions"
                ? "bg-primary text-white shadow-sm"
                : "bg-surface-container text-on-surface-variant hover:bg-surface-container-high"
            }`}
          >
            Referred Societies &amp; Payouts
          </button>
          <button
            type="button"
            onClick={() => {
              setActiveTab("partners");
              setPage(1);
            }}
            className={`cursor-pointer rounded-xl px-4 py-2 text-xs font-bold transition-colors ${
              activeTab === "partners"
                ? "bg-primary text-white shadow-sm"
                : "bg-surface-container text-on-surface-variant hover:bg-surface-container-high"
            }`}
          >
            Registered Freelancers
          </button>

          {activeTab === "commissions" && (
            <>
              <span className="mx-1 hidden h-5 w-px bg-outline-variant sm:inline-block" />
              <button
                type="button"
                onClick={() => {
                  setPayoutFilter("");
                  setSocietyStatusFilter("");
                  setPage(1);
                }}
                className={`cursor-pointer rounded-lg px-3 py-1.5 text-xs font-semibold ${
                  payoutFilter === "" && societyStatusFilter === ""
                    ? "bg-on-surface text-white"
                    : "bg-surface-container-low text-on-surface-variant"
                }`}
              >
                All
              </button>
              <button
                type="button"
                onClick={() => {
                  setPayoutFilter("PAYOUT_REQUESTED");
                  setSocietyStatusFilter("");
                  setPage(1);
                }}
                className={`cursor-pointer rounded-lg px-3 py-1.5 text-xs font-semibold ${
                  payoutFilter === "PAYOUT_REQUESTED"
                    ? "bg-purple-600 text-white"
                    : "bg-purple-500/10 text-purple-800"
                }`}
              >
                Requested ({summary.requestedPayoutCount || 0})
              </button>
              <button
                type="button"
                onClick={() => {
                  setPayoutFilter("PENDING_PAYOUT");
                  setSocietyStatusFilter("");
                  setPage(1);
                }}
                className={`cursor-pointer rounded-lg px-3 py-1.5 text-xs font-semibold ${
                  payoutFilter === "PENDING_PAYOUT"
                    ? "bg-amber-600 text-white"
                    : "bg-amber-500/10 text-amber-800"
                }`}
              >
                Pending Hold
              </button>
              <button
                type="button"
                onClick={() => {
                  setPayoutFilter("PAYOUT_PAID");
                  setSocietyStatusFilter("");
                  setPage(1);
                }}
                className={`cursor-pointer rounded-lg px-3 py-1.5 text-xs font-semibold ${
                  payoutFilter === "PAYOUT_PAID"
                    ? "bg-emerald-600 text-white"
                    : "bg-emerald-500/10 text-emerald-800"
                }`}
              >
                Paid Out
              </button>
              <button
                type="button"
                onClick={() => {
                  setSocietyStatusFilter("REGISTERED");
                  setPayoutFilter("");
                  setPage(1);
                }}
                className={`cursor-pointer rounded-lg px-3 py-1.5 text-xs font-semibold ${
                  societyStatusFilter === "REGISTERED"
                    ? "bg-slate-700 text-white"
                    : "bg-surface-container-low text-on-surface-variant"
                }`}
              >
                Unpaid Societies
              </button>
            </>
          )}
        </div>

        <div className="relative w-full md:w-72">
          <span className="material-symbols-outlined absolute left-3 top-2.5 text-[20px] text-outline">
            search
          </span>
          <input
            type="text"
            placeholder="Search freelancer, code, society..."
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              setPage(1);
            }}
            className="w-full rounded-xl border border-outline-variant bg-surface-container-low py-2 pl-9 pr-4 text-sm focus:border-primary focus:outline-none"
          />
        </div>
      </div>

      {/* Table */}
      <div className="overflow-hidden rounded-2xl border border-outline-variant bg-surface-container-lowest shadow-sm">
        {loading ? (
          <div className="flex flex-col items-center gap-2 p-12 text-center text-on-surface-variant">
            <span className="material-symbols-outlined animate-spin text-4xl text-primary">
              progress_activity
            </span>
            <p>Loading freelancer data...</p>
          </div>
        ) : activeTab === "commissions" ? (
          !commData?.commissions?.length ? (
            <div className="p-12 text-center text-on-surface-variant">
              <span className="material-symbols-outlined mb-2 text-4xl text-outline">handshake</span>
              <p className="font-semibold text-on-surface">No freelancer referrals found</p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full border-collapse text-left text-sm">
                <thead>
                  <tr className="border-b border-outline-variant bg-surface-container-low text-xs uppercase tracking-wider text-outline">
                    <th className="px-4 py-3.5 font-semibold">Freelancer</th>
                    <th className="px-4 py-3.5 font-semibold">Referred Society</th>
                    <th className="px-4 py-3.5 font-semibold">Society Payment</th>
                    <th className="px-4 py-3.5 font-semibold">Commission</th>
                    <th className="px-4 py-3.5 font-semibold">Payout Status</th>
                    <th className="px-4 py-3.5 text-right font-semibold">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-outline-variant">
                  {commData.commissions.map((item) => {
                    const fl = item.freelancer || {};
                    const soc = item.referredSociety || {};
                    const canPay =
                      item.payoutStatus === "PENDING_PAYOUT" ||
                      item.payoutStatus === "PAYOUT_REQUESTED";
                    return (
                      <tr key={item._id} className="hover:bg-surface-container-low/50">
                        <td className="px-4 py-3.5">
                          <div className="font-semibold text-on-surface">
                            {fl.name || item.freelancerNameSnapshot}
                          </div>
                          <div className="font-mono text-xs text-primary">{item.freelancerCodeUsed}</div>
                          <div className="text-xs text-on-surface-variant">
                            {fl.phone} {fl.upiId ? `• UPI: ${fl.upiId}` : ""}
                            {fl.panNumber ? ` • PAN: ${fl.panNumber}` : ""}
                          </div>
                        </td>
                        <td className="px-4 py-3.5">
                          <div className="font-semibold text-on-surface">
                            {soc.name || item.societyNameSnapshot}
                          </div>
                          <div className="text-xs text-on-surface-variant">
                            {[soc.city, soc.state].filter(Boolean).join(", ")}
                            {soc.totalUnits ? ` • ${soc.totalUnits} units` : ""}
                          </div>
                          <div className="text-[11px] text-outline">
                            Account: <span className="capitalize">{soc.status || "pending"}</span>
                          </div>
                        </td>
                        <td className="px-4 py-3.5">
                          {item.societyStatus === "PAID" ? (
                            <div>
                              <span className="inline-flex rounded-full bg-emerald-500/15 px-2.5 py-0.5 text-xs font-semibold text-emerald-800">
                                Paid ₹{(item.subscriptionAmount || 0).toLocaleString("en-IN")}
                              </span>
                              {item.paidAt && (
                                <div className="mt-0.5 text-[11px] text-outline">
                                  {new Date(item.paidAt).toLocaleDateString()}
                                </div>
                              )}
                            </div>
                          ) : (
                            <span className="inline-flex rounded-full bg-amber-500/15 px-2.5 py-0.5 text-xs font-semibold text-amber-800">
                              Not Paid
                            </span>
                          )}
                        </td>
                        <td className="px-4 py-3.5">
                          <div className="font-bold text-on-surface">
                            ₹{(item.commissionAmount || 0).toLocaleString("en-IN")}
                          </div>
                          {item.tierBonusAmount > 0 && (
                            <div className="text-[11px] text-emerald-700">
                              {item.tierName} (+₹{item.tierBonusAmount})
                            </div>
                          )}
                        </td>
                        <td className="px-4 py-3.5">
                          {item.payoutStatus === "PAYOUT_PAID" ? (
                            <div>
                              <span className="inline-flex rounded-full bg-emerald-500/15 px-2.5 py-0.5 text-xs font-semibold text-emerald-800">
                                Paid Out
                              </span>
                              <div className="mt-0.5 font-mono text-[11px] text-on-surface-variant">
                                {item.payoutTransactionId}
                              </div>
                            </div>
                          ) : item.payoutStatus === "PAYOUT_REQUESTED" ? (
                            <div>
                              <span className="inline-flex rounded-full bg-purple-500/15 px-2.5 py-0.5 text-xs font-semibold text-purple-800">
                                Withdrawal Requested
                              </span>
                              {item.payoutRequestedAt && (
                                <div className="mt-0.5 text-[11px] text-outline">
                                  on {new Date(item.payoutRequestedAt).toLocaleDateString()}
                                </div>
                              )}
                            </div>
                          ) : item.payoutStatus === "PENDING_PAYOUT" ? (
                            <span className="inline-flex rounded-full bg-blue-500/15 px-2.5 py-0.5 text-xs font-semibold text-blue-800">
                              Pending Payout
                            </span>
                          ) : (
                            <span className="text-xs text-outline">Not Eligible Yet</span>
                          )}
                        </td>
                        <td className="px-4 py-3.5 text-right">
                          {canPay && (
                            <button
                              type="button"
                              onClick={() => openMarkPaidModal(item)}
                              className="cursor-pointer rounded-lg bg-primary px-3 py-1.5 text-xs font-semibold text-white hover:bg-primary-hover"
                            >
                              Mark Paid
                            </button>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )
        ) : !partnersData?.freelancers?.length ? (
          <div className="p-12 text-center text-on-surface-variant">
            <p className="font-semibold text-on-surface">No freelancers registered yet</p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-left text-sm">
              <thead>
                <tr className="border-b border-outline-variant bg-surface-container-low text-xs uppercase tracking-wider text-outline">
                  <th className="px-4 py-3.5 font-semibold">Partner</th>
                  <th className="px-4 py-3.5 font-semibold">Code, Tier &amp; Funnel</th>
                  <th className="px-4 py-3.5 font-semibold">Payout &amp; PAN</th>
                  <th className="px-4 py-3.5 font-semibold">Performance</th>
                  <th className="px-4 py-3.5 font-semibold">Status &amp; KYC</th>
                  <th className="px-4 py-3.5 text-right font-semibold">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-outline-variant">
                {partnersData.freelancers.map((fl) => (
                  <tr key={fl._id} className="hover:bg-surface-container-low/50">
                    <td className="px-4 py-3.5">
                      <div className="font-semibold text-on-surface">{fl.name}</div>
                      <div className="text-xs text-on-surface-variant">
                        {fl.email} • {fl.phone}
                      </div>
                    </td>
                    <td className="px-4 py-3.5 text-xs">
                      <div className="flex items-center gap-1.5">
                        <span className="font-mono font-bold text-primary">{fl.freelancerCode}</span>
                        <span className="rounded bg-amber-100 px-1.5 py-0.5 text-[10px] font-bold text-amber-900">
                          {fl.tierName || "Starter"}
                        </span>
                      </div>
                      <div className="mt-0.5 text-outline">
                        {fl.linkClicks || 0} clicks • {fl.formOpens || 0} forms •{" "}
                        {fl.whatsappQuotes || 0} WA quotes
                      </div>
                    </td>
                    <td className="px-4 py-3.5 text-xs">
                      <div>UPI: {fl.upiId || "Not added"}</div>
                      <div>PAN: {fl.panNumber || "Not added"}</div>
                      {fl.bankDetails?.accountNumber && (
                        <div className="text-outline">
                          Bank: ••••{fl.bankDetails.accountNumber.slice(-4)} ({fl.bankDetails.ifsc})
                        </div>
                      )}
                    </td>
                    <td className="px-4 py-3.5 text-xs">
                      <div>
                        <b>{fl.stats?.totalReferred || 0}</b> referred •{" "}
                        <b className="text-emerald-700">{fl.stats?.paidCount || 0}</b> paid
                      </div>
                      <div className="text-outline">
                        Pending: ₹{(fl.stats?.pendingPayout || 0).toLocaleString("en-IN")} | Paid: ₹
                        {(fl.stats?.paidOut || 0).toLocaleString("en-IN")}
                      </div>
                    </td>
                    <td className="px-4 py-3.5 space-y-1">
                      <div>
                        <span
                          className={`inline-flex rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
                            fl.isActive
                              ? "bg-emerald-500/15 text-emerald-800"
                              : "bg-red-500/15 text-red-700"
                          }`}
                        >
                          {fl.isActive ? "Active" : "Suspended"}
                        </span>
                      </div>
                      <div>
                        <span
                          className={`inline-flex rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
                            fl.kycStatus === "VERIFIED"
                              ? "bg-blue-500/15 text-blue-800"
                              : "bg-slate-200 text-slate-700"
                          }`}
                        >
                          {fl.kycStatus === "VERIFIED" ? "KYC Verified" : "KYC Unverified"}
                        </span>
                      </div>
                    </td>
                    <td className="px-4 py-3.5 text-right space-x-1.5 whitespace-nowrap">
                      <button
                        type="button"
                        onClick={() => handleToggleKyc(fl)}
                        className="cursor-pointer rounded-lg border border-outline-variant px-2.5 py-1 text-xs font-semibold hover:bg-surface-container"
                      >
                        {fl.kycStatus === "VERIFIED" ? "Unverify KYC" : "Verify KYC"}
                      </button>
                      <button
                        type="button"
                        onClick={() => handleToggleFreelancerActive(fl)}
                        className="cursor-pointer rounded-lg border border-outline-variant px-2.5 py-1 text-xs font-semibold hover:bg-surface-container"
                      >
                        {fl.isActive ? "Suspend" : "Activate"}
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Mark Payout Paid Modal */}
      {selectedCommission && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4 backdrop-blur-xs">
          <div className="w-full max-w-md rounded-2xl border border-outline-variant bg-white p-6 shadow-xl">
            <h3 className="text-lg font-bold text-on-surface">Record Commission Payout</h3>
            <p className="mt-1 text-xs text-on-surface-variant">
              Partner:{" "}
              <b>
                {selectedCommission.freelancer?.name} ({selectedCommission.freelancerCodeUsed})
              </b>
              {selectedCommission.freelancer?.upiId && (
                <>
                  {" "}
                  • UPI: <code>{selectedCommission.freelancer.upiId}</code>
                </>
              )}
            </p>

            <form onSubmit={handleMarkPaidSubmit} className="mt-4 space-y-3 text-sm">
              <div>
                <label className="mb-1 block text-xs font-semibold text-on-surface-variant">
                  Commission Amount (₹)
                </label>
                <input
                  type="number"
                  min={0}
                  required
                  value={payoutForm.commissionAmount}
                  onChange={(e) =>
                    setPayoutForm((p) => ({ ...p, commissionAmount: e.target.value }))
                  }
                  className="w-full rounded-xl border border-outline-variant px-3 py-2"
                />
              </div>

              <div>
                <label className="mb-1 block text-xs font-semibold text-on-surface-variant">
                  Payment Method
                </label>
                <select
                  value={payoutForm.payoutMethod}
                  onChange={(e) => setPayoutForm((p) => ({ ...p, payoutMethod: e.target.value }))}
                  className="w-full rounded-xl border border-outline-variant px-3 py-2"
                >
                  <option value="UPI">UPI</option>
                  <option value="Bank Transfer">Bank Transfer (IMPS/NEFT)</option>
                  <option value="Other">Other</option>
                </select>
              </div>

              <div>
                <label className="mb-1 block text-xs font-semibold text-on-surface-variant">
                  UTR / Transaction Reference ID *
                </label>
                <input
                  type="text"
                  required
                  value={payoutForm.payoutTransactionId}
                  onChange={(e) =>
                    setPayoutForm((p) => ({ ...p, payoutTransactionId: e.target.value }))
                  }
                  placeholder="e.g. UTR4128991023"
                  className="w-full rounded-xl border border-outline-variant px-3 py-2 font-mono"
                />
              </div>

              <div>
                <label className="mb-1 block text-xs font-semibold text-on-surface-variant">
                  Notes (Optional)
                </label>
                <textarea
                  rows={2}
                  value={payoutForm.payoutNotes}
                  onChange={(e) => setPayoutForm((p) => ({ ...p, payoutNotes: e.target.value }))}
                  className="w-full rounded-xl border border-outline-variant px-3 py-2"
                />
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setSelectedCommission(null)}
                  className="rounded-xl border border-outline-variant px-4 py-2 text-xs font-semibold"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={payoutLoading}
                  className="rounded-xl bg-primary px-5 py-2 text-xs font-semibold text-white hover:bg-primary-hover disabled:opacity-60"
                >
                  {payoutLoading ? "Saving..." : "Confirm Payout"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Program & Tier Settings Modal */}
      {showSettingsModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4 backdrop-blur-xs">
          <div className="max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-2xl border border-outline-variant bg-white p-6 shadow-xl">
            <h3 className="text-lg font-bold text-on-surface">
              Freelancer Commission &amp; Tier Settings
            </h3>
            <form onSubmit={handleSettingsSubmit} className="mt-4 space-y-3 text-sm">
              <label className="flex items-center gap-2 text-xs font-semibold text-on-surface">
                <input
                  type="checkbox"
                  checked={settings.isProgramActive}
                  onChange={(e) =>
                    setSettings((s) => ({ ...s, isProgramActive: e.target.checked }))
                  }
                />
                Freelancer Affiliate Program Active
              </label>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="mb-1 block text-xs font-semibold text-on-surface-variant">
                    Commission Type
                  </label>
                  <select
                    value={settings.commissionType}
                    onChange={(e) =>
                      setSettings((s) => ({ ...s, commissionType: e.target.value }))
                    }
                    className="w-full rounded-xl border border-outline-variant px-3 py-2"
                  >
                    <option value="FLAT">Flat (₹ per society)</option>
                    <option value="PERCENTAGE">Percentage (%)</option>
                  </select>
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-on-surface-variant">
                    Base Commission Value
                  </label>
                  <input
                    type="number"
                    min={0}
                    value={settings.commissionValue}
                    onChange={(e) =>
                      setSettings((s) => ({ ...s, commissionValue: e.target.value }))
                    }
                    className="w-full rounded-xl border border-outline-variant px-3 py-2"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="mb-1 block text-xs font-semibold text-on-surface-variant">
                    Society Discount Type
                  </label>
                  <select
                    value={settings.societyDiscountType}
                    onChange={(e) =>
                      setSettings((s) => ({ ...s, societyDiscountType: e.target.value }))
                    }
                    className="w-full rounded-xl border border-outline-variant px-3 py-2"
                  >
                    <option value="FLAT">Flat (₹)</option>
                    <option value="PERCENTAGE">Percentage (%)</option>
                  </select>
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-on-surface-variant">
                    Society Discount Value
                  </label>
                  <input
                    type="number"
                    min={0}
                    value={settings.societyDiscountValue}
                    onChange={(e) =>
                      setSettings((s) => ({ ...s, societyDiscountValue: e.target.value }))
                    }
                    className="w-full rounded-xl border border-outline-variant px-3 py-2"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="mb-1 block text-xs font-semibold text-on-surface-variant">
                    Payout Hold Days
                  </label>
                  <input
                    type="number"
                    min={0}
                    max={90}
                    value={settings.payoutHoldDays}
                    onChange={(e) =>
                      setSettings((s) => ({ ...s, payoutHoldDays: e.target.value }))
                    }
                    className="w-full rounded-xl border border-outline-variant px-3 py-2"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-on-surface-variant">
                    Renewal Commission (%)
                  </label>
                  <input
                    type="number"
                    min={0}
                    max={50}
                    value={settings.renewalCommissionPercent}
                    onChange={(e) =>
                      setSettings((s) => ({ ...s, renewalCommissionPercent: e.target.value }))
                    }
                    className="w-full rounded-xl border border-outline-variant px-3 py-2"
                  />
                </div>
              </div>

              <div className="border-t border-outline-variant pt-3">
                <p className="mb-2 text-xs font-bold uppercase tracking-wider text-outline">
                  Partner Tier Milestones (Extra Bonus ₹ / Paid Society)
                </p>
                <div className="grid grid-cols-2 gap-2.5 text-xs">
                  <div>
                    <label className="mb-1 block text-on-surface-variant">Silver Min Paid</label>
                    <input
                      type="number"
                      min={1}
                      value={settings.silverMinPaid}
                      onChange={(e) =>
                        setSettings((s) => ({ ...s, silverMinPaid: e.target.value }))
                      }
                      className="w-full rounded-lg border border-outline-variant px-2.5 py-1.5"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-on-surface-variant">Silver Bonus (₹)</label>
                    <input
                      type="number"
                      min={0}
                      value={settings.silverBonus}
                      onChange={(e) =>
                        setSettings((s) => ({ ...s, silverBonus: e.target.value }))
                      }
                      className="w-full rounded-lg border border-outline-variant px-2.5 py-1.5"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-on-surface-variant">Gold Min Paid</label>
                    <input
                      type="number"
                      min={2}
                      value={settings.goldMinPaid}
                      onChange={(e) =>
                        setSettings((s) => ({ ...s, goldMinPaid: e.target.value }))
                      }
                      className="w-full rounded-lg border border-outline-variant px-2.5 py-1.5"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-on-surface-variant">Gold Bonus (₹)</label>
                    <input
                      type="number"
                      min={0}
                      value={settings.goldBonus}
                      onChange={(e) => setSettings((s) => ({ ...s, goldBonus: e.target.value }))}
                      className="w-full rounded-lg border border-outline-variant px-2.5 py-1.5"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-on-surface-variant">Platinum Min Paid</label>
                    <input
                      type="number"
                      min={3}
                      value={settings.platinumMinPaid}
                      onChange={(e) =>
                        setSettings((s) => ({ ...s, platinumMinPaid: e.target.value }))
                      }
                      className="w-full rounded-lg border border-outline-variant px-2.5 py-1.5"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-on-surface-variant">Platinum Bonus (₹)</label>
                    <input
                      type="number"
                      min={0}
                      value={settings.platinumBonus}
                      onChange={(e) =>
                        setSettings((s) => ({ ...s, platinumBonus: e.target.value }))
                      }
                      className="w-full rounded-lg border border-outline-variant px-2.5 py-1.5"
                    />
                  </div>
                </div>
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowSettingsModal(false)}
                  className="rounded-xl border border-outline-variant px-4 py-2 text-xs font-semibold"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={settingsLoading}
                  className="rounded-xl bg-primary px-5 py-2 text-xs font-semibold text-white hover:bg-primary-hover disabled:opacity-60"
                >
                  {settingsLoading ? "Saving..." : "Save Settings"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
