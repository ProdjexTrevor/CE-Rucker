"""Audit CSV GP vs parsed PDF games per player."""
import json
import csv
from pathlib import Path
from collections import defaultdict

ROOT = Path(__file__).resolve().parents[1]
games = json.loads((ROOT / "data/games.json").read_text())["games"]
rows = list(csv.reader((ROOT / "Competitive Edge Rucker 13U Spring 2026 Stats.csv").open(encoding="utf-8-sig")))

def player_key(num, name):
    n = name.strip().lower()
    if num == 99:
        if "mcinvale" in n:
            return (99, "mcinvale")
        if "smith" in n:
            return (99, "smith")
    return (num, n.split()[-1] if n else "")

gp_pdf = defaultdict(lambda: {"games": set(), "names": set()})
for g in games:
    for b in g["batting"]:
        k = player_key(b["number"], b["name"])
        gp_pdf[k]["games"].add((g["date"], g["id"]))
        gp_pdf[k]["names"].add(b["name"])

print("PLAYER GP AUDIT (CSV = GameChanger season truth)")
print(f"{'#':>3} {'Name':<22} {'CSV':>4} {'PDF':>4} {'Diff':>5}  Notes")
print("-" * 70)

issues = []
for row in rows[2:]:
    if not row or not row[0].strip().isdigit():
        continue
    num = int(row[0])
    last = row[1].strip()
    first = row[2].strip()
    name = f"{first} {last}".strip() if first else last
    csv_gp = int(row[3]) if row[3].strip().isdigit() else 0
    key = (num, last.lower()) if num == 99 else (num, last.lower())
    if num == 99:
        key = (99, "smith" if last.lower() == "smith" else "mcinvale")
    info = gp_pdf.get(key, {"games": set(), "names": set()})
    pdf_gp = len(info["games"])
    diff = pdf_gp - csv_gp
    names = ", ".join(sorted(info["names"]))[:40]

    note = ""
    if diff == 0:
        note = "OK"
    elif diff > 0:
        note = f"PDF too high — names: {names}"
        issues.append((num, name, "high", diff, names))
    else:
        note = f"PDF missing {abs(diff)} games"
        issues.append((num, name, "low", diff, names))

    if csv_gp < 27:
        note += " | missed tournament (CSV)"

    print(f"{num:3} {name[:22]:22} {csv_gp:4} {pdf_gp:4} {diff:+5}  {note}")

print()
print(f"Team games in PDF: {len(games)}")
print(f"Players with issues: {len(issues)}")
for i in issues:
    print(" ", i)

# Dates per player with < 27 csv gp - which PDF dates should NOT have them?
print("\n--- Burris (23 CSV): PDF dates ---")
for d, gid in sorted(gp_pdf[32]["games"]):
    print(" ", d)
