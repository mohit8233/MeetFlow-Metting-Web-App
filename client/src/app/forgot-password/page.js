
"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { motion } from "framer-motion";
import {
  Video,
  Mail,
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  LockKeyhole,
  ShieldCheck,
  Loader2,
  AlertCircle,
} from "lucide-react";
import authService from "@/services/authService";
import useAuthStore from "@/store/authStore";

export default function ForgotPasswordPage() {
  const router = useRouter();

  const isAuthenticated = useAuthStore(
    (state) => state.isAuthenticated
  );
  const isInitialized = useAuthStore(
    (state) => state.isInitialized
  );

  const [email, setEmail] = useState("");
  const [submitted, setSubmitted] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    if (isInitialized && isAuthenticated) {
      router.replace("/dashboard");
    }
  }, [isInitialized, isAuthenticated, router]);

  const handleSubmit = async (e) => {
    e.preventDefault();

    if (loading) return;

    setError("");
    setLoading(true);

    try {
      await authService.forgotPassword(email.trim().toLowerCase());
      setSubmitted(true);
    } catch (err) {
      const message =
        err?.response?.data?.message ||
        err?.response?.data?.error ||
        "Unable to process your request. Please try again.";

      setError(message);
    } finally {
      setLoading(false);
    }
  };

  if (!isInitialized || isAuthenticated) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#F5F7FB]">
        <div className="text-center">
          <Loader2
            size={34}
            className="mx-auto animate-spin text-[#142B55]"
          />
          <p className="mt-4 text-sm font-semibold text-gray-500">
            Loading MeetFlow...
          </p>
        </div>
      </div>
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
          <div className="rounded-xl bg-[#142B55] p-3 text-white shadow-lg shadow-blue-950/20">
            <Video size={25} />
          </div>
          <span className="text-2xl font-bold tracking-tight text-[#101522]">
            MeetFlow
          </span>
        </Link>

        <div className="rounded-3xl border border-gray-200 bg-white p-7 shadow-xl shadow-[#142B55]/5 sm:p-10">
          {!submitted ? (
            <>
              <div className="mb-7 flex h-16 w-16 items-center justify-center rounded-2xl bg-[#142B55]/10 text-[#142B55]">
                <LockKeyhole size={30} />
              </div>

              <p className="mb-3 text-xs font-bold uppercase tracking-[0.2em] text-[#315A9B]">
                Account recovery
              </p>

              <h1 className="text-3xl font-bold tracking-tight sm:text-4xl">
                Forgot password?
              </h1>

              <p className="mt-4 text-sm leading-7 text-gray-500">
                Don't worry! It happens. Enter the email address associated
                with your account and we'll send you instructions to reset
                your password.
              </p>

              {error && (
                <div
                  role="alert"
                  className="mt-6 flex items-start gap-3 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700"
                >
                  <AlertCircle size={19} className="mt-0.5 shrink-0" />
                  <span>{error}</span>
                </div>
              )}

              <form onSubmit={handleSubmit} className="mt-8 space-y-6">
                <div>
                  <label className="mb-2 block text-sm font-semibold text-[#101522]">
                    Email address
                  </label>

                  <div className="flex h-14 items-center gap-3 rounded-xl border border-gray-300 bg-white px-4 transition focus-within:border-[#315A9B] focus-within:ring-2 focus-within:ring-blue-100">
                    <Mail size={20} className="shrink-0 text-gray-500" />

                    <input
                      type="email"
                      value={email}
                      onChange={(e) => {
                        setEmail(e.target.value);
                        setError("");
                      }}
                      placeholder="Enter your registered email"
                      required
                      autoComplete="email"
                      disabled={loading}
                      className="h-full w-full bg-transparent text-sm text-[#101522] outline-none placeholder:text-gray-400 disabled:opacity-60"
                    />
                  </div>
                </div>

                <button
                  type="submit"
                  disabled={loading}
                  className="flex h-14 w-full items-center justify-center gap-3 rounded-xl bg-[#142B55] px-5 text-base font-bold text-white shadow-lg shadow-[#142B55]/20 transition hover:bg-[#203D70] active:scale-[0.99] disabled:cursor-not-allowed disabled:opacity-70"
                >
                  {loading ? (
                    <>
                      <Loader2 size={20} className="animate-spin" />
                      Sending...
                    </>
                  ) : (
                    <>
                      Send reset link
                      <ArrowRight size={20} />
                    </>
                  )}
                </button>
              </form>

              <div className="mt-7 flex items-center justify-center gap-2 text-xs text-gray-400">
                <ShieldCheck size={16} />
                Your account security matters to us.
              </div>
            </>
          ) : (
            <div className="py-5 text-center">
              <div className="mx-auto mb-6 flex h-20 w-20 items-center justify-center rounded-full bg-green-50 text-green-600">
                <CheckCircle2 size={42} />
              </div>

              <h1 className="text-3xl font-bold">Check your inbox</h1>

              <p className="mt-4 text-sm leading-7 text-gray-500">
                If an account exists for <strong>{email}</strong>, reset
                instructions will be sent to that email address.
              </p>

              <p className="mt-3 text-sm text-gray-500">
                Open the reset link in your email to create a new password.
              </p>

              <button
                type="button"
                onClick={() => {
                  setSubmitted(false);
                  setError("");
                }}
                className="mt-7 w-full rounded-xl border-2 border-[#142B55] bg-white px-5 py-4 font-bold text-[#142B55] transition hover:bg-[#142B55] hover:text-white"
              >
                Try another email
              </button>
            </div>
          )}

          <div className="mt-8 border-t border-gray-100 pt-6">
            <Link
              href="/login"
              className="flex items-center justify-center gap-2 text-sm font-bold text-[#315A9B] transition hover:text-[#142B55]"
            >
              <ArrowLeft size={18} />
              Back to sign in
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
