export function fmtAvg(n) {
  if (n == null || Number.isNaN(n)) return ".000";
  return n.toFixed(3).replace(/^0/, "") || ".000";
}

export function fmtDelta(n) {
  if (n == null || Number.isNaN(n)) return "—";
  const sign = n >= 0 ? "+" : "-";
  const abs = Math.abs(n).toFixed(3).replace(/^0/, "") || ".000";
  return `${sign}${abs}`;
}

export function fmtPct(n) {
  if (n == null) return "—";
  // GameChanger CSV mixes decimal (0.848) and whole-percent (20.45) values
  const pct = n > 1 ? n : n * 100;
  return pct.toFixed(1) + "%";
}

export function fmtIp(n) {
  if (n == null) return "0.0";
  return Number(n).toFixed(1);
}

export function fmtEra(n) {
  if (n == null) return "—";
  return Number(n).toFixed(2);
}
