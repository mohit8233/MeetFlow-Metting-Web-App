import mongoose from "mongoose";
import Meeting from "../models/Meeting.js";
import Participant from "../models/Participant.js";

const getParticipantList = (sockets) => {
  const uniqueDevices = new Map();

  sockets.forEach((item) => {
    const userId = item.data.userId?.toString();

    if (!userId) return;

    uniqueDevices.set(item.id, {
      socketId: item.id,
      deviceId: item.id,
      userId,
      name: item.data.name || "Participant",
    });
  });

  return Array.from(uniqueDevices.values());
};

const broadcastParticipants = async (io, room) => {
  try {
    const sockets = await io.in(room).fetchSockets();

    io.to(room).emit(
      "meeting:participants",
      getParticipantList(sockets)
    );
  } catch (error) {
    console.error("Broadcast participants error:", error);
  }
};

export const registerMeetingSocket = (io, socket) => {
  socket.data.userId = socket.user._id.toString();
  socket.data.name = socket.user.name;
  socket.data.deviceId = socket.id;

  socket.on("meeting:join", async ({ meetingId } = {}, callback) => {
    try {
      if (!meetingId || !mongoose.Types.ObjectId.isValid(meetingId)) {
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
          socketId: socket.id,
        });
      }

      await socket.join(room);

      socket.to(room).emit("participant:connected", {
        userId: socket.data.userId,
        socketId: socket.id,
        deviceId: socket.id,
        name: socket.data.name,
      });

      await broadcastParticipants(io, room);

      return callback?.({
        success: true,
        message: "Joined meeting room successfully",
        meetingId: meeting._id.toString(),
        socketId: socket.id,
      });
    } catch (error) {
      console.error("Meeting socket join error:", error);

      return callback?.({
        success: false,
        message: "Unable to join meeting",
      });
    }
  });

  socket.on("meeting:leave", async ({ meetingId } = {}, callback) => {
    try {
      if (!meetingId || !mongoose.Types.ObjectId.isValid(meetingId)) {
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

      socket.to(room).emit("participant:disconnected", {
        userId: socket.data.userId,
        socketId: socket.id,
        deviceId: socket.id,
      });

      await socket.leave(room);
      await broadcastParticipants(io, room);

      return callback?.({
        success: true,
        message: "Left meeting room successfully",
      });
    } catch (error) {
      console.error("Meeting socket leave error:", error);

      return callback?.({
        success: false,
        message: "Unable to leave meeting room",
      });
    }
  });
};
