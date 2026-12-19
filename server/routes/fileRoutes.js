import express from "express";
import { uploadFile, getMeetingFiles } from "../controllers/fileController.js";
import { protect } from "../middleware/authMiddleware.js";
import upload from "../middleware/uploadMiddleware.js";

const router = express.Router();

router.use(protect);

router.post("/upload", upload.single("file"), uploadFile);
router.get("/:meetingId", getMeetingFiles);

export default router;