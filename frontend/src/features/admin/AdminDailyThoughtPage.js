import { useState, useEffect } from "react";
import { getAdminAppConfig, updateDailyThought } from "../../lib/appConfig";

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

function formatHindiDate(date = new Date()) {
  const d = new Date(date);
  return `${d.getDate()} ${HINDI_MONTHS[d.getMonth()] || ""}`.trim();
}

export default function AdminDailyThoughtPage() {
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [config, setConfig] = useState(null);
  const [enabled, setEnabled] = useState(true);
  const [text, setText] = useState("");
  const [author, setAuthor] = useState("");
  const [successMessage, setSuccessMessage] = useState("");
  const [errorMessage, setErrorMessage] = useState("");

  const fetchConfig = async () => {
    setLoading(true);
    setErrorMessage("");
    try {
      const res = await getAdminAppConfig();
      const thoughtData = res.data?.data?.dailyThought || {
        enabled: true,
        text: "",
        author: "",
      };
      setConfig(thoughtData);
      setEnabled(thoughtData.enabled ?? true);
      setText(thoughtData.text || "");
      setAuthor(thoughtData.author || "");
    } catch (err) {
      console.error("Failed to fetch daily thought config:", err);
      setErrorMessage("Could not load current daily Hindi thought configuration.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchConfig();
  }, []);

  const handleSave = async (e) => {
    e?.preventDefault();
    setSaving(true);
    setSuccessMessage("");
    setErrorMessage("");
    try {
      const res = await updateDailyThought({
        enabled,
        text: text.trim(),
        author: author.trim(),
      });
      const updated = res.data?.data?.dailyThought;
      if (updated) {
        setConfig(updated);
        setEnabled(updated.enabled ?? true);
        setText(updated.text || "");
        setAuthor(updated.author || "");
      }
      setSuccessMessage(
        enabled
          ? "Daily Hindi thought published! Residents will see it on the mobile app home screen."
          : "Daily Hindi thought slot has been hidden from the mobile app home screen."
      );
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

  const handleToggleHide = async () => {
    const nextEnabled = !enabled;
    setEnabled(nextEnabled);
    if (!nextEnabled) {
      setSaving(true);
      setSuccessMessage("");
      setErrorMessage("");
      try {
        const res = await updateDailyThought({
          enabled: false,
          text: text.trim(),
          author: author.trim(),
        });
        const updated = res.data?.data?.dailyThought;
        if (updated) setConfig(updated);
        setSuccessMessage("Daily Hindi thought slot is now hidden on the mobile app.");
      } catch (err) {
        setEnabled(true);
        setErrorMessage(
          err.response?.data?.error?.message ||
            err.response?.data?.message ||
            "Failed to update slot visibility."
        );
      } finally {
        setSaving(false);
      }
    }
  };

  const previewText =
    text.trim() ||
    "सुबह की एक सकारात्मक सोच आपका पूरा दिन खूबसूरत बना सकती है।";
  const previewAuthor = author.trim() || "सुविचार";

  return (
    <div className="mx-auto max-w-5xl space-y-6 pb-12">
      {/* Header */}
      <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">
            Daily Hindi Thought (आज का सुविचार)
          </h1>
          <p className="text-sm text-slate-600">
            Write and publish a Hindi good thought to show directly below the greeting on the mobile app home screen.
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

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Form */}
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

          {/* Quote Input */}
          <div>
            <div className="mb-1.5 flex items-center justify-between">
              <label
                htmlFor="daily-thought-text"
                className="text-sm font-semibold text-slate-800"
              >
                Hindi Good Thought (सुविचार)
              </label>
              <span className="text-xs text-slate-400">
                {text.length} / 500
              </span>
            </div>
            <textarea
              id="daily-thought-text"
              rows={4}
              maxLength={500}
              value={text}
              onChange={(e) => setText(e.target.value)}
              placeholder="यहाँ आज का हिंदी सुविचार लिखें..."
              className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm leading-relaxed text-slate-900 placeholder:text-slate-400 focus:border-emerald-600 focus:outline-none focus:ring-2 focus:ring-emerald-600/20"
            />
          </div>

          {/* Author Input */}
          <div>
            <label
              htmlFor="daily-thought-author"
              className="mb-1.5 block text-sm font-semibold text-slate-800"
            >
              Author / Label <span className="font-normal text-slate-400">(optional)</span>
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
                  {sample.text.slice(0, 38)}…
                </button>
              ))}
            </div>
          </div>

          {/* Metadata + Submit */}
          <div className="flex flex-col gap-3 border-t border-slate-100 pt-4 sm:flex-row sm:items-center sm:justify-between">
            <div className="text-xs text-slate-500">
              {config?.updatedAt ? (
                <>
                  Last published:{" "}
                  <span className="font-medium text-slate-700">
                    {new Date(config.updatedAt).toLocaleString()}
                  </span>
                  {config.updatedBy?.name ? ` by ${config.updatedBy.name}` : ""}
                </>
              ) : (
                "No custom thought published yet (app uses built-in rotation)."
              )}
            </div>
            <button
              type="submit"
              disabled={loading || saving}
              className="inline-flex items-center justify-center gap-2 rounded-xl bg-emerald-700 px-5 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-emerald-800 disabled:opacity-50"
            >
              <span className="material-symbols-outlined text-[18px]">publish</span>
              {saving ? "Publishing..." : enabled ? "Publish Quote" : "Save Hidden State"}
            </button>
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
                    ? "bg-emerald-100 text-emerald-800"
                    : "bg-slate-200 text-slate-600"
                }`}
              >
                <span
                  className={`h-1.5 w-1.5 rounded-full ${
                    enabled ? "bg-emerald-600" : "bg-slate-500"
                  }`}
                />
                {enabled ? (text.trim() ? "CUSTOM LIVE" : "BUILT-IN FALLBACK") : "HIDDEN"}
              </span>
            </div>

            {enabled ? (
              <div className="rounded-[20px] border border-emerald-900/15 bg-gradient-to-br from-white to-[#F3FAF6] p-4 shadow-md">
                <div className="mb-2 flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <span className="flex h-6 w-6 items-center justify-center rounded-lg bg-amber-100 text-amber-700">
                      <span className="material-symbols-outlined text-[15px]">wb_sunny</span>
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
                    “{previewText}”
                  </p>
                </div>

                {previewAuthor && (
                  <p className="mt-2 text-right text-[11px] font-bold text-[#5A6E63]">
                    — {previewAuthor}
                  </p>
                )}
              </div>
            ) : (
              <div className="rounded-xl border border-dashed border-slate-300 bg-white/70 p-6 text-center text-xs text-slate-500">
                Slot is currently hidden. Toggle “Show on Mobile App Home Screen” back on whenever you want to display a quote.
              </div>
            )}

            <p className="mt-3 text-[11px] leading-relaxed text-slate-500">
              Appears directly below the user greeting on the ResidentOne mobile app Home screen. Leave the box empty while enabled to use the built-in 31-day Hindi rotation, or publish your own quote anytime.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
