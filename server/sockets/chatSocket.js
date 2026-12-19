
import mongoose from "mongoose";
import Meeting from "../models/Meeting.js";
import Participant from "../models/Participant.js";

export const registerChatSocket = (io, socket) => {
  // USER TYPING
  socket.on("chat:typing", async ({ meetingId, isTyping } = {}) => {
    try {
      if (
        !meetingId ||
        !mongoose.isValidObjectId(meetingId) ||
        typeof isTyping !== "boolean"
      ) {
        return;
      }

      const room = `meeting:${meetingId}`;

      // User must be inside the meeting room
      if (!socket.rooms.has(room)) return;

      const [participant, meeting] = await Promise.all([
        Participant.exists({
          meeting: meetingId,
          user: socket.user._id,
          status: "joined",
        }),

        Meeting.findOne({
          _id: meetingId,
          status: { $ne: "ended" },
        }).select("settings.allowChat"),
      ]);

      if (!participant || !meeting) return;

      // Check meeting chat permission
      if (meeting.settings?.allowChat === false) return;

      socket.to(room).emit("chat:user-typing", {
        userId: socket.user._id.toString(),
        name: socket.user.name,
        isTyping,
      });
    } catch (error) {
      console.error("Chat socket typing error:", error);
    }
  });
};
