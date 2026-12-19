import express from "express";

import {
  getParticipants,
  leaveMeeting,
  updateParticipantStatus,
  muteParticipant,
  removeParticipant,
  updateParticipantPermissions,
  getWaitingParticipants,
  admitParticipant,
  rejectParticipant,
} from "../controllers/participantController.js";

import { protect } from "../middleware/authMiddleware.js";

const router = express.Router();

router.use(protect);

// Waiting room
router.get("/:meetingId/waiting", getWaitingParticipants);
router.patch("/:meetingId/:participantId/admit", admitParticipant);
router.patch("/:meetingId/:participantId/reject", rejectParticipant);

// Meeting participants
router.get("/:meetingId", getParticipants);
router.patch("/:meetingId/leave", leaveMeeting);
router.patch("/:meetingId/status", updateParticipantStatus);

// Host controls
router.patch("/:meetingId/:participantId/mute", muteParticipant);
router.patch(
  "/:meetingId/:participantId/permissions",
  updateParticipantPermissions
);
router.delete("/:meetingId/:participantId", removeParticipant);

export default router;