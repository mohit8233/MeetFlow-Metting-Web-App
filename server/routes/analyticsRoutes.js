
import express from "express";

import {
  getMeetingAnalyticsOverview,
  getMeetingAnalyticsTrends,
} from "../controllers/analyticsController.js";

import { protect } from "../middleware/authMiddleware.js";

const router = express.Router();

// Authentication required
router.use(protect);

// Meeting analytics overview
router.get("/overview", getMeetingAnalyticsOverview);

// Meeting analytics trends
router.get("/trends", getMeetingAnalyticsTrends);

export default router;
