
const Match = require("../models/Match");
const { simulateBall } = require("../services/matchSimulator");

// Get all matches
const getMatches = async (req, res) => {
  try {
    const matches = await Match.find().sort({ createdAt: -1 });

    res.status(200).json({
      success: true,
      count: matches.length,
      matches
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: "Failed to fetch matches"
    });
  }
};

// Create demo match
const createDemoMatch = async (req, res) => {
  try {
    // Check whether demo match already exists
    let match = await Match.findOne({ matchId: "demo" });

    if (match) {
      return res.status(200).json({
        success: true,
        message: "Demo match already exists",
        match
      });
    }

    // Create new demo match
    match = await Match.create({
      matchId: "demo",
      teamA: {
        name: "India",
        shortName: "IND"
      },
      teamB: {
        name: "Australia",
        shortName: "AUS"
      },
      venue: "Melbourne Cricket Ground",
      status: "live",
      currentInnings: 1,
      isDemo: true
    });

    res.status(201).json({
      success: true,
      message: "Demo match created",
      match
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: error.message
    });
  }
};

module.exports = {
  getMatches,
  createDemoMatch,
  simulateMatch: async (req, res) => {
    try {
      const match = await Match.findOne({ matchId: req.params.id });
      if (!match) return res.status(404).json({ success: false, message: "Match not found" });
      if (match.status !== "live") return res.status(409).json({ success: false, message: "Only a live match can be simulated" });
      const ball = await simulateBall(req.params.id);
      if (!ball) return res.status(409).json({ success: false, message: "Match is not ready to simulate" });
      return res.status(201).json({ success: true, ball });
    } catch (error) {
      return res.status(500).json({ success: false, message: "Unable to simulate delivery" });
    }
  }
};
