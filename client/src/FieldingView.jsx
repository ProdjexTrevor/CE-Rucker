import { fmtPct } from "./utils";

function fmtInn(n) {
  if (n == null || n === 0) return "—";
  return Number(n).toFixed(1);
}

function primaryPositions(positions) {
  if (!positions) return "—";
  const entries = Object.entries(positions)
    .filter(([, inn]) => inn != null && inn > 0)
    .sort((a, b) => b[1] - a[1]);
  if (!entries.length) return "—";
  return entries.map(([pos, inn]) => `${pos} ${fmtInn(inn)}`).join(", ");
}

function FieldingDetail({ f }) {
  if (!f) return <p className="muted">No fielding data for this player.</p>;
  return (
    <>
      <div className="stat-grid stat-grid-wide">
        <div className="stat-card highlight">
          <span className="stat-label">FPCT</span>
          <span className="stat-value mono">{f.fpct != null ? fmtPct(f.fpct) : "—"}</span>
        </div>
        <div className="stat-card">
          <span className="stat-label">TC</span>
          <span className="stat-value mono">{f.tc ?? "—"}</span>
        </div>
        <div className="stat-card">
          <span className="stat-label">PO</span>
          <span className="stat-value mono">{f.po ?? "—"}</span>
        </div>
        <div className="stat-card">
          <span className="stat-label">A</span>
          <span className="stat-value mono">{f.a ?? "—"}</span>
        </div>
        <div className="stat-card">
          <span className="stat-label">E</span>
          <span className="stat-value mono">{f.e ?? "—"}</span>
        </div>
        <div className="stat-card">
          <span className="stat-label">DP</span>
          <span className="stat-value mono">{f.dp ?? "—"}</span>
        </div>
        <div className="stat-card">
          <span className="stat-label">TP</span>
          <span className="stat-value mono">{f.tp ?? "—"}</span>
        </div>
        <div className="stat-card">
          <span className="stat-label">Total INN</span>
          <span className="stat-value mono">{fmtInn(f.total_inn)}</span>
        </div>
      </div>
      <div className="fielding-positions panel-inner">
        <h4>Innings by position</h4>
        <div className="pos-grid">
          {["P", "C", "1B", "2B", "3B", "SS", "LF", "CF", "RF", "SF"].map((pos) => (
            <span key={pos} className={f.positions?.[pos] > 0 ? "pos-chip active" : "pos-chip"}>
              {pos} <strong>{fmtInn(f.positions?.[pos])}</strong>
            </span>
          ))}
        </div>
      </div>
      {(f.catcher_inn > 0 || f.pb > 0 || f.sb_att) && (
        <div className="fielding-catcher panel-inner">
          <h4>Catching</h4>
          <div className="stat-grid">
            <div className="stat-card">
              <span className="stat-label">C INN</span>
              <span className="stat-value mono">{fmtInn(f.catcher_inn)}</span>
            </div>
            <div className="stat-card">
              <span className="stat-label">PB</span>
              <span className="stat-value mono">{f.pb ?? 0}</span>
            </div>
            <div className="stat-card">
              <span className="stat-label">SB-ATT</span>
              <span className="stat-value mono">{f.sb_att ?? "—"}</span>
            </div>
            <div className="stat-card">
              <span className="stat-label">CS</span>
              <span className="stat-value mono">{f.cs ?? "—"}</span>
            </div>
            <div className="stat-card">
              <span className="stat-label">CS%</span>
              <span className="stat-value mono">{f.cs_pct != null ? fmtPct(f.cs_pct) : "—"}</span>
            </div>
            <div className="stat-card">
              <span className="stat-label">PIK</span>
              <span className="stat-value mono">{f.pik ?? "—"}</span>
            </div>
          </div>
        </div>
      )}
    </>
  );
}

export default function FieldingView({ roster, playerId }) {
  const players = roster?.players?.filter((p) => p.fielding?.tc != null) ?? [];
  const sorted = [...players].sort((a, b) => (b.fielding?.tc ?? 0) - (a.fielding?.tc ?? 0));
  const selected = playerId
    ? players.find((p) => p.id === playerId || String(p.number) === playerId)
    : null;

  return (
    <section className="fielding-section">
      <p className="data-note muted">
        Fielding stats come from your GameChanger season CSV (full season). Box score PDFs do not include fielding lines.
      </p>

      {selected ? (
        <div className="panel">
          <h3>
            #{selected.number} {selected.name}
          </h3>
          <FieldingDetail f={selected.fielding} />
        </div>
      ) : (
        <div className="panel fielding-table-panel">
          <h3>Team fielding — Spring 2026</h3>
          <div className="table-scroll">
            <table className="fielding-table">
              <thead>
                <tr>
                  <th>#</th>
                  <th>Player</th>
                  <th>TC</th>
                  <th>PO</th>
                  <th>A</th>
                  <th>FPCT</th>
                  <th>E</th>
                  <th>DP</th>
                  <th>Positions (inn)</th>
                </tr>
              </thead>
              <tbody>
                {sorted.map((p) => (
                  <tr key={p.number}>
                    <td>{p.number}</td>
                    <td>{p.name}</td>
                    <td className="mono">{p.fielding.tc}</td>
                    <td className="mono">{p.fielding.po}</td>
                    <td className="mono">{p.fielding.a}</td>
                    <td className="mono">{p.fielding.fpct != null ? fmtPct(p.fielding.fpct) : "—"}</td>
                    <td className="mono">{p.fielding.e}</td>
                    <td className="mono">{p.fielding.dp}</td>
                    <td className="pos-cell">{primaryPositions(p.fielding.positions)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </section>
  );
}
