
import { useEffect, useRef, useState } from "react";
import { MessageCircle, Send, RefreshCw } from "lucide-react";
import {
  getChatHistory,
  sendChatMessage,
} from "../services/api";

function ChatPanel({ matchId = "demo", liveMessages = [] }) {
  const [messages, setMessages] = useState([]);
  const [text, setText] = useState("");
  const [loading, setLoading] = useState(true);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState("");
  const listRef = useRef(null);

  const loadMessages = async () => {
    try {
      const response = await getChatHistory(matchId);
      setMessages(response.data.chats || []);
      setError("");
    } catch (err) {
      console.error("Chat history error:", err);
      setError(
        err.response?.data?.message || "Unable to load chat messages."
      );
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadMessages();
  }, [matchId]);

  useEffect(() => {
    if (!liveMessages.length) return;

    setMessages((previous) => {
      const merged = [...previous];

      for (const incoming of liveMessages) {
        const exists = merged.some(
          (item) =>
            item._id &&
            incoming._id &&
            String(item._id) === String(incoming._id)
        );

        if (!exists) {
          merged.push(incoming);
        }
      }

      return merged.slice(-100);
    });
  }, [liveMessages]);

  useEffect(() => {
    if (listRef.current) {
      listRef.current.scrollTop = listRef.current.scrollHeight;
    }
  }, [messages]);

  const handleSend = async (event) => {
    event.preventDefault();

    const message = text.trim();

    if (!message || sending) return;

    try {
      setSending(true);
      setError("");

      await sendChatMessage(matchId, message);

      setText("");
    } catch (err) {
      console.error("Send chat error:", err);

      const status = err.response?.status;
      const serverMessage = err.response?.data?.message;

      if (status === 422) {
        setError(serverMessage || "Message blocked by AI moderation.");
      } else if (status === 429) {
        setError(serverMessage || "Rate limit: 5 messages per 10 seconds.");
      } else {
        setError(
          serverMessage || "Unable to send message. Please log in first."
        );
      }
    } finally {
      setSending(false);
    }
  };

  return (
    <section
      id="chat"
      aria-labelledby="chat-heading"
      className="rounded-2xl border border-slate-800 bg-[#111d2e] p-5"
    >
      <div className="mb-5 flex items-center justify-between">
        <div className="flex items-center gap-3">
          <MessageCircle className="text-emerald-400" size={24} aria-hidden="true" />
          <div>
            <h2 id="chat-heading" className="text-lg font-bold">
              Fan Chat
            </h2>
            <p className="text-xs text-slate-400">
              Chat with other cricket fans.
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={loadMessages}
          className="rounded-lg p-2 text-slate-400 hover:bg-slate-800 hover:text-white focus:outline-none focus:ring-2 focus:ring-emerald-400"
          aria-label="Refresh chat"
        >
          <RefreshCw size={18} aria-hidden="true" />
        </button>
      </div>

      <div
        ref={listRef}
        role="log"
        aria-live="polite"
        aria-relevant="additions"
        className="mb-4 h-72 space-y-3 overflow-y-auto rounded-xl bg-slate-900/70 p-4"
      >
        {loading ? (
          <p className="text-sm text-slate-400">Loading messages...</p>
        ) : messages.length === 0 ? (
          <p className="text-center text-sm text-slate-500">
            No messages yet. Start the conversation!
          </p>
        ) : (
          messages.map((message, index) => (
            <div
              key={message._id || index}
              className="rounded-xl bg-[#172538] p-3"
            >
              <div className="mb-1 flex items-center justify-between gap-2">
                <span className="text-sm font-bold text-emerald-400">
                  {message.name ||
                    message.userId?.name ||
                    message.user?.name ||
                    "Fan"}
                </span>

                <time className="text-xs text-slate-500">
                  {message.createdAt
                    ? new Date(message.createdAt).toLocaleTimeString()
                    : ""}
                </time>
              </div>

              <p className="break-words text-sm text-slate-300">
                {message.text}
              </p>
            </div>
          ))
        )}
      </div>

      {error && (
        <p role="alert" className="mb-3 text-sm text-red-400">
          {error}
        </p>
      )}

      <form onSubmit={handleSend} className="flex gap-2">
        <label htmlFor="chat-input" className="sr-only">
          Chat message
        </label>
        <input
          id="chat-input"
          type="text"
          value={text}
          onChange={(event) => setText(event.target.value)}
          placeholder="Write a message..."
          maxLength={500}
          className="min-w-0 flex-1 rounded-xl border border-slate-700 bg-slate-900 px-4 py-3 text-sm text-white outline-none focus:border-emerald-400 focus:ring-2 focus:ring-emerald-400/40"
        />

        <button
          type="submit"
          disabled={sending || !text.trim()}
          className="flex items-center gap-2 rounded-xl bg-emerald-500 px-4 py-3 font-bold text-slate-950 hover:bg-emerald-400 focus:outline-none focus:ring-2 focus:ring-emerald-300 disabled:opacity-50"
        >
          <Send size={17} aria-hidden="true" />
          <span className="hidden sm:inline">
            {sending ? "Sending..." : "Send"}
          </span>
        </button>
      </form>
    </section>
  );
}

export default ChatPanel;
