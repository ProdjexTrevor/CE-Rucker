import { normalizeGames } from "./stats.js";

/** Load pre-built JSON (Vercel static / local dev). */
export async function loadDashboardData() {
  const [rosterRes, gamesRes] = await Promise.all([
    fetch("/data/roster.json"),
    fetch("/data/games.json"),
  ]);

  if (!rosterRes.ok || !gamesRes.ok) {
    throw new Error("Missing /data/roster.json or /data/games.json. Run npm run parse from the repo root.");
  }

  const roster = await rosterRes.json();
  const gamesPayload = await gamesRes.json();
  const games = normalizeGames(gamesPayload.games || []);

  return { roster, games, generatedAt: gamesPayload.generatedAt };
}
