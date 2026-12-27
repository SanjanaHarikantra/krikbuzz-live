jest.mock('../models/User', () => ({ findOne: jest.fn(), findById: jest.fn(), create: jest.fn() }));
jest.mock('bcryptjs', () => ({ hash: jest.fn(), compare: jest.fn() }));
jest.mock('jsonwebtoken', () => ({ sign: jest.fn(), verify: jest.fn() }));

const User = require('../models/User');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const { signup, login } = require('../controllers/authController');
const { protect } = require('../middleware/authMiddleware');

const invoke = async (handler, body) => {
  const res = {
    statusCode: 200,
    payload: null,
    status(code) { this.statusCode = code; return this; },
    json(payload) { this.payload = payload; return this; }
  };
  await handler({ body }, res);
  return res;
};

beforeEach(() => {
  jest.clearAllMocks();
  process.env.JWT_SECRET = 'test-secret';
  jwt.sign.mockReturnValue('test-token');
});

test('signup creates a fan and returns a bearer token', async () => {
  bcrypt.hash.mockResolvedValue('hashed-password');
  User.findOne.mockResolvedValue(null);
  User.create.mockResolvedValue({ _id: 'user-1', name: 'A Fan', email: 'fan@example.com', role: 'fan' });
  const response = await invoke(signup, { name: ' A Fan ', email: 'FAN@example.com ', password: 'long-password' });
  expect(response.statusCode).toBe(201);
  expect(response.payload.token).toBe('test-token');
  expect(response.payload.user.role).toBe('fan');
  expect(User.create).toHaveBeenCalledWith(expect.objectContaining({ email: 'fan@example.com', role: 'fan' }));
});

test('signup rejects malformed input without querying MongoDB', async () => {
  const response = await invoke(signup, { name: 12, email: 'not-an-email', password: 'short' });
  expect(response.statusCode).toBe(400);
  expect(User.findOne).not.toHaveBeenCalled();
});

test('login returns a token only for a matching password', async () => {
  const user = { _id: 'user-1', name: 'A Fan', email: 'fan@example.com', role: 'fan', password: 'hashed-password' };
  User.findOne.mockReturnValue({ select: jest.fn().mockResolvedValue(user) });
  bcrypt.compare.mockResolvedValue(true);
  const response = await invoke(login, { email: 'FAN@example.com', password: 'long-password' });
  expect(response.statusCode).toBe(200);
  expect(response.payload.token).toBe('test-token');
  expect(response.payload.user.email).toBe('fan@example.com');
  expect(response.payload.user.password).toBeUndefined();
});

test('login rejects invalid credentials', async () => {
  User.findOne.mockReturnValue({ select: jest.fn().mockResolvedValue(null) });
  const response = await invoke(login, { email: 'fan@example.com', password: 'wrong-password' });
  expect(response.statusCode).toBe(401);
  expect(response.payload.token).toBeUndefined();
});

test('protect attaches the current database user for a valid bearer token', async () => {
  const user = { _id: 'user-1', role: 'fan' };
  jwt.verify.mockReturnValue({ id: 'user-1', role: 'admin' });
  User.findById.mockResolvedValue(user);
  const req = { headers: { authorization: 'Bearer test-token' } };
  const res = { status: jest.fn().mockReturnThis(), json: jest.fn() };
  const next = jest.fn();
  await protect(req, res, next);
  expect(req.user).toBe(user);
  expect(next).toHaveBeenCalledTimes(1);
  expect(req.user.role).toBe('fan');
});

test('protect rejects expired or malformed bearer tokens', async () => {
  jwt.verify.mockImplementation(() => { throw new Error('expired'); });
  const req = { headers: { authorization: 'Bearer expired-token' } };
  const res = { status: jest.fn().mockReturnThis(), json: jest.fn() };
  const next = jest.fn();
  await protect(req, res, next);
  expect(res.status).toHaveBeenCalledWith(401);
  expect(next).not.toHaveBeenCalled();
});

