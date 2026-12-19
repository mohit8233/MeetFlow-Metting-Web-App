"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { motion } from "framer-motion";
import {
  Search,
  Plus,
  Video,
  CalendarDays,
  Clock3,
  Copy,
  RefreshCw,
  ArrowUpRight,
  Check,
  X,
  Play,
  History,
  LoaderCircle,
  Link2,
  Pencil,
  Trash2,
  Calendar,
  List,
  Mail,
} from "lucide-react";

import meetingService from "@/services/meetingService";
import useAuthStore from "@/store/authStore";
import ScheduleMeetingModal from "@/components/meetings/ScheduleMeetingModal";
import CalendarView from "@/components/meetings/CalendarView";

const FILTERS = ["All", "Upcoming", "Active", "Completed", "Cancelled", "Invitations"];

const formatDate = (date, timezone) => {
  if (!date) return "Not scheduled";
  try {
    return new Date(date).toLocaleDateString("en-IN", {
      day: "numeric",
      month: "short",
      year: "numeric",
      ...(timezone ? { timeZone: timezone } : {}),
    });
  } catch {
    return new Date(date).toLocaleDateString();
  }
};

const formatTime = (date, timezone) => {
  if (!date) return "--:--";
  try {
    return new Date(date).toLocaleTimeString("en-IN", {
      hour: "2-digit",
      minute: "2-digit",
      ...(timezone ? { timeZone: timezone } : {}),
    });
  } catch {
    return new Date(date).toLocaleTimeString([], {
      hour: "2-digit",
      minute: "2-digit",
    });
  }
};

const getStatusLabel = (meeting) => {
  if (meeting.status === "ended") return "Completed";
  if (meeting.status === "active") return "Active";
  if (meeting.status === "scheduled") return "Upcoming";
  if (meeting.status === "cancelled") return "Cancelled";
  return meeting.status || "Unknown";
};

export default function MeetingsPage() {
  const router = useRouter();
  const user = useAuthStore((state) => state.user);
  const userId = String(user?.id || user?._id || "");
  const userTimezone = user?.preferences?.timezone || "Asia/Kolkata";

  const [meetings, setMeetings] = useState([]);
  const [invitations, setInvitations] = useState([]);
  const [filter, setFilter] = useState("All");
  const [viewMode, setViewMode] = useState("list");
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [copiedKey, setCopiedKey] = useState("");
  const [joiningId, setJoiningId] = useState("");

  const [schedulerOpen, setSchedulerOpen] = useState(false);
  const [editingMeeting, setEditingMeeting] = useState(null);
  const [cancelTarget, setCancelTarget] = useState(null);
  const [cancelling, setCancelling] = useState(false);
  const [respondingInviteId, setRespondingInviteId] = useState("");

  const fetchMeetings = useCallback(async (refresh = false) => {
    try {
      if (refresh) setRefreshing(true);
      else setLoading(true);

      setError("");

      const [meetingsRes, invitesRes] = await Promise.all([
        meetingService.getMyMeetings(),
        meetingService.getMyInvitations(),
      ]);

      setMeetings(Array.isArray(meetingsRes?.meetings) ? meetingsRes.meetings : []);
      setInvitations(
        Array.isArray(invitesRes?.invitations) ? invitesRes.invitations : []
      );
    } catch (err) {
      console.error("Fetch meetings error:", err);
      setError(
        err?.response?.data?.message || "Unable to load your meetings."
      );
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    fetchMeetings();
  }, [fetchMeetings]);

  const showNotice = (msg) => {
    setNotice(msg);
    setTimeout(() => setNotice(""), 2600);
  };

  const filteredMeetings = useMemo(() => {
    return meetings.filter((meeting) => {
      const status = getStatusLabel(meeting);
      const matchesFilter = filter === "All" || status === filter;

      const searchText = [
        meeting.title,
        meeting.description,
        meeting.meetingCode,
        meeting._id,
      ]
        .filter(Boolean)
        .join(" ")
        .toLowerCase();

      return matchesFilter && searchText.includes(search.toLowerCase());
    });
  }, [meetings, filter, search]);

  const stats = useMemo(
    () => ({
      total: meetings.length,
      upcoming: meetings.filter((m) => m.status === "scheduled").length,
      active: meetings.filter((m) => m.status === "active").length,
      completed: meetings.filter((m) => m.status === "ended").length,
    }),
    [meetings]
  );

  const pendingInvitesCount = useMemo(
    () => invitations.filter((inv) => inv.status === "pending").length,
    [invitations]
  );

  const copyText = async (text, key, successMsg) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedKey(key);
      if (successMsg) showNotice(successMsg);
      setTimeout(() => setCopiedKey(""), 1800);
    } catch {
      setError("Unable to copy to clipboard.");
    }
  };

  const copyMeetingLink = (meeting) => {
    const url =
      typeof window !== "undefined"
        ? `${window.location.origin}/meeting/${meeting._id}`
        : `/meeting/${meeting._id}`;
    copyText(url, `link-${meeting._id}`, "Meeting link copied!");
  };

  const joinMeeting = async (meeting) => {
    try {
      setJoiningId(meeting._id);
      setError("");

      await meetingService.joinMeetingById(meeting._id);
      router.push(`/meeting/${meeting._id}`);
    } catch (err) {
      setError(
        err?.response?.data?.message || "Unable to join this meeting."
      );
      setJoiningId("");
    }
  };

  const handleCancelMeeting = async () => {
    if (!cancelTarget || cancelling) return;

    try {
      setCancelling(true);
      setError("");
      await meetingService.cancelMeeting(cancelTarget._id);
      setCancelTarget(null);
      showNotice("Meeting cancelled and participants notified.");
      await fetchMeetings(true);
    } catch (err) {
      setError(
        err?.response?.data?.message || "Unable to cancel this meeting."
      );
    } finally {
      setCancelling(false);
    }
  };

  const handleRespondInvitation = async (invitationId, status) => {
    try {
      setRespondingInviteId(invitationId);
      setError("");
      await meetingService.respondToInvitation(invitationId, status);
      showNotice(`Invitation ${status}.`);
      await fetchMeetings(true);
    } catch (err) {
      setError(
        err?.response?.data?.message || "Unable to respond to invitation."
      );
    } finally {
      setRespondingInviteId("");
    }
  };

  return (
    <div className="min-h-screen bg-[#F7F8FA] px-4 py-6 text-[#101522] sm:px-6 lg:px-8">
      <div className="mx-auto max-w-7xl space-y-7">
        {/* Header */}
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
          <div>
            <div className="mb-2 flex items-center gap-2 text-sm font-medium text-[#315A9B]">
              <Video size={16} />
              Meeting Workspace
            </div>

            <h1 className="text-3xl font-bold tracking-tight sm:text-4xl">
              My Meetings
            </h1>

            <p className="mt-2 text-sm text-gray-500">
              Schedule upcoming meetings, manage invitations, and join rooms.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <div className="flex rounded-xl border border-gray-200 bg-white p-1">
              <button
                type="button"
                onClick={() => setViewMode("list")}
                className={`flex items-center gap-1.5 rounded-lg px-3 py-2 text-xs font-semibold transition ${
                  viewMode === "list"
                    ? "bg-[#142B55] text-white"
                    : "text-gray-600 hover:bg-gray-100"
                }`}
              >
                <List size={15} />
                List
              </button>
              <button
                type="button"
                onClick={() => setViewMode("calendar")}
                className={`flex items-center gap-1.5 rounded-lg px-3 py-2 text-xs font-semibold transition ${
                  viewMode === "calendar"
                    ? "bg-[#142B55] text-white"
                    : "text-gray-600 hover:bg-gray-100"
                }`}
              >
                <Calendar size={15} />
                Calendar
              </button>
            </div>

            <button
              onClick={() => {
                setEditingMeeting(null);
                setSchedulerOpen(true);
              }}
              className="flex items-center justify-center gap-2 rounded-xl bg-[#142B55] px-5 py-3 text-sm font-semibold text-white shadow-lg shadow-blue-950/10 transition hover:bg-[#203F73]"
            >
              <Plus size={18} />
              Schedule Meeting
            </button>
          </div>
        </div>

        {/* Stats */}
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
          {[
            {
              label: "Total Meetings",
              value: stats.total,
              icon: Video,
              color: "bg-blue-50 text-[#315A9B]",
            },
            {
              label: "Upcoming",
              value: stats.upcoming,
              icon: CalendarDays,
              color: "bg-indigo-50 text-indigo-600",
            },
            {
              label: "Active Now",
              value: stats.active,
              icon: Play,
              color: "bg-blue-50 text-[#142B55]",
            },
            {
              label: "Completed",
              value: stats.completed,
              icon: History,
              color: "bg-gray-100 text-gray-700",
            },
          ].map((item) => {
            const Icon = item.icon;

            return (
              <div
                key={item.label}
                className="rounded-2xl border border-gray-100 bg-white p-4 shadow-sm sm:p-5"
              >
                <div className="flex items-center justify-between">
                  <div className={`rounded-xl p-2.5 ${item.color}`}>
                    <Icon size={19} />
                  </div>
                  <span className="text-2xl font-bold tabular-nums">
                    {item.value}
                  </span>
                </div>

                <p className="mt-4 text-sm font-medium text-gray-500">
                  {item.label}
                </p>
              </div>
            );
          })}
        </div>

        {/* Search and filters */}
        <div className="rounded-2xl border border-gray-100 bg-white p-4 shadow-sm">
          <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
            <div className="relative w-full lg:max-w-md">
              <Search
                size={18}
                className="absolute left-4 top-1/2 -translate-y-1/2 text-gray-400"
              />

              <input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search meeting name or code..."
                className="w-full rounded-xl border border-gray-200 bg-[#F8F9FB] py-3 pl-11 pr-4 text-sm outline-none transition focus:border-[#315A9B] focus:ring-2 focus:ring-blue-100"
              />
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {FILTERS.map((item) => (
                <button
                  key={item}
                  onClick={() => {
                    setFilter(item);
                    if (item === "Invitations") setViewMode("list");
                  }}
                  className={`flex items-center gap-1.5 rounded-lg px-3.5 py-2 text-xs font-semibold transition sm:text-sm ${
                    filter === item
                      ? "bg-[#142B55] text-white"
                      : "bg-gray-100 text-gray-600 hover:bg-gray-200"
                  }`}
                >
                  {item}
                  {item === "Invitations" && pendingInvitesCount > 0 && (
                    <span
                      className={`rounded-full px-1.5 py-0.5 text-[10px] font-bold ${
                        filter === item
                          ? "bg-white/20 text-white"
                          : "bg-[#315A9B] text-white"
                      }`}
                    >
                      {pendingInvitesCount}
                    </span>
                  )}
                </button>
              ))}

              <button
                onClick={() => fetchMeetings(true)}
                disabled={refreshing}
                title="Refresh meetings"
                className="rounded-lg border border-gray-200 p-2.5 text-gray-600 transition hover:bg-gray-50 disabled:opacity-50"
              >
                <RefreshCw
                  size={17}
                  className={refreshing ? "animate-spin" : ""}
                />
              </button>
            </div>
          </div>
        </div>

        {/* Notices / Errors */}
        {error && (
          <div className="flex items-center justify-between gap-3 rounded-xl border border-red-100 bg-red-50 px-4 py-3 text-sm text-red-700">
            <span>{error}</span>
            <button onClick={() => setError("")}>
              <X size={17} />
            </button>
          </div>
        )}

        {notice && (
          <div className="flex items-center gap-2 rounded-xl border border-blue-200 bg-blue-50 px-4 py-3 text-sm font-medium text-[#142B55]">
            <Check size={16} />
            <span>{notice}</span>
          </div>
        )}

        {/* Content */}
        {loading ? (
          <div className="flex min-h-64 items-center justify-center rounded-2xl border border-gray-100 bg-white">
            <div className="flex items-center gap-3 text-sm text-gray-500">
              <LoaderCircle className="animate-spin" size={20} />
              Loading meetings...
            </div>
          </div>
        ) : filter === "Invitations" ? (
          <div className="space-y-4">
            <h2 className="text-lg font-bold">Meeting Invitations</h2>
            {invitations.length === 0 ? (
              <div className="rounded-2xl border border-dashed border-gray-300 bg-white px-5 py-14 text-center">
                <Mail size={28} className="mx-auto text-gray-300" />
                <p className="mt-3 text-sm font-semibold text-gray-700">
                  No meeting invitations yet
                </p>
              </div>
            ) : (
              <div className="grid gap-4 md:grid-cols-2">
                {invitations.map((inv) => {
                  const invMeeting = inv.meeting;
                  const busy = respondingInviteId === inv._id;

                  return (
                    <div
                      key={inv._id}
                      className="rounded-2xl border border-gray-100 bg-white p-5 shadow-sm"
                    >
                      <div className="flex items-start justify-between gap-3">
                        <div>
                          <h3 className="font-bold text-[#101522]">
                            {invMeeting?.title || "Meeting Invitation"}
                          </h3>
                          <p className="mt-1 text-xs text-gray-500">
                            Invited by {inv.sender?.name || "Host"}
                          </p>
                        </div>
                        <span className="rounded-full bg-blue-50 px-3 py-1 text-xs font-semibold capitalize text-[#315A9B]">
                          {inv.status}
                        </span>
                      </div>

                      {inv.status === "pending" ? (
                        <div className="mt-4 flex gap-2">
                          <button
                            disabled={busy}
                            onClick={() =>
                              handleRespondInvitation(inv._id, "accepted")
                            }
                            className="flex-1 rounded-xl bg-[#142B55] py-2.5 text-xs font-bold text-white hover:bg-[#203D70] disabled:opacity-50"
                          >
                            Accept
                          </button>
                          <button
                            disabled={busy}
                            onClick={() =>
                              handleRespondInvitation(inv._id, "declined")
                            }
                            className="flex-1 rounded-xl bg-gray-100 py-2.5 text-xs font-bold text-gray-600 hover:bg-red-50 hover:text-red-600 disabled:opacity-50"
                          >
                            Decline
                          </button>
                        </div>
                      ) : (
                        invMeeting &&
                        !["ended", "cancelled"].includes(invMeeting.status) && (
                          <button
                            onClick={() => joinMeeting(invMeeting)}
                            className="mt-4 flex w-full items-center justify-center gap-2 rounded-xl bg-[#142B55] py-2.5 text-xs font-bold text-white hover:bg-[#203D70]"
                          >
                            Join Meeting
                            <ArrowUpRight size={14} />
                          </button>
                        )
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        ) : viewMode === "calendar" ? (
          <CalendarView
            meetings={filteredMeetings}
            timezone={userTimezone}
            onJoin={joinMeeting}
            onCopyLink={copyMeetingLink}
            copiedId={copiedKey.replace("link-", "")}
          />
        ) : (
          <div>
            <div className="mb-4 flex items-center justify-between">
              <h2 className="text-lg font-bold">Your Meetings</h2>
              <span className="text-sm text-gray-500">
                {filteredMeetings.length} results
              </span>
            </div>

            {filteredMeetings.length === 0 ? (
              <div className="rounded-2xl border border-dashed border-gray-300 bg-white px-5 py-16 text-center">
                <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-2xl bg-blue-50 text-[#315A9B]">
                  <Video size={28} />
                </div>

                <h3 className="mt-5 text-lg font-bold">
                  {search || filter !== "All"
                    ? "No matching meetings"
                    : "No meetings yet"}
                </h3>

                <p className="mx-auto mt-2 max-w-sm text-sm text-gray-500">
                  {search || filter !== "All"
                    ? "Try changing your search or filter."
                    : "Schedule your first meeting and invite participants."}
                </p>

                {!search && filter === "All" && (
                  <button
                    onClick={() => {
                      setEditingMeeting(null);
                      setSchedulerOpen(true);
                    }}
                    className="mt-6 rounded-xl bg-[#142B55] px-5 py-3 text-sm font-semibold text-white hover:bg-[#203F73]"
                  >
                    <Plus size={16} className="mr-2 inline" />
                    Schedule your first meeting
                  </button>
                )}
              </div>
            ) : (
              <div className="grid gap-4 xl:grid-cols-2">
                {filteredMeetings.map((meeting, index) => {
                  const status = getStatusLabel(meeting);
                  const isHost =
                    String(meeting.host?._id || meeting.host) === userId;
                  const canEditOrCancel =
                    isHost && meeting.status === "scheduled";
                  const canJoin =
                    meeting.status === "active" ||
                    meeting.status === "scheduled";
                  const displayTz = meeting.timezone || userTimezone;

                  return (
                    <motion.div
                      key={meeting._id}
                      initial={{ opacity: 0, y: 12 }}
                      animate={{ opacity: 1, y: 0 }}
                      transition={{ delay: Math.min(index * 0.03, 0.2) }}
                      className="group rounded-2xl border border-gray-100 bg-white p-5 shadow-sm transition hover:shadow-md sm:p-6"
                    >
                      <div className="flex items-start justify-between gap-3">
                        <div className="flex min-w-0 items-center gap-3">
                          <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-[#EAF0FA] text-[#142B55]">
                            <Video size={22} />
                          </div>

                          <div className="min-w-0">
                            <h3 className="truncate font-bold">
                              {meeting.title || "Untitled Meeting"}
                            </h3>
                            <p className="mt-1 text-xs text-gray-500">
                              {isHost
                                ? "Hosted by you"
                                : `Host: ${meeting.host?.name || "MeetFlow User"}`}
                              {meeting.duration
                                ? ` · ${meeting.duration} min`
                                : ""}
                            </p>
                          </div>
                        </div>

                        <span
                          className={`shrink-0 rounded-full px-3 py-1 text-xs font-semibold ${
                            status === "Active"
                              ? "bg-blue-100 text-[#142B55]"
                              : status === "Upcoming"
                              ? "bg-blue-50 text-[#315A9B]"
                              : status === "Cancelled"
                              ? "bg-red-50 text-red-600"
                              : "bg-gray-100 text-gray-600"
                          }`}
                        >
                          {status}
                        </span>
                      </div>

                      {meeting.description && (
                        <p className="mt-3 line-clamp-2 text-xs text-gray-500">
                          {meeting.description}
                        </p>
                      )}

                      <div className="my-4 grid grid-cols-2 gap-3 rounded-xl bg-[#F8F9FB] p-4">
                        <div>
                          <div className="mb-1 flex items-center gap-1.5 text-xs text-gray-500">
                            <CalendarDays size={13} />
                            Date
                          </div>
                          <p className="text-sm font-semibold">
                            {formatDate(
                              meeting.scheduledAt || meeting.createdAt,
                              displayTz
                            )}
                          </p>
                        </div>

                        <div>
                          <div className="mb-1 flex items-center gap-1.5 text-xs text-gray-500">
                            <Clock3 size={13} />
                            Time ({displayTz.split("/").pop()?.replace("_", " ")})
                          </div>
                          <p className="text-sm font-semibold">
                            {formatTime(
                              meeting.scheduledAt || meeting.createdAt,
                              displayTz
                            )}
                          </p>
                        </div>
                      </div>

                      <div className="flex flex-wrap items-center justify-between gap-3">
                        <div className="flex items-center gap-2">
                          <span className="font-mono text-xs font-bold tracking-wider text-gray-700">
                            {meeting.meetingCode || "Unavailable"}
                          </span>

                          {meeting.meetingCode && (
                            <button
                              onClick={() =>
                                copyText(
                                  meeting.meetingCode,
                                  `code-${meeting._id}`,
                                  "Meeting code copied!"
                                )
                              }
                              className="rounded-md p-1.5 text-gray-500 hover:bg-gray-100 hover:text-[#142B55]"
                              title="Copy meeting code"
                            >
                              {copiedKey === `code-${meeting._id}` ? (
                                <Check size={14} />
                              ) : (
                                <Copy size={14} />
                              )}
                            </button>
                          )}

                          <button
                            onClick={() => copyMeetingLink(meeting)}
                            className="rounded-md p-1.5 text-gray-500 hover:bg-gray-100 hover:text-[#142B55]"
                            title="Copy invitation link"
                          >
                            {copiedKey === `link-${meeting._id}` ? (
                              <Check size={14} />
                            ) : (
                              <Link2 size={14} />
                            )}
                          </button>
                        </div>

                        <div className="flex items-center gap-2">
                          {canEditOrCancel && (
                            <>
                              <button
                                onClick={() => {
                                  setEditingMeeting(meeting);
                                  setSchedulerOpen(true);
                                }}
                                title="Edit scheduled meeting"
                                className="rounded-lg border border-gray-200 p-2 text-gray-600 hover:bg-gray-50 hover:text-[#142B55]"
                              >
                                <Pencil size={15} />
                              </button>

                              <button
                                onClick={() => setCancelTarget(meeting)}
                                title="Cancel scheduled meeting"
                                className="rounded-lg border border-gray-200 p-2 text-gray-600 hover:bg-red-50 hover:text-red-600"
                              >
                                <Trash2 size={15} />
                              </button>
                            </>
                          )}

                          <button
                            onClick={() => joinMeeting(meeting)}
                            disabled={joiningId === meeting._id || !canJoin}
                            className="flex items-center justify-center gap-2 rounded-xl bg-[#142B55] px-4 py-2.5 text-xs font-semibold text-white transition hover:bg-[#203F73] disabled:cursor-not-allowed disabled:opacity-50 sm:text-sm"
                          >
                            {joiningId === meeting._id ? (
                              <LoaderCircle
                                size={16}
                                className="animate-spin"
                              />
                            ) : (
                              <>
                                {status === "Completed"
                                  ? "Ended"
                                  : status === "Cancelled"
                                  ? "Cancelled"
                                  : isHost && status === "Upcoming"
                                  ? "Start Meeting"
                                  : "Join Meeting"}
                                {canJoin && <ArrowUpRight size={15} />}
                              </>
                            )}
                          </button>
                        </div>
                      </div>
                    </motion.div>
                  );
                })}
              </div>
            )}
          </div>
        )}
      </div>

      {/* Schedule / Edit Modal */}
      <ScheduleMeetingModal
        isOpen={schedulerOpen}
        onClose={() => {
          setSchedulerOpen(false);
          setEditingMeeting(null);
        }}
        existingMeeting={editingMeeting}
        onSaved={() => fetchMeetings(true)}
      />

      {/* Cancel Confirmation Modal */}
      {cancelTarget && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#090D18]/55 p-4"
          onClick={() => !cancelling && setCancelTarget(null)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-sm rounded-2xl bg-white p-6 shadow-2xl"
          >
            <h3 className="text-lg font-bold text-[#101522]">
              Cancel scheduled meeting?
            </h3>
            <p className="mt-2 text-sm text-gray-500">
              &ldquo;{cancelTarget.title}&rdquo; will be marked as cancelled and
              all invited participants will be notified.
            </p>
            <div className="mt-6 flex gap-3">
              <button
                type="button"
                disabled={cancelling}
                onClick={() => setCancelTarget(null)}
                className="flex-1 rounded-xl bg-gray-100 py-2.5 text-sm font-bold text-gray-600"
              >
                Keep Meeting
              </button>
              <button
                type="button"
                disabled={cancelling}
                onClick={handleCancelMeeting}
                className="flex-1 rounded-xl bg-red-600 py-2.5 text-sm font-bold text-white disabled:opacity-50"
              >
                {cancelling ? "Cancelling..." : "Cancel Meeting"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
