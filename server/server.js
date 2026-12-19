
import "dotenv/config";

import express from "express";
import http from "http";
import cors from "cors";
import cookieParser from "cookie-parser";
import helmet from "helmet";
import { Server } from "socket.io";

import checkEnv from "./utils/checkEnv.js";
import connectDB from "./config/db.js";

import authRoutes from "./routes/authRoutes.js";
import userRoutes from "./routes/userRoutes.js";
import meetingRoutes from "./routes/meetingRoutes.js";
import participantRoutes from "./routes/participantRoutes.js";
import messageRoutes from "./routes/messageRoutes.js";
import fileRoutes from "./routes/fileRoutes.js";
import adminRoutes from "./routes/adminRoutes.js";
import notificationRoutes from "./routes/notificationRoutes.js";
import recordingRoutes from "./routes/recordingRoutes.js";
import invitationRoutes from "./routes/invitationRoutes.js";
import contactRoutes from "./routes/contactRoutes.js";
import analyticsRoutes from "./routes/analyticsRoutes.js";

import registerSocketHandlers from "./sockets/socketHandler.js";
import socketAuth from "./middleware/socketAuth.js";
import { startScheduler } from "./services/schedulerService.js";

import {
  notFound,
  errorHandler,
} from "./middleware/errorMiddleware.js";

const app = express();

// Required for Render reverse proxy and express-rate-limit
app.set("trust proxy", 1);

const server = http.createServer(app);

const PORT = Number(process.env.PORT) || 7000;
const isProduction = process.env.NODE_ENV === "production";

const allowedOrigins = (process.env.CLIENT_URL || "")
  .split(",")
  .map((url) => url.trim())
  .filter(Boolean);

const isAllowedOrigin = (origin) => {
  if (!origin) return true;

  if (allowedOrigins.includes(origin)) return true;

  if (!isProduction) {
    try {
      const url = new URL(origin);
      const hostname = url.hostname;

      const isLocalhost =
        hostname === "localhost" ||
        hostname === "127.0.0.1";

      const isPrivateIPv4 =
        /^10\.\d{1,3}\.\d{1,3}\.\d{1,3}$/.test(hostname) ||
        /^192\.168\.\d{1,3}\.\d{1,3}$/.test(hostname) ||
        /^172\.(1[6-9]|2\d|3[01])\.\d{1,3}\.\d{1,3}$/.test(hostname);

      return (
        (isLocalhost || isPrivateIPv4) &&
        url.protocol === "http:" &&
        url.port === "3000"
      );
    } catch {
      return false;
    }
  }

  return false;
};

const corsOptions = {
  origin: (origin, callback) => {
    if (isAllowedOrigin(origin)) {
      return callback(null, true);
    }

    console.log("Blocked CORS origin:", origin);
    return callback(new Error("Not allowed by CORS"));
  },
  credentials: true,
  methods: ["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
  allowedHeaders: [
    "Content-Type",
    "Authorization",
    "X-Requested-With",
  ],
};

app.use(cors(corsOptions));

app.use(helmet());

app.use(express.json({ limit: "10mb" }));
app.use(express.urlencoded({ extended: true }));
app.use(cookieParser());

app.get("/", (req, res) => {
  res.json({
    success: true,
    message: "MeetFlow API is running 🚀",
  });
});

app.get("/api/health", (req, res) => {
  res.json({
    success: true,
    message: "MeetFlow server is healthy",
    timestamp: new Date().toISOString(),
  });
});

app.use("/api/auth", authRoutes);
app.use("/api/users", userRoutes);
app.use("/api/meetings", meetingRoutes);
app.use("/api/participants", participantRoutes);
app.use("/api/messages", messageRoutes);
app.use("/api/notifications", notificationRoutes);
app.use("/api/recordings", recordingRoutes);
app.use("/api/files", fileRoutes);
app.use("/api/admin", adminRoutes);
app.use("/api/analytics", analyticsRoutes);
app.use("/api/invitations", invitationRoutes);
app.use("/api/contacts", contactRoutes);

app.use(notFound);
app.use(errorHandler);

const io = new Server(server, {
  cors: corsOptions,
  pingInterval: 25000,
  pingTimeout: 20000,
});

app.set("io", io);

io.use(socketAuth);
registerSocketHandlers(io);

const startServer = async () => {
  try {
    checkEnv();
    await connectDB();
    startScheduler(io);

    server.listen(PORT, "0.0.0.0", () => {
      console.log("----------------------------------");
      console.log("MeetFlow Server Started 🚀");
      console.log("----------------------------------");
      console.log(`Port: ${PORT}`);
      console.log(`Local API: http://localhost:${PORT}`);
      console.log("LAN API: http://<your-laptop-ip>:" + PORT);
      console.log("Allowed Frontend Origins:");

      allowedOrigins.forEach((origin) => {
        console.log(`- ${origin}`);
      });

      console.log("----------------------------------");
    });
  } catch (error) {
    console.error("Server startup failed:", error.message);
    process.exit(1);
  }
};

startServer();
