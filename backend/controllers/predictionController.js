
const Prediction = require("../models/Prediction");
const Ball = require("../models/Ball");
const Match = require("../models/Match");

// Submit prediction
const submitPrediction = async (req, res) => {
  try {
    const { id } = req.params;
    const { innings, over, bucket } = req.body;
    const userId = req.user._id;

    const validBuckets = ["0-5", "6-10", "11+"];

    if (
      !Number.isInteger(innings) ||
      innings < 1 ||
      !Number.isInteger(over) ||
      over < 0 ||
      !validBuckets.includes(bucket)
    ) {
      return res.status(400).json({
        success: false,
        message: "Invalid prediction details"
      });
    }

    const match = await Match.findOne({ matchId: id });

    if (!match) {
      return res.status(404).json({
        success: false,
        message: "Match not found"
      });
    }

    if (over >= (match.oversLimit || 20)) {
      return res.status(400).json({ success: false, message: "Over is outside this match limit" });
    }

    if (match.status !== "live" || innings !== match.currentInnings) {
      return res.status(400).json({
        success: false,
        message: "Match or innings is not available for predictions"
      });
    }

    const currentLegalBalls = await Ball.countDocuments({ matchId: id, innings, isLegalDelivery: true });
    const expectedOver = Math.floor(currentLegalBalls / 6);
    if (currentLegalBalls >= (match.oversLimit || 20) * 6 || over !== expectedOver) {
      return res.status(409).json({ success: false, message: "Predictions are only open for the next over" });
    }

    // Check whether the requested over has started.
    const overStarted = await Ball.exists({
      matchId: id,
      innings,
      over
    });

    if (overStarted) {
      return res.status(409).json({
        success: false,
        message: "Predictions are locked for this over"
      });
    }

    const prediction = await Prediction.create({
      matchId: id,
      userId,
      innings,
      over,
      bucket
    });

    res.status(201).json({
      success: true,
      message: "Prediction submitted successfully",
      prediction
    });
  } catch (error) {
    if (error.code === 11000) {
      return res.status(409).json({
        success: false,
        message: "You have already predicted for this over"
      });
    }

    res.status(500).json({
      success: false,
      message: error.message
    });
  }
};

// Get leaderboard
const leaderboardPipeline = (matchId) => [
  { $match: { ...(matchId ? { matchId } : {}), isScored: true } },
  { $group: {
    _id: "$userId",
    points: { $sum: "$points" },
    predictions: { $sum: 1 },
    exact: { $sum: { $cond: [{ $eq: ["$points", 10] }, 1, 0] } }
  } },
  { $lookup: { from: "users", localField: "_id", foreignField: "_id", as: "user" } },
  { $unwind: "$user" },
  { $project: { _id: 0, userId: "$_id", name: "$user.name", points: 1, predictions: 1, exact: 1, accuracy: { $multiply: [{ $divide: ["$exact", "$predictions"] }, 100] } } },
  { $sort: { points: -1, accuracy: -1, exact: -1, name: 1 } }
];

const getLeaderboard = async (req, res) => {
  try {
    const { id } = req.params;

    const leaderboard = await Prediction.aggregate(leaderboardPipeline(id));

    res.status(200).json({
      success: true,
      leaderboard
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: error.message
    });
  }
};

const getGlobalLeaderboard = async (req, res) => {
  try {
    const leaderboard = await Prediction.aggregate(leaderboardPipeline());
    return res.json({ success: true, leaderboard });
  } catch (error) {
    return res.status(500).json({ success: false, message: "Failed to calculate global leaderboard" });
  }
};

const getMyPredictions = async (req, res) => {
  try {
    const predictions = await Prediction.find({ matchId: req.params.id, userId: req.user._id }).sort({ innings: -1, over: -1 }).lean();
    return res.json({ success: true, predictions });
  } catch (error) {
    return res.status(500).json({ success: false, message: "Failed to fetch prediction history" });
  }
};

module.exports = {
  submitPrediction,
  getLeaderboard,
  getGlobalLeaderboard,
  getMyPredictions
};
