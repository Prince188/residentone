/**
 * @file AdminDailyThoughtPage.js
 * @description Superadmin console for managing the daily Hindi good thought ("आज का सुविचार")
 * card displayed below the greeting on the ResidentOne mobile app Home screen.
 *
 * API & State:
 * - Reads and mutates remote `dailyThought` config via `getAdminAppConfig`,
 *   `updateDailyThought`, `addLibraryThought`, `updateLibraryThought`,
 *   `deleteLibraryThought`, and `resetLibraryThoughts` (`src/lib/appConfig.js`).
 * - Supports two scheduling modes: automatic 365-day rotation (advances at 00:00 IST)
 *   and special-day custom quote overrides (either for today only or until cleared).
 *
 * Admin Workflow:
 * - Toggle visibility of the home screen card, switch between auto rotation and pinned
 *   custom quotes with live mobile card preview, and browse/search/CRUD/reset the full
 *   paginated rotation library.
 */
import { useState, useEffect, useMemo, useCallback } from "react";
import {
  getAdminAppConfig,
  updateDailyThought,
  addLibraryThought,
  updateLibraryThought,
  deleteLibraryThought,
  resetLibraryThoughts,
} from "../../lib/appConfig";

// Quick-fill Hindi quote presets shown inside the custom override editor.
const SAMPLE_HINDI_THOUGHTS = [
  {
    text: "सुबह की एक सकारात्मक सोच आपका पूरा दिन खूबसूरत बना सकती है।",
    author: "सुविचार",
  },
  {
    text: "अच्छे पड़ोसी और स्नेही समाज जीवन को घर से भी अधिक सुंदर बनाते हैं।",
    author: "सुविचार",
  },
  {
    text: "धीरज और विनम्रता से हर कठिन राह भी आसान हो जाती है।",
    author: "सुविचार",
  },
  {
    text: "जहाँ सम्मान और सहयोग होता है, वहाँ हर दिन उत्सव जैसा लगता है।",
    author: "सुविचार",
  },
  {
    text: "कृतज्ञता के साथ दिन की शुरुआत करें, मन अपने आप प्रसन्न रहेगा।",
    author: "सुविचार",
  },
];

// Localized month labels used to render the date pill in the mobile card preview.
const HINDI_MONTHS = [
  "जनवरी",
  "फ़रवरी",
  "मार्च",
  "अप्रैल",
  "मई",
  "जून",
  "जुलाई",
  "अगस्त",
  "सितम्बर",
  "अक्टूबर",
  "नवम्बर",
  "दिसम्बर",
];

const PAGE_SIZE = 25;

/** Formats a date as "<day> <Hindi month>" (e.g. "19 दिसम्बर") for the card preview badge. */
function formatHindiDate(date = new Date()) {
  const d = new Date(date);
  return `${d.getDate()} ${HINDI_MONTHS[d.getMonth()] || ""}`.trim();
}

export default function AdminDailyThoughtPage() {
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [config, setConfig] = useState(null);
  const [enabled, setEnabled] = useState(true);
  const [mode, setMode] = useState("auto");
  const [text, setText] = useState("");
  const [author, setAuthor] = useState("");
  const [overrideScope, setOverrideScope] = useState("today"); // "today" | "indefinite"
  const [successMessage, setSuccessMessage] = useState("");
  const [errorMessage, setErrorMessage] = useState("");

  // Library management state
  const [searchQuery, setSearchQuery] = useState("");
  const [currentPage, setCurrentPage] = useState(1);
  const [newThoughtText, setNewThoughtText] = useState("");
  const [newThoughtAuthor, setNewThoughtAuthor] = useState("सुविचार");
  const [libraryBusy, setLibraryBusy] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [editingText, setEditingText] = useState("");
  const [editingAuthor, setEditingAuthor] = useState("");

  // Synchronizes local form/mode state from the server's `dailyThought` object.
  // Falls back to auto-rotation defaults if the config object is empty or missing.
  const applyThoughtConfig = useCallback((thoughtData) => {
    const resolved = thoughtData || {
      enabled: true,
      mode: "auto",
      text: "",
      author: "",
      overrideUntilDate: "",
      library: [],
    };
    setConfig(resolved);
    setEnabled(resolved.enabled ?? true);
    const activeMode = resolved.isOverrideActive ? "custom" : "auto";
    setMode(activeMode);
    setText(resolved.text || "");
    setAuthor(resolved.author || "");
    setOverrideScope(resolved.overrideUntilDate ? "today" : "indefinite");
  }, []);

  // Loads the current daily thought settings and full rotation library from `/app-config`.
  const fetchConfig = useCallback(async () => {
    setLoading(true);
    setErrorMessage("");
    try {
      const res = await getAdminAppConfig();
      applyThoughtConfig(res.data?.data?.dailyThought);
    } catch (err) {
      console.error("Failed to fetch daily thought config:", err);
      setErrorMessage("Could not load current daily Hindi thought configuration.");
    } finally {
      setLoading(false);
    }
  }, [applyThoughtConfig]);

  useEffect(() => {
    fetchConfig();
  }, [fetchConfig]);

  // Persists the visibility toggle, rotation mode, and optional custom override.
  // In `"today"` scope, `overrideUntilDate` is set to the server-provided `dateKey` so the
  // override expires automatically at 00:00 IST.
  const handleSave = async (e) => {
    e?.preventDefault();
    setSaving(true);
    setSuccessMessage("");
    setErrorMessage("");
    try {
      const payload =
        mode === "auto"
          ? {
              enabled,
              mode: "auto",
              text: "",
              author: "",
              overrideUntilDate: "",
            }
          : {
              enabled,
              mode: "custom",
              text: text.trim(),
              author: author.trim(),
              overrideUntilDate:
                overrideScope === "today" ? config?.dateKey || "" : "",
            };

      const res = await updateDailyThought(payload);
      applyThoughtConfig(res.data?.data?.dailyThought);

      if (!enabled) {
        setSuccessMessage(
          "Daily Hindi thought slot has been hidden from the mobile app home screen."
        );
      } else if (mode === "auto") {
        setSuccessMessage(
          "Auto 365-day rotation is active! A fresh Hindi thought will automatically appear every day at 00:00 IST."
        );
      } else {
        setSuccessMessage(
          overrideScope === "today"
            ? "Special thought pinned for today! It will automatically resume the 365-day rotation at 00:00 IST."
            : "Custom thought pinned! Clear it anytime to resume the 365-day rotation."
        );
      }
    } catch (err) {
      const msg =
        err.response?.data?.error?.message ||
        err.response?.data?.message ||
        "Failed to update daily Hindi thought.";
      setErrorMessage(msg);
    } finally {
      setSaving(false);
    }
  };

  // Immediately flips mobile visibility with optimistic UI state, reverting on API failure.
  // Preserves custom override text if present; otherwise saves in auto-rotation mode.
  const handleToggleHide = async () => {
    const nextEnabled = !enabled;
    setEnabled(nextEnabled);
    setSaving(true);
    setSuccessMessage("");
    setErrorMessage("");
    try {
      const payload =
        mode === "custom" && text.trim()
          ? {
              enabled: nextEnabled,
              mode: "custom",
              text: text.trim(),
              author: author.trim(),
              overrideUntilDate:
                overrideScope === "today" ? config?.dateKey || "" : "",
            }
          : {
              enabled: nextEnabled,
              mode: "auto",
              text: "",
              author: "",
              overrideUntilDate: "",
            };
      const res = await updateDailyThought(payload);
      applyThoughtConfig(res.data?.data?.dailyThought);
      setSuccessMessage(
        nextEnabled
          ? "Daily Hindi thought slot is now visible on the mobile app."
          : "Daily Hindi thought slot is now hidden on the mobile app."
      );
    } catch (err) {
      setEnabled(!nextEnabled);
      setErrorMessage(
        err.response?.data?.error?.message ||
          err.response?.data?.message ||
          "Failed to update slot visibility."
      );
    } finally {
      setSaving(false);
    }
  };

  // Clears any active custom quote override and returns to the automatic daily rotation.
  const handleSwitchToAuto = async () => {
    setSaving(true);
    setSuccessMessage("");
    setErrorMessage("");
    try {
      const res = await updateDailyThought({
        enabled,
        mode: "auto",
        text: "",
        author: "",
        overrideUntilDate: "",
      });
      applyThoughtConfig(res.data?.data?.dailyThought);
      setSuccessMessage(
        "Switched back to automatic 365-day Hindi thought rotation (updates daily at 00:00 IST)."
      );
    } catch (err) {
      setErrorMessage(
        err.response?.data?.error?.message ||
          err.response?.data?.message ||
          "Failed to switch to auto rotation."
      );
    } finally {
      setSaving(false);
    }
  };

  // Appends a new Hindi thought to the server-side rotation pool (default author: सुविचार).
  const handleAddThought = async (e) => {
    e.preventDefault();
    if (!newThoughtText.trim()) return;
    setLibraryBusy(true);
    setSuccessMessage("");
    setErrorMessage("");
    try {
      const res = await addLibraryThought({
        text: newThoughtText.trim(),
        author: newThoughtAuthor.trim() || "सुविचार",
      });
      applyThoughtConfig(res.data?.data?.dailyThought);
      setNewThoughtText("");
      setNewThoughtAuthor("सुविचार");
      setSuccessMessage("New Hindi thought added to the rotation library.");
    } catch (err) {
      setErrorMessage(
        err.response?.data?.error?.message ||
          err.response?.data?.message ||
          "Failed to add thought."
      );
    } finally {
      setLibraryBusy(false);
    }
  };

  // Saves inline edits for an existing library thought and refreshes config from the response.
  const handleSaveEdit = async (itemId) => {
    if (!editingText.trim()) return;
    setLibraryBusy(true);
    setSuccessMessage("");
    setErrorMessage("");
    try {
      const res = await updateLibraryThought(itemId, {
        text: editingText.trim(),
        author: editingAuthor.trim() || "सुविचार",
      });
      applyThoughtConfig(res.data?.data?.dailyThought);
      setEditingId(null);
      setSuccessMessage("Thought updated in rotation library.");
    } catch (err) {
      setErrorMessage(
        err.response?.data?.error?.message ||
          err.response?.data?.message ||
          "Failed to update thought."
      );
    } finally {
      setLibraryBusy(false);
    }
  };

  // Removes a thought from the rotation pool after browser confirmation.
  const handleDeleteThought = async (itemId) => {
    if (!window.confirm("Remove this thought from the daily rotation library?")) {
      return;
    }
    setLibraryBusy(true);
    setSuccessMessage("");
    setErrorMessage("");
    try {
      const res = await deleteLibraryThought(itemId);
      applyThoughtConfig(res.data?.data?.dailyThought);
      setSuccessMessage("Thought removed from rotation library.");
    } catch (err) {
      setErrorMessage(
        err.response?.data?.error?.message ||
          err.response?.data?.message ||
          "Failed to delete thought."
      );
    } finally {
      setLibraryBusy(false);
    }
  };

  // Restores the built-in 365 default Hindi thoughts and resets library search/pagination.
  const handleResetDefaults = async () => {
    if (
      !window.confirm(
        "Restore the full default library of 365 Hindi good thoughts? Any custom edits to the 365 pool will be replaced."
      )
    ) {
      return;
    }
    setLibraryBusy(true);
    setSuccessMessage("");
    setErrorMessage("");
    try {
      const res = await resetLibraryThoughts();
      applyThoughtConfig(res.data?.data?.dailyThought);
      setCurrentPage(1);
      setSearchQuery("");
      setSuccessMessage("365 Hindi good thoughts library restored to defaults.");
    } catch (err) {
      setErrorMessage(
        err.response?.data?.error?.message ||
          err.response?.data?.message ||
          "Failed to restore default thoughts."
      );
    } finally {
      setLibraryBusy(false);
    }
  };

  // Derive 1-based day indicators for highlighting today's and tomorrow's rotation slots.
  const library = useMemo(
    () => (Array.isArray(config?.library) ? config.library : []),
    [config]
  );
  const todayDayNumber =
    typeof config?.todayIndex === "number" ? config.todayIndex + 1 : null;
  const tomorrowDayNumber =
    typeof config?.tomorrowIndex === "number" ? config.tomorrowIndex + 1 : null;

  // Filters the full library in memory by quote text, author label, or exact day number.
  const filteredLibrary = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return library;
    return library.filter(
      (item) =>
        item.text.toLowerCase().includes(q) ||
        (item.author || "").toLowerCase().includes(q) ||
        String(item.dayNumber) === q
    );
  }, [library, searchQuery]);

  // Clamp current page within bounds (e.g. after filtering or deletions) and slice 25 rows.
  const totalPages = Math.max(1, Math.ceil(filteredLibrary.length / PAGE_SIZE));
  const safePage = Math.min(currentPage, totalPages);
  const paginatedLibrary = filteredLibrary.slice(
    (safePage - 1) * PAGE_SIZE,
    safePage * PAGE_SIZE
  );

  // Select the quote shown inside the live preview card: non-empty custom draft or today's auto pick.
  const previewThought =
    mode === "custom" && text.trim()
      ? { text: text.trim(), author: author.trim() || "सुविचार" }
      : config?.autoToday || {
          text: "सुबह की एक सकारात्मक सोच आपका पूरा दिन खूबसूरत बना सकती है।",
          author: "सुविचार",
        };

  return (
    <div className="mx-auto max-w-6xl space-y-6 pb-12">
      {/* Header */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <div className="flex flex-wrap items-center gap-2.5">
            <h1 className="text-2xl font-bold tracking-tight text-slate-900">
              Daily Hindi Thought (आज का सुविचार)
            </h1>
            <span
              className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                config?.isOverrideActive
                  ? "bg-amber-100 text-amber-800"
                  : "bg-emerald-100 text-emerald-800"
              }`}
            >
              <span
                className={`h-1.5 w-1.5 rounded-full ${
                  config?.isOverrideActive ? "bg-amber-600" : "bg-emerald-600"
                }`}
              />
              {config?.isOverrideActive
                ? config?.overrideUntilDate
                  ? `Pinned for ${config.overrideUntilDate}`
                  : "Custom Quote Pinned"
                : `Auto ${library.length || 365}-Day Rotation (00:00 IST)`}
            </span>
          </div>
          <p className="mt-1 text-sm text-slate-600">
            Automatically displays a fresh Hindi good thought every day at 00:00 IST from your{" "}
            {library.length || 365}-thought library, with optional special-day overrides.
          </p>
        </div>
        <button
          type="button"
          onClick={fetchConfig}
          disabled={loading}
          className="inline-flex items-center gap-1.5 self-start rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm font-medium text-slate-700 shadow-sm hover:bg-slate-50 disabled:opacity-50"
        >
          <span
            className={`material-symbols-outlined text-[18px] ${
              loading ? "animate-spin" : ""
            }`}
          >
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

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Controls */}
        <form
          onSubmit={handleSave}
          className="space-y-5 rounded-2xl border border-slate-200 bg-white p-6 shadow-sm lg:col-span-7"
        >
          {/* Visibility Toggle */}
          <div className="flex items-center justify-between rounded-xl border border-slate-200 bg-slate-50/70 px-4 py-3">
            <div>
              <p className="text-sm font-semibold text-slate-900">
                Show on Mobile App Home Screen
              </p>
              <p className="text-xs text-slate-500">
                Turn off anytime to temporarily hide the slot from all residents.
              </p>
            </div>
            <button
              type="button"
              onClick={handleToggleHide}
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

          {/* Mode Tabs */}
          <div>
            <p className="mb-2 text-xs font-semibold uppercase tracking-wider text-slate-500">
              Schedule Mode
            </p>
            <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
              <button
                type="button"
                onClick={() => setMode("auto")}
                className={`flex flex-col items-start rounded-xl border p-3.5 text-left transition ${
                  mode === "auto"
                    ? "border-emerald-600 bg-emerald-50/70 ring-1 ring-emerald-600"
                    : "border-slate-200 bg-white hover:bg-slate-50"
                }`}
              >
                <div className="flex items-center gap-2 text-sm font-semibold text-slate-900">
                  <span className="material-symbols-outlined text-[18px] text-emerald-700">
                    autorenew
                  </span>
                  Auto {library.length || 365}-Day Rotation
                </div>
                <p className="mt-1 text-xs text-slate-600">
                  Changes automatically every night at 00:00 IST. Zero manual work.
                </p>
              </button>

              <button
                type="button"
                onClick={() => setMode("custom")}
                className={`flex flex-col items-start rounded-xl border p-3.5 text-left transition ${
                  mode === "custom"
                    ? "border-amber-600 bg-amber-50/70 ring-1 ring-amber-600"
                    : "border-slate-200 bg-white hover:bg-slate-50"
                }`}
              >
                <div className="flex items-center gap-2 text-sm font-semibold text-slate-900">
                  <span className="material-symbols-outlined text-[18px] text-amber-700">
                    push_pin
                  </span>
                  Pin Special Quote
                </div>
                <p className="mt-1 text-xs text-slate-600">
                  Override for festivals, society events, or a special announcement.
                </p>
              </button>
            </div>
          </div>

          {mode === "auto" ? (
            <div className="space-y-3 rounded-xl border border-emerald-200 bg-emerald-50/50 p-4">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold uppercase tracking-wider text-emerald-800">
                  Today’s Auto Selection ({config?.dateKey || "IST"})
                </span>
                {todayDayNumber && (
                  <span className="rounded-full bg-emerald-100 px-2.5 py-0.5 text-xs font-semibold text-emerald-800">
                    Thought #{todayDayNumber} of {library.length}
                  </span>
                )}
              </div>
              <p className="text-sm font-semibold leading-relaxed text-slate-900">
                “{config?.autoToday?.text || "Loading..."}”
              </p>
              <p className="text-xs font-medium text-slate-600">
                — {config?.autoToday?.author || "सुविचार"}
              </p>

              {config?.autoTomorrow?.text && (
                <div className="mt-3 border-t border-emerald-200/80 pt-3">
                  <div className="flex items-center justify-between text-[11px] font-semibold text-emerald-800">
                    <span>Next at 00:00 IST ({config?.nextDateKey})</span>
                    {tomorrowDayNumber && (
                      <span>
                        #{tomorrowDayNumber} of {library.length}
                      </span>
                    )}
                  </div>
                  <p className="mt-1 text-xs text-slate-700">
                    “{config.autoTomorrow.text}” — {config.autoTomorrow.author}
                  </p>
                </div>
              )}
            </div>
          ) : (
            <div className="space-y-4">
              {/* Quote Input */}
              <div>
                <div className="mb-1.5 flex items-center justify-between">
                  <label
                    htmlFor="daily-thought-text"
                    className="text-sm font-semibold text-slate-800"
                  >
                    Special Hindi Good Thought (सुविचार)
                  </label>
                  <span className="text-xs text-slate-400">
                    {text.length} / 500
                  </span>
                </div>
                <textarea
                  id="daily-thought-text"
                  rows={3}
                  maxLength={500}
                  value={text}
                  onChange={(e) => setText(e.target.value)}
                  placeholder="यहाँ विशेष हिंदी सुविचार लिखें..."
                  className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm leading-relaxed text-slate-900 placeholder:text-slate-400 focus:border-emerald-600 focus:outline-none focus:ring-2 focus:ring-emerald-600/20"
                />
              </div>

              {/* Author Input */}
              <div>
                <label
                  htmlFor="daily-thought-author"
                  className="mb-1.5 block text-sm font-semibold text-slate-800"
                >
                  Author / Label{" "}
                  <span className="font-normal text-slate-400">(optional)</span>
                </label>
                <input
                  id="daily-thought-author"
                  type="text"
                  maxLength={100}
                  value={author}
                  onChange={(e) => setAuthor(e.target.value)}
                  placeholder="जैसे: सुविचार, महात्मा गांधी, कबीर दास"
                  className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-emerald-600 focus:outline-none focus:ring-2 focus:ring-emerald-600/20"
                />
              </div>

              {/* Duration */}
              <div>
                <p className="mb-1.5 text-xs font-semibold uppercase tracking-wider text-slate-500">
                  Override Duration
                </p>
                <div className="flex flex-col gap-2 sm:flex-row">
                  <label className="flex flex-1 cursor-pointer items-center gap-2 rounded-xl border border-slate-200 px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50">
                    <input
                      type="radio"
                      name="overrideScope"
                      checked={overrideScope === "today"}
                      onChange={() => setOverrideScope("today")}
                      className="text-emerald-600 focus:ring-emerald-600"
                    />
                    <span>
                      Today Only (resumes 365 rotation at 00:00 IST)
                    </span>
                  </label>
                  <label className="flex flex-1 cursor-pointer items-center gap-2 rounded-xl border border-slate-200 px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50">
                    <input
                      type="radio"
                      name="overrideScope"
                      checked={overrideScope === "indefinite"}
                      onChange={() => setOverrideScope("indefinite")}
                      className="text-emerald-600 focus:ring-emerald-600"
                    />
                    <span>Keep Pinned Until Cleared</span>
                  </label>
                </div>
              </div>

              {/* Quick Ideas */}
              <div>
                <p className="mb-2 text-xs font-semibold uppercase tracking-wider text-slate-500">
                  Quick Hindi Suggestions (Click to fill)
                </p>
                <div className="flex flex-wrap gap-2">
                  {SAMPLE_HINDI_THOUGHTS.map((sample, idx) => (
                    <button
                      key={idx}
                      type="button"
                      onClick={() => {
                        setText(sample.text);
                        setAuthor(sample.author);
                        setEnabled(true);
                      }}
                      className="rounded-lg border border-emerald-200 bg-emerald-50/70 px-2.5 py-1.5 text-left text-xs font-medium text-emerald-900 transition hover:bg-emerald-100"
                    >
                      {sample.text.slice(0, 36)}…
                    </button>
                  ))}
                </div>
              </div>
            </div>
          )}

          {/* Metadata + Submit */}
          <div className="flex flex-col gap-3 border-t border-slate-100 pt-4 sm:flex-row sm:items-center sm:justify-between">
            <div className="text-xs text-slate-500">
              {config?.updatedAt ? (
                <>
                  Last updated:{" "}
                  <span className="font-medium text-slate-700">
                    {new Date(config.updatedAt).toLocaleString()}
                  </span>
                  {config.updatedBy?.name ? ` by ${config.updatedBy.name}` : ""}
                </>
              ) : (
                "Auto 365-day rotation ready."
              )}
            </div>
            <div className="flex flex-wrap items-center gap-2">
              {config?.isOverrideActive && (
                <button
                  type="button"
                  onClick={handleSwitchToAuto}
                  disabled={loading || saving}
                  className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-50"
                >
                  <span className="material-symbols-outlined text-[18px]">
                    autorenew
                  </span>
                  Resume Auto Rotation
                </button>
              )}
              <button
                type="submit"
                disabled={loading || saving}
                className="inline-flex items-center justify-center gap-2 rounded-xl bg-emerald-700 px-5 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-emerald-800 disabled:opacity-50"
              >
                <span className="material-symbols-outlined text-[18px]">
                  {mode === "auto" ? "autorenew" : "publish"}
                </span>
                {saving
                  ? "Saving..."
                  : !enabled
                  ? "Save Hidden State"
                  : mode === "auto"
                  ? "Activate Auto Rotation"
                  : "Pin Custom Quote"}
              </button>
            </div>
          </div>
        </form>

        {/* Live Mobile App Card Preview */}
        <div className="space-y-3 lg:col-span-5">
          <div className="rounded-2xl border border-slate-200 bg-slate-50 p-5">
            <div className="mb-3 flex items-center justify-between">
              <span className="text-xs font-bold uppercase tracking-wider text-slate-500">
                Mobile App Preview
              </span>
              <span
                className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
                  enabled
                    ? mode === "custom" && text.trim()
                      ? "bg-amber-100 text-amber-800"
                      : "bg-emerald-100 text-emerald-800"
                    : "bg-slate-200 text-slate-600"
                }`}
              >
                <span
                  className={`h-1.5 w-1.5 rounded-full ${
                    enabled
                      ? mode === "custom" && text.trim()
                        ? "bg-amber-600"
                        : "bg-emerald-600"
                      : "bg-slate-500"
                  }`}
                />
                {!enabled
                  ? "HIDDEN"
                  : mode === "custom" && text.trim()
                  ? "PINNED QUOTE"
                  : "AUTO 365 ROTATION"}
              </span>
            </div>

            {enabled ? (
              <div className="rounded-[20px] border border-emerald-900/15 bg-gradient-to-br from-white to-[#F3FAF6] p-4 shadow-md">
                <div className="mb-2 flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <span className="flex h-6 w-6 items-center justify-center rounded-lg bg-amber-100 text-amber-700">
                      <span className="material-symbols-outlined text-[15px]">
                        wb_sunny
                      </span>
                    </span>
                    <span className="text-[13px] font-extrabold text-[#006948]">
                      आज का सुविचार
                    </span>
                  </div>
                  <span className="rounded-full border border-emerald-900/10 bg-[#E8FDF2] px-2.5 py-0.5 text-[11px] font-bold text-[#065F46]">
                    {formatHindiDate()}
                  </span>
                </div>

                <div className="flex items-stretch gap-2.5">
                  <div className="my-0.5 w-[3px] shrink-0 rounded-full bg-emerald-500" />
                  <p className="text-[13.5px] font-semibold leading-relaxed text-slate-900">
                    “{previewThought.text}”
                  </p>
                </div>

                {previewThought.author && (
                  <p className="mt-2 text-right text-[11px] font-bold text-[#5A6E63]">
                    — {previewThought.author}
                  </p>
                )}
              </div>
            ) : (
              <div className="rounded-xl border border-dashed border-slate-300 bg-white/70 p-6 text-center text-xs text-slate-500">
                Slot is currently hidden. Toggle “Show on Mobile App Home Screen” back on whenever you want to display a quote.
              </div>
            )}

            <p className="mt-3 text-[11px] leading-relaxed text-slate-500">
              Appears directly below the user greeting on the ResidentOne mobile app Home screen. In Auto Rotation mode, the thought changes automatically every day at 00:00 IST across your {library.length || 365}-thought library.
            </p>
          </div>
        </div>
      </div>

      {/* 365 Hindi Thoughts Library Manager: search, restore defaults, add, inline edit & paginate */}
      <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
        <div className="flex flex-col gap-3 border-b border-slate-100 pb-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 className="text-lg font-bold text-slate-900">
              Hindi Good Thoughts Library ({library.length})
            </h2>
            <p className="text-xs text-slate-500">
              Browse, search, add, or edit any thought in the automatic daily rotation pool.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <div className="relative">
              <span className="material-symbols-outlined pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-[18px] text-slate-400">
                search
              </span>
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => {
                  setSearchQuery(e.target.value);
                  setCurrentPage(1);
                }}
                placeholder="Search thoughts or day #..."
                className="rounded-lg border border-slate-300 bg-white py-1.5 pl-9 pr-3 text-sm text-slate-900 placeholder:text-slate-400 focus:border-emerald-600 focus:outline-none"
              />
            </div>
            <button
              type="button"
              onClick={handleResetDefaults}
              disabled={libraryBusy}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-50"
            >
              <span className="material-symbols-outlined text-[16px]">
                restart_alt
              </span>
              Restore 365 Defaults
            </button>
          </div>
        </div>

        {/* Add New Thought Form */}
        <form
          onSubmit={handleAddThought}
          className="mt-4 flex flex-col gap-2.5 rounded-xl border border-slate-200 bg-slate-50/70 p-3.5 sm:flex-row sm:items-center"
        >
          <input
            type="text"
            maxLength={500}
            value={newThoughtText}
            onChange={(e) => setNewThoughtText(e.target.value)}
            placeholder="नया हिंदी सुविचार जोड़ें..."
            className="flex-1 rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-emerald-600 focus:outline-none"
          />
          <input
            type="text"
            maxLength={100}
            value={newThoughtAuthor}
            onChange={(e) => setNewThoughtAuthor(e.target.value)}
            placeholder="लेखक (जैसे: सुविचार)"
            className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-emerald-600 focus:outline-none sm:w-44"
          />
          <button
            type="submit"
            disabled={libraryBusy || !newThoughtText.trim()}
            className="inline-flex items-center justify-center gap-1.5 rounded-lg bg-emerald-700 px-4 py-2 text-sm font-semibold text-white hover:bg-emerald-800 disabled:opacity-50"
          >
            <span className="material-symbols-outlined text-[18px]">add</span>
            Add
          </button>
        </form>

        {/* List */}
        <div className="mt-4 divide-y divide-slate-100">
          {paginatedLibrary.length === 0 ? (
            <div className="py-8 text-center text-sm text-slate-500">
              No matching Hindi thoughts found.
            </div>
          ) : (
            paginatedLibrary.map((item) => {
              const isToday = item.dayNumber === todayDayNumber;
              const isTomorrow = item.dayNumber === tomorrowDayNumber;
              const isEditing = editingId === item.id;

              return (
                <div
                  key={item.id}
                  className={`flex flex-col gap-2 py-3 sm:flex-row sm:items-center sm:justify-between ${
                    isToday ? "rounded-lg bg-emerald-50/70 px-3" : ""
                  }`}
                >
                  {isEditing ? (
                    <div className="flex flex-1 flex-col gap-2 sm:flex-row sm:items-center">
                      <input
                        type="text"
                        maxLength={500}
                        value={editingText}
                        onChange={(e) => setEditingText(e.target.value)}
                        className="flex-1 rounded-lg border border-emerald-500 bg-white px-3 py-1.5 text-sm text-slate-900 focus:outline-none"
                      />
                      <input
                        type="text"
                        maxLength={100}
                        value={editingAuthor}
                        onChange={(e) => setEditingAuthor(e.target.value)}
                        className="w-full rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm text-slate-900 focus:outline-none sm:w-40"
                      />
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => handleSaveEdit(item.id)}
                          disabled={libraryBusy || !editingText.trim()}
                          className="rounded-lg bg-emerald-700 px-3 py-1.5 text-xs font-semibold text-white hover:bg-emerald-800 disabled:opacity-50"
                        >
                          Save
                        </button>
                        <button
                          type="button"
                          onClick={() => setEditingId(null)}
                          className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                        >
                          Cancel
                        </button>
                      </div>
                    </div>
                  ) : (
                    <>
                      <div className="flex items-start gap-3">
                        <span className="mt-0.5 inline-flex min-w-[38px] items-center justify-center rounded-md bg-slate-100 px-2 py-0.5 text-xs font-bold text-slate-600">
                          #{item.dayNumber}
                        </span>
                        <div>
                          <div className="flex flex-wrap items-center gap-2">
                            <p className="text-sm font-medium text-slate-900">
                              “{item.text}”
                            </p>
                            {isToday && (
                              <span className="rounded-full bg-emerald-600 px-2 py-0.5 text-[10px] font-bold uppercase text-white">
                                Today
                              </span>
                            )}
                            {isTomorrow && (
                              <span className="rounded-full bg-sky-100 px-2 py-0.5 text-[10px] font-bold uppercase text-sky-800">
                                Next at 00:00
                              </span>
                            )}
                          </div>
                          <p className="mt-0.5 text-xs text-slate-500">
                            — {item.author || "सुविचार"}
                          </p>
                        </div>
                      </div>

                      <div className="flex shrink-0 items-center gap-1.5 self-end sm:self-center">
                        <button
                          type="button"
                          onClick={() => {
                            setEditingId(item.id);
                            setEditingText(item.text);
                            setEditingAuthor(item.author || "सुविचार");
                          }}
                          className="rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-50"
                        >
                          Edit
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDeleteThought(item.id)}
                          disabled={libraryBusy || library.length <= 1}
                          className="rounded-lg border border-rose-200 bg-white px-2.5 py-1 text-xs font-medium text-rose-700 hover:bg-rose-50 disabled:opacity-40"
                        >
                          Delete
                        </button>
                      </div>
                    </>
                  )}
                </div>
              );
            })
          )}
        </div>

        {/* Pagination */}
        {totalPages > 1 && (
          <div className="mt-4 flex flex-col items-center justify-between gap-2 border-t border-slate-100 pt-4 sm:flex-row">
            <span className="text-xs text-slate-500">
              Showing {(safePage - 1) * PAGE_SIZE + 1}–
              {Math.min(safePage * PAGE_SIZE, filteredLibrary.length)} of{" "}
              {filteredLibrary.length} thoughts
            </span>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
                disabled={safePage <= 1}
                className="rounded-lg border border-slate-300 bg-white px-3 py-1 text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-40"
              >
                Previous
              </button>
              <span className="text-xs font-semibold text-slate-700">
                Page {safePage} / {totalPages}
              </span>
              <button
                type="button"
                onClick={() =>
                  setCurrentPage((p) => Math.min(totalPages, p + 1))
                }
                disabled={safePage >= totalPages}
                className="rounded-lg border border-slate-300 bg-white px-3 py-1 text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-40"
              >
                Next
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
