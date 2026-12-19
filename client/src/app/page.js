
"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { motion } from "framer-motion";

import {
  Video,
  Mic,
  MonitorUp,
  MessageCircle,
  Users,
  ShieldCheck,
  Sparkles,
  ArrowRight,
  ArrowUpRight,
  Play,
  Menu,
  X,
  Check,
  Zap,
  VideoOff,
} from "lucide-react";

export default function Home() {
  const router = useRouter();

  const [roomCode, setRoomCode] = useState("");
  const [menuOpen, setMenuOpen] = useState(false);

  function joinMeeting(e) {
    e.preventDefault();

    if (roomCode.trim()) {
      router.push(
        `/join?code=${encodeURIComponent(roomCode.trim())}`
      );
    }
  }

  return (
    <main className="min-h-screen overflow-hidden bg-white text-[#101522]">

      {/* NAVBAR */}
      <nav className="relative z-50 mx-auto flex max-w-[1400px] items-center justify-between px-5 py-5 sm:px-6 sm:py-6 lg:px-12">

        <Link href="/" className="flex items-center gap-3">
          <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-[#142B55] text-white shadow-lg shadow-blue-950/20">
            <Video size={22} />
          </div>

          <span className="text-2xl font-black tracking-tight">
            meet<span className="text-[#315A9B]">flow.</span>
          </span>
        </Link>

        <div className="hidden items-center gap-9 text-sm font-semibold text-[#687386] md:flex">
          <a href="#experience" className="transition hover:text-[#315A9B]">
            Experience
          </a>

          <a href="#features" className="transition hover:text-[#315A9B]">
            Features
          </a>

          <a href="#about" className="transition hover:text-[#315A9B]">
            About
          </a>
        </div>

        <div className="hidden items-center gap-5 md:flex">
          <Link
            href="/login"
            className="text-sm font-bold hover:text-[#315A9B]"
          >
            Log in
          </Link>

          <Link
            href="/register"
            className="rounded-full bg-[#142B55] px-6 py-3 text-sm font-bold text-white shadow-lg shadow-blue-950/15 transition hover:-translate-y-1 hover:bg-[#203d70]"
          >
            Get started <ArrowUpRight className="ml-1 inline" size={16} />
          </Link>
        </div>

        <button
          onClick={() => setMenuOpen(!menuOpen)}
          className="rounded-xl border border-gray-200 p-2 md:hidden"
          aria-label="Toggle menu"
        >
          {menuOpen ? <X size={22} /> : <Menu size={22} />}
        </button>

        {menuOpen && (
          <div className="absolute left-4 right-4 top-20 rounded-3xl border border-gray-200 bg-white p-6 shadow-2xl md:hidden">
            <div className="flex flex-col gap-5 font-semibold">

              <a
                href="#experience"
                onClick={() => setMenuOpen(false)}
              >
                Experience
              </a>

              <a
                href="#features"
                onClick={() => setMenuOpen(false)}
              >
                Features
              </a>

              <a
                href="#about"
                onClick={() => setMenuOpen(false)}
              >
                About
              </a>

              <Link
                href="/login"
                onClick={() => setMenuOpen(false)}
              >
                Log in
              </Link>

              <Link
                href="/register"
                onClick={() => setMenuOpen(false)}
                className="rounded-full bg-[#142B55] p-3 text-center text-white"
              >
                Get started
              </Link>
            </div>
          </div>
        )}
      </nav>

      {/* HERO SECTION */}
      <section className="relative mx-auto grid max-w-[1400px] items-center gap-12 px-5 pb-20 pt-10 sm:px-6 sm:pb-24 sm:pt-12 lg:min-h-[690px] lg:grid-cols-[0.9fr_1.1fr] lg:px-12">

        {/* Background effects */}
        <div className="pointer-events-none absolute -left-40 top-20 h-96 w-96 rounded-full bg-[#dce8fa] opacity-70 blur-[110px]" />

        <div className="pointer-events-none absolute right-0 top-10 h-80 w-80 rounded-full bg-[#e8edf7] opacity-70 blur-[100px]" />

        {/* HERO CONTENT */}
        <motion.div
          initial={false}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.7 }}
          className="relative z-10 min-w-0"
        >

          <div className="mb-7 inline-flex max-w-full items-center gap-2 rounded-full border border-[#dce5f3] bg-[#f6f9ff] px-4 py-2 text-xs font-bold tracking-wide text-[#315A9B]">
            <Sparkles size={15} />
            THE NEXT SPACE FOR YOUR TEAM
          </div>

          <h1 className="max-w-[650px] text-[clamp(3rem,10vw,6.5rem)] font-black leading-[0.98] tracking-[-0.075em] text-[#101522] sm:text-[clamp(3.5rem,7vw,6.5rem)]">
            Make every
            <br />
            conversation
            <br />
            <span className="text-[#315A9B]">count.</span>
          </h1>

          <p className="mt-8 max-w-[480px] text-base leading-8 text-[#737e91] md:text-lg">
            Ideas move faster when everyone is in the room.
            Start a video meeting, share your screen and make
            decisions together — wherever your team is.
          </p>

          {/* ACTION BUTTONS */}
          <div className="mt-9 flex flex-wrap items-center gap-4">

            <Link
              href="/register"
              className="group flex items-center gap-3 rounded-full bg-[#142B55] px-7 py-4 font-bold text-white shadow-xl shadow-blue-950/20 transition hover:-translate-y-1 hover:bg-[#203d70]"
            >
              Start a meeting

              <span className="flex h-7 w-7 items-center justify-center rounded-full bg-white/15 transition group-hover:translate-x-1">
                <ArrowRight size={16} />
              </span>
            </Link>

            <a
              href="#experience"
              className="flex items-center gap-2 rounded-full px-5 py-4 text-sm font-bold text-[#35435b] transition hover:bg-[#f2f5fa]"
            >
              <span className="flex h-8 w-8 items-center justify-center rounded-full border border-[#dce4f0] bg-white">
                <Play size={13} fill="currentColor" />
              </span>

              Explore MeetFlow
            </a>
          </div>

          {/* JOIN MEETING FORM */}
          <form
            onSubmit={joinMeeting}
            className="mt-9 flex w-full max-w-[430px] items-center rounded-2xl border border-[#e3e8f0] bg-white p-2 shadow-[0_12px_40px_rgba(20,43,85,0.07)]"
          >
            <div className="flex min-w-0 flex-1 items-center gap-3 px-2 sm:px-3">
              <Video size={19} className="shrink-0 text-[#315A9B]" />

              <input
                value={roomCode}
                onChange={(e) => setRoomCode(e.target.value)}
                placeholder="Enter meeting code"
                className="w-full min-w-0 bg-transparent py-2 text-sm font-medium outline-none placeholder:text-[#a0a9b8]"
              />
            </div>

            <button
              type="submit"
              className="shrink-0 rounded-xl bg-[#edf2fa] px-4 py-3 text-sm font-bold text-[#142B55] transition hover:bg-[#dfe8f6] sm:px-5"
            >
              Join <ArrowRight className="ml-1 inline" size={15} />
            </button>
          </form>

          {/* SOCIAL PROOF */}
          <div className="mt-8 flex items-center gap-3 text-xs font-semibold text-[#8993a3]">

            <div className="flex -space-x-2">
              {["AM", "SC", "DK"].map((person, i) => (
                <div
                  key={person}
                  className={`flex h-8 w-8 items-center justify-center rounded-full border-2 border-white text-[10px] font-black ${
                    [
                      "bg-[#dce8fa] text-[#244879]",
                      "bg-[#dce5e9] text-[#344b61]",
                      "bg-[#e9e3d9] text-[#65513c]",
                    ][i]
                  }`}
                >
                  {person}
                </div>
              ))}
            </div>

            <span>One room. Every perspective.</span>
          </div>
        </motion.div>

        {/* 3D MEETING PREVIEW */}
        <motion.div
          initial={false}
          animate={{ opacity: 1, scale: 1, rotateY: 0 }}
          transition={{ duration: 1, delay: 0.15 }}
          className="relative z-10 mx-auto w-full max-w-[700px] [perspective:1400px]"
        >

          <div className="pointer-events-none absolute left-[15%] top-[12%] h-80 w-80 rounded-full bg-[#b8cbed] opacity-50 blur-[90px]" />

          <div className="pointer-events-none absolute bottom-[4%] right-[4%] h-64 w-64 rounded-full bg-[#dce5f3] opacity-70 blur-[90px]" />

          {/* FLOATING PRIVATE ROOM CARD */}
          <motion.div
            animate={{ y: [0, -10, 0], rotate: [-3, -1, -3] }}
            transition={{
              duration: 5,
              repeat: Infinity,
              ease: "easeInOut",
            }}
            className="absolute -left-1 top-[8%] z-30 hidden items-center gap-3 rounded-2xl border border-white bg-white/95 p-3 shadow-[0_15px_45px_rgba(20,43,85,0.15)] backdrop-blur-xl sm:flex"
          >
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#eaf0fa] text-[#315A9B]">
              <ShieldCheck size={21} />
            </div>

            <div>
              <p className="text-xs font-black text-[#142B55]">
                Private meeting room
              </p>

              <p className="mt-1 text-[10px] text-[#8993a3]">
                Your space, protected
              </p>
            </div>
          </motion.div>

          {/* FLOATING PARTICIPANTS CARD */}
          <motion.div
            animate={{ y: [0, 10, 0], rotate: [2, 4, 2] }}
            transition={{
              duration: 4.5,
              repeat: Infinity,
              ease: "easeInOut",
            }}
            className="absolute -right-1 top-[27%] z-30 hidden rounded-2xl border border-white bg-white/95 p-4 shadow-[0_15px_45px_rgba(20,43,85,0.15)] sm:block"
          >
            <div className="flex items-center gap-2">

              <div className="flex -space-x-2">
                {["AM", "SC", "DK"].map((p) => (
                  <div
                    key={p}
                    className="flex h-8 w-8 items-center justify-center rounded-full border-2 border-white bg-[#dce8fa] text-[9px] font-black text-[#244879]"
                  >
                    {p}
                  </div>
                ))}
              </div>

              <div>
                <p className="text-sm font-black text-[#142B55]">
                  +12
                </p>

                <p className="text-[9px] text-[#8993a3]">
                  In the room
                </p>
              </div>
            </div>
          </motion.div>

          {/* MEETING WINDOW */}
          <div className="relative mx-auto w-full max-w-[610px] [transform:rotateY(-9deg)_rotateX(4deg)] [transform-style:preserve-3d]">

            <div className="absolute -bottom-5 left-8 right-8 h-10 rounded-[50%] bg-[#142B55]/20 blur-2xl" />

            <div className="relative overflow-hidden rounded-[28px] border border-white bg-[#101a2c] p-3 shadow-[0_35px_90px_rgba(12,29,60,0.28)] sm:rounded-[34px] sm:p-4">

              {/* WINDOW HEADER */}
              <div className="flex items-center justify-between px-2 pb-4 pt-1">

                <div className="flex items-center gap-2">

                  <div className="flex gap-1.5">
                    <span className="h-2.5 w-2.5 rounded-full bg-[#f17d7d]" />
                    <span className="h-2.5 w-2.5 rounded-full bg-[#e6bb6c]" />
                    <span className="h-2.5 w-2.5 rounded-full bg-[#76c99a]" />
                  </div>

                  <span className="ml-2 text-[10px] font-bold tracking-wide text-[#a8b6cc] sm:text-xs">
                    MEETFLOW / CREATIVE ROOM
                  </span>
                </div>

                <span className="rounded-full bg-[#193d39] px-3 py-1 text-[9px] font-black text-[#8be1b2]">
                  ● LIVE NOW
                </span>
              </div>

              {/* PARTICIPANTS GRID */}
              <div className="grid grid-cols-2 gap-2.5 sm:gap-3">

                {/* MAIN PARTICIPANT */}
                <div className="relative col-span-2 h-[190px] overflow-hidden rounded-2xl bg-gradient-to-br from-[#425d86] via-[#293f64] to-[#172943] sm:h-[245px]">

                  <div className="absolute -right-5 -top-12 h-52 w-52 rounded-full border-[28px] border-white/10" />

                  <div className="absolute bottom-0 left-0 right-0 h-28 bg-gradient-to-t from-[#081326]/70 to-transparent" />

                  <div className="absolute bottom-5 left-5 flex items-center gap-2 rounded-full bg-[#081326]/70 px-3 py-2 text-[10px] font-bold text-white backdrop-blur-md">
                    <span className="h-2 w-2 rounded-full bg-[#79dba6]" />
                    Alex Morgan
                  </div>

                  <div className="absolute left-1/2 top-[43%] flex h-24 w-24 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full border-[5px] border-white/20 bg-[#9caecb] text-3xl font-black text-[#172943] shadow-xl sm:h-28 sm:w-28 sm:text-4xl">
                    AM
                  </div>

                  <div className="absolute right-4 top-4 rounded-full bg-white/15 p-2 text-white backdrop-blur">
                    <Mic size={14} />
                  </div>
                </div>

                {/* SARAH */}
                <div className="relative flex h-[112px] items-center justify-center overflow-hidden rounded-2xl bg-gradient-to-br from-[#405a7b] to-[#263b5b] sm:h-[135px]">

                  <div className="absolute -bottom-10 -left-5 h-32 w-32 rounded-full bg-[#8099b9]/40" />

                  <div className="relative flex h-16 w-16 items-center justify-center rounded-full border-4 border-white/20 bg-[#b6c4d8] text-lg font-black text-[#233a5c] shadow-lg sm:h-20 sm:w-20">
                    SC
                  </div>

                  <span className="absolute bottom-3 left-3 rounded-full bg-[#101a2c]/70 px-2 py-1 text-[9px] font-bold text-white">
                    Sarah Chen
                  </span>
                </div>

                {/* DAVID */}
                <div className="relative flex h-[112px] items-center justify-center overflow-hidden rounded-2xl bg-gradient-to-br from-[#344c70] to-[#1c2c48] sm:h-[135px]">

                  <div className="absolute -right-5 -top-7 h-28 w-28 rounded-full bg-[#7e91b0]/30" />

                  <div className="relative flex h-16 w-16 items-center justify-center rounded-full border-4 border-white/20 bg-[#8ea1bd] text-lg font-black text-[#1b304e] shadow-lg sm:h-20 sm:w-20">
                    DK
                  </div>

                  <span className="absolute bottom-3 left-3 rounded-full bg-[#101a2c]/70 px-2 py-1 text-[9px] font-bold text-white">
                    David Kim
                  </span>
                </div>
              </div>

              {/* MEETING CONTROLS */}
              <div className="mt-4 flex items-center justify-between rounded-2xl bg-[#1b2940] px-3 py-3 sm:px-5">

                <div className="hidden text-[10px] font-bold text-[#9aabc3] sm:block">
                  10:42 AM
                </div>

                <div className="flex items-center gap-2 sm:gap-3">

                  <div className="flex h-9 w-9 items-center justify-center rounded-full bg-[#30415c] text-white">
                    <Mic size={15} />
                  </div>

                  <div className="flex h-9 w-9 items-center justify-center rounded-full bg-[#30415c] text-white">
                    <Video size={15} />
                  </div>

                  <div className="flex h-9 w-9 items-center justify-center rounded-full bg-[#30415c] text-white">
                    <MonitorUp size={15} />
                  </div>

                  <div className="flex h-9 w-9 items-center justify-center rounded-full bg-[#30415c] text-white">
                    <MessageCircle size={15} />
                  </div>

                  <div className="flex h-9 w-9 items-center justify-center rounded-full bg-[#e45656] text-white">
                    <VideoOff size={15} />
                  </div>
                </div>

                <div className="hidden text-[10px] font-bold text-[#9aabc3] sm:block">
                  04 people
                </div>
              </div>
            </div>

            {/* LAPTOP BASE */}
            <div className="mx-8 h-5 rounded-b-[25px] bg-gradient-to-b from-[#c5d2e5] to-[#8298b8] shadow-[0_15px_20px_rgba(20,43,85,0.15)]" />
          </div>

          {/* FLOATING MESSAGE CARD */}
          <motion.div
            animate={{ y: [0, -8, 0], rotate: [2, 0, 2] }}
            transition={{
              duration: 5.5,
              repeat: Infinity,
              ease: "easeInOut",
            }}
            className="absolute -bottom-3 left-[2%] z-30 flex items-center gap-3 rounded-2xl border border-white bg-white/95 p-3 shadow-[0_15px_40px_rgba(20,43,85,0.15)] sm:bottom-4"
          >
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#eaf0fa] text-[#315A9B]">
              <MessageCircle size={20} />
            </div>

            <div>
              <p className="text-[11px] font-black text-[#142B55]">
                New idea shared!
              </p>

              <p className="mt-1 text-[9px] text-[#8993a3]">
                A message for the whole team
              </p>
            </div>

            <div className="ml-2 flex h-6 w-6 items-center justify-center rounded-full bg-[#e7f5ed] text-[#28784e]">
              <Check size={13} />
            </div>
          </motion.div>

          {/* FLOATING ZAP CARD */}
          <motion.div
            animate={{ y: [0, -14, 0], rotate: [0, 15, 0] }}
            transition={{ duration: 4, repeat: Infinity }}
            className="absolute -right-1 bottom-[7%] z-30 flex h-14 w-14 items-center justify-center rounded-2xl bg-[#315A9B] text-white shadow-xl shadow-blue-950/20 sm:-right-3"
          >
            <Zap size={25} fill="white" />
          </motion.div>
        </motion.div>
      </section>

      {/* EXPERIENCE STRIP */}
      <section
        id="experience"
        className="border-y border-[#e8edf4] bg-[#f7f9fc] py-7"
      >
        <div className="mx-auto flex max-w-[1200px] flex-wrap items-center justify-center gap-x-12 gap-y-5 px-6 text-xs font-bold tracking-wide text-[#66748b] sm:justify-between">

          <span className="flex items-center gap-2">
            <Video size={17} className="text-[#315A9B]" />
            VIDEO ROOMS
          </span>

          <span className="flex items-center gap-2">
            <MonitorUp size={17} className="text-[#315A9B]" />
            SCREEN SHARING
          </span>

          <span className="flex items-center gap-2">
            <MessageCircle size={17} className="text-[#315A9B]" />
            LIVE CHAT
          </span>

          <span className="flex items-center gap-2">
            <Users size={17} className="text-[#315A9B]" />
            TEAM SPACES
          </span>
        </div>
      </section>

      {/* FEATURES SECTION */}
      <section
        id="features"
        className="mx-auto max-w-[1400px] px-5 py-20 sm:px-6 sm:py-24 lg:px-12"
      >

        <div className="grid gap-12 lg:grid-cols-[0.8fr_1.2fr] lg:items-end">

          <div>
            <span className="text-xs font-black tracking-[0.2em] text-[#315A9B]">
              BUILT FOR REAL WORK
            </span>

            <h2 className="mt-5 max-w-[500px] text-4xl font-black leading-tight tracking-[-0.05em] sm:text-5xl">
              Your ideas.
              <br />
              <span className="text-[#315A9B]">
                One shared space.
              </span>
            </h2>
          </div>

          <p className="max-w-[500px] pb-2 text-base leading-8 text-[#737e91] lg:justify-self-end">
            No jumping between tools. Keep your meeting, your screen
            and your team's conversation in one place.
          </p>
        </div>

        <div className="mt-14 grid gap-5 md:grid-cols-3">

          <FeatureCard
            number="01"
            icon={<Video size={22} />}
            title="Open the room"
            description="Create a meeting and invite your people. Get everyone in the same space without complicated setup."
          />

          <FeatureCard
            number="02"
            icon={<MonitorUp size={22} />}
            title="Put it on screen"
            description="Share your screen and walk everyone through your work, idea or presentation."
          />

          <FeatureCard
            number="03"
            icon={<MessageCircle size={22} />}
            title="Keep the context"
            description="Send messages and share thoughts while the conversation is happening."
          />
        </div>
      </section>

      {/* CTA SECTION */}
      <section id="about" className="px-5 pb-20 sm:px-6 lg:px-12">

        <div className="relative mx-auto max-w-[1320px] overflow-hidden rounded-[35px] bg-[#101a2c] px-7 py-16 text-center text-white sm:px-14 sm:py-20">

          <div className="absolute -left-20 -top-32 h-80 w-80 rounded-full border-[45px] border-white/[0.04]" />

          <div className="absolute -bottom-36 -right-10 h-96 w-96 rounded-full border-[55px] border-white/[0.05]" />

          <div className="relative z-10 mx-auto max-w-2xl">

            <span className="inline-flex items-center gap-2 rounded-full bg-white/10 px-4 py-2 text-xs font-bold text-[#c4d6f2]">
              <Sparkles size={14} className="text-[#8db5f4]" />
              YOUR NEXT CONVERSATION STARTS HERE
            </span>

            <h2 className="mt-7 text-4xl font-black tracking-[-0.05em] sm:text-6xl">
              Ready when you are.
            </h2>

            <p className="mx-auto mt-5 max-w-lg text-sm leading-7 text-[#b5c2d6] sm:text-base">
              Bring your team together. Share the idea. Make the next thing happen.
            </p>

            <Link
              href="/register"
              className="mt-9 inline-flex items-center gap-3 rounded-full bg-[#315A9B] px-7 py-4 font-bold text-white shadow-xl transition hover:-translate-y-1 hover:bg-[#416eaf]"
            >
              Create your room
              <ArrowUpRight size={18} />
            </Link>
          </div>
        </div>
      </section>

      {/* FOOTER */}
      <footer className="mx-auto flex max-w-[1400px] flex-col items-center justify-between gap-5 border-t border-[#e8edf4] px-5 py-8 text-xs font-medium text-[#8993a3] sm:flex-row sm:px-6 lg:px-12">

        <Link
          href="/"
          className="text-xl font-black tracking-tight text-[#101522]"
        >
          meet<span className="text-[#315A9B]">flow.</span>
        </Link>

        <p>Made for conversations that move things forward.</p>

        <p>© 2026 MeetFlow</p>
      </footer>
    </main>
  );
}

/* FEATURE CARD COMPONENT */

function FeatureCard({ number, icon, title, description }) {
  return (
    <motion.div
      whileHover={{ y: -8, rotateX: 2 }}
      transition={{ duration: 0.25 }}
      className="group rounded-[28px] border border-[#e7ebf2] bg-white p-7 shadow-[0_12px_35px_rgba(20,43,85,0.04)] transition-shadow hover:shadow-[0_25px_55px_rgba(20,43,85,0.11)]"
    >

      <div className="flex items-center justify-between">

        <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-[#eaf0fa] text-[#315A9B]">
          {icon}
        </div>

        <span className="text-xs font-black tracking-widest text-[#b6c1d1]">
          {number}
        </span>
      </div>

      <h3 className="mt-8 text-xl font-black tracking-tight text-[#142B55]">
        {title}
      </h3>

      <p className="mt-3 text-sm leading-7 text-[#8490a2]">
        {description}
      </p>

      <div className="mt-7 flex h-9 w-9 items-center justify-center rounded-full border border-[#e3eaf4] text-[#315A9B] transition group-hover:border-[#142B55] group-hover:bg-[#142B55] group-hover:text-white">
        <ArrowUpRight size={17} />
      </div>
    </motion.div>
  );
}
