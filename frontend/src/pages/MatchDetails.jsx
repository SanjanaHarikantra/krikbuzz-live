import { useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { ArrowLeft, Radio } from "lucide-react";
import Navbar from "../components/Navbar";
import PredictionPanel from "../components/PredictionPanel";
import ChatPanel from "../components/ChatPanel";
import AskMatch from "../components/AskMatch";
import { getBalls, getInningsSummary, getMatches, getScoreboard } from "../services/api";
import { connectMatchSocket } from "../services/websocket";

export default function MatchDetails() {
  const { matchId } = useParams();
  const [match, setMatch] = useState(null);
  const [score, setScore] = useState(null);
  const [balls, setBalls] = useState([]);
  const [inningsSummary, setInningsSummary] = useState(null);
  const [liveMessages, setLiveMessages] = useState([]);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;
    let socket;
    let timer;
    let seq = 0;
    const load = async () => {
      try {
        const [matchesResponse, scoreResponse, ballsResponse, inningsResponse] = await Promise.all([getMatches(), getScoreboard(matchId), getBalls(matchId), getInningsSummary(matchId)]);
        if (!active) return;
        const currentBalls = ballsResponse.data.balls || [];
        seq = currentBalls.reduce((max, ball) => Math.max(max, ball.seq || 0), 0);
        setMatch((matchesResponse.data.matches || []).find((item) => item.matchId === matchId) || null);
        setScore(scoreResponse.data);
        setBalls(currentBalls);
        setInningsSummary(inningsResponse.data);
        const connect = () => {
          socket = connectMatchSocket({ matchId, since: seq,
            onBall: (ball) => { if (!active || ball.seq <= seq) return; seq = ball.seq; setBalls((current) => [...current, ball].slice(-100)); Promise.all([getScoreboard(matchId), getInningsSummary(matchId)]).then(([scoreResult, inningsResult]) => { if (active) { setScore(scoreResult.data); setInningsSummary(inningsResult.data); } }).catch(() => {}); },
            onCommentary: (item) => { if (active) setBalls((current) => current.map((ball) => ball.seq === item.seq ? { ...ball, commentary: item.commentary } : ball)); },
            onChat: (message) => { if (active) setLiveMessages((current) => [...current, message].slice(-50)); },
            onError: () => setError("Live connection interrupted. Reconnecting…")
          });
          socket.onclose = () => { if (active) timer = window.setTimeout(connect, 2500); };
        };
        connect();
      } catch (err) { if (active) setError(err.response?.data?.message || "Could not load this match."); }
    };
    load();
    return () => { active = false; window.clearTimeout(timer); if (socket) { socket.onclose = null; socket.close(); } };
  }, [matchId]);

  return <div className="min-h-screen bg-[#080f1c] text-white"><Navbar /><main className="mx-auto max-w-5xl p-4 md:p-8"><Link to="/" className="mb-5 inline-flex items-center gap-2 text-sm text-slate-400 hover:text-white"><ArrowLeft size={16}/> Back to dashboard</Link>{error && <p role="alert" className="mb-4 text-sm text-amber-300">{error}</p>}
    <section className="rounded-2xl border border-slate-800 bg-[#111d2e] p-6 md:p-8"><div className="flex items-center gap-2 text-xs font-bold uppercase tracking-widest text-emerald-400"><Radio size={15}/> {match?.status || "Loading match"}</div><h1 className="mt-3 text-3xl font-extrabold">{match ? `${match.teamA.name} vs ${match.teamB.name}` : matchId}</h1><p className="mt-1 text-sm text-slate-400">{match?.venue || "Match centre"} · Innings {score?.innings || "—"}</p><p className="mt-6 font-display text-6xl text-lime-300">{score ? `${score.runs}/${score.wickets}` : "—/—"}</p><p className="mt-2 text-sm text-slate-400">{score?.overs || "0.0"} overs · Run rate {score?.runRate ?? "—"}</p>{score?.target && <p className="mt-2 text-sm text-lime-300">Target {score.target} · {score.runsNeeded} needed from {score.ballsRemaining} balls</p>}{match?.result && <p className="mt-3 font-semibold text-emerald-300">{match.result}</p>}</section>
    {inningsSummary?.innings?.length > 0 && <section className="mt-6 grid gap-3 sm:grid-cols-2" aria-label="Innings scores">{inningsSummary.innings.map((innings) => <article key={innings.innings} className="rounded-xl border border-slate-800 bg-[#111d2e] p-4"><p className="text-xs uppercase tracking-widest text-slate-500">Innings {innings.innings}</p><p className="mt-2 text-xl font-bold">{innings.runs}/{innings.wickets}</p><p className="text-sm text-slate-400">{innings.overs} overs</p></article>)}</section>}
    <section className="mt-6 rounded-2xl border border-slate-800 bg-[#111d2e] p-5"><h2 className="mb-4 text-xl font-bold">Ball-by-ball</h2>{balls.length === 0 ? <p className="text-sm text-slate-400">No deliveries recorded yet.</p> : <ol className="space-y-3">{[...balls].reverse().map((ball) => <li key={ball.seq} className="flex gap-3 rounded-xl bg-slate-900 p-4"><span className="grid h-9 w-9 shrink-0 place-items-center rounded-lg bg-emerald-500/10 font-bold text-emerald-300">{ball.totalRuns}</span><div><p className="text-sm font-semibold">{ball.over}.{ball.ballInOver} · {ball.isWicket ? "Wicket" : `${ball.totalRuns} runs`}</p><p className="mt-1 text-sm text-slate-400">{ball.commentary || `${ball.batsman} · ${ball.bowler}`}</p></div></li>)}</ol>}</section>
    {match && <section className="mt-6 grid gap-4 xl:grid-cols-2"><PredictionPanel matchId={matchId} innings={score?.innings || match.currentInnings || 1} over={Math.floor((score?.legalBalls || 0) / 6)} locked={match.status !== "live" || balls.some((ball) => ball.innings === (score?.innings || match.currentInnings) && ball.over === Math.floor((score?.legalBalls || 0) / 6))}/><ChatPanel matchId={matchId} liveMessages={liveMessages}/></section>}
    {match && <section className="mt-6"><AskMatch matchId={matchId}/></section>}
  </main></div>;
}
