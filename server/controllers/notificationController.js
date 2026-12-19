import mongoose from "mongoose";
import Notification from "../models/Notification.js";
import { getUnreadNotificationCount } from "../services/notificationService.js";

// GET NOTIFICATIONS (with pagination and optional unread filter)
export const getNotifications = async (req, res, next) => {
  try {
    const page = Math.max(1, Number.parseInt(req.query.page, 10) || 1);
    const limit = Math.min(
      50,
      Math.max(1, Number.parseInt(req.query.limit, 10) || 25)
    );
    const filterParam = req.query.filter === "unread" ? "unread" : "all";

    const query = { recipient: req.user._id };
    if (filterParam === "unread") {
      query.isRead = false;
    }

    const skip = (page - 1) * limit;

    const [notifications, totalCount, unreadCount] = await Promise.all([
      Notification.find(query)
        .populate("sender", "name email avatar")
        .populate("relatedUser", "name email avatar")
        .populate("relatedMeeting", "title meetingCode status scheduledAt")
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(limit)
        .lean(),
      Notification.countDocuments(query),
      getUnreadNotificationCount(req.user._id),
    ]);

    res.json({
      success: true,
      message: "Notifications fetched successfully",
      unreadCount,
      notifications,
      pagination: {
        page,
        limit,
        totalCount,
        totalPages: Math.ceil(totalCount / limit) || 1,
        hasMore: page * limit < totalCount,
      },
    });
  } catch (error) {
    next(error);
  }
};

// GET UNREAD NOTIFICATION COUNT
export const getUnreadCount = async (req, res, next) => {
  try {
    const unreadCount = await getUnreadNotificationCount(req.user._id);

    res.json({
      success: true,
      message: "Unread notification count fetched",
      unreadCount,
    });
  } catch (error) {
    next(error);
  }
};

// MARK SINGLE NOTIFICATION AS READ
export const markNotificationRead = async (req, res, next) => {
  try {
    const { id } = req.params;

    if (!mongoose.isValidObjectId(id)) {
      return res.status(400).json({
        success: false,
        message: "Invalid notification ID",
      });
    }

    const now = new Date();

    const notification = await Notification.findOneAndUpdate(
      {
        _id: id,
        recipient: req.user._id,
      },
      {
        $set: {
          isRead: true,
          readAt: now,
        },
      },
      { new: true }
    )
      .populate("sender", "name email avatar")
      .populate("relatedUser", "name email avatar")
      .populate("relatedMeeting", "title meetingCode status scheduledAt");

    if (!notification) {
      return res.status(404).json({
        success: false,
        message: "Notification not found",
      });
    }

    const unreadCount = await getUnreadNotificationCount(req.user._id);
    const io = req.app.get("io");

    io?.to(req.user._id.toString()).emit("notification:read", {
      notificationId: notification._id.toString(),
      readAt: notification.readAt,
      unreadCount,
    });

    res.json({
      success: true,
      message: "Notification marked as read",
      notification,
      unreadCount,
    });
  } catch (error) {
    next(error);
  }
};

// MARK ALL AS READ
export const markAllNotificationsRead = async (req, res, next) => {
  try {
    const now = new Date();

    const result = await Notification.updateMany(
      {
        recipient: req.user._id,
        isRead: false,
      },
      {
        $set: {
          isRead: true,
          readAt: now,
        },
      }
    );

    const io = req.app.get("io");

    io?.to(req.user._id.toString()).emit("notification:read-all", {
      unreadCount: 0,
      readAt: now,
    });

    res.json({
      success: true,
      message: "All notifications marked as read",
      modifiedCount: result.modifiedCount,
      unreadCount: 0,
    });
  } catch (error) {
    next(error);
  }
};

// DELETE SINGLE NOTIFICATION
export const deleteNotification = async (req, res, next) => {
  try {
    const { id } = req.params;

    if (!mongoose.isValidObjectId(id)) {
      return res.status(400).json({
        success: false,
        message: "Invalid notification ID",
      });
    }

    const notification = await Notification.findOneAndDelete({
      _id: id,
      recipient: req.user._id,
    });

    if (!notification) {
      return res.status(404).json({
        success: false,
        message: "Notification not found",
      });
    }

    const unreadCount = await getUnreadNotificationCount(req.user._id);
    const io = req.app.get("io");

    io?.to(req.user._id.toString()).emit("notification:deleted", {
      notificationId: notification._id.toString(),
      unreadCount,
    });

    res.json({
      success: true,
      message: "Notification deleted",
      unreadCount,
    });
  } catch (error) {
    next(error);
  }
};

// DELETE ALL NOTIFICATIONS
export const deleteAllNotifications = async (req, res, next) => {
  try {
    const result = await Notification.deleteMany({
      recipient: req.user._id,
    });

    const io = req.app.get("io");

    io?.to(req.user._id.toString()).emit("notification:deleted", {
      all: true,
      unreadCount: 0,
    });

    res.json({
      success: true,
      message: "All notifications cleared",
      deletedCount: result.deletedCount,
      unreadCount: 0,
    });
  } catch (error) {
    next(error);
  }
};
