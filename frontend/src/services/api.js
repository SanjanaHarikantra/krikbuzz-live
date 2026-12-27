
import axios from "axios";

const API = axios.create({
  baseURL: import.meta.env.VITE_API_URL || "http://localhost:5000/api",
  headers: {
    "Content-Type": "application/json",
  },
});

// Attach JWT to every authenticated request
API.interceptors.request.use((config) => {
  const token = localStorage.getItem("token");

  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }

  return config;
});

// Handle expired or invalid JWT
API.interceptors.response.use(
  (response) => response,

  (error) => {
    if (error.response?.status === 401) {
      localStorage.removeItem("token");
      localStorage.removeItem("user");

      if (window.location.pathname !== "/login") {
        window.location.href = "/login";
      }
    }

    return Promise.reject(error);
  }
);

export const loginUser = (data) =>
  API.post("/auth/login", data);

export const registerUser = (data) =>
  API.post("/auth/signup", data);

export const getMatches = () =>
  API.get("/matches");

export const getGlobalLeaderboard = () =>
  API.get("/matches/leaderboard");

export const getScoreboard = (matchId = "demo") =>
  API.get(`/matches/${matchId}/scoreboard`);

export const getBalls = (matchId = "demo") =>
  API.get(`/matches/${matchId}/balls`);

export const getInningsSummary = (matchId = "demo") =>
  API.get(`/matches/${matchId}/innings-summary`);

export const getLeaderboard = (matchId = "demo") =>
  API.get(`/matches/${matchId}/leaderboard`);

export const submitPrediction = (matchId, data) =>
  API.post(`/matches/${matchId}/predictions`, data);

export const getChatHistory = (matchId = "demo") =>
  API.get(`/matches/${matchId}/chat`);

export const sendChatMessage = (matchId, text) =>
  API.post(`/matches/${matchId}/chat`, { text });

export const askMatch = (matchId, question) =>
  API.post(`/matches/${matchId}/ask`, { question });

export const createAdminMatch = (data) => API.post("/admin/matches", data);
export const updateAdminMatch = (matchId, data) => API.patch(`/admin/matches/${matchId}`, data);
export const deleteAdminMatch = (matchId) => API.delete(`/admin/matches/${matchId}`);
export const controlAdminMatch = (matchId, action) => API.post(`/admin/matches/${matchId}/control`, { action });

export default API;
