
"use client";
import BrandMark from "@/components/ui/BrandMark";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { motion } from "framer-motion";
import {
  Mail,
  Lock,
  Eye,
  EyeOff,
  ArrowRight,
  ShieldCheck,
  Users,
  Zap,
  Loader2,
  AlertCircle,
} from "lucide-react";
import useAuthStore from "@/store/authStore";

export default function LoginPage() {
  const router = useRouter();

  const login = useAuthStore((state) => state.login);
  const isLoading = useAuthStore((state) => state.isLoading);
  const storeError = useAuthStore((state) => state.error);
  const clearError = useAuthStore((state) => state.clearError);

  const isAuthenticated = useAuthStore(
    (state) => state.isAuthenticated
  );

  const isInitialized = useAuthStore(
    (state) => state.isInitialized
  );

  const [showPassword, setShowPassword] = useState(false);

  const [form, setForm] = useState({
    email: "",
    password: "",
  });

  const [error, setError] = useState("");

  // Redirect already logged-in users
  useEffect(() => {
    if (isInitialized && isAuthenticated) {
      router.replace("/dashboard");
    }
  }, [isInitialized, isAuthenticated, router]);

  const handleChange = (e) => {
    setForm((prev) => ({
      ...prev,
      [e.target.name]: e.target.value,
    }));

    setError("");

    if (storeError) {
      clearError();
    }
  };

  // Login handler
  const handleSubmit = async (e) => {
    e.preventDefault();
    setError("");

    try {
      await login({
        email: form.email.trim().toLowerCase(),
        password: form.password,
      });

      router.replace("/dashboard");
    } catch (err) {
      const status = err?.response?.status;

      const message =
        err?.response?.data?.message ||
        err?.response?.data?.error ||
        err?.message;

      if (status === 403) {
        setError(
          message || "Please verify your email before signing in."
        );
      } else if (status === 401) {
        setError(
          "Incorrect email or password. Please try again."
        );
      } else if (!err?.response) {
        setError(
          "Unable to connect to the server. Please check your connection."
        );
      } else {
        setError(message || "Login failed. Please try again.");
      }
    }
  };

  // Wait for authentication initialization
if (isAuthenticated) {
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
    <main className="grid min-h-screen bg-white text-[#101522] lg:grid-cols-2">

      {/* Left Side */}
      <section className="relative hidden min-h-screen flex-col justify-between overflow-hidden bg-[#101B32] p-12 text-white lg:flex xl:p-16">

        <div className="absolute -right-32 top-20 h-96 w-96 rounded-full bg-blue-500/20 blur-3xl" />
        <div className="absolute -bottom-32 -left-20 h-96 w-96 rounded-full bg-[#315A9B]/30 blur-3xl" />

        <Link
          href="/"
          className="relative z-10 flex w-fit items-center gap-3"
        >
          <div className="rounded-xl bg-white p-2.5 text-[#142B55]">
            <BrandMark size={25} />
          </div>
          <span className="text-2xl font-bold">MeetFlow</span>
        </Link>

        <motion.div
          initial={{ opacity: 0, y: 25 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.7 }}
          className="relative z-10 max-w-lg"
        >
          <div className="mb-6 inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/10 px-4 py-2 text-sm text-blue-100">
            <Zap size={15} />
            Meetings made simple
          </div>

          <h1 className="text-5xl font-bold leading-tight xl:text-6xl">
            Connect.
            <br />
            Collaborate.
            <br />
            <span className="text-blue-300">
              Create together.
            </span>
          </h1>

          <p className="mt-6 max-w-md text-lg leading-8 text-slate-300">
            Great ideas deserve great conversations. Meet your team,
            share your thoughts and get things done with MeetFlow.
          </p>

          <div className="mt-10 flex flex-wrap gap-6">

            <div className="flex items-center gap-3">
              <div className="rounded-xl bg-white/10 p-3">
                <Users size={22} className="text-blue-300" />
              </div>
              <div>
                <p className="font-semibold">Stay connected</p>
                <p className="text-sm text-slate-400">
                  Anywhere, anytime
                </p>
              </div>
            </div>

            <div className="flex items-center gap-3">
              <div className="rounded-xl bg-white/10 p-3">
                <ShieldCheck size={22} className="text-blue-300" />
              </div>
              <div>
                <p className="font-semibold">Private meetings</p>
                <p className="text-sm text-slate-400">
                  Built for your team
                </p>
              </div>
            </div>

          </div>
        </motion.div>

        <p className="relative z-10 text-sm text-slate-400">
          Â© 2026 MeetFlow. All rights reserved.
        </p>
      </section>

      {/* Right Side */}
      <section className="flex min-h-screen items-center justify-center px-6 py-12 sm:px-12">

        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5 }}
          className="w-full max-w-md"
        >

          {/* Mobile Logo */}
          <Link
            href="/"
            className="mb-10 flex w-fit items-center gap-3 lg:hidden"
          >
            <div className="rounded-xl bg-[#142B55] p-2.5 text-white">
              <BrandMark size={23} />
            </div>
            <span className="text-2xl font-bold">MeetFlow</span>
          </Link>

          <div className="mb-9">
            <p className="mb-3 text-sm font-bold uppercase tracking-[0.2em] text-[#315A9B]">
              Welcome back
            </p>

            <h2 className="text-4xl font-bold tracking-tight">
              Sign in to MeetFlow
            </h2>

            <p className="mt-3 text-base text-gray-500">
              Enter your details to continue your conversations.
            </p>
          </div>

          {/* Error Message */}
          {error && (
            <div
              role="alert"
              className="mb-5 flex items-start gap-3 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700"
            >
              <AlertCircle
                size={19}
                className="mt-0.5 shrink-0"
              />
              <span>{error}</span>
            </div>
          )}

          {/* Login Form */}
          <form onSubmit={handleSubmit} className="space-y-6">

            {/* Email */}
            <div>
              <label className="mb-2 block text-sm font-semibold text-[#101522]">
                Email address
              </label>

              <div className="flex h-14 items-center gap-3 rounded-xl border border-gray-300 bg-white px-4 transition focus-within:border-[#315A9B] focus-within:ring-2 focus-within:ring-blue-100">

                <Mail
                  size={20}
                  className="shrink-0 text-gray-500"
                />

                <input
                  type="email"
                  name="email"
                  value={form.email}
                  onChange={handleChange}
                  placeholder="you@example.com"
                  required
                  autoComplete="email"
                  disabled={isLoading}
                  className="h-full w-full bg-transparent text-base text-[#101522] outline-none placeholder:text-gray-400 disabled:opacity-60"
                />
              </div>
            </div>

            {/* Password */}
            <div>
              <div className="mb-2 flex items-center justify-between gap-3">
                <label className="text-sm font-semibold text-[#101522]">
                  Password
                </label>

                <Link
                  href="/forgot-password"
                  className="text-sm font-semibold text-[#315A9B] hover:underline"
                >
                  Forgot password?
                </Link>
              </div>

              <div className="flex h-14 items-center gap-3 rounded-xl border border-gray-300 bg-white px-4 transition focus-within:border-[#315A9B] focus-within:ring-2 focus-within:ring-blue-100">

                <Lock
                  size={20}
                  className="shrink-0 text-gray-500"
                />

                <input
                  type={showPassword ? "text" : "password"}
                  name="password"
                  value={form.password}
                  onChange={handleChange}
                  placeholder="Enter your password"
                  required
                  autoComplete="current-password"
                  disabled={isLoading}
                  className="h-full w-full bg-transparent text-base text-[#101522] outline-none placeholder:text-gray-400 disabled:opacity-60"
                />

                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  className="shrink-0 rounded-lg p-1 text-gray-500 transition hover:bg-gray-100 hover:text-[#142B55]"
                  aria-label={
                    showPassword ? "Hide password" : "Show password"
                  }
                  disabled={isLoading}
                >
                  {showPassword ? (
                    <EyeOff size={20} />
                  ) : (
                    <Eye size={20} />
                  )}
                </button>
              </div>
            </div>

            {/* Sign In Button */}
            <button
              type="submit"
              disabled={isLoading}
              className="flex h-14 w-full items-center justify-center gap-3 rounded-xl bg-[#142B55] px-5 text-base font-bold text-white shadow-lg shadow-[#142B55]/20 transition hover:bg-[#203D70] active:scale-[0.99] disabled:cursor-not-allowed disabled:opacity-70"
            >
              {isLoading ? (
                <>
                  <Loader2 size={20} className="animate-spin" />
                  Signing in...
                </>
              ) : (
                <>
                  Sign in
                  <ArrowRight size={20} />
                </>
              )}
            </button>
          </form>

          {/* Register Link */}
          <div className="my-8 flex items-center gap-4">
            <div className="h-px flex-1 bg-gray-200" />
            <span className="text-xs font-medium uppercase tracking-wider text-gray-400">
              New to MeetFlow?
            </span>
            <div className="h-px flex-1 bg-gray-200" />
          </div>

          <Link
            href="/register"
            className="flex h-14 w-full items-center justify-center rounded-xl border-2 border-[#142B55] bg-white px-5 text-base font-bold text-[#142B55] transition hover:bg-[#142B55] hover:text-white"
          >
            Create an account
          </Link>

          <p className="mt-8 text-center text-xs leading-6 text-gray-400">
            Secure access to your meetings and conversations.
          </p>

        </motion.div>
      </section>
    </main>
  );
}



