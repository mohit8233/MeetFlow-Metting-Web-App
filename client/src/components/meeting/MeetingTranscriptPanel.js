"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { Captions, Check, Copy, Loader2, Mic, Square } from "lucide-react";

import meetingService from "@/services/meetingService";
import useAuthStore from "@/store/authStore";
import { getSocket } from "@/lib/socket";

// Live transcript: boli hui baat browser ki free Web Speech API se
// text banti hai aur meeting ke saath auto-save hoti hai.
// Chrome / Edge me chalta hai. Firefox / Safari me support nahi hai,
// wahan saaf message dikhta hai. Koi paid API ya key nahi chahiye.
export default function MeetingTranscriptPanel({
  meetingId,
  onStatusChange,
}) {
  const user = useAuthStore((state) => state.user);
  const myId = String(user?._id || user?.id || "");
  const myName = user?.name || "You";

  const [supported, setSupported] = useState(true);
  const [running, setRunning] = useState(false);
  const [language, setLanguage] = useState("hi-IN");
  const [lines, setLines] = useState([]);
  const [interim, setInterim] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [copied, setCopied] = useState(false);
  const [pendingCount, setPendingCount] = useState(0);

  const recognitionRef = useRef(null);
  const wantRunningRef = useRef(false);
  const queueRef = useRef([]);
  const flushTimerRef = useRef(null);
  const listRef = useRef(null);
  const languageRef = useRef(language);
  languageRef.current = language;

  // --------------------------------------------------
  // SAVE QUEUE (batch: har 2 second ya 5 line par)
  // --------------------------------------------------
  const flushQueue = useCallback(async () => {
    if (queueRef.current.length === 0) return;

    const batch = queueRef.current.splice(0, queueRef.current.length);
    setPendingCount(queueRef.current.length);

    try {
      const data = await meetingService.addTranscriptLines(
        meetingId,
        batch.map((line) => ({
          text: line.text,
          spokenAt: line.spokenAt,
        }))
      );

      const saved = data.lines || [];

      // Temp lines ko saved lines se badal do (asli id mil jati hai).
      setLines((prev) => {
        const next = [...prev];

        batch.forEach((tempLine, index) => {
          const at = next.findIndex((line) => line._id === tempLine._id);
          if (at !== -1 && saved[index]) next[at] = saved[index];
        });

        return next;
      });
    } catch (err) {
      // Save fail hua to lines wapas queue me, agli baar try hoga.
      queueRef.current.unshift(...batch);
      setPendingCount(queueRef.current.length);
      setError(
        err?.response?.data?.message ||
          "Transcript save nahi ho paya. Internet check karo, dobara try hoga."
      );
    }
  }, [meetingId]);

  const queueLine = useCallback(
    (text) => {
      const line = {
        _id: `temp-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
        speaker: myId,
        speakerName: myName,
        text,
        spokenAt: new Date().toISOString(),
      };

      setLines((prev) => [...prev, line]);
      queueRef.current.push(line);
      setPendingCount(queueRef.current.length);

      if (queueRef.current.length >= 5) {
        flushQueue();
      } else {
        if (flushTimerRef.current) clearTimeout(flushTimerRef.current);
        flushTimerRef.current = setTimeout(flushQueue, 2000);
      }
    },
    [flushQueue, myId, myName]
  );

  // --------------------------------------------------
  // LOAD EXISTING + LIVE LINES FROM OTHERS
  // --------------------------------------------------
  useEffect(() => {
    let cancelled = false;

    (async () => {
      try {
        const data = await meetingService.getMeetingTranscript(meetingId);
        if (!cancelled) setLines(data.transcript || []);
      } catch (err) {
        if (!cancelled) {
          setError(
            err?.response?.data?.message || "Transcript load nahi ho paya."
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

  useEffect(() => {
    const socket = getSocket();
    if (!socket) return;

    const handleLines = (payload) => {
      if (!payload || String(payload.meetingId) !== String(meetingId)) {
        return;
      }

      setLines((prev) => {
        const known = new Set(prev.map((line) => String(line._id)));
        const fresh = (payload.lines || []).filter(
          (line) =>
            !known.has(String(line._id)) &&
            // Meri apni lines pehle se local hain, echo skip karo.
            String(line.speaker || "") !== myId
        );

        return fresh.length ? [...prev, ...fresh] : prev;
      });
    };

    socket.on("transcript:lines", handleLines);

    return () => {
      socket.off("transcript:lines", handleLines);
    };
  }, [meetingId, myId]);

  // Nayi line aaye to neeche scroll
  useEffect(() => {
    const el = listRef.current;
    if (el) el.scrollTop = el.scrollHeight;
  }, [lines, interim]);

  // --------------------------------------------------
  // SPEECH RECOGNITION
  // --------------------------------------------------
  const announceStatus = useCallback(
    (active) => {
      onStatusChange?.(active);
      meetingService
        .updateTranscriptStatus(meetingId, active)
        .catch(() => {});
    },
    [meetingId, onStatusChange]
  );

  const stopRecognition = useCallback(() => {
    wantRunningRef.current = false;
    setRunning(false);
    setInterim("");

    try {
      recognitionRef.current?.stop();
    } catch {
      // already stopped
    }

    recognitionRef.current = null;
    announceStatus(false);
    flushQueue();
  }, [announceStatus, flushQueue]);

  const startRecognition = useCallback(() => {
    const SpeechRecognition =
      window.SpeechRecognition || window.webkitSpeechRecognition;

    if (!SpeechRecognition) {
      setSupported(false);
      return;
    }

    setError("");

    const recognition = new SpeechRecognition();
    recognition.lang = languageRef.current;
    recognition.continuous = true;
    recognition.interimResults = true;

    recognition.onresult = (event) => {
      let interimText = "";

      for (let i = event.resultIndex; i < event.results.length; i += 1) {
        const result = event.results[i];
        const text = result[0]?.transcript?.trim();

        if (!text) continue;

        if (result.isFinal) {
          queueLine(text);
        } else {
          interimText += text;
        }
      }

      setInterim(interimText);
    };

    recognition.onerror = (event) => {
      if (event.error === "not-allowed" || event.error === "service-not-allowed") {
        setError(
          "Mic permission nahi mili. Browser ke address bar me mic allow karo, fir dobara Start dabao."
        );
        stopRecognition();
      } else if (event.error === "audio-capture") {
        setError("Mic nahi mila. Mic laga hai ya nahi, check karo.");
        stopRecognition();
      } else if (event.error === "network") {
        setError("Internet slow hai, transcript ruk-ruk kar chalega.");
      }
      // "no-speech" / "aborted" par onend khud restart kar dega.
    };

    recognition.onend = () => {
      // Chrome thodi der chup rehne par khud band ho jata hai —
      // agar user ne band nahi kiya to dobara chalu karo.
      if (wantRunningRef.current) {
        try {
          recognition.start();
        } catch {
          setTimeout(() => {
            if (wantRunningRef.current) startRecognition();
          }, 500);
        }
      }
    };

    recognitionRef.current = recognition;
    wantRunningRef.current = true;

    try {
      recognition.start();
      setRunning(true);
      announceStatus(true);
    } catch {
      setError("Transcript start nahi ho paya. Dobara try karo.");
      wantRunningRef.current = false;
    }
  }, [announceStatus, queueLine, stopRecognition]);

  // Language badlo to chal raha transcript nayi language se restart
  const handleLanguageChange = (nextLanguage) => {
    setLanguage(nextLanguage);
    languageRef.current = nextLanguage;

    if (wantRunningRef.current) {
      try {
        recognitionRef.current?.stop();
      } catch {
        // onend restart kar dega nayi language ke saath
      }
      // onend purane recognition ko restart karega; isliye naya banao.
      wantRunningRef.current = false;
      setTimeout(startRecognition, 300);
    }
  };

  // Support check + band hone par safai
  useEffect(() => {
    if (
      typeof window !== "undefined" &&
      !window.SpeechRecognition &&
      !window.webkitSpeechRecognition
    ) {
      setSupported(false);
    }

    const handleHidden = () => {
      if (document.visibilityState === "hidden") flushQueue();
    };

    document.addEventListener("visibilitychange", handleHidden);

    return () => {
      document.removeEventListener("visibilitychange", handleHidden);

      if (flushTimerRef.current) clearTimeout(flushTimerRef.current);

      if (wantRunningRef.current) {
        wantRunningRef.current = false;
        try {
          recognitionRef.current?.stop();
        } catch {
          // already stopped
        }
        meetingService
          .updateTranscriptStatus(meetingId, false)
          .catch(() => {});
        onStatusChange?.(false);
      }

      flushQueue();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [meetingId]);

  const handleCopy = async () => {
    const text = lines
      .map(
        (line) =>
          `${line.speakerName || "Participant"}: ${line.text}`
      )
      .join("\n");

    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      setError("Copy nahi ho paya.");
    }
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
        <Captions className="mt-0.5 h-4 w-4 shrink-0" />
        Start dabane par tumhari boli hui baat text ban kar is
        meeting ke saath auto-save hogi. Meeting me sabko dikhega
        ki transcript chal raha hai.
      </p>

      {!supported ? (
        <p className="rounded-lg bg-yellow-500/10 px-3 py-2 text-xs leading-5 text-yellow-200">
          Is browser me transcript support nahi hai. Chrome ya Edge
          browser me meeting kholo, wahan chalega. Dusro ki boli
          hui lines yahan phir bhi dikhti rahengi.
        </p>
      ) : null}

      {error ? (
        <p className="rounded-lg bg-red-500/10 px-3 py-2 text-xs leading-5 text-red-200">
          {error}
        </p>
      ) : null}

      <div
        ref={listRef}
        className="min-h-0 flex-1 overflow-y-auto rounded-xl border border-white/10 bg-[#0B1220] p-3"
      >
        {lines.length === 0 && !interim ? (
          <p className="text-sm leading-6 text-slate-500">
            Abhi koi line nahi hai. Start dabao aur bolo — baat
            yahan text ban kar aati rahegi.
          </p>
        ) : (
          <div className="flex flex-col gap-3">
            {lines.map((line) => (
              <div key={line._id}>
                <p className="flex flex-wrap items-baseline gap-x-2 text-xs">
                  <span className="font-semibold text-blue-300">
                    {line.speakerName || "Participant"}
                  </span>
                  {line.spokenAt ? (
                    <span className="text-slate-500">
                      {new Date(line.spokenAt).toLocaleTimeString([], {
                        hour: "2-digit",
                        minute: "2-digit",
                      })}
                    </span>
                  ) : null}
                </p>
                <p className="mt-0.5 break-words text-sm leading-6 text-slate-100">
                  {line.text}
                </p>
              </div>
            ))}

            {interim ? (
              <p className="break-words text-sm italic leading-6 text-slate-400">
                {interim}...
              </p>
            ) : null}
          </div>
        )}
      </div>

      <div className="flex shrink-0 flex-wrap items-center gap-2">
        {running ? (
          <button
            type="button"
            onClick={stopRecognition}
            className="flex items-center gap-2 rounded-lg bg-red-600 px-4 py-2 text-xs font-semibold text-white transition hover:bg-red-500"
          >
            <Square className="h-3.5 w-3.5" />
            Stop
          </button>
        ) : (
          <button
            type="button"
            disabled={!supported}
            onClick={startRecognition}
            className="flex items-center gap-2 rounded-lg bg-blue-600 px-4 py-2 text-xs font-semibold text-white transition hover:bg-blue-500 disabled:opacity-50"
          >
            <Mic className="h-3.5 w-3.5" />
            Start transcript
          </button>
        )}

        <select
          value={language}
          onChange={(event) => handleLanguageChange(event.target.value)}
          className="rounded-lg border border-white/10 bg-[#0B1220] px-2 py-2 text-xs text-slate-200 outline-none"
          title="Boli ki language"
        >
          <option value="hi-IN">Hindi + English</option>
          <option value="en-IN">English (India)</option>
        </select>

        <button
          type="button"
          disabled={lines.length === 0}
          onClick={handleCopy}
          className="flex items-center gap-1.5 rounded-lg border border-white/10 bg-white/5 px-3 py-2 text-xs font-medium text-slate-200 transition hover:bg-white/10 disabled:opacity-50"
        >
          {copied ? (
            <Check className="h-3.5 w-3.5 text-emerald-400" />
          ) : (
            <Copy className="h-3.5 w-3.5" />
          )}
          {copied ? "Copied" : "Copy"}
        </button>

        <span className="ml-auto flex items-center gap-1.5 text-xs text-slate-400">
          {running ? (
            <>
              <span className="h-2 w-2 animate-pulse rounded-full bg-red-500" />
              Sun raha hai...
            </>
          ) : pendingCount > 0 ? (
            "Save ho raha hai..."
          ) : lines.length > 0 ? (
            <>
              <Check className="h-3.5 w-3.5 text-emerald-400" />
              Auto-save on hai
            </>
          ) : null}
        </span>
      </div>
    </div>
  );
}
