"use client";
import BrandMark from "@/components/ui/BrandMark";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import useAuthStore from "@/store/authStore";

import {
  LayoutDashboard,
  CalendarDays,
  Clock3,
  Users,
  Settings,
  LogOut,
  Menu,
  X,
  ChevronRight,
  Loader2,
  ShieldCheck,
  BarChart3,
} from "lucide-react";

import NotificationBell from "@/components/layout/NotificationBell";

const navigation = [
  { name: "Overview", href: "/dashboard", icon: LayoutDashboard },
  { name: "My Meetings", href: "/meetings", icon: CalendarDays },
  { name: "Meeting History", href: "/history", icon: Clock3 },
  { name: "Analytics", href: "/analytics", icon: BarChart3 },
  { name: "Contacts", href: "/contacts", icon: Users },
  { name: "Settings", href: "/settings", icon: Settings },
];

export default function DashboardLayout({ children }) {
  const pathname = usePathname();
  const router = useRouter();

  const [sidebarOpen, setSidebarOpen] = useState(false);

  const isAuthenticated = useAuthStore(
    (state) => state.isAuthenticated
  );

  const isInitialized = useAuthStore(
    (state) => state.isInitialized
  );

  const user = useAuthStore((state) => state.user);
  const logout = useAuthStore((state) => state.logout);

  const isAdmin = user?.role === "admin";

  useEffect(() => {
    if (isInitialized && !isAuthenticated) {
      router.replace("/login");
    }
  }, [isInitialized, isAuthenticated, router]);

  const handleLogout = async () => {
    try {
      await logout();
    } finally {
      router.replace("/login");
    }
  };

  if (!isInitialized || !isAuthenticated) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#F5F7FB]">
        <div className="text-center">
          <Loader2
            size={36}
            className="mx-auto animate-spin text-[#142B55]"
          />
          <p className="mt-4 text-sm font-semibold text-[#475569]">
            Loading your workspace...
          </p>
        </div>
      </div>
    );
  }

  const allNavigation = isAdmin
    ? [
        ...navigation,
        {
          name: "Admin Dashboard",
          href: "/admin",
          icon: ShieldCheck,
        },
      ]
    : navigation;

  return (
    <div className="min-h-screen bg-[#F5F7FB]">
      {sidebarOpen && (
        <div
          className="fixed inset-0 z-40 bg-black/40 lg:hidden"
          onClick={() => setSidebarOpen(false)}
        />
      )}

      <aside
        className={`fixed inset-y-0 left-0 z-50 flex w-64 flex-col border-r border-gray-200 bg-white transition-transform duration-300 ${
          sidebarOpen ? "translate-x-0" : "-translate-x-full"
        } lg:translate-x-0`}
      >
        <div className="flex h-20 items-center justify-between border-b border-gray-100 px-6">
          <Link href="/dashboard" className="flex items-center gap-3">
            <div className="rounded-xl bg-[#142B55] p-2.5 text-white">
              <BrandMark size={23} />
            </div>

            <span className="text-xl font-bold text-[#101522]">
              MeetFlow
            </span>
          </Link>

          <button
            onClick={() => setSidebarOpen(false)}
            className="rounded-lg p-2 text-gray-500 hover:bg-gray-100 lg:hidden"
          >
            <X size={21} />
          </button>
        </div>

        <div className="px-4 py-7">
          <p className="mb-4 px-3 text-xs font-bold uppercase tracking-widest text-gray-400">
            Workspace
          </p>

          <nav className="space-y-2">
            {allNavigation.map((item) => {
              const Icon = item.icon;

              const active =
                pathname === item.href ||
                (item.href === "/admin" &&
                  pathname.startsWith("/admin/"));

              return (
                <Link
                  key={item.href}
                  href={item.href}
                  onClick={() => setSidebarOpen(false)}
                  className={`flex items-center gap-3 rounded-xl px-4 py-3 text-sm font-semibold transition ${
                    active
                      ? "bg-[#142B55] !text-white shadow-lg shadow-blue-950/10"
                      : "bg-white !text-[#475569] hover:bg-[#EEF3FA] hover:!text-[#142B55]"
                  }`}
                >
                  <Icon size={19} />

                  {item.name}

                  {active && (
                    <ChevronRight
                      size={16}
                      className="ml-auto"
                    />
                  )}
                </Link>
              );
            })}
          </nav>
        </div>

        <div className="mt-auto p-4">
          <div className="rounded-2xl bg-[#F2F5FA] p-4">
            <p className="text-sm font-bold text-[#142B55]">
              Need a hand?
            </p>

            <p className="mt-2 text-xs leading-5 text-gray-500">
              Make your meetings better with MeetFlow.
            </p>
          </div>

          <button
            onClick={handleLogout}
            className="mt-5 flex w-full items-center gap-3 rounded-xl px-4 py-3 text-sm font-semibold text-gray-500 transition hover:bg-red-50 hover:text-red-600"
          >
            <LogOut size={19} />
            Sign out
          </button>
        </div>
      </aside>

      <div className="min-h-screen lg:pl-64">
        <div className="sticky top-0 z-30 flex h-16 w-full items-center justify-between border-b border-gray-200 bg-white px-5 shadow-sm sm:px-8">
          <div className="flex items-center gap-3">
            <button
              onClick={() => setSidebarOpen(true)}
              className="rounded-lg p-2 text-[#142B55] hover:bg-gray-100 lg:hidden"
            >
              <Menu size={23} />
            </button>

            <p className="text-sm font-semibold text-[#475569]">
              Your workspace
            </p>
          </div>

          <div className="flex items-center gap-3">
            <NotificationBell />

            <Link
              href="/dashboard"
              className="hidden text-sm font-bold !text-[#315A9B] hover:!text-[#142B55] hover:underline sm:block"
            >
              Go to Dashboard
            </Link>
          </div>
        </div>

        <div className="relative z-0">{children}</div>
      </div>
    </div>
  );
}



