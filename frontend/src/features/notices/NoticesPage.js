/**
 * @file NoticesPage.js
 * @description Society notice board listing all announcements, with a detail modal for
 * reading full content and inline edit/delete controls for authorized users.
 *
 * Route: `/notices` (no route params).
 * APIs / Stores:
 *   - `useSocietyStore` (`selectActiveSociety`, `selectActiveMembership`) for active society and role.
 *   - `GET /societies/permissions` (`["society-permissions", societyId]`) to determine
 *     `create_notice` permission, which also gates edit/delete management actions.
 *   - `getNotices` (`["notices", societyId]`) for the society's announcements list.
 *   - `updateNotice` and `deleteNotice` mutations, each invalidating `["notices"]`.
 * User Flows:
 *   1. Browse notices (the first item is visually highlighted as "Latest").
 *   2. Click any card to open `NoticeDetailModal` (supports backdrop click and Escape key).
 *   3. Users with `create_notice` can create a new notice (`/notices/new`), edit via
 *      `EditNoticeModal`, or delete via `ConfirmDialog`.
 */
import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import useSocietyStore, {
  selectActiveMembership,
  selectActiveSociety,
} from "../../stores/society.store";
import { getNotices, updateNotice, deleteNotice, extractApiError, timeAgo } from "../../lib/notices";
import api from "../../lib/api";
import { hasPermission } from "../../lib/permissions";
import ConfirmDialog from "../../components/ui/ConfirmDialog";

// Renders an individual notice summary card. Clicking the card opens the full detail
// modal; edit/delete buttons stop event propagation so they don't also trigger `onOpen`.
function NoticeCard({ notice, onOpen, canManage, onEdit, onDelete }) {
  return (
    <article
      onClick={() => onOpen(notice)}
      className={`group relative flex flex-col justify-between overflow-hidden rounded-[20px] border p-4 pl-5 shadow-2xs transition-all duration-300 hover:-translate-y-0.5 hover:shadow-[0_16px_40px_rgba(0,35,22,0.10)] sm:p-5 sm:pl-6 cursor-pointer ${
        notice.isLatest
          ? "border-primary/30 bg-primary/[0.04]"
          : "border-black/[0.06] bg-white hover:border-primary/40"
      }`}
    >
      <span
        aria-hidden="true"
        className={`absolute inset-y-0 left-0 w-1.5 transition-colors ${
          notice.isLatest
            ? "bg-gradient-to-b from-primary to-emerald-400"
            : "bg-outline-variant/60 group-hover:bg-primary"
        }`}
      />

      <div>
        <div className="flex items-start justify-between gap-3">
          <div className="flex min-w-0 items-center gap-3">
            <span
              className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${
                notice.isLatest
                  ? "bg-primary text-white shadow-[0_8px_20px_rgba(0,105,72,0.30)]"
                  : "bg-primary/10 text-primary"
              }`}
            >
              <span className="material-symbols-outlined text-[19px]">campaign</span>
            </span>
            <div className="min-w-0">
              <h3 className="truncate font-display text-body-lg font-semibold text-on-surface">
                {notice.title}
              </h3>
              <p className="mt-0.5 flex items-center gap-1.5 truncate text-label-sm text-outline">
                <span className="shrink-0">{timeAgo(notice.createdAt)}</span>
                <span aria-hidden="true" className="text-outline-variant">·</span>
                <span className="truncate">{notice.authorName}</span>
              </p>
            </div>
          </div>
          <div className="flex items-center gap-1 shrink-0">
            {notice.isLatest && (
              <span className="mr-1 rounded-full bg-primary px-2.5 py-0.5 text-label-sm font-semibold text-white shadow-[0_4px_12px_rgba(0,105,72,0.30)]">
                Latest
              </span>
            )}
            {canManage && (
              <div className="flex items-center gap-1" onClick={(e) => e.stopPropagation()}>
                <button
                  type="button"
                  onClick={() => onEdit(notice)}
                  className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-full text-on-surface-variant transition-all hover:bg-primary/10 hover:text-primary"
                  title="Edit Notice"
                >
                  <span className="material-symbols-outlined text-[17px]">edit</span>
                </button>
                <button
                  type="button"
                  onClick={() => onDelete(notice)}
                  className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-full text-on-surface-variant transition-all hover:bg-error-container hover:text-error"
                  title="Delete Notice"
                >
                  <span className="material-symbols-outlined text-[17px]">delete</span>
                </button>
              </div>
            )}
          </div>
        </div>

        <p className="mt-3 line-clamp-3 text-body-sm leading-relaxed text-on-surface-variant">
          {notice.body}
        </p>
      </div>

      <div className="mt-4 flex items-center justify-end gap-1 border-t border-black/[0.05] pt-3 text-label-md font-semibold text-primary">
        Read full notice
        <span className="material-symbols-outlined text-[16px] transition-transform duration-200 group-hover:translate-x-1">
          arrow_forward
        </span>
      </div>
    </article>
  );
}

// Modal displaying the full, untruncated notice body, author attribution, and optional
// manage actions. Closes on backdrop click, close button, or pressing Escape.
function NoticeDetailModal({ notice, onClose, canManage, onEdit, onDelete }) {
  useEffect(() => {
    const handleEscape = (event) => {
      if (event.key === "Escape") onClose();
    };
    document.addEventListener("keydown", handleEscape);
    return () => document.removeEventListener("keydown", handleEscape);
  }, [onClose]);

  if (!notice) return null;

  return (
    <div className="fixed inset-0 z-[60] flex items-center justify-center p-4">
      <div className="absolute inset-0 bg-inverse-surface/40 backdrop-blur-sm" onClick={onClose} />
      <div
        role="dialog"
        aria-modal="true"
        aria-label={notice.title}
        className="relative max-h-[85vh] w-full max-w-xl overflow-y-auto rounded-[24px] border border-black/[0.06] bg-white p-6 shadow-[0_24px_60px_rgba(0,35,22,0.25)] animate-fade-slide-up"
      >
        <div className="flex items-center justify-between pb-2">
          <div className="flex items-center gap-2 text-label-sm text-outline">
            <span className="material-symbols-outlined text-[16px]">campaign</span>
            {timeAgo(notice.createdAt)}
          </div>
          <div className="flex items-center gap-1">
            {canManage && (
              <>
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onEdit(notice);
                  }}
                  className="flex h-9 w-9 cursor-pointer items-center justify-center rounded-full text-on-surface-variant transition-all hover:bg-primary/10 hover:text-primary"
                  title="Edit"
                >
                  <span className="material-symbols-outlined text-[18px]">edit</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onDelete(notice);
                  }}
                  className="flex h-9 w-9 cursor-pointer items-center justify-center rounded-full text-on-surface-variant transition-all hover:bg-error-container hover:text-error"
                  title="Delete"
                >
                  <span className="material-symbols-outlined text-[18px]">delete</span>
                </button>
              </>
            )}
            <button
              type="button"
              onClick={onClose}
              aria-label="Close"
              className="flex h-9 w-9 cursor-pointer items-center justify-center rounded-full border border-black/[0.08] bg-white text-on-surface-variant transition-all hover:bg-surface-container active:scale-95"
            >
              <span className="material-symbols-outlined text-[22px]">close</span>
            </button>
          </div>
        </div>

        <h2 className="mt-2 pr-8 font-display text-[22px] font-bold leading-snug text-on-surface">
          {notice.title}
        </h2>
        <p className="mt-4 whitespace-pre-line text-body-md text-on-surface-variant leading-relaxed">
          {notice.body}
        </p>
        <p className="mt-6 flex items-center gap-1 border-t border-black/[0.06] pt-3 text-label-sm text-outline">
          <span className="material-symbols-outlined text-[14px]">person</span>
          Posted by {notice.authorName}
        </p>
      </div>
    </div>
  );
}

// Modal form for editing an existing notice's title and message content. Resets local
// field state whenever `notice` changes or the modal re-opens.
function EditNoticeModal({ notice, open, onClose, onSave, isSaving, error }) {
  const [title, setTitle] = useState(notice?.title || "");
  const [body, setBody] = useState(notice?.body || "");

  useEffect(() => {
    if (notice) {
      setTitle(notice.title || "");
      setBody(notice.body || "");
    }
  }, [notice, open]);

  if (!open || !notice) return null;

  const handleSubmit = (e) => {
    e.preventDefault();
    if (!title.trim() || !body.trim()) return;
    onSave({ id: notice.id, title: title.trim(), body: body.trim() });
  };

  return (
    <div className="fixed inset-0 z-[60] flex items-center justify-center p-4">
      <div className="absolute inset-0 bg-inverse-surface/40 backdrop-blur-sm" onClick={isSaving ? undefined : onClose} />
      <div
        role="dialog"
        aria-modal="true"
        className="relative w-full max-w-lg rounded-[24px] border border-black/[0.06] bg-white p-6 shadow-[0_24px_60px_rgba(0,35,22,0.25)] space-y-4 animate-fade-slide-up"
      >
        <div className="flex items-center justify-between">
          <h2 className="font-display text-title-md font-bold text-on-surface">Edit Notice</h2>
          <button
            type="button"
            onClick={onClose}
            disabled={isSaving}
            className="flex h-9 w-9 cursor-pointer items-center justify-center rounded-full border border-black/[0.08] bg-white text-on-surface-variant transition-all hover:bg-surface-container active:scale-95 disabled:opacity-60"
          >
            <span className="material-symbols-outlined text-[19px]">close</span>
          </button>
        </div>

        {error && <p className="text-body-sm text-error">{error}</p>}

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-label-sm font-semibold text-on-surface mb-1">
              Title <span className="text-error">*</span>
            </label>
            <input
              type="text"
              required
              minLength={3}
              maxLength={150}
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              disabled={isSaving}
              className="w-full rounded-xl border border-black/[0.08] bg-surface-container-lowest px-3.5 py-2.5 text-body-sm text-on-surface shadow-2xs transition-all focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20"
            />
          </div>

          <div>
            <label className="block text-label-sm font-semibold text-on-surface mb-1">
              Notice Content <span className="text-error">*</span>
            </label>
            <textarea
              required
              minLength={5}
              maxLength={2000}
              rows={5}
              value={body}
              onChange={(e) => setBody(e.target.value)}
              disabled={isSaving}
              className="w-full rounded-xl border border-black/[0.08] bg-surface-container-lowest px-3.5 py-2.5 text-body-sm text-on-surface shadow-2xs transition-all focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20"
            />
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={onClose}
              disabled={isSaving}
              className="rounded-full border border-black/[0.08] bg-white px-5 py-2.5 text-label-md font-semibold text-on-surface shadow-2xs transition-all hover:border-primary/30 hover:bg-surface-container-low cursor-pointer disabled:opacity-60 active:scale-[0.97]"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={isSaving || !title.trim() || !body.trim()}
              className="rounded-full bg-primary px-5 py-2.5 text-label-md font-semibold text-white shadow-[0_4px_16px_rgba(0,105,72,0.25)] transition-all hover:bg-primary-hover cursor-pointer disabled:opacity-60 active:scale-[0.97]"
            >
              {isSaving ? "Saving..." : "Save Changes"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

export default function NoticesPage() {
  const activeSociety = useSocietyStore(selectActiveSociety);
  const activeMembership = useSocietyStore(selectActiveMembership);
  // Load the society permission matrix and derive `canCreateNotice`, which controls
  // visibility of both the "New Notice" CTA and edit/delete controls on each notice.
  const permissionsQuery = useQuery({
    queryKey: ["society-permissions", activeSociety?.id],
    queryFn: async () => (await api.get("/societies/permissions")).data.data,
    enabled: Boolean(activeSociety),
  });
  const canCreateNotice = hasPermission(activeMembership?.role, "create_notice", permissionsQuery.data);
  const queryClient = useQueryClient();

  // Track which notice is currently being viewed, edited, or queued for deletion,
  // plus a shared error message for failed update/delete mutations.
  const [selectedNotice, setSelectedNotice] = useState(null);
  const [editingNotice, setEditingNotice] = useState(null);
  const [deletingNotice, setDeletingNotice] = useState(null);
  const [actionError, setActionError] = useState("");

  // Fetch all notices for the active society (expected newest-first so index 0 is "Latest").
  const noticesQuery = useQuery({
    queryKey: ["notices", activeSociety?.id],
    queryFn: async () => (await getNotices()).data.data,
    enabled: Boolean(activeSociety),
  });

  // Update mutation: refreshes the notices cache and closes the edit modal on success.
  const updateMutation = useMutation({
    mutationFn: ({ id, title, body }) => updateNotice(id, { title, body }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["notices"] });
      setEditingNotice(null);
      setActionError("");
    },
    onError: (err) => setActionError(extractApiError(err, "Failed to update notice")),
  });

  // Delete mutation: refreshes the notices cache and clears both delete and detail
  // modal states so a deleted notice cannot stay open in the reader modal.
  const deleteMutation = useMutation({
    mutationFn: (id) => deleteNotice(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["notices"] });
      setDeletingNotice(null);
      setSelectedNotice(null);
      setActionError("");
    },
    onError: (err) => setActionError(extractApiError(err, "Failed to delete notice")),
  });

  const notices = noticesQuery.data || [];

  return (
    <div className="mx-auto max-w-6xl space-y-5 sm:space-y-6">
      {/* Page header with back link and permission-gated "New Notice" button */}
      <section className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <Link
            to="/dashboard"
            className="mb-1 inline-flex items-center gap-1 text-label-md text-on-surface-variant no-underline hover:text-primary"
          >
            <span className="material-symbols-outlined text-[16px]">arrow_back</span>
            Dashboard
          </Link>
          <div className="flex items-center gap-3">
            <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-[16px] bg-gradient-to-br from-primary-deep to-primary text-white shadow-[0_10px_24px_rgba(0,105,72,0.30)]">
              <span className="material-symbols-outlined text-[22px]">campaign</span>
            </span>
            <div>
              <h1 className="page-title">Notices</h1>
              <p className="page-subtitle">
                Announcements from your society admin.
              </p>
            </div>
          </div>
        </div>
        {canCreateNotice && (
          <Link
            to="/notices/new"
            className="inline-flex items-center gap-2 rounded-full bg-primary px-5 py-2.5 text-label-md font-semibold text-white no-underline shadow-[0_4px_16px_rgba(0,105,72,0.25)] transition-all duration-200 hover:bg-primary-hover active:scale-[0.97]"
          >
            <span className="material-symbols-outlined text-[18px]">add</span>
            New Notice
          </Link>
        )}
      </section>

      {/* Loading skeletons and error state */}
      {noticesQuery.isLoading && (
        <div className="space-y-3">
          {Array.from({ length: 3 }).map((_, i) => (
            <div key={i} className="h-28 animate-pulse rounded-[20px] bg-surface-container-high" />
          ))}
        </div>
      )}

      {noticesQuery.isError && (
        <div className="rounded-[20px] border border-red-200 bg-red-50 p-6 text-center text-body-md text-error shadow-2xs">
          {extractApiError(noticesQuery.error, "Failed to load notices.")}
        </div>
      )}

      {/* Notice list or empty state; first item is tagged as `isLatest` */}
      {noticesQuery.isSuccess && (
        <section className="space-y-3">
          {notices.length === 0 ? (
            <div className="rounded-[24px] border border-dashed border-outline-variant bg-white p-10 text-center shadow-2xs">
              <span className="mx-auto flex h-14 w-14 items-center justify-center rounded-[18px] bg-primary/10 text-primary">
                <span className="material-symbols-outlined text-[26px]">campaign</span>
              </span>
              <p className="mt-3 text-body-md text-on-surface-variant">
                No notices yet.{" "}
                {canCreateNotice && (
                  <Link to="/notices/new" className="text-primary hover:underline">
                    Publish the first one.
                  </Link>
                )}
              </p>
            </div>
          ) : (
            notices.map((notice, index) => (
              <NoticeCard
                key={notice.id}
                notice={{ ...notice, isLatest: index === 0 }}
                canManage={canCreateNotice}
                onOpen={setSelectedNotice}
                onEdit={(n) => {
                  setActionError("");
                  setEditingNotice(n);
                }}
                onDelete={(n) => {
                  setActionError("");
                  setDeletingNotice(n);
                }}
              />
            ))
          )}
        </section>
      )}

      {/* Modals for reading full notices, editing content, and confirming deletion */}
      <NoticeDetailModal
        notice={selectedNotice}
        canManage={canCreateNotice}
        onClose={() => setSelectedNotice(null)}
        onEdit={(n) => {
          setActionError("");
          setEditingNotice(n);
        }}
        onDelete={(n) => {
          setActionError("");
          setDeletingNotice(n);
        }}
      />

      <EditNoticeModal
        notice={editingNotice}
        open={Boolean(editingNotice)}
        onClose={() => {
          setEditingNotice(null);
          setActionError("");
        }}
        onSave={(data) => updateMutation.mutate(data)}
        isSaving={updateMutation.isPending}
        error={actionError}
      />

      <ConfirmDialog
        open={Boolean(deletingNotice)}
        title={`Delete Notice "${deletingNotice?.title}"?`}
        message="Are you sure you want to delete this notice? It will be removed from the society notice board."
        confirmLabel="Delete Notice"
        danger
        busy={deleteMutation.isPending}
        error={actionError}
        onConfirm={() => deleteMutation.mutate(deletingNotice?.id)}
        onClose={() => {
          setDeletingNotice(null);
          setActionError("");
        }}
      />
    </div>
  );
}
