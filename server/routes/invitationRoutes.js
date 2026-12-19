import express from "express";
import {
  sendInvitation,
  getMyInvitations,
  respondToInvitation,
} from "../controllers/invitationController.js";
import { protect } from "../middleware/authMiddleware.js";

const router = express.Router();

router.use(protect);

router.post("/", sendInvitation);
router.get("/", getMyInvitations);
router.patch("/:id/respond", respondToInvitation);

export default router;