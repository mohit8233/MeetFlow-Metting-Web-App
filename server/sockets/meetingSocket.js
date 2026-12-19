
import mongoose from "mongoose";
import Meeting from "../models/Meeting.js";
import Participant from "../models/Participant.js";

const getParticipantList = (sockets) => {
  const uniqueParticipants = new Map();

  sockets.forEach((item) => {
    const userId = item.data.userId?.toString();

    if (!userId) return;

    if (!uniqueParticipants.has(userId)) {
      uniqueParticipants.set(userId, {
        socketId: item.id,
        userId,
        name: item.data.name || "Participant",
      });
    }
  });

  return Array.from(uniqueParticipants.values());
};

const broadcastParticipants = async (io, room) => {
  const sockets = await io.in(room).fetchSockets();

  io.to(room).emit(
    "meeting:participants",
    getParticipantList(sockets)
  );
};

export const registerMeetingSocket = (io, socket) => {
  // Authenticated user information
  socket.data.userId = socket.user._id.toString();
  socket.data.name = socket.user.name;

  // JOIN MEETING
  socket.on("meeting:join", async ({ meetingId } = {}, callback) => {
    try {
      if (
        !meetingId ||
        !mongoose.Types.ObjectId.isValid(meetingId)
      ) {
        return callback?.({
          success: false,
          message: "Invalid meeting ID",
        });
      }

      const meeting = await Meeting.findById(meetingId);

      if (!meeting || meeting.status === "ended") {
        return callback?.({
          success: false,
          message: "Meeting not found or already ended",
        });
      }

      // Verify participant joined through API first
      const participant = await Participant.findOne({
        meeting: meeting._id,
        user: socket.user._id,
        status: "joined",
      });

      if (!participant) {
        return callback?.({
          success: false,
          message: "Join the meeting through API first",
        });
      }

      const room = `meeting:${meeting._id}`;

      if (socket.rooms.has(room)) {
        return callback?.({
          success: true,
          message: "Already joined meeting room",
          meetingId: meeting._id.toString(),
        });
      }

      await socket.join(room);

      // Notify other participants
      socket.to(room).emit("participant:connected", {
        userId: socket.data.userId,
        name: socket.data.name,
      });

      // Broadcast updated participant list
      await broadcastParticipants(io, room);

      return callback?.({
        success: true,
        message: "Joined meeting room successfully",
        meetingId: meeting._id.toString(),
      });
    } catch (error) {
      console.error("Meeting socket join error:", error);

      return callback?.({
        success: false,
        message: "Unable to join meeting",
      });
    }
  });

  // LEAVE MEETING SOCKET ROOM
  socket.on("meeting:leave", async ({ meetingId } = {}, callback) => {
    try {
      if (
        !meetingId ||
        !mongoose.Types.ObjectId.isValid(meetingId)
      ) {
        return callback?.({
          success: false,
          message: "Invalid meeting ID",
        });
      }

      const meeting = await Meeting.findById(meetingId).select(
        "host status"
      );

      if (!meeting) {
        return callback?.({
          success: false,
          message: "Meeting not found",
        });
      }

      const room = `meeting:${meetingId}`;

      if (!socket.rooms.has(room)) {
        return callback?.({
          success: true,
          message: "Already left meeting room",
        });
      }

      // Host must use End Meeting API.
      if (
        meeting.status !== "ended" &&
        meeting.host.toString() === socket.data.userId
      ) {
        return callback?.({
          success: false,
          message: "Host must end the meeting for everyone",
          requiresEndMeeting: true,
        });
      }

      // Notify other participants
      socket.to(room).emit("participant:disconnected", {
        userId: socket.data.userId,
        socketId: socket.id,
      });

      await socket.leave(room);

      // Broadcast updated participant list
      await broadcastParticipants(io, room);

      return callback?.({
        success: true,
        message: "Left meeting room successfully",
      });
    } catch (error) {
      console.error("Meeting socket leave error:", error);

      return callback?.({
        success: false,
        message: "Unable to leave meeting",
      });
    }
  });
};
