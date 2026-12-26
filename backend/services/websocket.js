
const { WebSocketServer, WebSocket } = require("ws");
const Ball = require("../models/Ball");
const Match = require("../models/Match");

let wss;
let redisPub = null;
let redisSub = null;
let instanceId = `ws-${process.pid}-${Date.now()}`;

const CHANNEL = "krikbuzz:match-events";

const sendJson = (socket, payload) => {
  if (socket.readyState !== WebSocket.OPEN) return;
  socket.send(JSON.stringify(payload));
};

const deliverLocal = (payload) => {
  if (!wss || !payload?.matchId) return;

  wss.clients.forEach((socket) => {
    if (
      socket.readyState !== WebSocket.OPEN ||
      socket.matchId !== payload.matchId
    ) {
      return;
    }

    if (payload.type === "ball") {
      const ballData = payload.data;

      if (socket.isSyncing) {
        socket.pendingLive.push(ballData);
      } else {
        sendJson(socket, {
          type: "ball",
          ...ballData
        });
      }

      return;
    }

    sendJson(socket, payload);
  });
};

const publishOrLocal = (payload) => {
  // Always fan out to local sockets immediately
  deliverLocal(payload);

  if (!redisPub) return;

  // Other instances receive via Redis and skip messages they originated
  redisPub
    .publish(
      CHANNEL,
      JSON.stringify({
        origin: instanceId,
        ...payload
      })
    )
    .catch((error) => {
      console.error("Redis publish failed:", error.message);
    });
};

const setupRedisFanout = async () => {
  const redisUrl = process.env.REDIS_URL;

  if (!redisUrl) {
    console.log("Redis not configured — single-instance WebSocket hub");
    return;
  }

  try {
    const Redis = require("ioredis");

    redisPub = new Redis(redisUrl, {
      maxRetriesPerRequest: 3
    });

    redisSub = new Redis(redisUrl, {
      maxRetriesPerRequest: 3
    });

    await redisSub.subscribe(CHANNEL);

    redisSub.on("message", (channel, message) => {
      if (channel !== CHANNEL) return;

      try {
        const payload = JSON.parse(message);

        if (payload.origin === instanceId) return;

        const { origin, ...event } = payload;
        deliverLocal(event);
      } catch (error) {
        console.error("Redis message parse error:", error.message);
      }
    });

    console.log("Redis pub/sub connected for multi-instance WebSocket fan-out");
  } catch (error) {
    console.error(
      "Redis setup failed — falling back to local fan-out:",
      error.message
    );
    redisPub = null;
    redisSub = null;
  }
};

const setupWebSocketServer = (server) => {
  wss = new WebSocketServer({
    server,
    path: "/ws"
  });

  setupRedisFanout();

  wss.on("connection", async (socket, req) => {
    try {
      const url = new URL(req.url, `http://${req.headers.host}`);

      const matchId = url.searchParams.get("matchId");
      const sinceValue = Number(url.searchParams.get("since") || 0);

      if (
        !matchId ||
        !Number.isSafeInteger(sinceValue) ||
        sinceValue < 0
      ) {
        socket.close(1008, "Invalid matchId or sequence");
        return;
      }

      const match = await Match.findOne({ matchId });

      if (!match) {
        socket.close(1008, "Match not found");
        return;
      }

      socket.matchId = matchId;
      socket.isSyncing = true;
      socket.pendingLive = [];

      const missedBalls = await Ball.find({
        matchId,
        seq: { $gt: sinceValue }
      })
        .sort({ seq: 1 })
        .lean();

      let lastSent = sinceValue;

      const sendBall = (ball) => {
        sendJson(socket, {
          type: "ball",
          ...ball
        });
        lastSent = ball.seq;
      };

      for (const ball of missedBalls) {
        sendBall(ball);
      }

      const pending = socket.pendingLive.sort(
        (a, b) => a.seq - b.seq
      );

      for (const ball of pending) {
        if (ball.seq > lastSent) {
          sendBall(ball);
        }
      }

      socket.pendingLive = [];
      socket.isSyncing = false;

      sendJson(socket, {
        type: "sync_complete",
        matchId,
        lastSeq: lastSent
      });

      console.log(`Fan connected to match: ${matchId}`);
    } catch (error) {
      console.error("WebSocket Error:", error.message);

      if (socket.readyState === WebSocket.OPEN) {
        socket.close(1011, "WebSocket synchronization failed");
      }
    }
  });

  console.log("WebSocket server initialized");
};

const toPlain = (doc) =>
  typeof doc?.toObject === "function" ? doc.toObject() : doc;

const broadcastBall = (ball) => {
  const ballData = toPlain(ball);

  publishOrLocal({
    type: "ball",
    matchId: ballData.matchId,
    data: ballData
  });
};

const broadcastCommentary = (ball) => {
  const ballData = toPlain(ball);

  publishOrLocal({
    type: "commentary",
    matchId: ballData.matchId,
    seq: ballData.seq,
    commentary: ballData.commentary
  });
};

const broadcastChat = (chat) => {
  const chatData = toPlain(chat);

  publishOrLocal({
    type: "chat",
    matchId: chatData.matchId,
    chat: chatData
  });
};

const broadcastLeaderboard = ({ matchId, leaderboard }) => {
  publishOrLocal({
    type: "leaderboard",
    matchId,
    leaderboard
  });
};

const broadcastInningsSummary = (payload) => {
  publishOrLocal({
    type: "innings_summary",
    matchId: payload.matchId,
    innings: payload.innings,
    summary: payload.summary,
    score: payload.score
  });
};

module.exports = {
  setupWebSocketServer,
  broadcastBall,
  broadcastChat,
  broadcastCommentary,
  broadcastLeaderboard,
  broadcastInningsSummary
};
