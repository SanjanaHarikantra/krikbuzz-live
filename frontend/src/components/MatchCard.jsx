
function MatchCard({ match, scoreboard }) {
  const runs = scoreboard?.runs;
  const wickets = scoreboard?.wickets;
  const overs = scoreboard?.overs;
  const runRate = scoreboard?.runRate;
  const innings = scoreboard?.innings;

  return (
    <section
      id="matches"
      className="panel relative overflow-hidden anim-rise"
      aria-labelledby="live-match-heading"
    >
      <div
        className="pointer-events-none absolute -right-16 -top-20 h-56 w-56 rounded-full bg-[radial-gradient(circle,rgba(184,242,74,0.18),transparent_70%)]"
        aria-hidden="true"
      />
      <div
        className="pointer-events-none absolute -bottom-24 left-10 h-48 w-48 rounded-full bg-[radial-gradient(circle,rgba(240,180,41,0.12),transparent_70%)]"
        aria-hidden="true"
      />

      <div className="relative p-5 md:p-7">
        <div className="mb-6 flex flex-wrap items-start justify-between gap-4">
          <div>
            <p className="mb-2 text-[0.7rem] font-semibold uppercase tracking-[0.22em] text-[var(--muted)]">
              Melboune Cricket Ground
            </p>
            <h2
              id="live-match-heading"
              className="font-display text-4xl leading-none text-[var(--text)] md:text-5xl"
            >
              {match?.name || "India vs Australia"}
            </h2>
            <p className="mt-2 text-sm text-[var(--muted)]">
              Innings {innings ?? "—"} · T20 Demo
            </p>
          </div>

          <div className="inline-flex items-center gap-2 rounded-full border border-[rgba(255,77,77,0.35)] bg-[rgba(255,77,77,0.1)] px-3 py-1.5 text-xs font-bold uppercase tracking-wider text-[var(--live)]">
            <span className="live-dot" aria-hidden="true" />
            Live
          </div>
        </div>

        <div className="grid gap-6 lg:grid-cols-[1.4fr_1fr] lg:items-end">
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.18em] text-[var(--muted)]">
              Current score
            </p>
            <p
              key={`${runs}-${wickets}`}
              className="anim-score font-display mt-1 text-7xl leading-none text-[var(--accent)] md:text-8xl"
            >
              {runs != null ? `${runs}/${wickets}` : "—"}
            </p>
            <p className="mt-3 text-sm text-[var(--muted)]">
              {overs != null ? `${overs} overs` : "Waiting for first ball"}
              {runRate != null ? ` · RR ${runRate}` : ""}
            </p>
          </div>

          <div className="grid grid-cols-3 gap-3">
            <MiniStat label="Runs" value={runs ?? "—"} />
            <MiniStat label="Wkts" value={wickets ?? "—"} />
            <MiniStat label="RR" value={runRate ?? "—"} />
          </div>
        </div>
      </div>
    </section>
  );
}

function MiniStat({ label, value }) {
  return (
    <div className="panel-soft px-3 py-3 text-center">
      <p className="text-[0.65rem] font-semibold uppercase tracking-[0.16em] text-[var(--muted)]">
        {label}
      </p>
      <p className="font-display mt-1 text-3xl leading-none text-[var(--text)]">
        {value}
      </p>
    </div>
  );
}

export default MatchCard;
