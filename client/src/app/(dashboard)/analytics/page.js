
"use client";

import { useCallback, useEffect, useState } from "react";
import { motion } from "framer-motion";
import {
  Activity,
  CalendarDays,
  Clock3,
  Users,
  Video,
  VideoIcon,
  TrendingUp,
  RefreshCw,
  CheckCircle2,
  CalendarClock,
  XCircle,
  BarChart3,
  Loader2,
  AlertCircle,
} from "lucide-react";

import analyticsService from "@/services/analyticsService";

const ranges = [
  { label: "7 Days", value: "7d" },
  { label: "30 Days", value: "30d" },
  { label: "90 Days", value: "90d" },
  { label: "1 Year", value: "1y" },
];

const initialStats = {
  totalMeetings: 0,
  hostedMeetings: 0,
  attendedMeetings: 0,
  completedMeetings: 0,
  activeMeetings: 0,
  scheduledMeetings: 0,
  cancelledMeetings: 0,
  totalMeetingMinutes: 0,
  totalMeetingHours: 0,
  averageDuration: 0,
  totalParticipants: 0,
  uniqueParticipants: 0,
};

const StatCard = ({
  title,
  value,
  subtitle,
  icon: Icon,
  color = "blue",
}) => {
  const colors = {
    blue: "bg-blue-50 text-blue-600",
    navy: "bg-indigo-50 text-indigo-700",
    green: "bg-emerald-50 text-emerald-600",
    orange: "bg-orange-50 text-orange-600",
    purple: "bg-violet-50 text-violet-600",
    red: "bg-rose-50 text-rose-600",
  };

  return (
    <motion.div
      initial={{ opacity: 0, y: 14 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.3 }}
      className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm transition hover:-translate-y-1 hover:shadow-md"
    >
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="text-sm font-medium text-slate-500">
            {title}
          </p>

          <h3 className="mt-3 text-2xl font-bold tracking-tight text-[#101522]">
            {value}
          </h3>

          {subtitle && (
            <p className="mt-2 text-xs text-slate-400">
              {subtitle}
            </p>
          )}
        </div>

        <div className={`rounded-xl p-3 ${colors[color]}`}>
          <Icon size={21} />
        </div>
      </div>
    </motion.div>
  );
};

const formatDate = (dateString) => {
  if (!dateString) return "";

  return new Date(dateString).toLocaleDateString("en-IN", {
    day: "numeric",
    month: "short",
  });
};

const formatDuration = (minutes = 0) => {
  const value = Math.round(Number(minutes) || 0);

  if (value < 60) return `${value} min`;

  const hours = Math.floor(value / 60);
  const remainingMinutes = value % 60;

  return remainingMinutes
    ? `${hours}h ${remainingMinutes}m`
    : `${hours}h`;
};

export default function AnalyticsPage() {
  const [range, setRange] = useState("30d");
  const [stats, setStats] = useState(initialStats);
  const [trends, setTrends] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const loadAnalytics = useCallback(async () => {
    try {
      setLoading(true);
      setError("");

      const [overviewResponse, trendsResponse] = await Promise.all([
        analyticsService.getOverview(range),
        analyticsService.getTrends(range),
      ]);

      setStats({
        ...initialStats,
        ...(overviewResponse?.stats || {}),
      });

      setTrends(trendsResponse?.trends || []);
    } catch (err) {
      console.error("Analytics loading error:", err);

      setError(
        err.response?.data?.message ||
          "Unable to load meeting analytics. Please try again."
      );
    } finally {
      setLoading(false);
    }
  }, [range]);

  useEffect(() => {
    loadAnalytics();
  }, [loadAnalytics]);

  const maxMeetings = Math.max(
    1,
    ...trends.map((item) => Number(item.meetings) || 0)
  );

  const averagePerDay =
    trends.length > 0
      ? (
          trends.reduce(
            (total, item) => total + (Number(item.meetings) || 0),
            0
          ) / trends.length
        ).toFixed(1)
      : "0";

  const totalTrendMeetings = trends.reduce(
    (total, item) => total + (Number(item.meetings) || 0),
    0
  );

  return (
    <div className="min-h-screen space-y-7 bg-[#F7F8FC] p-4 sm:p-6 lg:p-8">
      {/* HEADER */}
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <div className="flex items-center gap-2 text-sm font-medium text-[#315A9B]">
            <BarChart3 size={17} />
            <span>Performance Overview</span>
          </div>

          <h1 className="mt-2 text-2xl font-bold tracking-tight text-[#101522] sm:text-3xl">
            Meeting Analytics
          </h1>

          <p className="mt-2 text-sm text-slate-500">
            Track your meeting activity and performance.
          </p>
        </div>

        <button
          onClick={loadAnalytics}
          disabled={loading}
          className="flex items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm font-semibold text-slate-700 shadow-sm transition hover:bg-slate-50 disabled:opacity-50"
        >
          <RefreshCw
            size={16}
            className={loading ? "animate-spin" : ""}
          />
          Refresh
        </button>
      </div>

      {/* DATE FILTERS */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white p-3 shadow-sm">
        <div className="flex items-center gap-2 text-sm font-semibold text-slate-700">
          <CalendarDays size={18} className="text-[#315A9B]" />
          Analytics Period
        </div>

        <div className="flex flex-wrap gap-2">
          {ranges.map((item) => (
            <button
              key={item.value}
              onClick={() => setRange(item.value)}
              className={`rounded-lg px-4 py-2 text-sm font-semibold transition ${
                range === item.value
                  ? "bg-[#142B55] text-white shadow-sm"
                  : "bg-slate-100 text-slate-600 hover:bg-slate-200"
              }`}
            >
              {item.label}
            </button>
          ))}
        </div>
      </div>

      {/* ERROR */}
      {error && (
        <div className="flex items-start gap-3 rounded-xl border border-rose-200 bg-rose-50 p-4 text-rose-700">
          <AlertCircle size={20} className="mt-0.5 shrink-0" />
          <div className="flex-1 text-sm">{error}</div>
          <button
            onClick={loadAnalytics}
            className="text-sm font-bold underline"
          >
            Retry
          </button>
        </div>
      )}

      {/* LOADING */}
      {loading ? (
        <div className="flex min-h-[350px] flex-col items-center justify-center gap-3 rounded-2xl border border-slate-200 bg-white">
          <Loader2
            size={34}
            className="animate-spin text-[#315A9B]"
          />
          <p className="text-sm font-medium text-slate-500">
            Loading your analytics...
          </p>
        </div>
      ) : !error ? (
        <>
          {/* PRIMARY STATS */}
          <section>
            <div className="mb-4 flex items-center gap-2">
              <Activity size={18} className="text-[#315A9B]" />
              <h2 className="font-bold text-[#101522]">
                Meeting Overview
              </h2>
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
              <StatCard
                title="Total Meetings"
                value={stats.totalMeetings}
                subtitle="Hosted and attended"
                icon={Video}
                color="blue"
              />

              <StatCard
                title="Hosted Meetings"
                value={stats.hostedMeetings}
                subtitle="Meetings you organized"
                icon={VideoIcon}
                color="navy"
              />

              <StatCard
                title="Attended Meetings"
                value={stats.attendedMeetings}
                subtitle="Meetings you joined"
                icon={Users}
                color="purple"
              />

              <StatCard
                title="Completed Meetings"
                value={stats.completedMeetings}
                subtitle="Successfully ended"
                icon={CheckCircle2}
                color="green"
              />
            </div>
          </section>

          {/* DURATION STATS */}
          <section>
            <div className="mb-4 flex items-center gap-2">
              <Clock3 size={18} className="text-[#315A9B]" />
              <h2 className="font-bold text-[#101522]">
                Time & Participation
              </h2>
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
              <StatCard
                title="Total Meeting Hours"
                value={`${stats.totalMeetingHours}h`}
                subtitle={`${stats.totalMeetingMinutes} total minutes`}
                icon={Clock3}
                color="blue"
              />

              <StatCard
                title="Average Duration"
                value={formatDuration(stats.averageDuration)}
                subtitle="Per completed meeting"
                icon={TrendingUp}
                color="green"
              />

              <StatCard
                title="Total Participants"
                value={stats.totalParticipants}
                subtitle="Attendance records"
                icon={Users}
                color="purple"
              />

              <StatCard
                title="Unique Participants"
                value={stats.uniqueParticipants}
                subtitle="Different users"
                icon={Activity}
                color="orange"
              />
            </div>
          </section>

          {/* STATUS */}
          <section>
            <div className="mb-4 flex items-center gap-2">
              <CalendarClock size={18} className="text-[#315A9B]" />
              <h2 className="font-bold text-[#101522]">
                Meeting Status
              </h2>
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
              <StatCard
                title="Active Meetings"
                value={stats.activeMeetings}
                subtitle="Currently active"
                icon={Activity}
                color="green"
              />

              <StatCard
                title="Scheduled Meetings"
                value={stats.scheduledMeetings}
                subtitle="Upcoming meetings"
                icon={CalendarDays}
                color="blue"
              />

              <StatCard
                title="Cancelled Meetings"
                value={stats.cancelledMeetings}
                subtitle="Cancelled in selected period"
                icon={XCircle}
                color="red"
              />
            </div>
          </section>

          {/* ACTIVITY CHART */}
          <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6">
            <div className="mb-6 flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
              <div>
                <h2 className="text-lg font-bold text-[#101522]">
                  Meeting Activity
                </h2>
                <p className="mt-1 text-sm text-slate-500">
                  Daily meetings started during this period.
                </p>
              </div>

              <div className="rounded-xl bg-blue-50 px-4 py-2">
                <p className="text-xs font-medium text-blue-600">
                  Total meetings started
                </p>
                <p className="mt-1 text-xl font-bold text-[#142B55]">
                  {totalTrendMeetings}
                </p>
              </div>
            </div>

            {trends.length === 0 ? (
              <div className="flex min-h-[220px] flex-col items-center justify-center text-center">
                <BarChart3 size={38} className="text-slate-300" />
                <p className="mt-3 font-semibold text-slate-600">
                  No meeting activity yet
                </p>
                <p className="mt-1 text-sm text-slate-400">
                  Your meeting activity will appear here.
                </p>
              </div>
            ) : (
              <>
                <div className="flex h-[240px] items-end gap-2 overflow-x-auto border-b border-slate-100 pb-3">
                  {trends.map((item) => {
                    const count = Number(item.meetings) || 0;
                    const height = Math.max(
                      count > 0 ? 8 : 2,
                      (count / maxMeetings) * 190
                    );

                    return (
                      <div
                        key={item.date}
                        className="group flex h-full min-w-[30px] flex-1 flex-col items-center justify-end gap-2"
                        title={`${formatDate(item.date)}: ${count} meetings`}
                      >
                        <span className="text-[10px] font-semibold text-slate-500 opacity-0 transition group-hover:opacity-100">
                          {count}
                        </span>

                        <div
                          className="w-full max-w-[42px] rounded-t-lg bg-[#315A9B] transition-all duration-300 group-hover:bg-[#142B55]"
                          style={{ height: `${height}px` }}
                        />
                      </div>
                    );
                  })}
                </div>

                <div className="mt-3 flex justify-between gap-3 text-xs text-slate-400">
                  <span>{formatDate(trends[0]?.date)}</span>
                  <span>{formatDate(trends[trends.length - 1]?.date)}</span>
                </div>
              </>
            )}

            <div className="mt-6 grid grid-cols-1 gap-4 border-t border-slate-100 pt-5 sm:grid-cols-3">
              <div>
                <p className="text-xs text-slate-400">
                  Daily Average
                </p>
                <p className="mt-1 text-lg font-bold text-[#101522]">
                  {averagePerDay}
                </p>
              </div>

              <div>
                <p className="text-xs text-slate-400">
                  Active Days
                </p>
                <p className="mt-1 text-lg font-bold text-[#101522]">
                  {trends.length}
                </p>
              </div>

              <div>
                <p className="text-xs text-slate-400">
                  Completed Sessions
                </p>
                <p className="mt-1 text-lg font-bold text-[#101522]">
                  {trends.reduce(
                    (total, item) =>
                      total + (Number(item.completedMeetings) || 0),
                    0
                  )}
                </p>
              </div>
            </div>
          </section>

          {/* INSIGHTS */}
          <section className="rounded-2xl border border-[#DCE6F5] bg-gradient-to-r from-[#EEF4FF] to-white p-5 sm:p-6">
            <div className="flex items-start gap-3">
              <div className="rounded-xl bg-white p-3 text-[#315A9B] shadow-sm">
                <TrendingUp size={22} />
              </div>

              <div>
                <h3 className="font-bold text-[#142B55]">
                  Your Meeting Insights
                </h3>

                <p className="mt-2 text-sm leading-6 text-slate-600">
                  You hosted {stats.hostedMeetings} meetings and attended{" "}
                  {stats.attendedMeetings} meetings during the selected
                  period. Your total completed meeting time was{" "}
                  {stats.totalMeetingHours} hours.
                </p>
              </div>
            </div>
          </section>
        </>
      ) : null}
    </div>
  );
}
