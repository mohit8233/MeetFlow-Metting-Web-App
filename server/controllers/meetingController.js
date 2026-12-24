
import mongoose from "mongoose";
import Meeting from "../models/Meeting.js";
import Participant from "../models/Participant.js";
import {
  AccessToken,
  RoomServiceClient,
  TrackSource,
} from "livekit-server-sdk";
import MeetingInvitation from "../models/MeetingInvitation.js";

import {
  createNotification,
  notifyManyUsers,
} from "../services/notificationService.js";

import {
  createNewMeeting,
  getMeetingByCode,
  inviteUsersToMeeting,
} from "../services/meetingService.js";

import {
  stopMeetingScreenShare,
} from "../sockets/screenShareSocket.js";

const getLiveKitRoomService = () => {
  const apiKey = process.env.LIVEKIT_API_KEY;
  const apiSecret = process.env.LIVEKIT_API_SECRET;
  const livekitUrl = process.env.LIVEKIT_URL;

  if (!apiKey || !apiSecret || !livekitUrl) {
    throw new Error("LiveKit configuration is missing");
  }

  const httpUrl = livekitUrl
    .replace(/^wss:\/\//, "https://")
    .replace(/^ws:\/\//, "http://");

  return new RoomServiceClient(httpUrl, apiKey, apiSecret);
};

// CREATE OR SCHEDULE MEETING
export const createMeeting = async (req, res, next) => {
  try {
    const {
      title,
      description,
      scheduledAt,
      duration,
      timezone,
      settings,
      invitedEmails,
      invitedUserIds,
    } = req.body || {};

    let parsedScheduledAt = null;

    if (scheduledAt) {
      parsedScheduledAt = new Date(scheduledAt);

      if (Number.isNaN(parsedScheduledAt.getTime())) {
        return res.status(400).json({
          success: false,
          message: "Invalid scheduled date",
        });
      }

      if (parsedScheduledAt.getTime() <= Date.now()) {
        return res.status(400).json({
          success: false,
          message: "Scheduled date and time must be in the future",
        });
      }
    }

    const meeting = await createNewMeeting(req.user._id, {
      title: typeof title === "string" ? title.trim() : undefined,
      description:
        typeof description === "string" ? description.trim() : undefined,
      scheduledAt: parsedScheduledAt,
      duration,
      timezone,
      settings,
    });

    const io = req.app.get("io");

    if (
      (Array.isArray(invitedEmails) && invitedEmails.length > 0) ||
      (Array.isArray(invitedUserIds) && invitedUserIds.length > 0)
    ) {
      await inviteUsersToMeeting({
        meeting,
        hostUser: req.user,
        invitedEmails,
        invitedUserIds,
        io,
      });
    }

    const populatedMeeting = await Meeting.findById(meeting._id)
      .populate("host", "name email avatar");

    return res.status(201).json({
      success: true,
      message: parsedScheduledAt
        ? "Meeting scheduled successfully"
        : "Meeting created successfully",
      meeting: populatedMeeting || meeting,
    });
  } catch (error) {
    next(error);
  }
};

// GET MY MEETINGS
export const getMyMeetings = async (req, res, next) => {
  try {
    const userId = req.user._id;

    const [myInvitations, myParticipations] = await Promise.all([
      MeetingInvitation.find({
        recipient: userId,
        status: { $ne: "declined" },
      }).select("meeting status"),

      Participant.find({
        user: userId,
        joinedAt: { $ne: null },
      }).select("meeting"),
    ]);

    const invitedMeetingIds = myInvitations.map((inv) => inv.meeting);
    const participatedMeetingIds = myParticipations.map((p) => p.meeting);

    const meetings = await Meeting.find({
      $or: [
        { host: userId },
        { _id: { $in: invitedMeetingIds } },
        { _id: { $in: participatedMeetingIds } },
      ],
    })
      .populate("host", "name email avatar")
      .sort({ createdAt: -1 })
      .lean();

    const hostedIds = meetings
      .filter((m) => String(m.host?._id || m.host) === userId.toString())
      .map((m) => m._id);

    const invitationsByMeeting = new Map();

    if (hostedIds.length > 0) {
      const allInvitations = await MeetingInvitation.find({
        meeting: { $in: hostedIds },
      })
        .populate("recipient", "name email avatar")
        .lean();

      for (const inv of allInvitations) {
        const key = inv.meeting.toString();

        if (!invitationsByMeeting.has(key)) {
          invitationsByMeeting.set(key, []);
        }

        invitationsByMeeting.get(key).push(inv);
      }
    }

    const enrichedMeetings = meetings.map((meeting) => ({
      ...meeting,
      invitations: invitationsByMeeting.get(meeting._id.toString()) || [],
    }));

    return res.status(200).json({
      success: true,
      count: enrichedMeetings.length,
      meetings: enrichedMeetings,
    });
  } catch (error) {
    next(error);
  }
};


// GET UPCOMING MEETINGS
export const getUpcomingMeetings = async (req, res, next) => {
  try {
    const userId = req.user._id;

    const invitations = await MeetingInvitation.find({
      recipient: userId,
      status: { $in: ["pending", "accepted"] },
    }).select("meeting");

    const invitedIds = invitations.map((inv) => inv.meeting);

    const meetings = await Meeting.find({
      status: { $in: ["scheduled", "active"] },
      $or: [{ host: userId }, { _id: { $in: invitedIds } }],
    })
      .populate("host", "name email avatar")
      .sort({ scheduledAt: 1, createdAt: -1 })
      .lean();

    return res.status(200).json({
      success: true,
      count: meetings.length,
      meetings,
    });
  } catch (error) {
    next(error);
  }
};

// GET MEETING DETAILS
export const getMeetingDetails = async (req, res, next) => {
  try {
    const { id } = req.params;

    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({
        success: false,
        message: "Invalid meeting ID",
      });
    }

    const meeting = await Meeting.findById(id)
      .populate("host", "name email avatar")
      .lean();

    if (!meeting) {
      return res.status(404).json({
        success: false,
        message: "Meeting not found",
      });
    }

    const isHost =
      String(meeting.host?._id || meeting.host) === req.user._id.toString();

    const [invitation, participant] = await Promise.all([
      MeetingInvitation.findOne({
        meeting: meeting._id,
        recipient: req.user._id,
      }).lean(),

      Participant.findOne({
        meeting: meeting._id,
        user: req.user._id,
      }).lean(),
    ]);

    if (!isHost && !invitation && !participant) {
      return res.status(403).json({
        success: false,
        message: "You do not have access to this meeting's details",
      });
    }

    let invitations = [];

    if (isHost) {
      invitations = await MeetingInvitation.find({
        meeting: meeting._id,
      })
        .populate("recipient", "name email avatar")
        .lean();
    }

    return res.status(200).json({
      success: true,
      meeting: {
        ...meeting,
        invitations,
      },
    });
  } catch (error) {
    next(error);
  }
};

// UPDATE SCHEDULED MEETING
export const updateScheduledMeeting = async (req, res, next) => {
  try {
    const { id } = req.params;

    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({
        success: false,
        message: "Invalid meeting ID",
      });
    }

    const meeting = await Meeting.findById(id);

    if (!meeting) {
      return res.status(404).json({
        success: false,
        message: "Meeting not found",
      });
    }

    if (meeting.host.toString() !== req.user._id.toString()) {
      return res.status(403).json({
        success: false,
        message: "Only the host can edit this scheduled meeting",
      });
    }

    if (meeting.status !== "scheduled") {
      return res.status(400).json({
        success: false,
        message: "Only scheduled meetings can be edited",
      });
    }

    const {
      title,
      description,
      scheduledAt,
      duration,
      timezone,
      settings,
      invitedEmails,
      invitedUserIds,
    } = req.body || {};

    let scheduleChanged = false;

    if (title !== undefined) {
      meeting.title = title.trim();
    }

    if (description !== undefined) {
      meeting.description =
        typeof description === "string" ? description.trim() : "";
    }

    if (scheduledAt !== undefined) {
      const nextDate = new Date(scheduledAt);

      if (
        Number.isNaN(nextDate.getTime()) ||
        nextDate.getTime() <= Date.now()
      ) {
        return res.status(400).json({
          success: false,
          message: "Scheduled date and time must be in the future",
        });
      }

      if (
        !meeting.scheduledAt ||
        meeting.scheduledAt.getTime() !== nextDate.getTime()
      ) {
        meeting.scheduledAt = nextDate;
        meeting.reminderSentAt = null;
        scheduleChanged = true;
      }
    }

    if (duration !== undefined) {
      meeting.duration = Number(duration);
    }

    if (timezone !== undefined) {
      meeting.timezone = timezone.trim();
    }

    if (settings && typeof settings === "object") {
      const allowedKeys = [
        "waitingRoom",
        "muteOnJoin",
        "allowChat",
        "allowScreenShare",
        "allowParticipantUnmute",
        "allowParticipantVideo",
        "allowParticipantScreenShare",
        "allowParticipantRename",
      ];

      for (const key of allowedKeys) {
        if (typeof settings[key] === "boolean") {
          meeting.settings[key] = settings[key];
        }
      }
    }

    await meeting.save();

    const io = req.app.get("io");

    const existingInvitations = await MeetingInvitation.find({
      meeting: meeting._id,
      status: { $in: ["pending", "accepted"] },
    }).select("recipient");

    const existingRecipientIds = existingInvitations.map(
      (inv) => inv.recipient
    );

    if (existingRecipientIds.length > 0) {
      const whenLabel = meeting.scheduledAt
        ? ` (${new Date(meeting.scheduledAt).toLocaleString("en-US", {
            dateStyle: "medium",
            timeStyle: "short",
            timeZone: meeting.timezone || "UTC",
          })})`
        : "";

      await notifyManyUsers({
        recipients: existingRecipientIds,
        sender: req.user._id,
        type: "meeting_updated",
        title: "Meeting updated",
        message: `"${meeting.title}"${
          scheduleChanged
            ? ` was rescheduled${whenLabel}`
            : " details were updated"
        }.`,
        relatedMeeting: meeting._id,
        relatedUser: req.user._id,
        link: "/meetings",
        io,
      });
    }

    if (
      (Array.isArray(invitedEmails) && invitedEmails.length > 0) ||
      (Array.isArray(invitedUserIds) && invitedUserIds.length > 0)
    ) {
      await inviteUsersToMeeting({
        meeting,
        hostUser: req.user,
        invitedEmails,
        invitedUserIds,
        io,
      });
    }

    const updatedMeeting = await Meeting.findById(meeting._id)
      .populate("host", "name email avatar")
      .lean();

    const invitations = await MeetingInvitation.find({
      meeting: meeting._id,
    })
      .populate("recipient", "name email avatar")
      .lean();

    return res.status(200).json({
      success: true,
      message: "Meeting updated successfully",
      meeting: {
        ...updatedMeeting,
        invitations,
      },
    });
  } catch (error) {
    next(error);
  }
};

// CANCEL SCHEDULED MEETING
export const cancelScheduledMeeting = async (req, res, next) => {
  try {
    const { id } = req.params;

    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({
        success: false,
        message: "Invalid meeting ID",
      });
    }

    const meeting = await Meeting.findById(id);

    if (!meeting) {
      return res.status(404).json({
        success: false,
        message: "Meeting not found",
      });
    }

    if (meeting.host.toString() !== req.user._id.toString()) {
      return res.status(403).json({
        success: false,
        message: "Only the host can cancel this meeting",
      });
    }

    if (meeting.status !== "scheduled") {
      return res.status(400).json({
        success: false,
        message: "Only scheduled meetings can be cancelled",
      });
    }

    meeting.status = "cancelled";
    meeting.cancelledAt = new Date();

    await meeting.save();

    const io = req.app.get("io");

    const invitations = await MeetingInvitation.find({
      meeting: meeting._id,
      status: { $in: ["pending", "accepted"] },
    }).select("recipient");

    const recipientIds = invitations.map((inv) => inv.recipient);

    if (recipientIds.length > 0) {
      await notifyManyUsers({
        recipients: recipientIds,
        sender: req.user._id,
        type: "meeting_cancelled",
        title: "Meeting cancelled",
        message: `${req.user.name} cancelled "${meeting.title}".`,
        relatedMeeting: meeting._id,
        relatedUser: req.user._id,
        link: "/meetings",
        io,
      });
    }

    return res.status(200).json({
      success: true,
      message: "Meeting cancelled successfully",
      meeting,
    });
  } catch (error) {
    next(error);
  }
};


// JOIN MEETING
export const joinMeeting = async (req, res, next) => {
  try {
    const { meetingCode } = req.body || {};
    const { id } = req.params;

    let meeting;

    if (id) {
      if (!mongoose.Types.ObjectId.isValid(id)) {
        return res.status(400).json({
          success: false,
          message: "Invalid meeting ID",
        });
      }

      meeting = await Meeting.findById(id);
    } else if (
      typeof meetingCode === "string" &&
      meetingCode.trim()
    ) {
      meeting = await getMeetingByCode(meetingCode.trim());
    } else {
      return res.status(400).json({
        success: false,
        message: "Meeting ID or meeting code is required",
      });
    }

    if (!meeting || ["ended", "cancelled"].includes(meeting.status)) {
      return res.status(404).json({
        success: false,
        message:
          meeting?.status === "cancelled"
            ? "This meeting has been cancelled"
            : "Meeting not found or already ended",
      });
    }

    const userId = req.user._id;
    const meetingId = meeting._id;
    const isHost = meeting.host.toString() === userId.toString();

    if (
      !isHost &&
      meeting.status === "scheduled" &&
      meeting.scheduledAt &&
      new Date(meeting.scheduledAt).getTime() >
        Date.now() + 15 * 60 * 1000
    ) {
      return res.status(400).json({
        success: false,
        message: "Meeting has not started yet",
      });
    }

    const existingParticipant = await Participant.findOne({
      meeting: meetingId,
      user: userId,
    });

    if (existingParticipant?.status === "removed") {
      return res.status(403).json({
        success: false,
        message: "You have been removed from this meeting",
      });
    }

    // WAITING ROOM
    if (
      meeting.settings?.waitingRoom &&
      !isHost &&
      existingParticipant?.status !== "joined"
    ) {
      const alreadyWaiting =
        existingParticipant?.status === "waiting";

      const now = new Date();

      const waitingParticipant = await Participant.findOneAndUpdate(
        {
          meeting: meetingId,
          user: userId,
        },
        {
          $set: {
            status: "waiting",
            role: "participant",
            waitingAt: alreadyWaiting
              ? existingParticipant.waitingAt || now
              : now,
            joinedAt: null,
            approvedAt: null,
            rejectedAt: null,
            leftAt: null,
            isMuted: true,
            isVideoOff: true,
            isHandRaised: false,
          },
        },
        {
          returnDocument: "after",
          upsert: true,
          setDefaultsOnInsert: true,
          runValidators: true,
        }
      );

      await waitingParticipant.populate("user", "name email avatar");

      const io = req.app.get("io");

      if (io && !alreadyWaiting) {
        const payload = {
          meetingId: String(meetingId),
          participant: waitingParticipant,
          message: `${req.user.name || "A participant"} is waiting to join`,
        };

        io.to(String(meeting.host)).emit("participant:waiting", payload);

        io.to(`meeting:${meetingId}`).emit(
          "participant:waiting",
          payload
        );

        const waitingCount = await Participant.countDocuments({
          meeting: meetingId,
          status: "waiting",
        });

        io.to(`meeting:${meetingId}`).emit("waiting-room:updated", {
          meetingId: String(meetingId),
          waitingCount,
        });
      }

      return res.status(200).json({
        success: true,
        waitingRoom: true,
        status: "waiting",
        message: "Waiting for host approval",
        meeting,
        participant: waitingParticipant,
      });
    }

    // NORMAL JOIN
    const wasWaiting = existingParticipant?.status === "waiting";

    const participant = await Participant.findOneAndUpdate(
      {
        meeting: meetingId,
        user: userId,
      },
      {
        $set: {
          status: "joined",
          role: isHost ? "host" : "participant",
          joinedAt: new Date(),
          approvedAt: wasWaiting
            ? new Date()
            : existingParticipant?.approvedAt || null,
          rejectedAt: null,
          leftAt: null,
          isMuted: meeting.settings?.muteOnJoin === true,
          isVideoOff: false,
          isHandRaised: false,
        },
      },
      {
        returnDocument: "after",
        upsert: true,
        setDefaultsOnInsert: true,
        runValidators: true,
      }
    );

    const wasScheduled = meeting.status === "scheduled";

    if (wasScheduled) {
      meeting.status = "active";
      meeting.startedAt = new Date();
      await meeting.save();
    }

    const io = req.app.get("io");

    // NOTIFY INVITED USERS WHEN MEETING STARTS
    if (wasScheduled) {
      try {
        const invitations = await MeetingInvitation.find({
          meeting: meetingId,
          status: { $in: ["pending", "accepted"] },
        }).select("recipient");

        const invitedUserIds = invitations.map((inv) => inv.recipient);

        if (invitedUserIds.length > 0) {
          await notifyManyUsers({
            recipients: invitedUserIds,
            sender: userId,
            type: "meeting_started",
            title: "Meeting started",
            message: `"${meeting.title}" has started. Join now.`,
            relatedMeeting: meetingId,
            relatedUser: userId,
            link: `/meeting/${meetingId}`,
            io,
          });
        }
      } catch (notifyError) {
        console.error(
          "Meeting start notification error:",
          notifyError.message
        );
      }
    }

    // NOTIFY HOST WHEN PARTICIPANT JOINS
    if (
      !isHost &&
      existingParticipant?.status !== "joined"
    ) {
      try {
        await createNotification({
          recipient: meeting.host,
          sender: userId,
          type: "participant_joined",
          title: "Participant joined",
          message: `${req.user.name || "A participant"} joined "${meeting.title}".`,
          relatedMeeting: meetingId,
          relatedUser: userId,
          link: `/meeting/${meetingId}`,
          io,
        });
      } catch (notifyError) {
        console.error(
          "Participant joined notification error:",
          notifyError.message
        );
      }
    }

    // Update waiting count after admission
    if (io) {
      const waitingCount = await Participant.countDocuments({
        meeting: meetingId,
        status: "waiting",
      });

      io.to(`meeting:${meetingId}`).emit("waiting-room:updated", {
        meetingId: String(meetingId),
        waitingCount,
      });
    }

    return res.status(200).json({
      success: true,
      waitingRoom: false,
      status: "joined",
      message: "Meeting joined successfully",
      meeting,
      participant,
    });
  } catch (error) {
    next(error);
  }
};

// END MEETING
export const endMeeting = async (req, res, next) => {
  try {
    const { id } = req.params;

    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({
        success: false,
        message: "Invalid meeting ID",
      });
    }

    const meeting = await Meeting.findById(id);

    if (!meeting) {
      return res.status(404).json({
        success: false,
        message: "Meeting not found",
      });
    }

    if (meeting.host.toString() !== req.user._id.toString()) {
      return res.status(403).json({
        success: false,
        message: "Only the host can end this meeting",
      });
    }

    if (meeting.status === "ended") {
      return res.status(200).json({
        success: true,
        message: "Meeting has already ended",
        meeting,
      });
    }

    meeting.status = "ended";
    meeting.endedAt = new Date();

    if (meeting.startedAt) {
      meeting.actualDuration = Math.max(
        0,
        Math.floor(
          (meeting.endedAt.getTime() -
            new Date(meeting.startedAt).getTime()) /
            60000
        )
      );
    }

    await meeting.save();

    await Participant.updateMany(
      {
        meeting: meeting._id,
        status: { $in: ["joined", "waiting"] },
      },
      {
        $set: {
          status: "left",
          leftAt: new Date(),
        },
      }
    );

    const io = req.app.get("io");

    if (io) {
      io.to(`meeting:${meeting._id}`).emit("meeting:ended", {
        meetingId: String(meeting._id),
        message: "The host has ended this meeting",
      });

      io.in(`meeting:${meeting._id}`).socketsLeave(
        `meeting:${meeting._id}`
      );
    }

    try {
      const roomService = getLiveKitRoomService();

      if (roomService) {
        await roomService.deleteRoom(String(meeting._id));
      }
    } catch (roomError) {
      console.error("LiveKit room deletion error:", roomError.message);
    }

    return res.status(200).json({
      success: true,
      message: "Meeting ended successfully",
      meeting,
    });
  } catch (error) {
    next(error);
  }
};

// GET MEETING BY ID
export const getMeetingById = async (req, res, next) => {
  try {
    const { id } = req.params;

    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({
        success: false,
        message: "Invalid meeting ID",
      });
    }

    const meeting = await Meeting.findById(id)
      .populate("host", "name email avatar")
      .lean();

    if (!meeting) {
      return res.status(404).json({
        success: false,
        message: "Meeting not found",
      });
    }

    const isHost =
      String(meeting.host?._id || meeting.host) ===
      req.user._id.toString();

    const participant = await Participant.findOne({
      meeting: meeting._id,
      user: req.user._id,
    }).lean();

    const invitation = await MeetingInvitation.findOne({
      meeting: meeting._id,
      recipient: req.user._id,
    }).lean();

    if (!isHost && !participant && !invitation) {
      return res.status(403).json({
        success: false,
        message: "You do not have access to this meeting",
      });
    }

    return res.status(200).json({
      success: true,
      meeting,
      participant,
    });
  } catch (error) {
    next(error);
  }
};

// UPDATE MEETING SETTINGS
export const updateMeetingSettings = async (req, res, next) => {
  try {
    const { id } = req.params;
    const { settings } = req.body || {};

    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({
        success: false,
        message: "Invalid meeting ID",
      });
    }

    if (!settings || typeof settings !== "object") {
      return res.status(400).json({
        success: false,
        message: "Meeting settings are required",
      });
    }

    const meeting = await Meeting.findById(id);

    if (!meeting) {
      return res.status(404).json({
        success: false,
        message: "Meeting not found",
      });
    }

    const isHost =
      meeting.host.toString() === req.user._id.toString();

    const coHost = await Participant.findOne({
      meeting: meeting._id,
      user: req.user._id,
      role: "co-host",
      status: "joined",
    });

    if (!isHost && !coHost) {
      return res.status(403).json({
        success: false,
        message: "Only the host or co-host can update meeting settings",
      });
    }

    const allowedKeys = [
      "waitingRoom",
      "muteOnJoin",
      "allowChat",
      "allowScreenShare",
      "allowParticipantUnmute",
      "allowParticipantVideo",
      "allowParticipantScreenShare",
      "allowParticipantRename",
    ];

    for (const key of allowedKeys) {
      if (typeof settings[key] === "boolean") {
        meeting.settings[key] = settings[key];
      }
    }

    await meeting.save();

    const io = req.app.get("io");

    if (io) {
      io.to(`meeting:${meeting._id}`).emit("meeting:settings-updated", {
        meetingId: String(meeting._id),
        settings: meeting.settings,
      });
    }

    return res.status(200).json({
      success: true,
      message: "Meeting settings updated successfully",
      settings: meeting.settings,
      meeting,
    });
  } catch (error) {
    next(error);
  }
};

// GET LIVEKIT TOKEN

export const getLiveKitToken = async (req, res, next) => {
  try {
    const meetingId = req.params.meetingId || req.params.id;
    const { deviceId } = req.query || {};

    if (!mongoose.Types.ObjectId.isValid(meetingId)) {
      return res.status(400).json({
        success: false,
        message: "Invalid meeting ID",
      });
    }

    if (
      typeof deviceId !== "string" ||
      !/^[A-Za-z0-9_-]{8,100}$/.test(deviceId)
    ) {
      return res.status(400).json({
        success: false,
        message: "Valid device ID is required",
      });
    }

    const meeting = await Meeting.findById(meetingId);

    if (!meeting) {
      return res.status(404).json({
        success: false,
        message: "Meeting not found",
      });
    }

    const participant = await Participant.findOne({
      meeting: meetingId,
      user: req.user._id,
    });

    if (!participant || participant.status !== "joined") {
      return res.status(403).json({
        success: false,
        message: "You must join the meeting first",
      });
    }

    const apiKey = process.env.LIVEKIT_API_KEY;
    const apiSecret = process.env.LIVEKIT_API_SECRET;
    const livekitUrl = process.env.LIVEKIT_URL;

    if (!apiKey || !apiSecret || !livekitUrl) {
      return res.status(500).json({
        success: false,
        message: "LiveKit configuration is missing",
      });
    }

    const isHostOrCoHost = ["host", "co-host"].includes(
      participant.role
    );

    // Same account on different devices gets a separate LiveKit identity.
    const identity = `${String(req.user._id)}:${deviceId}`;

    const canUnmute =
      isHostOrCoHost ||
      participant.permissions?.canUnmute !== false;

    const canEnableVideo =
      isHostOrCoHost ||
      participant.permissions?.canEnableVideo !== false;

    const canShareScreen =
      isHostOrCoHost ||
      (
        meeting.settings?.allowScreenShare !== false &&
        meeting.settings?.allowParticipantScreenShare !== false &&
        participant.permissions?.canShareScreen !== false
      );

    const canSendChat = meeting.settings?.allowChat !== false;

    const canPublishSources = [];

    if (canEnableVideo) {
      canPublishSources.push(TrackSource.CAMERA);
    }

    if (canUnmute) {
      canPublishSources.push(TrackSource.MICROPHONE);
    }

    if (canShareScreen) {
      canPublishSources.push(
        TrackSource.SCREEN_SHARE,
        TrackSource.SCREEN_SHARE_AUDIO
      );
    }

    const token = new AccessToken(apiKey, apiSecret, {
      identity,
      name: req.user.name || "Meeting Participant",
      ttl: "2h",
    });

    token.addGrant({
      roomJoin: true,
      room: String(meeting._id),
      canSubscribe: true,
      canPublish: canPublishSources.length > 0,
      canPublishData: canSendChat,
      canPublishSources,
    });

    const jwt = await token.toJwt();

    return res.status(200).json({
      success: true,
      token: jwt,
      serverUrl: livekitUrl,
      permissions: {
        canUnmute,
        canEnableVideo,
        canShareScreen,
        canSendChat,
      },
    });
  } catch (error) {
    next(error);
  }
};




// BACKWARD COMPATIBILITY
export const generateLiveKitToken = getLiveKitToken;

// --------------------------------------------------
// MEETING NOTES (saved with the room)
// --------------------------------------------------

// Only the host or someone who actually joined the meeting
// can read/write its notes.
const getNotesAccess = async (meetingId, userId) => {
  const meeting = await Meeting.findById(meetingId);

  if (!meeting) return { meeting: null, allowed: false };

  const isHost = meeting.host.toString() === userId.toString();

  if (isHost) return { meeting, allowed: true };

  const participant = await Participant.findOne({
    meeting: meeting._id,
    user: userId,
    status: { $in: ["joined", "left"] },
  }).lean();

  return { meeting, allowed: Boolean(participant) };
};

const formatNotes = (meeting) => ({
  content: meeting.notes?.content || "",
  updatedBy: meeting.notes?.updatedBy || null,
  updatedAt: meeting.notes?.updatedAt || null,
});

// GET /api/meetings/:id/notes
export const getMeetingNotes = async (req, res, next) => {
  try {
    const { id } = req.params;

    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({
        success: false,
        message: "Invalid meeting ID",
      });
    }

    const { meeting, allowed } = await getNotesAccess(id, req.user._id);

    if (!meeting) {
      return res.status(404).json({
        success: false,
        message: "Meeting not found",
      });
    }

    if (!allowed) {
      return res.status(403).json({
        success: false,
        message: "You do not have access to this meeting's notes",
      });
    }

    return res.status(200).json({
      success: true,
      notes: formatNotes(meeting),
    });
  } catch (error) {
    next(error);
  }
};

// PUT /api/meetings/:id/notes
export const updateMeetingNotes = async (req, res, next) => {
  try {
    const { id } = req.params;
    const { content } = req.body || {};

    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({
        success: false,
        message: "Invalid meeting ID",
      });
    }

    if (typeof content !== "string") {
      return res.status(400).json({
        success: false,
        message: "Notes content is required",
      });
    }

    if (content.length > 20000) {
      return res.status(400).json({
        success: false,
        message: "Notes are too long (max 20000 characters)",
      });
    }

    const { meeting, allowed } = await getNotesAccess(id, req.user._id);

    if (!meeting) {
      return res.status(404).json({
        success: false,
        message: "Meeting not found",
      });
    }

    if (!allowed) {
      return res.status(403).json({
        success: false,
        message: "You do not have access to this meeting's notes",
      });
    }

    if (meeting.status === "ended" || meeting.status === "cancelled") {
      return res.status(400).json({
        success: false,
        message: "Notes cannot be edited after the meeting has ended",
      });
    }

    meeting.notes = {
      content,
      updatedBy: req.user._id,
      updatedAt: new Date(),
    };

    await meeting.save();

    const notes = formatNotes(meeting);

    // Live-update everyone else in the room.
    const io = req.app.get("io");
    io?.to(`meeting:${meeting._id}`).emit("notes:updated", {
      meetingId: meeting._id.toString(),
      notes,
      updatedByName: req.user.name || "",
    });

    return res.status(200).json({
      success: true,
      message: "Meeting notes saved",
      notes,
    });
  } catch (error) {
    next(error);
  }
};

// --------------------------------------------------
// LIVE TRANSCRIPT (spoken words -> text, saved with the room)
// --------------------------------------------------

const formatTranscriptLine = (line) => ({
  _id: line._id,
  speaker: line.speaker || null,
  speakerName: line.speakerName || "",
  text: line.text || "",
  spokenAt: line.spokenAt || null,
});

// GET /api/meetings/:id/transcript
export const getMeetingTranscript = async (req, res, next) => {
  try {
    const { id } = req.params;

    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({
        success: false,
        message: "Invalid meeting ID",
      });
    }

    const { meeting, allowed } = await getNotesAccess(id, req.user._id);

    if (!meeting) {
      return res.status(404).json({
        success: false,
        message: "Meeting not found",
      });
    }

    if (!allowed) {
      return res.status(403).json({
        success: false,
        message: "You do not have access to this meeting's transcript",
      });
    }

    return res.status(200).json({
      success: true,
      transcript: (meeting.transcript || []).map(formatTranscriptLine),
    });
  } catch (error) {
    next(error);
  }
};

// POST /api/meetings/:id/transcript
// Body: { lines: [{ text, spokenAt }] } — speaker is always the
// logged-in user, so nobody can put words in someone else's name.
export const addTranscriptLines = async (req, res, next) => {
  try {
    const { id } = req.params;
    const { lines } = req.body || {};

    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({
        success: false,
        message: "Invalid meeting ID",
      });
    }

    if (!Array.isArray(lines) || lines.length === 0 || lines.length > 50) {
      return res.status(400).json({
        success: false,
        message: "Transcript lines are required (max 50 at a time)",
      });
    }

    const cleaned = [];

    for (const line of lines) {
      const text = typeof line?.text === "string" ? line.text.trim() : "";

      if (!text) continue;

      if (text.length > 2000) {
        return res.status(400).json({
          success: false,
          message: "Transcript line is too long (max 2000 characters)",
        });
      }

      const spokenAt = line?.spokenAt ? new Date(line.spokenAt) : new Date();

      cleaned.push({
        speaker: req.user._id,
        speakerName: req.user.name || "Participant",
        text,
        spokenAt: Number.isNaN(spokenAt.getTime()) ? new Date() : spokenAt,
      });
    }

    if (cleaned.length === 0) {
      return res.status(400).json({
        success: false,
        message: "Transcript lines are required",
      });
    }

    const { meeting, allowed } = await getNotesAccess(id, req.user._id);

    if (!meeting) {
      return res.status(404).json({
        success: false,
        message: "Meeting not found",
      });
    }

    if (!allowed) {
      return res.status(403).json({
        success: false,
        message: "You do not have access to this meeting's transcript",
      });
    }

    if (meeting.status === "ended" || meeting.status === "cancelled") {
      return res.status(400).json({
        success: false,
        message: "Transcript cannot be added after the meeting has ended",
      });
    }

    meeting.transcript.push(...cleaned);

    // Keep the document bounded: last 5000 lines are plenty.
    if (meeting.transcript.length > 5000) {
      meeting.transcript = meeting.transcript.slice(-5000);
    }

    await meeting.save();

    const saved = meeting.transcript
      .slice(-cleaned.length)
      .map(formatTranscriptLine);

    // Live-update everyone else in the room.
    const io = req.app.get("io");
    io?.to(`meeting:${meeting._id}`).emit("transcript:lines", {
      meetingId: meeting._id.toString(),
      lines: saved,
    });

    return res.status(201).json({
      success: true,
      message: "Transcript saved",
      lines: saved,
    });
  } catch (error) {
    next(error);
  }
};

// POST /api/meetings/:id/transcript/status
// Body: { active: true/false } — tells everyone in the room that
// transcription is on/off, so it never runs secretly.
export const updateTranscriptStatus = async (req, res, next) => {
  try {
    const { id } = req.params;
    const active = Boolean(req.body?.active);

    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({
        success: false,
        message: "Invalid meeting ID",
      });
    }

    const { meeting, allowed } = await getNotesAccess(id, req.user._id);

    if (!meeting) {
      return res.status(404).json({
        success: false,
        message: "Meeting not found",
      });
    }

    if (!allowed) {
      return res.status(403).json({
        success: false,
        message: "You do not have access to this meeting's transcript",
      });
    }

    const io = req.app.get("io");
    io?.to(`meeting:${meeting._id}`).emit("transcript:status", {
      meetingId: meeting._id.toString(),
      active,
      userId: req.user._id.toString(),
      userName: req.user.name || "Participant",
    });

    return res.status(200).json({
      success: true,
      message: active ? "Transcript on" : "Transcript off",
    });
  } catch (error) {
    next(error);
  }
};
