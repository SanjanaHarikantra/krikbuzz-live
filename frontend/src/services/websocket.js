
const WS_URL =
  import.meta.env.VITE_WS_URL || "ws://localhost:5000/ws";

export const connectMatchSocket = ({
  matchId = "demo",
  since = 0,
  onBall,
  onCommentary,
  onChat,
  onLeaderboard,
  onInningsSummary,
  onSyncComplete,
  onConnect,
  onError,
}) => {
  const socket = new WebSocket(
    `${WS_URL}?matchId=${encodeURIComponent(matchId)}&since=${since}`
  );

  socket.onopen = () => {
    onConnect?.();
  };

  socket.onmessage = (event) => {
    try {
      const message = JSON.parse(event.data);

      switch (message.type) {
        case "ball":
          onBall?.(message);
          break;
        case "commentary":
          onCommentary?.(message);
          break;
        case "chat":
          onChat?.(message.chat || message);
          break;
        case "leaderboard":
          onLeaderboard?.(message.leaderboard || []);
          break;
        case "innings_summary":
          onInningsSummary?.(message);
          break;
        case "sync_complete":
          onSyncComplete?.(message);
          break;
        default:
          break;
      }
    } catch (error) {
      console.error("WebSocket message error:", error);
    }
  };

  socket.onerror = (error) => {
    console.error("WebSocket connection error:", error);
    onError?.(error);
  };

  return socket;
};
