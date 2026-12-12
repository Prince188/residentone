import api from "./api";

export async function getAdminAppConfig() {
  return api.get("/app-config/admin");
}

export async function updateLauncherIcon(payload) {
  return api.patch("/app-config/launcher-icon", payload);
}

export async function updateDailyThought(payload) {
  return api.patch("/app-config/daily-thought", payload);
}

export async function updateHomeAds(payload) {
  return api.patch("/app-config/home-ads", payload);
}

export async function uploadHomeAdImage(file) {
  const formData = new FormData();
  formData.append("image", file);
  return api.post("/app-config/home-ads/upload-image", formData);
}

export async function getMobileAppConfig() {
  return api.get("/app-config/mobile");
}
