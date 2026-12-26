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

### 3. Create an admin (optional)

Signup always creates a `fan`. Promote in MongoDB:

```js
db.users.updateOne(
  { email: "you@example.com" },
  { $set: { role: "admin" } }
)
```

Admin-only: `POST /api/matches/demo` creates the demo match; `POST /api/matches/demo/simulate` manually advances one delivery (both require an admin JWT).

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
