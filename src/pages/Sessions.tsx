import { useCallback, useState, useEffect } from "react";
import { usePolling } from "../hooks/usePolling";
import * as api from "../lib/api";

function duration(entry: string) {
  const ms = Date.now() - new Date(entry).getTime();
  const h = Math.floor(ms / 3600000); const m = Math.floor((ms % 3600000) / 60000);
  return h > 0 ? `${h}h ${m}m` : `${m}m`;
}

function LiveTimer({ entry }: { entry: string }) {
  const [, setTick] = useState(0);
  useEffect(() => { const i = setInterval(() => setTick(t => t + 1), 30000); return () => clearInterval(i); }, []);
  return <span className="tabular-nums font-mono">{duration(entry)}</span>;
}

function statusStyle(s: any) {
  const styles: Record<string, { color: string; rgb: string; label: string }> = {
    paid: { color: "var(--accent-emerald)", rgb: "52, 211, 153", label: "Paid" },
    whitelisted: { color: "var(--accent-cyan)", rgb: "34, 211, 238", label: "Whitelisted" },
    grace: { color: "var(--accent-amber)", rgb: "251, 191, 36", label: "Grace" },
    expired: { color: "var(--accent-purple)", rgb: "167, 139, 250", label: "Expired" },
  };
  const st = styles[s.payment_status] || { color: "var(--accent-red)", rgb: "248, 113, 113", label: "Unpaid" };
  return st;
}

export function Sessions() {
  const [search, setSearch] = useState("");
  const [showAll, setShowAll] = useState(false);
  const [selected, setSelected] = useState<any>(null);
  const [manualPlate, setManualPlate] = useState("");
  const [manualFloor, setManualFloor] = useState("GF");

  const fetcher = useCallback(() => api.getSessions(!showAll), [showAll]);
  const { data, refresh } = usePolling(fetcher, 10000);

  const sessions = (data?.sessions || []).filter((s: any) =>
    !search || s.plate.includes(search.toUpperCase())
  );

  const handleManualEntry = async () => {
    if (!manualPlate.trim()) return;
    await api.createEntry({ plate: manualPlate.toUpperCase().trim(), floor: manualFloor });
    setManualPlate(""); refresh();
  };

  const handleMarkPaid = async (plate: string) => {
    await api.markPaid(plate); refresh();
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <h2 className="text-2xl font-bold tracking-tight" style={{ color: "#f1f5f9" }}>Sessions</h2>
        <div className="flex items-center gap-4">
          <label className="flex items-center gap-2 text-[13px] cursor-pointer" style={{ color: "#64748b" }}>
            <input type="checkbox" checked={showAll} onChange={e => setShowAll(e.target.checked)}
              className="rounded accent-cyan-400" style={{ accentColor: "var(--accent-cyan)" }} />
            Show closed
          </label>
          <input type="text" placeholder="Search plate..." value={search} onChange={e => setSearch(e.target.value)}
            className="rounded-xl px-4 py-2 text-sm font-mono uppercase w-44"
            style={{ background: "var(--bg-card)", border: "1px solid var(--border-subtle)", color: "#e2e8f0" }} />
        </div>
      </div>

      {/* Manual entry */}
      <div className="glass-card p-4 flex items-center gap-4">
        <span className="text-[11px] font-semibold uppercase tracking-wider" style={{ color: "#475569" }}>Manual Entry</span>
        <input placeholder="PLATE" value={manualPlate} onChange={e => setManualPlate(e.target.value)}
          className="rounded-lg px-3 py-1.5 text-sm font-mono uppercase w-32"
          style={{ background: "rgba(15, 23, 42, 0.8)", border: "1px solid var(--border-subtle)", color: "#e2e8f0" }} />
        <select value={manualFloor} onChange={e => setManualFloor(e.target.value)}
          className="rounded-lg px-3 py-1.5 text-sm"
          style={{ background: "rgba(15, 23, 42, 0.8)", border: "1px solid var(--border-subtle)", color: "#94a3b8" }}>
          <option value="GF">Ground Floor</option>
          <option value="1F">First Floor</option>
        </select>
        <button onClick={handleManualEntry} className="btn-primary px-4 py-1.5 text-xs font-semibold rounded-lg">Add Entry</button>
      </div>

      <div className="glass-card overflow-hidden">
        <table className="w-full text-sm ops-table">
          <thead>
            <tr style={{ borderBottom: "1px solid var(--border-subtle)" }}>
              {["Plate", "Entry", "Duration", "Floor", "Amount", "Status", "Actions"].map(h => (
                <th key={h} className="text-left p-4 text-[11px] font-bold uppercase tracking-widest" style={{ color: "#475569", background: "var(--bg-card)" }}>{h}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {sessions.length === 0 && <tr><td colSpan={7} className="p-8 text-center" style={{ color: "#334155" }}>No sessions</td></tr>}
            {sessions.map((s: any) => {
              const st = statusStyle(s);
              return (
                <tr key={s.id} onClick={() => setSelected(selected?.id === s.id ? null : s)}
                  className="cursor-pointer transition-colors"
                  style={{ borderBottom: "1px solid rgba(56, 189, 248, 0.04)", borderLeft: `3px solid ${st.color}` }}>
                  <td className="p-4 font-mono font-bold" style={{ color: "#f1f5f9" }}>{s.plate}</td>
                  <td className="p-4 font-mono text-xs" style={{ color: "#64748b" }}>{new Date(s.entry_time).toLocaleTimeString("en-GB")}</td>
                  <td className="p-4" style={{ color: "#64748b" }}>{s.active ? <LiveTimer entry={s.entry_time} /> : duration(s.entry_time)}</td>
                  <td className="p-4" style={{ color: "#64748b" }}>{s.floor}</td>
                  <td className="p-4 font-mono font-medium" style={{ color: "#94a3b8" }}>£{Number(s.amount_due || 0).toFixed(2)}</td>
                  <td className="p-4">
                    <span className="text-[11px] font-bold px-2.5 py-1 rounded-full"
                      style={{ background: `rgba(${st.rgb}, 0.1)`, color: st.color, border: `1px solid rgba(${st.rgb}, 0.2)` }}>
                      {st.label}
                    </span>
                  </td>
                  <td className="p-4">
                    {s.active && s.payment_status === "unpaid" && (
                      <button onClick={e => { e.stopPropagation(); handleMarkPaid(s.plate); }}
                        className="text-xs font-semibold transition-colors" style={{ color: "var(--accent-emerald)" }}
                        onMouseEnter={(e) => { (e.currentTarget as HTMLElement).style.textShadow = "0 0 12px rgba(52, 211, 153, 0.5)"; }}
                        onMouseLeave={(e) => { (e.currentTarget as HTMLElement).style.textShadow = "none"; }}>
                        Mark Paid
                      </button>
                    )}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      {selected && (
        <div className="glass-card p-5">
          <h3 className="font-bold mb-3" style={{ color: "var(--accent-cyan)" }}>{selected.plate} — Session #{selected.id}</h3>
          <pre className="text-xs font-mono overflow-auto max-h-60" style={{ color: "#64748b" }}>{JSON.stringify(selected, null, 2)}</pre>
        </div>
      )}
    </div>
  );
}
