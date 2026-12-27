const express = require("express");
const Match = require("../models/Match");
const Ball = require("../models/Ball");
const Chat = require("../models/Chat");
const Prediction = require("../models/Prediction");
const { protect, authorizeRoles } = require("../middleware/authMiddleware");
const { simulateBall } = require("../services/matchSimulator");

const router = express.Router();
router.use(protect, authorizeRoles("admin"));

const cleanTeam = (team) => {
  if (!team || typeof team !== "object") return null;
  const name = typeof team.name === "string" ? team.name.trim() : "";
  const shortName = typeof team.shortName === "string" ? team.shortName.trim().toUpperCase() : "";
  if (!name || !shortName || name.length > 80 || shortName.length > 8) return null;
  const players = Array.isArray(team.players)
    ? [...new Set(team.players.map((player) => String(player).trim()).filter(Boolean))].slice(0, 30)
    : [];
  return { name, shortName, players };
};

const normalizeMatch = (body) => {
  const teamA = cleanTeam(body.teamA);
  const teamB = cleanTeam(body.teamB);
  const venue = typeof body.venue === "string" ? body.venue.trim() : "";
  const oversLimit = Number(body.oversLimit ?? 20);
  if (!teamA || !teamB || teamA.shortName === teamB.shortName || !venue || venue.length > 120 || !Number.isInteger(oversLimit) || oversLimit < 1 || oversLimit > 50) return null;
  return { teamA, teamB, venue, oversLimit };
};

router.post("/matches", async (req, res) => {
  const data = normalizeMatch(req.body || {});
  const matchId = typeof req.body?.matchId === "string" ? req.body.matchId.trim().toLowerCase() : "";
  const status = req.body?.status ?? "upcoming";
  if (!data || !/^[a-z0-9-]{2,48}$/.test(matchId) || !["upcoming", "live"].includes(status)) return res.status(400).json({ message: "Provide a valid match ID, teams, venue, overs limit, and status" });
  try {
    const match = await Match.create({ matchId, ...data, status, currentInnings: 1 });
    return res.status(201).json({ match });
  } catch (error) {
    return res.status(error.code === 11000 ? 409 : 400).json({ message: error.code === 11000 ? "Match ID already exists" : "Unable to create match" });
  }
});

router.patch("/matches/:id", async (req, res) => {
  const data = normalizeMatch(req.body || {});
  if (!data) return res.status(400).json({ message: "Provide valid teams, venue, and overs limit" });
  try {
    const match = await Match.findOneAndUpdate({ matchId: req.params.id, status: { $in: ["upcoming", "paused"] } }, { $set: data }, { new: true, runValidators: true });
    if (!match) return res.status(404).json({ message: "Editable match not found" });
    return res.json({ match });
  } catch (error) {
    return res.status(400).json({ message: "Unable to update match" });
  }
});

router.delete("/matches/:id", async (req, res) => {
  try {
    const match = await Match.findOne({ matchId: req.params.id });
    if (!match) return res.status(404).json({ message: "Match not found" });
    await Promise.all([
      Ball.deleteMany({ matchId: match.matchId }),
      Chat.deleteMany({ matchId: match.matchId }),
      Prediction.deleteMany({ matchId: match.matchId })
    ]);
    await match.deleteOne();
    return res.json({ success: true, matchId: match.matchId });
  } catch (error) {
    return res.status(500).json({ message: "Unable to delete match data" });
  }
});

router.post("/matches/:id/control", async (req, res) => {
  const { action } = req.body || {};
  const transitions = {
    start: { from: ["upcoming"], to: "live" },
    pause: { from: ["live"], to: "paused" },
    resume: { from: ["paused"], to: "live" },
    end: { from: ["live", "paused"], to: "completed" }
  };
  try {
    const match = await Match.findOne({ matchId: req.params.id });
    if (!match) return res.status(404).json({ message: "Match not found" });
    if (action === "simulate") {
      if (match.status !== "live") return res.status(409).json({ message: "Only a live match can be simulated" });
      const ball = await simulateBall(match.matchId);
      return ball ? res.status(201).json({ match, ball }) : res.status(409).json({ message: "A delivery is already being simulated" });
    }
    const transition = transitions[action];
    if (!transition || !transition.from.includes(match.status)) return res.status(409).json({ message: "That match state transition is not available" });
    if (action === "end") {
      const inningsBalls = await Ball.find({ matchId: match.matchId, innings: match.currentInnings }).lean();
      const score = inningsBalls.reduce((total, ball) => total + ball.totalRuns, 0);
      const side = match.currentInnings % 2 === 1 ? match.teamA.name : match.teamB.name;
      match.result = `${side} innings ended at ${score} runs`;
    }
    match.status = transition.to;
    if (action === "start") match.currentInnings = 1;
    await match.save();
    return res.json({ match });
  } catch (error) {
    return res.status(500).json({ message: "Unable to control match" });
  }
});

module.exports = router;
