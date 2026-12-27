# Architecture

Krikbuzz Live is a React/Vite client backed by an Express API. MongoDB is the durable store. WebSocket messages carry live events and replay stored deliveries after reconnect. Gemini is called only by backend services; Redis is optional for fan-out across backend instances.

## System diagram

```mermaid
flowchart LR
  Fan[Fan or admin browser]
  Static[Render Static Site or Vite]
  API[Express API]
  Auth[JWT auth and role middleware]
  DB[(MongoDB)]
  Sim[Match simulator and scoring]
  Hub[WebSocket hub]
  Redis[(Optional Redis pub/sub)]
  Gemini[Google Gemini API]

  Fan -->|HTTPS JSON; bearer token on protected requests| Static
  Static -->|REST /api| API
  Static <-->|WSS /ws| Hub
  API --> Auth
  Auth --> DB
  API <--> DB
  API --> Sim
  Sim <--> DB
  Sim --> Hub
  Hub -. optional cross-instance fan-out .-> Redis
  Redis -. pub/sub .-> Hub
  API -->|commentary, grounded answers, moderation, innings summaries| Gemini
```

## Request and event flows

1. Signup validates input, hashes the password with bcrypt, and creates a `fan`. Login returns a seven-day JWT and a public user object. Protected HTTP routes verify the bearer token and load the current user from MongoDB; admin actions check the current database role.
2. Match reads and writes use the Express API. Admin match CRUD and state controls are under `/api/admin/matches`. The manual delivery endpoint is `POST /api/matches/:id/simulate` and is admin-only.
3. The simulator stores each delivery before broadcasting it. `seq` is unique per match and is used for ordering and replay. Scoreboard totals count legal balls for overs and run rate. Prediction scoring runs when an over completes or an innings ends.
4. A WebSocket client supplies `matchId` and `since`. The hub queries stored deliveries where `seq > since`, sends them in sequence order, then sends queued live deliveries and switches to live fan-out.
5. AI commentary runs after the ball broadcast so provider latency does not block score updates. Ask the Match starts from database-computed answers. Chat is moderated before it is stored or broadcast.

## Data model

All records use Mongoose. Match-scoped collections store the string `matchId` used by HTTP and WebSocket paths.

| Model | Important fields | Purpose and constraints |
|---|---|---|
| `User` | `name`, normalized unique `email`, bcrypt `password`, `role` (`fan` or `admin`) | Login identity and server-enforced role. Password is excluded from normal queries. |
| `Match` | `matchId`, `teamA`, `teamB`, `venue`, `status`, `oversLimit`, `currentInnings`, `result`, `isDemo` | Fixture, squads, and lifecycle. `matchId` is unique. Status is upcoming, live, paused, or completed. |
| `Ball` | `matchId`, `seq`, `innings`, `over`, `ballInOver`, batter/bowler, runs, extras, wicket, legal-delivery flag, commentary | Durable delivery history and source for scoreboard and replay. Unique compound index on `{ matchId, seq }`. |
| `Prediction` | `matchId`, `userId`, `innings`, `over`, `bucket`, `points`, `isScored` | One prediction per user/match/innings/over, enforced by a unique compound index. |
| `Chat` | `matchId`, `userId`, display name, text | Moderated match chat with timestamps and 500-character text limit. |

## Trade-offs and limits

- MongoDB is the source of truth for deliveries and replay. The unique sequence index prevents duplicate sequence values, but sequence allocation is a read-then-write operation; running multiple independent simulators for the same match can race. Redis currently distributes WebSocket events and does not coordinate simulator ownership.
- The simulator is a demo engine with generated outcomes, not a licensed live-score feed. Its batter/strike state is in memory and resets on process restart; delivery records and score totals remain in MongoDB.
- Scoreboards are derived from ball records. Leaderboards are MongoDB aggregations and only include scored predictions, so points show after an over or innings is scored.
- The browser stores a JWT in local storage for this client implementation. The API still verifies each protected request and loads the user role from MongoDB.
- Gemini is an external dependency for moderation and generated text. Commentary and innings summaries have deterministic fallbacks. Chat fails closed with HTTP 503 when moderation is unavailable. Ask the Match uses a verified database answer as its fallback and rejects unsupported facts.
- The admin bootstrap creates local development credentials when `NODE_ENV` is not `production`. Production must provide `ADMIN_EMAIL` and `ADMIN_PASSWORD` through the deployment environment; environment values are not committed in `.env` files.
