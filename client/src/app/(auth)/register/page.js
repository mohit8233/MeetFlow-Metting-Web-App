
"use client";
import BrandMark from "@/components/ui/BrandMark";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { motion } from "framer-motion";
import {
  User,
  Mail,
  Lock,
  Eye,
  EyeOff,
  ArrowRight,
  CheckCircle2,
  Sparkles,
  Loader2,
  AlertCircle,
} from "lucide-react";
import useAuthStore from "@/store/authStore";

export default function RegisterPage() {
  const router = useRouter();

  const register = useAuthStore((state) => state.register);
  const isLoading = useAuthStore((state) => state.isLoading);
  const isAuthenticated = useAuthStore(
    (state) => state.isAuthenticated
  );
  const isInitialized = useAuthStore(
    (state) => state.isInitialized
  );

  const [showPassword, setShowPassword] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState(false);

  const [form, setForm] = useState({
    name: "",
    email: "",
    password: "",
    confirmPassword: "",
  });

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
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError("");

    if (form.password.length < 8) {
      setError("Password must be at least 8 characters long.");
      return;
    }

    if (form.password !== form.confirmPassword) {
      setError("Passwords do not match.");
      return;
    }

    try {
      await register({
        name: form.name.trim(),
        email: form.email.trim().toLowerCase(),
        password: form.password,
      });

      setSuccess(true);
    } catch (err) {
      const status = err?.response?.status;

      const message =
        err?.response?.data?.message ||
        err?.response?.data?.error ||
        err?.message;

      if (status === 409) {
        setError("This email is already registered. Please sign in.");
      } else if (!err?.response) {
        setError("Unable to connect to the server. Please try again.");
      } else {
        setError(message || "Registration failed. Please try again.");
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
    <main className="min-h-screen bg-white text-[#101522] lg:grid lg:grid-cols-2">

      {/* Left Panel */}
      <section className="relative hidden min-h-screen overflow-hidden bg-[#101B32] p-12 text-white lg:flex lg:flex-col lg:justify-between xl:p-16">
        <div className="absolute -right-32 top-20 h-96 w-96 rounded-full bg-[#315A9B]/30 blur-3xl" />
        <div className="absolute -bottom-32 -left-20 h-96 w-96 rounded-full bg-blue-500/20 blur-3xl" />

        <Link href="/" className="relative z-10 flex items-center gap-3">
          <div className="rounded-xl bg-white p-2.5 text-[#142B55]">
            <BrandMark size={25} />
          </div>
          <span className="text-2xl font-bold tracking-tight">
            MeetFlow
          </span>
        </Link>

        <div className="relative z-10 max-w-lg">
          <motion.div
            initial={{ opacity: 0, y: 25 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.7 }}
          >
            <div className="mb-6 inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/10 px-4 py-2 text-sm text-blue-100">
              <Sparkles size={15} />
              Your next conversation starts here
            </div>

            <h1 className="text-5xl font-bold leading-tight xl:text-6xl">
              One account.
              <br />
              Endless
              <span className="text-blue-300"> connections.</span>
            </h1>

            <p className="mt-6 max-w-md text-lg leading-8 text-slate-300">
              Create your MeetFlow account and bring your team, friends
              and ideas together in one place.
            </p>

            <div className="mt-10 space-y-5">
              {[
                "Start instant video meetings",
                "Connect with people anywhere",
                "Chat and collaborate in real time",
              ].map((item) => (
                <div key={item} className="flex items-center gap-3">
                  <CheckCircle2 className="text-blue-300" size={21} />
                  <span className="text-slate-200">{item}</span>
                </div>
              ))}
            </div>
          </motion.div>
        </div>

        <p className="relative z-10 text-sm text-slate-400">
          Â© 2026 MeetFlow. Connect without limits.
        </p>
      </section>

      {/* Register Form */}
      <section className="flex min-h-screen items-center justify-center px-6 py-12 sm:px-12">
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5 }}
          className="w-full max-w-md"
        >
          <Link href="/" className="mb-10 flex items-center gap-3 lg:hidden">
            <div className="rounded-xl bg-[#142B55] p-2.5 text-white">
              <BrandMark size={23} />
            </div>
            <span className="text-2xl font-bold">MeetFlow</span>
          </Link>

          {success ? (
            <div className="py-8 text-center">
              <div className="mx-auto mb-6 flex h-20 w-20 items-center justify-center rounded-full bg-blue-50">
                <Mail size={36} className="text-[#315A9B]" />
              </div>

              <p className="mb-3 text-sm font-bold uppercase tracking-[0.2em] text-[#315A9B]">
                Almost there
              </p>

              <h2 className="text-3xl font-bold tracking-tight">
                Check your inbox
              </h2>

              <p className="mt-4 text-sm leading-7 text-gray-500">
                Your MeetFlow account has been created. We have sent a
                verification link to:
              </p>

              <p className="mt-2 break-all font-semibold text-[#142B55]">
                {form.email}
              </p>

              <p className="mt-4 text-sm leading-7 text-gray-500">
                Open that email and click the verification link to activate
                your account. You can sign in after verification.
              </p>

              <Link
                href="/login"
                className="mt-8 flex h-14 w-full items-center justify-center gap-3 rounded-xl bg-[#142B55] font-semibold text-white transition hover:bg-[#203D70]"
              >
                Go to sign in
                <ArrowRight size={19} />
              </Link>
            </div>
          ) : (
            <>
              <div className="mb-8">
                <p className="mb-3 text-sm font-semibold uppercase tracking-[0.2em] text-[#315A9B]">
                  Get started
                </p>

                <h2 className="text-3xl font-bold tracking-tight sm:text-4xl">
                  Create your account
                </h2>

                <p className="mt-3 text-sm leading-6 text-gray-500">
                  Join MeetFlow and make every conversation count.
                </p>
              </div>

              {error && (
                <div
                  role="alert"
                  className="mb-5 flex items-start gap-3 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700"
                >
                  <AlertCircle size={19} className="mt-0.5 shrink-0" />
                  <span>{error}</span>
                </div>
              )}

              <form onSubmit={handleSubmit} className="space-y-5">

                {/* Full Name */}
                <div>
                  <label className="mb-2 block text-sm font-semibold">
                    Full name
                  </label>

                  <div className="flex items-center rounded-xl border border-gray-200 bg-gray-50 px-4 transition focus-within:border-[#315A9B] focus-within:bg-white">
                    <User size={19} className="text-gray-400" />

                    <input
                      type="text"
                      name="name"
                      value={form.name}
                      onChange={handleChange}
                      placeholder="Enter your full name"
                      required
                      minLength={2}
                      autoComplete="name"
                      disabled={isLoading}
                      className="w-full bg-transparent px-3 py-3.5 text-sm outline-none disabled:opacity-60"
                    />
                  </div>
                </div>

                {/* Email */}
                <div>
                  <label className="mb-2 block text-sm font-semibold">
                    Email address
                  </label>

                  <div className="flex items-center rounded-xl border border-gray-200 bg-gray-50 px-4 transition focus-within:border-[#315A9B] focus-within:bg-white">
                    <Mail size={19} className="text-gray-400" />

                    <input
                      type="email"
                      name="email"
                      value={form.email}
                      onChange={handleChange}
                      placeholder="you@example.com"
                      required
                      autoComplete="email"
                      disabled={isLoading}
                      className="w-full bg-transparent px-3 py-3.5 text-sm outline-none disabled:opacity-60"
                    />
                  </div>
                </div>

                {/* Password */}
                <div>
                  <label className="mb-2 block text-sm font-semibold">
                    Password
                  </label>

                  <div className="flex items-center rounded-xl border border-gray-200 bg-gray-50 px-4 transition focus-within:border-[#315A9B] focus-within:bg-white">
                    <Lock size={19} className="text-gray-400" />

                    <input
                      type={showPassword ? "text" : "password"}
                      name="password"
                      value={form.password}
                      onChange={handleChange}
                      placeholder="Create a password"
                      minLength={8}
                      required
                      autoComplete="new-password"
                      disabled={isLoading}
                      className="w-full bg-transparent px-3 py-3.5 text-sm outline-none disabled:opacity-60"
                    />

                    <button
                      type="button"
                      onClick={() => setShowPassword(!showPassword)}
                      className="text-gray-400"
                      aria-label={showPassword ? "Hide password" : "Show password"}
                      disabled={isLoading}
                    >
                      {showPassword ? <EyeOff size={19} /> : <Eye size={19} />}
                    </button>
                  </div>
                </div>

                {/* Confirm Password */}
                <div>
                  <label className="mb-2 block text-sm font-semibold">
                    Confirm password
                  </label>

                  <div className="flex items-center rounded-xl border border-gray-200 bg-gray-50 px-4 transition focus-within:border-[#315A9B] focus-within:bg-white">
                    <Lock size={19} className="text-gray-400" />

                    <input
                      type={showConfirm ? "text" : "password"}
                      name="confirmPassword"
                      value={form.confirmPassword}
                      onChange={handleChange}
                      placeholder="Confirm your password"
                      required
                      autoComplete="new-password"
                      disabled={isLoading}
                      className="w-full bg-transparent px-3 py-3.5 text-sm outline-none disabled:opacity-60"
                    />

                    <button
                      type="button"
                      onClick={() => setShowConfirm(!showConfirm)}
                      className="text-gray-400"
                      aria-label={showConfirm ? "Hide password" : "Show password"}
                      disabled={isLoading}
                    >
                      {showConfirm ? <EyeOff size={19} /> : <Eye size={19} />}
                    </button>
                  </div>
                </div>

                {/* Submit */}
                <button
                  type="submit"
                  disabled={isLoading}
                  className="group flex w-full items-center justify-center gap-3 rounded-xl bg-[#142B55] py-4 font-semibold text-white shadow-lg shadow-blue-950/15 transition hover:-translate-y-0.5 hover:bg-[#203D70] disabled:cursor-not-allowed disabled:opacity-70"
                >
                  {isLoading ? (
                    <>
                      <Loader2 size={19} className="animate-spin" />
                      Creating account...
                    </>
                  ) : (
                    <>
                      Create account
                      <ArrowRight
                        size={19}
                        className="transition group-hover:translate-x-1"
                      />
                    </>
                  )}
                </button>
              </form>

              <p className="mt-8 text-center text-sm text-gray-500">
                Already have an account?{" "}
                <Link
                  href="/login"
                  className="font-bold text-[#315A9B] hover:underline"
                >
                  Sign in
                </Link>
              </p>

              <p className="mt-8 text-center text-xs text-gray-400">
                By creating an account, you agree to our Terms and Privacy Policy.
              </p>
            </>
          )}
        </motion.div>
      </section>
    </main>
  );
}



