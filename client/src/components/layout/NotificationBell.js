
"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Bell,
  Check,
  CheckCheck,
  Trash2,
  X,
  Loader2,
  Video,
  UserPlus,
  Info,
  CalendarDays,
  Clock,
  PhoneMissed,
  Edit3,
  XCircle,
  PhoneOff,
  ArrowRight,
} from "lucide-react";

import notificationService from "@/services/notificationService";
import { getSocket } from "@/lib/socket";
import useAuthStore from "@/store/authStore";

export const getNotificationIcon = (type) => {
  switch (type) {
    case "contact_request":
      return UserPlus;
    case "contact_accepted":
      return Check;
    case "meeting_invite":
    case "meeting_started":
      return Video;
    case "meeting_ended":
      return PhoneOff;
    case "meeting_reminder":
      return Clock;
    case "missed_meeting":
      return PhoneMissed;
    case "meeting_updated":
      return Edit3;
    case "meeting_cancelled":
      return XCircle;
    case "participant_joined":
      return CalendarDays;
    default:
      return Info;
  }
};

export const formatNotificationDate = (date, timezone) => {
  if (!date) return "";

  const value = new Date(date);

  if (Number.isNaN(value.getTime())) return "";

  try {
    return value.toLocaleString("en-IN", {
      day: "numeric",
      month: "short",
      hour: "numeric",
      minute: "2-digit",
      ...(timezone ? { timeZone: timezone } : {}),
    });
  } catch {
    return value.toLocaleString("en-IN", {
      day: "numeric",
      month: "short",
      hour: "numeric",
      minute: "2-digit",
    });
  }
};

export default function NotificationBell() {
  const router = useRouter();

  const timezone = useAuthStore(
    (state) => state.user?.preferences?.timezone
  );

  const [notifications, setNotifications] = useState([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [open, setOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const [actionLoading, setActionLoading] = useState("");
  const [error, setError] = useState("");

  // LOAD NOTIFICATIONS
  const loadNotifications = useCallback(async () => {
    try {
      setLoading(true);
      setError("");

      const data = await notificationService.getNotifications({
        page: 1,
        limit: 20,
      });

      setNotifications(data.notifications || []);
      setUnreadCount(data.unreadCount || 0);
    } catch (err) {
      console.error("Notification loading error:", err);
      setError("Unable to load notifications.");
    } finally {
      setLoading(false);
    }
  }, []);

  // SOCKET.IO REAL-TIME UPDATES
  useEffect(() => {
    loadNotifications();

    let socket;

    try {
      socket = getSocket();
    } catch (err) {
      console.error("Notification socket error:", err.message);
      return;
    }

    if (!socket) return;

    const handleNewNotification = (payload) => {
      const notification =
        payload?.notification ||
        (payload?._id ? payload : null);

      if (notification) {
        setNotifications((previous) => {
          const exists = previous.some(
            (item) => item._id === notification._id
          );

          if (exists) return previous;

          return [notification, ...previous].slice(0, 30);
        });
      }

      if (typeof payload?.unreadCount === "number") {
        setUnreadCount(payload.unreadCount);
      } else {
        setUnreadCount((previous) => previous + 1);
      }
    };

    const handleNotificationRead = ({
      notificationId,
      readAt,
      unreadCount: nextUnread,
    } = {}) => {
      if (notificationId) {
        setNotifications((previous) =>
          previous.map((item) =>
            item._id === notificationId
              ? {
                  ...item,
                  isRead: true,
                  readAt: readAt || new Date().toISOString(),
                }
              : item
          )
        );
      }

      if (typeof nextUnread === "number") {
        setUnreadCount(nextUnread);
      }
    };

    const handleNotificationReadAll = ({
      unreadCount: nextUnread,
    } = {}) => {
      setNotifications((previous) =>
        previous.map((item) => ({
          ...item,
          isRead: true,
          readAt: item.readAt || new Date().toISOString(),
        }))
      );

      setUnreadCount(
        typeof nextUnread === "number" ? nextUnread : 0
      );
    };

    const handleNotificationDeleted = ({
      notificationId,
      all,
      unreadCount: nextUnread,
    } = {}) => {
      if (all) {
        setNotifications([]);
        setUnreadCount(0);
        return;
      }

      if (notificationId) {
        setNotifications((previous) =>
          previous.filter(
            (item) => item._id !== notificationId
          )
        );
      }

      if (typeof nextUnread === "number") {
        setUnreadCount(nextUnread);
      }
    };

    socket.on("notification:new", handleNewNotification);
    socket.on("notification:read", handleNotificationRead);
    socket.on("notification:read-all", handleNotificationReadAll);
    socket.on("notification:deleted", handleNotificationDeleted);

    if (!socket.connected) {
      socket.connect();
    }

    return () => {
      socket.off("notification:new", handleNewNotification);
      socket.off("notification:read", handleNotificationRead);
      socket.off("notification:read-all", handleNotificationReadAll);
      socket.off("notification:deleted", handleNotificationDeleted);
    };
  }, [loadNotifications]);

  // MARK SINGLE NOTIFICATION AS READ
  const markAsRead = async (notificationId) => {
    try {
      setActionLoading(notificationId);

      const data =
        await notificationService.markNotificationRead(
          notificationId
        );

      setNotifications((previous) =>
        previous.map((item) =>
          item._id === notificationId
            ? {
                ...item,
                isRead: true,
                readAt:
                  data.notification?.readAt ||
                  new Date().toISOString(),
              }
            : item
        )
      );

      if (typeof data.unreadCount === "number") {
        setUnreadCount(data.unreadCount);
      } else {
        setUnreadCount((previous) =>
          Math.max(0, previous - 1)
        );
      }
    } catch (err) {
      console.error("Mark notification read error:", err);
    } finally {
      setActionLoading("");
    }
  };

  // MARK ALL AS READ
  const markAllAsRead = async () => {
    try {
      setActionLoading("all");

      await notificationService.markAllNotificationsRead();

      setNotifications((previous) =>
        previous.map((item) => ({
          ...item,
          isRead: true,
          readAt: item.readAt || new Date().toISOString(),
        }))
      );

      setUnreadCount(0);
    } catch (err) {
      console.error("Mark all notifications read error:", err);
    } finally {
      setActionLoading("");
    }
  };

  // DELETE SINGLE NOTIFICATION
  const deleteNotification = async (notificationId) => {
    try {
      setActionLoading(notificationId);

      const notification = notifications.find(
        (item) => item._id === notificationId
      );

      const data =
        await notificationService.deleteNotification(
          notificationId
        );

      setNotifications((previous) =>
        previous.filter(
          (item) => item._id !== notificationId
        )
      );

      if (typeof data.unreadCount === "number") {
        setUnreadCount(data.unreadCount);
      } else if (notification && !notification.isRead) {
        setUnreadCount((previous) =>
          Math.max(0, previous - 1)
        );
      }
    } catch (err) {
      console.error("Delete notification error:", err);
    } finally {
      setActionLoading("");
    }
  };

  // CLEAR ALL NOTIFICATIONS
  const clearAll = async () => {
    try {
      setActionLoading("clear");

      await notificationService.deleteAllNotifications();

      setNotifications([]);
      setUnreadCount(0);
    } catch (err) {
      console.error("Clear notifications error:", err);
    } finally {
      setActionLoading("");
    }
  };

  // NOTIFICATION CLICK
  const handleNotificationClick = async (notification) => {
    if (!notification.isRead) {
      await markAsRead(notification._id);
    }

    setOpen(false);

    if (notification.link) {
      router.push(notification.link);
    } else if (notification.relatedMeeting?._id) {
      router.push(
        `/meeting/${notification.relatedMeeting._id}`
      );
    }
  };

  return (
    <div className="relative">
      {/* NOTIFICATION BUTTON */}
      <button
        onClick={() => {
          const next = !open;
          setOpen(next);

          if (next) loadNotifications();
        }}
        className="relative flex h-10 w-10 items-center justify-center rounded-xl border border-gray-200 bg-white text-[#142B55] transition hover:bg-[#EEF3FA]"
        aria-label="Notifications"
        aria-expanded={open}
      >
        <Bell size={20} />

        {unreadCount > 0 && (
          <span className="absolute -right-1 -top-1 flex h-5 min-w-5 items-center justify-center rounded-full bg-red-500 px-1 text-[10px] font-bold text-white">
            {unreadCount > 99 ? "99+" : unreadCount}
          </span>
        )}
      </button>

      {open && (
        <>
          {/* MOBILE BACKDROP */}
          <button
            aria-label="Close notifications"
            onClick={() => setOpen(false)}
            className="fixed inset-0 z-40 cursor-default bg-black/10"
          />

          {/* NOTIFICATION PANEL */}
          <div className="fixed left-3 right-3 top-[72px] z-50 mx-auto w-auto overflow-hidden rounded-2xl border border-gray-200 bg-white shadow-2xl sm:absolute sm:left-auto sm:right-0 sm:top-14 sm:mx-0 sm:w-[380px]">
            {/* HEADER */}
            <div className="flex items-center justify-between border-b border-gray-100 px-4 py-4">
              <div>
                <h3 className="font-bold text-[#101522]">
                  Notifications
                </h3>

                <p className="mt-0.5 text-xs text-gray-500">
                  {unreadCount} unread notifications
                </p>
              </div>

              <div className="flex items-center gap-1">
                {unreadCount > 0 && (
                  <button
                    onClick={markAllAsRead}
                    disabled={actionLoading === "all"}
                    title="Mark all as read"
                    className="rounded-lg p-2 text-[#315A9B] hover:bg-[#EEF3FA] disabled:opacity-50"
                  >
                    {actionLoading === "all" ? (
                      <Loader2
                        size={17}
                        className="animate-spin"
                      />
                    ) : (
                      <CheckCheck size={18} />
                    )}
                  </button>
                )}

                {notifications.length > 0 && (
                  <button
                    onClick={clearAll}
                    disabled={actionLoading === "clear"}
                    title="Clear all notifications"
                    className="rounded-lg p-2 text-gray-400 hover:bg-red-50 hover:text-red-500 disabled:opacity-50"
                  >
                    {actionLoading === "clear" ? (
                      <Loader2
                        size={17}
                        className="animate-spin"
                      />
                    ) : (
                      <Trash2 size={17} />
                    )}
                  </button>
                )}

                <button
                  onClick={() => setOpen(false)}
                  className="rounded-lg p-2 text-gray-400 hover:bg-gray-100"
                  aria-label="Close"
                >
                  <X size={18} />
                </button>
              </div>
            </div>

            {/* NOTIFICATION LIST */}
            <div className="max-h-[min(420px,65vh)] overflow-y-auto">
              {loading ? (
                <div className="space-y-3 p-4">
                  {[1, 2, 3].map((item) => (
                    <div
                      key={item}
                      className="flex animate-pulse gap-3 rounded-xl bg-gray-50 p-3"
                    >
                      <div className="h-10 w-10 shrink-0 rounded-xl bg-gray-200" />

                      <div className="flex-1 space-y-2">
                        <div className="h-3 w-1/2 rounded bg-gray-200" />
                        <div className="h-3 w-5/6 rounded bg-gray-200" />
                      </div>
                    </div>
                  ))}
                </div>
              ) : error ? (
                <div className="px-5 py-10 text-center">
                  <p className="text-xs font-medium text-red-600">
                    {error}
                  </p>

                  <button
                    onClick={loadNotifications}
                    className="mt-3 rounded-lg bg-[#EEF3FA] px-3 py-1.5 text-xs font-semibold text-[#142B55]"
                  >
                    Retry
                  </button>
                </div>
              ) : notifications.length === 0 ? (
                <div className="px-5 py-12 text-center">
                  <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-[#EEF3FA] text-[#315A9B]">
                    <Bell size={24} />
                  </div>

                  <h4 className="mt-4 font-bold text-[#101522]">
                    You&apos;re all caught up
                  </h4>

                  <p className="mt-1 text-xs text-gray-500">
                    New notifications will appear here.
                  </p>
                </div>
              ) : (
                notifications.map((notification) => {
                  const Icon = getNotificationIcon(
                    notification.type
                  );

                  const busy =
                    actionLoading === notification._id;

                  return (
                    <div
                      key={notification._id}
                      className={`group flex gap-3 border-b border-gray-50 p-4 transition hover:bg-[#F8FAFD] ${
                        !notification.isRead
                          ? "bg-[#F4F7FC]"
                          : ""
                      }`}
                    >
                      <button
                        onClick={() =>
                          handleNotificationClick(notification)
                        }
                        className="flex min-w-0 flex-1 gap-3 text-left"
                      >
                        <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#EEF3FA] text-[#315A9B]">
                          <Icon size={18} />
                        </div>

                        <div className="min-w-0 flex-1">
                          <div className="flex items-center gap-2">
                            <p className="truncate text-sm font-bold text-[#101522]">
                              {notification.title}
                            </p>

                            {!notification.isRead && (
                              <span className="h-2 w-2 shrink-0 rounded-full bg-[#315A9B]" />
                            )}
                          </div>

                          <p className="mt-1 text-xs leading-5 text-gray-500">
                            {notification.message}
                          </p>

                          <p className="mt-2 text-[10px] text-gray-400">
                            {formatNotificationDate(
                              notification.createdAt,
                              timezone
                            )}
                          </p>
                        </div>
                      </button>

                      {/* ACTIONS */}
                      <div className="flex shrink-0 flex-col gap-1">
                        {!notification.isRead && (
                          <button
                            onClick={() =>
                              markAsRead(notification._id)
                            }
                            disabled={busy}
                            title="Mark as read"
                            className="rounded-lg p-1.5 text-gray-400 hover:bg-[#EEF3FA] hover:text-[#315A9B]"
                          >
                            <Check size={15} />
                          </button>
                        )}

                        <button
                          onClick={() =>
                            deleteNotification(notification._id)
                          }
                          disabled={busy}
                          title="Delete notification"
                          className="rounded-lg p-1.5 text-gray-400 hover:bg-red-50 hover:text-red-500"
                        >
                          {busy ? (
                            <Loader2
                              size={15}
                              className="animate-spin"
                            />
                          ) : (
                            <Trash2 size={15} />
                          )}
                        </button>
                      </div>
                    </div>
                  );
                })
              )}
            </div>

            {/* FOOTER */}
            <div className="border-t border-gray-100 px-4 py-3">
              <Link
                href="/notifications"
                onClick={() => setOpen(false)}
                className="flex items-center justify-center gap-1.5 text-xs font-bold text-[#315A9B] transition hover:text-[#142B55]"
              >
                Open Notification Center
                <ArrowRight size={13} />
              </Link>
            </div>
          </div>
        </>
      )}
    </div>
  );
}
