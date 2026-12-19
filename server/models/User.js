
import mongoose from "mongoose";
import bcrypt from "bcryptjs";

const userSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: [true, "Name is required"],
      trim: true,
      minlength: 2,
      maxlength: 50,
    },

    email: {
      type: String,
      required: [true, "Email is required"],
      unique: true,
      lowercase: true,
      trim: true,
      match: [/^\S+@\S+\.\S+$/, "Please enter a valid email"],
    },

    password: {
      type: String,
      select: false,
      minlength: 8,
      required: function () {
        return !this.googleId;
      },
    },

    googleId: {
      type: String,
      sparse: true,
      unique: true,
    },

    avatar: {
      type: String,
      trim: true,
      default: "",
    },

    bio: {
      type: String,
      trim: true,
      maxlength: 300,
      default: "",
    },

    authProvider: {
      type: String,
      enum: ["local", "google"],
      default: "local",
    },

    role: {
      type: String,
      enum: ["user", "admin"],
      default: "user",
    },

    isEmailVerified: {
      type: Boolean,
      default: false,
    },

    emailVerificationToken: {
      type: String,
      select: false,
    },

    emailVerificationExpires: {
      type: Date,
      select: false,
    },

    passwordResetToken: {
      type: String,
      select: false,
    },

    passwordResetExpires: {
      type: Date,
      select: false,
    },

    refreshTokenHash: {
      type: String,
      select: false,
    },

    status: {
      type: String,
      enum: ["active", "suspended"],
      default: "active",
    },

    lastSeen: {
      type: Date,
      default: null,
    },

    // General user preferences
    preferences: {
      type: new mongoose.Schema(
        {
          language: {
            type: String,
            enum: ["English", "Hindi"],
            default: "English",
          },
          timezone: {
            type: String,
            default: "Asia/Kolkata",
          },
          theme: {
            type: String,
            enum: ["Light", "Dark", "System"],
            default: "Light",
          },
        },
        { _id: false }
      ),
      default: () => ({}),
    },

    // Default meeting device preferences
    meetingPreferences: {
      type: new mongoose.Schema(
        {
          microphone: { type: Boolean, default: true },
          camera: { type: Boolean, default: true },
          noiseCancellation: { type: Boolean, default: false },
          mirrorVideo: { type: Boolean, default: true },
        },
        { _id: false }
      ),
      default: () => ({}),
    },

    // Notification preferences
    notificationPreferences: {
      type: new mongoose.Schema(
        {
          meetingReminders: { type: Boolean, default: true },
          emailNotifications: { type: Boolean, default: true },
          chatMessages: { type: Boolean, default: true },
          meetingUpdates: { type: Boolean, default: true },
          productUpdates: { type: Boolean, default: false },
        },
        { _id: false }
      ),
      default: () => ({}),
    },
  },
  {
    timestamps: true,
  }
);

// Password hashing
userSchema.pre("save", async function () {
  if (!this.isModified("password") || !this.password) {
    return;
  }

  const salt = await bcrypt.genSalt(12);
  this.password = await bcrypt.hash(this.password, salt);
});

// Compare password
userSchema.methods.comparePassword = async function (enteredPassword) {
  return bcrypt.compare(enteredPassword, this.password);
};

const User = mongoose.model("User", userSchema);

export default User;
