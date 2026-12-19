
import User from "../models/User.js";
import { verifyAccessToken } from "../utils/generateToken.js";

const socketAuth = async (socket, next) => {
  try {
    const token = socket.handshake.auth?.token;

    if (!token) {
      return next(new Error("Authentication required"));
    }

    const decoded = verifyAccessToken(token);

    if (!decoded?.id) {
      return next(new Error("Invalid authentication token"));
    }

    const user = await User.findById(decoded.id).select(
      "_id name email avatar status"
    );

    if (!user || user.status !== "active") {
      return next(new Error("Unauthorized user"));
    }

    // Authenticated user
    socket.user = user;

    // Data accessible through fetchSockets()
    socket.data.user = {
      _id: user._id.toString(),
      name: user.name,
      email: user.email,
      avatar: user.avatar,
    };

    socket.data.userId = user._id.toString();
    socket.data.name = user.name;

    next();
  } catch (error) {
    console.error("Socket authentication error:", error.message);
    next(new Error("Invalid or expired token"));
  }
};

export default socketAuth;
