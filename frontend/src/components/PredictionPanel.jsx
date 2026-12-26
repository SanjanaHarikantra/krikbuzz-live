
import { useState } from "react";
import { Target, CheckCircle, AlertCircle, Lock } from "lucide-react";
import { submitPrediction } from "../services/api";

function PredictionPanel({
  matchId = "demo",
  innings = 1,
  over = 0,
  locked = false,
}) {
  const [bucket, setBucket] = useState("");
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState("");
  const [success, setSuccess] = useState(false);

  const handlePrediction = async () => {
    if (locked) {
      setMessage("Predictions are locked until the next over starts.");
      setSuccess(false);
      return;
    }

    if (!bucket) {
      setMessage("Please select a prediction first.");
      setSuccess(false);
      return;
    }

    try {
      setLoading(true);
      setMessage("");

      await submitPrediction(matchId, {
        innings,
        over,
        bucket,
      });

      setMessage("Your prediction was submitted successfully!");
      setSuccess(true);
      setBucket("");
    } catch (error) {
      setSuccess(false);
      setMessage(
        error.response?.data?.message ||
          "Unable to submit prediction. Please check your login."
      );
    } finally {
      setLoading(false);
    }
  };

  return (
    <section
      id="predictions"
      aria-labelledby="predictions-heading"
      className="rounded-2xl border border-slate-800 bg-[#111d2e] p-5"
    >
      <div className="mb-5 flex items-center gap-3">
        <Target className="text-emerald-400" size={24} aria-hidden="true" />
        <div>
          <h2 id="predictions-heading" className="text-lg font-bold">
            Over Prediction
          </h2>
          <p className="text-xs text-slate-400">
            Predict runs for over {over} (innings {innings}).
          </p>
        </div>
      </div>

      {locked ? (
        <div className="mb-4 flex items-center gap-2 rounded-xl border border-amber-500/30 bg-amber-500/10 p-3 text-sm text-amber-300">
          <Lock size={16} aria-hidden="true" />
          Predictions locked — this over has already started.
        </div>
      ) : (
        <p className="mb-4 text-sm text-slate-400">
          Choose a runs bucket before the over begins. Locked once the first
          legal ball is bowled.
        </p>
      )}

      <div
        role="group"
        aria-label="Runs bucket"
        className="grid grid-cols-3 gap-3"
      >
        {["0-5", "6-10", "11+"].map((option) => (
          <button
            key={option}
            type="button"
            disabled={locked}
            aria-pressed={bucket === option}
            onClick={() => setBucket(option)}
            className={`rounded-xl border p-4 text-center font-bold transition focus:outline-none focus:ring-2 focus:ring-emerald-400 ${
              bucket === option
                ? "border-emerald-400 bg-emerald-500/15 text-emerald-400"
                : "border-slate-700 bg-slate-900 text-slate-300 hover:border-emerald-400"
            } disabled:cursor-not-allowed disabled:opacity-50`}
          >
            {option}
          </button>
        ))}
      </div>

      <button
        type="button"
        onClick={handlePrediction}
        disabled={loading || locked}
        className="mt-5 w-full rounded-xl bg-emerald-500 py-3 font-bold text-slate-950 transition hover:bg-emerald-400 focus:outline-none focus:ring-2 focus:ring-emerald-300 disabled:opacity-50"
      >
        {loading ? "Submitting..." : "Submit Prediction"}
      </button>

      {message && (
        <div
          role={success ? "status" : "alert"}
          className="mt-4 flex items-start gap-2 text-sm"
        >
          {success ? (
            <CheckCircle className="text-emerald-400" size={18} aria-hidden="true" />
          ) : (
            <AlertCircle className="text-red-400" size={18} aria-hidden="true" />
          )}

          <p className={success ? "text-emerald-400" : "text-red-400"}>
            {message}
          </p>
        </div>
      )}
    </section>
  );
}

export default PredictionPanel;
