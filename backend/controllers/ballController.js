const Ball = require("../models/Ball");
const Match = require("../models/Match");
const { computeScoreboard } = require("../utils/scoreboard");

// Get balls for a match
const getBalls = async (req, res) => {
  try {
    const { id } = req.params;
    const since = Math.max(0, Number(req.query.since) || 0);

    const match = await Match.findOne({ matchId: id });

    if (!match) {
      return res.status(404).json({
        success: false,
        message: "Match not found"
      });
    }

    const balls = await Ball.find({
      matchId: id,
      seq: { $gt: since }
    }).sort({ seq: 1 });

    res.status(200).json({
      success: true,
      balls
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: error.message
    });
  }
};

// Calculate scoreboard for current innings
const getScoreboard = async (req, res) => {
  try {
    const { id } = req.params;

    const match = await Match.findOne({ matchId: id });

    if (!match) {
      return res.status(404).json({
        success: false,
        message: "Match not found"
      });
    }

    const balls = await Ball.find({
      matchId: id,
      innings: match.currentInnings
    }).sort({ seq: 1 });

    const board = computeScoreboard(balls);
    let target = null;
    let runsNeeded = null;
    let ballsRemaining = null;
    let requiredRunRate = null;
    if (match.currentInnings % 2 === 0) {
      const firstInningsBalls = await Ball.find({ matchId: id, innings: match.currentInnings - 1 }).lean();
      const firstInnings = computeScoreboard(firstInningsBalls);
      target = firstInnings.runs + 1;
      runsNeeded = Math.max(0, target - board.runs);
      ballsRemaining = Math.max(0, (match.oversLimit || 20) * 6 - board.legalBalls);
      requiredRunRate = ballsRemaining ? Number((runsNeeded / (ballsRemaining / 6)).toFixed(2)) : (runsNeeded ? null : 0);
    }

    res.status(200).json({
      success: true,
      matchId: id,
      innings: match.currentInnings,
      target,
      runsNeeded,
      ballsRemaining,
      requiredRunRate,
      ...board
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: error.message
    });
  }
};

// Get both innings scores and match target
const getInningsSummary = async (req, res) => {
  try {
    const { id } = req.params;

    const match = await Match.findOne({ matchId: id });

    if (!match) {
      return res.status(404).json({
        success: false,
        message: "Match not found"
      });
    }

    const firstInningsNumber = match.currentInnings % 2 === 1
      ? match.currentInnings
      : match.currentInnings - 1;
    const inningsNumbers = [firstInningsNumber, firstInningsNumber + 1];
    const balls = await Ball.find({
      matchId: id,
      innings: { $in: inningsNumbers }
    }).sort({ seq: 1 });

    const inningsSummary = inningsNumbers.map((inningsNumber) => {
      const inningsBalls = balls.filter(
        (ball) => ball.innings === inningsNumber
      );

      const runs = inningsBalls.reduce(
        (total, ball) => total + ball.totalRuns,
        0
      );

      const wickets = inningsBalls.filter(
        (ball) => ball.isWicket
      ).length;

      const legalBalls = inningsBalls.filter(
        (ball) => ball.isLegalDelivery
      ).length;

      return {
        innings: inningsNumber,
        runs,
        wickets,
        overs: `${Math.floor(legalBalls / 6)}.${legalBalls % 6}`,
        legalBalls
      };
    });

    const firstInningsRuns = inningsSummary[0].runs;
    const secondInningsRuns = inningsSummary[1].runs;

    const target = firstInningsRuns + 1;
    const targetReached =
      match.currentInnings % 2 === 0 &&
      secondInningsRuns >= target;

    res.status(200).json({
      success: true,
      matchId: id,
      matchStatus: match.status,
      currentInnings: match.currentInnings,
      innings: inningsSummary,
      target,
      targetReached,
      runsNeeded: Math.max(0, target - secondInningsRuns),
      ballsRemaining: Math.max(
        0,
        (match.oversLimit || 20) * 6 - inningsSummary[1].legalBalls
      )
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: error.message
    });
  }
};

module.exports = {
  getBalls,
  getScoreboard,
  getInningsSummary
};
