
import User from "../models/User.js";

import {
  generateAccessToken,
  generateRefreshToken,
  hashToken,
  verifyRefreshToken,
} from "../utils/generateToken.js";
import { sendPasswordResetEmail } from "../services/emailService.js";
import {
  sendVerificationEmail,
} from "../services/emailService.js";

import {
  generateVerificationToken,
} from "../utils/generateVerificationToken.js";
const getCookieOptions = () => ({
  httpOnly: true,
  secure: process.env.NODE_ENV === "production",
  sameSite:
    process.env.NODE_ENV === "production"
      ? "none"
      : "lax",
  path: "/api/auth",
  maxAge: 7 * 24 * 60 * 60 * 1000,
});
const sendAuthResponse = (res, user, accessToken) => {
  return res.status(200).json({
    success: true,
    message: "Authentication successful",
    accessToken,
    user: {
      id: user._id,
      name: user.name,
      email: user.email,
      avatar: user.avatar,
      role: user.role,
      isEmailVerified: user.isEmailVerified,
    },
  });
};

// REGISTER

export const registerUser = async (req, res, next) => {
  try {
    const { name, email, password } = req.body;

    const normalizedEmail = email.trim().toLowerCase();

    const existingUser = await User.findOne({
      email: normalizedEmail,
    });

    if (existingUser) {
      return res.status(409).json({
        success: false,
        message: "An account with this email already exists",
      });
    }

    const {
      token,
      hashedToken,
      expiresAt,
    } = generateVerificationToken();

    const user = await User.create({
      name: name.trim(),
      email: normalizedEmail,
      password,
      authProvider: "local",
      isEmailVerified: false,
      emailVerificationToken: hashedToken,
      emailVerificationExpires: expiresAt,
    });

    const verificationUrl =
      `${process.env.FRONTEND_URL}/verify-email?token=${token}`;

    try {
      await sendVerificationEmail({
        to: user.email,
        name: user.name,
        verificationUrl,
      });
    } catch (emailError) {
      await User.findByIdAndDelete(user._id);

      return res.status(503).json({
        success: false,
        message: "Verification email could not be sent. Please try again.",
      });
    }

    return res.status(201).json({
      success: true,
      message: "Account created. Please verify your email.",
    });
  } catch (error) {
    next(error);
  }
};

export const resendVerificationEmail = async (req, res, next) => {
  try {
    const email = req.body.email?.trim().toLowerCase();

    if (!email) {
      return res.status(400).json({
        success: false,
        message: "Email is required",
      });
    }

    const user = await User.findOne({ email });

    // Avoid revealing whether an email is registered.
    if (!user || user.isEmailVerified) {
      return res.status(200).json({
        success: true,
        message: "If the account needs verification, an email will be sent.",
      });
    }

    const { token, hashedToken, expiresAt } =
      generateVerificationToken();

    user.emailVerificationToken = hashedToken;
    user.emailVerificationExpires = expiresAt;

    await user.save();

    const verificationUrl =
      `${process.env.FRONTEND_URL}/verify-email?token=${token}`;

    try {
      await sendVerificationEmail({
        to: user.email,
        name: user.name,
        verificationUrl,
      });
    } catch (emailError) {
      user.emailVerificationToken = undefined;
      user.emailVerificationExpires = undefined;
      await user.save();

      return res.status(503).json({
        success: false,
        message: "Verification email could not be sent. Please try again.",
      });
    }

    return res.status(200).json({
      success: true,
      message: "Verification email sent. Please check your inbox.",
    });
  } catch (error) {
    next(error);
  }
};
// LOGIN
export const loginUser = async (req, res, next) => {
  try {
    const { email, password } = req.body;

    if (!email || !password) {
      return res.status(400).json({
        success: false,
        message: "Email and password are required",
      });
    }

    const user = await User.findOne({
      email: email.trim().toLowerCase(),
    }).select("+password");

    if (!user || !user.password) {
      return res.status(401).json({
        success: false,
        message: "Invalid email or password",
      });
    }

    if (user.status !== "active") {
      return res.status(403).json({
        success: false,
        message: "Your account is suspended",
      });
    }

    const isPasswordValid = await user.comparePassword(password);

    if (!isPasswordValid) {
      return res.status(401).json({
        success: false,
        message: "Invalid email or password",
      });
    }
    if (!user.isEmailVerified) {
  return res.status(403).json({
    success: false,
    message: "Please verify your email before logging in.",
  });
}

    const accessToken = generateAccessToken(user._id);
    const refreshToken = generateRefreshToken(user._id);

    user.refreshTokenHash = hashToken(refreshToken);
    await user.save();

    res.cookie(
      "meetflowRefreshToken",
      refreshToken,
      getCookieOptions()
    );

    return sendAuthResponse(res, user, accessToken);
  } catch (error) {
    next(error);
  }
};

// REFRESH ACCESS TOKEN
export const refreshAccessToken = async (req, res, next) => {
  try {
    const refreshToken = req.cookies.meetflowRefreshToken;

    if (!refreshToken) {
      return res.status(401).json({
        success: false,
        message: "Refresh token not found",
      });
    }

    const decoded = verifyRefreshToken(refreshToken);

    const user = await User.findById(decoded.id)
      .select("+refreshTokenHash");

    if (
      !user ||
      user.status !== "active" ||
      !user.refreshTokenHash ||
      user.refreshTokenHash !== hashToken(refreshToken)
    ) {
      return res.status(401).json({
        success: false,
        message: "Invalid refresh token",
      });
    }

    // Rotate refresh token
    const newRefreshToken = generateRefreshToken(user._id);
    const newAccessToken = generateAccessToken(user._id);

    user.refreshTokenHash = hashToken(newRefreshToken);
    await user.save();

    res.cookie(
      "meetflowRefreshToken",
      newRefreshToken,
      getCookieOptions()
    );

    return sendAuthResponse(res, user, newAccessToken);
  } catch (error) {
    res.clearCookie("meetflowRefreshToken", {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite:
  process.env.NODE_ENV === "production"
    ? "none"
    : "lax",
    });

    return res.status(401).json({
      success: false,
      message: "Session expired. Please login again.",
    });
  }
};

// LOGOUT
export const logoutUser = async (req, res, next) => {
  try {
    const refreshToken = req.cookies.meetflowRefreshToken;

    if (refreshToken) {
      try {
        const decoded = verifyRefreshToken(refreshToken);

        await User.findOneAndUpdate(
          {
            _id: decoded.id,
            refreshTokenHash: hashToken(refreshToken),
          },
          {
            $unset: { refreshTokenHash: 1 },
          }
        );
      } catch {
        // Invalid or expired token; clear the cookie anyway.
      }
    }

    res.clearCookie("meetflowRefreshToken", {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "lax",
      path: "/api/auth",
    });

    return res.status(200).json({
      success: true,
      message: "Logged out successfully",
    });
  } catch (error) {
    next(error);
  }
};


export const verifyEmail = async (req, res, next) => {
  try {
    const { token } = req.body;

    if (!token) {
      return res.status(400).json({
        success: false,
        message: "Verification token is required",
      });
    }

    const hashedToken = hashToken(token);

    const user = await User.findOne({
      emailVerificationToken: hashedToken,
      emailVerificationExpires: { $gt: new Date() },
    }).select(
      "+emailVerificationToken +emailVerificationExpires"
    );

    if (!user) {
      return res.status(400).json({
        success: false,
        message: "Invalid or expired verification link",
      });
    }

    user.isEmailVerified = true;
    user.emailVerificationToken = undefined;
    user.emailVerificationExpires = undefined;

    await user.save();

    return res.status(200).json({
      success: true,
      message: "Email verified successfully. You can now login.",
    });
  } catch (error) {
    next(error);
  }
};

export const forgotPassword = async (req, res, next) => {
  try {
    const email = req.body.email?.trim().toLowerCase();

    if (!email) {
      return res.status(400).json({
        success: false,
        message: "Email is required",
      });
    }

    const user = await User.findOne({
      email,
      authProvider: "local",
    });

    // Do not reveal whether an account exists.
    if (!user) {
      return res.status(200).json({
        success: true,
        message: "If an account exists, a password reset email will be sent.",
      });
    }

    const { token, hashedToken, expiresAt } =
      generateVerificationToken();

    user.passwordResetToken = hashedToken;
    user.passwordResetExpires = expiresAt;

    await user.save();

    const resetUrl =
      `${process.env.FRONTEND_URL}/reset-password?token=${token}`;

    try {
      await sendPasswordResetEmail({
        to: user.email,
        name: user.name,
        resetUrl,
      });
    } catch (emailError) {
      user.passwordResetToken = undefined;
      user.passwordResetExpires = undefined;
      await user.save();

      return res.status(503).json({
        success: false,
        message: "Password reset email could not be sent. Please try again.",
      });
    }

    return res.status(200).json({
      success: true,
      message: "Password reset email sent. Please check your inbox.",
    });
  } catch (error) {
    next(error);
  }
};
export const resetPassword = async (req, res, next) => {
  try {
    const { token, password } = req.body;

    if (!token || !password || password.length < 8) {
      return res.status(400).json({
        success: false,
        message: "Valid token and password (minimum 8 characters) are required",
      });
    }

    const hashedToken = hashToken(token);

    const user = await User.findOne({
      passwordResetToken: hashedToken,
      passwordResetExpires: { $gt: new Date() },
    }).select("+passwordResetToken +passwordResetExpires +password");

    if (!user) {
      return res.status(400).json({
        success: false,
        message: "Invalid or expired reset link",
      });
    }

    user.password = password;
    user.passwordResetToken = undefined;
    user.passwordResetExpires = undefined;
    user.refreshTokenHash = undefined;

    await user.save();

    return res.status(200).json({
      success: true,
      message: "Password reset successfully. Please login again.",
    });
  } catch (error) {
    next(error);
  }
};

export const changePassword = async (req, res, next) => {
  try {
    const { currentPassword, newPassword } = req.body;

    if (!currentPassword || !newPassword) {
      return res.status(400).json({
        success: false,
        message: "Current password and new password are required",
      });
    }

    if (newPassword.length < 8) {
      return res.status(400).json({
        success: false,
        message: "New password must be at least 8 characters",
      });
    }

    if (currentPassword === newPassword) {
      return res.status(400).json({
        success: false,
        message: "New password must be different from current password",
      });
    }

    const user = await User.findById(req.user._id).select("+password");

    if (!user) {
      return res.status(404).json({
        success: false,
        message: "User not found",
      });
    }

    if (!user.password) {
      return res.status(400).json({
        success: false,
        message: "Password change is unavailable for this account",
      });
    }

    const isMatch = await user.comparePassword(currentPassword);

    if (!isMatch) {
      return res.status(400).json({
        success: false,
        message: "Current password is incorrect",
      });
    }

    user.password = newPassword;
    user.refreshTokenHash = undefined;

    await user.save();

    return res.status(200).json({
      success: true,
      message: "Password changed successfully. Please login again.",
    });
  } catch (error) {
    next(error);
  }
};
