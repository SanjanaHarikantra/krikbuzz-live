
require("dotenv").config();

const express = require("express");
const cors = require("cors");
const http = require("http");

const connectDB = require("./config/db");
const Match = require("./models/Match");
const User = require("./models/User");
const bcrypt = require("bcryptjs");

const { setupWebSocketServer } = require("./services/websocket");
const { startSimulator } = require("./services/matchSimulator");

const authRoutes = require("./routes/authRoutes");
const matchRoutes = require("./routes/matchRoutes");
const adminRoutes = require("./routes/adminRoutes");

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

const ensureAdminAccount = async () => {
  const isProduction = process.env.NODE_ENV === "production";
  const email = (process.env.ADMIN_EMAIL || (!isProduction ? "admin@krikbuzz.local" : "")).trim().toLowerCase();
  const password = process.env.ADMIN_PASSWORD || (!isProduction ? "KrikbuzzAdmin123!" : "");
  const name = process.env.ADMIN_NAME || "Krikbuzz Admin";

  if (!email && !password) {
    console.log("Admin bootstrap skipped; set ADMIN_EMAIL and ADMIN_PASSWORD to configure it");
    return;
  }
  if (!email || !password || password.length < 8 || password.length > 128) {
    throw new Error("Set both ADMIN_EMAIL and an ADMIN_PASSWORD between 8 and 128 characters");
  }

  const passwordHash = await bcrypt.hash(password, 12);
  await User.findOneAndUpdate(
    { email },
    { $set: { name, email, password: passwordHash, role: "admin" } },
    { upsert: true, new: true, runValidators: true, setDefaultsOnInsert: true }
  );
  console.log(`Admin account ready for ${email}`);
};

const app = express();

app.use(cors());
app.use(express.json());

// Routes
app.use("/api/auth", authRoutes);
app.use("/api/matches", matchRoutes);
app.use("/api/admin", adminRoutes);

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
    await ensureAdminAccount();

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
