/**
 * @file AdminHomeAdsPage.js
 * @description Superadmin manager for the 16:9 Featured / Sponsored ad cards displayed
 * inside the Home screen strip on both the Mobile App and Web Dashboard.
 *
 * API & State:
 * - Reads current `homeAds` settings via `getAdminAppConfig` (`src/lib/appConfig.js`).
 * - Uploads 16:9 creative assets via `uploadHomeAdImage` and saves the entire ordered ad
 *   list plus global visibility flag via `updateHomeAds`.
 * - Reuses `HomeAdSlot` (`src/features/dashboard/HomeAdSlot.js`) to preview the live strip.
 *
 * Admin Workflow:
 * - Toggle the global ads section on/off, upload or paste an image URL with optional headline,
 *   CTA, and target link (max 20 items), reorder/pause/edit/delete entries, and inspect both
 *   the single-card draft preview and the full live strip preview.
 */
import { useState, useEffect, useRef, useCallback } from "react";
import {
  getAdminAppConfig,
  updateHomeAds,
  uploadHomeAdImage,
} from "../../lib/appConfig";
import HomeAdSlot from "../dashboard/HomeAdSlot";

// Default blank values for the add/edit ad creative form.
const EMPTY_FORM = {
  imageUrl: "",
  title: "",
  ctaLabel: "",
  targetUrl: "",
  isActive: true,
};

export default function AdminHomeAdsPage() {
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [enabled, setEnabled] = useState(true);
  const [items, setItems] = useState([]);
  const [meta, setMeta] = useState({ updatedAt: null, updatedBy: null });
  const [editingIndex, setEditingIndex] = useState(null);
  const [form, setForm] = useState(EMPTY_FORM);
  const [successMessage, setSuccessMessage] = useState("");
  const [errorMessage, setErrorMessage] = useState("");
  const fileInputRef = useRef(null);

  // Normalizes the server's `homeAds` payload into local visibility, items, and audit metadata.
  const applyServerState = useCallback((homeAdsData) => {
    const safe = homeAdsData || { enabled: true, items: [] };
    setEnabled(safe.enabled ?? true);
    setItems(Array.isArray(safe.items) ? safe.items : []);
    setMeta({
      updatedAt: safe.updatedAt || null,
      updatedBy: safe.updatedBy || null,
    });
  }, []);

  // Fetches remote home-ads configuration from `/app-config` on mount or manual refresh.
  const fetchConfig = useCallback(async () => {
    setLoading(true);
    setErrorMessage("");
    try {
      const res = await getAdminAppConfig();
      applyServerState(res.data?.data?.homeAds);
    } catch (err) {
      console.error("Failed to fetch home ads config:", err);
      setErrorMessage("Could not load home ads configuration.");
    } finally {
      setLoading(false);
    }
  }, [applyServerState]);

  useEffect(() => {
    fetchConfig();
  }, [fetchConfig]);

  // Sends the full normalized ad list (re-indexed via `order: idx`) and global `enabled`
  // flag to the backend. Returns a boolean so callers know whether to clear the form.
  const persistAds = async (nextEnabled, nextItems, successText) => {
    setSaving(true);
    setSuccessMessage("");
    setErrorMessage("");
    try {
      const payloadItems = nextItems.map((ad, idx) => ({
        imageUrl: String(ad.imageUrl || "").trim(),
        title: String(ad.title || "").trim(),
        ctaLabel: String(ad.ctaLabel || "").trim(),
        targetUrl: String(ad.targetUrl || "").trim(),
        isActive: ad.isActive !== false,
        order: idx,
      }));
      const res = await updateHomeAds({
        enabled: nextEnabled,
        items: payloadItems,
      });
      applyServerState(res.data?.data?.homeAds);
      if (successText) {
        setSuccessMessage(successText);
      }
      return true;
    } catch (err) {
      const msg =
        err.response?.data?.error?.message ||
        err.response?.data?.message ||
        "Failed to save home ads configuration.";
      setErrorMessage(msg);
      return false;
    } finally {
      setSaving(false);
    }
  };

  // Uploads the selected creative file and stores the returned public URL in the form.
  // Resets the hidden `<input type="file">` afterward so the same file can be re-picked.
  const handleImageFileChange = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploading(true);
    setErrorMessage("");
    try {
      const res = await uploadHomeAdImage(file);
      const url = res.data?.data?.url;
      if (!url) {
        throw new Error("Image URL not returned from server.");
      }
      setForm((prev) => ({ ...prev, imageUrl: url }));
    } catch (err) {
      const msg =
        err.response?.data?.error?.message ||
        err.response?.data?.message ||
        err.message ||
        "Failed to upload ad image.";
      setErrorMessage(msg);
    } finally {
      setUploading(false);
      if (fileInputRef.current) {
        fileInputRef.current.value = "";
      }
    }
  };

  // Validates that the image URL (and optional click-through target URL) use http/https,
  // then appends a new ad or replaces the item being edited and publishes immediately.
  const handleSubmitAd = async (e) => {
    e.preventDefault();
    const cleanImage = form.imageUrl.trim();
    const cleanTarget = form.targetUrl.trim();

    if (!cleanImage) {
      setErrorMessage("Please upload a 16:9 image or enter an image URL.");
      return;
    }
    if (!/^https?:\/\//i.test(cleanImage)) {
      setErrorMessage("Image URL must start with http:// or https://.");
      return;
    }
    if (cleanTarget && !/^https?:\/\//i.test(cleanTarget)) {
      setErrorMessage("Target URL must start with http:// or https://.");
      return;
    }

    const nextAd = {
      imageUrl: cleanImage,
      title: form.title.trim(),
      ctaLabel: form.ctaLabel.trim(),
      targetUrl: cleanTarget,
      isActive: form.isActive !== false,
    };

    const nextItems =
      editingIndex !== null
        ? items.map((item, idx) => (idx === editingIndex ? { ...item, ...nextAd } : item))
        : [...items, nextAd];

    const ok = await persistAds(
      enabled,
      nextItems,
      editingIndex !== null
        ? "Ad updated and published!"
        : "New ad added and published!"
    );

    if (ok) {
      setForm(EMPTY_FORM);
      setEditingIndex(null);
    }
  };

  // Persists the global visibility switch for the entire Featured/Sponsored strip.
  const handleToggleGlobal = async () => {
    const nextEnabled = !enabled;
    await persistAds(
      nextEnabled,
      items,
      nextEnabled
        ? "Sponsored ads section enabled on Home screen."
        : "Sponsored ads section hidden from Home screen."
    );
  };

  // Pauses or reactivates a single ad card while preserving its position and metadata.
  const handleToggleItemActive = async (index) => {
    const nextItems = items.map((item, idx) =>
      idx === index ? { ...item, isActive: item.isActive === false } : item
    );
    const turnedOn = nextItems[index].isActive;
    await persistAds(
      enabled,
      nextItems,
      turnedOn ? "Ad activated." : "Ad paused."
    );
  };

  // Moves an ad one slot backward (`-1`) or forward (`+1`) and persists the new ordering.
  const handleMoveItem = async (index, direction) => {
    const target = index + direction;
    if (target < 0 || target >= items.length) return;
    const nextItems = [...items];
    const [moved] = nextItems.splice(index, 1);
    nextItems.splice(target, 0, moved);
    await persistAds(enabled, nextItems, "Ad order updated.");
  };

  // Removes an ad at `index`, keeping `editingIndex` aligned if another row was open in the form.
  const handleDeleteItem = async (index) => {
    const nextItems = items.filter((_, idx) => idx !== index);
    if (editingIndex === index) {
      setEditingIndex(null);
      setForm(EMPTY_FORM);
    } else if (editingIndex !== null && editingIndex > index) {
      setEditingIndex(editingIndex - 1);
    }
    await persistAds(enabled, nextItems, "Ad removed.");
  };

  // Populates the form with an existing ad's fields for editing.
  const startEditItem = (index) => {
    const item = items[index];
    if (!item) return;
    setEditingIndex(index);
    setForm({
      imageUrl: item.imageUrl || "",
      title: item.title || "",
      ctaLabel: item.ctaLabel || "",
      targetUrl: item.targetUrl || "",
      isActive: item.isActive !== false,
    });
    setErrorMessage("");
    setSuccessMessage("");
  };

  // Subset of ads currently eligible to render in the live resident strip preview.
  const activeAdsForPreview = enabled
    ? items.filter((item) => item.isActive !== false && item.imageUrl)
    : [];

  return (
    <div className="mx-auto max-w-6xl space-y-6 pb-12">
      {/* Header */}
      <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">
            Home Screen Ads (Featured / Sponsored)
          </h1>
          <p className="text-sm text-slate-600">
            Upload and manage 16:9 landscape ad cards displayed in the Home screen Featured strip on Mobile App and Web Dashboard.
          </p>
        </div>
        <button
          type="button"
          onClick={fetchConfig}
          disabled={loading}
          className="inline-flex items-center gap-1.5 self-start rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm font-medium text-slate-700 shadow-sm hover:bg-slate-50 disabled:opacity-50"
        >
          <span className={`material-symbols-outlined text-[18px] ${loading ? "animate-spin" : ""}`}>
            sync
          </span>
          Refresh
        </button>
      </div>

      {successMessage && (
        <div className="flex items-start gap-3 rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-emerald-900">
          <span className="material-symbols-outlined mt-0.5 text-[22px] text-emerald-600">
            check_circle
          </span>
          <div className="flex-1 text-sm font-medium">{successMessage}</div>
          <button
            type="button"
            onClick={() => setSuccessMessage("")}
            className="text-emerald-700 hover:text-emerald-900"
          >
            <span className="material-symbols-outlined text-[18px]">close</span>
          </button>
        </div>
      )}

      {errorMessage && (
        <div className="flex items-start gap-3 rounded-xl border border-rose-200 bg-rose-50 p-4 text-rose-900">
          <span className="material-symbols-outlined mt-0.5 text-[22px] text-rose-600">
            error
          </span>
          <div className="flex-1 text-sm font-medium">{errorMessage}</div>
          <button
            type="button"
            onClick={() => setErrorMessage("")}
            className="text-rose-700 hover:text-rose-900"
          >
            <span className="material-symbols-outlined text-[18px]">close</span>
          </button>
        </div>
      )}

      {/* Global Toggle Bar: controls whether the Featured/Sponsored strip renders on Home */}
      <div className="flex flex-col gap-3 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:flex-row sm:items-center sm:justify-between">
        <div>
          <div className="flex items-center gap-2">
            <p className="text-sm font-bold text-slate-900">
              Show Sponsored Ads Slot on Home Screen
            </p>
            <span
              className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
                enabled && activeAdsForPreview.length > 0
                  ? "bg-emerald-100 text-emerald-800"
                  : "bg-slate-100 text-slate-600"
              }`}
            >
              {enabled
                ? activeAdsForPreview.length > 0
                  ? `${activeAdsForPreview.length} LIVE`
                  : "NO ACTIVE ADS"
                : "HIDDEN"}
            </span>
          </div>
          <p className="text-xs text-slate-500">
            When disabled or when no active ads exist, the Home screen ad section stays completely hidden.
            {meta.updatedAt
              ? ` Last updated ${new Date(meta.updatedAt).toLocaleString()}${
                  meta.updatedBy?.name ? ` by ${meta.updatedBy.name}` : ""
                }.`
              : ""}
          </p>
        </div>

        <button
          type="button"
          onClick={handleToggleGlobal}
          disabled={loading || saving}
          aria-pressed={enabled}
          className={`relative inline-flex h-6 w-11 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 focus:outline-none ${
            enabled ? "bg-emerald-600" : "bg-slate-300"
          }`}
        >
          <span
            className={`pointer-events-none inline-block h-5 w-5 transform rounded-full bg-white shadow transition duration-200 ${
              enabled ? "translate-x-5" : "translate-x-0"
            }`}
          />
        </button>
      </div>

      {/* Add / Edit Ad Form + 16:9 Single-Card Draft Preview (capped at 20 ads) */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <form
          onSubmit={handleSubmitAd}
          className="space-y-4 rounded-2xl border border-slate-200 bg-white p-6 shadow-sm lg:col-span-8"
        >
          <div className="flex items-center justify-between">
            <h2 className="text-base font-bold text-slate-900">
              {editingIndex !== null ? `Edit Ad #${editingIndex + 1}` : "Add New Home Ad"}
            </h2>
            {editingIndex !== null && (
              <button
                type="button"
                onClick={() => {
                  setEditingIndex(null);
                  setForm(EMPTY_FORM);
                }}
                className="text-xs font-semibold text-slate-500 hover:text-slate-800"
              >
                Cancel Edit
              </button>
            )}
          </div>

          {/* Image Upload + URL */}
          <div>
            <label className="mb-1.5 block text-sm font-semibold text-slate-800">
              Ad Creative (16:9 Landscape Image) <span className="text-rose-500">*</span>
            </label>
            <div className="flex flex-col gap-2 sm:flex-row">
              <input
                type="url"
                value={form.imageUrl}
                onChange={(e) => setForm((prev) => ({ ...prev, imageUrl: e.target.value }))}
                placeholder="https://... or upload an image file"
                className="flex-1 rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-emerald-600 focus:outline-none focus:ring-2 focus:ring-emerald-600/20"
              />
              <input
                ref={fileInputRef}
                type="file"
                accept="image/*"
                onChange={handleImageFileChange}
                className="hidden"
              />
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                disabled={uploading || saving}
                className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-emerald-700 bg-emerald-50 px-4 py-2.5 text-sm font-semibold text-emerald-800 transition hover:bg-emerald-100 disabled:opacity-50"
              >
                <span className="material-symbols-outlined text-[18px]">upload</span>
                {uploading ? "Uploading..." : "Upload Image"}
              </button>
            </div>
            <p className="mt-1 text-xs text-slate-500">
              Recommended aspect ratio: 16:9 landscape (e.g., 1280×720 or 1920×1080), max 5 MB.
            </p>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label className="mb-1.5 block text-sm font-semibold text-slate-800">
                Headline / Title <span className="font-normal text-slate-400">(optional)</span>
              </label>
              <input
                type="text"
                maxLength={120}
                value={form.title}
                onChange={(e) => setForm((prev) => ({ ...prev, title: e.target.value }))}
                placeholder="e.g. Zero Brokerage Home Loans"
                className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-emerald-600 focus:outline-none focus:ring-2 focus:ring-emerald-600/20"
              />
            </div>

            <div>
              <label className="mb-1.5 block text-sm font-semibold text-slate-800">
                CTA Button Label <span className="font-normal text-slate-400">(optional)</span>
              </label>
              <input
                type="text"
                maxLength={40}
                value={form.ctaLabel}
                onChange={(e) => setForm((prev) => ({ ...prev, ctaLabel: e.target.value }))}
                placeholder="e.g. Learn More, Book Now"
                className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-emerald-600 focus:outline-none focus:ring-2 focus:ring-emerald-600/20"
              />
            </div>
          </div>

          <div>
            <label className="mb-1.5 block text-sm font-semibold text-slate-800">
              Target Click URL <span className="font-normal text-slate-400">(optional)</span>
            </label>
            <input
              type="url"
              value={form.targetUrl}
              onChange={(e) => setForm((prev) => ({ ...prev, targetUrl: e.target.value }))}
              placeholder="https://example.com/offer"
              className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-emerald-600 focus:outline-none focus:ring-2 focus:ring-emerald-600/20"
            />
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 pt-4">
            <label className="inline-flex cursor-pointer items-center gap-2 text-sm font-medium text-slate-700">
              <input
                type="checkbox"
                checked={form.isActive}
                onChange={(e) => setForm((prev) => ({ ...prev, isActive: e.target.checked }))}
                className="h-4 w-4 rounded border-slate-300 text-emerald-600 focus:ring-emerald-600"
              />
              Active immediately after saving
            </label>

            <button
              type="submit"
              disabled={saving || uploading || (editingIndex === null && items.length >= 20)}
              className="inline-flex items-center gap-2 rounded-xl bg-emerald-700 px-5 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-emerald-800 disabled:opacity-50"
            >
              <span className="material-symbols-outlined text-[18px]">
                {editingIndex !== null ? "save" : "add_circle"}
              </span>
              {saving
                ? "Saving..."
                : editingIndex !== null
                  ? "Update & Publish"
                  : "Add & Publish Ad"}
            </button>
          </div>
        </form>

        {/* Single Card Draft Preview */}
        <div className="flex flex-col items-center justify-center rounded-2xl border border-slate-200 bg-slate-50 p-5 lg:col-span-4">
          <p className="mb-3 self-start text-xs font-bold uppercase tracking-wider text-slate-500">
            16:9 Card Preview
          </p>
          <div className="relative aspect-[16/9] w-full max-w-xs overflow-hidden rounded-2xl border border-black/10 bg-slate-200 shadow-sm">
            {form.imageUrl.trim() ? (
              <img
                src={form.imageUrl.trim()}
                alt={form.title || "Ad Preview"}
                className="h-full w-full object-cover"
              />
            ) : (
              <div className="flex h-full w-full flex-col items-center justify-center p-4 text-center text-xs text-slate-500">
                <span className="material-symbols-outlined mb-1 text-3xl text-slate-400">
                  image
                </span>
                Upload or paste a 16:9 image to preview
              </div>
            )}
            <span className="absolute left-2.5 top-2.5 rounded-md bg-black/55 px-1.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-white">
              Ad
            </span>
            {(form.title.trim() || form.ctaLabel.trim()) && (
              <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/80 via-black/40 to-transparent p-3 text-white">
                {form.title.trim() && (
                  <p className="line-clamp-2 text-xs font-bold leading-snug">
                    {form.title.trim()}
                  </p>
                )}
                {form.ctaLabel.trim() && (
                  <span className="mt-1.5 inline-flex items-center gap-1 rounded-full bg-white/20 px-2.5 py-0.5 text-[11px] font-semibold">
                    {form.ctaLabel.trim()}
                    <span className="material-symbols-outlined text-[13px]">
                      arrow_forward
                    </span>
                  </span>
                )}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Configured Ads List: reorder, pause/activate, edit, or delete saved creatives */}
      <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
        <div className="mb-4 flex items-center justify-between">
          <h2 className="text-base font-bold text-slate-900">
            Configured Home Ads ({items.length} / 20)
          </h2>
        </div>

        {loading ? (
          <p className="py-8 text-center text-sm text-slate-500">Loading ads...</p>
        ) : items.length === 0 ? (
          <div className="rounded-xl border border-dashed border-slate-300 bg-slate-50 py-10 text-center text-sm text-slate-500">
            No ads added yet. Use the form above to add your first 16:9 ad card.
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {items.map((ad, idx) => (
              <div
                key={ad.id || idx}
                className={`flex gap-3 rounded-xl border p-3 ${
                  ad.isActive !== false
                    ? "border-slate-200 bg-white"
                    : "border-slate-200 bg-slate-50 opacity-75"
                }`}
              >
                <div className="aspect-[16/9] w-32 shrink-0 self-start overflow-hidden rounded-lg bg-slate-100">
                  <img
                    src={ad.imageUrl}
                    alt={ad.title || `Ad ${idx + 1}`}
                    className="h-full w-full object-cover"
                  />
                </div>
                <div className="flex min-w-0 flex-1 flex-col justify-between">
                  <div>
                    <div className="flex items-center justify-between gap-1">
                      <span className="text-[11px] font-bold text-slate-400">
                        #{idx + 1}
                      </span>
                      <span
                        className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${
                          ad.isActive !== false
                            ? "bg-emerald-100 text-emerald-800"
                            : "bg-slate-200 text-slate-600"
                        }`}
                      >
                        {ad.isActive !== false ? "ACTIVE" : "PAUSED"}
                      </span>
                    </div>
                    <p className="mt-1 truncate text-sm font-semibold text-slate-900">
                      {ad.title || "(No title)"}
                    </p>
                    {ad.ctaLabel && (
                      <p className="truncate text-xs text-emerald-700">
                        CTA: {ad.ctaLabel}
                      </p>
                    )}
                    {ad.targetUrl && (
                      <p className="truncate text-[11px] text-slate-500">
                        {ad.targetUrl}
                      </p>
                    )}
                  </div>

                  <div className="mt-2 flex flex-wrap items-center gap-1">
                    <button
                      type="button"
                      onClick={() => handleMoveItem(idx, -1)}
                      disabled={idx === 0 || saving}
                      title="Move up"
                      className="rounded-md border border-slate-200 p-1 text-slate-600 hover:bg-slate-100 disabled:opacity-30"
                    >
                      <span className="material-symbols-outlined text-[15px]">
                        arrow_back
                      </span>
                    </button>
                    <button
                      type="button"
                      onClick={() => handleMoveItem(idx, 1)}
                      disabled={idx === items.length - 1 || saving}
                      title="Move down"
                      className="rounded-md border border-slate-200 p-1 text-slate-600 hover:bg-slate-100 disabled:opacity-30"
                    >
                      <span className="material-symbols-outlined text-[15px]">
                        arrow_forward
                      </span>
                    </button>
                    <button
                      type="button"
                      onClick={() => handleToggleItemActive(idx)}
                      disabled={saving}
                      className="rounded-md border border-slate-200 px-2 py-1 text-[11px] font-semibold text-slate-700 hover:bg-slate-100"
                    >
                      {ad.isActive !== false ? "Pause" : "Activate"}
                    </button>
                    <button
                      type="button"
                      onClick={() => startEditItem(idx)}
                      disabled={saving}
                      className="rounded-md border border-slate-200 px-2 py-1 text-[11px] font-semibold text-slate-700 hover:bg-slate-100"
                    >
                      Edit
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDeleteItem(idx)}
                      disabled={saving}
                      className="rounded-md border border-rose-200 px-2 py-1 text-[11px] font-semibold text-rose-700 hover:bg-rose-50"
                    >
                      Delete
                    </button>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Live HomeAdSlot Strip Preview: renders active ads exactly as residents see them */}
      {activeAdsForPreview.length > 0 && (
        <div className="rounded-2xl border border-slate-200 bg-slate-50 p-5">
          <p className="mb-3 text-xs font-bold uppercase tracking-wider text-slate-500">
            Live Resident Home Strip Preview
          </p>
          <HomeAdSlot ads={activeAdsForPreview} />
        </div>
      )}
    </div>
  );
}
