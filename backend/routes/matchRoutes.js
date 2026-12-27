
const express = require("express");
const router = express.Router();

const {
  submitPrediction,
  getLeaderboard,
  getGlobalLeaderboard,
  getMyPredictions
} = require("../controllers/predictionController");

const {
  sendMessage,
  getChatHistory
} = require("../controllers/chatController");

const {
  askMatch
} = require("../controllers/askMatchController");

const {
  protect,
  authorizeRoles
} = require("../middleware/authMiddleware");

const {
  getMatches,
  createDemoMatch,
  simulateMatch
} = require("../controllers/matchController");

const {
  getBalls,
  getScoreboard,
  getInningsSummary
} = require("../controllers/ballController");

// Match routes
router.get("/", getMatches);
router.get("/leaderboard", getGlobalLeaderboard);
router.post(
  "/demo",
  protect,
  authorizeRoles("admin"),
  createDemoMatch
);
router.post("/:id/simulate", protect, authorizeRoles("admin"), simulateMatch);

// Ball and scoreboard routes
router.get("/:id/balls", getBalls);
router.get("/:id/scoreboard", getScoreboard);
router.get("/:id/innings-summary", getInningsSummary);

// Prediction routes
router.post("/:id/predictions", protect, submitPrediction);
router.get("/:id/predictions/mine", protect, getMyPredictions);
router.get("/:id/leaderboard", getLeaderboard);

// Chat routes
router.get("/:id/chat", getChatHistory);
router.post("/:id/chat", protect, sendMessage);

// Ask the Match AI
router.post("/:id/ask", askMatch);

module.exports = router;
