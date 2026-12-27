
import { useEffect, useState } from "react";
import { Link } from "react-router-dom";

import {
  getScoreboard,
  getBalls,
  getLeaderboard,
  getGlobalLeaderboard,
  getMatches,
} from "../services/api";

import { connectMatchSocket } from "../services/websocket";

import Navbar from "../components/Navbar";
import Sidebar from "../components/Sidebar";
import MatchCard from "../components/MatchCard";
import PredictionPanel from "../components/PredictionPanel";
import ChatPanel from "../components/ChatPanel";
import AskMatch from "../components/AskMatch";
import { useAuth } from "../context/AuthContext";

import {
  Activity,
  RefreshCw,
  Radio,
  Target,
  Trophy,
  Sparkles,
} from "lucide-react";

function Dashboard() {
  const { user } = useAuth();
  const [scoreboard, setScoreboard] = useState(null);
  const [balls, setBalls] = useState([]);
  const [leaderboard, setLeaderboard] = useState([]);
  const [globalLeaderboard, setGlobalLeaderboard] = useState([]);
  const [matches, setMatches] = useState([]);
  const [matchId, setMatchId] = useState(() => localStorage.getItem("activeMatchId") || "demo");
  const [liveChat, setLiveChat] = useState([]);
  const [inningsSummary, setInningsSummary] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [socketStatus, setSocketStatus] = useState("Connecting");

  const refreshScoreboard = async () => {
    try {
      const response = await getScoreboard(matchId);
      setScoreboard(response.data);
    } catch (err) {
      console.error("Scoreboard refresh error:", err);
    }
  };

  const loadDashboard = async () => {
    try {
      setLoading(true);

      const [scoreResponse, ballResponse, leaderboardResponse, globalResponse, matchesResponse] =
        await Promise.all([
          getScoreboard(matchId),
          getBalls(matchId),
          getLeaderboard(matchId),
          getGlobalLeaderboard(),
          getMatches(),
        ]);

      setScoreboard(scoreResponse.data);
      setBalls(ballResponse.data.balls || []);
      setLeaderboard(leaderboardResponse.data.leaderboard || []);
      setGlobalLeaderboard(globalResponse.data.leaderboard || []);
      const currentMatches = matchesResponse.data.matches || [];
      setMatches(currentMatches);
      if (!currentMatches.some((match) => match.matchId === matchId)) {
        const nextMatchId = currentMatches.find((match) => match.status === "live")?.matchId || currentMatches[0]?.matchId || "demo";
        setMatchId(nextMatchId);
        localStorage.setItem("activeMatchId", nextMatchId);
      }
      setError("");
    } catch (err) {
      console.error("Dashboard API error:", err);
      setError("Unable to load match data. Check your backend server.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    let mounted = true;
    let socket;
    let reconnectTimer;
    let lastSeq = 0;
    setLoading(true);
    setScoreboard(null);
    setBalls([]);
    setLeaderboard([]);
    setLiveChat([]);
    setInningsSummary(null);

    const initializeDashboard = async () => {
      try {
        const [scoreResponse, ballResponse, leaderboardResponse, globalResponse] =
          await Promise.all([
            getScoreboard(matchId),
            getBalls(matchId),
            getLeaderboard(matchId),
            getGlobalLeaderboard(),
          ]);

        if (!mounted) return;

        const existingBalls = ballResponse.data.balls || [];

        setScoreboard(scoreResponse.data);
        setBalls(existingBalls);
        setLeaderboard(leaderboardResponse.data.leaderboard || []);
        setGlobalLeaderboard(globalResponse.data.leaderboard || []);
        setError("");
        setLoading(false);

        lastSeq = existingBalls.reduce(
          (max, ball) => Math.max(max, ball.seq || 0),
          0
        );

        const connectSocket = () => {
          if (!mounted) return;

          socket = connectMatchSocket({
            matchId,
            since: lastSeq,

            onConnect: () => {
              if (mounted) setSocketStatus("Connected");
            },

            onBall: (ball) => {
              if (!mounted || !ball) return;
              if (ball.seq != null && ball.seq <= lastSeq) return;

              if (ball.seq != null) {
                lastSeq = ball.seq;
              }

              setBalls((previousBalls) => {
                if (
                  ball.seq != null &&
                  previousBalls.some((item) => item.seq === ball.seq)
                ) {
                  return previousBalls;
                }

                return [...previousBalls, ball].slice(-100);
              });

              refreshScoreboard();
            },

            onCommentary: (payload) => {
              if (!mounted || !payload?.seq) return;

              setBalls((previousBalls) =>
                previousBalls.map((ball) =>
                  ball.seq === payload.seq
                    ? { ...ball, commentary: payload.commentary }
                    : ball
                )
              );
            },

            onChat: (chat) => {
              if (!mounted || !chat) return;
              setLiveChat((previous) => [...previous, chat].slice(-50));
            },

            onLeaderboard: (rows) => {
              if (!mounted) return;
              setLeaderboard(rows || []);
            },

            onInningsSummary: (payload) => {
              if (!mounted) return;
              setInningsSummary(payload);
              refreshScoreboard();
            },

            onError: () => {
              if (mounted) setSocketStatus("Connection error");
            },
          });

          socket.onclose = () => {
            if (!mounted) return;

            setSocketStatus("Disconnected");
            reconnectTimer = setTimeout(connectSocket, 3000);
          };
        };

        connectSocket();
      } catch (err) {
        console.error("Dashboard initialization error:", err);

        if (mounted) {
          setError("Unable to load match data. Check your backend server.");
          setLoading(false);
        }
      }
    };

    initializeDashboard();
    return () => {
      mounted = false;
      clearTimeout(reconnectTimer);

      if (socket) {
        socket.onclose = null;
        socket.close();
      }
    };
  }, [matchId]);

  useEffect(() => {
    let active = true;
    getMatches().then((response) => {
      if (!active) return;
      const currentMatches = response.data.matches || [];
      setMatches(currentMatches);
      const savedMatch = currentMatches.find((match) => match.matchId === matchId);
      const nextMatchId = savedMatch?.matchId || currentMatches.find((match) => match.status === "live")?.matchId || currentMatches[0]?.matchId || "demo";
      if (nextMatchId !== matchId) {
        setMatchId(nextMatchId);
        localStorage.setItem("activeMatchId", nextMatchId);
      }
    }).catch((err) => {
      if (active) setError(err.response?.data?.message || "Could not load matches.");
    });
    return () => { active = false; };
  }, []);

  const recentBalls = [...balls].slice(-8).reverse();
  const activeMatch = matches.find((match) => match.matchId === matchId);

  const currentInnings = scoreboard?.innings ?? 1;
  const legalBalls = scoreboard?.legalBalls ?? 0;

  const predictionOver = Math.floor(legalBalls / 6);
  const predictionOverStarted = balls.some((ball) =>
    ball.innings === currentInnings && ball.over === predictionOver
  );
  const predictionsLocked = activeMatch?.status !== "live" || predictionOverStarted || legalBalls >= (activeMatch?.oversLimit || 20) * 6;

  return (
    <div className="min-h-screen bg-[#080f1c] text-white">
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:absolute focus:left-4 focus:top-4 focus:z-[100] focus:rounded-lg focus:bg-emerald-500 focus:px-4 focus:py-2 focus:text-slate-950"
      >
        Skip to main content
      </a>

      <Navbar />

      <div className="flex">
        <Sidebar />

        <main
          id="main-content"
          tabIndex={-1}
          className="min-w-0 flex-1 p-4 md:p-8"
        >
          <div className="mb-8 flex flex-wrap items-center justify-between gap-4">
            <div>
              <p className="mb-2 text-sm text-emerald-400">
                WELCOME TO KRIKBUZZ LIVE
              </p>

              <h1 className="text-3xl font-extrabold md:text-4xl">
                Cricket Dashboard
              </h1>

              <p className="mt-2 text-sm text-slate-400">
                Your real-time cricket match centre.
              </p>
            </div>

            <button
              type="button"
              onClick={loadDashboard}
              className="flex items-center gap-2 rounded-xl border border-slate-700 bg-slate-900 px-4 py-3 text-sm hover:border-emerald-400 focus:outline-none focus:ring-2 focus:ring-emerald-400"
            >
              <RefreshCw size={16} aria-hidden="true" />
              Refresh
            </button>
          </div>

          <div className="mb-6 flex items-center gap-2 text-sm" aria-live="polite">
            <span
              className={`h-2 w-2 rounded-full ${
                socketStatus === "Connected"
                  ? "bg-emerald-400"
                  : "bg-yellow-400"
              }`}
              aria-hidden="true"
            />

            <span className="text-slate-400">
              Live connection: {socketStatus}
            </span>
          </div>

          {error && (
            <div
              role="alert"
              className="mb-6 rounded-xl border border-red-500/30 bg-red-500/10 p-4 text-sm text-red-400"
            >
              {error}
            </div>
          )}

          {loading && (
            <p className="mb-6 text-sm text-slate-400" role="status">
              Loading live match data...
            </p>
          )}

          <span id="dashboard" className="block scroll-mt-24" aria-hidden="true" />
          <section id="matches" className="mb-8 scroll-mt-24" aria-labelledby="live-match-section-heading">
            <div className="mb-4 flex items-center gap-2">
              <Radio className="text-red-400" size={20} aria-hidden="true" />
              <h2 id="live-match-section-heading" className="text-xl font-bold">
                Live Match
              </h2>
            </div>

            <MatchCard
              match={{
                name: activeMatch ? `${activeMatch.teamA.name} vs ${activeMatch.teamB.name}` : "Loading match…",
                venue: activeMatch?.venue,
                status: activeMatch?.status || "loading",
                oversLimit: activeMatch?.oversLimit || 20,
              }}
              scoreboard={scoreboard}
            />
          </section>

          <section className="mb-8" aria-labelledby="all-matches-heading">
            <h2 id="all-matches-heading" className="mb-3 text-xl font-bold">Match centre</h2>
            {matches.length === 0 ? <p className="text-sm text-slate-400">No fixtures available.</p> : <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">{matches.map((match) => <Link key={match.matchId} to={`/matches/${encodeURIComponent(match.matchId)}`} className="rounded-xl border border-slate-800 bg-[#111d2e] p-4 transition hover:border-emerald-400"><div className="flex items-center justify-between gap-3"><p className="font-bold">{match.teamA.name} vs {match.teamB.name}</p><span className="rounded-full bg-slate-900 px-2 py-1 text-xs capitalize text-emerald-300">{match.status}</span></div><p className="mt-2 text-xs text-slate-400">{match.venue} · {match.oversLimit || 20} overs</p></Link>)}</div>}
          </section>

          <section
            className="mb-8 grid grid-cols-2 gap-4 xl:grid-cols-4"
            aria-label="Scoreboard statistics"
          >
            <StatCard title="Total Runs" value={scoreboard?.runs ?? "—"} icon={Activity} />
            <StatCard title="Wickets" value={scoreboard?.wickets ?? "—"} icon={Trophy} />
            <StatCard title="Overs" value={scoreboard?.overs ?? "—"} icon={Radio} />
            <StatCard title="Run Rate" value={scoreboard?.runRate ?? "—"} icon={Target} />
          </section>

          {inningsSummary && (
            <section
              className="mb-8 rounded-2xl border border-emerald-500/30 bg-emerald-500/5 p-5"
              aria-labelledby="innings-summary-heading"
            >
              <div className="mb-3 flex items-center gap-2">
                <Sparkles className="text-emerald-400" size={20} aria-hidden="true" />
                <h2 id="innings-summary-heading" className="text-lg font-bold">
                  Innings {inningsSummary.innings} AI Summary
                </h2>
              </div>

              <p className="mb-3 text-sm text-slate-300">
                {inningsSummary.summary?.summary || "Summary unavailable."}
              </p>

              <ul className="list-disc space-y-1 pl-5 text-sm text-slate-400">
                {(inningsSummary.summary?.highlights || []).map((item, index) => (
                  <li key={index}>{item}</li>
                ))}
              </ul>
            </section>
          )}

          <section
            className="mb-8 rounded-2xl border border-slate-800 bg-[#111d2e] p-5"
            aria-labelledby="commentary-heading"
          >
            <div className="mb-5 flex items-center justify-between">
              <h2 id="commentary-heading" className="text-lg font-bold">
                Ball-by-Ball Commentary
              </h2>

              <span className="text-xs text-emerald-400">LIVE UPDATES</span>
            </div>

            {recentBalls.length === 0 ? (
              <p className="text-sm text-slate-400">No ball data available.</p>
            ) : (
              <div className="space-y-3" aria-live="polite">
                {recentBalls.map((ball) => (
                  <article
                    key={ball.seq}
                    className="flex items-start gap-4 rounded-xl bg-slate-900/70 p-4"
                  >
                    <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-emerald-500/10 text-sm font-bold text-emerald-400">
                      {ball.totalRuns ?? ball.batterRuns ?? 0}
                    </div>

                    <div className="min-w-0">
                      <p className="text-sm font-semibold">
                        Over {ball.over}.{ball.ballInOver}
                        {ball.isWicket ? " · WICKET" : ""}
                      </p>

                      <p className="mt-1 text-sm text-slate-400">
                        {ball.commentary ||
                          `${ball.batsman} scored ${
                            ball.totalRuns ?? ball.batterRuns ?? 0
                          } runs.`}
                      </p>

                      <p className="mt-1 text-xs text-slate-500">
                        {ball.batsman} · {ball.bowler}
                      </p>
                    </div>
                  </article>
                ))}
              </div>
            )}
          </section>

          <section id="leaderboard" className="mb-8 grid gap-4 xl:grid-cols-2" aria-label="Prediction leaderboards">
            <Leaderboard title="Match leaderboard" rows={leaderboard} />
            <Leaderboard title="Global leaderboard" rows={globalLeaderboard} />
          </section>

          <section className="mb-8 grid gap-4 xl:grid-cols-2">
            <PredictionPanel
              matchId={matchId}
              innings={currentInnings}
              over={predictionOver}
              locked={predictionsLocked}
            />

            <ChatPanel matchId={matchId} liveMessages={liveChat} />
          </section>

          <section className="mb-8">
            <AskMatch matchId={matchId} />
          </section>

          <section id="settings" className="mb-8 rounded-2xl border border-slate-800 bg-[#111d2e] p-5" aria-labelledby="settings-heading">
            <div className="mb-4"><p className="text-xs font-bold uppercase tracking-widest text-emerald-400">Preferences</p><h2 id="settings-heading" className="mt-1 text-xl font-bold">Settings</h2></div>
            <div className="grid gap-4 sm:grid-cols-2">
              <label className="block text-sm text-slate-300">Active match
                <select value={matchId} onChange={(event) => { setMatchId(event.target.value); localStorage.setItem("activeMatchId", event.target.value); }} className="mt-2 w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-3 text-white outline-none focus:border-emerald-400">
                  {matches.map((match) => <option key={match.matchId} value={match.matchId}>{match.teamA.name} vs {match.teamB.name} · {match.status}</option>)}
                  {matches.length === 0 && <option value="demo">Demo match</option>}
                </select>
              </label>
              <div className="rounded-xl bg-slate-950/60 p-3 text-sm"><p className="text-slate-500">Signed in account</p><p className="mt-1 font-semibold text-white">{user?.name || user?.email || "Fan"}</p><p className="text-xs capitalize text-slate-400">{user?.role || "fan"}</p></div>
            </div>
          </section>
        </main>
      </div>
    </div>
  );
}

function Leaderboard({ title, rows }) {
  return <section className="rounded-2xl border border-slate-800 bg-[#111d2e] p-5" aria-label={title}>
    <div className="mb-4 flex items-center gap-2"><Trophy className="text-amber-400" aria-hidden="true"/><h2 className="text-lg font-bold">{title}</h2></div>
    {!rows.length ? <p className="text-sm text-slate-400">No scored predictions yet.</p> : <ol>{rows.slice(0, 10).map((player, index) => <li key={player.userId || index} className="flex items-center justify-between gap-3 border-b border-slate-800 py-3 text-sm"><span>#{index + 1} {player.name || "Player"}<span className="ml-2 text-xs text-slate-500">{player.accuracy ?? 0}% exact</span></span><span className="shrink-0 font-bold text-emerald-400">{player.points ?? 0} pts</span></li>)}</ol>}
  </section>;
}

function StatCard({ title, value, icon: Icon }) {
  return (
    <div className="rounded-2xl border border-slate-800 bg-[#111d2e] p-5">
      <div className="mb-4 flex items-center justify-between">
        <p className="text-sm text-slate-400">{title}</p>
        <Icon size={20} className="text-emerald-400" aria-hidden="true" />
      </div>

      <p className="text-2xl font-extrabold">{value}</p>
    </div>
  );
}

export default Dashboard;
