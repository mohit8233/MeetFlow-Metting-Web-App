
"use client";

import { useEffect, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense } from "react";
import Link from "next/link";
import { motion } from "framer-motion";
import {
  Video,
  ArrowLeft,
  ArrowRight,
  ShieldCheck,
  Users,
  Loader2,
  AlertCircle,
  Link2,
} from "lucide-react";

import meetingService from "@/services/meetingService";

function JoinMeetingPageContent() {
  const router = useRouter();
  const searchParams = useSearchParams();

  const [meetingCode, setMeetingCode] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  // Read meeting code from shared URL query.
  useEffect(() => {
    const code = searchParams.get("code");

    if (code) {
      setMeetingCode(
        code.trim().toUpperCase().replace(/[^A-Z0-9-]/g, "")
      );
    }
  }, [searchParams]);

  const handleJoin = async (e) => {
    e.preventDefault();

    if (loading) return;

    const code = meetingCode.trim().toUpperCase();

    if (!code) {
      setError("Please enter a meeting code.");
      return;
    }

    setLoading(true);
    setError("");

    try {
      const response = await meetingService.joinMeeting(code);

      const meetingId =
        response?.meeting?._id ||
        response?.meeting?.id;

      if (!response?.success || !meetingId) {
        throw new Error(
          response?.message || "Unable to join meeting."
        );
      }

      router.push(`/meeting/${meetingId}`);
    } catch (err) {
      setError(
        err.response?.data?.message ||
          err.message ||
          "Unable to join meeting. Please try again."
      );

      setLoading(false);
    }
  };

  const handleCodeChange = (e) => {
    const value = e.target.value
      .toUpperCase()
      .replace(/[^A-Z0-9-]/g, "")
      .slice(0, 30);

    setMeetingCode(value);
    setError("");
  };

  return (
    <div className="min-h-screen bg-white text-[#101522]">
      {/* Navbar */}
      <header className="flex h-20 items-center justify-between border-b border-gray-100 px-5 sm:px-10">
        <Link href="/" className="flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#142B55] text-white">
            <Video size={21} />
          </div>

          <span className="text-xl font-extrabold tracking-tight">
            MeetFlow
          </span>
        </Link>

        <Link
          href="/dashboard"
          className="flex items-center gap-2 text-sm font-semibold text-gray-500 transition hover:text-[#142B55]"
        >
          <ArrowLeft size={16} />
          Dashboard
        </Link>
      </header>

      {/* Main */}
      <main className="flex min-h-[calc(100vh-80px)] items-center justify-center overflow-hidden px-5 py-12">
        <div className="grid w-full max-w-5xl items-center gap-12 lg:grid-cols-2">
          {/* Left section */}
          <motion.div
            initial={{ opacity: 0, x: -25 }}
            animate={{ opacity: 1, x: 0 }}
            transition={{ duration: 0.6 }}
            className="hidden lg:block"
          >
            <div className="inline-flex items-center gap-2 rounded-full bg-blue-50 px-4 py-2 text-xs font-bold text-[#315A9B]">
              <ShieldCheck size={15} />
              SECURE VIDEO MEETINGS
            </div>

            <h1 className="mt-7 text-5xl font-extrabold leading-[1.15] tracking-tight">
              One code.
              <br />
              <span className="text-[#315A9B]">
                Everyone connected.
              </span>
            </h1>

            <p className="mt-6 max-w-md text-base leading-7 text-gray-500">
              Join your team, friends or colleagues in a
              secure video meeting. Enter the meeting code
              or open an invitation link to get connected.
            </p>

            <div className="mt-10 flex items-center gap-4 rounded-2xl border border-gray-100 bg-gray-50 p-5">
              <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-[#142B55] text-white">
                <Users size={23} />
              </div>

              <div>
                <p className="text-sm font-bold">
                  Meet from anywhere
                </p>
                <p className="mt-1 text-xs text-gray-500">
                  Connect with your people in real time.
                </p>
              </div>
            </div>
          </motion.div>

          {/* Join form */}
          <motion.div
            initial={{ opacity: 0, y: 25 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.6 }}
            className="mx-auto w-full max-w-md"
          >
            <div className="mb-8 text-center lg:text-left">
              <div className="mx-auto mb-5 flex h-14 w-14 items-center justify-center rounded-2xl bg-[#142B55] text-white shadow-xl shadow-blue-950/15 lg:mx-0">
                <Video size={26} />
              </div>

              <h2 className="text-3xl font-extrabold tracking-tight">
                Join a meeting
              </h2>

              <p className="mt-3 text-sm leading-6 text-gray-500">
                Enter the meeting code or use the invitation
                link shared with you.
              </p>
            </div>

            <form
              onSubmit={handleJoin}
              className="rounded-3xl border border-gray-100 bg-white p-6 shadow-[0_20px_70px_rgba(20,43,85,0.09)] sm:p-8"
            >
              <label
                htmlFor="meetingCode"
                className="mb-3 block text-sm font-bold"
              >
                Meeting code
              </label>

              <input
                id="meetingCode"
                type="text"
                value={meetingCode}
                onChange={handleCodeChange}
                placeholder="Example: MF-823-491"
                autoComplete="off"
                maxLength={30}
                className="w-full rounded-xl border border-gray-200 bg-gray-50 px-4 py-4 text-base font-bold uppercase tracking-wider text-[#142B55] outline-none transition placeholder:text-sm placeholder:font-normal placeholder:tracking-normal placeholder:text-gray-400 focus:border-[#315A9B] focus:bg-white focus:ring-4 focus:ring-blue-50"
              />

              {error && (
                <div className="mt-4 flex items-start gap-2 rounded-xl border border-red-100 bg-red-50 p-3 text-sm text-red-600">
                  <AlertCircle
                    size={17}
                    className="mt-0.5 shrink-0"
                  />
                  <p>{error}</p>
                </div>
              )}

              <button
                type="submit"
                disabled={loading || !meetingCode.trim()}
                className="mt-6 flex w-full items-center justify-center gap-2 rounded-xl bg-[#142B55] py-4 text-sm font-bold text-white shadow-lg shadow-blue-950/15 transition hover:bg-[#203D70] disabled:cursor-not-allowed disabled:opacity-50"
              >
                {loading ? (
                  <>
                    <Loader2
                      size={18}
                      className="animate-spin"
                    />
                    Joining meeting...
                  </>
                ) : (
                  <>
                    Join meeting
                    <ArrowRight size={18} />
                  </>
                )}
              </button>

              <div className="mt-6 flex items-center justify-center gap-2 text-xs text-gray-400">
                <ShieldCheck size={15} />
                Your meeting connection is protected.
              </div>
            </form>

            <div className="mt-6 flex items-center justify-center gap-2 text-xs text-gray-400">
              <Link2 size={14} />
              Invitation links can also be opened directly.
            </div>

            <p className="mt-5 text-center text-sm text-gray-500">
              Want to create your own meeting?{" "}
              <Link
                href="/dashboard"
                className="font-bold text-[#315A9B] hover:underline"
              >
                Go to dashboard
              </Link>
            </p>
          </motion.div>
        </div>
      </main>
    </div>
  );
}


export default function JoinMeetingPage() {
  return (
    <Suspense
      fallback={
        <div className="flex min-h-screen items-center justify-center">
          Loading meeting...
        </div>
      }
    >
      <JoinMeetingPageContent />
    </Suspense>
  );
}


