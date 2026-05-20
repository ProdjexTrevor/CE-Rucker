"""Parse GameChanger season stats CSV into roster.json."""
from __future__ import annotations

import csv
import json
from datetime import datetime
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
CSV_PATH = ROOT / "Competitive Edge Rucker 13U Spring 2026 Stats.csv"
OUT_PATH = ROOT / "data" / "roster.json"

# Explicit column indices (header row has duplicate names)
COL = {
    "number": 0,
    "last": 1,
    "first": 2,
    "b_gp": 3,
    "b_pa": 4,
    "b_ab": 5,
    "b_avg": 6,
    "b_obp": 7,
    "b_ops": 8,
    "b_slg": 9,
    "b_h": 10,
    "b_2b": 12,
    "b_3b": 13,
    "b_hr": 14,
    "b_rbi": 15,
    "b_r": 16,
    "b_bb": 17,
    "b_so": 18,
    "b_sb": 25,
    "b_tb": 43,
    "p_ip": 54,
    "p_gp": 55,
    "p_w": 59,
    "p_l": 60,
    "p_sv": 61,
    "p_h": 65,
    "p_r": 66,
    "p_er": 67,
    "p_bb": 68,
    "p_so": 69,
    "p_hr": 112,
    "p_era": 72,
    "p_whip": 73,
    "f_tc": 148,
    "f_a": 149,
    "f_po": 150,
    "f_fpct": 151,
    "f_e": 152,
    "f_dp": 153,
    "f_tp": 154,
    "f_inn_c": 155,
    "f_pb": 156,
    "f_sb_allowed": 157,
    "f_sb_att": 158,
    "f_cs": 159,
    "f_cs_pct": 160,
    "f_pik": 161,
    "f_ci": 162,
    "pos_p": 163,
    "pos_c": 164,
    "pos_1b": 165,
    "pos_2b": 166,
    "pos_3b": 167,
    "pos_ss": 168,
    "pos_lf": 169,
    "pos_cf": 170,
    "pos_rf": 171,
    "pos_sf": 172,
    "f_total_inn": 173,
}


def cell(row: list[str], key: str) -> str:
    idx = COL[key]
    return row[idx].strip() if idx < len(row) else ""


def parse_float(val: str) -> float | None:
    val = (val or "").strip()
    if not val or val in ("-", "N/A"):
        return None
    if val.startswith("."):
        val = "0" + val
    try:
        return float(val.replace("%", ""))
    except ValueError:
        return None


def parse_int(val: str) -> int | None:
    val = (val or "").strip()
    if not val or val == "-":
        return None
    try:
        return int(float(val))
    except ValueError:
        return None


def main() -> None:
    rows = list(csv.reader(CSV_PATH.open(encoding="utf-8-sig")))
    players = []

    for row in rows[2:]:
        if not row or not row[0].strip().isdigit():
            continue
        last = cell(row, "last")
        if not last:
            continue

        number = int(cell(row, "number"))
        player = {
            "id": f"{number}-{last.lower()}",
            "number": number,
            "last": last,
            "first": cell(row, "first"),
            "name": f"{cell(row, 'first')} {last}".strip(),
            "batting": {
                "gp": parse_int(cell(row, "b_gp")),
                "pa": parse_int(cell(row, "b_pa")),
                "ab": parse_int(cell(row, "b_ab")),
                "avg": parse_float(cell(row, "b_avg")),
                "obp": parse_float(cell(row, "b_obp")),
                "ops": parse_float(cell(row, "b_ops")),
                "slg": parse_float(cell(row, "b_slg")),
                "h": parse_int(cell(row, "b_h")),
                "2b": parse_int(cell(row, "b_2b")),
                "3b": parse_int(cell(row, "b_3b")),
                "hr": parse_int(cell(row, "b_hr")),
                "rbi": parse_int(cell(row, "b_rbi")),
                "r": parse_int(cell(row, "b_r")),
                "bb": parse_int(cell(row, "b_bb")),
                "so": parse_int(cell(row, "b_so")),
                "sb": parse_int(cell(row, "b_sb")),
                "tb": parse_int(cell(row, "b_tb")),
            },
            "pitching": {
                "ip": parse_float(cell(row, "p_ip")),
                "gp": parse_int(cell(row, "p_gp")),
                "era": parse_float(cell(row, "p_era")),
                "whip": parse_float(cell(row, "p_whip")),
                "w": parse_int(cell(row, "p_w")),
                "l": parse_int(cell(row, "p_l")),
                "sv": parse_int(cell(row, "p_sv")),
                "h": parse_int(cell(row, "p_h")),
                "r": parse_int(cell(row, "p_r")),
                "er": parse_int(cell(row, "p_er")),
                "bb": parse_int(cell(row, "p_bb")),
                "so": parse_int(cell(row, "p_so")),
                "hr": parse_int(cell(row, "p_hr")),
            },
            "fielding": {
                "tc": parse_int(cell(row, "f_tc")),
                "a": parse_int(cell(row, "f_a")),
                "po": parse_int(cell(row, "f_po")),
                "fpct": parse_float(cell(row, "f_fpct")),
                "e": parse_int(cell(row, "f_e")),
                "dp": parse_int(cell(row, "f_dp")),
                "tp": parse_int(cell(row, "f_tp")),
                "catcher_inn": parse_float(cell(row, "f_inn_c")),
                "pb": parse_int(cell(row, "f_pb")),
                "sb_allowed": parse_int(cell(row, "f_sb_allowed")),
                "sb_att": cell(row, "f_sb_att") or None,
                "cs": parse_int(cell(row, "f_cs")),
                "cs_pct": parse_float(cell(row, "f_cs_pct")),
                "pik": parse_int(cell(row, "f_pik")),
                "ci": parse_int(cell(row, "f_ci")),
                "positions": {
                    "P": parse_float(cell(row, "pos_p")),
                    "C": parse_float(cell(row, "pos_c")),
                    "1B": parse_float(cell(row, "pos_1b")),
                    "2B": parse_float(cell(row, "pos_2b")),
                    "3B": parse_float(cell(row, "pos_3b")),
                    "SS": parse_float(cell(row, "pos_ss")),
                    "LF": parse_float(cell(row, "pos_lf")),
                    "CF": parse_float(cell(row, "pos_cf")),
                    "RF": parse_float(cell(row, "pos_rf")),
                    "SF": parse_float(cell(row, "pos_sf")),
                },
                "total_inn": parse_float(cell(row, "f_total_inn")),
            },
        }
        players.append(player)

    OUT_PATH.parent.mkdir(parents=True, exist_ok=True)
    payload = {
        "generatedAt": datetime.now().isoformat(),
        "team": "Competitive Edge Rucker 13U",
        "season": "Spring 2026",
        "players": players,
    }
    OUT_PATH.write_text(json.dumps(payload, indent=2), encoding="utf-8")
    print(f"Wrote {len(players)} players to {OUT_PATH}")


if __name__ == "__main__":
    main()
