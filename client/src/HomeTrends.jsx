import { useEffect, useMemo, useState } from "react";
import { computeBattingTrendMovers } from "./trendUtils";
import { fmtAvg, fmtDelta } from "./utils";

function gamesHaveBatting(games) {
  return games?.some((g) => g.batting?.length > 0);
}

function TrendPlayerCard({ player, direction, onSelect }) {
  const isUp = direction === "up";

  return (
    <li
      className={`trend-player-card ${isUp ? "trend-up" : "trend-down"}${onSelect ? " clickable" : ""}`}
      onClick={onSelect ? () => onSelect(player.id ?? String(player.number)) : undefined}
      onKeyDown={
        onSelect
          ? (e) => {
              if (e.key === "Enter") onSelect(player.id ?? String(player.number));
            }
          : undefined
      }
      role={onSelect ? "button" : undefined}
      tabIndex={onSelect ? 0 : undefined}
    >
      <div className="trend-player-head">
        <span className="trend-player-num">#{player.number}</span>
        <span className="trend-player-name">{player.name}</span>
        <span className={`trend-delta mono ${isUp ? "up" : "down"}`}>{fmtDelta(player.deltaAvg)}</span>
      </div>
      <div className="trend-player-stats mono">
        <span>
          Last 30d: <strong>{fmtAvg(player.recentAvg)}</strong> ({player.recentH}/{player.recentAb})
        </span>
        <span>
          Prior 30d: <strong>{fmtAvg(player.priorAvg)}</strong> · {player.priorGp} GP
        </span>
      </div>
      <div className="trend-player-meta muted">
        {player.recentGp} GP in last 30 days · {player.recentRbi} RBI
      </div>
    </li>
  );
}

function TrendList({ title, players, direction, emptyMsg, onSelectPlayer }) {
  return (
    <div className={`panel trend-movers-panel trend-movers-${direction}`}>
      <h3>{title}</h3>
      {players.length ? (
        <ul className="trend-player-list">
          {players.map((p) => (
            <TrendPlayerCard
              key={p.id ?? p.number}
              player={p}
              direction={direction}
              onSelect={onSelectPlayer}
            />
          ))}
        </ul>
      ) : (
        <p className="muted">{emptyMsg}</p>
      )}
    </div>
  );
}

export default function HomeTrends({ games, roster, onSelectPlayer }) {
  const [fullGames, setFullGames] = useState(null);
  const [fullRoster, setFullRoster] = useState(null);

  useEffect(() => {
    if (gamesHaveBatting(games)) {
      setFullGames(null);
      return;
    }
    Promise.all([
      fetch("/data/games.json").then((r) => r.json()),
      fetch("/data/roster.json").then((r) => r.json()),
    ])
      .then(([g, r]) => {
        setFullGames(g.games || g);
        setFullRoster(r);
      })
      .catch(() => {});
  }, [games]);

  const activeGames = gamesHaveBatting(games) ? games : fullGames;
  const activeRoster = roster?.players?.length ? roster : fullRoster;

  const data = useMemo(() => {
    if (!activeGames?.length || !activeRoster?.players?.length) return null;
    return computeBattingTrendMovers(activeGames, activeRoster.players);
  }, [activeGames, activeRoster]);

  if (!activeGames?.length && !games?.length) {
    return (
      <p className="muted home-loading">
        No game data loaded. Run <code>npm run parse</code> and refresh.
      </p>
    );
  }

  if (!data) {
    return <p className="muted home-loading">Loading batting trends…</p>;
  }

  if (!data.up.length && !data.down.length) {
    return (
      <section className="home-trends">
        <div className="home-trends-header">
          <h2 className="display">Batting momentum</h2>
          <p className="muted">Not enough plate appearances in both 30-day windows to compare trends.</p>
        </div>
      </section>
    );
  }

  const periodLabel =
    data.recentFrom && data.recentTo
      ? `${data.recentFrom.slice(5)} – ${data.recentTo.slice(5)} vs prior 30 days`
      : "Last 30 days vs prior 30 days";

  return (
    <section className="home-trends">
      <div className="home-trends-header">
        <h2 className="display">Batting momentum</h2>
        <p className="muted">{periodLabel} · min 3 AB each period</p>
      </div>
      <div className="trend-movers-grid">
        <TrendList
          title="Trending up"
          players={data.up}
          direction="up"
          emptyMsg="No qualifying hot streaks this month."
          onSelectPlayer={onSelectPlayer}
        />
        <TrendList
          title="Trending down"
          players={data.down}
          direction="down"
          emptyMsg="No qualifying slumps this month."
          onSelectPlayer={onSelectPlayer}
        />
      </div>
      {onSelectPlayer && (
        <p className="home-hint muted">Click a player to view their batting stats.</p>
      )}
    </section>
  );
}
