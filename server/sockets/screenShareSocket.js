
import mongoose from "mongoose";
import Meeting from "../models/Meeting.js";
import Participant from "../models/Participant.js";

// Active screen shares
const activeScreenShares = new Map();

// Stop screen share from backend
export const stopMeetingScreenShare = (io, meetingId) => {
  const id = meetingId.toString();
  const sharer = activeScreenShares.get(id);

  if (!sharer) return;

  activeScreenShares.delete(id);

  io.to(`meeting:${id}`).emit("screen-share:force-stop", {
    meetingId: id,
    userId: sharer.userId,
  });
};

export const registerScreenShareSocket = (io, socket) => {
  // START SCREEN SHARING
  socket.on("screen-share:start", async ({ meetingId } = {}, callback) => {
    try {
      if (!meetingId || !mongoose.isValidObjectId(meetingId)) {
        return callback?.({
          success: false,
          message: "Invalid meeting ID",
        });
      }

      const id = meetingId.toString();
      const room = `meeting:${id}`;

      if (!socket.rooms.has(room)) {
        return callback?.({
          success: false,
          message: "Join the meeting before sharing your screen",
        });
      }

      const [meeting, participant] = await Promise.all([
        Meeting.findById(id),
        Participant.findOne({
          meeting: id,
          user: socket.user._id,
          status: "joined",
        }),
      ]);

      if (!meeting || meeting.status === "ended" || !participant) {
        return callback?.({
          success: false,
          message: "You are not an active participant",
        });
      }

      if (!meeting.settings?.allowScreenShare) {
        return callback?.({
          success: false,
          message: "Screen sharing is disabled",
        });
      }

      const currentSharer = activeScreenShares.get(id);

      if (
        currentSharer &&
        currentSharer.userId !== socket.user._id.toString()
      ) {
        return callback?.({
          success: false,
          message: "Someone is already sharing their screen",
        });
      }

      if (currentSharer?.socketId === socket.id) {
        return callback?.({
          success: true,
          message: "Screen sharing is already active",
        });
      }

      if (currentSharer) {
        return callback?.({
          success: false,
          message: "Your screen is already being shared from another device",
        });
      }

      const sharer = {
        meetingId: id,
        socketId: socket.id,
        userId: socket.user._id.toString(),
        name: socket.user.name,
      };

      activeScreenShares.set(id, sharer);

      io.to(room).emit("screen-share:started", sharer);

      return callback?.({
        success: true,
        message: "Screen sharing started",
      });
    } catch (error) {
      console.error("Screen share start error:", error);

      return callback?.({
        success: false,
        message: "Unable to start screen sharing",
      });
    }
  });

  // STOP SCREEN SHARING
  socket.on("screen-share:stop", ({ meetingId } = {}, callback) => {
    try {
      if (!meetingId || !mongoose.isValidObjectId(meetingId)) {
        return callback?.({
          success: false,
          message: "Invalid meeting ID",
        });
      }

      const id = meetingId.toString();
      const room = `meeting:${id}`;
      const currentSharer = activeScreenShares.get(id);

      if (
        !socket.rooms.has(room) ||
        !currentSharer ||
        currentSharer.socketId !== socket.id
      ) {
        return callback?.({
          success: false,
          message: "You are not the active screen sharer",
        });
      }

      activeScreenShares.delete(id);

      io.to(room).emit("screen-share:stopped", {
        meetingId: id,
        userId: socket.user._id.toString(),
      });

      return callback?.({
        success: true,
        message: "Screen sharing stopped",
      });
    } catch (error) {
      console.error("Screen share stop error:", error);

      return callback?.({
        success: false,
        message: "Unable to stop screen sharing",
      });
    }
  });

  // AUTOMATIC CLEANUP ON DISCONNECT
  socket.on("disconnecting", () => {
    for (const [meetingId, sharer] of activeScreenShares.entries()) {
      if (sharer.socketId === socket.id) {
        activeScreenShares.delete(meetingId);

        io.to(`meeting:${meetingId}`).emit("screen-share:stopped", {
          meetingId,
          userId: sharer.userId,
        });
      }
    }
  });
};
