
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

    if (match.status !== "live" || innings !== match.currentInnings) {
      return res.status(400).json({
        success: false,
        message: "Match or innings is not available for predictions"
      });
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
const getLeaderboard = async (req, res) => {
  try {
    const { id } = req.params;

    const leaderboard = await Prediction.aggregate([
      { $match: { matchId: id } },
      {
        $group: {
          _id: "$userId",
          points: { $sum: "$points" }
        }
      },
      { $sort: { points: -1 } },
      {
        $lookup: {
          from: "users",
          localField: "_id",
          foreignField: "_id",
          as: "user"
        }
      },
      { $unwind: "$user" },
      {
        $project: {
          _id: 0,
          userId: "$_id",
          name: "$user.name",
          points: 1
        }
      }
    ]);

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

module.exports = {
  submitPrediction,
  getLeaderboard
};
