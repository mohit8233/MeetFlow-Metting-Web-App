import MeetingInvitation from "../models/MeetingInvitation.js";
import Meeting from "../models/Meeting.js";
import User from "../models/User.js";

import { createNotification } from "../services/notificationService.js";

// SEND INVITATION
export const sendInvitation = async (req, res, next) => {
  try {
    const { meetingId, recipientEmail } = req.body;

    if (!meetingId || !recipientEmail?.trim()) {
      return res.status(400).json({
        success: false,
        message: "Meeting ID and recipient email are required",
      });
    }

    const email = recipientEmail.trim().toLowerCase();

    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      return res.status(400).json({
        success: false,
        message: "Invalid email address",
      });
    }

    const meeting = await Meeting.findOne({
      _id: meetingId,
      host: req.user._id,
      status: { $ne: "ended" },
    });

    if (!meeting) {
      return res.status(404).json({
        success: false,
        message: "Meeting not found or you are not the host",
      });
    }

    const recipient = await User.findOne({ email });

    if (!recipient || recipient.status !== "active") {
      return res.status(404).json({
        success: false,
        message: "Active user not found",
      });
    }

    if (recipient._id.toString() === req.user._id.toString()) {
      return res.status(400).json({
        success: false,
        message: "You cannot invite yourself",
      });
    }

    const invitation = await MeetingInvitation.findOneAndUpdate(
      {
        meeting: meetingId,
        recipient: recipient._id,
      },
      {
        $set: {
          sender: req.user._id,
          status: "pending",
        },
      },
      {
        new: true,
        upsert: true,
        runValidators: true,
        setDefaultsOnInsert: true,
      }
    );

    const io = req.app.get("io");

    await createNotification({
      recipient: recipient._id,
      sender: req.user._id,
      type: "meeting_invite",
      title: "Meeting invitation",
      message: `${req.user.name} invited you to "${meeting.title}"`,
      relatedMeeting: meeting._id,
      relatedUser: req.user._id,
      link: `/meeting/${meeting._id}`,
      io,
    });

    res.status(201).json({
      success: true,
      message: "Invitation sent successfully",
      invitation,
    });
  } catch (error) {
    next(error);
  }
};

// GET MY INVITATIONS
export const getMyInvitations = async (req, res, next) => {
  try {
    const invitations = await MeetingInvitation.find({
      recipient: req.user._id,
    })
      .populate("meeting", "title meetingCode status")
      .populate("sender", "name email avatar")
      .sort({ createdAt: -1 });

    res.json({
      success: true,
      count: invitations.length,
      invitations,
    });
  } catch (error) {
    next(error);
  }
};

// RESPOND TO INVITATION
export const respondToInvitation = async (req, res, next) => {
  try {
    const { status } = req.body;

    if (!["accepted", "declined"].includes(status)) {
      return res.status(400).json({
        success: false,
        message: "Invalid invitation status",
      });
    }

    const invitation = await MeetingInvitation.findOneAndUpdate(
      {
        _id: req.params.id,
        recipient: req.user._id,
        status: "pending",
      },
      { status },
      { new: true, runValidators: true }
    );

    if (!invitation) {
      return res.status(404).json({
        success: false,
        message: "Invitation not found or already responded",
      });
    }

    res.json({
      success: true,
      message: `Invitation ${status} successfully`,
      invitation,
    });
  } catch (error) {
    next(error);
  }
};