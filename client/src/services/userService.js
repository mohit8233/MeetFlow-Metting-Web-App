
import api from "@/lib/api";

const userService = {
  // Get logged-in user profile
  getMe: async () => {
    const { data } = await api.get("/users/me");
    return data;
  },

  // Update name and bio
  updateProfile: async (profileData) => {
    const { data } = await api.patch(
      "/users/profile",
      profileData
    );
    return data;
  },

  // Update preferences
  updatePreferences: async (preferencesData) => {
    const { data } = await api.patch(
      "/users/preferences",
      preferencesData
    );
    return data;
  },

  // Upload avatar
  uploadAvatar: async (file) => {
    const formData = new FormData();
    formData.append("avatar", file);

    const { data } = await api.post(
      "/users/avatar",
      formData
    );

    return data;
  },

  // Remove avatar
  removeAvatar: async () => {
    const { data } = await api.delete("/users/avatar");
    return data;
  },
};

export default userService;
