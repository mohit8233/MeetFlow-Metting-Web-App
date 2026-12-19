
"use client";

import { useEffect, useState, Suspense } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { motion } from "framer-motion";
import {
  Video,
  Lock,
  Eye,
  EyeOff,
  ArrowRight,
  CheckCircle2,
  ShieldCheck,
  Loader2,
  AlertCircle,
} from "lucide-react";
import authService from "@/services/authService";
import useAuthStore from "@/store/authStore";

function ResetPasswordForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const token = searchParams.get("token");

  const isAuthenticated = useAuthStore(
    (state) => state.isAuthenticated
  );
  const isInitialized = useAuthStore(
    (state) => state.isInitialized
  );

  const [showPassword, setShowPassword] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [error, setError] = useState("");
  const [success, setSuccess] = useState(false);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (isInitialized && isAuthenticated) {
      router.replace("/dashboard");
    }
  }, [isInitialized, isAuthenticated, router]);

  const handleSubmit = async (e) => {
    e.preventDefault();

    if (loading) return;

    setError("");

    if (!token) {
      setError("Reset link is invalid or missing. Please request a new link.");
      return;
    }

    if (password.length < 8) {
      setError("Password must be at least 8 characters.");
      return;
    }

    if (password !== confirmPassword) {
      setError("Passwords do not match.");
      return;
    }

    try {
      setLoading(true);

      await authService.resetPassword(token, password);

      setSuccess(true);
    } catch (err) {
      const message =
        err?.response?.data?.message ||
        err?.response?.data?.error ||
        "Unable to reset password. Your link may have expired.";

      setError(message);
    } finally {
      setLoading(false);
    }
  };

  if (!isInitialized || isAuthenticated) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-white">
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
    <main className="flex min-h-screen items-center justify-center bg-white px-6 py-12 text-[#101522]">
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.5 }}
        className="w-full max-w-md"
      >
        <Link href="/" className="mb-12 flex w-fit items-center gap-3">
          <div className="rounded-xl bg-[#142B55] p-2.5 text-white">
            <Video size={24} />
          </div>
          <span className="text-2xl font-bold">MeetFlow</span>
        </Link>

        <div className="mb-8 flex h-16 w-16 items-center justify-center rounded-2xl bg-[#142B55]/10 text-[#142B55]">
          <ShieldCheck size={30} />
        </div>

        {success ? (
          <div className="rounded-2xl border border-gray-200 bg-gray-50 p-6">
            <CheckCircle2 size={40} className="mb-4 text-green-600" />

            <h1 className="text-2xl font-bold">
              Password updated!
            </h1>

            <p className="mt-3 text-sm leading-6 text-gray-600">
              Your password has been updated successfully.
              You can now sign in with your new password.
            </p>

            <Link
              href="/login"
              className="mt-6 flex h-14 w-full items-center justify-center gap-2 rounded-xl bg-[#142B55] font-bold text-white transition hover:bg-[#203D70]"
            >
              Go to sign in <ArrowRight size={19} />
            </Link>
          </div>
        ) : (
          <>
            <p className="mb-3 text-sm font-bold uppercase tracking-[0.2em] text-[#315A9B]">
              Secure your account
            </p>

            <h1 className="text-4xl font-bold tracking-tight">
              Reset password
            </h1>

            <p className="mt-4 text-base leading-7 text-gray-500">
              Create a new password for your MeetFlow account.
            </p>

            {!token && (
              <div className="mt-6 flex items-start gap-3 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">
                <AlertCircle size={19} className="mt-0.5 shrink-0" />
                <span>
                  Reset token is missing. Please request a new password reset
                  link.
                </span>
              </div>
            )}

            {error && token && (
              <div
                role="alert"
                className="mt-6 flex items-start gap-3 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700"
              >
                <AlertCircle size={19} className="mt-0.5 shrink-0" />
                <span>{error}</span>
              </div>
            )}

            <form onSubmit={handleSubmit} className="mt-9 space-y-5">
              <div>
                <label className="mb-2 block text-sm font-semibold">
                  New password
                </label>

                <div className="flex h-14 items-center gap-3 rounded-xl border border-gray-300 px-4 focus-within:border-[#315A9B] focus-within:ring-2 focus-within:ring-blue-100">
                  <Lock size={20} className="shrink-0 text-gray-500" />

                  <input
                    type={showPassword ? "text" : "password"}
                    value={password}
                    onChange={(e) => {
                      setPassword(e.target.value);
                      setError("");
                    }}
                    placeholder="Enter new password"
                    minLength={8}
                    required
                    autoComplete="new-password"
                    disabled={loading || !token}
                    className="h-full w-full bg-transparent text-base outline-none placeholder:text-gray-400 disabled:opacity-60"
                  />

                  <button
                    type="button"
                    onClick={() => setShowPassword(!showPassword)}
                    className="shrink-0 text-gray-500"
                    aria-label="Toggle password visibility"
                    disabled={loading}
                  >
                    {showPassword ? <EyeOff size={20} /> : <Eye size={20} />}
                  </button>
                </div>
              </div>

              <div>
                <label className="mb-2 block text-sm font-semibold">
                  Confirm new password
                </label>

                <div className="flex h-14 items-center gap-3 rounded-xl border border-gray-300 px-4 focus-within:border-[#315A9B] focus-within:ring-2 focus-within:ring-blue-100">
                  <Lock size={20} className="shrink-0 text-gray-500" />

                  <input
                    type={showConfirm ? "text" : "password"}
                    value={confirmPassword}
                    onChange={(e) => {
                      setConfirmPassword(e.target.value);
                      setError("");
                    }}
                    placeholder="Confirm new password"
                    required
                    autoComplete="new-password"
                    disabled={loading || !token}
                    className="h-full w-full bg-transparent text-base outline-none placeholder:text-gray-400 disabled:opacity-60"
                  />

                  <button
                    type="button"
                    onClick={() => setShowConfirm(!showConfirm)}
                    className="shrink-0 text-gray-500"
                    aria-label="Toggle confirm password visibility"
                    disabled={loading}
                  >
                    {showConfirm ? <EyeOff size={20} /> : <Eye size={20} />}
                  </button>
                </div>
              </div>

              <button
                type="submit"
                disabled={loading || !token}
                className="flex h-14 w-full items-center justify-center gap-3 rounded-xl bg-[#142B55] px-5 font-bold text-white shadow-lg shadow-[#142B55]/20 transition hover:bg-[#203D70] active:scale-[0.99] disabled:cursor-not-allowed disabled:opacity-60"
              >
                {loading ? (
                  <>
                    <Loader2 size={20} className="animate-spin" />
                    Updating password...
                  </>
                ) : (
                  <>
                    Update password
                    <ArrowRight size={20} />
                  </>
                )}
              </button>
            </form>
          </>
        )}

        <Link
          href="/login"
          className="mt-9 inline-flex items-center gap-2 text-sm font-semibold text-[#315A9B] hover:underline"
        >
          Back to sign in
        </Link>
      </motion.div>
    </main>
  );
}

export default function ResetPasswordPage() {
  return (
    <Suspense
      fallback={
        <div className="flex min-h-screen items-center justify-center">
          <Loader2 className="animate-spin text-[#142B55]" size={32} />
        </div>
      }
    >
      <ResetPasswordForm />
    </Suspense>
  );
}
