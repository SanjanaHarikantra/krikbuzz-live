# Krikbuzz Live

Real-time cricket fan platform with live ball updates, over predictions, chat, and grounded AI. See [ARCHITECTURE.md](ARCHITECTURE.md) for the system diagram, data model, and design trade-offs.

## Features

| ID | Feature | Status |
|---|---|---|
| M1 | Signup/login with JWT and server-enforced fan/admin roles | Implemented |
| M2 | Admin fixture, squad, and match-state management | Implemented |
| M3 | Sequenced balls, legal-ball scoreboard, and WebSocket replay | Implemented |
| M4 | Over predictions, lock, scoring, and match/global leaderboards | Implemented; points appear after an over is scored |
| M5 | Fan chat, 5 messages per 10 seconds, AI moderation | Implemented |
| M6 | Non-blocking ball commentary and grounded Ask the Match | Implemented with fallback responses |
| M7 | Fan dashboard, match centre, admin page, and responsive layouts | Implemented; manual cross-device review remains |
| G1 | Redis pub/sub WebSocket fan-out | Optional implementation |
| G2 | AI innings summary with 3 highlights | Implemented with a data-based fallback |

## Stack

- Backend: Node.js, Express, MongoDB/Mongoose, JWT, WebSocket (`ws`)
- Frontend: React, Vite, Tailwind CSS
- AI: Google Gemini through `@google/genai`
- Optional multi-instance fan-out: Redis through `ioredis`

## Local setup

Requirements: Node.js, npm, and MongoDB. Start MongoDB first.

### Backend

```bash
cd backend
cp .env.example .env
npm install
npm run dev
```

Set `MONGO_URI` and a private `JWT_SECRET` in `backend/.env`. `GEMINI_API_KEY` enables Gemini features; commentary, summaries, and Ask the Match have fallbacks, while chat moderation fails closed if Gemini is unavailable. `REDIS_URL` is optional.

The backend listens at `http://localhost:5000`, creates the `demo` match if it does not exist, and starts its demo simulator. The WebSocket endpoint is `ws://localhost:5000/ws?matchId=demo&since=0`.

### Frontend

```bash
cd frontend
cp .env.example .env
npm install
npm run dev
```

The frontend runs at `http://localhost:5173`. Its env values are:

```env
VITE_API_URL=http://localhost:5000/api
VITE_WS_URL=ws://localhost:5000/ws
```

Vite embeds `VITE_*` values at build time. For Render, set `VITE_API_URL=https://krikbuzz-live-backend-5p91.onrender.com/api` and `VITE_WS_URL=wss://krikbuzz-live-backend-5p91.onrender.com/ws` on the Static Site before deploying. Use root directory `frontend`, build command `npm ci && npm run build`, publish directory `dist`, and a `/*` → `/index.html` Rewrite for React Router.

## Test logins

In local development (`NODE_ENV` is not `production`), the backend creates or refreshes this admin account on every startup:

- Admin email: `admin@krikbuzz.local`
- Admin password: `KrikbuzzAdmin123!`

Sign out of an existing account, sign in at `/login`, then open `/admin`. This known credential is for local development only. In production, configure `ADMIN_EMAIL` and `ADMIN_PASSWORD` in the backend service environment; production does not use the local defaults.

To change local admin credentials, put these values in `backend/.env` and restart the backend:

```env
ADMIN_EMAIL=admin@example.com
ADMIN_PASSWORD=choose-a-password-of-at-least-8-characters
ADMIN_NAME=Krikbuzz Admin
```

Signup always creates a fan. There is no default fan password; create a fan through `/register` with an email and password you choose.

## API contract

All HTTP paths are relative to `/api`. Protected routes use `Authorization: Bearer <token>`.

| Method and path | Request / response |
|---|---|
| `GET /api/health` | `{ "status": "ok" }` |
| `POST /api/auth/signup` | `{ email, password, name }` → `{ token, user }` |
| `POST /api/auth/login` | `{ email, password }` → `{ token, user }` |
| `POST /api/auth/login` | `{ email, password }` → `{ token, user }` |
| `GET /api/matches` | `{ success, count, matches }` |
| `GET /api/matches/:id/balls?since=<seq>` | `{ balls: [...] }`, with `seq` greater than the supplied value |
| `GET /api/matches/:id/scoreboard` | Current innings totals and legal-ball overs |
| `POST /api/matches/:id/predictions` | Auth required; `{ innings, over, bucket }`, bucket is `0-5`, `6-10`, or `11+` |
| `GET /api/matches/:id/leaderboard` | Scored predictions for one match |
| `POST /api/matches/:id/chat` | Auth required; `{ text }` |
| `POST /api/matches/:id/ask` | `{ question }` → `{ answer }` |
| `POST /api/matches/:id/simulate` | Admin only; simulates one delivery |

Additional routes include `GET /api/matches/:id/innings-summary`, `GET /api/matches/leaderboard`, `GET /api/matches/:id/chat`, `GET /api/matches/:id/predictions/mine` (auth), and admin-only `POST /api/admin/matches`, `PATCH /api/admin/matches/:id`, `DELETE /api/admin/matches/:id`, and `POST /api/admin/matches/:id/control`.

## WebSocket

Connect to `/ws?matchId=<id>&since=<seq>`. Each delivery is a JSON message with `type: "ball"` and its increasing integer `seq`. Stored balls after `since` are replayed in order, followed by live deliveries.

| Event | Purpose |
|---|---|
| `ball` | New or replayed delivery |
| `commentary` | Async commentary update for a delivery sequence |
| `chat` | New moderated chat message |
| `leaderboard` | Updated match leaderboard after prediction scoring |
| `innings_summary` | Innings summary and three highlights |
| `sync_complete` | Replay completion marker |

## Scoring rules

- Exact over-runs bucket: 10 points.
- Adjacent bucket: 3 points.
- Other bucket: 0 points.
- One prediction per user, match, innings, and over.
- Prediction locks as soon as a delivery for that over is stored.
- The leaderboard includes scored predictions; an over must finish before its points appear.

## AI usage log

- Provider/model: Google Gemini via `@google/genai`, model `gemini-3.5-flash-lite`. `GEMINI_API_KEY` is read only by the backend and is never sent to the browser.
- Ball commentary: Gemini receives stored delivery fields and produces one short line after the ball is persisted and broadcast. If generation fails, deterministic commentary is used.
- Ask the Match: The backend computes answers from stored match and ball aggregates. Gemini may paraphrase a verified answer only; names and numbers are checked. Unsupported questions return an unavailable-data answer, and provider/validation failures use the verified answer.
- Chat moderation: Gemini classifies a message before storage. Blocked messages return HTTP 422. If moderation is unavailable, the API returns HTTP 503 and does not save the message.
- Innings summaries: Gemini receives stored innings totals and highlights. Invalid output or provider failure produces a deterministic summary with three stored-data highlights.
- Simulation, scoring, prediction points, leaderboards, authentication, and authorization are application logic; they do not use AI.

## Verification log

- Backend: `cd backend && npm test` — 5 suites passed, 20 tests passed.
- Frontend: `cd frontend && npm run build` — passed.
- Deployed backend: `/api/health`, `/api/matches`, and one match's `/balls?since=0` were reachable and returned expected response fields during the local deployment check.
- A deployed frontend URL was not available during that check, so incognito/browser verification remains outstanding.
