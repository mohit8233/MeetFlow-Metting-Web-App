"use client";

import { useEffect, useMemo, useState } from "react";
import { motion } from "framer-motion";
import {
  CalendarDays,
  Clock,
  Globe,
  X,
  Loader2,
  UserPlus,
  Mail,
  Check,
  Copy,
  AlertCircle,
  Users,
} from "lucide-react";

import meetingService from "@/services/meetingService";
import contactService from "@/services/contactService";
import useAuthStore from "@/store/authStore";

const TIMEZONES = [
  { value: "Asia/Kolkata", label: "Asia/Kolkata (IST)" },
  { value: "UTC", label: "UTC" },
  { value: "Europe/London", label: "Europe/London (GMT/BST)" },
  { value: "Europe/Berlin", label: "Europe/Berlin (CET)" },
  { value: "America/New_York", label: "America/New_York (ET)" },
  { value: "America/Chicago", label: "America/Chicago (CT)" },
  { value: "America/Los_Angeles", label: "America/Los_Angeles (PT)" },
  { value: "Asia/Dubai", label: "Asia/Dubai (GST)" },
  { value: "Asia/Singapore", label: "Asia/Singapore (SGT)" },
  { value: "Australia/Sydney", label: "Australia/Sydney (AEST)" },
];

const DURATIONS = [
  { value: 15, label: "15 minutes" },
  { value: 30, label: "30 minutes" },
  { value: 45, label: "45 minutes" },
  { value: 60, label: "1 hour" },
  { value: 90, label: "1.5 hours" },
  { value: 120, label: "2 hours" },
];

// Convert a UTC Date into YYYY-MM-DD and HH:MM in a target IANA timezone
const getDatePartsInTimezone = (dateValue, timeZone) => {
  const date = dateValue ? new Date(dateValue) : new Date(Date.now() + 3600000);
  try {
    const formatter = new Intl.DateTimeFormat("en-CA", {
      timeZone,
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
      hour: "2-digit",
      minute: "2-digit",
      hour12: false,
    });
    const parts = formatter.formatToParts(date);
    const get = (type) => parts.find((p) => p.type === type)?.value || "";
    const hour = get("hour") === "24" ? "00" : get("hour");
    return {
      dateStr: `${get("year")}-${get("month")}-${get("day")}`,
      timeStr: `${hour}:${get("minute")}`,
    };
  } catch {
    const pad = (n) => String(n).padStart(2, "0");
    return {
      dateStr: `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`,
      timeStr: `${pad(date.getHours())}:${pad(date.getMinutes())}`,
    };
  }
};

// Convert YYYY-MM-DD + HH:MM interpreted in `timeZone` to an ISO UTC string
const zonedDateTimeToISO = (dateStr, timeStr, timeZone) => {
  const [year, month, day] = dateStr.split("-").map(Number);
  const [hour, minute] = timeStr.split(":").map(Number);

  // Initial UTC guess
  const utcGuess = new Date(Date.UTC(year, month - 1, day, hour, minute, 0));

  try {
    const tzDate = new Date(
      utcGuess.toLocaleString("en-US", { timeZone })
    );
    const utcDate = new Date(
      utcGuess.toLocaleString("en-US", { timeZone: "UTC" })
    );
    const offsetMs = utcDate.getTime() - tzDate.getTime();
    return new Date(utcGuess.getTime() + offsetMs).toISOString();
  } catch {
    return new Date(`${dateStr}T${timeStr}:00`).toISOString();
  }
};

export default function ScheduleMeetingModal({
  isOpen,
  onClose,
  onSaved,
  existingMeeting = null,
}) {
  const userTimezone =
    useAuthStore((state) => state.user?.preferences?.timezone) || "Asia/Kolkata";

  const isEditMode = Boolean(existingMeeting?._id);

  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [date, setDate] = useState("");
  const [time, setTime] = useState("");
  const [timezone, setTimezone] = useState(userTimezone);
  const [duration, setDuration] = useState(60);
  const [waitingRoom, setWaitingRoom] = useState(false);
  const [muteOnJoin, setMuteOnJoin] = useState(false);

  const [contacts, setContacts] = useState([]);
  const [selectedContactIds, setSelectedContactIds] = useState([]);
  const [emailInput, setEmailInput] = useState("");
  const [invitedEmails, setInvitedEmails] = useState([]);

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");
  const [createdResult, setCreatedResult] = useState(null);
  const [copiedLink, setCopiedLink] = useState(false);

  useEffect(() => {
    if (!isOpen) return;

    setError("");
    setCreatedResult(null);
    setCopiedLink(false);

    if (existingMeeting) {
      const tz = existingMeeting.timezone || userTimezone;
      const { dateStr, timeStr } = getDatePartsInTimezone(
        existingMeeting.scheduledAt,
        tz
      );
      setTitle(existingMeeting.title || "");
      setDescription(existingMeeting.description || "");
      setDate(dateStr);
      setTime(timeStr);
      setTimezone(tz);
      setDuration(existingMeeting.duration || 60);
      setWaitingRoom(Boolean(existingMeeting.settings?.waitingRoom));
      setMuteOnJoin(Boolean(existingMeeting.settings?.muteOnJoin));
      setSelectedContactIds([]);
      setInvitedEmails([]);
    } else {
      const { dateStr, timeStr } = getDatePartsInTimezone(
        new Date(Date.now() + 60 * 60 * 1000),
        userTimezone
      );
      setTitle("");
      setDescription("");
      setDate(dateStr);
      setTime(timeStr);
      setTimezone(userTimezone);
      setDuration(60);
      setWaitingRoom(false);
      setMuteOnJoin(false);
      setSelectedContactIds([]);
      setInvitedEmails([]);
    }

    contactService
      .getContacts()
      .then((res) => setContacts(res.contacts || []))
      .catch(() => setContacts([]));
  }, [isOpen, existingMeeting, userTimezone]);

  const existingInviteeEmails = useMemo(() => {
    if (!existingMeeting?.invitations) return new Set();
    return new Set(
      existingMeeting.invitations
        .map((inv) => inv.recipient?.email?.toLowerCase())
        .filter(Boolean)
    );
  }, [existingMeeting]);

  if (!isOpen) return null;

  const toggleContact = (contactId) => {
    setSelectedContactIds((prev) =>
      prev.includes(contactId)
        ? prev.filter((id) => id !== contactId)
        : [...prev, contactId]
    );
  };

  const addEmailInvite = () => {
    const email = emailInput.trim().toLowerCase();
    if (!email) return;

    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      setError("Please enter a valid email address.");
      return;
    }

    if (!invitedEmails.includes(email)) {
      setInvitedEmails((prev) => [...prev, email]);
    }
    setEmailInput("");
    setError("");
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (submitting) return;

    if (!title.trim()) {
      setError("Please enter a meeting title.");
      return;
    }
    if (!date || !time) {
      setError("Please select a date and time.");
      return;
    }

    const scheduledIso = zonedDateTimeToISO(date, time, timezone);
    if (new Date(scheduledIso).getTime() <= Date.now()) {
      setError("Scheduled date and time must be in the future.");
      return;
    }

    try {
      setSubmitting(true);
      setError("");

      const payload = {
        title: title.trim(),
        description: description.trim(),
        scheduledAt: scheduledIso,
        duration: Number(duration),
        timezone,
        invitedUserIds: selectedContactIds,
        invitedEmails,
        settings: {
          waitingRoom,
          muteOnJoin,
        },
      };

      const response = isEditMode
        ? await meetingService.updateMeeting(existingMeeting._id, payload)
        : await meetingService.createMeeting(payload);

      if (!response?.success) {
        throw new Error(response?.message || "Unable to save meeting.");
      }

      onSaved?.(response.meeting);

      if (isEditMode) {
        onClose();
      } else {
        setCreatedResult(response.meeting);
      }
    } catch (err) {
      setError(
        err.response?.data?.message || err.message || "Unable to schedule meeting."
      );
    } finally {
      setSubmitting(false);
    }
  };

  const joinLink =
    createdResult && typeof window !== "undefined"
      ? `${window.location.origin}/meeting/${createdResult._id}`
      : "";

  const handleCopyLink = async () => {
    if (!joinLink) return;
    try {
      await navigator.clipboard.writeText(joinLink);
      setCopiedLink(true);
      setTimeout(() => setCopiedLink(false), 2000);
    } catch {
      setError("Unable to copy link.");
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-[#090D18]/60 p-4 backdrop-blur-sm"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget && !submitting) onClose();
      }}
    >
      <motion.div
        initial={{ opacity: 0, scale: 0.96, y: 12 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        className="my-8 w-full max-w-2xl rounded-3xl bg-white p-6 text-[#101522] shadow-2xl sm:p-8"
      >
        <div className="mb-6 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-blue-50 text-[#315A9B]">
              <CalendarDays size={22} />
            </div>
            <div>
              <h2 className="text-xl font-bold sm:text-2xl">
                {createdResult
                  ? "Meeting Scheduled"
                  : isEditMode
                  ? "Edit Scheduled Meeting"
                  : "Schedule a Meeting"}
              </h2>
              <p className="text-xs text-gray-500">
                {createdResult
                  ? "Share the code or invitation link with participants."
                  : "Set date, time, timezone and invite participants."}
              </p>
            </div>
          </div>

          <button
            onClick={onClose}
            disabled={submitting}
            className="rounded-lg p-2 text-gray-400 hover:bg-gray-100"
            aria-label="Close modal"
          >
            <X size={20} />
          </button>
        </div>

        {createdResult ? (
          <div className="space-y-5">
            <div className="rounded-2xl border border-blue-100 bg-[#F5F8FD] p-5">
              <p className="text-xs font-bold uppercase tracking-wider text-[#315A9B]">
                {createdResult.title}
              </p>
              <p className="mt-2 text-sm text-gray-600">
                Meeting Code:{" "}
                <span className="font-mono font-bold text-[#142B55]">
                  {createdResult.meetingCode}
                </span>
              </p>
              <div className="mt-4 flex flex-col gap-2 sm:flex-row">
                <input
                  readOnly
                  value={joinLink}
                  className="flex-1 rounded-xl border border-gray-200 bg-white px-3 py-2.5 text-xs text-gray-600 outline-none"
                />
                <button
                  type="button"
                  onClick={handleCopyLink}
                  className="flex items-center justify-center gap-2 rounded-xl bg-[#142B55] px-4 py-2.5 text-xs font-bold text-white hover:bg-[#203D70]"
                >
                  {copiedLink ? <Check size={15} /> : <Copy size={15} />}
                  {copiedLink ? "Copied" : "Copy Link"}
                </button>
              </div>
            </div>

            <div className="flex justify-end">
              <button
                type="button"
                onClick={onClose}
                className="rounded-xl bg-[#142B55] px-6 py-3 text-sm font-bold text-white hover:bg-[#203D70]"
              >
                Done
              </button>
            </div>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-5">
            {error && (
              <div className="flex items-center gap-2 rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-600">
                <AlertCircle size={17} className="shrink-0" />
                <span>{error}</span>
              </div>
            )}

            <div>
              <label className="mb-1.5 block text-sm font-semibold">
                Meeting Title *
              </label>
              <input
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="e.g. Weekly Sprint Sync"
                maxLength={100}
                required
                className="w-full rounded-xl border border-gray-200 bg-gray-50 px-4 py-3 text-sm outline-none focus:border-[#315A9B] focus:bg-white"
              />
            </div>

            <div>
              <label className="mb-1.5 block text-sm font-semibold">
                Description
              </label>
              <textarea
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Agenda or notes for participants..."
                rows={2}
                maxLength={1000}
                className="w-full rounded-xl border border-gray-200 bg-gray-50 px-4 py-3 text-sm outline-none focus:border-[#315A9B] focus:bg-white"
              />
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label className="mb-1.5 flex items-center gap-1.5 text-sm font-semibold">
                  <CalendarDays size={15} className="text-[#315A9B]" />
                  Date *
                </label>
                <input
                  type="date"
                  value={date}
                  onChange={(e) => setDate(e.target.value)}
                  required
                  className="w-full rounded-xl border border-gray-200 bg-gray-50 px-4 py-3 text-sm outline-none focus:border-[#315A9B] focus:bg-white"
                />
              </div>

              <div>
                <label className="mb-1.5 flex items-center gap-1.5 text-sm font-semibold">
                  <Clock size={15} className="text-[#315A9B]" />
                  Time *
                </label>
                <input
                  type="time"
                  value={time}
                  onChange={(e) => setTime(e.target.value)}
                  required
                  className="w-full rounded-xl border border-gray-200 bg-gray-50 px-4 py-3 text-sm outline-none focus:border-[#315A9B] focus:bg-white"
                />
              </div>

              <div>
                <label className="mb-1.5 flex items-center gap-1.5 text-sm font-semibold">
                  <Globe size={15} className="text-[#315A9B]" />
                  Timezone
                </label>
                <select
                  value={timezone}
                  onChange={(e) => setTimezone(e.target.value)}
                  className="w-full rounded-xl border border-gray-200 bg-gray-50 px-4 py-3 text-sm outline-none focus:border-[#315A9B] focus:bg-white"
                >
                  {TIMEZONES.map((tz) => (
                    <option key={tz.value} value={tz.value}>
                      {tz.label}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="mb-1.5 flex items-center gap-1.5 text-sm font-semibold">
                  <Clock size={15} className="text-[#315A9B]" />
                  Duration
                </label>
                <select
                  value={duration}
                  onChange={(e) => setDuration(Number(e.target.value))}
                  className="w-full rounded-xl border border-gray-200 bg-gray-50 px-4 py-3 text-sm outline-none focus:border-[#315A9B] focus:bg-white"
                >
                  {DURATIONS.map((d) => (
                    <option key={d.value} value={d.value}>
                      {d.label}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {/* Invite Participants */}
            <div className="rounded-2xl border border-gray-100 bg-[#F8FAFD] p-4">
              <p className="mb-3 flex items-center gap-2 text-sm font-semibold">
                <UserPlus size={16} className="text-[#315A9B]" />
                Invite Participants
              </p>

              <div className="flex gap-2">
                <div className="relative flex-1">
                  <Mail
                    size={15}
                    className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400"
                  />
                  <input
                    type="email"
                    value={emailInput}
                    onChange={(e) => setEmailInput(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === "Enter") {
                        e.preventDefault();
                        addEmailInvite();
                      }
                    }}
                    placeholder="Invite by registered user email..."
                    className="w-full rounded-xl border border-gray-200 bg-white py-2.5 pl-9 pr-3 text-sm outline-none focus:border-[#315A9B]"
                  />
                </div>
                <button
                  type="button"
                  onClick={addEmailInvite}
                  className="rounded-xl bg-[#EEF3FA] px-4 py-2.5 text-xs font-bold text-[#142B55] hover:bg-[#DCE6F5]"
                >
                  Add
                </button>
              </div>

              {invitedEmails.length > 0 && (
                <div className="mt-3 flex flex-wrap gap-2">
                  {invitedEmails.map((email) => (
                    <span
                      key={email}
                      className="inline-flex items-center gap-1.5 rounded-full bg-white px-3 py-1 text-xs font-medium text-[#142B55] shadow-sm"
                    >
                      {email}
                      <button
                        type="button"
                        onClick={() =>
                          setInvitedEmails((prev) =>
                            prev.filter((item) => item !== email)
                          )
                        }
                        className="text-gray-400 hover:text-red-500"
                      >
                        <X size={13} />
                      </button>
                    </span>
                  ))}
                </div>
              )}

              {contacts.length > 0 && (
                <div className="mt-4">
                  <p className="mb-2 flex items-center gap-1.5 text-xs font-semibold text-gray-500">
                    <Users size={13} />
                    Quick select from contacts
                  </p>
                  <div className="flex max-h-28 flex-wrap gap-2 overflow-y-auto">
                    {contacts.map((contact) => {
                      const alreadyInvited = existingInviteeEmails.has(
                        contact.email?.toLowerCase()
                      );
                      const selected = selectedContactIds.includes(contact.id);

                      return (
                        <button
                          key={contact.id}
                          type="button"
                          disabled={alreadyInvited}
                          onClick={() => toggleContact(contact.id)}
                          className={`flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-semibold transition ${
                            alreadyInvited
                              ? "border-gray-200 bg-gray-100 text-gray-400"
                              : selected
                              ? "border-[#142B55] bg-[#142B55] text-white"
                              : "border-gray-200 bg-white text-gray-700 hover:border-[#315A9B]"
                          }`}
                        >
                          {selected && <Check size={12} />}
                          {contact.name}
                          {alreadyInvited ? " (Invited)" : ""}
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>

            {/* Room Options */}
            <div className="flex flex-wrap gap-6 pt-1">
              <label className="flex cursor-pointer items-center gap-2 text-xs font-semibold text-gray-700">
                <input
                  type="checkbox"
                  checked={waitingRoom}
                  onChange={(e) => setWaitingRoom(e.target.checked)}
                  className="h-4 w-4 accent-[#142B55]"
                />
                Enable waiting room
              </label>

              <label className="flex cursor-pointer items-center gap-2 text-xs font-semibold text-gray-700">
                <input
                  type="checkbox"
                  checked={muteOnJoin}
                  onChange={(e) => setMuteOnJoin(e.target.checked)}
                  className="h-4 w-4 accent-[#142B55]"
                />
                Mute participants on join
              </label>
            </div>

            <div className="flex justify-end gap-3 border-t border-gray-100 pt-4">
              <button
                type="button"
                onClick={onClose}
                disabled={submitting}
                className="rounded-xl bg-gray-100 px-5 py-3 text-sm font-semibold text-gray-600 hover:bg-gray-200"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={submitting}
                className="flex items-center gap-2 rounded-xl bg-[#142B55] px-6 py-3 text-sm font-bold text-white hover:bg-[#203D70] disabled:opacity-60"
              >
                {submitting && <Loader2 size={16} className="animate-spin" />}
                {isEditMode ? "Save Changes" : "Schedule Meeting"}
              </button>
            </div>
          </form>
        )}
      </motion.div>
    </div>
  );
}
