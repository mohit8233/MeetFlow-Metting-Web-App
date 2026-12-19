
import api from "@/lib/api";

const adminService = {
  getDashboard: async () => {
    const { data } = await api.get("/admin/dashboard");
    return data;
  },

  getAllUsers: async (params = {}) => {
    const { data } = await api.get("/admin/users", { params });
    return data;
  },

  updateUserStatus: async (userId, status) => {
    const { data } = await api.patch(
      `/admin/users/${userId}/status`,
      { status }
    );
    return data;
  },
};

export default adminService;
