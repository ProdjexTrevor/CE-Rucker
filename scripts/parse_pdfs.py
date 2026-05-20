"""Parse GameChanger box score PDFs into games.json."""
from __future__ import annotations

import json
import re
from dataclasses import asdict, dataclass
from datetime import datetime
from pathlib import Path

from pypdf import PdfReader

ROOT = Path(__file__).resolve().parents[1]
PDF_DIR = ROOT
OUT_PATH = ROOT / "data" / "games.json"

# Roster jersey numbers from season CSV
ROSTER_NUMBERS = {1, 3, 5, 7, 8, 10, 21, 22, 23, 26, 32, 42, 99}
ROSTER_LAST_NAMES: set[str] = set()
ROSTER_BY_NUMBER: dict[int, str] = {}


def load_roster() -> None:
    import csv

    global ROSTER_LAST_NAMES, ROSTER_BY_NUMBER
    csv_path = ROOT / "Competitive Edge Rucker 13U Spring 2026 Stats.csv"
    if not csv_path.exists():
        return
    rows = list(csv.reader(csv_path.open(encoding="utf-8-sig")))
    names: set[str] = set()
    by_num: dict[int, str] = {}
    for row in rows[2:]:
        if row and row[0].strip().isdigit() and row[1].strip():
            num = int(row[0])
            last = row[1].strip().lower()
            names.add(last)
            by_num[num] = last
    ROSTER_LAST_NAMES = names
    ROSTER_BY_NUMBER = by_num

MONTHS = {
    "jan": 1,
    "feb": 2,
    "mar": 3,
    "apr": 4,
    "may": 5,
    "jun": 6,
    "jul": 7,
    "aug": 8,
    "sep": 9,
    "oct": 10,
    "nov": 11,
    "dec": 12,
}


@dataclass
class BattingLine:
    name: str
    number: int
    position: str | None
    ab: int
    r: int
    h: int
    rbi: int
    bb: int
    so: int


@dataclass
class PitchingLine:
    name: str
    number: int
    ip: float
    h: int
    r: int
    er: int
    bb: int
    so: int
    hr: int


@dataclass
class Game:
    id: str
    filename: str
    date: str
    opponent: str
    home_away: str
    our_score: int
    opp_score: int
    result: str
    batting: list[dict]
    pitching: list[dict]
    notes: str


# Position may be glued to first stat: "A Batcheler #3 (CF)3 2 2 1 0 0"
BATTING_RE = re.compile(
    r"^(.+?)\s+#(\d+)(?:\s*\(([^)]+)\))?\s*(\d+)\s+(\d+)\s+(\d+)\s+(\d+)\s+(\d+)\s+(\d+)\s*$"
)
PITCHING_RE = re.compile(
    r"^(.+?)\s+#(\d+)\s+([\d.]+)\s+(\d+)\s+(\d+)\s+(\d+)\s+(\d+)\s+(\d+)\s+(\d+)\s*$"
)
# PDF text often merges jersey # with IP: "#211.0" = #21 + 1.0 IP
PITCHING_MERGED_RE = re.compile(
    r"^(.+?)\s+#([^\s]+)\s+(\d+)\s+(\d+)\s+(\d+)\s+(\d+)\s+(\d+)\s+(\d+)\s*$"
)
DATE_IN_TEXT_RE = re.compile(
    r"(?:Monday|Tuesday|Wednesday|Thursday|Friday|Saturday|Sunday)\s+"
    r"(\w+)\s+(\d{1,2}),\s+(\d{4})"
)
DATE_IN_FILE_RE = re.compile(r"_([A-Za-z]{3})_(\d{1,2})_(\d{4})\.pdf$", re.I)
SCORE_HEADER_RE = re.compile(r"(\d+)\s*-\s*(\d+)")


def parse_date_from_filename(filename: str) -> str | None:
    m = DATE_IN_FILE_RE.search(filename)
    if not m:
        return None
    month = MONTHS.get(m.group(1).lower()[:3])
    if not month:
        return None
    return f"{int(m.group(3)):04d}-{month:02d}-{int(m.group(2)):02d}"


def parse_date_from_text(text: str) -> str | None:
    m = DATE_IN_TEXT_RE.search(text)
    if not m:
        return None
    month = MONTHS.get(m.group(1).lower()[:3])
    if not month:
        return None
    return f"{int(m.group(3)):04d}-{month:02d}-{int(m.group(2)):02d}"


def parse_opponent_from_filename(filename: str) -> str:
    base = filename.replace(".pdf", "")
    # Strip trailing _Mon_DD_YYYY from slug
    base = re.sub(r"_[A-Za-z]{3}_\d{1,2}_\d{4}$", "", base, flags=re.I)
    if "_vs_" in base.lower():
        parts = re.split(r"_vs_", base, flags=re.I)
        if "competitiveedgerucker" in parts[0].lower().replace(" ", ""):
            return humanize_team(parts[1])
        return humanize_team(parts[0])
    return base


def humanize_team(slug: str) -> str:
    s = re.sub(r"(\d+)([A-Za-z])", r"\1 \2", slug)
    s = re.sub(r"([a-z])([A-Z])", r"\1 \2", s)
    return s.replace("_", " ").strip()


def ip_to_outs(ip: float) -> int:
    whole = int(ip)
    partial = round((ip - whole) * 10)
    return whole * 3 + partial


def outs_to_ip(outs: int) -> float:
    whole, rem = divmod(outs, 3)
    return round(whole + rem / 10, 1) if rem else float(whole)


def name_matches_roster(number: int, name: str) -> bool:
    """Match full or truncated PDF names (e.g. 'P Thom' -> Thomas)."""
    if number not in ROSTER_NUMBERS:
        return False
    lower = name.lower()
    expected = ROSTER_BY_NUMBER.get(number, "")
    if expected:
        if expected in lower:
            return True
        # PDF truncates: Thom->Thomas, Batch->Batcheler, Ruck->Rucker, Willia->Williams
        if len(expected) >= 4 and expected[:4] in lower:
            return True
        if len(expected) >= 3 and expected[:3] in lower:
            return True
    return any(last in lower or (len(last) >= 4 and last[:4] in lower) for last in ROSTER_LAST_NAMES)


def _valid_ip_part(ip_str: str) -> bool:
    if not ip_str:
        return False
    if "." not in ip_str:
        return True
    parts = ip_str.split(".", 1)
    return len(parts) == 2 and parts[1] in ("0", "1", "2")


def split_jersey_and_ip(blob: str) -> tuple[int, float] | None:
    """Parse '#211.0' or '#105.110' (jersey+IP+H merged) into jersey and IP."""
    blob = blob.strip()
    if not blob:
        return None
    for num in sorted(ROSTER_NUMBERS, key=lambda n: len(str(n)), reverse=True):
        prefix = str(num)
        if not blob.startswith(prefix):
            continue
        rest = blob[len(prefix) :]
        if not rest:
            continue
        # Trim trailing digits that belong to the H column when merged (e.g. 105.110 -> 10, 5.1)
        for trim in range(0, len(rest) + 1):
            ip_part = rest[: len(rest) - trim] if trim else rest
            if not ip_part:
                continue
            if ip_part[0] == ".":
                ip_part = "0" + ip_part
            if not _valid_ip_part(ip_part):
                continue
            try:
                return num, float(ip_part)
            except ValueError:
                continue
    return None


def is_our_team_header(line: str) -> bool:
    lower = line.lower()
    return ("competitive" in lower or "rucker" in lower or "cmpt" in lower) and "ab" in lower.replace(" ", "")


def parse_batting_line(line: str) -> BattingLine | None:
    line = line.strip()
    if line.lower().startswith("totals"):
        return None
    m = BATTING_RE.match(line)
    if not m:
        return None
    num = int(m.group(2))
    pname = m.group(1).strip()
    if not name_matches_roster(num, pname):
        return None
    return BattingLine(
        name=pname,
        number=num,
        position=m.group(3),
        ab=int(m.group(4)),
        r=int(m.group(5)),
        h=int(m.group(6)),
        rbi=int(m.group(7)),
        bb=int(m.group(8)),
        so=int(m.group(9)),
    )


def parse_pitching_line(line: str) -> PitchingLine | None:
    line = line.strip()
    if line.lower().startswith("totals"):
        return None

    pname: str | None = None
    num: int | None = None
    ip: float | None = None
    stats: tuple[int, ...] | None = None

    m = PITCHING_RE.match(line)
    if m:
        pname = m.group(1).strip()
        num = int(m.group(2))
        ip = float(m.group(3))
        stats = tuple(int(m.group(i)) for i in range(4, 10))  # H R ER BB SO HR
    else:
        mm = PITCHING_MERGED_RE.match(line)
        if mm:
            pname = mm.group(1).strip()
            parsed = split_jersey_and_ip(mm.group(2))
            if parsed:
                num, ip = parsed
                stats = tuple(int(mm.group(i)) for i in range(3, 9))

    if not pname or num is None or ip is None or not stats:
        return None
    if not name_matches_roster(num, pname):
        return None
    return PitchingLine(
        name=pname,
        number=num,
        ip=ip,
        h=stats[0],
        r=stats[1],
        er=stats[2],
        bb=stats[3],
        so=stats[4],
        hr=stats[5],
    )


def extract_scores_and_location(text: str) -> tuple[int, int, str, str]:
    """Return our_score, opp_score, home_away, result."""
    home_away = "unknown"
    if re.search(r"\bHome\b", text):
        home_away = "home"
    elif re.search(r"\bAway\b", text):
        home_away = "away"

    lines = text.split("\n")
    our_score, opp_score = 0, 0
    for i, line in enumerate(lines[:15]):
        m = SCORE_HEADER_RE.search(line)
        if m and i < 8:
            a, b = int(m.group(1)), int(m.group(2))
            context = "\n".join(lines[i : i + 6]).lower()
            if "cmpt" in context or "competitive" in context:
                if home_away == "home":
                    our_score, opp_score = a, b
                elif home_away == "away":
                    our_score, opp_score = b, a
                else:
                    our_score, opp_score = a, b
            else:
                if home_away == "home":
                    our_score, opp_score = b, a
                elif home_away == "away":
                    our_score, opp_score = a, b
                else:
                    our_score, opp_score = b, a
            # PDF header order is inverted vs actual CMPT result for this export
            our_score, opp_score = opp_score, our_score
            break

    if our_score > opp_score:
        result = "W"
    elif our_score < opp_score:
        result = "L"
    else:
        result = "T"
    return our_score, opp_score, home_away, result


def parse_pdf(path: Path) -> Game | None:
    text = PdfReader(str(path)).pages[0].extract_text() or ""
    date = parse_date_from_text(text) or parse_date_from_filename(path.name)
    if not date:
        return None

    opponent = parse_opponent_from_filename(path.name)
    our_score, opp_score, home_away, result = extract_scores_and_location(text)

    batting: list[BattingLine] = []
    pitching: list[PitchingLine] = []
    # Only parse our team's box score blocks (skip opponent batting/pitching entirely)
    bat_phase = "off"  # off | seek | ours | done
    pit_phase = "off"

    for raw_line in text.split("\n"):
        line = raw_line.strip()
        upper = line.upper()
        if upper == "BATTING":
            bat_phase = "seek"
            continue
        if upper.startswith("PITCHING"):
            bat_phase = "done"
            pit_phase = "seek"
            continue
        if upper.startswith("2B:") or upper.startswith("W:") or "Scorekeeping" in line:
            bat_phase = "done"
            pit_phase = "done"
            continue

        if bat_phase == "seek":
            if is_our_team_header(line):
                bat_phase = "ours"
            elif parse_batting_line(line):
                bat_phase = "ours"
        if bat_phase == "ours":
            if line.lower().startswith("totals"):
                bat_phase = "done"
            else:
                bl = parse_batting_line(line)
                if bl:
                    batting.append(bl)
            continue

        if pit_phase == "seek":
            lower = line.lower()
            if is_our_team_header(line) or (
                "competitiv" in lower and "ip" in lower.replace(" ", "")
            ):
                pit_phase = "ours"
            elif parse_pitching_line(line):
                pit_phase = "ours"
        if pit_phase == "ours":
            if line.lower().startswith("totals"):
                pit_phase = "done"
            else:
                pl = parse_pitching_line(line)
                if pl:
                    pitching.append(pl)

    game_id = f"{date}_{path.stem[:40]}"

    return Game(
        id=game_id,
        filename=path.name,
        date=date,
        opponent=opponent,
        home_away=home_away,
        our_score=our_score,
        opp_score=opp_score,
        result=result,
        batting=[asdict(b) for b in batting],
        pitching=[asdict(p) for p in pitching],
        notes="",
    )


def main() -> None:
    load_roster()

    games: list[dict] = []
    errors: list[str] = []

    for pdf in sorted(PDF_DIR.glob("*.pdf")):
        try:
            game = parse_pdf(pdf)
            if game:
                games.append(asdict(game))
            else:
                errors.append(f"No date: {pdf.name}")
        except Exception as e:
            errors.append(f"{pdf.name}: {e}")

    games.sort(key=lambda g: g["date"])
    OUT_PATH.parent.mkdir(parents=True, exist_ok=True)
    payload = {
        "generatedAt": datetime.now().isoformat(),
        "gameCount": len(games),
        "errors": errors,
        "games": games,
    }
    OUT_PATH.write_text(json.dumps(payload, indent=2), encoding="utf-8")
    print(f"Wrote {len(games)} games to {OUT_PATH}")
    if errors:
        print("Errors:", errors[:5])


if __name__ == "__main__":
    main()
