import axios from "axios";
import { useAuthStore } from "../stores/useAuthStore";

// Validate API URL environment variable
const API_URL = import.meta.env.VITE_API_URL;
if (!API_URL) {
  throw new Error('VITE_API_URL environment variable is required. Please create a .env file in the frontend directory.');
}

// Create axios instance with base URL
const axiosInstance = axios.create({
  baseURL: API_URL,
  timeout: 30000, // 30 seconds timeout for all requests
  headers: {
    'Content-Type': 'application/json',
    'Accept': 'application/json',
  },
});

// Request interceptor - inject token
axiosInstance.interceptors.request.use(
  (config) => {
    const token = useAuthStore.getState().token;

    if (token) {
      config.headers.Authorization = `Bearer ${token}`;
    }

    // Remove Content-Type header for FormData so axios can set it automatically with boundary
    if (config.data instanceof FormData) {
      // Delete Content-Type header to let axios set multipart/form-data with boundary
      if (config.headers) {
        delete config.headers['Content-Type'];
        delete config.headers['content-type'];
      }
    }

    return config;
  },
  (error) => {
    return Promise.reject(error);
  }
);

/// Response interceptor - handle token refresh
axiosInstance.interceptors.response.use(
  (response) => {
    // Check for refreshed token in headers
    const refreshedToken = response.headers['x-refreshed-token'];

    if (refreshedToken) {
      // Update the store with new token
      useAuthStore.getState().setToken(refreshedToken);

      // Update Authorization header for this request
      response.config.headers.Authorization = `Bearer ${refreshedToken}`;
    }

    return response;
  },
  (error) => {
    // Handle 401 Unauthorized (token expired or invalid)
    if (error.response?.status === 401) {
      // Clear auth state
      useAuthStore.getState().logout();

      // Redirect to login page if not already there
      if (!window.location.pathname.includes('/login')) {
        window.location.href = '/login';
      }
    }

    return Promise.reject(error);
  }
);

export default axiosInstance;