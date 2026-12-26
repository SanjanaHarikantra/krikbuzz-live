const mongoose = require("mongoose");

const matchSchema = new mongoose.Schema(
  {
    matchId: {
      type: String,
      required: true,
      unique: true
    },

    teamA: {
      name: {
        type: String,
        required: true
      },
      shortName: {
        type: String,
        required: true
      }
    },

    teamB: {
      name: {
        type: String,
        required: true
      },
      shortName: {
        type: String,
        required: true
      }
    },

    venue: {
      type: String,
      default: "Unknown"
    },

    status: {
      type: String,
      enum: ["upcoming", "live", "completed"],
      default: "upcoming"
    },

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