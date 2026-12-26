
const { authorizeRoles } = require("../middleware/authMiddleware");

const mockRes = () => {
  const res = {};
  res.status = jest.fn().mockReturnValue(res);
  res.json = jest.fn().mockReturnValue(res);
  return res;
};

describe("authorizeRoles", () => {
  test("allows matching role", () => {
    const middleware = authorizeRoles("admin");
    const req = { user: { role: "admin" } };
    const res = mockRes();
    const next = jest.fn();

    middleware(req, res, next);

    expect(next).toHaveBeenCalled();
    expect(res.status).not.toHaveBeenCalled();
  });

  test("blocks fan from admin route", () => {
    const middleware = authorizeRoles("admin");
    const req = { user: { role: "fan" } };
    const res = mockRes();
    const next = jest.fn();

    middleware(req, res, next);

    expect(next).not.toHaveBeenCalled();
    expect(res.status).toHaveBeenCalledWith(403);
  });
});
