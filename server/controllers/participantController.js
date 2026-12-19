
import mongoose from "mongoose";
import { RoomServiceClient, TrackSource } from "livekit-server-sdk";

import Meeting from "../models/Meeting.js";
import Participant from "../models/Participant.js";

const getLiveKitRoomService = () => {
  const apiKey = process.env.LIVEKIT_API_KEY;
  const apiSecret = process.env.LIVEKIT_API_SECRET;
  const livekitUrl = process.env.LIVEKIT_URL;

  if (!apiKey || !apiSecret || !livekitUrl) {
    throw new Error("LiveKit environment variables are missing");
  }

  const httpUrl = livekitUrl
    .replace(/^wss:/, "https:")
    .replace(/^ws:/, "http:");

  return new RoomServiceClient(httpUrl, apiKey, apiSecret);
};

const getMeetingRoom = (meetingId) => `meeting:${meetingId}`;

const emitParticipantUpdate = (io, meetingId, event, data) => {
  if (io) {
    io.to(getMeetingRoom(meetingId)).emit(event, data);
  }
};

const isMeetingHost = (meeting, participant, userId) => {
  return (
    meeting.host.toString() === userId.toString() ||
    ["host", "co-host"].includes(participant?.role)
  );
};

// HOST AUTHORIZATION
const authorizeHost = async (meetingId, userId) => {
  const meeting = await Meeting.findById(meetingId);

  if (!meeting || meeting.status === "ended") {
    return {
      error: "Meeting not found or already ended",
      status: 404,
    };
  }

  const hostParticipant = await Participant.findOne({
    meeting: meetingId,
    user: userId,
    status: "joined",
  });

  if (!isMeetingHost(meeting, hostParticipant, userId)) {
    return {
      error: "Only the host can perform this action",
      status: 403,
    };
  }

  return { meeting };
};

// GET PARTICIPANTS
export const getParticipants = async (req, res) => {
  try {
    const { meetingId } = req.params;

    if (!mongoose.Types.ObjectId.isValid(meetingId)) {
      return res.status(400).json({
        success: false,
        message: "Invalid meeting ID",
      });
    }

    const meeting = await Meeting.findById(meetingId);

    if (!meeting || meeting.status === "ended") {
      return res.status(404).json({
        success: false,
        message: "Meeting not found or already ended",
      });
    }

    const currentParticipant = await Participant.findOne({
      meeting: meetingId,
      user: req.user._id,
      status: "joined",
    });

    if (!currentParticipant) {
      return res.status(403).json({
        success: false,
        message: "Join the meeting first",
      });
    }

    const participants = await Participant.find({
      meeting: meetingId,
      status: "joined",
    })
      .populate("user", "name email avatar")
      .sort({ joinedAt: 1 });

    return res.status(200).json({
      success: true,
      participants,
    });
  } catch (error) {
    console.error("Get participants error:", error);

    return res.status(500).json({
      success: false,
      message: "Failed to fetch participants",
    });
  }
};

// LEAVE MEETING
export const leaveMeeting = async (req, res) => {
  try {
    const { meetingId } = req.params;

    if (!mongoose.Types.ObjectId.isValid(meetingId)) {
      return res.status(400).json({
        success: false,
        message: "Invalid meeting ID",
      });
    }

    const meeting = await Meeting.findById(meetingId);

    if (!meeting) {
      return res.status(404).json({
        success: false,
        message: "Meeting not found",
      });
    }

    const userId = req.user._id.toString();
    const meetingIdString = meeting._id.toString();

    if (
      meeting.host.toString() === userId &&
      meeting.status === "active"
    ) {
      return res.status(403).json({
        success: false,
        message: "Host must end the meeting for everyone",
        requiresEndMeeting: true,
      });
    }

    const participant = await Participant.findOne({
      meeting: meeting._id,
      user: req.user._id,
    });

    if (!participant) {
      return res.status(404).json({
        success: false,
        message: "Participant not found",
      });
    }

    if (
      meeting.status === "ended" ||
      participant.status !== "joined"
    ) {
      return res.status(200).json({
        success: true,
        message: "You have already left the meeting",
      });
    }

    participant.status = "left";
    participant.leftAt = new Date();
    participant.isMuted = true;
    participant.isVideoOff = true;
    participant.isHandRaised = false;

    await participant.save();

    const io = req.app.get("io");

    try {
      const roomService = getLiveKitRoomService();

      await roomService.removeParticipant(
        meetingIdString,
        userId
      );
    } catch (error) {
      const message = error.message?.toLowerCase() || "";

      if (
        !message.includes("not found") &&
        !message.includes("does not exist") &&
        !message.includes("participant")
      ) {
        console.error("LiveKit participant removal error:", error);
      }
    }

    if (io) {
      const roomName = getMeetingRoom(meetingIdString);

      io.to(roomName).emit("participant:left", {
        meetingId: meetingIdString,
        userId,
        participantId: participant._id,
        message: `${req.user.name || "A participant"} left the meeting`,
      });

      const sockets = await io.in(roomName).fetchSockets();

      const userSockets = sockets.filter(
        (socket) => socket.data.userId?.toString() === userId
      );

      await Promise.all(
        userSockets.map((socket) => socket.leave(roomName))
      );
    }

    return res.status(200).json({
      success: true,
      message: "You left the meeting successfully",
    });
  } catch (error) {
    console.error("Leave meeting error:", error);

    return res.status(500).json({
      success: false,
      message: "Failed to leave meeting",
      error: error.message,
    });
  }
};

// UPDATE OWN PARTICIPANT STATUS
export const updateParticipantStatus = async (req, res) => {
  try {
    const { meetingId } = req.params;

    if (!mongoose.Types.ObjectId.isValid(meetingId)) {
      return res.status(400).json({
        success: false,
        message: "Invalid meeting ID",
      });
    }

    const meeting = await Meeting.findById(meetingId);

    if (!meeting || meeting.status === "ended") {
      return res.status(404).json({
        success: false,
        message: "Meeting not found or already ended",
      });
    }

    const participant = await Participant.findOne({
      meeting: meetingId,
      user: req.user._id,
      status: "joined",
    });

    if (!participant) {
      return res.status(403).json({
        success: false,
        message: "Join the meeting first",
      });
    }

    const allowedFields = [
      "isMuted",
      "isVideoOff",
      "isHandRaised",
    ];

    const updates = {};

    for (const field of allowedFields) {
      if (typeof req.body[field] === "boolean") {
        updates[field] = req.body[field];
      }
    }

    if (
      updates.isMuted === false &&
      participant.permissions?.canUnmute === false
    ) {
      return res.status(403).json({
        success: false,
        message: "Host has disabled your microphone",
      });
    }

    if (
      updates.isVideoOff === false &&
      participant.permissions?.canEnableVideo === false
    ) {
      return res.status(403).json({
        success: false,
        message: "Host has disabled your camera",
      });
    }

    if (Object.keys(updates).length === 0) {
      return res.status(400).json({
        success: false,
        message: "No valid participant status provided",
      });
    }

    Object.assign(participant, updates);
    await participant.save();

    await participant.populate("user", "name email avatar");

    const io = req.app.get("io");

    emitParticipantUpdate(
      io,
      meetingId,
      "participant:status-updated",
      {
        meetingId,
        participant,
      }
    );

    return res.status(200).json({
      success: true,
      message: "Participant status updated",
      participant,
    });
  } catch (error) {
    console.error("Update participant status error:", error);

    return res.status(500).json({
      success: false,
      message: "Failed to update participant status",
      error: error.message,
    });
  }
};

// HOST: MUTE PARTICIPANT
export const muteParticipant = async (req, res) => {
  try {
    const { meetingId, participantId } = req.params;

    if (
      !mongoose.Types.ObjectId.isValid(meetingId) ||
      !mongoose.Types.ObjectId.isValid(participantId)
    ) {
      return res.status(400).json({
        success: false,
        message: "Invalid meeting or participant ID",
      });
    }

    const authorization = await authorizeHost(
      meetingId,
      req.user._id
    );

    if (authorization.error) {
      return res.status(authorization.status).json({
        success: false,
        message: authorization.error,
      });
    }

    const target = await Participant.findOne({
      _id: participantId,
      meeting: meetingId,
      status: "joined",
    }).populate("user", "name email avatar");

    if (!target) {
      return res.status(404).json({
        success: false,
        message: "Participant not found",
      });
    }

    if (
      target.user._id.toString() === req.user._id.toString() ||
      target.role === "host" ||
      target.role === "co-host"
    ) {
      return res.status(403).json({
        success: false,
        message: "You cannot mute this participant",
      });
    }

    const roomService = getLiveKitRoomService();
    const roomName = meetingId.toString();
    const identity = target.user._id.toString();

    const liveParticipant = await roomService.getParticipant(
      roomName,
      identity
    );

    const audioTracks = (liveParticipant.tracks || []).filter(
      (track) => Number(track.type) === 0
    );

    for (const track of audioTracks) {
      await roomService.mutePublishedTrack(
        roomName,
        identity,
        track.sid,
        true
      );
    }

    target.isMuted = true;
    await target.save();

    const io = req.app.get("io");

    emitParticipantUpdate(
      io,
      meetingId,
      "participant:status-updated",
      {
        meetingId,
        participant: target,
      }
    );

    emitParticipantUpdate(
      io,
      meetingId,
      "participant:muted-by-host",
      {
        meetingId,
        participantId: target._id,
        userId: identity,
      }
    );

    return res.status(200).json({
      success: true,
      message: "Participant muted successfully",
      participant: target,
    });
  } catch (error) {
    console.error("Mute participant error:", error);

    return res.status(500).json({
      success: false,
      message: "Failed to mute participant",
      error: error.message,
    });
  }
};

// HOST: REMOVE PARTICIPANT
export const removeParticipant = async (req, res) => {
  try {
    const { meetingId, participantId } = req.params;

    if (
      !mongoose.Types.ObjectId.isValid(meetingId) ||
      !mongoose.Types.ObjectId.isValid(participantId)
    ) {
      return res.status(400).json({
        success: false,
        message: "Invalid meeting or participant ID",
      });
    }

    const authorization = await authorizeHost(
      meetingId,
      req.user._id
    );

    if (authorization.error) {
      return res.status(authorization.status).json({
        success: false,
        message: authorization.error,
      });
    }

    const target = await Participant.findOne({
      _id: participantId,
      meeting: meetingId,
      status: "joined",
    }).populate("user", "name email avatar");

    if (!target) {
      return res.status(404).json({
        success: false,
        message: "Participant not found",
      });
    }

    if (
      target.user._id.toString() === req.user._id.toString() ||
      target.role === "host" ||
      target.role === "co-host"
    ) {
      return res.status(403).json({
        success: false,
        message: "You cannot remove this participant",
      });
    }

    const userId = target.user._id.toString();
    const roomService = getLiveKitRoomService();

    try {
      await roomService.removeParticipant(
        meetingId.toString(),
        userId
      );
    } catch (error) {
      const message = error.message?.toLowerCase() || "";

      if (
        !message.includes("not found") &&
        !message.includes("does not exist") &&
        !message.includes("participant")
      ) {
        throw error;
      }
    }

    target.status = "removed";
    target.leftAt = new Date();
    target.isMuted = true;
    target.isVideoOff = true;
    target.isHandRaised = false;

    await target.save();

    const io = req.app.get("io");

    if (io) {
      const roomName = getMeetingRoom(meetingId);

      io.to(roomName).emit("participant:removed", {
        meetingId,
        participantId: target._id,
        userId,
        message: `${target.user.name} was removed from the meeting`,
      });

      const sockets = await io.in(roomName).fetchSockets();

      const userSockets = sockets.filter(
        (socket) => socket.data.userId?.toString() === userId
      );

      await Promise.all(
        userSockets.map((socket) => socket.leave(roomName))
      );
    }

    return res.status(200).json({
      success: true,
      message: "Participant removed successfully",
    });
  } catch (error) {
    console.error("Remove participant error:", error);

    return res.status(500).json({
      success: false,
      message: "Failed to remove participant",
      error: error.message,
    });
  }
};

// HOST: UPDATE PARTICIPANT PERMISSIONS
export const updateParticipantPermissions = async (req, res) => {
  try {
    const { meetingId, participantId } = req.params;

    const {
      canUnmute,
      canEnableVideo,
      canShareScreen,
      canSendChat,
    } = req.body;

    const userId = req.user._id;

    // Only host or co-host can update permissions
    if (
  !mongoose.Types.ObjectId.isValid(meetingId) ||
  !mongoose.Types.ObjectId.isValid(participantId)
) {
  return res.status(400).json({
    success: false,
    message: "Invalid meeting or participant ID",
  });
}

const authorization = await authorizeHost(meetingId, userId);

if (authorization.error) {
  return res.status(authorization.status).json({
    success: false,
    message: authorization.error,
  });
}

    const participant = await Participant.findOne({
      _id: participantId,
      meeting: meetingId,
      status: "joined",
    }).populate("user", "name email avatar");

    if (!participant) {
      return res.status(404).json({
        success: false,
        message: "Participant not found",
      });
    }

    // Do not modify host or co-host permissions
    if (["host", "co-host"].includes(participant.role)) {
      return res.status(403).json({
        success: false,
        message: "Host and co-host permissions cannot be changed here",
      });
    }

    const allowedKeys = [
      "canUnmute",
      "canEnableVideo",
      "canShareScreen",
      "canSendChat",
    ];

    const updates = {};

    for (const key of allowedKeys) {
      if (Object.prototype.hasOwnProperty.call(req.body, key)) {
        if (typeof req.body[key] !== "boolean") {
          return res.status(400).json({
            success: false,
            message: `${key} must be a boolean`,
          });
        }

        updates[key] = req.body[key];
      }
    }

    if (Object.keys(updates).length === 0) {
      return res.status(400).json({
        success: false,
        message: "At least one permission update is required",
      });
    }

    // Save individual permissions
    participant.permissions = {
      ...(participant.permissions?.toObject?.() ||
        participant.permissions ||
        {}),
      ...updates,
    };

    await participant.save();

    // Apply publishing permissions directly to LiveKit
    const permissions = participant.permissions;

    const allowedSources = [];

    if (permissions.canUnmute !== false) {
      allowedSources.push(TrackSource.MICROPHONE);
    }

    if (permissions.canEnableVideo !== false) {
      allowedSources.push(TrackSource.CAMERA);
    }

    if (permissions.canShareScreen !== false) {
      allowedSources.push(TrackSource.SCREEN_SHARE);
      allowedSources.push(TrackSource.SCREEN_SHARE_AUDIO);
    }

    const livekitUrl = process.env.LIVEKIT_URL;

    const apiKey = process.env.LIVEKIT_API_KEY;
    const apiSecret = process.env.LIVEKIT_API_SECRET;

    if (!livekitUrl || !apiKey || !apiSecret) {
      return res.status(500).json({
        success: false,
        message: "LiveKit configuration is missing",
      });
    }

    const host = livekitUrl
      .replace(/^wss:\/\//, "https://")
      .replace(/^ws:\/\//, "http://");

    const roomService = new RoomServiceClient(
      host,
      apiKey,
      apiSecret
    );

    const livekitIdentity = String(participant.user._id);

    try {
      await roomService.updateParticipant(
        String(meetingId),
        livekitIdentity,
        {
          permission: {
            canPublish: allowedSources.length > 0,
            canPublishSources: allowedSources,
            canSubscribe: true,
            canPublishData: true,
          },
        }
      );
    } catch (livekitError) {
      console.error(
        "LiveKit permission update error:",
        livekitError
      );

      return res.status(502).json({
        success: false,
        message: "Could not apply permissions to LiveKit",
      });
    }

    const updatedParticipant = await Participant.findById(
      participant._id
    ).populate("user", "name email avatar");

    const io = req.app.get("io");

    if (io) {
      io.to(`meeting:${meetingId}`).emit(
        "participant:permissions-updated",
        {
          meetingId: String(meetingId),
          participant: updatedParticipant,
        }
      );
    }

    return res.status(200).json({
      success: true,
      message: "Participant permissions updated successfully",
      participant: updatedParticipant,
    });
  } catch (error) {
    console.error(
      "Update participant permissions error:",
      error
    );

    return res.status(500).json({
      success: false,
      message: "Failed to update participant permissions",
    });
  }
};


// GET WAITING PARTICIPANTS — HOST
export const getWaitingParticipants = async (req, res) => {
  try {
    const { meetingId } = req.params;

    if (!mongoose.Types.ObjectId.isValid(meetingId)) {
      return res.status(400).json({
        success: false,
        message: "Invalid meeting ID",
      });
    }

    const authorization = await authorizeHost(
      meetingId,
      req.user._id
    );

    if (authorization.error) {
      return res.status(authorization.status).json({
        success: false,
        message: authorization.error,
      });
    }

    const participants = await Participant.find({
      meeting: meetingId,
      status: "waiting",
    })
      .populate("user", "name email avatar")
      .sort({ waitingAt: 1, createdAt: 1 });

    return res.status(200).json({
      success: true,
      count: participants.length,
      participants,
    });
  } catch (error) {
    console.error("Get waiting participants error:", error);

    return res.status(500).json({
      success: false,
      message: "Failed to fetch waiting participants",
    });
  }
};

// ADMIT PARTICIPANT — HOST

export const admitParticipant = async (req, res) => {
  try {
    const { meetingId, participantId } = req.params;

    if (
      !mongoose.Types.ObjectId.isValid(meetingId) ||
      !mongoose.Types.ObjectId.isValid(participantId)
    ) {
      return res.status(400).json({
        success: false,
        message: "Invalid meeting or participant ID",
      });
    }

    const authorization = await authorizeHost(
      meetingId,
      req.user._id
    );

    if (authorization.error) {
      return res.status(authorization.status).json({
        success: false,
        message: authorization.error,
      });
    }

    const meeting = authorization.meeting;

    if (meeting.status === "cancelled") {
      return res.status(400).json({
        success: false,
        message: "This meeting has been cancelled",
      });
    }

    const participant = await Participant.findOne({
      _id: participantId,
      meeting: meetingId,
      status: "waiting",
    }).populate("user", "name email avatar");

    if (!participant) {
      return res.status(404).json({
        success: false,
        message: "Waiting participant not found",
      });
    }

    const now = new Date();

    participant.status = "joined";
    participant.joinedAt = now;
    participant.approvedAt = now;
    participant.rejectedAt = null;
    participant.leftAt = null;
    participant.isMuted = meeting.settings?.muteOnJoin === true;
    participant.isVideoOff = true;
    participant.isHandRaised = false;

    await participant.save();

    const wasScheduled = meeting.status === "scheduled";

    if (wasScheduled) {
      meeting.status = "active";
      meeting.startedAt = now;
      await meeting.save();
    }

    const io = req.app.get("io");

    // Notify invited users when the meeting starts.
    if (wasScheduled) {
      try {
        const { notifyManyUsers } = await import(
          "../services/notificationService.js"
        );
        const MeetingInvitation = (
          await import("../models/MeetingInvitation.js")
        ).default;

        const invitations = await MeetingInvitation.find({
          meeting: meeting._id,
          status: { $in: ["pending", "accepted"] },
        }).select("recipient");

        const invitedUserIds = invitations.map(
          (inv) => inv.recipient
        );

        if (invitedUserIds.length > 0) {
          await notifyManyUsers({
            recipients: invitedUserIds,
            sender: req.user._id,
            type: "meeting_started",
            title: "Meeting started",
            message: `"${meeting.title}" has started. Join now.`,
            relatedMeeting: meeting._id,
            relatedUser: req.user._id,
            link: `/meeting/${meeting._id}`,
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

    const userId = participant.user._id.toString();
    const roomName = getMeetingRoom(meetingId);

    if (io) {
      const payload = {
        meetingId: String(meetingId),
        participant,
        message: "The host admitted you into the meeting",
      };

      // Private notification to admitted user.
      io.to(userId).emit("participant:admitted", payload);

      // Update host and meeting participants.
      io.to(roomName).emit("participant:admitted", payload);

      const waitingCount = await Participant.countDocuments({
        meeting: meetingId,
        status: "waiting",
      });

      io.to(roomName).emit("waiting-room:updated", {
        meetingId: String(meetingId),
        waitingCount,
      });
    }

    return res.status(200).json({
      success: true,
      message: "Participant admitted successfully",
      participant,
    });
  } catch (error) {
    console.error("Admit participant error:", error);

    return res.status(500).json({
      success: false,
      message: "Failed to admit participant",
    });
  }
};

// REJECT PARTICIPANT — HOST
export const rejectParticipant = async (req, res) => {
  try {
    const { meetingId, participantId } = req.params;

    if (
      !mongoose.Types.ObjectId.isValid(meetingId) ||
      !mongoose.Types.ObjectId.isValid(participantId)
    ) {
      return res.status(400).json({
        success: false,
        message: "Invalid meeting or participant ID",
      });
    }

    const authorization = await authorizeHost(
      meetingId,
      req.user._id
    );

    if (authorization.error) {
      return res.status(authorization.status).json({
        success: false,
        message: authorization.error,
      });
    }

    const participant = await Participant.findOne({
      _id: participantId,
      meeting: meetingId,
      status: "waiting",
    }).populate("user", "name email avatar");

    if (!participant) {
      return res.status(404).json({
        success: false,
        message: "Waiting participant not found",
      });
    }

    participant.status = "rejected";
    participant.rejectedAt = new Date();
    participant.leftAt = null;

    await participant.save();

    const io = req.app.get("io");
    const userId = participant.user._id.toString();
    const roomName = getMeetingRoom(meetingId);

    if (io) {
      const payload = {
        meetingId: String(meetingId),
        participantId: String(participant._id),
        message: "The host did not approve your request to join",
      };

      // Notify the rejected user privately.
      io.to(userId).emit("participant:rejected", payload);

      // Update the host's waiting-room panel.
      io.to(roomName).emit("participant:rejected", payload);

      const waitingCount = await Participant.countDocuments({
        meeting: meetingId,
        status: "waiting",
      });

      io.to(roomName).emit("waiting-room:updated", {
        meetingId: String(meetingId),
        waitingCount,
      });
    }

    return res.status(200).json({
      success: true,
      message: "Participant request rejected",
    });
  } catch (error) {
    console.error("Reject participant error:", error);

    return res.status(500).json({
      success: false,
      message: "Failed to reject participant",
    });
  }
};