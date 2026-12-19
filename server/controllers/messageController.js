
import mongoose from "mongoose";
import Message from "../models/Message.js";
import Meeting from "../models/Meeting.js";
import Participant from "../models/Participant.js";

// Check meeting access and chat permission
const checkChatAccess = async (meetingId, userId, res) => {
  if (!mongoose.isValidObjectId(meetingId)) {
    res.status(400).json({
      success: false,
      message: "Invalid meeting ID",
    });
    return null;
  }

  const [meeting, participant] = await Promise.all([
    Meeting.findById(meetingId).select("status settings"),
    Participant.findOne({
      meeting: meetingId,
      user: userId,
      status: "joined",
    }),
  ]);

  if (!meeting || meeting.status === "ended") {
    res.status(404).json({
      success: false,
      message: "Meeting not found or already ended",
    });
    return null;
  }

  if (!participant) {
    res.status(403).json({
      success: false,
      message: "You must be a joined participant",
    });
    return null;
  }

  if (meeting.settings?.allowChat === false) {
    res.status(403).json({
      success: false,
      message: "Chat is disabled for this meeting",
    });
    return null;
  }

  return { meeting, participant };
};

// Populate message data
const populateMessage = async (message) => {
  await message.populate([
    { path: "sender", select: "name avatar" },
    {
      path: "replyTo",
      populate: {
        path: "sender",
        select: "name avatar",
      },
    },
  ]);

  return message;
};

// GET MEETING MESSAGES
export const getMessages = async (req, res, next) => {
  try {
    const { meetingId } = req.params;

    const access = await checkChatAccess(
      meetingId,
      req.user._id,
      res
    );

    if (!access) return;

    const page = Math.max(1, Number(req.query.page) || 1);
    const limit = Math.min(
      100,
      Math.max(1, Number(req.query.limit) || 50)
    );

    const filter = { meeting: meetingId };

    const [totalMessages, messages] = await Promise.all([
      Message.countDocuments(filter),
      Message.find(filter)
        .populate("sender", "name avatar")
        .populate({
          path: "replyTo",
          populate: {
            path: "sender",
            select: "name avatar",
          },
        })
        .sort({ createdAt: -1 })
        .skip((page - 1) * limit)
        .limit(limit)
        .lean(),
    ]);

    messages.reverse();

    return res.status(200).json({
      success: true,
      messages,
      pagination: {
        page,
        limit,
        totalMessages,
        totalPages: Math.ceil(totalMessages / limit),
        hasMore: page * limit < totalMessages,
      },
    });
  } catch (error) {
    next(error);
  }
};

// SEND NEW MESSAGE
export const sendMessage = async (req, res, next) => {
  try {
    const { meetingId } = req.params;
    const { content } = req.body;

    const access = await checkChatAccess(
      meetingId,
      req.user._id,
      res
    );

    if (!access) return;

    if (typeof content !== "string" || !content.trim()) {
      return res.status(400).json({
        success: false,
        message: "Message cannot be empty",
      });
    }

    const trimmedContent = content.trim();

    if (trimmedContent.length > 2000) {
      return res.status(400).json({
        success: false,
        message: "Message cannot exceed 2000 characters",
      });
    }

    const message = await Message.create({
      meeting: meetingId,
      sender: req.user._id,
      content: trimmedContent,
      type: "text",
    });

    await populateMessage(message);

    const io = req.app.get("io");

    io?.to(`meeting:${meetingId}`).emit(
      "chat:new-message",
      message
    );

    return res.status(201).json({
      success: true,
      message,
    });
  } catch (error) {
    next(error);
  }
};

// REPLY TO MESSAGE
export const replyToMessage = async (req, res, next) => {
  try {
    const { meetingId, messageId } = req.params;
    const { content } = req.body;

    const access = await checkChatAccess(
      meetingId,
      req.user._id,
      res
    );

    if (!access) return;

    if (
      !mongoose.isValidObjectId(messageId)
    ) {
      return res.status(400).json({
        success: false,
        message: "Invalid message ID",
      });
    }

    if (typeof content !== "string" || !content.trim()) {
      return res.status(400).json({
        success: false,
        message: "Reply cannot be empty",
      });
    }

    const trimmedContent = content.trim();

    if (trimmedContent.length > 2000) {
      return res.status(400).json({
        success: false,
        message: "Reply cannot exceed 2000 characters",
      });
    }

    const originalMessage = await Message.findOne({
      _id: messageId,
      meeting: meetingId,
      isDeleted: false,
    });

    if (!originalMessage) {
      return res.status(404).json({
        success: false,
        message: "Original message not found",
      });
    }

    const reply = await Message.create({
      meeting: meetingId,
      sender: req.user._id,
      content: trimmedContent,
      type: "text",
      replyTo: originalMessage._id,
    });

    await populateMessage(reply);

    const io = req.app.get("io");

    io?.to(`meeting:${meetingId}`).emit(
      "chat:new-message",
      reply
    );

    return res.status(201).json({
      success: true,
      message: "Reply sent successfully",
      reply,
    });
  } catch (error) {
    next(error);
  }
};

// EDIT OWN MESSAGE
export const editMessage = async (req, res, next) => {
  try {
    const { meetingId, messageId } = req.params;
    const { content } = req.body;

    const access = await checkChatAccess(
      meetingId,
      req.user._id,
      res
    );

    if (!access) return;

    if (!mongoose.isValidObjectId(messageId)) {
      return res.status(400).json({
        success: false,
        message: "Invalid message ID",
      });
    }

    if (typeof content !== "string" || !content.trim()) {
      return res.status(400).json({
        success: false,
        message: "Message cannot be empty",
      });
    }

    const trimmedContent = content.trim();

    if (trimmedContent.length > 2000) {
      return res.status(400).json({
        success: false,
        message: "Message cannot exceed 2000 characters",
      });
    }

    const message = await Message.findOne({
      _id: messageId,
      meeting: meetingId,
      sender: req.user._id,
      isDeleted: false,
      type: "text",
    });

    if (!message) {
      return res.status(404).json({
        success: false,
        message: "Message not found or you cannot edit it",
      });
    }

    message.content = trimmedContent;
    message.isEdited = true;
    message.editedAt = new Date();

    await message.save();
    await populateMessage(message);

    const io = req.app.get("io");

    io?.to(`meeting:${meetingId}`).emit(
      "message:edited",
      message
    );

    return res.status(200).json({
      success: true,
      message: "Message updated successfully",
      updatedMessage: message,
    });
  } catch (error) {
    next(error);
  }
};

// DELETE OWN MESSAGE (SOFT DELETE)
export const deleteMessage = async (req, res, next) => {
  try {
    const { meetingId, messageId } = req.params;

    const access = await checkChatAccess(
      meetingId,
      req.user._id,
      res
    );

    if (!access) return;

    if (!mongoose.isValidObjectId(messageId)) {
      return res.status(400).json({
        success: false,
        message: "Invalid message ID",
      });
    }

    const message = await Message.findOne({
      _id: messageId,
      meeting: meetingId,
      sender: req.user._id,
      isDeleted: false,
    });

    if (!message) {
      return res.status(404).json({
        success: false,
        message: "Message not found or you cannot delete it",
      });
    }

    message.isDeleted = true;
    message.deletedAt = new Date();
    message.content = "";

    await message.save();

    const deletedMessage = {
      _id: message._id,
      meeting: meetingId,
      deletedBy: req.user._id,
      isDeleted: true,
      deletedAt: message.deletedAt,
    };

    const io = req.app.get("io");

    io?.to(`meeting:${meetingId}`).emit(
      "message:deleted",
      deletedMessage
    );

    return res.status(200).json({
      success: true,
      message: "Message deleted successfully",
      deletedMessage,
    });
  } catch (error) {
    next(error);
  }
};
