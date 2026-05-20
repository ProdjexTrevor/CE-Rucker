# GameChanger Stat Dashboard

**React** dashboard for **Competitive Edge Rucker 13U** — filterable batting, pitching, and fielding stats. Built for **Vercel** (static hosting). All dashboard logic runs in the browser.

Opponent box score lines are not stored—only your team's lines from GameChanger PDFs. Fielding comes from the season CSV.

## Architecture

| Layer | Technology | Where it runs |
|-------|------------|---------------|
| **UI** | React + Vite | Browser / Vercel CDN |
| **Stats** | JavaScript (`client/src/lib/stats.js`) | Browser |
| **Data** | `client/public/data/*.json` | Committed after parse |
| **PDF/CSV import** | Python (`scripts/`) | **Your machine only** (optional) |

Python is **not** used in production. It only regenerates JSON when you add PDFs or update the CSV locally.

## Deploy to Vercel

1. Push this repo to GitHub ([CE-Rucker](https://github.com/ProdjexTrevor/CE-Rucker)).
2. In [Vercel](https://vercel.com), **Import Project** → select the repo.
3. Use these settings (or rely on root `vercel.json`):

   - **Root Directory:** repository root (default)
   - **Build Command:** `npm run build --prefix client`
   - **Output Directory:** `client/dist`
   - **Install Command:** `npm install --prefix client`

4. Deploy. The app loads `/data/games.json` and `/data/roster.json` from the static build.

**Updating stats after new games:** On your PC run `npm run parse`, commit the updated `data/*.json` and `client/public/data/*.json`, and push. Vercel will rebuild.

### Deploy only the client folder (alternative)

Set **Root Directory** to `client` and use `client/vercel.json`. Same result.

## Local development

1. **Parse data** (after adding PDFs or CSV):

   ```powershell
   pip install -r requirements.txt
   npm run parse
   ```

2. **Run the React app:**

   ```powershell
   cd client
   npm install
   npm run dev
   ```

3. Open **http://localhost:5173**

No Express server required for normal use.

### Optional: local Express API

The `server/` folder is legacy for local API testing. The React app no longer depends on it.

```powershell
cd server && npm install && npm run dev
```

## Features

- **Filters:** player, date range
- **Tabs:** Home (trends), Batting, Pitching, Fielding, Games
- **Trend periods:** filtered range, last 60 days, last 30 days
- **Fielding:** full season from CSV
- **Shared jersey #99:** Smith vs McInvale matched by name

## Data files

| File | Purpose |
|------|---------|
| `*.pdf` | GameChanger box scores (parse locally) |
| `Competitive Edge Rucker 13U Spring 2026 Stats.csv` | Season export |
| `data/games.json` | Parsed games → copied to `client/public/data/` |
| `data/roster.json` | Parsed roster → copied to `client/public/data/` |

## Scripts

| Command | Description |
|---------|-------------|
| `npm run parse` | Python PDF + CSV → JSON + sync to `client/public/data` |
| `npm run build` | Production build (`client/dist`) |
| `npm run dev` | Vite dev server (client only) |
