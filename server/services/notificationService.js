
import Notification from "../models/Notification.js";
import User from "../models/User.js";

const PREFERENCE_BY_TYPE = {
  meeting_reminder: "meetingReminders",
  meeting_invite: "meetingUpdates",
  meeting_started: "meetingUpdates",
  meeting_ended: "meetingUpdates",
  meeting_updated: "meetingUpdates",
  meeting_cancelled: "meetingUpdates",
  missed_meeting: "meetingUpdates",
  participant_joined: "meetingUpdates",
};

const shouldDeliverInApp = async (recipientId, type) => {
  // Always verify that the recipient exists and is active.
  const user = await User.findById(recipientId)
    .select("notificationPreferences status")
    .lean();

  if (!user || user.status !== "active") {
    return false;
  }

  const prefKey = PREFERENCE_BY_TYPE[type];

  // Types without a dedicated preference remain enabled by default.
  if (!prefKey) return true;

  return user.notificationPreferences?.[prefKey] !== false;
};

export const getUnreadNotificationCount = async (recipientId) => {
  return Notification.countDocuments({
    recipient: recipientId,
    isRead: false,
  });
};

export const createNotification = async ({
  recipient,
  sender = null,
  type = "system",
  title,
  message,
  relatedMeeting = null,
  relatedUser = null,
  link = "",
  io = null,
  respectPreferences = true,
}) => {
  if (!recipient || !title?.trim() || !message?.trim()) {
    throw new Error("Recipient, title and message are required");
  }

  if (respectPreferences) {
    const allowed = await shouldDeliverInApp(recipient, type);

    if (!allowed) return null;
  }

  const notification = await Notification.create({
    recipient,
    sender,
    type,
    title: title.trim(),
    message: message.trim(),
    relatedMeeting: relatedMeeting || null,
    relatedUser: relatedUser || sender || null,
    link: link || "",
  });

  const populatedNotification = await Notification.findById(notification._id)
    .populate("sender", "name email avatar")
    .populate("relatedUser", "name email avatar")
    .populate("relatedMeeting", "title meetingCode status scheduledAt");

  const unreadCount = await getUnreadNotificationCount(recipient);

  if (io) {
    io.to(String(recipient)).emit("notification:new", {
      notification: populatedNotification,
      unreadCount,
    });
  }

  return populatedNotification;
};

export const notifyManyUsers = async ({
  recipients = [],
  sender = null,
  type = "system",
  title,
  message,
  relatedMeeting = null,
  relatedUser = null,
  link = "",
  io = null,
  respectPreferences = true,
}) => {
  const uniqueIds = [
    ...new Set(
      recipients
        .map((id) => id?.toString())
        .filter((id) => id && id !== sender?.toString())
    ),
  ];

  const results = await Promise.allSettled(
    uniqueIds.map((recipientId) =>
      createNotification({
        recipient: recipientId,
        sender,
        type,
        title,
        message,
        relatedMeeting,
        relatedUser,
        link,
        io,
        respectPreferences,
      })
    )
  );

  return results
    .filter((result) => result.status === "fulfilled" && result.value)
    .map((result) => result.value);
};
