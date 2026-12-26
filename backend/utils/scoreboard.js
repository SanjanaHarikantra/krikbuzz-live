
/**
 * Compute scoreboard from sequenced deliveries.
 * Overs and run rate use legal balls only.
 */
const computeScoreboard = (balls = []) => {
  let runs = 0;
  let wickets = 0;
  let legalBalls = 0;

  for (const ball of balls) {
    runs += Number(ball.totalRuns) || 0;

    if (ball.isWicket) wickets += 1;
    if (ball.isLegalDelivery) legalBalls += 1;
  }

  const overs = `${Math.floor(legalBalls / 6)}.${legalBalls % 6}`;
  const runRate =
    legalBalls > 0
      ? Number((runs / (legalBalls / 6)).toFixed(2))
      : 0;

  return {
    runs,
    wickets,
    overs,
    legalBalls,
    runRate
  };
};

/** Next over that has not started (for predictions). */
const nextPredictableOver = (legalBalls = 0) =>
  Math.ceil(Math.max(0, legalBalls) / 6);

module.exports = {
  computeScoreboard,
  nextPredictableOver
};
