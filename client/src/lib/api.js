
import axios from "axios";

const getApiBaseURL = () => {
  const configuredURL = process.env.NEXT_PUBLIC_API_URL;

  if (typeof window === "undefined") {
    return configuredURL || "http://localhost:7000/api";
  }

  const hostname = window.location.hostname;

  const isLocalhost =
    hostname === "localhost" ||
    hostname === "127.0.0.1";

  if (isLocalhost) {
    return "http://localhost:7000/api";
  }

  const isIPv4 = /^\d{1,3}(\.\d{1,3}){3}$/.test(hostname);

  const isLocalNetwork =
    isIPv4 || hostname.endsWith(".local");

  if (isLocalNetwork) {
    return `http://${hostname}:7000/api`;
  }

  return (
    configuredURL ||
    `${window.location.protocol}//${hostname}:7000/api`
  );
};

const api = axios.create({
  baseURL: getApiBaseURL(),
  withCredentials: true,
  timeout: 30000,
  headers: {
    "Content-Type": "application/json",
  },
});

api.interceptors.request.use(
  (config) => {
    if (typeof window !== "undefined") {
      config.baseURL = getApiBaseURL();

      const token = localStorage.getItem("accessToken");

      if (token) {
        config.headers.Authorization = `Bearer ${token}`;
      }
    }

    // Allow Axios/browser to set multipart boundary automatically.
    if (
      typeof FormData !== "undefined" &&
      config.data instanceof FormData
    ) {
      config.headers.delete("Content-Type");
    }

    return config;
  },
  (error) => Promise.reject(error)
);

export default api;
