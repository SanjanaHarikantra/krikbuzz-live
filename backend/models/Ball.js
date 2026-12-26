
const mongoose = require("mongoose");

const ballSchema = new mongoose.Schema(
  {
    matchId: {
      type: String,
      required: true,
      index: true
    },

    seq: {
      type: Number,
      required: true
    },

    innings: {
      type: Number,
      required: true,
      min: 1
    },

    over: {
      type: Number,
      required: true,
      min: 0
    },

    ballInOver: {
      type: Number,
      required: true,
      min: 1
    },

    batsman: {
      type: String,
      required: true
    },

    bowler: {
      type: String,
      required: true
    },

    batterRuns: {
      type: Number,
      default: 0,
      min: 0
    },

    extras: {
      type: {
        type: String,
        enum: ["none", "wide", "no-ball", "bye", "leg-bye"],
        default: "none"
      },
      runs: {
        type: Number,
        default: 0,
        min: 0
      }
    },

    totalRuns: {
      type: Number,
      required: true,
      default: 0
    },

    isWicket: {
      type: Boolean,
      default: false
    },

    wicketType: {
      type: String,
      default: null
    },

    isLegalDelivery: {
      type: Boolean,
      required: true,
      default: true
    },

    commentary: {
      type: String,
      default: ""
    }
  },
  { timestamps: true }
);

// Each match must have a unique sequence number.
ballSchema.index(
  { matchId: 1, seq: 1 },
  { unique: true }
);

module.exports = mongoose.model("Ball", ballSchema);
