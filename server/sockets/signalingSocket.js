
export const registerSignalingSocket = (io, socket) => {
  const relaySignal = (eventName, payload, signalKey) => {
    try {
      const {
        meetingId,
        targetSocketId,
        [signalKey]: signal,
      } = payload || {};

      if (!meetingId || !targetSocketId || !signal) {
        return;
      }

      const room = `meeting:${meetingId}`;

      // Sender must belong to meeting
      if (!socket.rooms.has(room)) {
        return;
      }

      // Prevent sending to self
      if (targetSocketId === socket.id) {
        return;
      }

      const targetSocket = io.sockets.sockets.get(targetSocketId);

      // Receiver must belong to same meeting
      if (!targetSocket || !targetSocket.rooms.has(room)) {
        return;
      }

      io.to(targetSocketId).emit(eventName, {
        [signalKey]: signal,
        senderId: socket.id,
      });
    } catch (error) {
      console.error(`${eventName} error:`, error);
    }
  };

  socket.on("webrtc:offer", (payload) => {
    relaySignal("webrtc:offer", payload, "offer");
  });

  socket.on("webrtc:answer", (payload) => {
    relaySignal("webrtc:answer", payload, "answer");
  });

  socket.on("webrtc:ice-candidate", (payload) => {
    relaySignal(
      "webrtc:ice-candidate",
      payload,
      "candidate"
    );
  });
};
