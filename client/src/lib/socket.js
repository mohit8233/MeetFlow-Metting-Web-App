
import { io } from "socket.io-client";

let socket = null;

const getSocketUrl = () => {
  if (typeof window === "undefined") return "";

  const hostname = window.location.hostname;

  const isLocalNetwork =
    hostname === "localhost" ||
    hostname === "127.0.0.1" ||
    /^\d{1,3}(\.\d{1,3}){3}$/.test(hostname) ||
    hostname.endsWith(".local");

  if (isLocalNetwork) {
    return `http://${hostname}:7000`;
  }

  return (
    process.env.NEXT_PUBLIC_SOCKET_URL ||
    `${window.location.protocol}//${window.location.hostname}:7000`
  );
};

export const getSocket = () => {
  if (typeof window === "undefined") return null;

  const token = localStorage.getItem("accessToken");

  if (!token) {
    throw new Error("Authentication token not found. Please login.");
  }

  if (!socket) {
    socket = io(getSocketUrl(), {
      autoConnect: false,
      transports: ["websocket", "polling"],
      auth: { token },
      reconnection: true,
      reconnectionAttempts: 10,
      reconnectionDelay: 1000,
      reconnectionDelayMax: 5000,
      timeout: 20000,
    });

    return socket;
  }

  const previousToken = socket.auth?.token;

  if (previousToken !== token) {
    socket.auth = { token };

    if (socket.connected) {
      socket.disconnect();
      socket.connect();
    }
  }

  return socket;
};

export const disconnectSocket = () => {
  if (socket) {
    socket.removeAllListeners();
    socket.disconnect();
    socket = null;
  }
};
