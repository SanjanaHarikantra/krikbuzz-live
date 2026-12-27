const mongoose = require("mongoose");

const matchSchema = new mongoose.Schema(
  {
    matchId: {
      type: String,
      required: true,
      unique: true
    },

    teamA: {
      name: { type: String, required: true },
      shortName: { type: String, required: true },
      players: { type: [String], default: [] }
    },

    teamB: {
      name: {
        type: String,
        required: true
      },
      shortName: { type: String, required: true },
      players: { type: [String], default: [] }
    },

    venue: {
      type: String,
      default: "Unknown"
    },

    status: {
      type: String,
      enum: ["upcoming", "live", "paused", "completed"],
      default: "upcoming"
    },

    oversLimit: { type: Number, min: 1, max: 50, default: 20 },
    result: { type: String, default: "" },
    currentInnings: {
      type: Number,
      default: 1
    },

    isDemo: {
      type: Boolean,
      default: false
    }
  },
  { timestamps: true }
);

module.exports = mongoose.model("Match", matchSchema);
