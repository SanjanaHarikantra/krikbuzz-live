
require("dotenv").config();

const express = require("express");
const cors = require("cors");
const http = require("http");

const connectDB = require("./config/db");
const Match = require("./models/Match");

const { setupWebSocketServer } = require("./services/websocket");
const { startSimulator } = require("./services/matchSimulator");

const authRoutes = require("./routes/authRoutes");
const matchRoutes = require("./routes/matchRoutes");

const ensureDemoMatch = async () => {
  const existing = await Match.findOne({ matchId: "demo" });

  if (existing) return existing;

  return Match.create({
    matchId: "demo",
    teamA: { name: "India", shortName: "IND" },
    teamB: { name: "Australia", shortName: "AUS" },
    venue: "Melbourne Cricket Ground",
    status: "live",
    currentInnings: 1,
    isDemo: true
  });
};

const app = express();

app.use(cors());
app.use(express.json());

// Routes
app.use("/api/auth", authRoutes);
app.use("/api/matches", matchRoutes);

// Health check
app.get("/api/health", (req, res) => {
  res.status(200).json({
    status: "ok"
  });
});

// Create HTTP server
const server = http.createServer(app);

// Initialize WebSocket
setupWebSocketServer(server);

const PORT = process.env.PORT || 5000;

const startServer = async () => {
  try {
    await connectDB();

    await ensureDemoMatch();

    server.listen(PORT, () => {
      console.log(`Krikbuzz Live server running on port ${PORT}`);

      startSimulator();
    });
  } catch (error) {
    console.error("Server startup failed:", error.message);
    process.exit(1);
  }
};

startServer();
