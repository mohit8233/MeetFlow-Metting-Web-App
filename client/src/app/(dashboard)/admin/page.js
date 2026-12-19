
"use client";

import { useCallback, useEffect, useState } from "react";
import {
  Users,
  Video,
  Radio,
  ShieldCheck,
  UserX,
  Search,
  RefreshCw,
  Loader2,
  AlertCircle,
  CheckCircle2,
  Ban,
  ChevronLeft,
  ChevronRight,
  LayoutDashboard,
} from "lucide-react";

import adminService from "@/services/adminService";
import useAuthStore from "@/store/authStore";

const initialStats = {
  totalUsers: 0,
  totalMeetings: 0,
  activeMeetings: 0,
  totalAdmins: 0,
  suspendedUsers: 0,
};

const StatCard = ({ title, value, icon: Icon, description }) => (
  <div className="rounded-2xl border border-gray-200 bg-white p-5 shadow-sm">
    <div className="flex items-center justify-between">
      <div>
        <p className="text-sm font-medium text-gray-500">{title}</p>
        <h3 className="mt-2 text-3xl font-bold tracking-tight text-[#101522]">
          {Number(value || 0).toLocaleString()}
        </h3>
      </div>

      <div className="rounded-xl bg-[#EEF3FA] p-3 text-[#315A9B]">
        <Icon size={23} />
      </div>
    </div>

    <p className="mt-4 text-xs text-gray-400">{description}</p>
  </div>
);

export default function AdminDashboardPage() {
  const [stats, setStats] = useState(initialStats);
  const [users, setUsers] = useState([]);
  const [pagination, setPagination] = useState({
    currentPage: 1,
    totalPages: 1,
    totalUsers: 0,
  });

  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);
  const [usersLoading, setUsersLoading] = useState(false);
  const [updatingId, setUpdatingId] = useState(null);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  const loadDashboard = useCallback(async () => {
    try {
      setLoading(true);
      setError("");

      const response = await adminService.getDashboard();

      if (response.success) {
        setStats({
          ...initialStats,
          ...response.stats,
        });
      }
    } catch (err) {
      setError(
        err.response?.data?.message ||
          "Unable to load admin dashboard."
      );
    } finally {
      setLoading(false);
    }
  }, []);

  const loadUsers = useCallback(async () => {
    try {
      setUsersLoading(true);

      const response = await adminService.getAllUsers({
        page,
        limit: 10,
        search: search.trim(),
      });

      if (response.success) {
        setUsers(response.users || []);
        setPagination(
          response.pagination || {
            currentPage: page,
            totalPages: 1,
            totalUsers: 0,
          }
        );
      }
    } catch (err) {
      setError(
        err.response?.data?.message ||
          "Unable to load users."
      );
    } finally {
      setUsersLoading(false);
    }
  }, [page, search]);

  useEffect(() => {
    loadDashboard();
  }, [loadDashboard]);

  useEffect(() => {
    const timeout = setTimeout(() => {
      loadUsers();
    }, 350);

    return () => clearTimeout(timeout);
  }, [loadUsers]);

  const handleStatusChange = async (user) => {
    const nextStatus =
      user.status === "suspended" ? "active" : "suspended";

    const confirmed = window.confirm(
      `Are you sure you want to ${
        nextStatus === "suspended" ? "suspend" : "activate"
      } ${user.name}?`
    );

    if (!confirmed) return;

    try {
      setUpdatingId(user._id);
      setError("");
      setSuccess("");

      const response = await adminService.updateUserStatus(
        user._id,
        nextStatus
      );

      if (response.success) {
        setUsers((previous) =>
          previous.map((item) =>
            item._id === user._id
              ? { ...item, status: nextStatus }
              : item
          )
        );

        setSuccess(response.message || "User status updated.");

        await loadDashboard();
      }
    } catch (err) {
      setError(
        err.response?.data?.message ||
          "Unable to update user status."
      );
    } finally {
      setUpdatingId(null);
    }
  };

  const formatDate = (date) => {
    if (!date) return "â€”";

    return new Date(date).toLocaleDateString("en-IN", {
      day: "2-digit",
      month: "short",
      year: "numeric",
    });
  };

  return (
    <div className="min-h-screen p-4 sm:p-6 lg:p-8">
      <div className="mx-auto max-w-7xl space-y-7">
        {/* HEADER */}
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
          <div>
            <div className="flex items-center gap-2 text-sm font-semibold text-[#315A9B]">
              <ShieldCheck size={18} />
              Administration
            </div>

            <h1 className="mt-2 text-2xl font-bold text-[#101522] sm:text-3xl">
              Admin Dashboard
            </h1>

            <p className="mt-2 text-sm text-gray-500">
              Manage users and monitor MeetFlow activity.
            </p>
          </div>

          <button
            onClick={() => {
              loadDashboard();
              loadUsers();
            }}
            disabled={loading || usersLoading}
            className="inline-flex items-center justify-center gap-2 rounded-xl border border-gray-200 bg-white px-4 py-3 text-sm font-semibold text-[#142B55] shadow-sm transition hover:bg-gray-50 disabled:opacity-50"
          >
            <RefreshCw
              size={17}
              className={
                loading || usersLoading ? "animate-spin" : ""
              }
            />
            Refresh Data
          </button>
        </div>

        {/* ALERTS */}
        {error && (
          <div className="flex items-center gap-3 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">
            <AlertCircle size={19} />
            {error}
            <button
              onClick={() => setError("")}
              className="ml-auto font-bold"
            >
              Ã—
            </button>
          </div>
        )}

        {success && (
          <div className="flex items-center gap-3 rounded-xl border border-blue-200 bg-blue-50 p-4 text-sm text-blue-800">
            <CheckCircle2 size={19} />
            {success}
            <button
              onClick={() => setSuccess("")}
              className="ml-auto font-bold"
            >
              Ã—
            </button>
          </div>
        )}

        {/* STAT CARDS */}
        {loading ? (
          <div className="flex min-h-48 items-center justify-center rounded-2xl border border-gray-200 bg-white">
            <Loader2
              size={30}
              className="animate-spin text-[#315A9B]"
            />
          </div>
        ) : (
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-5">
            <StatCard
              title="Total Users"
              value={stats.totalUsers}
              icon={Users}
              description="Registered accounts"
            />

            <StatCard
              title="Total Meetings"
              value={stats.totalMeetings}
              icon={Video}
              description="All created meetings"
            />

            <StatCard
              title="Active Meetings"
              value={stats.activeMeetings}
              icon={Radio}
              description="Currently running"
            />

            <StatCard
              title="Total Admins"
              value={stats.totalAdmins}
              icon={ShieldCheck}
              description="Administrator accounts"
            />

            <StatCard
              title="Suspended Users"
              value={stats.suspendedUsers}
              icon={UserX}
              description="Restricted accounts"
            />
          </div>
        )}

        {/* USERS SECTION */}
        <section className="overflow-hidden rounded-2xl border border-gray-200 bg-white shadow-sm">
          <div className="flex flex-col justify-between gap-4 border-b border-gray-100 p-5 sm:flex-row sm:items-center">
            <div>
              <h2 className="text-lg font-bold text-[#101522]">
                User Management
              </h2>

              <p className="mt-1 text-sm text-gray-500">
                View and manage registered users.
              </p>
            </div>

            <div className="relative w-full sm:max-w-xs">
              <Search
                size={18}
                className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400"
              />

              <input
                type="text"
                value={search}
                onChange={(event) => {
                  setSearch(event.target.value);
                  setPage(1);
                }}
                placeholder="Search users..."
                className="w-full rounded-xl border border-gray-200 py-3 pl-10 pr-4 text-sm text-[#101522] outline-none transition placeholder:text-gray-400 focus:border-[#315A9B] focus:ring-2 focus:ring-blue-100"
              />
            </div>
          </div>

          {/* TABLE */}
          <div className="overflow-x-auto">
            <table className="w-full min-w-[750px] text-left">
              <thead className="bg-[#F8FAFD]">
                <tr className="text-xs font-bold uppercase tracking-wider text-gray-500">
                  <th className="px-5 py-4">User</th>
                  <th className="px-5 py-4">Role</th>
                  <th className="px-5 py-4">Joined</th>
                  <th className="px-5 py-4">Status</th>
                  <th className="px-5 py-4 text-right">Action</th>
                </tr>
              </thead>

              <tbody className="divide-y divide-gray-100">
                {usersLoading ? (
                  <tr>
                    <td colSpan={5} className="py-14 text-center">
                      <Loader2
                        size={26}
                        className="mx-auto animate-spin text-[#315A9B]"
                      />
                      <p className="mt-3 text-sm text-gray-500">
                        Loading users...
                      </p>
                    </td>
                  </tr>
                ) : users.length === 0 ? (
                  <tr>
                    <td
                      colSpan={5}
                      className="py-14 text-center text-sm text-gray-500"
                    >
                      No users found.
                    </td>
                  </tr>
                ) : (
                  users.map((user) => (
                    <tr
                      key={user._id}
                      className="transition hover:bg-gray-50/70"
                    >
                      <td className="px-5 py-4">
                        <div className="flex items-center gap-3">
                          <div className="flex h-10 w-10 shrink-0 items-center justify-center overflow-hidden rounded-full bg-[#EEF3FA] text-sm font-bold text-[#315A9B]">
                            {user.avatar ? (
                              <img
                                src={user.avatar}
                                alt={user.name || "User"}
                                className="h-full w-full object-cover"
                              />
                            ) : (
                              user.name?.charAt(0)?.toUpperCase() || "U"
                            )}
                          </div>

                          <div className="min-w-0">
                            <p className="truncate text-sm font-bold text-[#101522]">
                              {user.name}
                            </p>

                            <p className="max-w-[230px] truncate text-xs text-gray-500">
                              {user.email}
                            </p>
                          </div>
                        </div>
                      </td>

                      <td className="px-5 py-4">
                        <span
                          className={`rounded-lg px-2.5 py-1 text-xs font-semibold ${
                            user.role === "admin"
                              ? "bg-blue-50 text-blue-700"
                              : "bg-gray-100 text-gray-600"
                          }`}
                        >
                          {user.role || "user"}
                        </span>
                      </td>

                      <td className="px-5 py-4 text-sm text-gray-600">
                        {formatDate(user.createdAt)}
                      </td>

                      <td className="px-5 py-4">
                        <span
                          className={`inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1 text-xs font-semibold ${
                            user.status === "suspended"
                              ? "bg-red-50 text-red-700"
                              : "bg-green-50 text-green-700"
                          }`}
                        >
                          <span
                            className={`h-1.5 w-1.5 rounded-full ${
                              user.status === "suspended"
                                ? "bg-red-500"
                                : "bg-green-500"
                            }`}
                          />
                          {user.status || "active"}
                        </span>
                      </td>

                      <td className="px-5 py-4 text-right">
                        <button
                          onClick={() => handleStatusChange(user)}
                          disabled={
                            updatingId === user._id ||
                            user._id ===
                              useAuthStore.getState().user?._id ||
                            user._id ===
                              useAuthStore.getState().user?.id
                          }
                          className={`inline-flex items-center justify-center gap-2 rounded-lg px-3 py-2 text-xs font-bold transition disabled:cursor-not-allowed disabled:opacity-40 ${
                            user.status === "suspended"
                              ? "bg-blue-50 text-blue-700 hover:bg-blue-100"
                              : "bg-red-50 text-red-600 hover:bg-red-100"
                          }`}
                        >
                          {updatingId === user._id ? (
                            <Loader2
                              size={14}
                              className="animate-spin"
                            />
                          ) : (
                            <Ban size={14} />
                          )}

                          {user.status === "suspended"
                            ? "Activate"
                            : "Suspend"}
                        </button>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>

          {/* PAGINATION */}
          <div className="flex flex-col items-center justify-between gap-3 border-t border-gray-100 px-5 py-4 sm:flex-row">
            <p className="text-xs text-gray-500">
              Total {pagination.totalUsers || 0} users
              {" Â· "}
              Page {pagination.currentPage || page} of{" "}
              {pagination.totalPages || 1}
            </p>

            <div className="flex items-center gap-2">
              <button
                onClick={() =>
                  setPage((previous) => Math.max(1, previous - 1))
                }
                disabled={page <= 1 || usersLoading}
                className="rounded-lg border border-gray-200 p-2 text-gray-600 transition hover:bg-gray-50 disabled:opacity-40"
              >
                <ChevronLeft size={18} />
              </button>

              <span className="min-w-8 text-center text-sm font-semibold text-[#142B55]">
                {page}
              </span>

              <button
                onClick={() =>
                  setPage((previous) =>
                    Math.min(
                      pagination.totalPages || 1,
                      previous + 1
                    )
                  )
                }
                disabled={
                  page >= (pagination.totalPages || 1) ||
                  usersLoading
                }
                className="rounded-lg border border-gray-200 p-2 text-gray-600 transition hover:bg-gray-50 disabled:opacity-40"
              >
                <ChevronRight size={18} />
              </button>
            </div>
          </div>
        </section>

        <div className="flex items-center gap-2 pb-4 text-xs text-gray-400">
          <LayoutDashboard size={14} />
          MeetFlow Administration Panel
        </div>
      </div>
    </div>
  );
}



