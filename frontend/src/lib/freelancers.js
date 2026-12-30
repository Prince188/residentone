import axios from "axios";
import api from "./api";

const BASE_URL = process.env.REACT_APP_API_URL || "/api/v1";
const FL_ACCESS_KEY = "fl_access_token";
const FL_REFRESH_KEY = "fl_refresh_token";
const FL_PROFILE_KEY = "fl_profile";

const freelancerApi = axios.create({
  baseURL: BASE_URL,
  timeout: 15000,
});

export function getFreelancerAccessToken() {
  try {
    return localStorage.getItem(FL_ACCESS_KEY) || null;
  } catch (_) {
    return null;
  }
}

export function isFreelancerAuthenticated() {
  return Boolean(getFreelancerAccessToken());
}

export function getStoredFreelancerProfile() {
  try {
    const raw = localStorage.getItem(FL_PROFILE_KEY);
    return raw ? JSON.parse(raw) : null;
  } catch (_) {
    return null;
  }
}

export function saveFreelancerSession({ accessToken, refreshToken, freelancer }) {
  try {
    if (accessToken) localStorage.setItem(FL_ACCESS_KEY, accessToken);
    if (refreshToken) localStorage.setItem(FL_REFRESH_KEY, refreshToken);
    if (freelancer) localStorage.setItem(FL_PROFILE_KEY, JSON.stringify(freelancer));
  } catch (_) {}
}

export function clearFreelancerSession() {
  try {
    localStorage.removeItem(FL_ACCESS_KEY);
    localStorage.removeItem(FL_REFRESH_KEY);
    localStorage.removeItem(FL_PROFILE_KEY);
  } catch (_) {}
}

freelancerApi.interceptors.request.use((config) => {
  const token = getFreelancerAccessToken();
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

freelancerApi.interceptors.response.use(
  (response) => response,
  async (error) => {
    const originalRequest = error.config;
    if (error.response?.status === 401 && !originalRequest._retry) {
      originalRequest._retry = true;
      const refreshToken = localStorage.getItem(FL_REFRESH_KEY);
      if (!refreshToken) {
        clearFreelancerSession();
        return Promise.reject(error);
      }
      try {
        const res = await axios.post(`${BASE_URL}/freelancers/refresh`, { refreshToken }, { timeout: 15000 });
        const { accessToken, refreshToken: newRefresh } = res.data.data;
        saveFreelancerSession({ accessToken, refreshToken: newRefresh });
        originalRequest.headers.Authorization = `Bearer ${accessToken}`;
        return freelancerApi(originalRequest);
      } catch (refreshErr) {
        clearFreelancerSession();
        if (window.location.pathname.startsWith("/freelancer/dashboard")) {
          window.location.href = "/freelancer/login";
        }
        return Promise.reject(refreshErr);
      }
    }
    return Promise.reject(error);
  }
);

// Public Freelancer Endpoints
export const freelancerRegister = async (payload) => {
  const res = await axios.post(`${BASE_URL}/freelancers/register`, payload, { timeout: 15000 });
  if (res.data?.data?.accessToken) {
    saveFreelancerSession(res.data.data);
  }
  return res;
};

export const freelancerLogin = async (payload) => {
  const res = await axios.post(`${BASE_URL}/freelancers/login`, payload, { timeout: 15000 });
  if (res.data?.data?.accessToken) {
    saveFreelancerSession(res.data.data);
  }
  return res;
};

export const validateFreelancerCode = (payload) =>
  axios.post(`${BASE_URL}/freelancers/validate-code`, payload, { timeout: 15000 });

export const trackFreelancerEvent = async (code, eventType) => {
  const cleanCode = String(code || "").trim().toUpperCase();
  if (!cleanCode || !eventType) return;
  try {
    const dedupKey = `fl_evt_${cleanCode}_${eventType}`;
    if (sessionStorage.getItem(dedupKey)) return;
    sessionStorage.setItem(dedupKey, "1");
    await axios.post(
      `${BASE_URL}/freelancers/track-event`,
      { code: cleanCode, eventType },
      { timeout: 8000 }
    );
  } catch (_) {}
};

// Authenticated Freelancer Endpoints
export const getFreelancerDashboard = () => freelancerApi.get("/freelancers/me");

export const updateFreelancerProfile = (payload) => freelancerApi.patch("/freelancers/me", payload);

export const requestFreelancerPayout = (commissionIds) =>
  freelancerApi.post("/freelancers/request-payout", { commissionIds });

// Super Admin Freelancer Management Endpoints (uses main admin `api` client)
export const getAdminFreelancers = (params) => api.get("/freelancers/admin/list", { params });

export const getAdminFreelancerCommissions = (params) =>
  api.get("/freelancers/admin/commissions", { params });

export const markFreelancerPayoutPaid = (id, payload) =>
  api.patch(`/freelancers/admin/commissions/${id}/mark-paid`, payload);

export const updateAdminFreelancer = (id, payload) =>
  api.patch(`/freelancers/admin/${id}/status`, payload);

export const getFreelancerSettings = () => api.get("/freelancers/admin/settings");

export const updateFreelancerSettings = (payload) => api.put("/freelancers/admin/settings", payload);
