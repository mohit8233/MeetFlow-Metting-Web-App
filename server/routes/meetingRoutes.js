import express from "express";

import {
  createMeeting,
  getMyMeetings,
  getUpcomingMeetings,
  getMeetingDetails,
  updateScheduledMeeting,
  cancelScheduledMeeting,
  joinMeeting,
  endMeeting,
  getMeetingById,
  updateMeetingSettings,
  generateLiveKitToken,
  getMeetingNotes,
  updateMeetingNotes,
} from "../controllers/meetingController.js";

import { protect } from "../middleware/authMiddleware.js";

import {
  validateCreateMeeting,
  validateUpdateMeeting,
  validateJoinMeeting,
} from "../validators/meetingValidator.js";

const router = express.Router();

// Authentication required for all meeting routes
router.use(protect);

// Create or schedule a new meeting
router.post("/create", validateCreateMeeting, createMeeting);

// Get meetings hosted by or involving current user
router.get("/my-meetings", getMyMeetings);

// Get upcoming scheduled/active meetings
router.get("/upcoming", getUpcomingMeetings);

// Join meeting using meeting code
router.post("/join", validateJoinMeeting, joinMeeting);

// Join meeting using MongoDB meeting ID
router.post("/:id/join", joinMeeting);

// Get scheduled/general meeting details
router.get("/:id/details", getMeetingDetails);

// Update a scheduled meeting
router.patch("/:id", validateUpdateMeeting, updateScheduledMeeting);

// Cancel a scheduled meeting
router.patch("/:id/cancel", cancelScheduledMeeting);

// Meeting notes saved with the room (host / joined participants)
router.get("/:id/notes", getMeetingNotes);
router.put("/:id/notes", updateMeetingNotes);

// Get active meeting details (requires joined participant)
router.get("/:id", getMeetingById);

// Generate LiveKit access token
router.get("/:id/livekit-token", generateLiveKitToken);

// Update meeting settings
router.patch("/:id/settings", updateMeetingSettings);

// End meeting
router.patch("/:id/end", endMeeting);

export default router;
