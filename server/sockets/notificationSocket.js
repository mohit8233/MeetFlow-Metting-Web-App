import mongoose from "mongoose";
import Notification from "../models/Notification.js";
import { getUnreadNotificationCount } from "../services/notificationService.js";

export const registerNotificationSocket = (io, socket) => {
  // MARK NOTIFICATION AS READ
  socket.on(
    "notification:read",
    async ({ notificationId } = {}, callback) => {
      try {
        if (
          !notificationId ||
          !mongoose.isValidObjectId(notificationId)
        ) {
          return callback?.({
            success: false,
            message: "Invalid notification ID",
          });
        }

        const now = new Date();

        const notification = await Notification.findOneAndUpdate(
          {
            _id: notificationId,
            recipient: socket.user._id,
          },
          {
            $set: {
              isRead: true,
              readAt: now,
            },
          },
          {
            new: true,
            runValidators: true,
          }
        );

        if (!notification) {
          return callback?.({
            success: false,
            message: "Notification not found",
          });
        }

        const unreadCount = await getUnreadNotificationCount(
          socket.user._id
        );

        io.to(socket.user._id.toString()).emit("notification:read", {
          notificationId: notification._id.toString(),
          readAt: notification.readAt,
          unreadCount,
        });

        return callback?.({
          success: true,
          message: "Notification marked as read",
          notificationId: notification._id.toString(),
          unreadCount,
        });
      } catch (error) {
        console.error("Notification socket error:", error);

        return callback?.({
          success: false,
          message: "Unable to update notification",
        });
      }
    }
  );
};
