/**
 * @file CommunityPage.js
 * @description Unified Community Hub combining three tabs for the active society:
 *  - Circulars & Notices (with modal reader view)
 *  - Live Polls (with inline voting and percentage progress bars after voting/closing)
 *  - Resident Directory (with quick Call and WhatsApp actions)
 *
 * Route: /community (no URL route params; uses local tab & search state).
 * Store/API usage:
 *  - `useSocietyStore` (`selectActiveSociety`)
 *  - `getNotices(40)` (`lib/notices`), `getPolls()` & `votePoll()` (`lib/polls`), `getSocietyDirectory()` (`lib/directory`)
 *
 * User flows:
 *  1. Switch between Notices, Live Polls, and Directory tabs (switching clears the search query).
 *  2. Filter the active tab's items client-side by keyword.
 *  3. Open a full circular in a modal overlay or cast a vote on an active poll.
 *  4. Jump directly to `/notices/new` or `/polls/new` from the header CTAs.
 */
import { useState, useMemo } from "react";
import { Link } from "react-router-dom";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import useSocietyStore, {
  selectActiveSociety,
} from "../../stores/society.store";
import { getNotices, timeAgo } from "../../lib/notices";
import { getPolls, votePoll, formatPollEndDate } from "../../lib/polls";
import { getSocietyDirectory } from "../../lib/directory";

export default function CommunityPage() {
  const queryClient = useQueryClient();
  const activeSociety = useSocietyStore(selectActiveSociety);

  const societyId = activeSociety?.id || activeSociety?._id;
  const [activeTab, setActiveTab] = useState("notices"); // 'notices' | 'polls' | 'directory'
  const [search, setSearch] = useState("");
  const [selectedNotice, setSelectedNotice] = useState(null);
  const [, setVotingId] = useState(null);
  const [statusMsg, setStatusMsg] = useState("");
  const [errorMsg, setErrorMsg] = useState("");

  // Queries: each normalizes multiple possible API response envelopes (`data.data`, `data`, or raw array)
  // to guard against inconsistent backend wrapper shapes. All three are gated on `societyId`.
  const { data: noticesData = [], isLoading: loadingNotices } = useQuery({
    queryKey: ["notices", societyId],
    queryFn: async () => {
      const res = await getNotices(40);
      const raw = res?.data?.data ?? res?.data?.notices ?? res?.data ?? res;
      return Array.isArray(raw) ? raw : [];
    },
    enabled: Boolean(societyId),
  });
  const notices = useMemo(() => (Array.isArray(noticesData) ? noticesData : []), [noticesData]);

  // Fetch community polls (active and closed) for the active society.
  const { data: pollsRes, isLoading: loadingPolls } = useQuery({
    queryKey: ["polls", societyId],
    queryFn: () => getPolls(),
    enabled: Boolean(societyId),
  });

  const polls = useMemo(
    () =>
      Array.isArray(pollsRes?.data?.data)
        ? pollsRes.data.data
        : Array.isArray(pollsRes?.data)
        ? pollsRes.data
        : Array.isArray(pollsRes)
        ? pollsRes
        : [],
    [pollsRes]
  );

  // Fetch the society directory for the third tab; cached under the shared `["directory", societyId]` key.
  const { data: dirRes, isLoading: loadingDir } = useQuery({
    queryKey: ["directory", societyId],
    queryFn: () => getSocietyDirectory(),
    enabled: Boolean(societyId),
  });

  const directory = useMemo(
    () =>
      Array.isArray(dirRes?.data?.data)
        ? dirRes.data.data
        : Array.isArray(dirRes?.data)
        ? dirRes.data
        : Array.isArray(dirRes)
        ? dirRes
        : [],
    [dirRes]
  );

  // Cast a vote for a poll option and invalidate the polls cache to refresh totals and `userVoted` state.
  // Displays transient toast banners for both success and error states (3.5s auto-dismiss).
  const voteMutation = useMutation({
    mutationFn: ({ pollId, optionIdx }) => votePoll(pollId, optionIdx),
    onSuccess: () => {
      queryClient.invalidateQueries(["polls", societyId]);
      setVotingId(null);
      setStatusMsg("Vote recorded successfully!");
      setTimeout(() => setStatusMsg(""), 3500);
    },
    onError: (err) => {
      setVotingId(null);
      setErrorMsg(err?.response?.data?.message || "Failed to submit vote");
      setTimeout(() => setErrorMsg(""), 3500);
    },
  });

  const handleVote = (pollId, optionIdx) => {
    setVotingId(pollId);
    voteMutation.mutate({ pollId, optionIdx });
  };

  // Client-side filter for notices matching title, body content, or category.
  const filteredNotices = useMemo(() => {
    const list = Array.isArray(notices) ? notices : [];
    if (!search.trim()) return list;
    const q = search.toLowerCase();
    return list.filter(
      (n) =>
        (n?.title || "").toLowerCase().includes(q) ||
        (n?.content || "").toLowerCase().includes(q) ||
        (n?.category || "").toLowerCase().includes(q)
    );
  }, [notices, search]);

  // Client-side filter for polls matching question text or description.
  const filteredPolls = useMemo(() => {
    const list = Array.isArray(polls) ? polls : [];
    if (!search.trim()) return list;
    const q = search.toLowerCase();
    return list.filter(
      (p) =>
        (p?.question || "").toLowerCase().includes(q) ||
        (p?.description || "").toLowerCase().includes(q)
    );
  }, [polls, search]);

  // Client-side filter for directory cards matching name, phone, unit number, or wing name.
  const filteredDirectory = useMemo(() => {
    const list = Array.isArray(directory) ? directory : [];
    if (!search.trim()) return list;
    const q = search.toLowerCase();
    return list.filter(
      (m) =>
        (m?.user?.name || m?.name || "").toLowerCase().includes(q) ||
        (m?.user?.phone || m?.phone || "").toLowerCase().includes(q) ||
        (m?.unit?.unitNumber || m?.unitNumber || "").toLowerCase().includes(q) ||
        (m?.wing?.name || m?.wing || "").toLowerCase().includes(q)
    );
  }, [directory, search]);

  return (
    <div className="mx-auto max-w-6xl px-4 py-6 md:px-8 space-y-6">
      {/* Toast Alert */}
      {statusMsg && (
        <div className="flex items-center gap-2 rounded-[20px] bg-emerald-50 border border-emerald-200 p-4 text-emerald-800 text-sm font-medium shadow-2xs">
          <span className="material-symbols-outlined text-emerald-600">check_circle</span>
          {statusMsg}
        </div>
      )}
      {errorMsg && (
        <div className="flex items-center gap-2 rounded-[20px] bg-red-50 border border-red-200 p-4 text-red-800 text-sm font-medium shadow-2xs">
          <span className="material-symbols-outlined text-red-600">error</span>
          {errorMsg}
        </div>
      )}

      {/* Header */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <div className="flex items-center gap-3">
            <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-[18px] bg-gradient-to-br from-primary-deep to-primary text-white shadow-[0_10px_24px_rgba(0,105,72,0.30)]">
              <span className="material-symbols-outlined text-[24px]">forum</span>
            </span>
            <h1 className="font-display text-[26px] font-bold leading-tight text-on-surface md:text-3xl">Community Hub</h1>
          </div>
          <p className="mt-2 text-body-sm text-on-surface-variant">
            Stay updated with society circulars, participate in active community polls, and find your neighbors.
          </p>
        </div>

        <div className="flex shrink-0 items-center gap-2">
          <Link
            to="/notices/new"
            className="inline-flex items-center gap-1.5 rounded-full border border-black/[0.08] bg-white px-4 py-2.5 text-xs font-semibold text-on-surface shadow-2xs no-underline transition-all duration-200 hover:border-primary/30 hover:shadow-[0_8px_20px_rgba(0,35,22,0.08)] active:scale-[0.97]"
          >
            <span className="material-symbols-outlined text-[16px] text-primary">campaign</span>
            Post Notice
          </Link>
          <Link
            to="/polls/new"
            className="inline-flex items-center gap-1.5 rounded-full bg-primary px-4 py-2.5 text-xs font-semibold text-white shadow-[0_4px_16px_rgba(0,105,72,0.25)] no-underline transition-all duration-200 hover:bg-primary-hover active:scale-[0.97]"
          >
            <span className="material-symbols-outlined text-[16px]">how_to_vote</span>
            Create Poll
          </Link>
        </div>
      </div>

      {/* Tab Switcher & Search Bar */}
      <div className="rounded-[24px] border border-black/[0.06] bg-white p-3 shadow-[0_12px_30px_rgba(0,35,22,0.06)] space-y-3">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          {/* Tabs */}
          <div className="flex items-center gap-1 overflow-x-auto rounded-full bg-surface-container/70 p-1 text-xs font-semibold no-scrollbar">
            <button
              onClick={() => { setActiveTab("notices"); setSearch(""); }}
              className={`flex shrink-0 items-center gap-1.5 rounded-full px-4 py-2 transition-all ${
                activeTab === "notices"
                  ? "bg-white font-bold text-primary shadow-2xs"
                  : "text-on-surface-variant hover:text-on-surface"
              }`}
            >
              <span className="material-symbols-outlined text-[16px]">campaign</span>
              Circulars & Notices
              <span className="ml-1 rounded-full bg-primary/10 px-1.5 py-0.2 text-[10px] text-primary">
                {notices.length}
              </span>
            </button>

            <button
              onClick={() => { setActiveTab("polls"); setSearch(""); }}
              className={`flex shrink-0 items-center gap-1.5 rounded-full px-4 py-2 transition-all ${
                activeTab === "polls"
                  ? "bg-white font-bold text-primary shadow-2xs"
                  : "text-on-surface-variant hover:text-on-surface"
              }`}
            >
              <span className="material-symbols-outlined text-[16px]">how_to_vote</span>
              Live Polls
              <span className="ml-1 rounded-full bg-primary/10 px-1.5 py-0.2 text-[10px] text-primary">
                {polls.filter((p) => p.status === "active").length}
              </span>
            </button>

            <button
              onClick={() => { setActiveTab("directory"); setSearch(""); }}
              className={`flex shrink-0 items-center gap-1.5 rounded-full px-4 py-2 transition-all ${
                activeTab === "directory"
                  ? "bg-white font-bold text-primary shadow-2xs"
                  : "text-on-surface-variant hover:text-on-surface"
              }`}
            >
              <span className="material-symbols-outlined text-[16px]">group</span>
              Resident Directory
              <span className="ml-1 rounded-full bg-surface-container-high px-1.5 py-0.2 text-[10px] text-on-surface-variant">
                {directory.length}
              </span>
            </button>
          </div>

          {/* Search input */}
          <div className="relative flex-1 sm:max-w-xs">
            <span className="material-symbols-outlined absolute left-3.5 top-1/2 -translate-y-1/2 text-on-surface-variant text-[18px]">search</span>
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder={`Search ${activeTab}...`}
              className="w-full rounded-full border border-black/[0.06] bg-surface-container-low py-2.5 pl-10 pr-4 text-xs text-on-surface shadow-2xs transition-all focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/15"
            />
          </div>
        </div>
      </div>

      {/* TAB 1: NOTICES & CIRCULARS */}
      {activeTab === "notices" && (
        <div className="space-y-4">
          {loadingNotices ? (
            <div className="py-16 text-center text-on-surface-variant">
              <span className="material-symbols-outlined animate-spin text-[32px] text-primary">progress_activity</span>
              <p className="mt-2 text-sm">Loading circulars...</p>
            </div>
          ) : filteredNotices.length === 0 ? (
            <div className="rounded-[24px] border border-dashed border-outline-variant bg-white p-12 text-center text-on-surface-variant shadow-2xs">
              <span className="mx-auto flex h-14 w-14 items-center justify-center rounded-[18px] bg-primary/10 text-primary">
                <span className="material-symbols-outlined text-[26px]">campaign</span>
              </span>
              <h3 className="mt-2 text-base font-semibold text-on-surface">No notices found</h3>
              <p className="mt-1 text-sm">There are no circulars matching your search query.</p>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {filteredNotices.map((notice) => (
                <div
                  key={notice._id || notice.id}
                  onClick={() => setSelectedNotice(notice)}
                  className="group rounded-[24px] border border-black/[0.06] bg-white p-5 shadow-[0_12px_30px_rgba(0,35,22,0.06)] hover:shadow-[0_20px_50px_rgba(0,35,22,0.10)] hover:border-primary/25 hover:-translate-y-0.5 transition-all duration-300 cursor-pointer space-y-3 flex flex-col justify-between"
                >
                  <div className="space-y-2">
                    <div className="flex items-center justify-between gap-2">
                      <span className="rounded-full bg-primary/10 px-2.5 py-0.5 text-xs font-semibold text-primary capitalize">
                        {notice.category || "General Notice"}
                      </span>
                      <span className="text-xs text-on-surface-variant">{timeAgo(notice.createdAt)}</span>
                    </div>

                    <h3 className="font-display text-base font-bold text-on-surface line-clamp-1">{notice.title}</h3>
                    <p className="text-xs text-on-surface-variant line-clamp-3 leading-relaxed">
                      {notice.content}
                    </p>
                  </div>

                  <div className="flex items-center justify-between pt-3 border-t border-black/[0.05] text-xs text-on-surface-variant">
                    <span className="inline-flex items-center gap-1">
                      <span className="material-symbols-outlined text-[15px]">person</span>
                      {notice.postedByName || notice.author?.name || "Society Committee"}
                    </span>
                    <span className="inline-flex items-center gap-1 font-semibold text-primary">
                      Read Circular
                      <span className="material-symbols-outlined text-[15px] transition-transform duration-200 group-hover:translate-x-0.5">arrow_forward</span>
                    </span>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* TAB 2: LIVE POLLS & VOTING */}
      {activeTab === "polls" && (
        <div className="space-y-4">
          {loadingPolls ? (
            <div className="py-16 text-center text-on-surface-variant">
              <span className="material-symbols-outlined animate-spin text-[32px] text-primary">progress_activity</span>
              <p className="mt-2 text-sm">Loading community polls...</p>
            </div>
          ) : filteredPolls.length === 0 ? (
            <div className="rounded-[24px] border border-dashed border-outline-variant bg-white p-12 text-center text-on-surface-variant shadow-2xs">
              <span className="mx-auto flex h-14 w-14 items-center justify-center rounded-[18px] bg-primary/10 text-primary">
                <span className="material-symbols-outlined text-[26px]">how_to_vote</span>
              </span>
              <h3 className="mt-2 text-base font-semibold text-on-surface">No polls found</h3>
              <p className="mt-1 text-sm">There are no active or recent polls.</p>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {filteredPolls.map((poll) => {
                const totalVotes = (poll.options || []).reduce(
                  (sum, opt) => sum + (Number(opt.votes) || 0),
                  0
                );
                const hasVoted = poll.userVoted !== undefined ? poll.userVoted : false;
                const isClosed = poll.status === "closed";

                return (
                  <div
                    key={poll._id || poll.id}
                    className="rounded-[24px] border border-black/[0.06] bg-white p-5 shadow-[0_12px_30px_rgba(0,35,22,0.06)] space-y-4"
                  >
                    <div>
                      <div className="flex items-center justify-between gap-2">
                        <span className={`rounded-full px-2.5 py-0.5 text-xs font-bold uppercase tracking-wider ${
                          isClosed ? "bg-slate-100 text-slate-700" : "bg-emerald-100 text-emerald-800"
                        }`}>
                          {isClosed ? "Closed" : "Live Poll"}
                        </span>
                        <span className="text-xs text-on-surface-variant">
                          {formatPollEndDate(poll.endDate)}
                        </span>
                      </div>

                      <h3 className="mt-2 font-display text-base font-bold text-on-surface">{poll.question}</h3>
                      {poll.description && (
                        <p className="text-xs text-on-surface-variant mt-0.5">{poll.description}</p>
                      )}
                    </div>

                    {/* Poll Options */}
                    <div className="space-y-2">
                      {(poll.options || []).map((opt, idx) => {
                        const votes = Number(opt.votes) || 0;
                        const pct = totalVotes > 0 ? Math.round((votes / totalVotes) * 100) : 0;
                        const isUserChoice = poll.userVoteIndex === idx;

                        return (
                          <div
                            key={idx}
                            onClick={() => !isClosed && !hasVoted && handleVote(poll._id || poll.id, idx)}
                            className={`relative overflow-hidden rounded-2xl border p-3 transition-all duration-200 ${
                              isClosed || hasVoted
                                ? "cursor-default border-black/[0.06] bg-surface-container-low"
                                : "cursor-pointer border-black/[0.08] bg-white hover:border-primary hover:bg-primary/[0.04] hover:shadow-[0_8px_20px_rgba(0,35,22,0.06)]"
                            }`}
                          >
                            {/* Vote percentage fill bar */}
                            {(hasVoted || isClosed) && (
                              <div
                                className={`absolute inset-y-0 left-0 transition-all ${
                                  isUserChoice ? "bg-primary/20" : "bg-surface-container-high"
                                }`}
                                style={{ width: `${pct}%` }}
                              />
                            )}

                            <div className="relative z-10 flex items-center justify-between gap-2 text-xs">
                              <span className="font-semibold text-on-surface flex items-center gap-1.5">
                                {isUserChoice && (
                                  <span className="material-symbols-outlined text-primary text-[16px]">check_circle</span>
                                )}
                                {opt.text}
                              </span>
                              {(hasVoted || isClosed) && (
                                <span className="font-bold text-on-surface-variant shrink-0">
                                  {pct}% ({votes})
                                </span>
                              )}
                            </div>
                          </div>
                        );
                      })}
                    </div>

                    <div className="flex items-center justify-between text-xs text-on-surface-variant pt-3 border-t border-black/[0.05]">
                      <span>{totalVotes} total votes recorded</span>
                      {hasVoted && (
                        <span className="text-emerald-700 font-semibold inline-flex items-center gap-1">
                          <span className="material-symbols-outlined text-[14px]">check</span> You Voted
                        </span>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* TAB 3: RESIDENT DIRECTORY */}
      {activeTab === "directory" && (
        <div className="space-y-4">
          {loadingDir ? (
            <div className="py-16 text-center text-on-surface-variant">
              <span className="material-symbols-outlined animate-spin text-[32px] text-primary">progress_activity</span>
              <p className="mt-2 text-sm">Loading directory...</p>
            </div>
          ) : filteredDirectory.length === 0 ? (
            <div className="rounded-[24px] border border-dashed border-outline-variant bg-white p-12 text-center text-on-surface-variant shadow-2xs">
              <span className="mx-auto flex h-14 w-14 items-center justify-center rounded-[18px] bg-primary/10 text-primary">
                <span className="material-symbols-outlined text-[26px]">group</span>
              </span>
              <h3 className="mt-2 text-base font-semibold text-on-surface">No residents found</h3>
              <p className="mt-1 text-sm">No members match your search criteria.</p>
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              {filteredDirectory.map((m, idx) => {
                const name = m.user?.name || m.name || "Resident";
                const phone = m.user?.phone || m.phone || "";
                const flatLabel = m.unit?.unitNumber || m.unitNumber ? `Flat ${m.unit?.unitNumber || m.unitNumber}` : "Member";
                const wing = m.wing?.name || m.wing || "";
                const roleName = (m.role || "resident").replace(/_/g, " ");

                return (
                  <div
                    key={m._id || m.id || idx}
                    className="rounded-[24px] border border-black/[0.06] bg-white p-5 shadow-[0_12px_30px_rgba(0,35,22,0.06)] transition-all duration-300 hover:-translate-y-0.5 hover:shadow-[0_20px_50px_rgba(0,35,22,0.10)] space-y-3"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex items-center gap-3">
                        <div className="flex h-11 w-11 items-center justify-center rounded-[16px] bg-gradient-to-br from-primary-deep to-primary font-bold text-white text-base shadow-[0_8px_20px_rgba(0,105,72,0.25)]">
                          {name.charAt(0).toUpperCase()}
                        </div>
                        <div>
                          <h4 className="font-bold text-on-surface text-sm line-clamp-1">{name}</h4>
                          <p className="text-xs text-on-surface-variant">
                            {flatLabel} {wing ? `(Wing ${wing})` : ""}
                          </p>
                        </div>
                      </div>
                      <span className="rounded-full bg-surface-container px-2 py-0.5 text-[10px] font-semibold text-on-surface-variant capitalize">
                        {roleName}
                      </span>
                    </div>

                    {phone && (
                      <div className="pt-3 border-t border-black/[0.05] flex items-center justify-between text-xs">
                        <span className="font-mono text-on-surface-variant">{phone}</span>
                        <div className="flex items-center gap-1.5">
                          <a
                            href={`tel:${phone}`}
                            className="flex h-8 w-8 items-center justify-center rounded-full bg-primary/10 text-primary hover:bg-primary hover:text-white transition-all"
                            title="Call resident"
                          >
                            <span className="material-symbols-outlined text-[16px]">call</span>
                          </a>
                          <a
                            href={`https://wa.me/91${phone.replace(/[^0-9]/g, "")}`}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="flex h-8 w-8 items-center justify-center rounded-full bg-emerald-50 text-emerald-700 hover:bg-emerald-600 hover:text-white transition-all"
                            title="WhatsApp"
                          >
                            <span className="material-symbols-outlined text-[16px]">chat</span>
                          </a>
                        </div>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* Notice Detail Modal */}
      {selectedNotice && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-inverse-surface/40 p-4 backdrop-blur-sm" onClick={() => setSelectedNotice(null)}>
          <div className="w-full max-w-xl rounded-[24px] border border-black/[0.06] bg-white p-6 shadow-[0_24px_60px_rgba(0,35,22,0.25)] space-y-4 max-h-[85vh] overflow-y-auto animate-fade-slide-up" onClick={(e) => e.stopPropagation()}>
            <div className="flex items-center justify-between border-b border-black/[0.06] pb-3">
              <span className="rounded-full bg-primary/10 px-3 py-1 text-xs font-semibold text-primary capitalize">
                {selectedNotice.category || "Notice"}
              </span>
              <button
                onClick={() => setSelectedNotice(null)}
                className="flex h-9 w-9 cursor-pointer items-center justify-center rounded-full border border-black/[0.08] bg-white text-on-surface-variant transition-all hover:bg-surface-container active:scale-95"
              >
                <span className="material-symbols-outlined">close</span>
              </button>
            </div>

            <div>
              <h2 className="font-display text-xl font-bold text-on-surface">{selectedNotice.title}</h2>
              <p className="text-xs text-on-surface-variant mt-1">
                Posted by {selectedNotice.postedByName || selectedNotice.author?.name || "Society Admin"} · {timeAgo(selectedNotice.createdAt)}
              </p>
            </div>

            <div className="text-sm text-on-surface leading-relaxed whitespace-pre-line border-t border-b border-black/[0.06] py-4">
              {selectedNotice.content}
            </div>

            <div className="flex justify-end">
              <button
                onClick={() => setSelectedNotice(null)}
                className="cursor-pointer rounded-full bg-primary px-6 py-2.5 text-sm font-semibold text-white shadow-[0_4px_16px_rgba(0,105,72,0.25)] transition-all hover:bg-primary-hover active:scale-[0.97]"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
