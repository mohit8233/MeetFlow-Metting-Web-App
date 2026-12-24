
"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { motion } from "framer-motion";
import {
  Search,
  History,
  CalendarDays,
  Clock3,
  Video,
  ChevronDown,
  NotebookPen,
  Captions,
  Loader2,
  AlertCircle,
  RefreshCw,
  Trash2,
} from "lucide-react";
import api from "@/lib/api";

const formatDate = (value) => {
  if (!value) return "Date unavailable";

  const date = new Date(value);

  if (Number.isNaN(date.getTime())) return "Date unavailable";

  return date.toLocaleDateString("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
};

const formatTime = (value) => {
  if (!value) return "Time unavailable";

  const date = new Date(value);

  if (Number.isNaN(date.getTime())) return "Time unavailable";

  return date.toLocaleTimeString("en-IN", {
    hour: "2-digit",
    minute: "2-digit",
  });
};

const getDuration = (meeting) => {
  if (!meeting.startedAt || !meeting.endedAt) return "—";

  const milliseconds =
    new Date(meeting.endedAt).getTime() -
    new Date(meeting.startedAt).getTime();

  if (!Number.isFinite(milliseconds) || milliseconds < 0) {
    return "—";
  }

  const minutes = Math.floor(milliseconds / 60000);

  if (minutes < 60) return `${minutes} min`;

  const hours = Math.floor(minutes / 60);
  const remainingMinutes = minutes % 60;

  return remainingMinutes
    ? `${hours} hr ${remainingMinutes} min`
    : `${hours} hr`;
};

const getDurationMinutes = (meeting) => {
  if (!meeting.startedAt || !meeting.endedAt) return 0;

  const duration =
    new Date(meeting.endedAt).getTime() -
    new Date(meeting.startedAt).getTime();

  return Number.isFinite(duration) && duration > 0
    ? duration / 60000
    : 0;
};

const isInSelectedPeriod = (dateValue, period) => {
  if (!dateValue) return false;

  const date = new Date(dateValue);

  if (Number.isNaN(date.getTime())) return false;

  const now = new Date();
  const startOfToday = new Date(
    now.getFullYear(),
    now.getMonth(),
    now.getDate()
  );

  if (period === "This week") {
    const startOfWeek = new Date(startOfToday);
    const day = startOfWeek.getDay();

    // Monday as first day of the week
    startOfWeek.setDate(
      startOfWeek.getDate() - (day === 0 ? 6 : day - 1)
    );

    return date >= startOfWeek && date <= now;
  }

  if (period === "This month") {
    return (
      date.getMonth() === now.getMonth() &&
      date.getFullYear() === now.getFullYear() &&
      date <= now
    );
  }

  return true;
};

export default function HistoryPage() {
  const [historyData, setHistoryData] = useState([]);
  const [search, setSearch] = useState("");
  const [period, setPeriod] = useState("All time");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [expandedNotesId, setExpandedNotesId] = useState("");
  const [expandedTranscriptId, setExpandedTranscriptId] = useState("");

  const fetchHistory = useCallback(async () => {
    setLoading(true);
    setError("");

    try {
      const { data } = await api.get("/meetings/my-meetings");

      if (!data.success) {
        throw new Error(data.message || "Unable to load meeting history.");
      }

      const allMeetings = Array.isArray(data.meetings)
        ? data.meetings
        : [];

      const completedMeetings = allMeetings
        .filter((meeting) => meeting.status === "ended")
        .sort((a, b) => {
          return (
            new Date(b.endedAt || b.updatedAt || b.createdAt).getTime() -
            new Date(a.endedAt || a.updatedAt || a.createdAt).getTime()
          );
        });

      setHistoryData(completedMeetings);
    } catch (err) {
      setError(
        err.response?.data?.message ||
          err.message ||
          "Unable to load meeting history."
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchHistory();
  }, [fetchHistory]);

  const handleDeleteNotes = async (meeting) => {
    if (!window.confirm("Is meeting ke notes delete kar dein? Ye wapas nahi aayenge.")) return;
    try {
      await api.delete(`/meetings/${meeting._id}/notes`);
      setHistoryData((prev) => prev.map((m) =>
        m._id === meeting._id ? { ...m, notes: { ...(m.notes || {}), content: "" } } : m));
      setExpandedNotesId("");
    } catch (err) {
      window.alert(err.response?.data?.message || "Notes delete nahi ho paye. Sirf host delete kar sakta hai.");
    }
  };

  const handleDeleteTranscriptLine = async (meeting, line) => {
    if (!window.confirm("Ye transcript line delete kar dein?")) return;
    try {
      await api.delete(`/meetings/${meeting._id}/transcript/${line._id}`);
      setHistoryData((prev) => prev.map((m) =>
        m._id === meeting._id
          ? { ...m, transcript: (m.transcript || []).filter((l) => l._id !== line._id) }
          : m));
    } catch (err) {
      window.alert(err.response?.data?.message || "Line delete nahi ho payi.");
    }
  };

  const filtered = useMemo(() => {
    return historyData.filter((meeting) => {
      const searchValue = search.toLowerCase();

      const matchesSearch =
        `${meeting.title || ""} ${meeting.meetingCode || ""}`
          .toLowerCase()
          .includes(searchValue);

      const dateValue =
        meeting.endedAt || meeting.updatedAt || meeting.createdAt;

      const matchesPeriod = isInSelectedPeriod(dateValue, period);

      return matchesSearch && matchesPeriod;
    });
  }, [historyData, search, period]);

  const totalMinutes = historyData.reduce(
    (total, meeting) => total + getDurationMinutes(meeting),
    0
  );

  const formattedTotalTime = `${(totalMinutes / 60).toFixed(1)} hrs`;

  return (
    <main className="min-h-screen bg-[#F5F7FB] px-4 py-6 text-[#101522] sm:px-6 lg:px-9 lg:py-9">
      <div className="mx-auto max-w-7xl">

        {/* Header */}
        <motion.div
          initial={{ opacity: 0, y: 15 }}
          animate={{ opacity: 1, y: 0 }}
          className="mb-8 flex flex-col justify-between gap-4 sm:flex-row sm:items-center"
        >
          <div>
            <p className="mb-2 text-sm font-semibold text-[#315A9B]">
              YOUR ACTIVITY
            </p>

            <h1 className="text-3xl font-extrabold sm:text-4xl">
              Meeting History
            </h1>

            <p className="mt-2 text-sm text-gray-500">
              Revisit your previous conversations and meeting details.
            </p>
          </div>

          <button
            onClick={fetchHistory}
            disabled={loading}
            className="flex items-center justify-center gap-2 rounded-xl border border-gray-200 bg-white px-4 py-3 text-sm font-semibold text-gray-600 transition hover:bg-gray-50 disabled:opacity-50"
          >
            <RefreshCw
              size={16}
              className={loading ? "animate-spin" : ""}
            />
            Refresh
          </button>
        </motion.div>

        {/* Error */}
        {error && (
          <div className="mb-6 flex items-center gap-3 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-600">
            <AlertCircle size={18} />
            <span>{error}</span>

            <button
              onClick={() => setError("")}
              className="ml-auto font-bold"
            >
              Dismiss
            </button>
          </div>
        )}

        {/* Statistics */}
        <div className="mb-7 grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {[
            {
              label: "Completed Meetings",
              value: historyData.length,
              icon: Video,
            },
            {
              label: "Total Meeting Time",
              value: formattedTotalTime,
              icon: Clock3,
            },
            {
              label: "This Month",
              value: historyData.filter((meeting) =>
                isInSelectedPeriod(
                  meeting.endedAt || meeting.updatedAt || meeting.createdAt,
                  "This month"
                )
              ).length,
              icon: CalendarDays,
            },
          ].map((item, index) => {
            const Icon = item.icon;

            return (
              <motion.div
                key={item.label}
                initial={{ opacity: 0, y: 12 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: index * 0.08 }}
                className="rounded-2xl border border-gray-100 bg-white p-5 shadow-sm"
              >
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-sm text-gray-500">
                      {item.label}
                    </p>

                    <h2 className="mt-2 text-2xl font-extrabold">
                      {loading ? "—" : item.value}
                    </h2>
                  </div>

                  <div className="rounded-xl bg-[#EEF3FA] p-3 text-[#315A9B]">
                    <Icon size={22} />
                  </div>
                </div>
              </motion.div>
            );
          })}
        </div>

        {/* History List */}
        <section className="overflow-hidden rounded-2xl border border-gray-100 bg-white shadow-sm">

          {/* Search and Period */}
          <div className="flex flex-col justify-between gap-4 border-b border-gray-100 p-5 sm:p-6 lg:flex-row lg:items-center">
            <div>
              <h2 className="text-xl font-bold">
                Previous Meetings
              </h2>

              <p className="mt-1 text-sm text-gray-500">
                A record of your completed meeting activity.
              </p>
            </div>

            <div className="flex w-full flex-col gap-3 sm:flex-row lg:w-auto">
              <div className="relative min-w-0 flex-1 lg:flex-none">
                <Search
                  size={17}
                  className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400"
                />

                <input
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Search history..."
                  className="w-full rounded-xl border border-gray-200 bg-[#F8FAFD] py-3 pl-10 pr-3 text-sm outline-none focus:border-[#315A9B] sm:w-56"
                />
              </div>

              <div className="relative">
                <select
                  value={period}
                  onChange={(e) => setPeriod(e.target.value)}
                  className="w-full appearance-none rounded-xl border border-gray-200 bg-[#F8FAFD] py-3 pl-4 pr-10 text-sm text-[#475569] outline-none focus:border-[#315A9B] sm:w-36"
                >
                  <option>All time</option>
                  <option>This week</option>
                  <option>This month</option>
                </select>

                <ChevronDown
                  size={15}
                  className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-gray-500"
                />
              </div>
            </div>
          </div>

          {/* Results */}
          <div className="divide-y divide-gray-100">
            {loading ? (
              <div className="flex flex-col items-center justify-center px-5 py-20">
                <Loader2
                  size={30}
                  className="animate-spin text-[#315A9B]"
                />

                <p className="mt-4 text-sm text-gray-500">
                  Loading meeting history...
                </p>
              </div>
            ) : filtered.length > 0 ? (
              filtered.map((meeting, index) => {
                const dateValue =
                  meeting.endedAt || meeting.updatedAt || meeting.createdAt;

                return (
                  <motion.div
                    key={meeting._id}
                    initial={{ opacity: 0, y: 8 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ delay: index * 0.05 }}
                    className="flex flex-col gap-4 p-5 transition hover:bg-[#FAFBFD] sm:p-6 lg:flex-row lg:items-center lg:justify-between"
                  >
                    <div className="flex min-w-0 items-start gap-4">
                      <div className="shrink-0 rounded-xl bg-[#EEF3FA] p-3 text-[#315A9B]">
                        <History size={21} />
                      </div>

                      <div className="min-w-0">
                        <h3 className="break-words font-bold">
                          {meeting.title || "MeetFlow Meeting"}
                        </h3>

                        <p className="mt-1 break-all text-xs text-gray-400">
                          Code: {meeting.meetingCode || "Unavailable"}
                        </p>

                        <div className="mt-3 flex flex-wrap gap-x-4 gap-y-2 text-xs text-gray-500">
                          <span className="flex items-center gap-1.5">
                            <CalendarDays size={14} />
                            {formatDate(dateValue)}
                          </span>

                          <span className="flex items-center gap-1.5">
                            <Clock3 size={14} />
                            {formatTime(dateValue)}
                          </span>
                        </div>
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-3 text-sm text-gray-500 sm:pl-14 lg:pl-0">
                      <span className="flex items-center gap-1.5">
                        <Clock3 size={15} />
                        {getDuration(meeting)}
                      </span>

                      <span className="rounded-full bg-gray-100 px-3 py-1.5 text-xs font-bold text-gray-600">
                        Ended
                      </span>

                      {meeting.notes?.content ? (
                        <button
                          type="button"
                          onClick={() =>
                            setExpandedNotesId(
                              expandedNotesId === meeting._id
                                ? ""
                                : meeting._id
                            )
                          }
                          className="flex items-center gap-1.5 rounded-full bg-[#EEF3FA] px-3 py-1.5 text-xs font-bold text-[#315A9B] transition hover:bg-[#E1EAF6]"
                        >
                          <NotebookPen size={14} />
                          Notes
                          <ChevronDown
                            size={14}
                            className={`transition ${
                              expandedNotesId === meeting._id
                                ? "rotate-180"
                                : ""
                            }`}
                          />
                        </button>
                      ) : null}

                      {meeting.transcript?.length ? (
                        <button
                          type="button"
                          onClick={() =>
                            setExpandedTranscriptId(
                              expandedTranscriptId === meeting._id
                                ? ""
                                : meeting._id
                            )
                          }
                          className="flex items-center gap-1.5 rounded-full bg-[#EEF3FA] px-3 py-1.5 text-xs font-bold text-[#315A9B] transition hover:bg-[#E1EAF6]"
                        >
                          <Captions size={14} />
                          Transcript
                          <ChevronDown
                            size={14}
                            className={`transition ${
                              expandedTranscriptId === meeting._id
                                ? "rotate-180"
                                : ""
                            }`}
                          />
                        </button>
                      ) : null}
                    </div>

                    {expandedNotesId === meeting._id &&
                    meeting.notes?.content ? (
                      <div className="w-full rounded-xl bg-[#FAFBFD] p-4 lg:order-last">
                        <p className="mb-2 flex items-center gap-1.5 text-xs font-bold uppercase tracking-wide text-gray-400">
                          <NotebookPen size={14} />
                          Meeting notes
                        </p>
                        <p className="whitespace-pre-wrap break-words text-sm leading-6 text-gray-700">
                          {meeting.notes.content}
                        </p>
                        <button type="button" onClick={() => handleDeleteNotes(meeting)}
                          className="mt-3 flex items-center gap-1.5 rounded-lg bg-red-50 px-3 py-1.5 text-xs font-bold text-red-600 transition hover:bg-red-100">
                          <Trash2 size={14} /> Notes delete karo (sirf host)
                        </button>
                      </div>
                    ) : null}

                    {expandedTranscriptId === meeting._id &&
                    meeting.transcript?.length ? (
                      <div className="w-full rounded-xl bg-[#FAFBFD] p-4 lg:order-last">
                        <p className="mb-2 flex items-center gap-1.5 text-xs font-bold uppercase tracking-wide text-gray-400">
                          <Captions size={14} />
                          Meeting transcript
                        </p>
                        <div className="flex max-h-80 flex-col gap-2.5 overflow-y-auto">
                          {meeting.transcript.map((line, index) => (
                            <p
                              key={line._id || index}
                              className="break-words text-sm leading-6 text-gray-700"
                            >
                              <span className="font-semibold text-[#315A9B]">
                                {line.speakerName || "Participant"}
                              </span>
                              {line.spokenAt ? (
                                <span className="text-xs text-gray-400">
                                  {" "}
                                  · {formatTime(line.spokenAt)}
                                </span>
                              ) : null}
                              {": "}
                              {line.text}
                              {line._id ? (
                                <button type="button" title="Ye line delete karo"
                                  onClick={() => handleDeleteTranscriptLine(meeting, line)}
                                  className="ml-2 inline-flex align-middle text-red-400 transition hover:text-red-600">
                                  <Trash2 size={13} />
                                </button>
                              ) : null}
                            </p>
                          ))}
                        </div>
                      </div>
                    ) : null}
                  </motion.div>
                );
              })
            ) : (
              <div className="px-5 py-16 text-center">
                <History
                  size={30}
                  className="mx-auto mb-3 text-gray-300"
                />

                <h3 className="font-bold">
                  {historyData.length === 0
                    ? "No completed meetings yet"
                    : "No history found"}
                </h3>

                <p className="mt-2 text-sm text-gray-500">
                  {historyData.length === 0
                    ? "Your completed meetings will appear here."
                    : "Try another search or select a different period."}
                </p>
              </div>
            )}
          </div>
        </section>

        <p className="mt-5 text-center text-xs text-gray-400">
          MeetFlow · Your conversations, remembered.
        </p>
      </div>
    </main>
  );
}
