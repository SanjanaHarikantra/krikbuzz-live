
const createRateLimiter = ({
  limit = 5,
  windowMs = 10000
} = {}) => {
  const tracker = new Map();

  const check = (userId) => {
    const now = Date.now();
    const key = String(userId);
    const timestamps = tracker.get(key) || [];

    const recent = timestamps.filter(
      (timestamp) => now - timestamp < windowMs
    );

    if (recent.length >= limit) {
      tracker.set(key, recent);
      return false;
    }

    recent.push(now);
    tracker.set(key, recent);
    return true;
  };

  const reset = () => tracker.clear();

  return { check, reset };
};

module.exports = {
  createRateLimiter
};
