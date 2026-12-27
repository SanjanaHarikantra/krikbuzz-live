import { useEffect, useState } from "react";
import { ArrowLeft, Edit3, Play, Pause, RotateCcw, Square, Plus, Trash2, RefreshCw } from "lucide-react";
import { Link } from "react-router-dom";
import Navbar from "../components/Navbar";
import { useAuth } from "../context/AuthContext";
import { getMatches, createAdminMatch, updateAdminMatch, deleteAdminMatch, controlAdminMatch } from "../services/api";

const blank = { matchId: "", teamAName: "", teamAShort: "", teamAPlayers: "", teamBName: "", teamBShort: "", teamBPlayers: "", venue: "", oversLimit: 20, status: "upcoming" };
const toPayload = (form) => ({
  matchId: form.matchId.trim().toLowerCase(),
  teamA: { name: form.teamAName, shortName: form.teamAShort, players: form.teamAPlayers.split(",").map((name) => name.trim()).filter(Boolean) },
  teamB: { name: form.teamBName, shortName: form.teamBShort, players: form.teamBPlayers.split(",").map((name) => name.trim()).filter(Boolean) },
  venue: form.venue,
  oversLimit: Number(form.oversLimit),
  status: form.status,
});

export default function AdminDashboard() {
  const { user } = useAuth();
  const isAdmin = user?.role === "admin";
  const [matches, setMatches] = useState([]);
  const [form, setForm] = useState(blank);
  const [editing, setEditing] = useState(false);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  const refresh = async () => {
    try {
      const response = await getMatches();
      setMatches(response.data.matches || []);
      setError("");
    } catch (err) {
      setError(err.response?.data?.message || "Could not load matches.");
    } finally {
      setLoading(false);
    }
  };
  useEffect(() => { refresh(); }, []);

  const change = (key) => (event) => setForm((current) => ({ ...current, [key]: event.target.value }));
  const edit = (match) => {
    setEditing(true);
    setForm({ matchId: match.matchId, teamAName: match.teamA.name, teamAShort: match.teamA.shortName, teamAPlayers: (match.teamA.players || []).join(", "), teamBName: match.teamB.name, teamBShort: match.teamB.shortName, teamBPlayers: (match.teamB.players || []).join(", "), venue: match.venue || "", oversLimit: match.oversLimit || 20, status: match.status || "upcoming" });
    window.scrollTo({ top: 0, behavior: "smooth" });
  };
  const submit = async (event) => {
    event.preventDefault();
    setSaving(true); setError(""); setNotice("");
    try {
      if (editing) await updateAdminMatch(form.matchId, toPayload(form));
      else await createAdminMatch(toPayload(form));
      setNotice(editing ? "Match updated." : "Match created.");
      setForm(blank); setEditing(false); await refresh();
    } catch (err) {
      setError(err.response?.data?.message || "Unable to save match.");
    } finally { setSaving(false); }
  };
  const remove = async (match) => {
    if (!window.confirm(`Delete ${match.teamA.name} vs ${match.teamB.name} and its stored match data?`)) return;
    try { await deleteAdminMatch(match.matchId); setNotice("Match deleted."); await refresh(); }
    catch (err) { setError(err.response?.data?.message || "Unable to delete match."); }
  };
  const control = async (matchId, action) => {
    setError("");
    try { await controlAdminMatch(matchId, action); await refresh(); }
    catch (err) { setError(err.response?.data?.message || "Unable to update match state."); }
  };

  const field = (label, key, props = {}) => <label className="block text-sm text-slate-300">{label}<input {...props} value={form[key]} onChange={change(key)} required className="mt-2 w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-3 text-white outline-none focus:border-lime-400" /></label>;

  return <div className="min-h-screen bg-[#080f1c] text-white"><Navbar /><main className="mx-auto max-w-6xl p-4 md:p-8">
    <Link to="/" className="mb-5 inline-flex items-center gap-2 text-sm text-slate-400 hover:text-white"><ArrowLeft size={16}/> Fan dashboard</Link>
    <div className="mb-7 flex flex-wrap items-end justify-between gap-4"><div><p className="text-xs font-bold uppercase tracking-[.2em] text-emerald-400">Match operations</p><h1 className="mt-2 text-3xl font-extrabold">Admin dashboard</h1><p className="mt-2 text-sm text-slate-400">Manage fixtures, squads, and match state.</p></div><button onClick={refresh} className="btn-ghost inline-flex items-center gap-2 px-4 py-3"><RefreshCw size={16}/> Refresh</button></div>
    {error && <p role="alert" className="mb-4 rounded-xl border border-red-500/30 bg-red-500/10 p-3 text-sm text-red-300">{error}</p>}{notice && <p role="status" className="mb-4 rounded-xl border border-emerald-500/30 bg-emerald-500/10 p-3 text-sm text-emerald-300">{notice}</p>}
    {!isAdmin && <p role="status" className="mb-5 rounded-xl border border-amber-500/30 bg-amber-500/10 p-3 text-sm text-amber-200">You are viewing the admin page as a fan. Ask an administrator to grant your account the admin role to manage matches.</p>}
    {isAdmin && <form onSubmit={submit} className="mb-8 rounded-2xl border border-slate-800 bg-[#111d2e] p-5 md:p-7"><div className="mb-5 flex items-center justify-between"><div><h2 className="text-xl font-bold">{editing ? "Edit match" : "Create match"}</h2><p className="mt-1 text-xs text-slate-400">Player names are comma separated.</p></div>{editing && <button type="button" onClick={() => { setForm(blank); setEditing(false); }} className="text-sm text-slate-400 hover:text-white">Cancel edit</button>}</div>
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">{field("Match ID", "matchId", { disabled: editing, placeholder: "india-australia" })}{field("Venue", "venue", { placeholder: "Stadium" })}{field("Overs limit", "oversLimit", { type: "number", min: 1, max: 50 })}<label className="block text-sm text-slate-300">Initial status<select disabled={editing} value={form.status} onChange={change("status")} className="mt-2 w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-3 text-white outline-none focus:border-lime-400 disabled:opacity-50"><option value="upcoming">Upcoming</option><option value="live">Live now</option></select></label>{field("Team A name", "teamAName", { placeholder: "India" })}{field("Team A short name", "teamAShort", { placeholder: "IND", maxLength: 8 })}{field("Team A players", "teamAPlayers", { placeholder: "Player one, Player two" })}{field("Team B name", "teamBName", { placeholder: "Australia" })}{field("Team B short name", "teamBShort", { placeholder: "AUS", maxLength: 8 })}{field("Team B players", "teamBPlayers", { placeholder: "Player one, Player two" })}</div>
      <button disabled={saving} className="btn-primary mt-5 gap-2 px-5 py-3 disabled:opacity-50"><Plus size={17}/>{saving ? "Saving…" : editing ? "Save match" : "Create match"}</button>
    </form>}
    <section aria-labelledby="matches-heading"><h2 id="matches-heading" className="mb-4 text-xl font-bold">Matches {loading ? "· Loading…" : `· ${matches.length}`}</h2><div className="grid gap-4 lg:grid-cols-2">{matches.map((match) => <article key={match.matchId} className="rounded-2xl border border-slate-800 bg-[#111d2e] p-5"><div className="flex items-start justify-between gap-3"><div><p className="text-xs uppercase tracking-widest text-slate-500">{match.matchId} · {match.venue}</p><h3 className="mt-2 text-xl font-bold">{match.teamA.name} <span className="text-slate-500">vs</span> {match.teamB.name}</h3><p className="mt-2 text-sm text-slate-400">{match.teamA.shortName} · {match.teamA.players?.length || 0} players <span className="px-1">|</span> {match.teamB.shortName} · {match.teamB.players?.length || 0} players</p><span className="mt-3 inline-block rounded-full bg-slate-900 px-3 py-1 text-xs capitalize text-emerald-300">{match.status}</span></div>{isAdmin && <div className="flex gap-1"><button aria-label={`Edit ${match.matchId}`} onClick={() => edit(match)} disabled={!['upcoming','paused'].includes(match.status)} className="rounded-lg p-2 text-slate-400 hover:bg-slate-800 disabled:opacity-30"><Edit3 size={16}/></button><button aria-label={`Delete ${match.matchId}`} onClick={() => remove(match)} className="rounded-lg p-2 text-red-300 hover:bg-red-500/10"><Trash2 size={16}/></button></div>}</div>
      {isAdmin && <div className="mt-4 flex flex-wrap gap-2">{match.status === "upcoming" && <button onClick={() => control(match.matchId,"start")} className="btn-ghost inline-flex items-center gap-1 px-3 py-2 text-sm"><Play size={15}/> Start</button>}{match.status === "live" && <><button onClick={() => control(match.matchId,"pause")} className="btn-ghost inline-flex items-center gap-1 px-3 py-2 text-sm"><Pause size={15}/> Pause</button><button onClick={() => control(match.matchId,"simulate")} className="btn-ghost inline-flex items-center gap-1 px-3 py-2 text-sm"><Play size={15}/> Ball now</button><button onClick={() => control(match.matchId,"end")} className="btn-ghost inline-flex items-center gap-1 px-3 py-2 text-sm"><Square size={14}/> End</button></>}{match.status === "paused" && <><button onClick={() => control(match.matchId,"resume")} className="btn-ghost inline-flex items-center gap-1 px-3 py-2 text-sm"><RotateCcw size={15}/> Resume</button><button onClick={() => control(match.matchId,"end")} className="btn-ghost inline-flex items-center gap-1 px-3 py-2 text-sm"><Square size={14}/> End</button></>}</div>}
    </article>)}</div>{!loading && matches.length === 0 && <p className="rounded-xl border border-dashed border-slate-700 p-8 text-center text-slate-400">No matches yet. Create one above.</p>}</section>
  </main></div>;
}
