
import express from "express";

import {
  getMe,
  updateProfile,
  searchUsers,
  updatePreferences,
  uploadAvatar,
  removeAvatar,
} from "../controllers/userController.js";

import { protect } from "../middleware/authMiddleware.js";
import upload from "../middleware/uploadMiddleware.js";

const router = express.Router();

router.use(protect);

// Profile
router.get("/me", getMe);
router.get("/search", searchUsers);
router.patch("/profile", updateProfile);
router.patch("/preferences", updatePreferences);

// Avatar management
router.post("/avatar", upload.single("avatar"), uploadAvatar);
router.delete("/avatar", removeAvatar);

export default router;
