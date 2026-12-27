
const Prediction = require("../models/Prediction");
const Ball = require("../models/Ball");

// Convert actual runs into a prediction bucket
const getBucket = (runs) => {
  if (runs <= 5) return "0-5";
  if (runs <= 10) return "6-10";
  return "11+";
};

// Calculate points
const calculatePoints = (predicted, actual) => {
  const buckets = ["0-5", "6-10", "11+"];

  if (predicted === actual) return 10;

  const predictedIndex = buckets.indexOf(predicted);
  const actualIndex = buckets.indexOf(actual);

  if (Math.abs(predictedIndex - actualIndex) === 1) {
    return 3;
  }

  return 0;
};

// Score predictions for a completed over
const scoreOverPredictions = async (matchId, innings, over, allowPartial = false) => {
  try {
    const balls = await Ball.find({
      matchId,
      innings,
      over
    });

    // Don't score an over until six legal deliveries are completed
    const legalBalls = balls.filter(ball => ball.isLegalDelivery).length;

    if (legalBalls < 6 && !allowPartial) {
      return {
        success: false,
        message: "Over is not completed yet"
      };
    }

    const actualRuns = balls.reduce(
      (total, ball) => total + ball.totalRuns,
      0
    );

    const actualBucket = getBucket(actualRuns);

    const predictions = await Prediction.find({
      matchId,
      innings,
      over,
      isScored: false
    });

    const updates = predictions.map((prediction) => ({
      updateOne: {
        filter: { _id: prediction._id, isScored: false },
        update: { $set: { points: calculatePoints(prediction.bucket, actualBucket), isScored: true } }
      }
    }));
    if (updates.length) await Prediction.bulkWrite(updates, { ordered: false });

    return {
      success: true,
      actualRuns,
      actualBucket,
      predictionsScored: predictions.length
    };
  } catch (error) {
    console.error("Prediction scoring error:", error.message);

    return {
      success: false,
      message: error.message
    };
  }
};

module.exports = {
  getBucket,
  calculatePoints,
  scoreOverPredictions
};
