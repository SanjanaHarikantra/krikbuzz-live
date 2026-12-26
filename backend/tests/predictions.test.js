
const {
  getBucket,
  calculatePoints
} = require("../controllers/predictionScoringController");

describe("prediction buckets", () => {
  test("maps runs into buckets", () => {
    expect(getBucket(0)).toBe("0-5");
    expect(getBucket(5)).toBe("0-5");
    expect(getBucket(6)).toBe("6-10");
    expect(getBucket(10)).toBe("6-10");
    expect(getBucket(11)).toBe("11+");
  });
});

describe("prediction scoring", () => {
  test("awards 10 for exact bucket", () => {
    expect(calculatePoints("0-5", "0-5")).toBe(10);
    expect(calculatePoints("11+", "11+")).toBe(10);
  });

  test("awards 3 for adjacent bucket", () => {
    expect(calculatePoints("0-5", "6-10")).toBe(3);
    expect(calculatePoints("6-10", "11+")).toBe(3);
    expect(calculatePoints("11+", "6-10")).toBe(3);
  });

  test("awards 0 for non-adjacent bucket", () => {
    expect(calculatePoints("0-5", "11+")).toBe(0);
    expect(calculatePoints("11+", "0-5")).toBe(0);
  });
});
