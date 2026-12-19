
import rateLimit from "express-rate-limit";

const createLimiter = ({
  windowMs,
  limit,
  message,
}) => {
  return rateLimit({
    windowMs,
    limit,
    standardHeaders: "draft-8",
    legacyHeaders: false,
    message: {
      success: false,
      message,
    },
  });
};

// General API protection
export const apiLimiter = createLimiter({
  windowMs: 15 * 60 * 1000,
  limit: 1000,
  message: "Too many requests. Please try again later.",
});

// Login protection
export const loginLimiter = createLimiter({
  windowMs: 15 * 60 * 1000,
  limit: 10,
  message: "Too many login attempts. Try again after 15 minutes.",
});

// Registration protection
export const registerLimiter = createLimiter({
  windowMs: 60 * 60 * 1000,
  limit: 5,
  message: "Too many registration attempts. Try again later.",
});

// Forgot password protection
export const passwordResetLimiter = createLimiter({
  windowMs: 60 * 60 * 1000,
  limit: 5,
  message: "Too many password reset requests. Try again later.",
});

// Email verification protection
export const emailVerificationLimiter = createLimiter({
  windowMs: 60 * 60 * 1000,
  limit: 10,
  message: "Too many verification requests. Try again later.",
});
