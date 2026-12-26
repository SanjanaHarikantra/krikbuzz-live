
const { createRateLimiter } = require("../utils/rateLimit");

describe("chat rate limiter", () => {
  test("allows 5 messages within 10 seconds", () => {
    const limiter = createRateLimiter({ limit: 5, windowMs: 10000 });

    expect(limiter.check("u1")).toBe(true);
    expect(limiter.check("u1")).toBe(true);
    expect(limiter.check("u1")).toBe(true);
    expect(limiter.check("u1")).toBe(true);
    expect(limiter.check("u1")).toBe(true);
    expect(limiter.check("u1")).toBe(false);
  });

  test("tracks users independently", () => {
    const limiter = createRateLimiter({ limit: 2, windowMs: 10000 });

    expect(limiter.check("a")).toBe(true);
    expect(limiter.check("a")).toBe(true);
    expect(limiter.check("a")).toBe(false);
    expect(limiter.check("b")).toBe(true);
  });
});
