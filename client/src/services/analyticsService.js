
import api from "@/lib/api";

const analyticsService = {
  // Get meeting analytics overview
  getOverview: async (range = "30d") => {
    const { data } = await api.get("/analytics/overview", {
      params: { range },
    });

    return data;
  },

  // Get meeting analytics trends
  getTrends: async (range = "30d") => {
    const { data } = await api.get("/analytics/trends", {
      params: { range },
    });

    return data;
  },
};

export default analyticsService;
