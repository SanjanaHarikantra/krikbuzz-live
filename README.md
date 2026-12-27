# Krikbuzz Live

Real-time cricket fan platform: live ball feed, predictions, chat, and grounded AI.

## Features

| ID | Requirement | Status |
|----|-------------|--------|
| M1 | Auth + fan/admin roles (server-enforced) | Done |
| M2 | Sequenced balls + scoreboard (legal balls only) | Done |
| M3 | WebSocket fan-out + reconnect replay by `since` seq | Done |
| M4 | Over predictions, lock, scoring, leaderboard | Done |
| M5 | Fan chat, 5/10s rate limit, AI moderation → 422 | Done |
| M6 | Per-ball AI commentary (non-blocking) + Ask the Match | Done |
| M7 | Responsive UI, loading/empty/error, a11y basics | Done |
| G1 | Redis pub/sub multi-instance WebSocket hub | Done (optional) |
| G2 | AI innings summary with 3 highlights | Done |

## Stack

- **Backend:** Node.js, Express, MongoDB, WebSocket (`ws`), Gemini AI, optional Redis (`ioredis`)
- **Frontend:** React + Vite + Tailwind CSS

## Setup

### 1. Backend

```bash
cd backend
cp .env.example .env
# Edit .env with MONGO_URI, JWT_SECRET, GEMINI_API_KEY
# Optional: REDIS_URL=redis://localhost:6379
npm install
npm run dev
```

Server: `http://localhost:5000`  
WebSocket: `ws://localhost:5000/ws?matchId=demo&since=0`

A demo match (`matchId=demo`) is auto-created on startup and the ball simulator starts automatically. It emits a delivery at least every three seconds and starts a fresh innings cycle after the second innings.

### 2. Frontend

```bash
cd frontend
npm install
npm run dev
```

App: `http://localhost:5173`

Optional env:

```bash
# frontend/.env
VITE_WS_URL=ws://localhost:5000/ws
```

### 3. Sign in as admin

When `NODE_ENV` is not `production`, the backend creates or refreshes this admin account every time it starts:

- **Email:** `admin@krikbuzz.local`
- **Password:** `KrikbuzzAdmin123!`

To use it:

1. Start MongoDB.
2. Restart the backend from the `backend` directory with `npm run dev`. Wait for the `Admin account ready for admin@krikbuzz.local` startup message.
3. In the frontend, log out of any existing fan account.
4. Sign in at `http://localhost:5173/login` with the email and password above.
5. Open `http://localhost:5173/admin` to add, update, start, pause, resume, simulate, or delete matches.

If the admin page says you are viewing as a fan, you are still signed in with a fan session. Log out and sign in with the admin email above. Public signup always creates a `fan` account.

To use different local credentials, put these values in `backend/.env` before restarting the backend:

```env
ADMIN_EMAIL=admin@example.com
ADMIN_PASSWORD=choose-a-password-of-at-least-8-characters
ADMIN_NAME=Krikbuzz Admin
```

The backend creates or refreshes the configured admin account at startup, including its password. Keep these credentials private.

Production does not use the local defaults. Set a unique `ADMIN_EMAIL` and `ADMIN_PASSWORD` in the production environment, or promote an existing user in MongoDB:

```js
db.users.updateOne(
  { email: "you@example.com" },
  { $set: { role: "admin" } }
)
```

Admin API routes require an admin JWT. Match management is available at `/api/admin/matches`; the web interface is `/admin`.

## API overview

### Auth
- `POST /api/auth/signup` `{ name, email, password }` → fan
- `POST /api/auth/login` `{ email, password }`

### Matches
- `GET /api/matches`
- `GET /api/matches/:id/balls?since=0`
- `GET /api/matches/:id/scoreboard`
- `GET /api/matches/:id/innings-summary`
- `POST /api/matches/:id/predictions` (auth) `{ innings, over, bucket }` — buckets: `0-5` \| `6-10` \| `11+`
- `GET /api/matches/:id/leaderboard`
- `GET /api/matches/:id/chat`
- `POST /api/matches/:id/chat` (auth) `{ text }`
- `POST /api/matches/:id/ask` `{ question }`

### WebSocket events

Client connects with `matchId` + `since` (last seen seq). Missed balls are replayed in order before live ones.

| type | purpose |
|------|---------|
| `ball` | New delivery |
| `commentary` | AI line for a seq (async) |
| `chat` | Fan chat message |
| `leaderboard` | Updated points |
| `innings_summary` | AI summary + 3 highlights |
| `sync_complete` | Replay finished |

## Multi-instance (G1)

Run two API processes with the same `REDIS_URL`:

```bash
REDIS_URL=redis://localhost:6379 PORT=5000 npm start
REDIS_URL=redis://localhost:6379 PORT=5001 npm start
```

Balls published on one instance fan out to WebSocket clients on both via Redis pub/sub.

## Tests

```bash
cd backend
npm test
```

Covers scoreboard math, prediction scoring, chat rate limit, and role middleware.

## Scoring rules (M4)

- Exact bucket: **10** points  
- Adjacent bucket: **3** points  
- Otherwise: **0**  
- One prediction per fan per over (unique index)  
- Locked once a legal ball exists for that over  

## Notes

- AI commentary is generated after the ball is stored and broadcast — it never blocks the live feed.
- Ask the Match answers from stored aggregates (including top scorers) and refuses inventing data.
- Chat abuse is blocked with **HTTP 422**.
