
import { registerMeetingSocket } from "./meetingSocket.js";
import { registerChatSocket } from "./chatSocket.js";
import { registerSignalingSocket } from "./signalingSocket.js";
import { registerNotificationSocket } from "./notificationSocket.js";
import { registerScreenShareSocket } from "./screenShareSocket.js";

import Contact from "../models/Contact.js";
import User from "../models/User.js";

import {
  addOnlineUser,
  removeOnlineUser,
  getOnlineUserIds,
} from "../utils/presenceStore.js";

const getAcceptedContacts = async (userId) => {
  const contacts = await Contact.find({
    status: "accepted",
    $or: [
      { requester: userId },
      { recipient: userId },
    ],
  }).select("requester recipient");

  return contacts.map((contact) =>
    contact.requester.toString() === userId.toString()
      ? contact.recipient.toString()
      : contact.requester.toString()
  );
};

const notifyContacts = async (io, userId, payload) => {
  try {
    const contacts = await getAcceptedContacts(userId);

    contacts.forEach((contactId) => {
      io.to(contactId).emit("presence:update", payload);
    });
  } catch (error) {
    console.error("Notify contacts error:", error);
  }
};

const registerSocketHandlers = (io) => {
  io.on("connection", async (socket) => {
    try {
      if (!socket.user?._id) {
        socket.disconnect(true);
        return;
      }

      const userId = socket.user._id.toString();

      socket.data.userId = userId;
      socket.data.name = socket.user.name;

      console.log("User connected:", socket.id, userId);

      // Personal room for notifications and presence.
      await socket.join(userId);

      const wasOffline = addOnlineUser(userId, socket.id);

      registerMeetingSocket(io, socket);
      registerChatSocket(io, socket);
      registerSignalingSocket(io, socket);
      registerNotificationSocket(io, socket);
      registerScreenShareSocket(io, socket);

      if (wasOffline) {
        await notifyContacts(io, userId, {
          userId,
          status: "online",
        });
      }

      const contacts = await getAcceptedContacts(userId);
      const onlineUsers = getOnlineUserIds();

      socket.emit(
        "presence:initial",
        contacts.map((contactId) => ({
          userId: contactId,
          status: onlineUsers.includes(contactId)
            ? "online"
            : "offline",
        }))
      );

      // Notify meeting members when this socket disconnects.
      socket.on("disconnecting", () => {
        for (const room of socket.rooms) {
          if (room.startsWith("meeting:")) {
            socket.to(room).emit("participant:disconnected", {
              userId,
              socketId: socket.id,
            });
          }
        }
      });

      socket.on("disconnect", async (reason) => {
        try {
          console.log(
            "User disconnected:",
            socket.id,
            reason
          );

          // Only update global presence when the user's
          // final connected socket goes offline.
          const wentOffline = removeOnlineUser(
            userId,
            socket.id
          );

          // IMPORTANT:
          // Do not mark meeting participants as "left" here.
          // Network loss can be temporary. The participant
          // remains a meeting member and can reconnect.
          if (wentOffline) {
            await User.findByIdAndUpdate(userId, {
              $set: { lastSeen: new Date() },
            }).catch(() => {});

            await notifyContacts(io, userId, {
              userId,
              status: "offline",
            });
          }
        } catch (error) {
          console.error("Socket disconnect error:", error);
        }
      });
    } catch (error) {
      console.error("Socket connection handler error:", error);
      socket.disconnect(true);
    }
  });
};

export default registerSocketHandlers;
