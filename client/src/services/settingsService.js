
import api from "@/lib/api";

const settingsService = {
  getSettings: async () => {
    const response = await api.get("/users/me");
    return response.data;
  },

  updateProfile: async (profileData) => {
    const response = await api.patch("/users/profile", profileData);
    return response.data;
  },

  updatePreferences: async (preferencesData) => {
    const response = await api.patch("/users/preferences", preferencesData);
    return response.data;
  },

  changePassword: async (passwordData) => {
    const response = await api.patch(
      "/auth/change-password",
      passwordData
    );
    return response.data;
  },
};

export default settingsService;
