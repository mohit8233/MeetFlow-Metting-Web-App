



import express from "express";
import {
  getAdminDashboard,
  getAllUsers,
  updateUserStatus,
} from "../controllers/adminController.js";
import { protect, adminOnly } from "../middleware/authMiddleware.js";

const router = express.Router();

router.use(protect, adminOnly);

router.get("/dashboard", getAdminDashboard);
router.get("/users", getAllUsers);
router.patch("/users/:id/status", updateUserStatus);

export default router;