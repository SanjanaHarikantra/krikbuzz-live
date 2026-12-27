
const Ball = require("../models/Ball");
const Match = require("../models/Match");

const {
  broadcastBall,
  broadcastCommentary,
  broadcastInningsSummary,
  broadcastLeaderboard
} = require("./websocket");

const {
  generateCommentary,
  generateInningsSummary
} = require("./aiService");

const {
  scoreOverPredictions
} = require("../controllers/predictionScoringController");

const Prediction = require("../models/Prediction");

let activeMatchId = "demo";

const MAX_OVERS = 20;
const MAX_WICKETS = 10;

const batsmen = [
  "Rohit Sharma",
  "Virat Kohli",
  "KL Rahul",
  "Suryakumar Yadav",
  "Hardik Pandya",
  "Rishabh Pant",
  "Ravindra Jadeja",
  "Axar Patel",
  "Kuldeep Yadav",
  "Jasprit Bumrah",
  "Mohammed Siraj"
];
const bowlers = ["Mitchell Starc", "Pat Cummins", "Josh Hazlewood", "Adam Zampa", "Glenn Maxwell", "Mitchell Marsh"];

const simulationStates = new Map();
const getSimulationState = (matchId) => {
  if (!simulationStates.has(matchId)) simulationStates.set(matchId, { strikerIndex: 0, nonStrikerIndex: 1, nextBatterIndex: 2, bowlerIndex: 0 });
  return simulationStates.get(matchId);
};
const resetSimulationState = (matchId) => simulationStates.set(matchId, { strikerIndex: 0, nonStrikerIndex: 1, nextBatterIndex: 2, bowlerIndex: 0 });

let simulatorInterval = null;
let isSimulating = false;

// Generate random delivery
const generateDelivery = () => {
  const outcomes = [
    { batterRuns: 0, extras: { type: "none", runs: 0 } },
    { batterRuns: 1, extras: { type: "none", runs: 0 } },
    { batterRuns: 2, extras: { type: "none", runs: 0 } },
    { batterRuns: 3, extras: { type: "none", runs: 0 } },
    { batterRuns: 4, extras: { type: "none", runs: 0 } },
    { batterRuns: 6, extras: { type: "none", runs: 0 } },
    { batterRuns: 0, extras: { type: "wide", runs: 1 } },
    { batterRuns: 0, extras: { type: "no-ball", runs: 1 } }
  ];

  const outcome =
    outcomes[Math.floor(Math.random() * outcomes.length)];

  const isWicket =
    outcome.extras.type === "none" && outcome.batterRuns === 0 &&
    Math.random() < 0.08;

  return {
    ...outcome,
    isWicket,
    isLegalDelivery: !["wide", "no-ball"].includes(
      outcome.extras.type
    )
  };
};

// Generate fallback commentary without using AI
const generateFallbackCommentary = (ball) => {
  if (ball.isWicket) {
    return `WICKET! ${ball.batsman} is dismissed. A big moment in the match!`;
  }

  if (ball.extras.type === "wide") {
    return "Wide delivery! An extra run added to the total.";
  }

  if (ball.extras.type === "no-ball") {
    return "No-ball! An extra run for the batting side.";
  }

  switch (ball.batterRuns) {
    case 0:
      return `${ball.batsman} defends the delivery. No run scored.`;

    case 1:
      return `${ball.batsman} takes a quick single.`;

    case 2:
      return `${ball.batsman} collects two runs. Good running between the wickets.`;

    case 3:
      return "Three runs taken! Excellent running between the wickets.";

    case 4:
      return "FOUR! Beautifully played to the boundary!";

    case 6:
      return "SIX! That's a massive hit over the boundary!";

    default:
      return `${ball.batsman} faces the delivery. ${ball.totalRuns} run(s) scored.`;
  }
};

// Save commentary and broadcast its update
const saveAndBroadcastCommentary = async (ball, commentary) => {
  const updatedBall = await Ball.findByIdAndUpdate(
    ball._id,
    { commentary },
    { returnDocument: "after" }
  );

  if (updatedBall) {
    broadcastCommentary(updatedBall);
  }

  return updatedBall;
};

// Generate AI commentary without blocking the live feed
const generateBallCommentary = async (ball) => {
  try {
    const commentary = await generateCommentary(ball);

    if (!commentary) {
      throw new Error("AI returned empty commentary");
    }

    await saveAndBroadcastCommentary(ball, commentary);

    console.log(
      `AI Commentary for ball ${ball.seq}: ${commentary}`
    );

  } catch (error) {
    console.error(
      `AI Commentary Error for ball ${ball.seq}:`,
      error.message
    );

    // Use fallback if AI fails
    try {
      const fallback = generateFallbackCommentary(ball);

      await saveAndBroadcastCommentary(ball, fallback);

      console.log(
        `Fallback Commentary for ball ${ball.seq}: ${fallback}`
      );
    } catch (fallbackError) {
      console.error(
        "Fallback commentary update error:",
        fallbackError.message
      );
    }
  }
};

// Build innings context for AI summary (stored data only)
const buildInningsContext = async (innings, stats, matchId = activeMatchId) => {
  const balls = await Ball.find({ matchId, innings }).sort({ seq: 1 }).lean();

  const batterTotals = {};
  const bowlerWickets = {};
  const highlights = [];

  for (const ball of balls) {
    batterTotals[ball.batsman] =
      (batterTotals[ball.batsman] || 0) + (ball.batterRuns || 0);

    if (ball.isWicket) {
      bowlerWickets[ball.bowler] = (bowlerWickets[ball.bowler] || 0) + 1;
      highlights.push({
        type: "wicket",
        over: ball.over,
        ballInOver: ball.ballInOver,
        batsman: ball.batsman,
        bowler: ball.bowler,
        totalRuns: ball.totalRuns
      });
    } else if (ball.batterRuns >= 4) {
      highlights.push({
        type: ball.batterRuns === 6 ? "six" : "four",
        over: ball.over,
        ballInOver: ball.ballInOver,
        batsman: ball.batsman,
        runs: ball.batterRuns
      });
    }
  }

  const topBatters = Object.entries(batterTotals)
    .map(([name, runs]) => ({ name, runs }))
    .sort((a, b) => b.runs - a.runs)
    .slice(0, 5);

  const topBowlers = Object.entries(bowlerWickets)
    .map(([name, wickets]) => ({ name, wickets }))
    .sort((a, b) => b.wickets - a.wickets)
    .slice(0, 5);

  return {
    matchId,
    innings,
    runs: stats.totalRuns,
    wickets: stats.wickets,
    overs: `${Math.floor(stats.legalBalls / 6)}.${stats.legalBalls % 6}`,
    legalBalls: stats.legalBalls,
    topBatters,
    topBowlers,
    notableEvents: highlights.slice(-12)
  };
};

const publishInningsSummary = async (innings, stats, matchId = activeMatchId) => {
  try {
    const context = await buildInningsContext(innings, stats);
    const summary = await generateInningsSummary(context);

    broadcastInningsSummary({
      matchId,
      innings,
      summary,
      score: {
        runs: stats.totalRuns,
        wickets: stats.wickets,
        overs: context.overs
      }
    });
  } catch (error) {
    console.error("Innings summary error:", error.message);
  }
};

const publishLeaderboard = async (matchId = activeMatchId) => {
  try {
    const leaderboard = await Prediction.aggregate([
      { $match: { matchId } },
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

    broadcastLeaderboard({ matchId, leaderboard });
  } catch (error) {
    console.error("Leaderboard broadcast error:", error.message);
  }
};

// Handle innings completion and match completion
const handleInningsCompletion = async (
  innings,
  stats,
  targetReached = false,
  matchId = activeMatchId
) => {
  const match = await Match.findOne({ matchId });
  if (!match) return;
  const maxLegalBalls = (match.oversLimit || MAX_OVERS) * 6;
  const oversCompleted =
    stats.legalBalls >= maxLegalBalls;

  const allOut =
    stats.wickets >= MAX_WICKETS;

  if (!oversCompleted && !allOut && !targetReached) {
    return;
  }

  console.log(
    `Innings ${innings} completed: ` +
    `${stats.totalRuns}/${stats.wickets} ` +
    `(${Math.floor(stats.legalBalls / 6)}.` +
    `${stats.legalBalls % 6} overs)`
  );

  // G2: AI innings summary with 3 highlights (non-blocking for feed)
  publishInningsSummary(innings, stats, matchId);

  // First innings completed
  if (innings % 2 === 1) {
    const updateResult = await Match.updateOne(
      {
        matchId,
        currentInnings: innings,
        status: "live"
      },
      {
        $set: {
          currentInnings: innings + 1
        }
      }
    );

    if (updateResult.modifiedCount > 0) {
      resetSimulationState(matchId);

      console.log(
        `Second innings started. Target: ${stats.totalRuns + 1} runs`
      );
    }

    return;
  }

  // Keep the demo match live forever by starting a fresh first innings.
  const firstInningsStats = await getInningsStats(innings - 1);

  const teamA = match.teamA.name;
  const teamB = match.teamB.name;

  let result;

  if (stats.totalRuns > firstInningsStats.totalRuns) {
    result = `${teamB} won`;
  } else if (stats.totalRuns === firstInningsStats.totalRuns) {
    result = "Match tied";
  } else {
    result = `${teamA} won`;
  }

  if (match.isDemo) {
    await Match.updateOne({ matchId }, { $set: { status: "live", currentInnings: innings + 1, result } });
  } else {
    await Match.updateOne(
      { matchId, currentInnings: innings, status: "live" },
      { $set: { status: "completed", result } }
    );
  }
  resetSimulationState(matchId);
  console.log(match.isDemo ? `Demo cycle complete: ${result}. Starting a fresh innings.` : `Match ${matchId} complete: ${result}.`);
};

// Get statistics for a particular innings
const getInningsStats = async (innings, matchId = activeMatchId) => {
  const result = await Ball.aggregate([
    {
      $match: {
        matchId,
        innings
      }
    },
    {
      $group: {
        _id: null,

        totalRuns: {
          $sum: "$totalRuns"
        },

        wickets: {
          $sum: {
            $cond: ["$isWicket", 1, 0]
          }
        },

        legalBalls: {
          $sum: {
            $cond: ["$isLegalDelivery", 1, 0]
          }
        }
      }
    }
  ]);

  return result[0] || {
    totalRuns: 0,
    wickets: 0,
    legalBalls: 0
  };
};

// Simulate one delivery
const simulateBall = async (requestedMatchId = "demo") => {
  if (isSimulating) return null;

  isSimulating = true;
  const matchId = requestedMatchId;
  activeMatchId = matchId;

  try {
    const match = await Match.findOne({ matchId });

    if (!match || match.status !== "live") {
      return null;
    }

    const innings = match.currentInnings;
    const state = getSimulationState(matchId);
    const maxLegalBalls = (match.oversLimit || MAX_OVERS) * 6;
    const battingPlayers = match.teamA.players?.length ? match.teamA.players : batsmen;
    const bowlingPlayers = match.teamB.players?.length ? match.teamB.players : bowlers;

    // Get latest sequence across both innings
    const previousBall = await Ball.findOne({
      matchId
    }).sort({ seq: -1 });

    const seq = previousBall
      ? previousBall.seq + 1
      : 1;

    // Get current innings statistics
    const statsBefore = await getInningsStats(innings);

    // Safety check before generating delivery
    if (
      statsBefore.legalBalls >= maxLegalBalls ||
      statsBefore.wickets >= MAX_WICKETS
    ) {
      await handleInningsCompletion(
        innings,
        statsBefore
      );

      return null;
    }

    const outcome = generateDelivery();

    const totalRuns =
      outcome.batterRuns + outcome.extras.runs;

    // Calculate over and ball number
    const over = Math.floor(statsBefore.legalBalls / 6);

    const ballInOver =
      (statsBefore.legalBalls % 6) + 1;

    // Save delivery in MongoDB
    const ball = await Ball.create({
      matchId,
      seq,
      innings,
      over,
      ballInOver,

      batsman: battingPlayers[state.strikerIndex % battingPlayers.length],
      bowler: bowlingPlayers[state.bowlerIndex % bowlingPlayers.length],

      batterRuns: outcome.batterRuns,
      extras: outcome.extras,
      totalRuns,

      isWicket: outcome.isWicket,
      wicketType: outcome.isWicket ? "caught" : null,

      isLegalDelivery: outcome.isLegalDelivery,
      commentary: ""
    });

    // Broadcast ball immediately — never wait for AI
    broadcastBall(ball);

    // M6a: one AI commentary line per ball, async / non-blocking
    generateBallCommentary(ball);

    // Check over completion
    const overCompleted =
      outcome.isLegalDelivery &&
      (statsBefore.legalBalls + 1) % 6 === 0;

    // Score predictions after six legal deliveries
    if (overCompleted) {
      const scoringResult = await scoreOverPredictions(
        matchId,
        innings,
        over
      );

      console.log(
        "Prediction scoring:",
        scoringResult
      );

      publishLeaderboard();
    }

    // Rotate strike on odd total runs; switch ends again after a completed over.
    if (totalRuns % 2 === 1) [state.strikerIndex, state.nonStrikerIndex] = [state.nonStrikerIndex, state.strikerIndex];

    // Bring in the next batter after a wicket.
    if (outcome.isWicket) {
      state.strikerIndex = state.nextBatterIndex % battingPlayers.length;
      state.nextBatterIndex += 1;
    }

    // Change bowler after completed over
    if (overCompleted) {
      [state.strikerIndex, state.nonStrikerIndex] = [state.nonStrikerIndex, state.strikerIndex];
      state.bowlerIndex = (state.bowlerIndex + 1) % bowlingPlayers.length;
    }

    // Get updated innings statistics
    const statsAfter = await getInningsStats(innings);

    console.log(
      `Ball ${seq}: ${totalRuns} runs | ` +
      `Innings ${innings} | ` +
      `${Math.floor(statsAfter.legalBalls / 6)}.` +
      `${statsAfter.legalBalls % 6} overs | ` +
      `${statsAfter.totalRuns}/${statsAfter.wickets}`
    );

    // Check innings completion
    const inningsEnded =
      statsAfter.legalBalls >= maxLegalBalls ||
      statsAfter.wickets >= MAX_WICKETS;

    // Check whether second innings has reached its target
    let targetReached = false;

    if (innings % 2 === 0) {
      const firstInningsStats = await getInningsStats(innings - 1);

      targetReached =
        statsAfter.totalRuns >
        firstInningsStats.totalRuns;
    }

    // Complete innings or match when required
    if (inningsEnded || targetReached) {
      if (statsAfter.legalBalls % 6 !== 0) {
        const partialOver = Math.floor(statsAfter.legalBalls / 6);
        await scoreOverPredictions(matchId, innings, partialOver, true);
        publishLeaderboard();
      }
      await handleInningsCompletion(
        innings,
        statsAfter,
        targetReached
      );
    }

    return ball;

  } catch (error) {
    console.error(
      "Simulator Error:",
      error.message
    );

    return null;

  } finally {
    isSimulating = false;
  }
};

// Start simulator
const startSimulator = () => {
  if (simulatorInterval) return;

  console.log("Demo match simulator started");

  simulateBall();

  simulatorInterval = setInterval(() => {
    simulateBall();
  }, 3000);
};

// Stop simulator
const stopSimulator = () => {
  if (simulatorInterval) {
    clearInterval(simulatorInterval);
    simulatorInterval = null;

    console.log("Demo match simulator stopped");
  }
};

module.exports = {
  startSimulator,
  stopSimulator,
  simulateBall
};
