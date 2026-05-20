/** Shared stat aggregation (browser + optional local Express). */

export function ipToOuts(ip) {
  const whole = Math.floor(ip);
  const partial = Math.round((ip - whole) * 10);
  return whole * 3 + partial;
}

export function outsToIp(outs) {
  const whole = Math.floor(outs / 3);
  const rem = outs % 3;
  return rem ? whole + rem / 10 : whole;
}

export function aggregateBatting(lines) {
  const totals = lines.reduce(
    (acc, line) => {
      acc.ab += line.ab;
      acc.r += line.r;
      acc.h += line.h;
      acc.rbi += line.rbi;
      acc.bb += line.bb;
      acc.so += line.so;
      acc.pa += line.ab + line.bb;
      return acc;
    },
    { gp: 0, pa: 0, ab: 0, r: 0, h: 0, rbi: 0, bb: 0, so: 0 }
  );

  totals.gp = new Set(lines.map((l) => l._gameId)).size;
  const obpDenom = totals.ab + totals.bb;
  totals.avg = totals.ab ? totals.h / totals.ab : 0;
  totals.obp = obpDenom ? (totals.h + totals.bb) / obpDenom : 0;
  totals.ops = totals.obp;
  totals.slg = totals.avg;
  return totals;
}

export function aggregatePitching(lines) {
  const totals = lines.reduce(
    (acc, line) => {
      acc.outs += ipToOuts(line.ip);
      acc.h += line.h;
      acc.r += line.r;
      acc.er += line.er;
      acc.bb += line.bb;
      acc.so += line.so;
      acc.hr += line.hr;
      return acc;
    },
    { gp: 0, outs: 0, h: 0, r: 0, er: 0, bb: 0, so: 0, hr: 0 }
  );

  totals.gp = new Set(lines.map((l) => l._gameId)).size;
  totals.ip = outsToIp(totals.outs);
  totals.era = totals.ip ? (totals.er * 9) / totals.ip : 0;
  totals.whip = totals.ip ? (totals.bb + totals.h) / totals.ip : 0;
  return totals;
}

export function filterGamesByDate(games, from, to) {
  return games.filter((g) => {
    if (from && g.date < from) return false;
    if (to && g.date > to) return false;
    return true;
  });
}

export function periodCutoff(games, period) {
  if (!games.length) return null;
  const maxDate = games.reduce((max, g) => (g.date > max ? g.date : max), games[0].date);
  const end = new Date(maxDate + "T12:00:00");
  const days = period === "lastMonth" ? 30 : period === "twoMonths" ? 60 : null;
  if (!days) return null;
  const start = new Date(end);
  start.setDate(start.getDate() - days);
  return start.toISOString().slice(0, 10);
}

function lastNameInLine(player, line) {
  const last = (player.last || "").toLowerCase();
  const name = (line.name || "").toLowerCase();
  if (!last) return name.includes((player.name || "").toLowerCase());
  if (name.includes(last)) return true;
  if (last.length >= 4 && name.includes(last.slice(0, 4))) return true;
  if (last.length >= 3 && name.includes(last.slice(0, 3))) return true;
  return false;
}

export function lineMatchesPlayer(player, line, rosterPlayers) {
  if (line.number !== player.number) return false;
  const dupes = rosterPlayers.filter((p) => p.number === player.number).length;
  if (dupes <= 1) return true;
  return lastNameInLine(player, line);
}

export function findRosterPlayer(players, playerParam) {
  if (!playerParam) return null;
  const param = String(playerParam);
  const byId = players.find((p) => p.id === param);
  if (byId) return byId;
  const num = Number(param);
  if (!Number.isNaN(num)) {
    const matches = players.filter((p) => p.number === num);
    return matches.length === 1 ? matches[0] : null;
  }
  return null;
}

export function buildPlayerGameLines(games, player, rosterPlayers) {
  const batting = [];
  const pitching = [];

  for (const game of games) {
    for (const line of game.batting || []) {
      if (lineMatchesPlayer(player, line, rosterPlayers)) {
        batting.push({ ...line, _gameId: game.id, _date: game.date });
      }
    }
    for (const line of game.pitching || []) {
      if (lineMatchesPlayer(player, line, rosterPlayers)) {
        pitching.push({ ...line, _gameId: game.id, _date: game.date });
      }
    }
  }
  return { batting, pitching };
}

const MIN_AB_PERIOD = 3;

export function addDays(isoDate, days) {
  const d = new Date(isoDate + "T12:00:00");
  d.setDate(d.getDate() + days);
  return d.toISOString().slice(0, 10);
}

export function battingTrendMovers(games, rosterPlayers, asOfDate) {
  if (!games.length) {
    return { up: [], down: [], recentFrom: null, recentTo: null, priorFrom: null, priorTo: null };
  }

  const maxDate = asOfDate || games.reduce((max, g) => (g.date > max ? g.date : max), games[0].date);
  const recentFrom = addDays(maxDate, -30);
  const priorTo = addDays(recentFrom, -1);
  const priorFrom = addDays(recentFrom, -30);

  const recentGames = games.filter((g) => g.date >= recentFrom && g.date <= maxDate);
  const priorGames = games.filter((g) => g.date >= priorFrom && g.date <= priorTo);

  const movers = [];

  for (const player of rosterPlayers) {
    const { batting: recentLines } = buildPlayerGameLines(recentGames, player, rosterPlayers);
    const { batting: priorLines } = buildPlayerGameLines(priorGames, player, rosterPlayers);

    if (!recentLines.length && !priorLines.length) continue;

    const recent = aggregateBatting(recentLines);
    const prior = aggregateBatting(priorLines);

    if (recent.ab < MIN_AB_PERIOD || prior.ab < MIN_AB_PERIOD) continue;

    movers.push({
      id: player.id,
      number: player.number,
      name: player.name,
      recentGp: recent.gp,
      priorGp: prior.gp,
      recentAvg: recent.avg,
      priorAvg: prior.avg,
      recentObp: recent.obp,
      priorObp: prior.obp,
      deltaAvg: recent.avg - prior.avg,
      deltaObp: recent.obp - prior.obp,
      recentH: recent.h,
      recentAb: recent.ab,
      recentRbi: recent.rbi,
    });
  }

  const sorted = [...movers].sort((a, b) => b.deltaAvg - a.deltaAvg);
  return {
    up: sorted.filter((p) => p.deltaAvg > 0).slice(0, 5),
    down: [...sorted].filter((p) => p.deltaAvg < 0).sort((a, b) => a.deltaAvg - b.deltaAvg).slice(0, 5),
    recentFrom,
    recentTo: maxDate,
    priorFrom,
    priorTo,
  };
}

export function gameTrendSeries(battingLines) {
  const byGame = new Map();
  for (const line of battingLines) {
    if (!byGame.has(line._gameId)) {
      byGame.set(line._gameId, { date: line._date, ab: 0, h: 0, rbi: 0 });
    }
    const g = byGame.get(line._gameId);
    g.ab += line.ab;
    g.h += line.h;
    g.rbi += line.rbi;
  }
  return [...byGame.values()]
    .sort((a, b) => a.date.localeCompare(b.date))
    .map((g) => ({
      date: g.date,
      ab: g.ab,
      h: g.h,
      rbi: g.rbi,
      avg: g.ab ? g.h / g.ab : 0,
    }));
}

export function normalizeGames(games) {
  return games.map((g) => ({
    ...g,
    score: g.score ?? `${g.our_score}-${g.opp_score}`,
  }));
}

export function computeDashboardStats(games, roster, { player: playerParam, from, to }) {
  const rosterPlayers = roster.players;
  let filtered = filterGamesByDate(games, from, to);
  const player = playerParam ? findRosterPlayer(rosterPlayers, playerParam) : null;

  const periods = ["season", "twoMonths", "lastMonth"];
  const periodStats = {};

  for (const period of periods) {
    let periodGames = filtered;
    const cutoff = periodCutoff(filtered, period);
    if (cutoff) {
      periodGames = filtered.filter((g) => g.date >= cutoff);
    }

    if (player) {
      const { batting, pitching } = buildPlayerGameLines(periodGames, player, rosterPlayers);
      periodStats[period] = {
        games: periodGames.length,
        batting: aggregateBatting(batting),
        pitching: aggregatePitching(pitching),
        fielding: player.fielding ?? null,
      };
    } else {
      const allBatting = [];
      const allPitching = [];
      for (const g of periodGames) {
        for (const b of g.batting || []) allBatting.push({ ...b, _gameId: g.id });
        for (const p of g.pitching || []) allPitching.push({ ...p, _gameId: g.id });
      }
      periodStats[period] = {
        games: periodGames.length,
        batting: aggregateBatting(allBatting),
        pitching: aggregatePitching(allPitching),
      };
    }
  }

  let trends = [];
  if (player) {
    const { batting } = buildPlayerGameLines(filtered, player, rosterPlayers);
    trends = gameTrendSeries(batting);
  }

  return {
    player,
    filters: { from: from ?? null, to: to ?? null, player: playerParam },
    periodStats,
    trends,
    seasonFielding: player?.fielding ?? null,
  };
}
