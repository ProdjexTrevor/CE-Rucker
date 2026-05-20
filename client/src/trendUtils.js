function addDays(isoDate, days) {
  const d = new Date(isoDate + "T12:00:00");
  d.setDate(d.getDate() + days);
  return d.toISOString().slice(0, 10);
}

function aggregateBatting(lines) {
  const totals = lines.reduce(
    (acc, line) => {
      acc.ab += line.ab;
      acc.r += line.r;
      acc.h += line.h;
      acc.rbi += line.rbi;
      acc.bb += line.bb;
      acc.so += line.so;
      return acc;
    },
    { gp: 0, ab: 0, r: 0, h: 0, rbi: 0, bb: 0, so: 0 }
  );
  totals.gp = new Set(lines.map((l) => l._gameId)).size;
  const obpDenom = totals.ab + totals.bb;
  totals.avg = totals.ab ? totals.h / totals.ab : 0;
  totals.obp = obpDenom ? (totals.h + totals.bb) / obpDenom : 0;
  return totals;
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

function lineMatchesPlayer(player, line, rosterPlayers) {
  if (line.number !== player.number) return false;
  const dupes = rosterPlayers.filter((p) => p.number === player.number).length;
  if (dupes <= 1) return true;
  return lastNameInLine(player, line);
}

function buildPlayerBattingLines(games, player, rosterPlayers) {
  const batting = [];
  for (const game of games) {
    for (const line of game.batting || []) {
      if (lineMatchesPlayer(player, line, rosterPlayers)) {
        batting.push({ ...line, _gameId: game.id, _date: game.date });
      }
    }
  }
  return batting;
}

const MIN_AB = 3;

export function computeBattingTrendMovers(games, players) {
  if (!games?.length || !players?.length) {
    return { up: [], down: [], recentFrom: null, recentTo: null, priorFrom: null, priorTo: null };
  }

  const maxDate = games.reduce((max, g) => (g.date > max ? g.date : max), games[0].date);
  const recentFrom = addDays(maxDate, -30);
  const priorTo = addDays(recentFrom, -1);
  const priorFrom = addDays(recentFrom, -30);

  const recentGames = games.filter((g) => g.date >= recentFrom && g.date <= maxDate);
  const priorGames = games.filter((g) => g.date >= priorFrom && g.date <= priorTo);

  const movers = [];

  for (const player of players) {
    const recentLines = buildPlayerBattingLines(recentGames, player, players);
    const priorLines = buildPlayerBattingLines(priorGames, player, players);
    if (!recentLines.length && !priorLines.length) continue;

    const recent = aggregateBatting(recentLines);
    const prior = aggregateBatting(priorLines);
    if (recent.ab < MIN_AB || prior.ab < MIN_AB) continue;

    movers.push({
      id: player.id,
      number: player.number,
      name: player.name,
      recentGp: recent.gp,
      priorGp: prior.gp,
      recentAvg: recent.avg,
      priorAvg: prior.avg,
      deltaAvg: recent.avg - prior.avg,
      recentH: recent.h,
      recentAb: recent.ab,
      recentRbi: recent.rbi,
    });
  }

  const sorted = [...movers].sort((a, b) => b.deltaAvg - a.deltaAvg);
  return {
    up: sorted.filter((p) => p.deltaAvg > 0).slice(0, 5),
    down: sorted.filter((p) => p.deltaAvg < 0).sort((a, b) => a.deltaAvg - b.deltaAvg).slice(0, 5),
    recentFrom,
    recentTo: maxDate,
    priorFrom,
    priorTo,
  };
}
