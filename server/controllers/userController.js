
import User from "../models/User.js";
import cloudinary from "../config/cloudinary.js";
import { getOnlineUserIds } from "../utils/presenceStore.js";

// Extract Cloudinary public ID from an existing avatar URL
const getCloudinaryPublicId = (avatarUrl) => {
  if (!avatarUrl || !avatarUrl.includes("res.cloudinary.com")) {
    return null;
  }

  try {
    const uploadPath = avatarUrl.split("/upload/")[1];

    if (!uploadPath) return null;

    const parts = uploadPath.split("/");
    
    // Remove version segment, e.g. v123456789
    if (/^v\d+$/.test(parts[0])) {
      parts.shift();
    }

    const publicId = parts.join("/").replace(/\.[^/.]+$/, "");

    return publicId || null;
  } catch {
    return null;
  }
};

// Delete old Cloudinary avatar safely
const deleteOldAvatar = async (avatarUrl) => {
  const publicId = getCloudinaryPublicId(avatarUrl);

  if (!publicId) return;

  try {
    await cloudinary.uploader.destroy(publicId, {
      resource_type: "image",
    });
  } catch (error) {
    console.error("Old avatar deletion failed:", error.message);
  }
};

// Upload image buffer to Cloudinary
const uploadAvatarToCloudinary = (buffer) => {
  return new Promise((resolve, reject) => {
    const stream = cloudinary.uploader.upload_stream(
      {
        folder: "meetflow/avatars",
        resource_type: "image",
        transformation: [
          {
            width: 500,
            height: 500,
            crop: "fill",
            gravity: "face",
            quality: "auto",
            fetch_format: "auto",
          },
        ],
      },
      (error, result) => {
        if (error) return reject(error);
        resolve(result);
      }
    );

    stream.end(buffer);
  });
};

// GET LOGGED-IN USER PROFILE
export const getMe = async (req, res, next) => {
  try {
    const user = await User.findById(req.user._id);

    if (!user) {
      return res.status(404).json({
        success: false,
        message: "User not found",
      });
    }

    res.status(200).json({
      success: true,
      message: "User profile fetched successfully",
      user: {
        id: user._id,
        name: user.name,
        email: user.email,
        avatar: user.avatar,
        bio: user.bio,
        role: user.role,
        authProvider: user.authProvider,
        isEmailVerified: user.isEmailVerified,
        status: user.status,
        lastSeen: user.lastSeen,
        preferences: user.preferences,
        meetingPreferences: user.meetingPreferences,
        notificationPreferences: user.notificationPreferences,
        createdAt: user.createdAt,
      },
    });
  } catch (error) {
    next(error);
  }
};

// UPDATE USER PROFILE
export const updateProfile = async (req, res, next) => {
  try {
    const { name, avatar, bio } = req.body;

    const user = await User.findById(req.user._id);

    if (!user) {
      return res.status(404).json({
        success: false,
        message: "User not found",
      });
    }

    if (name !== undefined) {
      if (
        typeof name !== "string" ||
        name.trim().length < 2 ||
        name.trim().length > 50
      ) {
        return res.status(400).json({
          success: false,
          message: "Name must be between 2 and 50 characters",
        });
      }

      user.name = name.trim();
    }

    if (avatar !== undefined) {
      if (typeof avatar !== "string" || avatar.length > 2000) {
        return res.status(400).json({
          success: false,
          message: "Invalid avatar value",
        });
      }

      user.avatar = avatar.trim();
    }

    if (bio !== undefined) {
      if (typeof bio !== "string" || bio.length > 300) {
        return res.status(400).json({
          success: false,
          message: "Bio cannot exceed 300 characters",
        });
      }

      user.bio = bio.trim();
    }

    await user.save();

    res.status(200).json({
      success: true,
      message: "Profile updated successfully",
      user: {
        id: user._id,
        name: user.name,
        email: user.email,
        avatar: user.avatar,
        bio: user.bio,
      },
    });
  } catch (error) {
    next(error);
  }
};

// UPLOAD USER AVATAR
export const uploadAvatar = async (req, res, next) => {
  try {
    if (!req.file) {
      return res.status(400).json({
        success: false,
        message: "Please select an image",
      });
    }

    if (!req.file.mimetype.startsWith("image/")) {
      return res.status(400).json({
        success: false,
        message: "Only image files are allowed",
      });
    }

    const user = await User.findById(req.user._id);

    if (!user) {
      return res.status(404).json({
        success: false,
        message: "User not found",
      });
    }

    const oldAvatar = user.avatar;

    const result = await uploadAvatarToCloudinary(req.file.buffer);

    user.avatar = result.secure_url;
    await user.save();

    // Delete old Cloudinary image after successful save
    if (oldAvatar && oldAvatar !== result.secure_url) {
      await deleteOldAvatar(oldAvatar);
    }

    res.status(200).json({
      success: true,
      message: "Avatar uploaded successfully",
      avatar: user.avatar,
      user: {
        id: user._id,
        name: user.name,
        email: user.email,
        avatar: user.avatar,
      },
    });
  } catch (error) {
    next(error);
  }
};

// REMOVE USER AVATAR
export const removeAvatar = async (req, res, next) => {
  try {
    const user = await User.findById(req.user._id);

    if (!user) {
      return res.status(404).json({
        success: false,
        message: "User not found",
      });
    }

    const oldAvatar = user.avatar;

    user.avatar = "";
    await user.save();

    if (oldAvatar) {
      await deleteOldAvatar(oldAvatar);
    }

    res.status(200).json({
      success: true,
      message: "Avatar removed successfully",
      avatar: user.avatar,
    });
  } catch (error) {
    next(error);
  }
};

// UPDATE USER PREFERENCES
export const updatePreferences = async (req, res, next) => {
  try {
    const {
      preferences,
      meetingPreferences,
      notificationPreferences,
    } = req.body;

    if (
      !preferences &&
      !meetingPreferences &&
      !notificationPreferences
    ) {
      return res.status(400).json({
        success: false,
        message: "No preferences provided",
      });
    }

    const user = await User.findById(req.user._id);

    if (!user) {
      return res.status(404).json({
        success: false,
        message: "User not found",
      });
    }

    if (preferences !== undefined) {
      if (
        !preferences ||
        typeof preferences !== "object" ||
        Array.isArray(preferences)
      ) {
        return res.status(400).json({
          success: false,
          message: "Invalid preferences",
        });
      }

      const allowed = ["language", "timezone", "theme"];

      for (const key of Object.keys(preferences)) {
        if (!allowed.includes(key)) {
          return res.status(400).json({
            success: false,
            message: `Invalid preference: ${key}`,
          });
        }
      }

      const { language, timezone, theme } = preferences;

      if (
        language !== undefined &&
        !["English", "Hindi"].includes(language)
      ) {
        return res.status(400).json({
          success: false,
          message: "Invalid language",
        });
      }

      if (
        theme !== undefined &&
        !["Light", "Dark", "System"].includes(theme)
      ) {
        return res.status(400).json({
          success: false,
          message: "Invalid theme",
        });
      }

      if (
        timezone !== undefined &&
        (typeof timezone !== "string" || !timezone.trim())
      ) {
        return res.status(400).json({
          success: false,
          message: "Invalid timezone",
        });
      }

      user.preferences = {
        ...user.preferences.toObject(),
        ...preferences,
      };
    }

    if (meetingPreferences !== undefined) {
      if (
        !meetingPreferences ||
        typeof meetingPreferences !== "object" ||
        Array.isArray(meetingPreferences)
      ) {
        return res.status(400).json({
          success: false,
          message: "Invalid meeting preferences",
        });
      }

      const allowed = [
        "microphone",
        "camera",
        "noiseCancellation",
        "mirrorVideo",
      ];

      for (const [key, value] of Object.entries(meetingPreferences)) {
        if (!allowed.includes(key) || typeof value !== "boolean") {
          return res.status(400).json({
            success: false,
            message: `Invalid meeting preference: ${key}`,
          });
        }
      }

      user.meetingPreferences = {
        ...user.meetingPreferences.toObject(),
        ...meetingPreferences,
      };
    }

    if (notificationPreferences !== undefined) {
      if (
        !notificationPreferences ||
        typeof notificationPreferences !== "object" ||
        Array.isArray(notificationPreferences)
      ) {
        return res.status(400).json({
          success: false,
          message: "Invalid notification preferences",
        });
      }

      const allowed = [
        "meetingReminders",
        "emailNotifications",
        "chatMessages",
        "meetingUpdates",
        "productUpdates",
      ];

      for (const [key, value] of Object.entries(
        notificationPreferences
      )) {
        if (!allowed.includes(key) || typeof value !== "boolean") {
          return res.status(400).json({
            success: false,
            message: `Invalid notification preference: ${key}`,
          });
        }
      }

      user.notificationPreferences = {
        ...user.notificationPreferences.toObject(),
        ...notificationPreferences,
      };
    }

    await user.save();

    res.status(200).json({
      success: true,
      message: "Preferences updated successfully",
      preferences: user.preferences,
      meetingPreferences: user.meetingPreferences,
      notificationPreferences: user.notificationPreferences,
    });
  } catch (error) {
    next(error);
  }
};

// SEARCH USERS
export const searchUsers = async (req, res, next) => {
  try {
    const query = req.query.q?.trim();

    if (!query || query.length < 2) {
      return res.status(200).json({
        success: true,
        users: [],
      });
    }

    const users = await User.find({
      _id: { $ne: req.user._id },
      status: "active",
      $or: [
        { name: { $regex: query, $options: "i" } },
        { email: { $regex: query, $options: "i" } },
      ],
    })
      .select("name email avatar status lastSeen")
      .limit(20)
      .lean();

    const onlineUserIds = new Set(getOnlineUserIds());

    res.status(200).json({
      success: true,
      users: users.map((user) => ({
        id: user._id,
        name: user.name,
        email: user.email,
        avatar: user.avatar,
        status: user.status,
        isOnline: onlineUserIds.has(user._id.toString()),
        lastSeen: user.lastSeen,
      })),
    });
  } catch (error) {
    next(error);
  }
};
