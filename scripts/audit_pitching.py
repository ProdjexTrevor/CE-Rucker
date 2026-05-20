"""Audit pitching: CSV vs parsed PDFs."""
import json
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
roster = json.loads((ROOT / "data/roster.json").read_text())["players"]
games = json.loads((ROOT / "data/games.json").read_text())["games"]

print("=== Season CSV pitching (IP > 0) ===")
for p in sorted(roster, key=lambda x: x["number"]):
    ip = p["pitching"].get("ip") or 0
    if ip > 0:
        print(f"#{p['number']} {p['name']}: {ip} IP, GP={p['pitching'].get('gp')}")

pitch_by_player = {}
for g in games:
    for pl in g["pitching"]:
        n = pl["number"]
        if n not in pitch_by_player:
            pitch_by_player[n] = {"name": pl["name"], "lines": 0}
        pitch_by_player[n]["lines"] += 1

print("\n=== Parsed from PDF box scores ===")
for n in sorted(pitch_by_player):
    print(f"#{n} {pitch_by_player[n]['name']}: {pitch_by_player[n]['lines']} game lines")

print("\n=== CSV pitchers MISSING from parsed games ===")
for p in sorted(roster, key=lambda x: x["number"]):
    ip = p["pitching"].get("ip") or 0
    if ip > 0 and p["number"] not in pitch_by_player:
        print(f"MISSING: #{p['number']} {p['name']} - {ip} IP in CSV")

print(f"\n=== Games with zero pitching parsed: {sum(1 for g in games if not g['pitching'])} / {len(games)} ===")
