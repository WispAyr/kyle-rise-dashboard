import { useCallback } from "react";
import { usePolling } from "../hooks/usePolling";
import * as api from "../lib/api";

export function Payments() {
  const fetcher = useCallback(() => Promise.all([api.getPayments(), api.getPaymentStats()]), []);
  const { data } = usePolling(fetcher, 30000);

  const payments = data?.[0]?.payments || [];
  const stats = data?.[1] || { today: {}, week: {}, month: {} };

  const typeCounts: Record<string, number> = {};
  payments.forEach((p: any) => { const t = p.provider || "unknown"; typeCounts[t] = (typeCounts[t] || 0) + 1; });
  const total = Math.max(1, Object.values(typeCounts).reduce((a, b) => a + b, 0));
  const colors: Record<string, { bg: string; bar: string }> = {
    stripe: { bg: "rgba(167, 139, 250, 0.1)", bar: "linear-gradient(90deg, #7c3aed, #a78bfa)" },
    "stripe-vps": { bg: "rgba(34, 211, 238, 0.1)", bar: "linear-gradient(90deg, #0891b2, #22d3ee)" },
    manual: { bg: "rgba(52, 211, 153, 0.1)", bar: "linear-gradient(90deg, #059669, #34d399)" },
    unknown: { bg: "rgba(71, 85, 105, 0.1)", bar: "linear-gradient(90deg, #334155, #475569)" },
  };

  return (
    <div className="space-y-6">
      <h2 className="text-2xl font-bold tracking-tight" style={{ color: "#f1f5f9" }}>Payments</h2>

      <div className="grid grid-cols-3 gap-5">
        {[
          { label: "Today", rev: stats.today?.revenue, count: stats.today?.count },
          { label: "This Week", rev: stats.week?.revenue, count: stats.week?.count },
          { label: "This Month", rev: stats.month?.revenue, count: stats.month?.count },
        ].map(p => (
          <div key={p.label} className="glass-card p-5">
            <p className="text-[11px] font-semibold uppercase tracking-wider" style={{ color: "#475569" }}>{p.label}</p>
            <p className="text-4xl font-bold font-mono tabular-nums mt-2 metric-glow-emerald" style={{ color: "var(--accent-emerald)" }}>
              £{Number(p.rev || 0).toFixed(2)}
            </p>
            <p className="text-xs font-medium mt-1" style={{ color: "#334155" }}>{p.count || 0} payments</p>
          </div>
        ))}
      </div>

      {Object.keys(typeCounts).length > 0 && (
        <div className="glass-card p-5">
          <h3 className="text-[11px] font-bold uppercase tracking-widest mb-4" style={{ color: "#475569" }}>Payment Providers</h3>
          <div className="flex h-3 rounded-full overflow-hidden" style={{ background: "rgba(15, 23, 42, 0.8)" }}>
            {Object.entries(typeCounts).map(([t, c]) => (
              <div key={t} style={{ width: `${(c / total) * 100}%`, background: colors[t]?.bar || colors.unknown.bar }} title={`${t}: ${c}`} />
            ))}
          </div>
          <div className="flex gap-5 mt-3 text-xs" style={{ color: "#64748b" }}>
            {Object.entries(typeCounts).map(([t, c]) => (
              <span key={t} className="flex items-center gap-2">
                <span className="w-2 h-2 rounded-full" style={{ background: t === "stripe" ? "#a78bfa" : t === "stripe-vps" ? "#22d3ee" : t === "manual" ? "#34d399" : "#475569" }} />
                <span className="font-medium">{t}:</span> {c}
              </span>
            ))}
          </div>
        </div>
      )}

      <div className="glass-card overflow-hidden">
        <table className="w-full text-sm ops-table">
          <thead>
            <tr style={{ borderBottom: "1px solid var(--border-subtle)" }}>
              {["Plate", "Amount", "Provider", "Reference", "Time"].map(h => (
                <th key={h} className="text-left p-4 text-[11px] font-bold uppercase tracking-widest" style={{ color: "#475569", background: "var(--bg-card)" }}>{h}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {payments.length === 0 && <tr><td colSpan={5} className="p-8 text-center" style={{ color: "#334155" }}>No payments</td></tr>}
            {payments.map((p: any) => (
              <tr key={p.id} style={{ borderBottom: "1px solid rgba(56, 189, 248, 0.04)" }}>
                <td className="p-4 font-mono font-bold" style={{ color: "#f1f5f9" }}>{p.plate}</td>
                <td className="p-4 font-mono font-semibold" style={{ color: "var(--accent-emerald)" }}>£{Number(p.amount).toFixed(2)}</td>
                <td className="p-4" style={{ color: "#64748b" }}>{p.provider}</td>
                <td className="p-4 text-xs font-mono" style={{ color: "#334155" }}>{p.reference || "-"}</td>
                <td className="p-4 font-mono text-xs" style={{ color: "#64748b" }}>{new Date(p.created_at).toLocaleString("en-GB")}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
