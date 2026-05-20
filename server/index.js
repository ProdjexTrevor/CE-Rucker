import cors from "cors";
import express from "express";
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";
import {
  aggregateBatting,
  aggregatePitching,
  battingTrendMovers,
  buildPlayerGameLines,
  filterGamesByDate,
  findRosterPlayer,
  gameTrendSeries,
  periodCutoff,
} from "./stats.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.join(__dirname, "..");
const DATA = path.join(ROOT, "data");

const app = express();
app.use(cors());
app.use(express.json());
app.use("/data", express.static(DATA));

function readJson(file) {
  return JSON.parse(fs.readFileSync(path.join(DATA, file), "utf-8"));
}

let roster = null;
let gamesPayload = null;

function reloadData() {
  roster = readJson("roster.json");
  gamesPayload = readJson("games.json");
}

reloadData();

app.get("/api/health", (_req, res) => res.json({ ok: true }));

app.post("/api/reload", (_req, res) => {
  try {
    reloadData();
    res.json({ ok: true, gameCount: gamesPayload.games.length });
  } catch (e) {
    res.status(500).json({ error: String(e) });
  }
});

app.get("/api/roster", (_req, res) => {
  res.json(roster);
});

app.get("/api/trends/batting", (req, res) => {
  const games = gamesPayload.games;
  const movers = battingTrendMovers(games, roster.players);
  res.json(movers);
});

app.get("/api/games", (req, res) => {
  const { from, to } = req.query;
  let games = gamesPayload.games;
  games = filterGamesByDate(games, from, to);
  res.json({
    generatedAt: gamesPayload.generatedAt,
    games: games.map((g) => ({
      id: g.id,
      date: g.date,
      result: g.result,
      score: `${g.our_score}-${g.opp_score}`,
      home_away: g.home_away,
      batting: g.batting,
      pitching: g.pitching,
    })),
  });
});

app.get("/api/stats", (req, res) => {
  const playerParam = req.query.player || null;
  const { from, to } = req.query;

  let games = filterGamesByDate(gamesPayload.games, from, to);
  const player = playerParam ? findRosterPlayer(roster.players, playerParam) : null;
  const rosterPlayers = roster.players;

  const periods = ["season", "twoMonths", "lastMonth"];
  const periodStats = {};

  for (const period of periods) {
    let periodGames = games;
    const cutoff = periodCutoff(games, period);
    if (cutoff) {
      periodGames = games.filter((g) => g.date >= cutoff);
    }

    if (player) {
      const { batting, pitching } = buildPlayerGameLines(periodGames, player, rosterPlayers);
      periodStats[period] = {
        games: periodGames.length,
        batting: aggregateBatting(batting),
        pitching: aggregatePitching(pitching),
        fielding: player?.fielding ?? null,
      };
    } else {
      const allBatting = [];
      const allPitching = [];
      for (const g of periodGames) {
        for (const b of g.batting) allBatting.push({ ...b, _gameId: g.id });
        for (const p of g.pitching) allPitching.push({ ...p, _gameId: g.id });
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
    const { batting } = buildPlayerGameLines(games, player, rosterPlayers);
    trends = gameTrendSeries(batting);
  }

  res.json({
    player,
    filters: { from: from ?? null, to: to ?? null, player: playerParam },
    periodStats,
    trends,
    seasonFielding: player?.fielding ?? null,
  });
});

const dist = path.join(ROOT, "client", "dist");
if (fs.existsSync(dist)) {
  app.use(express.static(dist));
  app.get("*", (_req, res) => {
    res.sendFile(path.join(dist, "index.html"));
  });
}

const port = process.env.PORT || 3001;
app.listen(port, () => {
  console.log(`API http://localhost:${port}`);
  console.log(`Games: ${gamesPayload.games.length}, Players: ${roster.players.length}`);
});
