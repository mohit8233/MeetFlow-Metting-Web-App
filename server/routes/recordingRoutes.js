import express from "express";
import {
  saveRecording,
  getMeetingRecordings,
} from "../controllers/recordingController.js";

import { protect } from "../middleware/authMiddleware.js";

const router = express.Router();

router.use(protect);

router.post("/", saveRecording);
router.get("/:meetingId", getMeetingRecordings);

export default router;