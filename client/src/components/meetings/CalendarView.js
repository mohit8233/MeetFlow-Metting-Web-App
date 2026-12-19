"use client";

import { useMemo, useState } from "react";
import {
  ChevronLeft,
  ChevronRight,
  Clock,
  Video,
  Copy,
  Check,
} from "lucide-react";

const DAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

const toDateKey = (date, timeZone) => {
  try {
    return new Intl.DateTimeFormat("en-CA", {
      timeZone: timeZone || undefined,
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
    }).format(new Date(date));
  } catch {
    return new Date(date).toISOString().slice(0, 10);
  }
};

const formatTimeInTz = (date, timeZone) => {
  try {
    return new Intl.DateTimeFormat("en-US", {
      timeZone: timeZone || undefined,
      hour: "2-digit",
      minute: "2-digit",
    }).format(new Date(date));
  } catch {
    return new Date(date).toLocaleTimeString([], {
      hour: "2-digit",
      minute: "2-digit",
    });
  }
};

export default function CalendarView({
  meetings = [],
  timezone,
  onJoin,
  onCopyLink,
  copiedId,
}) {
  const today = new Date();
  const [viewDate, setViewDate] = useState(
    () => new Date(today.getFullYear(), today.getMonth(), 1)
  );
  const [selectedKey, setSelectedKey] = useState(() =>
    toDateKey(today, timezone)
  );

  const year = viewDate.getFullYear();
  const month = viewDate.getMonth();

  const meetingsByDay = useMemo(() => {
    const map = new Map();
    for (const meeting of meetings) {
      if (meeting.status === "cancelled") continue;
      const sourceDate = meeting.scheduledAt || meeting.createdAt;
      if (!sourceDate) continue;
      const key = toDateKey(sourceDate, timezone);
      if (!map.has(key)) map.set(key, []);
      map.get(key).push(meeting);
    }
    return map;
  }, [meetings, timezone]);

  const calendarCells = useMemo(() => {
    const firstDayIndex = new Date(year, month, 1).getDay();
    const daysInMonth = new Date(year, month + 1, 0).getDate();
    const cells = [];

    for (let i = 0; i < firstDayIndex; i += 1) {
      cells.push(null);
    }
    for (let d = 1; d <= daysInMonth; d += 1) {
      const dateObj = new Date(year, month, d);
      const key = `${year}-${String(month + 1).padStart(2, "0")}-${String(d).padStart(2, "0")}`;
      cells.push({ day: d, key, dateObj });
    }
    return cells;
  }, [year, month]);

  const selectedMeetings = meetingsByDay.get(selectedKey) || [];
  const todayKey = toDateKey(today, timezone);

  return (
    <div className="grid gap-6 lg:grid-cols-[1.35fr_1fr]">
      <div className="rounded-2xl border border-gray-100 bg-white p-5 shadow-sm">
        <div className="mb-5 flex items-center justify-between">
          <h3 className="text-lg font-bold text-[#101522]">
            {viewDate.toLocaleDateString("en-US", {
              month: "long",
              year: "numeric",
            })}
          </h3>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setViewDate(new Date(year, month - 1, 1))}
              className="rounded-lg border border-gray-200 p-2 text-gray-600 hover:bg-gray-50"
              aria-label="Previous month"
            >
              <ChevronLeft size={16} />
            </button>
            <button
              type="button"
              onClick={() => {
                setViewDate(new Date(today.getFullYear(), today.getMonth(), 1));
                setSelectedKey(todayKey);
              }}
              className="rounded-lg border border-gray-200 px-3 py-1.5 text-xs font-semibold text-[#142B55] hover:bg-gray-50"
            >
              Today
            </button>
            <button
              type="button"
              onClick={() => setViewDate(new Date(year, month + 1, 1))}
              className="rounded-lg border border-gray-200 p-2 text-gray-600 hover:bg-gray-50"
              aria-label="Next month"
            >
              <ChevronRight size={16} />
            </button>
          </div>
        </div>

        <div className="grid grid-cols-7 gap-1 text-center text-xs font-semibold text-gray-400">
          {DAYS.map((day) => (
            <div key={day} className="py-2">
              {day}
            </div>
          ))}
        </div>

        <div className="mt-1 grid grid-cols-7 gap-1.5">
          {calendarCells.map((cell, idx) => {
            if (!cell) {
              return <div key={`empty-${idx}`} className="h-14 sm:h-16" />;
            }

            const dayMeetings = meetingsByDay.get(cell.key) || [];
            const isSelected = selectedKey === cell.key;
            const isToday = todayKey === cell.key;

            return (
              <button
                key={cell.key}
                type="button"
                onClick={() => setSelectedKey(cell.key)}
                className={`flex h-14 flex-col items-center justify-between rounded-xl border p-2 text-xs transition sm:h-16 ${
                  isSelected
                    ? "border-[#142B55] bg-[#142B55] text-white"
                    : isToday
                    ? "border-[#315A9B] bg-[#EEF3FA] text-[#142B55]"
                    : "border-gray-100 bg-white text-[#101522] hover:border-blue-200 hover:bg-blue-50/30"
                }`}
              >
                <span className="font-bold">{cell.day}</span>
                {dayMeetings.length > 0 && (
                  <span
                    className={`rounded-full px-1.5 py-0.5 text-[10px] font-bold ${
                      isSelected
                        ? "bg-white/20 text-white"
                        : "bg-[#DCE6F5] text-[#142B55]"
                    }`}
                  >
                    {dayMeetings.length}
                  </span>
                )}
              </button>
            );
          })}
        </div>
      </div>

      <div className="rounded-2xl border border-gray-100 bg-white p-5 shadow-sm">
        <h3 className="text-base font-bold text-[#101522]">
          Meetings on {selectedKey}
        </h3>
        <p className="mt-1 text-xs text-gray-400">
          Timezone: {timezone || "Local"}
        </p>

        <div className="mt-4 space-y-3">
          {selectedMeetings.length === 0 ? (
            <div className="rounded-xl border border-dashed border-gray-200 py-10 text-center text-xs text-gray-400">
              No meetings on this date.
            </div>
          ) : (
            selectedMeetings.map((meeting) => (
              <div
                key={meeting._id}
                className="rounded-xl border border-gray-100 bg-[#F8FAFD] p-4"
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <h4 className="truncate text-sm font-bold text-[#101522]">
                      {meeting.title}
                    </h4>
                    <p className="mt-1 flex items-center gap-1.5 text-xs text-gray-500">
                      <Clock size={12} />
                      {formatTimeInTz(
                        meeting.scheduledAt || meeting.createdAt,
                        timezone
                      )}
                      {meeting.duration ? ` · ${meeting.duration}m` : ""}
                    </p>
                  </div>

                  <span className="rounded-full bg-blue-50 px-2.5 py-1 text-[10px] font-bold capitalize text-[#315A9B]">
                    {meeting.status}
                  </span>
                </div>

                <div className="mt-3 flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => onCopyLink(meeting)}
                    className="flex items-center gap-1 rounded-lg border border-gray-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-gray-600 hover:bg-gray-50"
                  >
                    {copiedId === meeting._id ? (
                      <Check size={13} />
                    ) : (
                      <Copy size={13} />
                    )}
                    Copy link
                  </button>

                  {meeting.status !== "ended" && (
                    <button
                      type="button"
                      onClick={() => onJoin(meeting)}
                      className="ml-auto flex items-center gap-1 rounded-lg bg-[#142B55] px-3 py-1.5 text-xs font-bold text-white hover:bg-[#203D70]"
                    >
                      <Video size={13} />
                      Join
                    </button>
                  )}
                </div>
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
}
