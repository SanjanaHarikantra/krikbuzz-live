
const {
  computeScoreboard,
  nextPredictableOver
} = require("../utils/scoreboard");

describe("computeScoreboard", () => {
  test("starts at zero", () => {
    expect(computeScoreboard([])).toEqual({
      runs: 0,
      wickets: 0,
      overs: "0.0",
      legalBalls: 0,
      runRate: 0
    });
  });

  test("counts legal balls only for overs", () => {
    const balls = [
      { totalRuns: 1, isWicket: false, isLegalDelivery: true },
      { totalRuns: 1, isWicket: false, isLegalDelivery: false },
      { totalRuns: 4, isWicket: false, isLegalDelivery: true },
      { totalRuns: 0, isWicket: true, isLegalDelivery: true }
    ];

    const board = computeScoreboard(balls);

    expect(board.runs).toBe(6);
    expect(board.wickets).toBe(1);
    expect(board.legalBalls).toBe(3);
    expect(board.overs).toBe("0.3");
  });

  test("formats completed overs correctly", () => {
    const balls = Array.from({ length: 6 }, () => ({
      totalRuns: 1,
      isWicket: false,
      isLegalDelivery: true
    }));

    const board = computeScoreboard(balls);

    expect(board.overs).toBe("1.0");
    expect(board.runRate).toBe(6);
  });
});

describe("nextPredictableOver", () => {
  test("predicts over 0 at start", () => {
    expect(nextPredictableOver(0)).toBe(0);
  });

  test("moves to next over while current is in progress", () => {
    expect(nextPredictableOver(3)).toBe(1);
  });

  test("opens the next over after six legal balls", () => {
    expect(nextPredictableOver(6)).toBe(1);
  });
});
