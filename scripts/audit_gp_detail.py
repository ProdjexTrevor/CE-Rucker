"""Detailed #99 and low-GP audit."""
import json
import csv
from pathlib import Path
from collections import defaultdict

ROOT = Path(__file__).resolve().parents[1]
games = json.loads((ROOT / "data/games.json").read_text())["games"]

# Per player key: number + normalized name
def key(b):
    return (b["number"], b["name"].strip().lower())

by_player = defaultdict(lambda: {"games": set(), "lines": 0})
for g in games:
    gid = (g["date"], g["id"])
    for b in g["batting"]:
        k = key(b)
        by_player[k]["games"].add(gid)
        by_player[k]["lines"] += 1

rows = list(csv.reader((ROOT / "Competitive Edge Rucker 13U Spring 2026 Stats.csv").open(encoding="utf-8-sig")))
csv_players = []
for row in rows[2:]:
    if not row or not row[0].strip().isdigit():
        continue
    num = int(row[0])
    last = row[1].strip()
    first = row[2].strip()
    name = f"{first} {last}".strip() if first else last
    csv_players.append((num, name, int(row[3])))

print("=== By name in games.json ===")
for (num, pname), info in sorted(by_player.items(), key=lambda x: (x[0][0], x[0][1])):
    if num == 99 or num in (5, 7, 32, 42):
        print(f"#{num} {pname}: {len(info['games'])} games, {info['lines']} batting lines")

print("\n=== #99 lines per game (who appears) ===")
for g in sorted(games, key=lambda x: x["date"]):
    names = [b["name"] for b in g["batting"] if b["number"] == 99]
    if names:
        print(f"  {g['date']} {g['id'][:40]}: {names}")

print("\n=== Games with #99 but NO Smith/McInvale name ===")
for g in games:
    for b in g["batting"]:
        if b["number"] == 99:
            n = b["name"].lower()
            if "smith" not in n and "mcinvale" not in n and "e smith" not in n:
                print(f"  WARN {g['date']}: #{b['number']} {b['name']}")
