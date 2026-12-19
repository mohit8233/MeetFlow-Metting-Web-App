
import { create } from "zustand";
import authService from "@/services/authService";

const getStoredToken = () => {
  if (typeof window === "undefined") return null;
  return localStorage.getItem("accessToken");
};

const getUserFromResponse = (response) => {
  return response?.user || response?.data?.user || null;
};

const useAuthStore = create((set, get) => ({
  // State
  user: null,
  isAuthenticated: false,
  isLoading: false,
  isInitialized: false,
  error: null,

  // Login
  login: async (credentials) => {
    set({ isLoading: true, error: null });

    try {
      const response = await authService.login(credentials);
      const user = getUserFromResponse(response);

      if (!user) {
        throw new Error("User information was not received.");
      }

      set({
        user,
        isAuthenticated: true,
        isLoading: false,
        isInitialized: true,
        error: null,
      });

      return response;
    } catch (error) {
      set({
        isLoading: false,
        error:
          error.response?.data?.message ||
          error.message ||
          "Login failed.",
      });

      throw error;
    }
  },

  // Register
  register: async (userData) => {
    set({ isLoading: true, error: null });

    try {
      const response = await authService.register(userData);

      set({
        isLoading: false,
        error: null,
      });

      return response;
    } catch (error) {
      set({
        isLoading: false,
        error:
          error.response?.data?.message ||
          "Registration failed.",
      });

      throw error;
    }
  },

  // Fetch current user
  fetchMe: async () => {
    try {
      const response = await authService.getMe();
      const user = getUserFromResponse(response);

      if (!user) {
        throw new Error("User information not found.");
      }

      set({
        user,
        isAuthenticated: true,
        error: null,
      });

      return user;
    } catch (error) {
      throw error;
    }
  },

  // Initialize authentication on app load
  initializeAuth: async () => {
    if (get().isInitialized) return;

    set({ isLoading: true });

    try {
      // Try the existing access token first.
      if (!getStoredToken()) {
        await authService.refreshToken();
      }

      try {
        await get().fetchMe();
      } catch (error) {
        // If access token expired, refresh and retry once.
        if (error.response?.status !== 401) {
          throw error;
        }

        await authService.refreshToken();
        await get().fetchMe();
      }

      set({
        isLoading: false,
        isAuthenticated: true,
        isInitialized: true,
      });
    } catch (error) {
      if (typeof window !== "undefined") {
        localStorage.removeItem("accessToken");
      }

      set({
        user: null,
        isAuthenticated: false,
        isLoading: false,
        isInitialized: true,
        error: null,
      });
    }
  },

  // Update profile
  updateProfile: async (profileData) => {
    set({ isLoading: true, error: null });

    try {
      const response = await authService.updateProfile(profileData);
      const updatedUser = getUserFromResponse(response);

      set((state) => ({
        user: updatedUser
          ? { ...state.user, ...updatedUser }
          : { ...state.user, ...profileData },
        isLoading: false,
        error: null,
      }));

      return response;
    } catch (error) {
      set({
        isLoading: false,
        error:
          error.response?.data?.message ||
          "Profile update failed.",
      });

      throw error;
    }
  },

  // Logout
  logout: async () => {
    set({ isLoading: true, error: null });

    try {
      await authService.logout();
    } finally {
      set({
        user: null,
        isAuthenticated: false,
        isLoading: false,
        isInitialized: true,
        error: null,
      });
    }
  },

  // Clear error
  clearError: () => set({ error: null }),

  // Clear auth state
  clearAuth: () => {
    if (typeof window !== "undefined") {
      localStorage.removeItem("accessToken");
    }

    set({
      user: null,
      isAuthenticated: false,
      isLoading: false,
      isInitialized: true,
      error: null,
    });
  },
}));

export default useAuthStore;
