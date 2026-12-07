function isPlaceholderEmail(email) {
  const clean = String(email || "").trim().toLowerCase();
  if (!clean) return false;
  if (clean.endsWith("@residentone.local")) return true;
  if (clean.endsWith("@residentone.com") && clean !== "admin@residentone.com") return true;
  return false;
}

function sanitizeDisplayEmail(email) {
  const clean = String(email || "").trim();
  if (!clean || isPlaceholderEmail(clean)) return "";
  return clean;
}

module.exports = { isPlaceholderEmail, sanitizeDisplayEmail };
