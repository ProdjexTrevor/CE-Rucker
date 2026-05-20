"""Generate team insights from parsed data."""
import json
from pathlib import Path
from collections import defaultdict

ROOT = Path(__file__).resolve().parents[1]
games = json.loads((ROOT / "data/games.json").read_text())["games"]
roster = json.loads((ROOT / "data/roster.json").read_text())["players"]


def line_matches(p, line):
    if line["number"] != p["number"]:
        return False
    dupes = sum(1 for x in roster if x["number"] == p["number"])
    if dupes <= 1:
        return True
    last = p["last"].lower()
    name = line["name"].lower()
    return last in name or (len(last) >= 4 and last[:4] in name)


def ip_outs(ip):
    w = int(ip)
    r = round((ip - w) * 10)
    return w * 3 + r


def outs_to_ip(outs):
    w, r = divmod(outs, 3)
    return w + r / 10 if r else float(w)


w = sum(1 for g in games if g["result"] == "W")
l = sum(1 for g in games if g["result"] == "L")
t = sum(1 for g in games if g["result"] == "T")
rs = sum(g["our_score"] for g in games)
ra = sum(g["opp_score"] for g in games)

print("=== TEAM ===")
print(f"Record: {w}-{l}-{t} ({len(games)} games)")
print(f"Runs: {rs} scored, {ra} allowed (+{rs - ra})")
print(f"Avg per game: {rs/len(games):.1f} RS / {ra/len(games):.1f} RA")

for res in ["W", "L", "T"]:
    gs = [g for g in games if g["result"] == res]
    if gs:
        print(
            f"  In {res}s: {len(gs)}g, avg {sum(g['our_score'] for g in gs)/len(gs):.1f} RS, "
            f"{sum(g['opp_score'] for g in gs)/len(gs):.1f} RA"
        )

close = [g for g in games if abs(g["our_score"] - g["opp_score"]) <= 1]
cw = sum(1 for g in close if g["result"] == "W")
print(f"One-run games: {len(close)} ({cw}-{len(close)-cw})")
print(f"Blowout W (5+ margin): {sum(1 for g in games if g['our_score']-g['opp_score']>=5)}")
print(f"Blowout L (5+ margin): {sum(1 for g in games if g['opp_score']-g['our_score']>=5)}")

by_month = defaultdict(lambda: {"w": 0, "l": 0, "n": 0, "rs": 0, "ra": 0})
for g in games:
    m = g["date"][:7]
    by_month[m]["n"] += 1
    by_month[m]["rs"] += g["our_score"]
    by_month[m]["ra"] += g["opp_score"]
    if g["result"] == "W":
        by_month[m]["w"] += 1
    elif g["result"] == "L":
        by_month[m]["l"] += 1
print("\nBy month:")
for m in sorted(by_month):
    d = by_month[m]
    print(f"  {m}: {d['w']}-{d['l']} ({d['n']}g) +{d['rs']-d['ra']} run diff")

# Per-game team hitting from box scores
game_team = []
for g in games:
    ab = h = r = rbi = bb = so = 0
    for b in g["batting"]:
        ab += b["ab"]
        h += b["h"]
        r += b["r"]
        rbi += b["rbi"]
        bb += b["bb"]
        so += b["so"]
    game_team.append(
        {
            "date": g["date"],
            "result": g["result"],
            "avg": h / ab if ab else 0,
            "h": h,
            "ab": ab,
            "r": r,
            "score": g["our_score"],
        }
    )

hot_wins = sorted(
    [x for x in game_team if x["result"] == "W" and x["ab"] >= 10],
    key=lambda x: x["avg"],
    reverse=True,
)[:3]
print("\nBest hitting games in wins (box score):")
for x in hot_wins:
    print(f"  {x['date']} {x['h']}/{x['ab']} ({x['avg']:.3f}) scored {x['score']}")

print("\n=== CSV BATTING STANDOUTS ===")
for label, key, min_ab in [
    ("OPS", "ops", 20),
    ("AVG", "avg", 25),
    ("OBP", "obp", 20),
    ("SB", "sb", 5),
]:
    rows = [
        (p["name"], p["batting"].get(key), p["batting"].get("gp"))
        for p in roster
        if (p["batting"].get("ab") or 0) >= min_ab or key == "sb"
    ]
    rows = [r for r in rows if r[1] is not None]
    rows.sort(key=lambda x: x[1], reverse=True)
    print(f"Top {label}: {', '.join(f'{n} ({v})' for n,v,_ in rows[:3])}")

print("\n=== POWER / SPEED ===")
for p in roster:
    b = p["batting"]
    if not b.get("ab"):
        continue
    iso = (b.get("slg") or 0) - (b.get("avg") or 0)
    if (b.get("hr") or 0) >= 3 or iso >= 0.35:
        print(f"  {p['name']}: {b.get('hr')} HR, ISO~{iso:.3f}, {b.get('sb')} SB")

print("\n=== PLATE DISCIPLINE ===")
for p in roster:
    b = p["batting"]
    if (b.get("ab") or 0) < 30:
        continue
    bbk = (b.get("bb") or 0) / (b["so"] or 1)
    if (b.get("bb") or 0) >= 15 or bbk >= 1.5:
        print(f"  {p['name']}: {b.get('bb')} BB, {b.get('so')} K, BB/K={bbk:.2f}, OBP {b.get('obp'):.3f}")

print("\n=== PITCHING (CSV) ===")
for p in sorted(roster, key=lambda x: x["pitching"].get("ip") or 0, reverse=True):
    pt = p["pitching"]
    if (pt.get("ip") or 0) < 5:
        continue
    print(
        f"  {p['name']}: {pt['ip']} IP, ERA {pt.get('era')}, WHIP {pt.get('whip')}, "
        f"{pt.get('w')}-{pt.get('l')}, {pt.get('so')} K"
    )

print("\n=== FIELDING ===")
for p in sorted(roster, key=lambda x: x["fielding"].get("e") or 0, reverse=True)[:4]:
    f = p["fielding"]
    if (f.get("e") or 0) >= 4:
        print(f"  {p['name']}: {f.get('e')} E, FPCT {f.get('fpct'):.3f}, {f.get('tc')} TC")

thomas = next(p for p in roster if p["number"] == 21)
f = thomas["fielding"]
print(
    f"  Catcher workload (Thomas): {f['positions'].get('C')} inn, "
    f"PB {f.get('pb')}, SB allowed {f.get('sb_att')}, CS% {f.get('cs_pct')}"
)

print("\n=== ROSTER DEPTH / AVAILABILITY ===")
full = [p for p in roster if (p["batting"].get("gp") or 0) >= 27]
part = [p for p in roster if (p["batting"].get("gp") or 0) < 27]
print(f"Full season (27 GP): {len(full)} players")
for p in sorted(part, key=lambda x: x["batting"]["gp"], reverse=True):
    print(f"  {p['name']}: {p['batting']['gp']} GP")

print("\n=== RBI vs RUNS (CSV) ===")
for p in roster:
    b = p["batting"]
    if (b.get("rbi") or 0) >= 18 and (b.get("r") or 0) >= 15:
        print(f"  {p['name']}: {b['rbi']} RBI, {b['r']} R — run producer")

# RISP from CSV if in data - check
print("\n=== BA/RISP (CSV, clutch indicator) ===")
risp = [(p["name"], p["batting"].get("avg"), None) for p in roster]
# parse from csv not in roster json - skip or read csv
import csv
rows = list(csv.reader((ROOT / "Competitive Edge Rucker 13U Spring 2026 Stats.csv").open(encoding="utf-8-sig")))
# BA/RISP col 39
for row in rows[2:]:
    if not row or not row[0].strip().isdigit():
        continue
    name = f"{row[2]} {row[1]}".strip()
    risp_val = row[39].strip() if len(row) > 39 else ""
    avg = row[6].strip()
    if risp_val and risp_val not in ("-", "") and risp_val != "0.000":
        try:
            rv = float(risp_val if not risp_val.startswith(".") else "0" + risp_val)
            av = float(avg if not avg.startswith(".") else "0" + avg)
            diff = rv - av
            if abs(diff) >= 0.08 and int(row[5] or 0) >= 25:
                print(f"  {name}: AVG {av:.3f}, RISP {rv:.3f} ({diff:+.3f})")
        except ValueError:
            pass
