
import express from "express";

import {
  registerUser,
  loginUser,
  refreshAccessToken,
  logoutUser,
  verifyEmail,
  resendVerificationEmail,
  forgotPassword,
  resetPassword,
  changePassword,
} from "../controllers/authController.js";
import { protect } from "../middleware/authMiddleware.js";
import {
  registerLimiter,
  loginLimiter,
  apiLimiter,
  emailVerificationLimiter,
  passwordResetLimiter,
} from "../middleware/rateLimiters.js";
import { validateLogin, validateRegister } from "../validators/authValidator.js";

const router = express.Router();

// Register
router.post("/register", registerLimiter, validateRegister, registerUser);

router.post("/login", loginLimiter, validateLogin, loginUser);

// Refresh access token
router.post("/refresh", apiLimiter, refreshAccessToken);

// Logout
router.post("/logout", apiLimiter, logoutUser);
router.post(
  "/verify-email",
  emailVerificationLimiter,
  verifyEmail
);
router.post(
  "/resend-verification",
  emailVerificationLimiter,
  resendVerificationEmail
);
router.post("/forgot-password", passwordResetLimiter, forgotPassword);
router.post("/reset-password", passwordResetLimiter, resetPassword
);

router.patch("/change-password", protect, changePassword);
export default router;
