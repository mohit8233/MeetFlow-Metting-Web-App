
import api from "@/lib/api";

const authService = {
  // Register
  register: async (userData) => {
    const { data } = await api.post("/auth/register", userData);
    return data;
  },

  // Verify email using link token
  verifyEmail: async (token) => {
    const { data } = await api.post("/auth/verify-email", { token });
    return data;
  },

  // Resend verification email
  resendVerification: async (email) => {
    const { data } = await api.post("/auth/resend-verification", {
      email,
    });
    return data;
  },

  // Login
  login: async (credentials) => {
    const { data } = await api.post("/auth/login", credentials);

    if (data.accessToken && typeof window !== "undefined") {
      localStorage.setItem("accessToken", data.accessToken);
    }

    return data;
  },

  // Refresh access token using HTTP-only cookie
  refreshToken: async () => {
    const { data } = await api.post("/auth/refresh");

    if (data.accessToken && typeof window !== "undefined") {
      localStorage.setItem("accessToken", data.accessToken);
    }

    return data;
  },

  // Get logged-in user
  getMe: async () => {
    const { data } = await api.get("/users/me");
    return data;
  },

  // Update profile
  updateProfile: async (profileData) => {
    const { data } = await api.patch("/users/profile", profileData);
    return data;
  },

  // Logout
  logout: async () => {
    try {
      const { data } = await api.post("/auth/logout");
      return data;
    } finally {
      if (typeof window !== "undefined") {
        localStorage.removeItem("accessToken");
      }
    }
  },

  // Forgot password
  forgotPassword: async (email) => {
    const { data } = await api.post("/auth/forgot-password", {
      email,
    });
    return data;
  },

  // Reset password
  resetPassword: async (token, password) => {
    const { data } = await api.post("/auth/reset-password", {
      token,
      password,
    });
    return data;
  },

  // Change password
  changePassword: async (currentPassword, newPassword) => {
    const { data } = await api.patch("/auth/change-password", {
      currentPassword,
      newPassword,
    });
    return data;
  },
};

export default authService;
