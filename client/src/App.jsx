import { useEffect, useMemo, useState } from "react";
import "./App.css";
import FieldingView from "./FieldingView";
import HomeTrends from "./HomeTrends";
import { loadDashboardData } from "./lib/loadData";
import { computeDashboardStats } from "./lib/stats";
import { fmtAvg, fmtEra, fmtIp, fmtPct } from "./utils";

const PERIOD_LABELS = {
  season: "Season (filtered range)",
  twoMonths: "Last 2 months",
  lastMonth: "Last month",
};

function StatCard({ label, value, highlight }) {
  return (
    <div className={`stat-card ${highlight ? "highlight" : ""}`}>
      <span className="stat-label">{label}</span>
      <span className="stat-value mono">{value}</span>
    </div>
  );
}

function TrendChart({ trends }) {
  if (!trends?.length) return <p className="muted">No game data in range.</p>;
  const maxH = Math.max(...trends.map((t) => t.h), 1);
  return (
    <div className="trend-chart">
      {trends.map((g) => (
        <div key={g.date + g.h + g.ab} className="trend-bar-wrap" title={`${g.date}: ${g.h}/${g.ab}, ${g.rbi} RBI`}>
          <div className="trend-bar" style={{ height: `${(g.h / maxH) * 100}%` }} />
          <span className="trend-date">{g.date.slice(5)}</span>
        </div>
      ))}
      <div className="trend-legend muted">Hits per game</div>
    </div>
  );
}

function StatsPanel({ title, periodStats, type, seasonPlayer }) {
  const p = periodStats;
  if (!p) return null;

  if (type === "batting") {
    const b = p.batting;
    const seasonGp = seasonPlayer?.batting?.gp;
    const gpLabel = seasonGp != null ? "GP (in range)" : "GP";
    const gpValue = b.gp;
    return (
      <div className="panel">
        <h3>{title}</h3>
        <div className="stat-grid">
          <StatCard label={gpLabel} value={gpValue} />
          {seasonGp != null && (
            <StatCard label="Season GP" value={seasonGp} highlight />
          )}
          <StatCard label="AVG" value={fmtAvg(b.avg)} highlight />
          <StatCard label="OBP" value={fmtAvg(b.obp)} />
          <StatCard label="H" value={b.h} />
          <StatCard label="AB" value={b.ab} />
          <StatCard label="RBI" value={b.rbi} />
          <StatCard label="R" value={b.r} />
          <StatCard label="BB" value={b.bb} />
          <StatCard label="SO" value={b.so} />
        </div>
      </div>
    );
  }

  if (type === "pitching") {
    const pt = p.pitching;
    if (!pt.gp && !pt.outs)
      return (
        <div className="panel muted">
          <h3>{title}</h3>
          <p>No pitching appearances in this date range.</p>
        </div>
      );
    return (
      <div className="panel">
        <h3>{title}</h3>
        <div className="stat-grid">
          <StatCard label="GP" value={pt.gp} />
          <StatCard label="IP" value={fmtIp(pt.ip)} highlight />
          <StatCard label="ERA" value={fmtEra(pt.era)} highlight />
          <StatCard label="WHIP" value={fmtEra(pt.whip)} />
          <StatCard label="SO" value={pt.so} />
          <StatCard label="BB" value={pt.bb} />
          <StatCard label="H" value={pt.h} />
          <StatCard label="ER" value={pt.er} />
        </div>
      </div>
    );
  }

  return null;
}

export default function App() {
  const [roster, setRoster] = useState(null);
  const [games, setGames] = useState([]);
  const [player, setPlayer] = useState("");
  const [dateFrom, setDateFrom] = useState("");
  const [dateTo, setDateTo] = useState("");
  const [tab, setTab] = useState("home");
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState(null);

  useEffect(() => {
    loadDashboardData()
      .then(({ roster: rosterData, games: gamesList }) => {
        setRoster(rosterData);
        setGames(gamesList);
        if (gamesList.length) {
          const dates = gamesList.map((g) => g.date).sort();
          setDateFrom(dates[0]);
          setDateTo(dates[dates.length - 1]);
        }
      })
      .catch((e) => setLoadError(e.message))
      .finally(() => setLoading(false));
  }, []);

  const stats = useMemo(() => {
    if (!roster || !games.length || !dateFrom || !dateTo) return null;
    return computeDashboardStats(games, roster, {
      player: player || null,
      from: dateFrom,
      to: dateTo,
    });
  }, [games, roster, player, dateFrom, dateTo]);

  const filteredGames = useMemo(() => {
    return games.filter((g) => {
      if (dateFrom && g.date < dateFrom) return false;
      if (dateTo && g.date > dateTo) return false;
      return true;
    });
  }, [games, dateFrom, dateTo]);

  const record = useMemo(() => {
    const w = filteredGames.filter((g) => g.result === "W").length;
    const l = filteredGames.filter((g) => g.result === "L").length;
    const t = filteredGames.filter((g) => g.result === "T").length;
    return { w, l, t };
  }, [filteredGames]);

  if (loading)
    return (
      <div className="app loading">
        <div className="loader" aria-hidden />
        <span>Loading stats…</span>
      </div>
    );

  if (loadError)
    return (
      <div className="app loading">
        <p className="muted">{loadError}</p>
      </div>
    );

  return (
    <div className="app">
      <header className="header">
        <div className="header-brand">
          <div className="team-badge" aria-hidden>
            CE
          </div>
          <div>
            <h1>Competitive Edge Rucker 13U</h1>
            <p className="subtitle">
              <strong>Spring 2026</strong> · {games.length} games · team stats dashboard
            </p>
          </div>
        </div>
        <div className="record-card">
          <span className="record-label">Season record</span>
          <div className="record">
            <span className="win">{record.w}W</span>
            <span className="loss">{record.l}L</span>
            {record.t > 0 && <span className="tie">{record.t}T</span>}
          </div>
        </div>
      </header>
      <section className="filters">
        <label>
          Player
          <select value={player} onChange={(e) => setPlayer(e.target.value)}>
            <option value="">All players (team)</option>
            {roster?.players.map((p) => (
              <option key={p.id ?? p.number} value={p.id ?? String(p.number)}>
                #{p.number} {p.name}
              </option>
            ))}
          </select>
        </label>
        <label>
          From
          <input type="date" value={dateFrom} onChange={(e) => setDateFrom(e.target.value)} />
        </label>
        <label>
          To
          <input type="date" value={dateTo} onChange={(e) => setDateTo(e.target.value)} />
        </label>
      </section>

      <nav className="tabs">
        {["home", "batting", "pitching", "fielding", "games"].map((t) => (
          <button key={t} className={tab === t ? "active" : ""} onClick={() => setTab(t)}>
            {t === "home" ? "Home" : t.charAt(0).toUpperCase() + t.slice(1)}
          </button>
        ))}
      </nav>

      {tab === "home" && (
        <HomeTrends
          games={games}
          roster={roster}
          onSelectPlayer={(id) => {
            setPlayer(id);
            setTab("batting");
          }}
        />
      )}

      {tab === "fielding" && roster && <FieldingView roster={roster} playerId={player} />}

      {tab !== "games" && tab !== "fielding" && tab !== "home" && stats && (
        <section className="trends-section">
          <h2>Trends by period</h2>
          <div className="period-columns">
            {Object.entries(stats.periodStats).map(([key, data]) => (
              <StatsPanel
                key={key}
                title={PERIOD_LABELS[key]}
                periodStats={data}
                type={tab}
                seasonPlayer={player ? stats.player : null}
              />
            ))}
          </div>
          {player && tab === "batting" && (
            <div className="panel trend-panel">
              <h3>Game-by-game hits</h3>
              <TrendChart trends={stats.trends} />
            </div>
          )}
        </section>
      )}

      {tab === "games" && (
        <section className="games-list games-panel">
          <table>
            <thead>
              <tr>
                <th>Date</th>
                <th>Result</th>
                <th>Score</th>
                <th>H/A</th>
              </tr>
            </thead>
            <tbody>
              {filteredGames.map((g) => (
                <tr key={g.id}>
                  <td>{g.date}</td>
                  <td className={g.result === "W" ? "win" : g.result === "L" ? "loss" : ""}>{g.result}</td>
                  <td className="mono">{g.score}</td>
                  <td>{g.home_away}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </section>
      )}

      {tab === "pitching" && (
        <p className="data-note muted">
          Pitching totals below are from box score PDFs in your date range. Full-season ERA/IP/W-L are shown in the CSV section when a player is selected.
        </p>
      )}

      {player && stats?.player && tab !== "games" && tab !== "fielding" && tab !== "home" && (
        <section className="season-compare panel">
          <h3>GameChanger season CSV (full season)</h3>
          <div className="stat-grid">
            {tab === "batting" && stats.player.batting && (
              <>
                <StatCard label="AVG" value={fmtAvg(stats.player.batting.avg)} />
                <StatCard label="OPS" value={fmtAvg(stats.player.batting.ops)} />
                <StatCard label="HR" value={stats.player.batting.hr} />
              </>
            )}
            {tab === "pitching" && stats.player.pitching?.ip > 0 && (
              <>
                <StatCard label="ERA" value={fmtEra(stats.player.pitching.era)} />
                <StatCard label="IP" value={fmtIp(stats.player.pitching.ip)} />
                <StatCard label="W-L" value={`${stats.player.pitching.w}-${stats.player.pitching.l}`} />
              </>
            )}
          </div>
        </section>
      )}
    </div>
  );
}
