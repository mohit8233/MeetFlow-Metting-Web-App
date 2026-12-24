"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { Check, Loader2, NotebookPen, Trash2 } from "lucide-react";

import meetingService from "@/services/meetingService";
import useAuthStore from "@/store/authStore";
import { getSocket } from "@/lib/socket";

// Shared meeting notes: saved with the room in the database,
// auto-saved while typing, and live-synced to everyone in the
// meeting. After the meeting ends, the notes stay readable in
// Meeting History.
export default function MeetingNotesPanel({ meetingId, isHost = false }) {
  const user = useAuthStore((state) => state.user);

  const [content, setContent] = useState("");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [savedAt, setSavedAt] = useState(null);
  const [error, setError] = useState("");
  const [remoteNotice, setRemoteNotice] = useState("");

  const dirtyRef = useRef(false);
  const saveTimerRef = useRef(null);
  const contentRef = useRef("");

  const save = useCallback(
    async (value) => {
      setSaving(true);
      setError("");

      try {
        const data = await meetingService.updateMeetingNotes(
          meetingId,
          value
        );

        dirtyRef.current = contentRef.current !== value;
        setSavedAt(data.notes?.updatedAt || new Date().toISOString());
      } catch (err) {
        setError(
          err?.response?.data?.message ||
            "Notes save nahi ho paye. Dobara try karo."
        );
      } finally {
        setSaving(false);
      }
    },
    [meetingId]
  );

  // Load existing notes
  useEffect(() => {
    let cancelled = false;

    (async () => {
      try {
        const data = await meetingService.getMeetingNotes(meetingId);

        if (cancelled) return;

        const initial = data.notes?.content || "";
        setContent(initial);
        contentRef.current = initial;
        setSavedAt(data.notes?.updatedAt || null);
      } catch (err) {
        if (!cancelled) {
          setError(
            err?.response?.data?.message ||
              "Notes load nahi ho paye."
          );
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [meetingId]);

  // Live updates from other participants
  useEffect(() => {
    const socket = getSocket();
    if (!socket) return;

    const handleNotesUpdated = (payload) => {
      if (!payload || String(payload.meetingId) !== String(meetingId)) {
        return;
      }

      const updatedBy = String(payload.notes?.updatedBy || "");
      const myId = String(user?._id || user?.id || "");

      // Ignore the echo of my own save.
      if (updatedBy && updatedBy === myId) return;

      if (dirtyRef.current) {
        // Don't overwrite what I'm typing right now.
        setRemoteNotice(
          `${payload.updatedByName || "Kisi participant"} ne notes update kiye hain. Tumhara likha save hone par unka version replace ho jayega.`
        );
        return;
      }

      const next = payload.notes?.content || "";
      setContent(next);
      contentRef.current = next;
      setSavedAt(payload.notes?.updatedAt || null);
      setRemoteNotice(
        `${payload.updatedByName || "Kisi participant"} ne notes update kiye.`
      );
    };

    socket.on("notes:updated", handleNotesUpdated);

    return () => {
      socket.off("notes:updated", handleNotesUpdated);
    };
  }, [meetingId, user]);

  // Flush pending save on unmount
  useEffect(() => {
    return () => {
      if (saveTimerRef.current) {
        clearTimeout(saveTimerRef.current);
      }

      if (dirtyRef.current) {
        meetingService
          .updateMeetingNotes(meetingId, contentRef.current)
          .catch(() => {});
      }
    };
  }, [meetingId]);

  const handleDelete = async () => {
    if (!window.confirm("Poore meeting notes delete kar dein? Ye wapas nahi aayenge.")) return;
    try {
      await meetingService.deleteMeetingNotes(meetingId);
      if (saveTimerRef.current) clearTimeout(saveTimerRef.current);
      dirtyRef.current = false;
      setContent(""); contentRef.current = ""; setSavedAt(null);
    } catch (err) {
      setError(err?.response?.data?.message || "Notes delete nahi ho paye.");
    }
  };

  const handleChange = (event) => {
    const value = event.target.value;

    setContent(value);
    contentRef.current = value;
    dirtyRef.current = true;
    setRemoteNotice("");

    if (saveTimerRef.current) {
      clearTimeout(saveTimerRef.current);
    }

    // Auto-save after 1.2s of no typing
    saveTimerRef.current = setTimeout(() => {
      save(value);
    }, 1200);
  };

  if (loading) {
    return (
      <div className="flex min-h-0 flex-1 items-center justify-center">
        <Loader2 className="h-6 w-6 animate-spin text-slate-400" />
      </div>
    );
  }

  return (
    <div className="flex min-h-0 flex-1 flex-col gap-3 p-4">
      <p className="flex items-start gap-2 text-xs leading-5 text-slate-400">
        <NotebookPen className="mt-0.5 h-4 w-4 shrink-0" />
        Jo yahan likhoge wo is meeting ke saath save ho jayega.
        Meeting khatam hone ke baad History me bhi dikhega.
      </p>

      {remoteNotice ? (
        <p className="rounded-lg bg-blue-500/10 px-3 py-2 text-xs leading-5 text-blue-200">
          {remoteNotice}
        </p>
      ) : null}

      {error ? (
        <p className="rounded-lg bg-red-500/10 px-3 py-2 text-xs leading-5 text-red-200">
          {error}
        </p>
      ) : null}

      <textarea
        value={content}
        onChange={handleChange}
        maxLength={20000}
        placeholder={
          "Meeting notes likho...\n\n• Kya decide hua\n• Kis ko kya kaam mila\n• Agli meeting kab hai"
        }
        className="min-h-0 w-full flex-1 resize-none rounded-xl border border-white/10 bg-[#0B1220] p-3 text-sm leading-6 text-slate-100 outline-none placeholder:text-slate-500 focus:border-blue-500/60"
      />

      <div className="flex shrink-0 items-center justify-between gap-3">
        <p className="flex items-center gap-1.5 text-xs text-slate-400">
          {saving ? (
            <>
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
              Saving...
            </>
          ) : savedAt ? (
            <>
              <Check className="h-3.5 w-3.5 text-emerald-400" />
              Saved{" "}
              {new Date(savedAt).toLocaleTimeString([], {
                hour: "2-digit",
                minute: "2-digit",
              })}
            </>
          ) : (
            "Auto-save on hai"
          )}
        </p>

        {isHost && content ? (
          <button type="button" onClick={handleDelete}
            className="flex items-center gap-1.5 rounded-lg bg-red-500/15 px-3 py-2 text-xs font-semibold text-red-300 transition hover:bg-red-500/25">
            <Trash2 className="h-3.5 w-3.5" /> Delete
          </button>
        ) : null}
        <button
          type="button"
          disabled={saving}
          onClick={() => save(contentRef.current)}
          className="rounded-lg bg-blue-600 px-4 py-2 text-xs font-semibold text-white transition hover:bg-blue-500 disabled:opacity-50"
        >
          Save notes
        </button>
      </div>
    </div>
  );
}
