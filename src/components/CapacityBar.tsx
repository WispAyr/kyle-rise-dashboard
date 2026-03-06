export function CapacityBar({ label, current, max }: { label: string; current: number; max: number }) {
  const pct = max > 0 ? Math.round((current / max) * 100) : 0;
  const available = Math.max(0, max - current);

  const getGradient = () => {
    if (pct >= 100) return "gauge-gradient-red";
    if (pct >= 90) return "gauge-gradient-amber";
    if (pct >= 70) return "gauge-gradient-yellow";
    return "gauge-gradient-green";
  };

  const getTextColor = () => {
    if (pct >= 100) return { color: "var(--accent-red)", glow: "metric-glow-red" };
    if (pct >= 90) return { color: "var(--accent-amber)", glow: "metric-glow-amber" };
    return { color: "var(--accent-emerald)", glow: "metric-glow-emerald" };
  };

  const badge = pct >= 100 ? "FULL" : pct >= 90 ? "NEARLY FULL" : null;
  const tc = getTextColor();

  return (
    <div className="glass-card p-5">
      <div className="flex items-center justify-between mb-2">
        <h3 className="text-sm font-semibold tracking-wide" style={{ color: "#94a3b8" }}>{label}</h3>
        {badge && (
          <span
            className="text-[10px] font-bold px-2.5 py-1 rounded-full uppercase tracking-wider"
            style={{
              background: pct >= 100 ? "rgba(248, 113, 113, 0.1)" : "rgba(251, 191, 36, 0.1)",
              color: pct >= 100 ? "var(--accent-red)" : "var(--accent-amber)",
              border: `1px solid ${pct >= 100 ? "rgba(248, 113, 113, 0.2)" : "rgba(251, 191, 36, 0.2)"}`,
            }}
          >
            {badge}
          </span>
        )}
      </div>
      <p className={`text-4xl font-bold tabular-nums font-mono ${tc.glow}`} style={{ color: tc.color }}>
        {current}
        <span className="text-lg font-normal ml-1" style={{ color: "#475569" }}>/ {max}</span>
      </p>
      {/* Gauge track */}
      <div className="mt-3 h-2 rounded-full overflow-hidden" style={{ background: "rgba(15, 23, 42, 0.8)" }}>
        <div
          className={`h-full rounded-full ${getGradient()} transition-all duration-700 ease-out`}
          style={{
            width: `${Math.min(pct, 100)}%`,
            boxShadow: pct >= 90 ? "0 0 12px rgba(248, 113, 113, 0.3)" : "0 0 12px rgba(52, 211, 153, 0.2)",
          }}
        />
      </div>
      <div className="flex justify-between mt-2">
        <span className="text-[11px] font-medium" style={{ color: "#475569" }}>{available} available</span>
        <span className="text-[11px] font-mono font-medium" style={{ color: "#475569" }}>{pct}%</span>
      </div>
    </div>
  );
}
