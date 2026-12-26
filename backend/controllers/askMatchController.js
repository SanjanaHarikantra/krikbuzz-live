
const Ball = require("../models/Ball");
const Match = require("../models/Match");
const { answerMatchQuestion } = require("../services/aiService");

const getTeamName = (team, fallback) => {
  if (typeof team === "string") return team;

  if (team && typeof team === "object") {
    return (
      team.name ||
      team.teamName ||
      team.shortName ||
      fallback
    );
  }

  return fallback;
};

const formatOvers = (legalBalls) =>
  `${Math.floor(legalBalls / 6)}.${legalBalls % 6}`;

const askMatch = async (req, res) => {
  try {
    const { id } = req.params;
    const { question } = req.body;

    if (
      !question ||
      typeof question !== "string" ||
      !question.trim()
    ) {
      return res.status(400).json({
        success: false,
        message: "Please provide a question"
      });
    }

    if (question.length > 500) {
      return res.status(400).json({
        success: false,
        message: "Question cannot exceed 500 characters"
      });
    }

    const match = await Match.findOne({
      matchId: id
    }).lean();

    if (!match) {
      return res.status(404).json({
        success: false,
        message: "Match not found"
      });
    }

    const teamAName = getTeamName(match.teamA, "Team A");
    const teamBName = getTeamName(match.teamB, "Team B");

    const [inningsStats, batterStats, bowlerStats, recentBalls] =
      await Promise.all([
        Ball.aggregate([
          { $match: { matchId: id } },
          {
            $group: {
              _id: "$innings",
              runs: { $sum: "$totalRuns" },
              wickets: {
                $sum: { $cond: ["$isWicket", 1, 0] }
              },
              legalBalls: {
                $sum: { $cond: ["$isLegalDelivery", 1, 0] }
              }
            }
          }
        ]),
        Ball.aggregate([
          { $match: { matchId: id } },
          {
            $group: {
              _id: {
                innings: "$innings",
                batsman: "$batsman"
              },
              runs: { $sum: "$batterRuns" },
              ballsFaced: {
                $sum: {
                  $cond: [
                    {
                      $and: [
                        "$isLegalDelivery",
                        { $eq: ["$extras.type", "none"] }
                      ]
                    },
                    1,
                    0
                  ]
                }
              }
            }
          },
          { $sort: { runs: -1 } }
        ]),
        Ball.aggregate([
          {
            $match: {
              matchId: id,
              isWicket: true
            }
          },
          {
            $group: {
              _id: {
                innings: "$innings",
                bowler: "$bowler"
              },
              wickets: { $sum: 1 }
            }
          },
          { $sort: { wickets: -1 } }
        ]),
        Ball.find({ matchId: id })
          .sort({ seq: -1 })
          .limit(12)
          .lean()
      ]);

    recentBalls.reverse();

    const firstInningsNumber = match.currentInnings % 2 === 1
      ? match.currentInnings
      : match.currentInnings - 1;
    const secondInningsNumber = firstInningsNumber + 1;
    const firstInnings = inningsStats.find(
      (item) => item._id === firstInningsNumber
    ) || { runs: 0, wickets: 0, legalBalls: 0 };

    const secondInnings = inningsStats.find(
      (item) => item._id === secondInningsNumber
    ) || { runs: 0, wickets: 0, legalBalls: 0 };

    const topScorers = batterStats.map((row) => ({
      innings: row._id.innings,
      batsman: row._id.batsman,
      runs: row.runs,
      ballsFaced: row.ballsFaced
    }));

    const topWicketTakers = bowlerStats.map((row) => ({
      innings: row._id.innings,
      bowler: row._id.bowler,
      wickets: row.wickets
    }));

    const matchContext = {
      matchId: match.matchId,
      teamA: teamAName,
      teamB: teamBName,
      venue: match.venue,
      status: match.status,
      currentInnings: match.currentInnings,
      firstInnings,
      secondInnings,
      target:
        match.currentInnings % 2 === 0
          ? firstInnings.runs + 1
          : null,
      topScorers,
      topWicketTakers,
      recentBalls: recentBalls.map((ball) => ({
        innings: ball.innings,
        over: ball.over,
        ballInOver: ball.ballInOver,
        batsman: ball.batsman,
        bowler: ball.bowler,
        runs: ball.totalRuns,
        batterRuns: ball.batterRuns,
        extras: ball.extras,
        wicket: ball.isWicket,
        commentary: ball.commentary
      }))
    };

    const currentStats =
      match.currentInnings % 2 === 0
        ? secondInnings
        : firstInnings;

    const overs = formatOvers(currentStats.legalBalls);
    const target = matchContext.target;
    const runsRemaining =
      target !== null
        ? Math.max(target - currentStats.runs, 0)
        : null;

    const getFallbackAnswer = (userQuestion) => {
      const q = userQuestion.toLowerCase();

      if (
        q.includes("top scorer") ||
        q.includes("highest score") ||
        q.includes("most runs") ||
        q.includes("who scored")
      ) {
        if (topScorers.length === 0) {
          return "This information is not available in the match data.";
        }

        const overall = [...topScorers].sort(
          (a, b) => b.runs - a.runs
        )[0];

        return (
          `${overall.batsman} is the top scorer with ` +
          `${overall.runs} runs` +
          (overall.ballsFaced
            ? ` off ${overall.ballsFaced} balls`
            : "") +
          ` (innings ${overall.innings}).`
        );
      }

      if (q.includes("target") || q.includes("chase")) {
        return target !== null
          ? `The target is ${target} runs.`
          : "This information is not available in the match data.";
      }

      if (
        q.includes("current score") ||
        q.includes("score") ||
        q.includes("how many runs")
      ) {
        return (
          `${teamAName} vs ${teamBName}: ` +
          `${currentStats.runs}/${currentStats.wickets} ` +
          `in ${overs} overs.`
        );
      }

      if (q.includes("wicket") || q.includes("outs")) {
        return (
          `${currentStats.wickets} wickets have fallen ` +
          `in the current innings.`
        );
      }

      if (
        q.includes("runs needed") ||
        q.includes("runs remaining") ||
        q.includes("how many runs left")
      ) {
        if (runsRemaining === null) {
          return "This information is not available in the match data.";
        }

        if (runsRemaining === 0) {
          return "The target has been reached or exceeded.";
        }

        return `${runsRemaining} runs are needed to reach the target.`;
      }

      if (q.includes("over") || q.includes("overs")) {
        return `The current innings has completed ${overs} overs.`;
      }

      if (
        q.includes("who is batting") ||
        q.includes("batsman") ||
        q.includes("batter")
      ) {
        const latestBall = [...recentBalls]
          .reverse()
          .find(
            (ball) =>
              ball.innings === match.currentInnings &&
              ball.batsman
          );

        return latestBall
          ? `The latest recorded batsman is ${latestBall.batsman}.`
          : "This information is not available in the match data.";
      }

      if (
        q.includes("who is bowling") ||
        q.includes("bowler")
      ) {
        const latestBall = [...recentBalls]
          .reverse()
          .find(
            (ball) =>
              ball.innings === match.currentInnings &&
              ball.bowler
          );

        return latestBall
          ? `The latest recorded bowler is ${latestBall.bowler}.`
          : "This information is not available in the match data.";
      }

      if (q.includes("run rate")) {
        const runRate =
          currentStats.legalBalls > 0
            ? (
                currentStats.runs /
                (currentStats.legalBalls / 6)
              ).toFixed(2)
            : "0.00";

        return `The current run rate is ${runRate}.`;
      }

      return "This information is not available in the match data.";
    };

    // The model may paraphrase a database-computed answer, but it cannot supply
    // facts. Unsupported questions never reach the model.
    const verifiedAnswer = getFallbackAnswer(question.trim());
    let answer = verifiedAnswer;
    let source = "match-data-fallback";
    if (verifiedAnswer !== "This information is not available in the match data.") {
      try {
        answer = await answerMatchQuestion(question.trim(), matchContext, verifiedAnswer);
        source = "gemini-grounded";
      } catch (error) {
        console.error("Grounded Ask Match fallback:", error.message);
      }
    }

    return res.status(200).json({
      success: true,
      question: question.trim(),
      answer,
      source
    });
  } catch (error) {
    console.error("Ask Match Error:", error.message);

    return res.status(500).json({
      success: false,
      message: "Unable to answer your question right now"
    });
  }
};

module.exports = {
  askMatch
};
