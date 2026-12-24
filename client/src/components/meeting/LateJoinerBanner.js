"use client";

// Late joiner banner: jo banda meeting late join kare, use upar
// banner dikhta hai - "Aap late join hue - ab tak ki baatein".
// Click karne par auto-saved notes + transcript ki simple list
// (time + speaker ke saath) khul jati hai. Ye AI summary nahi hai,
// sirf saved notes/transcript ki saaf list hai.
import { useEffect, useState } from "react";
import meetingService from "@/services/meetingService";

const formatTime = (value) => {
  if (!value) return "";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "";
  return date.toLocaleTimeString([], {
    hour: "2-digit",
    minute: "2-digit",
  });
};

export default function LateJoinerBanner({ meetingId }) {
  const [catchup, setCatchup] = useState(null);
  const [open, setOpen] = useState(false);
  const [dismissed, setDismissed] = useState(false);

  useEffect(() => {
    if (!meetingId) return undefined;
    let cancelled = false;

    // Join ke thodi der baad fetch karo, taaki participant record
    // server par ban chuka ho.
    const timer = setTimeout(async () => {
      try {
        const data = await meetingService.getMeetingCatchup(meetingId);
        if (!cancelled) setCatchup(data.catchup || null);
      } catch {
        // Catch-up na mile to banner chup-chaap nahi dikhega,
        // meeting normal chalti rahegi.
      }
    }, 1500);

    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [meetingId]);

  if (dismissed || !catchup?.joinedLate) return null;

  return (
    <div className="fixed left-1/2 top-3 z-50 w-[min(94vw,560px)] -translate-x-1/2 rounded-2xl border border-amber-300/40 bg-[#1c2436]/95 p-3 shadow-2xl backdrop-blur">
      <div className="flex items-start gap-2">
        <div className="min-w-0 flex-1">
          <p className="text-sm font-semibold text-amber-200">
            Aap late join hue — ab tak ki baatein
          </p>
          <p className="mt-0.5 text-xs text-slate-300">
            Meeting {formatTime(catchup.startedAt)} par shuru hui thi.
            Peeche ke notes aur boli hui baatein auto-save hain.
          </p>
        </div>
        <button
          type="button"
          onClick={() => setOpen((value) => !value)}
          className="shrink-0 rounded-lg bg-amber-400 px-3 py-1.5 text-xs font-semibold text-slate-900 hover:bg-amber-300"
        >
          {open ? "Band karo" : "Dekho"}
        </button>
        <button
          type="button"
          onClick={() => setDismissed(true)}
          aria-label="Banner band karo"
          className="shrink-0 rounded-lg px-2 py-1.5 text-xs text-slate-400 hover:bg-white/10 hover:text-white"
        >
          ✕
        </button>
      </div>

      {open && (
        <div className="mt-3 max-h-[45vh] space-y-2 overflow-y-auto pr-1">
          {catchup.summary?.length ? (
            catchup.summary.map((item, index) => (
              <div
                key={`${item.type}-${index}`}
                className="rounded-xl bg-white/5 px-3 py-2 text-xs leading-relaxed text-slate-200"
              >
                <span className="font-semibold text-amber-200">
                  {item.type === "note"
                    ? "📝 Note"
                    : `🎙️ ${item.speakerName || "Participant"}`}
                </span>
                {item.at ? (
                  <span className="text-slate-500">
                    {" "}
                    · {formatTime(item.at)}
                  </span>
                ) : null}
                <p className="mt-0.5">{item.text}</p>
              </div>
            ))
          ) : (
            <p className="text-xs text-slate-400">
              Abhi tak koi notes ya transcript save nahi hua.
            </p>
          )}
          <p className="pt-1 text-[11px] text-slate-500">
            Ye saved notes/transcript ki simple list hai, AI summary
            nahi. Poore notes Notes button me milenge.
          </p>
        </div>
      )}
    </div>
  );
}
