
import express from "express";

import {
  getMessages,
  sendMessage,
  replyToMessage,
  editMessage,
  deleteMessage,
} from "../controllers/messageController.js";

import { protect } from "../middleware/authMiddleware.js";

const router = express.Router();

router.use(protect);

// Get chat history
router.get("/:meetingId", getMessages);

// Send new message
router.post("/:meetingId", sendMessage);

// Reply to a message
router.post(
  "/:meetingId/:messageId/reply",
  replyToMessage
);

// Edit own message
router.patch(
  "/:meetingId/:messageId",
  editMessage
);

// Delete own message
router.delete(
  "/:meetingId/:messageId",
  deleteMessage
);

export default router;
