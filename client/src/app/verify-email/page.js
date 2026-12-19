
"use client";

import { Suspense, useEffect, useState, useRef } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { motion } from "framer-motion";
import {
  Video,
  MailCheck,
  ArrowLeft,
  ArrowRight,
  ShieldCheck,
  CheckCircle2,
  Loader2,
  XCircle,
} from "lucide-react";
import authService from "@/services/authService";
import useAuthStore from "@/store/authStore";

function VerifyEmailContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const token = searchParams.get("token");

  const isAuthenticated = useAuthStore(
    (state) => state.isAuthenticated
  );
  const isInitialized = useAuthStore(
    (state) => state.isInitialized
  );

  const verificationStarted = useRef(false);

  const [status, setStatus] = useState("loading");
  const [message, setMessage] = useState(
    "Verifying your email address..."
  );

  useEffect(() => {
    if (isInitialized && isAuthenticated) {
      router.replace("/dashboard");
    }
  }, [isInitialized, isAuthenticated, router]);

  useEffect(() => {
    if (!isInitialized || isAuthenticated) return;

    if (!token) {
      setStatus("error");
      setMessage("Verification link is missing or invalid.");
      return;
    }

    if (verificationStarted.current) return;

    verificationStarted.current = true;

    let active = true;

    const verify = async () => {
      try {
        const response = await authService.verifyEmail(token);

        if (!active) return;

        setStatus("success");
        setMessage(
          response?.message ||
            "Your email has been verified successfully."
        );
      } catch (error) {
        if (!active) return;

        setStatus("error");
        setMessage(
          error.response?.data?.message ||
            "This verification link is invalid or has expired. Please try again."
        );
      }
    };

    verify();

    return () => {
      active = false;
    };
  }, [token, isInitialized, isAuthenticated]);

  if (!isInitialized || isAuthenticated) {
    return (
      <main className="flex min-h-screen items-center justify-center bg-[#F5F7FB]">
        <Loader2 className="animate-spin text-[#142B55]" size={32} />
      </main>
    );
  }

  return (
    <main className="relative flex min-h-screen items-center justify-center overflow-hidden bg-[#F5F7FB] px-5 py-12 text-[#101522]">
      <div className="pointer-events-none absolute -left-40 -top-40 h-96 w-96 rounded-full bg-blue-200/40 blur-3xl" />
      <div className="pointer-events-none absolute -bottom-40 -right-40 h-96 w-96 rounded-full bg-indigo-200/40 blur-3xl" />

      <motion.div
        initial={{ opacity: 0, y: 25 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.5 }}
        className="relative z-10 w-full max-w-md"
      >
        <Link href="/" className="mb-8 flex items-center justify-center gap-3">
          <div className="rounded-xl bg-[#142B55] p-3 text-white shadow-lg">
            <Video size={25} />
          </div>
          <span className="text-2xl font-bold">MeetFlow</span>
        </Link>

        <div className="rounded-3xl border border-gray-200 bg-white p-7 shadow-xl shadow-[#142B55]/5 sm:p-10">
          <div className="mb-7 flex h-16 w-16 items-center justify-center rounded-2xl bg-[#142B55]/10 text-[#142B55]">
            {status === "loading" ? (
              <MailCheck size={30} />
            ) : status === "success" ? (
              <CheckCircle2 size={32} className="text-green-600" />
            ) : (
              <XCircle size={32} className="text-red-500" />
            )}
          </div>

          <p className="mb-3 text-xs font-bold uppercase tracking-[0.2em] text-[#315A9B]">
            Email verification
          </p>

          <h1 className="text-3xl font-bold tracking-tight sm:text-4xl">
            {status === "loading"
              ? "Verifying email"
              : status === "success"
              ? "Email verified!"
              : "Verification failed"}
          </h1>

          <p className="mt-4 text-sm leading-7 text-gray-500">
            {message}
          </p>

          {status === "loading" && (
            <div className="mt-8 flex items-center justify-center gap-3 rounded-xl bg-[#142B55]/5 py-4 text-sm font-semibold text-[#142B55]">
              <Loader2 size={20} className="animate-spin" />
              Please wait...
            </div>
          )}

          {status === "success" && (
            <Link
              href="/login"
              className="mt-8 flex h-14 w-full items-center justify-center gap-2 rounded-xl bg-[#142B55] font-bold text-white transition hover:bg-[#203D70]"
            >
              Continue to sign in <ArrowRight size={19} />
            </Link>
          )}

          {status === "error" && (
            <Link
              href="/login"
              className="mt-8 flex h-14 w-full items-center justify-center gap-2 rounded-xl bg-[#142B55] font-bold text-white transition hover:bg-[#203D70]"
            >
              Go to sign in <ArrowRight size={19} />
            </Link>
          )}

          <div className="mt-7 flex items-center justify-center gap-2 text-xs text-gray-400">
            <ShieldCheck size={16} />
            Your verification is secure.
          </div>

          <div className="mt-8 border-t border-gray-100 pt-6">
            <Link
              href="/"
              className="flex items-center justify-center gap-2 text-sm font-bold text-[#315A9B] hover:text-[#142B55]"
            >
              <ArrowLeft size={18} />
              Back to home
            </Link>
          </div>
        </div>

        <p className="mt-7 text-center text-xs text-gray-400">
          © 2026 MeetFlow. All rights reserved.
        </p>
      </motion.div>
    </main>
  );
}

export default function VerifyEmailPage() {
  return (
    <Suspense
      fallback={
        <main className="flex min-h-screen items-center justify-center bg-[#F5F7FB]">
          <Loader2 className="animate-spin text-[#142B55]" size={32} />
        </main>
      }
    >
      <VerifyEmailContent />
    </Suspense>
  );
}
