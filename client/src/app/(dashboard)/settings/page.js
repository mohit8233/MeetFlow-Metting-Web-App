
"use client";

import { useEffect, useRef, useState } from "react";
import { motion } from "framer-motion";
import {
  User,
  Camera,
  Trash2,
  Save,
  Lock,
  Bell,
  Video,
  Globe,
  ShieldCheck,
  Eye,
  EyeOff,
  Loader2,
  CheckCircle2,
  AlertCircle,
  Monitor,
  Mail,
  Settings as SettingsIcon,
} from "lucide-react";

import userService from "@/services/userService";
import authService from "@/services/authService";

const initialPreferences = {
  language: "en",
  timezone: "Asia/Kolkata",
  theme: "light",
  meetingPreferences: {
    microphone: true,
    camera: true,
    noiseCancellation: false,
    mirrorVideo: false,
  },
  notificationPreferences: {
    email: true,
    push: true,
    meetingReminders: true,
    messages: true,
  },
};

export default function SettingsPage() {
  const fileInputRef = useRef(null);

  const [activeTab, setActiveTab] = useState("profile");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [uploadingAvatar, setUploadingAvatar] = useState(false);
  const [removingAvatar, setRemovingAvatar] = useState(false);
  const [changingPassword, setChangingPassword] = useState(false);

  const [success, setSuccess] = useState("");
  const [error, setError] = useState("");

  const [profile, setProfile] = useState({
    name: "",
    email: "",
    avatar: "",
    bio: "",
    isEmailVerified: false,
    authProvider: "local",
  });

  const [preferences, setPreferences] = useState(initialPreferences);

  const [passwords, setPasswords] = useState({
    currentPassword: "",
    newPassword: "",
    confirmPassword: "",
  });

  const [showPasswords, setShowPasswords] = useState({
    current: false,
    new: false,
    confirm: false,
  });

  const tabs = [
    { id: "profile", label: "Profile", icon: User },
    { id: "preferences", label: "Preferences", icon: Globe },
    { id: "audio", label: "Audio & Video", icon: Video },
    { id: "notifications", label: "Notifications", icon: Bell },
    { id: "security", label: "Security", icon: ShieldCheck },
  ];

  const inputClass =
    "w-full rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm text-slate-800 outline-none transition focus:border-blue-500 focus:ring-2 focus:ring-blue-100";

  const sectionClass =
    "rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6";

  const clearMessages = () => {
    setSuccess("");
    setError("");
  };

  const loadSettings = async () => {
    try {
      setLoading(true);
      clearMessages();

      const response = await userService.getMe();
      const user = response.user || response;

      setProfile({
        name: user.name || "",
        email: user.email || "",
        avatar: user.avatar || "",
        bio: user.bio || "",
        isEmailVerified: Boolean(user.isEmailVerified),
        authProvider: user.authProvider || "local",
      });

      setPreferences({
        language: user.preferences?.language || "en",
        timezone: user.preferences?.timezone || "Asia/Kolkata",
        theme: user.preferences?.theme || "light",

        meetingPreferences: {
          ...initialPreferences.meetingPreferences,
          ...(user.meetingPreferences || {}),
        },

        notificationPreferences: {
          ...initialPreferences.notificationPreferences,
          ...(user.notificationPreferences || {}),
        },
      });
    } catch (err) {
      setError(
        err.response?.data?.message || "Unable to load your settings."
      );
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadSettings();
  }, []);

  const updateProfileField = (field, value) => {
    setProfile((previous) => ({
      ...previous,
      [field]: value,
    }));
  };

  const updatePreference = (field, value) => {
    setPreferences((previous) => ({
      ...previous,
      [field]: value,
    }));
  };

  const updateNestedPreference = (group, field, value) => {
    setPreferences((previous) => ({
      ...previous,
      [group]: {
        ...previous[group],
        [field]: value,
      },
    }));
  };

  const saveProfile = async () => {
    try {
      clearMessages();
      setSaving(true);

      const response = await userService.updateProfile({
        name: profile.name.trim(),
        bio: profile.bio.trim(),
      });

      const updatedUser = response.user;

      if (updatedUser) {
        setProfile((previous) => ({
          ...previous,
          name: updatedUser.name || previous.name,
          bio: updatedUser.bio || "",
          avatar: updatedUser.avatar || previous.avatar,
        }));
      }

      setSuccess("Profile updated successfully.");
    } catch (err) {
      setError(
        err.response?.data?.message || "Failed to update profile."
      );
    } finally {
      setSaving(false);
    }
  };

  const savePreferences = async () => {
    try {
      clearMessages();
      setSaving(true);

      await userService.updatePreferences({
        language: preferences.language,
        timezone: preferences.timezone,
        theme: preferences.theme,
        meetingPreferences: preferences.meetingPreferences,
        notificationPreferences: preferences.notificationPreferences,
      });

      setSuccess("Preferences saved successfully.");
    } catch (err) {
      setError(
        err.response?.data?.message || "Failed to save preferences."
      );
    } finally {
      setSaving(false);
    }
  };

  const handleAvatarSelect = async (event) => {
    const file = event.target.files?.[0];

    if (!file) return;

    clearMessages();

    const allowedTypes = [
      "image/jpeg",
      "image/png",
      "image/webp",
    ];

    if (!allowedTypes.includes(file.type)) {
      setError("Only JPG, PNG and WEBP images are allowed.");
      event.target.value = "";
      return;
    }

    if (file.size > 10 * 1024 * 1024) {
      setError("Image size must be less than 10 MB.");
      event.target.value = "";
      return;
    }

    try {
      setUploadingAvatar(true);

      const response = await userService.uploadAvatar(file);

      const avatar =
        response.avatar ||
        response.user?.avatar ||
        "";

      if (!avatar) {
        throw new Error("Avatar URL was not returned by the server.");
      }

      setProfile((previous) => ({
        ...previous,
        avatar,
      }));

      setSuccess("Profile photo updated successfully.");
    } catch (err) {
      setError(
        err.response?.data?.message ||
          err.message ||
          "Failed to upload profile photo."
      );
    } finally {
      setUploadingAvatar(false);

      if (fileInputRef.current) {
        fileInputRef.current.value = "";
      }
    }
  };

  const handleRemoveAvatar = async () => {
    if (!profile.avatar) return;

    const confirmed = window.confirm(
      "Are you sure you want to remove your profile photo?"
    );

    if (!confirmed) return;

    try {
      clearMessages();
      setRemovingAvatar(true);

      await userService.removeAvatar();

      setProfile((previous) => ({
        ...previous,
        avatar: "",
      }));

      setSuccess("Profile photo removed successfully.");
    } catch (err) {
      setError(
        err.response?.data?.message ||
          "Failed to remove profile photo."
      );
    } finally {
      setRemovingAvatar(false);
    }
  };

  const handlePasswordChange = async (event) => {
    event.preventDefault();
    clearMessages();

    if (!passwords.currentPassword || !passwords.newPassword) {
      setError("Please fill in all password fields.");
      return;
    }

    if (passwords.newPassword.length < 8) {
      setError("New password must contain at least 8 characters.");
      return;
    }

    if (passwords.newPassword !== passwords.confirmPassword) {
      setError("New password and confirm password do not match.");
      return;
    }

    if (passwords.currentPassword === passwords.newPassword) {
      setError("New password must be different from current password.");
      return;
    }

    try {
      setChangingPassword(true);

      await authService.changePassword(
        passwords.currentPassword,
        passwords.newPassword
      );

      setSuccess(
        "Password changed successfully. Please login again."
      );

      setPasswords({
        currentPassword: "",
        newPassword: "",
        confirmPassword: "",
      });

      // Backend invalidates the refresh token after password change.
      // Remove the local access token and redirect to login.
      await new Promise((resolve) => setTimeout(resolve, 1200));

      try {
        await authService.logout();
      } catch {
        // logout() also clears the local access token in its finally block.
      }

      window.location.assign("/login");
    } catch (err) {
      setError(
        err.response?.data?.message || "Failed to change password."
      );
    } finally {
      setChangingPassword(false);
    }
  };

  const togglePasswordVisibility = (field) => {
    setShowPasswords((previous) => ({
      ...previous,
      [field]: !previous[field],
    }));
  };

  const Toggle = ({ checked, onChange, label, description }) => (
    <div className="flex items-center justify-between gap-4 py-4">
      <div>
        <p className="text-sm font-semibold text-slate-800">{label}</p>
        {description && (
          <p className="mt-1 text-xs text-slate-500">{description}</p>
        )}
      </div>

      <button
        type="button"
        onClick={() => onChange(!checked)}
        aria-pressed={checked}
        className={`relative h-6 w-11 shrink-0 rounded-full transition ${
          checked ? "bg-blue-600" : "bg-slate-300"
        }`}
      >
        <span
          className={`absolute top-1 h-4 w-4 rounded-full bg-white transition ${
            checked ? "left-6" : "left-1"
          }`}
        />
      </button>
    </div>
  );

  if (loading) {
    return (
      <div className="flex min-h-[60vh] items-center justify-center">
        <Loader2 className="h-8 w-8 animate-spin text-blue-600" />
      </div>
    );
  }

  return (
    <div className="mx-auto w-full max-w-7xl space-y-6 pb-10">
      {/* Header */}
      <div>
        <div className="flex items-center gap-3">
          <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-blue-50 text-blue-700">
            <SettingsIcon size={22} />
          </div>
          <div>
            <h1 className="text-2xl font-bold text-slate-900">
              Settings
            </h1>
            <p className="mt-1 text-sm text-slate-500">
              Manage your profile, preferences and account security.
            </p>
          </div>
        </div>
      </div>

      {/* Feedback */}
      {success && (
        <motion.div
          initial={{ opacity: 0, y: -8 }}
          animate={{ opacity: 1, y: 0 }}
          className="flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-700"
        >
          <CheckCircle2 size={18} />
          {success}
        </motion.div>
      )}

      {error && (
        <motion.div
          initial={{ opacity: 0, y: -8 }}
          animate={{ opacity: 1, y: 0 }}
          className="flex items-center gap-2 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700"
        >
          <AlertCircle size={18} />
          {error}
        </motion.div>
      )}

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-[240px_minmax(0,1fr)]">
        {/* Sidebar */}
        <aside className="h-fit rounded-2xl border border-slate-200 bg-white p-3 shadow-sm">
          <div className="mb-3 px-3 py-2">
            <p className="text-xs font-bold uppercase tracking-wider text-slate-400">
              Account settings
            </p>
          </div>

          <nav className="flex gap-2 overflow-x-auto lg:flex-col">
            {tabs.map((tab) => {
              const Icon = tab.icon;
              const active = activeTab === tab.id;

              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => {
                    clearMessages();
                    setActiveTab(tab.id);
                  }}
                  className={`flex shrink-0 items-center gap-3 rounded-xl px-4 py-3 text-sm font-medium transition lg:w-full ${
                    active
                      ? "bg-blue-50 text-blue-700"
                      : "text-slate-600 hover:bg-slate-50 hover:text-slate-900"
                  }`}
                >
                  <Icon size={18} />
                  {tab.label}
                </button>
              );
            })}
          </nav>
        </aside>

        {/* Content */}
        <main className="min-w-0 space-y-6">
          {/* PROFILE */}
          {activeTab === "profile" && (
            <motion.div
              key="profile"
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              className={sectionClass}
            >
              <div className="mb-6">
                <h2 className="text-lg font-bold text-slate-900">
                  Profile information
                </h2>
                <p className="mt-1 text-sm text-slate-500">
                  Update your personal details and profile photo.
                </p>
              </div>

              {/* Avatar */}
              <div className="mb-8 flex flex-col gap-5 border-b border-slate-100 pb-7 sm:flex-row sm:items-center">
                <div className="relative h-24 w-24 shrink-0">
                  {profile.avatar ? (
                    <img
                      src={profile.avatar}
                      alt="Profile"
                      className="h-24 w-24 rounded-full border-4 border-slate-100 object-cover"
                    />
                  ) : (
                    <div className="flex h-24 w-24 items-center justify-center rounded-full bg-blue-100 text-3xl font-bold text-blue-700">
                      {profile.name?.charAt(0)?.toUpperCase() || "U"}
                    </div>
                  )}

                  {uploadingAvatar && (
                    <div className="absolute inset-0 flex items-center justify-center rounded-full bg-black/50 text-white">
                      <Loader2 className="animate-spin" size={24} />
                    </div>
                  )}
                </div>

                <div className="flex-1">
                  <h3 className="font-semibold text-slate-900">
                    Profile photo
                  </h3>
                  <p className="mt-1 text-sm text-slate-500">
                    JPG, PNG or WEBP. Maximum file size 10 MB.
                  </p>

                  <input
                    ref={fileInputRef}
                    type="file"
                    accept="image/jpeg,image/png,image/webp"
                    className="hidden"
                    onChange={handleAvatarSelect}
                  />

                  <div className="mt-4 flex flex-wrap gap-3">
                    <button
                      type="button"
                      disabled={uploadingAvatar || removingAvatar}
                      onClick={() => fileInputRef.current?.click()}
                      className="inline-flex items-center gap-2 rounded-xl bg-blue-600 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-60"
                    >
                      {uploadingAvatar ? (
                        <Loader2 size={16} className="animate-spin" />
                      ) : (
                        <Camera size={16} />
                      )}
                      {uploadingAvatar ? "Uploading..." : "Upload photo"}
                    </button>

                    {profile.avatar && (
                      <button
                        type="button"
                        disabled={uploadingAvatar || removingAvatar}
                        onClick={handleRemoveAvatar}
                        className="inline-flex items-center gap-2 rounded-xl border border-red-200 px-4 py-2.5 text-sm font-semibold text-red-600 transition hover:bg-red-50 disabled:opacity-60"
                      >
                        {removingAvatar ? (
                          <Loader2 size={16} className="animate-spin" />
                        ) : (
                          <Trash2 size={16} />
                        )}
                        Remove
                      </button>
                    )}
                  </div>
                </div>
              </div>

              {/* Profile fields */}
              <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
                <div>
                  <label className="mb-2 block text-sm font-semibold text-slate-700">
                    Full name
                  </label>
                  <input
                    type="text"
                    value={profile.name}
                    onChange={(e) =>
                      updateProfileField("name", e.target.value)
                    }
                    maxLength={50}
                    placeholder="Your full name"
                    className={inputClass}
                  />
                </div>

                <div>
                  <label className="mb-2 block text-sm font-semibold text-slate-700">
                    Email address
                  </label>
                  <input
                    type="email"
                    value={profile.email}
                    disabled
                    className={`${inputClass} cursor-not-allowed bg-slate-50 text-slate-500`}
                  />
                  <div className="mt-2 flex items-center gap-2 text-xs">
                    <Mail size={14} />
                    {profile.isEmailVerified ? (
                      <span className="font-medium text-emerald-600">
                        Email verified
                      </span>
                    ) : (
                      <span className="font-medium text-amber-600">
                        Email not verified
                      </span>
                    )}
                  </div>
                </div>

                <div className="sm:col-span-2">
                  <label className="mb-2 block text-sm font-semibold text-slate-700">
                    Bio
                  </label>
                  <textarea
                    value={profile.bio}
                    onChange={(e) =>
                      updateProfileField("bio", e.target.value)
                    }
                    maxLength={300}
                    rows={4}
                    placeholder="Write something about yourself..."
                    className={`${inputClass} resize-none`}
                  />
                  <p className="mt-1 text-right text-xs text-slate-400">
                    {profile.bio.length}/300
                  </p>
                </div>
              </div>

              <div className="mt-6 flex justify-end border-t border-slate-100 pt-5">
                <button
                  type="button"
                  onClick={saveProfile}
                  disabled={saving || uploadingAvatar}
                  className="inline-flex items-center gap-2 rounded-xl bg-blue-600 px-5 py-3 text-sm font-semibold text-white transition hover:bg-blue-700 disabled:opacity-60"
                >
                  {saving ? (
                    <Loader2 size={17} className="animate-spin" />
                  ) : (
                    <Save size={17} />
                  )}
                  Save profile
                </button>
              </div>
            </motion.div>
          )}

          {/* PREFERENCES */}
          {activeTab === "preferences" && (
            <motion.div
              key="preferences"
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              className={sectionClass}
            >
              <div className="mb-6">
                <h2 className="text-lg font-bold text-slate-900">
                  General preferences
                </h2>
                <p className="mt-1 text-sm text-slate-500">
                  Customize your MeetFlow experience.
                </p>
              </div>

              <div className="space-y-5">
                <div>
                  <label className="mb-2 block text-sm font-semibold text-slate-700">
                    Language
                  </label>
                  <select
                    value={preferences.language}
                    onChange={(e) =>
                      updatePreference("language", e.target.value)
                    }
                    className={inputClass}
                  >
                    <option value="en">English</option>
                    <option value="hi">Hindi</option>
                  </select>
                </div>

                <div>
                  <label className="mb-2 block text-sm font-semibold text-slate-700">
                    Timezone
                  </label>
                  <select
                    value={preferences.timezone}
                    onChange={(e) =>
                      updatePreference("timezone", e.target.value)
                    }
                    className={inputClass}
                  >
                    <option value="Asia/Kolkata">
                      India Standard Time (UTC+05:30)
                    </option>
                    <option value="UTC">UTC</option>
                    <option value="America/New_York">
                      Eastern Time
                    </option>
                    <option value="Europe/London">
                      London
                    </option>
                    <option value="Asia/Dubai">
                      Gulf Standard Time
                    </option>
                  </select>
                </div>

                <div>
                  <label className="mb-2 block text-sm font-semibold text-slate-700">
                    Appearance
                  </label>
                  <select
                    value={preferences.theme}
                    onChange={(e) =>
                      updatePreference("theme", e.target.value)
                    }
                    className={inputClass}
                  >
                    <option value="light">Light</option>
                    <option value="dark">Dark</option>
                    <option value="system">System default</option>
                  </select>
                  <p className="mt-2 text-xs text-slate-500">
                    This saves your theme preference. The dashboard theme
                    integration can be connected separately.
                  </p>
                </div>
              </div>

              <div className="mt-6 flex justify-end border-t border-slate-100 pt-5">
                <button
                  type="button"
                  onClick={savePreferences}
                  disabled={saving}
                  className="inline-flex items-center gap-2 rounded-xl bg-blue-600 px-5 py-3 text-sm font-semibold text-white transition hover:bg-blue-700 disabled:opacity-60"
                >
                  {saving ? (
                    <Loader2 size={17} className="animate-spin" />
                  ) : (
                    <Save size={17} />
                  )}
                  Save preferences
                </button>
              </div>
            </motion.div>
          )}

          {/* AUDIO AND VIDEO */}
          {activeTab === "audio" && (
            <motion.div
              key="audio"
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              className={sectionClass}
            >
              <div className="mb-5">
                <h2 className="text-lg font-bold text-slate-900">
                  Audio & video preferences
                </h2>
                <p className="mt-1 text-sm text-slate-500">
                  Set your default meeting device preferences.
                </p>
              </div>

              <div className="divide-y divide-slate-100">
                <Toggle
                  label="Microphone on by default"
                  description="Enable your microphone when joining meetings."
                  checked={preferences.meetingPreferences.microphone}
                  onChange={(value) =>
                    updateNestedPreference(
                      "meetingPreferences",
                      "microphone",
                      value
                    )
                  }
                />

                <Toggle
                  label="Camera on by default"
                  description="Enable your camera when joining meetings."
                  checked={preferences.meetingPreferences.camera}
                  onChange={(value) =>
                    updateNestedPreference(
                      "meetingPreferences",
                      "camera",
                      value
                    )
                  }
                />

                <Toggle
                  label="Noise cancellation"
                  description="Use noise cancellation when supported by your device."
                  checked={
                    preferences.meetingPreferences.noiseCancellation
                  }
                  onChange={(value) =>
                    updateNestedPreference(
                      "meetingPreferences",
                      "noiseCancellation",
                      value
                    )
                  }
                />

                <Toggle
                  label="Mirror my video"
                  description="Show your self-view as a mirrored image."
                  checked={preferences.meetingPreferences.mirrorVideo}
                  onChange={(value) =>
                    updateNestedPreference(
                      "meetingPreferences",
                      "mirrorVideo",
                      value
                    )
                  }
                />
              </div>

              <div className="mt-6 flex justify-end border-t border-slate-100 pt-5">
                <button
                  type="button"
                  onClick={savePreferences}
                  disabled={saving}
                  className="inline-flex items-center gap-2 rounded-xl bg-blue-600 px-5 py-3 text-sm font-semibold text-white transition hover:bg-blue-700 disabled:opacity-60"
                >
                  {saving ? (
                    <Loader2 size={17} className="animate-spin" />
                  ) : (
                    <Save size={17} />
                  )}
                  Save preferences
                </button>
              </div>
            </motion.div>
          )}

          {/* NOTIFICATIONS */}
          {activeTab === "notifications" && (
            <motion.div
              key="notifications"
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              className={sectionClass}
            >
              <div className="mb-5">
                <h2 className="text-lg font-bold text-slate-900">
                  Notification preferences
                </h2>
                <p className="mt-1 text-sm text-slate-500">
                  Choose which notifications you want to receive.
                </p>
              </div>

              <div className="divide-y divide-slate-100">
                <Toggle
                  label="Email notifications"
                  description="Receive important updates through email."
                  checked={preferences.notificationPreferences.email}
                  onChange={(value) =>
                    updateNestedPreference(
                      "notificationPreferences",
                      "email",
                      value
                    )
                  }
                />

                <Toggle
                  label="Push notifications"
                  description="Receive browser and device notifications."
                  checked={preferences.notificationPreferences.push}
                  onChange={(value) =>
                    updateNestedPreference(
                      "notificationPreferences",
                      "push",
                      value
                    )
                  }
                />

                <Toggle
                  label="Meeting reminders"
                  description="Get reminders before scheduled meetings."
                  checked={
                    preferences.notificationPreferences.meetingReminders
                  }
                  onChange={(value) =>
                    updateNestedPreference(
                      "notificationPreferences",
                      "meetingReminders",
                      value
                    )
                  }
                />

                <Toggle
                  label="Message notifications"
                  description="Get notified when someone sends you a message."
                  checked={
                    preferences.notificationPreferences.messages
                  }
                  onChange={(value) =>
                    updateNestedPreference(
                      "notificationPreferences",
                      "messages",
                      value
                    )
                  }
                />
              </div>

              <div className="mt-6 flex justify-end border-t border-slate-100 pt-5">
                <button
                  type="button"
                  onClick={savePreferences}
                  disabled={saving}
                  className="inline-flex items-center gap-2 rounded-xl bg-blue-600 px-5 py-3 text-sm font-semibold text-white transition hover:bg-blue-700 disabled:opacity-60"
                >
                  {saving ? (
                    <Loader2 size={17} className="animate-spin" />
                  ) : (
                    <Save size={17} />
                  )}
                  Save preferences
                </button>
              </div>
            </motion.div>
          )}

          {/* SECURITY */}
          {activeTab === "security" && (
            <motion.div
              key="security"
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              className="space-y-6"
            >
              {/* Account security */}
              <div className={sectionClass}>
                <div className="mb-5">
                  <h2 className="text-lg font-bold text-slate-900">
                    Account security
                  </h2>
                  <p className="mt-1 text-sm text-slate-500">
                    Review your account authentication information.
                  </p>
                </div>

                <div className="space-y-4">
                  <div className="flex items-center justify-between gap-3 rounded-xl bg-slate-50 p-4">
                    <div className="flex items-center gap-3">
                      <div className="rounded-lg bg-blue-100 p-2 text-blue-700">
                        <Mail size={19} />
                      </div>
                      <div>
                        <p className="text-sm font-semibold text-slate-800">
                          Email verification
                        </p>
                        <p className="text-xs text-slate-500">
                          {profile.email}
                        </p>
                      </div>
                    </div>

                    <span
                      className={`rounded-full px-3 py-1 text-xs font-semibold ${
                        profile.isEmailVerified
                          ? "bg-emerald-100 text-emerald-700"
                          : "bg-amber-100 text-amber-700"
                      }`}
                    >
                      {profile.isEmailVerified ? "Verified" : "Pending"}
                    </span>
                  </div>

                  <div className="flex items-center justify-between gap-3 rounded-xl bg-slate-50 p-4">
                    <div className="flex items-center gap-3">
                      <div className="rounded-lg bg-blue-100 p-2 text-blue-700">
                        <ShieldCheck size={19} />
                      </div>
                      <div>
                        <p className="text-sm font-semibold text-slate-800">
                          Sign-in method
                        </p>
                        <p className="text-xs text-slate-500">
                          Your account authentication provider
                        </p>
                      </div>
                    </div>

                    <span className="rounded-full bg-blue-100 px-3 py-1 text-xs font-semibold capitalize text-blue-700">
                      {profile.authProvider === "google"
                        ? "Google"
                        : "Email & password"}
                    </span>
                  </div>
                </div>
              </div>

              {/* Change password */}
              <div className={sectionClass}>
                <div className="mb-6 flex items-center gap-3">
                  <div className="rounded-xl bg-blue-50 p-3 text-blue-700">
                    <Lock size={21} />
                  </div>
                  <div>
                    <h2 className="text-lg font-bold text-slate-900">
                      Change password
                    </h2>
                    <p className="mt-1 text-sm text-slate-500">
                      Choose a strong password for your account.
                    </p>
                  </div>
                </div>

                {profile.authProvider === "google" ? (
                  <div className="rounded-xl border border-blue-100 bg-blue-50 p-4 text-sm text-blue-800">
                    This account uses Google sign-in. Password changes
                    are managed through your Google account.
                  </div>
                ) : (
                  <form
                    onSubmit={handlePasswordChange}
                    className="space-y-5"
                  >
                    {[
                      {
                        id: "current",
                        label: "Current password",
                        field: "currentPassword",
                        placeholder: "Enter current password",
                      },
                      {
                        id: "new",
                        label: "New password",
                        field: "newPassword",
                        placeholder: "Enter new password",
                      },
                      {
                        id: "confirm",
                        label: "Confirm new password",
                        field: "confirmPassword",
                        placeholder: "Confirm new password",
                      },
                    ].map((item) => (
                      <div key={item.id}>
                        <label className="mb-2 block text-sm font-semibold text-slate-700">
                          {item.label}
                        </label>

                        <div className="relative">
                          <input
                            type={
                              showPasswords[item.id] ? "text" : "password"
                            }
                            value={passwords[item.field]}
                            onChange={(e) =>
                              setPasswords((previous) => ({
                                ...previous,
                                [item.field]: e.target.value,
                              }))
                            }
                            placeholder={item.placeholder}
                            autoComplete={
                              item.id === "current"
                                ? "current-password"
                                : "new-password"
                            }
                            className={`${inputClass} pr-12`}
                          />

                          <button
                            type="button"
                            onClick={() =>
                              togglePasswordVisibility(item.id)
                            }
                            className="absolute right-4 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700"
                            aria-label="Toggle password visibility"
                          >
                            {showPasswords[item.id] ? (
                              <EyeOff size={18} />
                            ) : (
                              <Eye size={18} />
                            )}
                          </button>
                        </div>
                      </div>
                    ))}

                    <div className="rounded-xl bg-blue-50 p-4 text-xs leading-6 text-blue-800">
                      <p className="font-semibold">
                        Password requirements
                      </p>
                      <ul className="ml-4 list-disc">
                        <li>Minimum 8 characters</li>
                        <li>New password must differ from current password</li>
                        <li>Confirm password must match the new password</li>
                      </ul>
                    </div>

                    <div className="flex justify-end border-t border-slate-100 pt-5">
                      <button
                        type="submit"
                        disabled={changingPassword}
                        className="inline-flex items-center gap-2 rounded-xl bg-blue-600 px-5 py-3 text-sm font-semibold text-white transition hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-60"
                      >
                        {changingPassword ? (
                          <Loader2
                            size={17}
                            className="animate-spin"
                          />
                        ) : (
                          <Lock size={17} />
                        )}
                        {changingPassword
                          ? "Updating..."
                          : "Update password"}
                      </button>
                    </div>
                  </form>
                )}
              </div>

              {/* Security information */}
              <div className="rounded-2xl border border-blue-100 bg-blue-50 p-5">
                <div className="flex gap-3">
                  <ShieldCheck
                    size={22}
                    className="shrink-0 text-blue-700"
                  />
                  <div>
                    <h3 className="font-semibold text-blue-900">
                      Keep your account secure
                    </h3>
                    <p className="mt-1 text-sm leading-6 text-blue-800">
                      Never share your password or verification codes.
                      If you notice suspicious activity, change your
                      password immediately.
                    </p>
                  </div>
                </div>
              </div>
            </motion.div>
          )}
        </main>
      </div>
    </div>
  );
}

