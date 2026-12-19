/**
 * @file SettingsPage.js
 * @description Account settings and security center organized into three tabs:
 * Security & Password, Notification Preferences, and Session & Devices.
 *
 * API & store usage:
 * - Uses React Query mutations with `changePassword` and `deleteAccount` from
 *   `../../lib/userSettings`, formatting errors via `extractApiError`.
 * - Reads `logout` from `useAuthStore` to clear authentication state on sign-out
 *   or after permanent account deletion, redirecting to `/login`.
 * - Persists notification alert toggles locally in `localStorage` under the
 *   `residentone_notification_prefs` key.
 *
 * User flows:
 * - Change password with visibility toggles and a live 3-tier strength meter.
 * - Permanently delete account via password-confirmed danger-zone modal.
 * - Toggle alert categories for notices, maintenance, complaints, amenities,
 *   polls, and visitor gate entries.
 * - Inspect the active browser session and log out.
 */
import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useMutation } from "@tanstack/react-query";
import useAuthStore from "../../stores/auth.store";
import { changePassword, deleteAccount, extractApiError } from "../../lib/userSettings";

export default function SettingsPage() {
  // Active tab selection plus password form values, visibility toggles, and banners
  const [activeTab, setActiveTab] = useState("security"); // "security" | "notifications" | "session"
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showCurrentPassword, setShowCurrentPassword] = useState(false);
  const [showNewPassword, setShowNewPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  // Notification Preferences (stored in localStorage or user settings).
  // Lazily initialized once on mount with all categories enabled by default.
  const [preferences, setPreferences] = useState(() => {
    const saved = localStorage.getItem("residentone_notification_prefs");
    if (saved) {
      try {
        return JSON.parse(saved);
      } catch {}
    }
    return {
      notices: true,
      maintenance: true,
      complaints: true,
      amenities: true,
      polls: true,
      visitors: true,
      chat: true,
    };
  });

  const [prefSavedMsg, setPrefSavedMsg] = useState("");

  const logout = useAuthStore((state) => state.logout);
  const navigate = useNavigate();

  // Flips a single notification category flag, immediately persists the full
  // preferences object to localStorage, and displays a brief "saved" pill.
  const handleTogglePref = (key) => {
    setPreferences((prev) => {
      const updated = { ...prev, [key]: !prev[key] };
      localStorage.setItem("residentone_notification_prefs", JSON.stringify(updated));
      setPrefSavedMsg("Preferences saved");
      setTimeout(() => setPrefSavedMsg(""), 2500);
      return updated;
    });
  };

  // Mutation: Validates current/new password fields client-side before sending
  // the update request. Clears all password inputs and errors on success.
  const changePasswordMutation = useMutation({
    mutationFn: async () => {
      if (!currentPassword) throw new Error("Please enter your current password.");
      if (!newPassword) throw new Error("Please enter a new password.");
      if (newPassword.length < 6) throw new Error("New password must be at least 6 characters.");
      if (newPassword !== confirmPassword) throw new Error("New passwords do not match.");

      return changePassword({ currentPassword, newPassword });
    },
    onSuccess: () => {
      setSuccess("Your password has been updated successfully!");
      setError("");
      setCurrentPassword("");
      setNewPassword("");
      setConfirmPassword("");
    },
    onError: (err) => {
      setError(extractApiError(err, "Failed to update password."));
      setSuccess("");
    },
  });

  // Form submit wrapper that clears prior alerts and triggers the password mutation
  const handleSubmitPassword = (e) => {
    e.preventDefault();
    setError("");
    setSuccess("");
    changePasswordMutation.mutate();
  };

  // Clears auth store session state and routes the user back to the login screen
  const handleLogout = () => {
    logout();
    navigate("/login");
  };

  // Delete Account State & Mutation (requires password re-entry inside a modal)
  const [isDeleteModalOpen, setIsDeleteModalOpen] = useState(false);
  const [deleteConfirmPassword, setDeleteConfirmPassword] = useState("");
  const [showDeletePassword, setShowDeletePassword] = useState(false);
  const [deleteError, setDeleteError] = useState("");

  // Calls the destructive account-deletion endpoint with the confirmed password;
  // on success, immediately signs out and redirects to login.
  const deleteAccountMutation = useMutation({
    mutationFn: async () => {
      return deleteAccount({ password: deleteConfirmPassword });
    },
    onSuccess: () => {
      logout();
      navigate("/login");
    },
    onError: (err) => {
      setDeleteError(extractApiError(err, "Failed to delete account."));
    },
  });

  // Resets confirmation modal fields and error state each time the modal opens
  const handleOpenDeleteModal = () => {
    setDeleteConfirmPassword("");
    setDeleteError("");
    setShowDeletePassword(false);
    setIsDeleteModalOpen(true);
  };

  // Handles submission of the permanent account deletion confirmation form
  const handleConfirmDeleteAccount = (e) => {
    e.preventDefault();
    setDeleteError("");
    deleteAccountMutation.mutate();
  };

  // Computes a 1-3 strength rating based on length, uppercase letters, digits,
  // and special characters, returning Tailwind utility classes for the meter UI.
  const getPasswordStrength = (pass) => {
    if (!pass) return { score: 0, label: "", color: "" };
    let score = 0;
    if (pass.length >= 6) score += 1;
    if (pass.length >= 10) score += 1;
    if (/[A-Z]/.test(pass)) score += 1;
    if (/[0-9]/.test(pass)) score += 1;
    if (/[^A-Za-z0-9]/.test(pass)) score += 1;

    if (score <= 1) return { score: 1, label: "Weak", color: "bg-error text-error" };
    if (score <= 3) return { score: 2, label: "Medium", color: "bg-amber-500 text-amber-600" };
    return { score: 3, label: "Strong", color: "bg-emerald-500 text-emerald-600" };
  };

  const strength = getPasswordStrength(newPassword);

  return (
    <div className="mx-auto max-w-6xl space-y-6">
      {/* Header: Back link to dashboard and page heading */}
      <div>
        <Link
          to="/dashboard"
          className="inline-flex items-center gap-1 text-label-md text-on-surface-variant no-underline hover:text-primary mb-1"
        >
          <span className="material-symbols-outlined text-[16px]">arrow_back</span>
          Dashboard
        </Link>
        <h1 className="page-title flex items-center gap-2.5">
          <span className="material-symbols-outlined text-primary text-[28px]">
            settings
          </span>
          Settings & Security
        </h1>
        <p className="page-subtitle">
          Manage your password, alert preferences, and active sessions
        </p>
      </div>

      {/* Tabs: Horizontal switcher for Security, Notifications, and Session sections */}
      <div className="flex border-b border-outline-variant/60 gap-4 sm:gap-6 overflow-x-auto pb-0.5 scrollbar-thin">
        <button
          type="button"
          onClick={() => setActiveTab("security")}
          className={`flex items-center gap-2 pb-3 text-body-md font-semibold transition-colors cursor-pointer shrink-0 ${
            activeTab === "security"
              ? "border-b-2 border-primary text-primary"
              : "text-on-surface-variant hover:text-on-surface"
          }`}
        >
          <span className="material-symbols-outlined text-[20px]">lock</span>
          <span>Security & Password</span>
        </button>

        <button
          type="button"
          onClick={() => setActiveTab("notifications")}
          className={`flex items-center gap-2 pb-3 text-body-md font-semibold transition-colors cursor-pointer shrink-0 ${
            activeTab === "notifications"
              ? "border-b-2 border-primary text-primary"
              : "text-on-surface-variant hover:text-on-surface"
          }`}
        >
          <span className="material-symbols-outlined text-[20px]">notifications_active</span>
          <span>Notification Preferences</span>
        </button>

        <button
          type="button"
          onClick={() => setActiveTab("session")}
          className={`flex items-center gap-2 pb-3 text-body-md font-semibold transition-colors cursor-pointer shrink-0 ${
            activeTab === "session"
              ? "border-b-2 border-primary text-primary"
              : "text-on-surface-variant hover:text-on-surface"
          }`}
        >
          <span className="material-symbols-outlined text-[20px]">devices</span>
          <span>Session & Devices</span>
        </button>
      </div>

      {/* TAB 1: Security & Password (status banner, password change form, and danger zone) */}
      {activeTab === "security" && (
        <div className="space-y-6">
          {/* Security Banner */}
          <div className="flex items-start gap-3.5 rounded-2xl border border-primary/20 bg-primary/5 p-4 sm:p-5">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-primary text-on-primary">
              <span className="material-symbols-outlined text-[22px]">shield</span>
            </div>
            <div className="min-w-0 flex-1">
              <h3 className="text-body-md font-bold text-on-surface">
                Account Security Status: Protected
              </h3>
              <p className="mt-0.5 text-body-sm text-on-surface-variant">
                Your account is secured with bcrypt-12 encrypted password credentials. Regularly updating your password helps keep your society records safe.
              </p>
            </div>
          </div>

          {/* Change Password Card: Controlled form with visibility toggles and strength bar */}
          <div className="rounded-2xl border border-outline-variant bg-surface-container-lowest p-5 sm:p-7 shadow-sm">
            <h2 className="text-title-md font-bold text-on-surface flex items-center gap-2">
              <span className="material-symbols-outlined text-primary">key</span>
              Change Password
            </h2>
            <p className="mt-1 text-body-sm text-on-surface-variant">
              Enter your current password and choose a new password of at least 6 characters.
            </p>

            {error && (
              <div className="mt-4 flex items-center gap-2 rounded-xl border border-error/30 bg-error/5 p-3.5 text-body-sm text-error">
                <span className="material-symbols-outlined text-[20px] shrink-0">error</span>
                <span>{error}</span>
              </div>
            )}

            {success && (
              <div className="mt-4 flex items-center gap-2 rounded-xl border border-emerald-300 bg-emerald-50 p-3.5 text-body-sm text-emerald-800">
                <span className="material-symbols-outlined text-[20px] text-emerald-600 shrink-0">
                  check_circle
                </span>
                <span>{success}</span>
              </div>
            )}

            <form onSubmit={handleSubmitPassword} className="mt-6 space-y-4 max-w-lg">
              {/* Current Password */}
              <div>
                <label className="block text-label-md font-medium text-on-surface mb-1">
                  Current Password *
                </label>
                <div className="relative">
                  <input
                    type={showCurrentPassword ? "text" : "password"}
                    value={currentPassword}
                    onChange={(e) => setCurrentPassword(e.target.value)}
                    required
                    placeholder="Enter current password"
                    className="w-full rounded-xl border border-outline-variant bg-surface py-2.5 pl-3.5 pr-10 text-body-sm text-on-surface placeholder:text-outline focus:border-primary focus:outline-none focus:ring-1 focus:ring-primary"
                  />
                  <button
                    type="button"
                    onClick={() => setShowCurrentPassword((prev) => !prev)}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-outline hover:text-on-surface cursor-pointer"
                  >
                    <span className="material-symbols-outlined text-[20px]">
                      {showCurrentPassword ? "visibility_off" : "visibility"}
                    </span>
                  </button>
                </div>
              </div>

              {/* New Password */}
              <div>
                <label className="block text-label-md font-medium text-on-surface mb-1">
                  New Password *
                </label>
                <div className="relative">
                  <input
                    type={showNewPassword ? "text" : "password"}
                    value={newPassword}
                    onChange={(e) => setNewPassword(e.target.value)}
                    required
                    placeholder="Enter new password (min. 6 characters)"
                    className="w-full rounded-xl border border-outline-variant bg-surface py-2.5 pl-3.5 pr-10 text-body-sm text-on-surface placeholder:text-outline focus:border-primary focus:outline-none focus:ring-1 focus:ring-primary"
                  />
                  <button
                    type="button"
                    onClick={() => setShowNewPassword((prev) => !prev)}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-outline hover:text-on-surface cursor-pointer"
                  >
                    <span className="material-symbols-outlined text-[20px]">
                      {showNewPassword ? "visibility_off" : "visibility"}
                    </span>
                  </button>
                </div>

                {/* Password Strength Indicator */}
                {newPassword && (
                  <div className="mt-2 space-y-1.5">
                    <div className="flex items-center justify-between text-label-sm">
                      <span className="text-on-surface-variant">Strength:</span>
                      <span className={`font-semibold ${strength.color.split(" ")[1]}`}>
                        {strength.label}
                      </span>
                    </div>
                    <div className="flex h-1.5 w-full gap-1 rounded-full bg-surface-container-high overflow-hidden">
                      <div
                        className={`h-full transition-all duration-300 ${
                          strength.score >= 1 ? strength.color.split(" ")[0] : ""
                        }`}
                        style={{ width: "33.33%" }}
                      />
                      <div
                        className={`h-full transition-all duration-300 ${
                          strength.score >= 2 ? strength.color.split(" ")[0] : ""
                        }`}
                        style={{ width: "33.33%" }}
                      />
                      <div
                        className={`h-full transition-all duration-300 ${
                          strength.score >= 3 ? strength.color.split(" ")[0] : ""
                        }`}
                        style={{ width: "33.33%" }}
                      />
                    </div>
                  </div>
                )}
              </div>

              {/* Confirm New Password */}
              <div>
                <label className="block text-label-md font-medium text-on-surface mb-1">
                  Confirm New Password *
                </label>
                <div className="relative">
                  <input
                    type={showConfirmPassword ? "text" : "password"}
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    required
                    placeholder="Re-enter new password"
                    className="w-full rounded-xl border border-outline-variant bg-surface py-2.5 pl-3.5 pr-10 text-body-sm text-on-surface placeholder:text-outline focus:border-primary focus:outline-none focus:ring-1 focus:ring-primary"
                  />
                  <button
                    type="button"
                    onClick={() => setShowConfirmPassword((prev) => !prev)}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-outline hover:text-on-surface cursor-pointer"
                  >
                    <span className="material-symbols-outlined text-[20px]">
                      {showConfirmPassword ? "visibility_off" : "visibility"}
                    </span>
                  </button>
                </div>
                {confirmPassword && newPassword !== confirmPassword && (
                  <p className="mt-1 text-label-sm text-error">Passwords do not match.</p>
                )}
              </div>

              {/* Submit Button */}
              <div className="pt-2">
                <button
                  type="submit"
                  disabled={changePasswordMutation.isPending}
                  className="inline-flex items-center justify-center gap-2 rounded-xl bg-primary px-6 py-2.5 text-label-lg font-semibold text-on-primary hover:opacity-90 transition-opacity disabled:opacity-50 cursor-pointer shadow-sm"
                >
                  <span className="material-symbols-outlined text-[20px]">
                    {changePasswordMutation.isPending ? "hourglass_top" : "lock_reset"}
                  </span>
                  <span>
                    {changePasswordMutation.isPending ? "Updating Password..." : "Update Password"}
                  </span>
                </button>
              </div>
            </form>
          </div>

          {/* Danger Zone: Delete Account trigger opening password-confirmed modal */}
          <div className="rounded-2xl border border-error/30 bg-error/5 p-5 sm:p-7 shadow-sm">
            <div className="flex items-start justify-between gap-4 flex-wrap sm:flex-nowrap">
              <div>
                <h2 className="text-title-md font-bold text-error flex items-center gap-2">
                  <span className="material-symbols-outlined text-error">warning</span>
                  Danger Zone: Delete Account
                </h2>
                <p className="mt-1 text-body-sm text-on-surface-variant max-w-2xl">
                  Once you delete your account, your profile and membership details will be permanently removed. This action cannot be undone.
                </p>
              </div>
              <button
                type="button"
                onClick={handleOpenDeleteModal}
                className="shrink-0 inline-flex items-center gap-2 rounded-xl bg-error px-4 py-2.5 text-label-md font-semibold text-on-error hover:bg-error/90 transition-colors cursor-pointer shadow-sm"
              >
                <span className="material-symbols-outlined text-[20px]">delete_forever</span>
                <span>Delete Account</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* TAB 2: Notification Preferences (localStorage-backed per-category alert toggles) */}
      {activeTab === "notifications" && (
        <div className="space-y-6">
          <div className="rounded-2xl border border-outline-variant bg-surface-container-lowest p-5 sm:p-7 shadow-sm space-y-6">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="text-title-md font-bold text-on-surface">Notification & Alert Channels</h2>
                <p className="mt-0.5 text-body-sm text-on-surface-variant">
                  Choose which types of alerts you receive via real-time banners and notifications
                </p>
              </div>
              {prefSavedMsg && (
                <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-3 py-1 text-label-sm font-semibold text-emerald-800 border border-emerald-200 animate-in fade-in">
                  <span className="material-symbols-outlined text-[16px] text-emerald-600">check</span>
                  {prefSavedMsg}
                </span>
              )}
            </div>

            <div className="divide-y divide-outline-variant/60">
              {/* Notice Announcements */}
              <div className="flex items-center justify-between py-4">
                <div className="flex items-start gap-3.5 pr-4">
                  <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-sky-100 text-sky-700">
                    <span className="material-symbols-outlined text-[22px]">campaign</span>
                  </div>
                  <div>
                    <h3 className="text-body-md font-semibold text-on-surface">Society Announcements & Notices</h3>
                    <p className="text-body-xs text-on-surface-variant mt-0.5">
                      Get notified whenever the committee publishes emergency updates or general circulars
                    </p>
                  </div>
                </div>
                <label className="relative inline-flex items-center cursor-pointer shrink-0">
                  <input
                    type="checkbox"
                    checked={preferences.notices}
                    onChange={() => handleTogglePref("notices")}
                    className="sr-only peer"
                  />
                  <div className="w-11 h-6 bg-surface-container-high peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-outline-variant after:border after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-primary"></div>
                </label>
              </div>

              {/* Maintenance & Dues */}
              <div className="flex items-center justify-between py-4">
                <div className="flex items-start gap-3.5 pr-4">
                  <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-emerald-100 text-emerald-700">
                    <span className="material-symbols-outlined text-[22px]">receipt_long</span>
                  </div>
                  <div>
                    <h3 className="text-body-md font-semibold text-on-surface">Maintenance & Payment Dues</h3>
                    <p className="text-body-xs text-on-surface-variant mt-0.5">
                      Receive reminders when new billing cycles are generated or payments are confirmed
                    </p>
                  </div>
                </div>
                <label className="relative inline-flex items-center cursor-pointer shrink-0">
                  <input
                    type="checkbox"
                    checked={preferences.maintenance}
                    onChange={() => handleTogglePref("maintenance")}
                    className="sr-only peer"
                  />
                  <div className="w-11 h-6 bg-surface-container-high peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-outline-variant after:border after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-primary"></div>
                </label>
              </div>

              {/* Complaints & Tickets */}
              <div className="flex items-center justify-between py-4">
                <div className="flex items-start gap-3.5 pr-4">
                  <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-rose-100 text-rose-700">
                    <span className="material-symbols-outlined text-[22px]">handyman</span>
                  </div>
                  <div>
                    <h3 className="text-body-md font-semibold text-on-surface">Complaints & Helpdesk Tickets</h3>
                    <p className="text-body-xs text-on-surface-variant mt-0.5">
                      Instant alerts when your complaint is assigned, updated to In Progress, or Resolved
                    </p>
                  </div>
                </div>
                <label className="relative inline-flex items-center cursor-pointer shrink-0">
                  <input
                    type="checkbox"
                    checked={preferences.complaints}
                    onChange={() => handleTogglePref("complaints")}
                    className="sr-only peer"
                  />
                  <div className="w-11 h-6 bg-surface-container-high peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-outline-variant after:border after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-primary"></div>
                </label>
              </div>

              {/* Amenity Bookings */}
              <div className="flex items-center justify-between py-4">
                <div className="flex items-start gap-3.5 pr-4">
                  <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-indigo-100 text-indigo-700">
                    <span className="material-symbols-outlined text-[22px]">pool</span>
                  </div>
                  <div>
                    <h3 className="text-body-md font-semibold text-on-surface">Facility & Amenity Bookings</h3>
                    <p className="text-body-xs text-on-surface-variant mt-0.5">
                      Confirmations and reminders for Clubhouse, Swimming Pool, or Tennis Court slots
                    </p>
                  </div>
                </div>
                <label className="relative inline-flex items-center cursor-pointer shrink-0">
                  <input
                    type="checkbox"
                    checked={preferences.amenities}
                    onChange={() => handleTogglePref("amenities")}
                    className="sr-only peer"
                  />
                  <div className="w-11 h-6 bg-surface-container-high peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-outline-variant after:border after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-primary"></div>
                </label>
              </div>

              {/* Polls & Surveys */}
              <div className="flex items-center justify-between py-4">
                <div className="flex items-start gap-3.5 pr-4">
                  <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-purple-100 text-purple-700">
                    <span className="material-symbols-outlined text-[22px]">how_to_vote</span>
                  </div>
                  <div>
                    <h3 className="text-body-md font-semibold text-on-surface">Community Polls & Surveys</h3>
                    <p className="text-body-xs text-on-surface-variant mt-0.5">
                      Alerts when new community ballots or feedback surveys are opened for your flat
                    </p>
                  </div>
                </div>
                <label className="relative inline-flex items-center cursor-pointer shrink-0">
                  <input
                    type="checkbox"
                    checked={preferences.polls}
                    onChange={() => handleTogglePref("polls")}
                    className="sr-only peer"
                  />
                  <div className="w-11 h-6 bg-surface-container-high peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-outline-variant after:border after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-primary"></div>
                </label>
              </div>

              {/* Visitor Gate Alerts */}
              <div className="flex items-center justify-between py-4">
                <div className="flex items-start gap-3.5 pr-4">
                  <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-blue-100 text-blue-700">
                    <span className="material-symbols-outlined text-[22px]">badge</span>
                  </div>
                  <div>
                    <h3 className="text-body-md font-semibold text-on-surface">Visitor & Gate Entry Alerts</h3>
                    <p className="text-body-xs text-on-surface-variant mt-0.5">
                      Instant notifications when deliveries, cabs, or guests arrive at the security gate
                    </p>
                  </div>
                </div>
                <label className="relative inline-flex items-center cursor-pointer shrink-0">
                  <input
                    type="checkbox"
                    checked={preferences.visitors}
                    onChange={() => handleTogglePref("visitors")}
                    className="sr-only peer"
                  />
                  <div className="w-11 h-6 bg-surface-container-high peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-outline-variant after:border after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-primary"></div>
                </label>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* TAB 3: Session & Devices (current JWT browser session info and logout button) */}
      {activeTab === "session" && (
        <div className="space-y-6">
          <div className="rounded-2xl border border-outline-variant bg-surface-container-lowest p-5 sm:p-7 shadow-sm space-y-5">
            <div>
              <h2 className="text-title-md font-bold text-on-surface">Active Session</h2>
              <p className="mt-0.5 text-body-sm text-on-surface-variant">
                You are currently logged into ResidentOne Web Client
              </p>
            </div>

            <div className="flex items-center justify-between rounded-xl border border-outline-variant/60 bg-surface-container-low p-4">
              <div className="flex items-center gap-3">
                <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-100 text-emerald-700">
                  <span className="material-symbols-outlined text-[22px]">laptop_mac</span>
                </div>
                <div>
                  <div className="flex items-center gap-2">
                    <span className="text-body-md font-bold text-on-surface">Web Browser</span>
                    <span className="rounded-full bg-emerald-100 px-2 py-0.5 text-[11px] font-bold text-emerald-800">
                      Current Device
                    </span>
                  </div>
                  <p className="text-label-sm text-outline mt-0.5">
                    Logged in via JWT Authentication
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={handleLogout}
                className="inline-flex items-center gap-1.5 rounded-xl border border-error/30 bg-error/5 px-3.5 py-2 text-label-md font-semibold text-error hover:bg-error/10 transition-colors cursor-pointer"
              >
                <span className="material-symbols-outlined text-[18px]">logout</span>
                <span>Logout</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Delete Account Modal: Password-gated confirmation for permanent removal */}
      {isDeleteModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-xs">
          <div className="w-full max-w-md rounded-2xl bg-surface-container-lowest p-6 shadow-xl border border-outline-variant animate-in fade-in zoom-in-95">
            <div className="flex items-center gap-3 text-error">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-error/10 text-error">
                <span className="material-symbols-outlined text-[24px]">delete_forever</span>
              </div>
              <div>
                <h3 className="text-title-md font-bold text-on-surface">Delete Account</h3>
                <p className="text-label-sm text-on-surface-variant">This action is permanent and irreversible</p>
              </div>
            </div>

            <p className="mt-4 text-body-sm text-on-surface-variant">
              Are you sure you want to delete your account? All your personal information, membership links, and access rights will be revoked.
            </p>

            {deleteError && (
              <div className="mt-3 flex items-start gap-2 rounded-xl border border-error/30 bg-error/5 p-3 text-body-sm text-error">
                <span className="material-symbols-outlined text-[18px] shrink-0 mt-0.5">error</span>
                <span>{deleteError}</span>
              </div>
            )}

            <form onSubmit={handleConfirmDeleteAccount} className="mt-4 space-y-4">
              <div>
                <label className="block text-label-md font-medium text-on-surface mb-1">
                  Enter your current password to confirm *
                </label>
                <div className="relative">
                  <input
                    type={showDeletePassword ? "text" : "password"}
                    value={deleteConfirmPassword}
                    onChange={(e) => setDeleteConfirmPassword(e.target.value)}
                    required
                    placeholder="Enter password"
                    className="w-full rounded-xl border border-outline-variant bg-surface py-2.5 pl-3.5 pr-10 text-body-sm text-on-surface placeholder:text-outline focus:border-error focus:outline-none focus:ring-1 focus:ring-error"
                  />
                  <button
                    type="button"
                    onClick={() => setShowDeletePassword((prev) => !prev)}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-outline hover:text-on-surface cursor-pointer"
                  >
                    <span className="material-symbols-outlined text-[20px]">
                      {showDeletePassword ? "visibility_off" : "visibility"}
                    </span>
                  </button>
                </div>
              </div>

              <div className="flex items-center justify-end gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => setIsDeleteModalOpen(false)}
                  disabled={deleteAccountMutation.isPending}
                  className="rounded-xl border border-outline-variant px-4 py-2 text-label-md font-medium text-on-surface-variant hover:bg-surface-container-high transition-colors cursor-pointer disabled:opacity-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={deleteAccountMutation.isPending}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-error px-4 py-2 text-label-md font-semibold text-on-error hover:bg-error/90 transition-colors cursor-pointer shadow-sm disabled:opacity-50"
                >
                  <span className="material-symbols-outlined text-[18px]">
                    {deleteAccountMutation.isPending ? "hourglass_top" : "delete_forever"}
                  </span>
                  <span>
                    {deleteAccountMutation.isPending ? "Deleting..." : "Permanently Delete"}
                  </span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
