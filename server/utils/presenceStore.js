
const onlineUsers = new Map();

// Add socket for a user
export const addOnlineUser = (userId, socketId) => {
  if (!userId || !socketId) return false;

  const id = String(userId);

  if (!onlineUsers.has(id)) {
    onlineUsers.set(id, new Set());
  }

  const sockets = onlineUsers.get(id);
  const wasOffline = sockets.size === 0;

  sockets.add(String(socketId));

  return wasOffline;
};

// Remove socket for a user
export const removeOnlineUser = (userId, socketId) => {
  if (!userId || !socketId) return false;

  const id = String(userId);
  const sockets = onlineUsers.get(id);

  if (!sockets) return false;

  sockets.delete(String(socketId));

  if (sockets.size === 0) {
    onlineUsers.delete(id);
    return true;
  }

  return false;
};

// Check user online status
export const isUserOnline = (userId) => {
  if (!userId) return false;

  return onlineUsers.has(String(userId));
};

// Get all online user IDs
export const getOnlineUserIds = () => {
  return [...onlineUsers.keys()];
};

// Get user's active socket count
export const getUserSocketCount = (userId) => {
  if (!userId) return 0;

  return onlineUsers.get(String(userId))?.size || 0;
};

// Get user's active socket IDs
export const getUserSockets = (userId) => {
  if (!userId) return [];

  return [...(onlineUsers.get(String(userId)) || [])];
};
