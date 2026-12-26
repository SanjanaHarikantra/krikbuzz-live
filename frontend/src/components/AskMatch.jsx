
import { useState } from "react";
import { Sparkles, Send, Bot, User, Loader2 } from "lucide-react";
import { askMatch } from "../services/api";

function AskMatch({ matchId = "demo" }) {
  const [question, setQuestion] = useState("");
  const [answer, setAnswer] = useState("");
  const [history, setHistory] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const handleAsk = async (event) => {
    event.preventDefault();

    const userQuestion = question.trim();

    if (!userQuestion || loading) return;

    setHistory((previous) => [
      ...previous,
      { role: "user", text: userQuestion },
    ]);

    setQuestion("");
    setLoading(true);
    setError("");
    setAnswer("");

    try {
      const response = await askMatch(matchId, userQuestion);

      const aiAnswer =
        response.data.answer || "I couldn't generate an answer.";

      setAnswer(aiAnswer);

      setHistory((previous) => [
        ...previous,
        { role: "assistant", text: aiAnswer },
      ]);
    } catch (err) {
      console.error("Ask Match error:", err);

      setError(
        err.response?.data?.message ||
          "Unable to get an answer. Please try again."
      );
    } finally {
      setLoading(false);
    }
  };

  const suggestions = [
    "What is the current score?",
    "Who is the top scorer?",
    "What is the current run rate?",
  ];

  return (
    <div
      id="ask-ai"
      className="rounded-2xl border border-slate-800 bg-[#111d2e] p-5"
    >
      <div className="mb-5 flex items-center gap-3">
        <div className="rounded-xl bg-emerald-500/10 p-3">
          <Sparkles className="text-emerald-400" size={24} />
        </div>

        <div>
          <h2 className="text-lg font-bold">Ask the Match AI</h2>
          <p className="text-xs text-slate-400">
            Get insights about the match using AI.
          </p>
        </div>
      </div>

      <div className="mb-5 flex flex-wrap gap-2">
        {suggestions.map((item) => (
          <button
            key={item}
            type="button"
            onClick={() => setQuestion(item)}
            className="rounded-full border border-slate-700 px-3 py-2 text-xs text-slate-300 transition hover:border-emerald-400 hover:text-emerald-400"
          >
            {item}
          </button>
        ))}
      </div>

      <div className="mb-4 max-h-80 min-h-24 space-y-4 overflow-y-auto rounded-xl bg-slate-900/70 p-4">
        {history.length === 0 && (
          <div className="py-5 text-center">
            <Bot className="mx-auto mb-3 text-emerald-400" size={30} />

            <p className="text-sm text-slate-400">
              Ask me anything about the current cricket match.
            </p>
          </div>
        )}

        {history.map((item, index) => (
          <div
            key={index}
            className={`flex gap-3 ${
              item.role === "user" ? "justify-end" : "justify-start"
            }`}
          >
            {item.role === "assistant" && (
              <Bot className="shrink-0 text-emerald-400" size={20} />
            )}

            <div
              className={`max-w-[85%] rounded-xl p-3 text-sm ${
                item.role === "user"
                  ? "bg-emerald-500 text-slate-950"
                  : "bg-[#172538] text-slate-200"
              }`}
            >
              {item.text}
            </div>

            {item.role === "user" && (
              <User className="shrink-0 text-slate-400" size={20} />
            )}
          </div>
        ))}

        {loading && (
          <div className="flex items-center gap-2 text-sm text-slate-400">
            <Loader2 className="animate-spin" size={18} />
            Analyzing match data...
          </div>
        )}
      </div>

      {error && (
        <p className="mb-3 text-sm text-red-400">{error}</p>
      )}

      <form onSubmit={handleAsk} className="flex gap-2">
        <label htmlFor="ask-match-input" className="sr-only">
          Ask a question about the match
        </label>
        <input
          id="ask-match-input"
          type="text"
          value={question}
          onChange={(event) => setQuestion(event.target.value)}
          placeholder="Ask about the match..."
          className="min-w-0 flex-1 rounded-xl border border-slate-700 bg-slate-900 px-4 py-3 text-sm text-white outline-none focus:border-emerald-400 focus:ring-2 focus:ring-emerald-400/40"
        />

        <button
          type="submit"
          disabled={loading || !question.trim()}
          className="flex items-center gap-2 rounded-xl bg-emerald-500 px-4 py-3 font-bold text-slate-950 transition hover:bg-emerald-400 focus:outline-none focus:ring-2 focus:ring-emerald-300 disabled:opacity-50"
        >
          <Send size={17} />
          <span className="hidden sm:inline">Ask</span>
        </button>
      </form>
    </div>
  );
}

export default AskMatch;
