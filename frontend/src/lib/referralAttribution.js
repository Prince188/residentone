const STORAGE_KEY = "residentone_ref_attribution";
const TTL_MS = 30 * 24 * 60 * 60 * 1000; // 30 days attribution window

/**
 * Extracts `?ref=` or `?referral=` from a URL query string and persists it
 * for 30 days so society registrations and WhatsApp quotes keep attribution
 * even as the visitor navigates across pages.
 */
export function captureReferralFromSearch(search) {
  if (!search) return null;
  try {
    const params = new URLSearchParams(search);
    const raw = params.get("ref") || params.get("referral") || params.get("code");
    const clean = String(raw || "").trim().toUpperCase();
    if (!clean || clean.length < 3 || clean.length > 32) return null;

    const payload = {
      code: clean,
      capturedAt: Date.now(),
    };
    localStorage.setItem(STORAGE_KEY, JSON.stringify(payload));
    return clean;
  } catch (_) {
    return null;
  }
}

/**
 * Returns the saved referral code if still within the 30-day attribution window.
 */
export function getSavedReferralCode() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return "";
    const parsed = JSON.parse(raw);
    if (!parsed?.code || !parsed?.capturedAt) return "";
    if (Date.now() - Number(parsed.capturedAt) > TTL_MS) {
      localStorage.removeItem(STORAGE_KEY);
      return "";
    }
    return String(parsed.code).trim().toUpperCase();
  } catch (_) {
    return "";
  }
}

export function clearSavedReferralCode() {
  try {
    localStorage.removeItem(STORAGE_KEY);
  } catch (_) {}
}
