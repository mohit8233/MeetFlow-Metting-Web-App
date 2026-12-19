
"use client";

import { useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { motion } from "framer-motion";
import {
  Bell,
  Check,
  CheckCheck,
  Trash2,
  RefreshCw,
  Loader2,
  AlertCircle,
  X,
} from "lucide-react";

import notificationService from "@/services/notificationService";
import { getSocket } from "@/lib/socket";
import useAuthStore from "@/store/authStore";

import {
  getNotificationIcon,
  formatNotificationDate,
} from "@/components/layout/NotificationBell";

export default function NotificationsPage() {
  const router = useRouter();

  const timezone = useAuthStore(
    (state) => state.user?.preferences?.timezone
  );

  const [notifications, setNotifications] = useState([]);
  const [unreadCount, setUnreadCount] = useState(0);

  const [filter, setFilter] = useState("all");
  const [page, setPage] = useState(1);
  const [hasMore, setHasMore] = useState(false);

  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [actionLoading, setActionLoading] = useState("");

  const [confirmClear, setConfirmClear] = useState(false);
  const [error, setError] = useState("");

  // Fetch notifications
  const loadNotifications = useCallback(
    async (pageNum = 1, append = false) => {
      try {
        if (append) {
          setLoadingMore(true);
        } else {
          setLoading(true);
        }

        setError("");

        const data = await notificationService.getNotifications({
          page: pageNum,
          limit: 20,
          filter,
        });

        const incoming = data.notifications || [];

        setNotifications((prev) =>
          append
            ? [
                ...prev,
                ...incoming.filter(
                  (item) =>
                    !prev.some(
                      (existing) => existing._id === item._id
                    )
                ),
              ]
            : incoming
        );

        setUnreadCount(data.unreadCount || 0);
        setPage(data.pagination?.page || pageNum);
        setHasMore(Boolean(data.pagination?.hasMore));
      } catch (err) {
        setError(
          err.response?.data?.message ||
            "Unable to load notifications."
        );
      } finally {
        setLoading(false);
        setLoadingMore(false);
      }
    },
    [filter]
  );

  useEffect(() => {
    loadNotifications(1, false);
  }, [loadNotifications]);

  // Socket.IO real-time notifications
  useEffect(() => {
    let socket;

    try {
      socket = getSocket();
    } catch {
      return;
    }

    if (!socket) return;

    const handleNew = ({
      notification,
      unreadCount: nextUnread,
    } = {}) => {
      if (notification) {
        setNotifications((prev) => {
          if (
            prev.some(
              (item) => item._id === notification._id
            )
          ) {
            return prev;
          }

          if (filter === "unread" && notification.isRead) {
            return prev;
          }

          return [notification, ...prev];
        });
      }

      if (typeof nextUnread === "number") {
        setUnreadCount(nextUnread);
      }
    };

    const handleRead = ({
      notificationId,
      readAt,
      unreadCount: nextUnread,
    } = {}) => {
      if (notificationId) {
        setNotifications((prev) =>
          prev
            .map((item) =>
              item._id === notificationId
                ? {
                    ...item,
                    isRead: true,
                    readAt,
                  }
                : item
            )
            .filter((item) =>
              filter === "unread" ? !item.isRead : true
            )
        );
      }

      if (typeof nextUnread === "number") {
        setUnreadCount(nextUnread);
      }
    };

    const handleReadAll = () => {
      setNotifications((prev) =>
        filter === "unread"
          ? []
          : prev.map((item) => ({
              ...item,
              isRead: true,
            }))
      );

      setUnreadCount(0);
    };

    const handleDeleted = ({
      notificationId,
      all,
      unreadCount: nextUnread,
    } = {}) => {
      if (all) {
        setNotifications([]);
        setUnreadCount(0);
        setPage(1);
        setHasMore(false);
        return;
      }

      if (notificationId) {
        setNotifications((prev) =>
          prev.filter(
            (item) => item._id !== notificationId
          )
        );
      }

      if (typeof nextUnread === "number") {
        setUnreadCount(nextUnread);
      }
    };

    socket.on("notification:new", handleNew);
    socket.on("notification:read", handleRead);
    socket.on("notification:read-all", handleReadAll);
    socket.on("notification:deleted", handleDeleted);

    if (!socket.connected) {
      socket.connect();
    }

    return () => {
      socket.off("notification:new", handleNew);
      socket.off("notification:read", handleRead);
      socket.off("notification:read-all", handleReadAll);
      socket.off("notification:deleted", handleDeleted);
    };
  }, [filter]);

  // Mark one notification as read
  const handleMarkRead = async (id) => {
    try {
      setActionLoading(id);

      // Correct service method
      const data =
        await notificationService.markNotificationRead(id);

      setNotifications((prev) =>
        prev
          .map((item) =>
            item._id === id
              ? {
                  ...item,
                  isRead: true,
                  readAt:
                    data.notification?.readAt ||
                    new Date().toISOString(),
                }
              : item
          )
          .filter((item) =>
            filter === "unread" ? !item.isRead : true
          )
      );

      if (typeof data.unreadCount === "number") {
        setUnreadCount(data.unreadCount);
      }

      return true;
    } catch (err) {
      setError(
        err.response?.data?.message ||
          "Failed to mark as read."
      );

      return false;
    } finally {
      setActionLoading("");
    }
  };

  // Mark all notifications as read
  const handleMarkAllRead = async () => {
    try {
      setActionLoading("all");

      // Correct service method
      await notificationService.markAllNotificationsRead();

      setNotifications((prev) =>
        filter === "unread"
          ? []
          : prev.map((item) => ({
              ...item,
              isRead: true,
            }))
      );

      setUnreadCount(0);
    } catch (err) {
      setError(
        err.response?.data?.message ||
          "Failed to mark all as read."
      );
    } finally {
      setActionLoading("");
    }
  };

  // Delete one notification
  const handleDelete = async (id) => {
    try {
      setActionLoading(id);

      const data =
        await notificationService.deleteNotification(id);

      setNotifications((prev) =>
        prev.filter((item) => item._id !== id)
      );

      if (typeof data.unreadCount === "number") {
        setUnreadCount(data.unreadCount);
      }
    } catch (err) {
      setError(
        err.response?.data?.message ||
          "Failed to delete notification."
      );
    } finally {
      setActionLoading("");
    }
  };

  // Clear all notifications
  const handleClearAll = async () => {
    try {
      setActionLoading("clear");

      // Correct service method
      await notificationService.deleteAllNotifications();

      setNotifications([]);
      setUnreadCount(0);
      setPage(1);
      setHasMore(false);
      setConfirmClear(false);
    } catch (err) {
      setError(
        err.response?.data?.message ||
          "Failed to clear notifications."
      );
    } finally {
      setActionLoading("");
    }
  };

  // Open notification destination
  const handleOpenLink = async (notification) => {
    if (!notification.isRead) {
      const success = await handleMarkRead(
        notification._id
      );

      if (!success) return;
    }

    if (notification.link) {
      router.push(notification.link);
    } else if (notification.relatedMeeting?._id) {
      router.push(
        `/meeting/${notification.relatedMeeting._id}`
      );
    }
  };

  return (
    <main className="min-h-screen bg-[#F5F7FB] px-4 py-6 text-[#101522] sm:px-6 lg:px-9 lg:py-9">
      <div className="mx-auto max-w-4xl">
        {/* Header */}
        <motion.div
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          className="mb-7 flex flex-col justify-between gap-4 sm:flex-row sm:items-center"
        >
          <div>
            <p className="mb-2 text-xs font-bold uppercase tracking-widest text-[#315A9B]">
              NOTIFICATION CENTER
            </p>

            <h1 className="text-3xl font-extrabold sm:text-4xl">
              Notifications
            </h1>

            <p className="mt-2 text-sm text-gray-500">
              {unreadCount} unread notification
              {unreadCount === 1 ? "" : "s"}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {unreadCount > 0 && (
              <button
                onClick={handleMarkAllRead}
                disabled={actionLoading === "all"}
                className="flex items-center gap-2 rounded-xl border border-gray-200 bg-white px-4 py-2.5 text-xs font-bold text-[#142B55] transition hover:bg-[#EEF3FA] disabled:opacity-50"
              >
                {actionLoading === "all" ? (
                  <Loader2
                    size={15}
                    className="animate-spin"
                  />
                ) : (
                  <CheckCheck size={15} />
                )}
                Mark all read
              </button>
            )}

            {notifications.length > 0 && (
              <button
                onClick={() => setConfirmClear(true)}
                className="flex items-center gap-2 rounded-xl border border-red-200 bg-white px-4 py-2.5 text-xs font-bold text-red-600 transition hover:bg-red-50"
              >
                <Trash2 size={15} />
                Clear all
              </button>
            )}

            <button
              onClick={() => loadNotifications(1, false)}
              disabled={loading}
              className="flex items-center gap-2 rounded-xl bg-[#142B55] px-4 py-2.5 text-xs font-bold text-white transition hover:bg-[#203D70] disabled:opacity-50"
            >
              <RefreshCw
                size={15}
                className={loading ? "animate-spin" : ""}
              />
              Refresh
            </button>
          </div>
        </motion.div>

        {/* Error */}
        {error && (
          <div className="mb-5 flex items-center gap-3 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-600">
            <AlertCircle size={18} />

            <span className="flex-1">{error}</span>

            <button onClick={() => setError("")}>
              <X size={16} />
            </button>
          </div>
        )}

        {/* Notification List */}
        <div className="overflow-hidden rounded-2xl border border-gray-100 bg-white shadow-sm">
          {/* Filters */}
          <div className="flex items-center gap-2 border-b border-gray-100 p-4">
            {["all", "unread"].map((tab) => (
              <button
                key={tab}
                onClick={() => setFilter(tab)}
                className={`rounded-xl px-4 py-2 text-xs font-bold capitalize transition ${
                  filter === tab
                    ? "bg-[#142B55] text-white"
                    : "bg-gray-100 text-gray-600 hover:bg-gray-200"
                }`}
              >
                {tab}
              </button>
            ))}
          </div>

          {/* Loading */}
          {loading ? (
            <div className="space-y-3 p-5">
              {[1, 2, 3, 4].map((i) => (
                <div
                  key={i}
                  className="flex animate-pulse gap-4 rounded-xl bg-gray-50 p-4"
                >
                  <div className="h-11 w-11 rounded-xl bg-gray-200" />

                  <div className="flex-1 space-y-2">
                    <div className="h-4 w-1/3 rounded bg-gray-200" />
                    <div className="h-3 w-3/4 rounded bg-gray-200" />
                  </div>
                </div>
              ))}
            </div>
          ) : notifications.length === 0 ? (
            <div className="px-6 py-16 text-center">
              <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-2xl bg-[#EEF3FA] text-[#315A9B]">
                <Bell size={28} />
              </div>

              <h3 className="mt-4 text-lg font-bold">
                {filter === "unread"
                  ? "No unread notifications"
                  : "No notifications yet"}
              </h3>

              <p className="mt-1 text-sm text-gray-500">
                Meeting invitations, reminders, and contact
                updates will appear here.
              </p>
            </div>
          ) : (
            <div className="divide-y divide-gray-100">
              {notifications.map((notification) => {
                const Icon = getNotificationIcon(
                  notification.type
                );

                const busy =
                  actionLoading === notification._id;

                return (
                  <div
                    key={notification._id}
                    className={`flex items-start gap-4 p-5 transition hover:bg-[#FAFBFD] ${
                      !notification.isRead
                        ? "bg-[#F4F7FC]"
                        : ""
                    }`}
                  >
                    <button
                      onClick={() =>
                        handleOpenLink(notification)
                      }
                      className="flex min-w-0 flex-1 items-start gap-4 text-left"
                    >
                      <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-[#EEF3FA] text-[#315A9B]">
                        <Icon size={20} />
                      </div>

                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-2">
                          <h3 className="truncate text-sm font-bold text-[#101522]">
                            {notification.title}
                          </h3>

                          {!notification.isRead && (
                            <span className="h-2 w-2 shrink-0 rounded-full bg-[#315A9B]" />
                          )}
                        </div>

                        <p className="mt-1 text-sm text-gray-600">
                          {notification.message}
                        </p>

                        <p className="mt-2 text-xs text-gray-400">
                          {formatNotificationDate(
                            notification.createdAt,
                            timezone
                          )}
                        </p>
                      </div>
                    </button>

                    <div className="flex shrink-0 items-center gap-1">
                      {!notification.isRead && (
                        <button
                          onClick={() =>
                            handleMarkRead(notification._id)
                          }
                          disabled={busy}
                          title="Mark as read"
                          className="rounded-lg p-2 text-gray-400 hover:bg-[#EEF3FA] hover:text-[#315A9B] disabled:opacity-50"
                        >
                          {busy ? (
                            <Loader2
                              size={16}
                              className="animate-spin"
                            />
                          ) : (
                            <Check size={16} />
                          )}
                        </button>
                      )}

                      <button
                        onClick={() =>
                          handleDelete(notification._id)
                        }
                        disabled={busy}
                        title="Delete"
                        className="rounded-lg p-2 text-gray-400 hover:bg-red-50 hover:text-red-500 disabled:opacity-50"
                      >
                        {busy ? (
                          <Loader2
                            size={16}
                            className="animate-spin"
                          />
                        ) : (
                          <Trash2 size={16} />
                        )}
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          {/* Load More */}
          {hasMore && !loading && (
            <div className="border-t border-gray-100 p-4 text-center">
              <button
                onClick={() =>
                  loadNotifications(page + 1, true)
                }
                disabled={loadingMore}
                className="rounded-xl bg-[#EEF3FA] px-5 py-2.5 text-xs font-bold text-[#142B55] hover:bg-[#DCE6F5] disabled:opacity-50"
              >
                {loadingMore ? (
                  <span className="flex items-center gap-2">
                    <Loader2
                      size={14}
                      className="animate-spin"
                    />
                    Loading...
                  </span>
                ) : (
                  "Load more"
                )}
              </button>
            </div>
          )}
        </div>
      </div>

      {/* Clear All Confirmation */}
      {confirmClear && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#101522]/50 p-4"
          onClick={() => setConfirmClear(false)}
        >
          <div
            onClick={(event) => event.stopPropagation()}
            className="w-full max-w-sm rounded-2xl bg-white p-6 shadow-2xl"
          >
            <h3 className="text-lg font-bold">
              Clear all notifications?
            </h3>

            <p className="mt-2 text-sm text-gray-500">
              This will permanently remove all notifications
              from your inbox.
            </p>

            <div className="mt-6 flex gap-3">
              <button
                onClick={() => setConfirmClear(false)}
                disabled={actionLoading === "clear"}
                className="flex-1 rounded-xl bg-gray-100 py-2.5 text-sm font-bold text-gray-600 disabled:opacity-50"
              >
                Cancel
              </button>

              <button
                onClick={handleClearAll}
                disabled={actionLoading === "clear"}
                className="flex-1 rounded-xl bg-red-600 py-2.5 text-sm font-bold text-white disabled:opacity-50"
              >
                {actionLoading === "clear"
                  ? "Clearing..."
                  : "Clear all"}
              </button>
            </div>
          </div>
        </div>
      )}
    </main>
  );
}
