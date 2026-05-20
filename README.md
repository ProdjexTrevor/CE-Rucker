# GameChanger Stat Dashboard

Small web app that parses **GameChanger box score PDFs** and the **season stats CSV**, then shows a filterable dashboard with **Rucker 13U player stats only**. Opponent box score lines are not stored or displayed—only your team's hitting and pitching lines are parsed. Game results (W/L and score) use the final score from each PDF.

## Quick start

1. **Install Python dependency** (PDF parsing):

   ```powershell
   pip install -r requirements.txt
   ```

2. **Parse data** (run after adding new PDFs or updating the CSV):

   ```powershell
   npm run parse
   ```

3. **Install Node dependencies** and run the app:

   ```powershell
   npm install
   cd server && npm install && cd ..
   cd client && npm install && cd ..
   npm run dev
   ```

4. Open **http://localhost:5173**

- API: http://localhost:3001  
- Drop new PDFs in the project folder, then run `npm run parse` again.

## Features

- **Filters:** player, date range  
- **Tabs:** Batting, Pitching, Fielding, Games list  
- **Trend periods:** full filtered range, last 60 days, last 30 days (from latest game in range)  
- **Fielding:** season totals from CSV (box score PDFs do not include fielding lines)  
- **Game-by-game chart:** hits per game for selected player  

## Data files

| File | Purpose |
|------|---------|
| `*.pdf` | GameChanger box scores |
| `Competitive Edge Rucker 13U Spring 2026 Stats.csv` | Season stats export |
| `data/games.json` | Parsed games (generated) |
| `data/roster.json` | Parsed roster (generated) |

## Production build

```powershell
npm run parse
cd client && npm run build && cd ..
npm start
```

Serves the built UI from the API on port 3001.
