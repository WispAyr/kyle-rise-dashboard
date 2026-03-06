import { useCallback, useState } from "react";
import { usePolling } from "../hooks/usePolling";
import * as api from "../lib/api";

const STATUSES = ["all", "open", "warning", "escalated", "cancelled"];

const statusColors: Record<string, { color: string; rgb: string }> = {
  open: { color: "var(--accent-red)", rgb: "248, 113, 113" },
  warning: { color: "var(--accent-amber)", rgb: "251, 191, 36" },
  escalated: { color: "var(--accent-purple)", rgb: "167, 139, 250" },
  cancelled: { color: "#475569", rgb: "71, 85, 105" },
};

export function Tickets() {
  const [statusFilter, setStatusFilter] = useState("all");
  const [editingId, setEditingId] = useState<number | null>(null);
  const [editNotes, setEditNotes] = useState("");

  const fetcher = useCallback(() => api.getTickets(statusFilter === "all" ? undefined : statusFilter), [statusFilter]);
  const { data, refresh } = usePolling(fetcher, 30000);
  const tickets = data?.tickets || [];

  const updateStatus = async (id: number, status: string) => {
    await api.updateTicket(id, { status }); refresh();
  };

  const saveNotes = async (id: number) => {
    await api.updateTicket(id, { notes: editNotes }); setEditingId(null); refresh();
  };

  const exportCSV = () => {
    const rows = [["ID", "Plate", "Reason", "Status", "Amount", "Entry", "Exit", "Created", "Notes"]];
    tickets.forEach((t: any) => rows.push([t.id, t.plate, t.reason, t.status, t.amount_owed, t.entry_time || "", t.exit_time || "", t.created_at, t.notes || ""]));
    const blob = new Blob([rows.map(r => r.join(",")).join("\n")], { type: "text/csv" });
    const a = document.createElement("a"); a.href = URL.createObjectURL(blob);
    a.download = `tickets-${new Date().toISOString().slice(0, 10)}.csv`; a.click();
  };

  const inputStyle = { background: "rgba(15, 23, 42, 0.8)", border: "1px solid var(--border-subtle)", color: "#e2e8f0" };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <h2 className="text-2xl font-bold tracking-tight" style={{ color: "#f1f5f9" }}>Tickets</h2>
        <button onClick={exportCSV} className="btn-primary px-4 py-2 text-xs font-semibold rounded-lg">Export CSV</button>
      </div>

      <div className="flex gap-1 p-1 rounded-xl w-fit" style={{ background: "var(--bg-card)" }}>
        {STATUSES.map(s => (
          <button key={s} onClick={() => setStatusFilter(s)}
            className="px-4 py-2 text-xs font-semibold rounded-lg capitalize transition-all"
            style={{
              background: statusFilter === s ? "rgba(34, 211, 238, 0.08)" : "transparent",
              color: statusFilter === s ? "var(--accent-cyan)" : "#475569",
              border: statusFilter === s ? "1px solid rgba(34, 211, 238, 0.15)" : "1px solid transparent",
            }}>
            {s}
          </button>
        ))}
      </div>

      <div className="glass-card overflow-hidden">
        <table className="w-full text-sm ops-table">
          <thead>
            <tr style={{ borderBottom: "1px solid var(--border-subtle)" }}>
              {["#", "Plate", "Reason", "Amount", "Status", "Created", "Notes", "Actions"].map(h => (
                <th key={h} className="text-left p-4 text-[11px] font-bold uppercase tracking-widest" style={{ color: "#475569", background: "var(--bg-card)" }}>{h}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {tickets.length === 0 && <tr><td colSpan={8} className="p-8 text-center" style={{ color: "#334155" }}>No tickets</td></tr>}
            {tickets.map((t: any) => {
              const sc = statusColors[t.status] || statusColors.cancelled;
              return (
                <tr key={t.id} style={{ borderBottom: "1px solid rgba(56, 189, 248, 0.04)" }}>
                  <td className="p-4 font-mono" style={{ color: "#334155" }}>{t.id}</td>
                  <td className="p-4 font-mono font-bold" style={{ color: "#f1f5f9" }}>{t.plate}</td>
                  <td className="p-4">
                    <span className="text-[11px] font-semibold px-2.5 py-1 rounded-full"
                      style={{ background: "rgba(71, 85, 105, 0.15)", color: "#94a3b8", border: "1px solid var(--border-subtle)" }}>
                      {t.reason}
                    </span>
                  </td>
                  <td className="p-4 font-mono font-semibold" style={{ color: "var(--accent-red)" }}>£{Number(t.amount_owed || 0).toFixed(2)}</td>
                  <td className="p-4">
                    <span className="text-[11px] font-bold px-2.5 py-1 rounded-full"
                      style={{ background: `rgba(${sc.rgb}, 0.1)`, color: sc.color, border: `1px solid rgba(${sc.rgb}, 0.2)` }}>
                      {t.status}
                    </span>
                  </td>
                  <td className="p-4 font-mono text-xs" style={{ color: "#475569" }}>{new Date(t.created_at).toLocaleString("en-GB")}</td>
                  <td className="p-4">
                    {editingId === t.id ? (
                      <div className="flex gap-2">
                        <input value={editNotes} onChange={e => setEditNotes(e.target.value)}
                          className="rounded-lg px-2 py-1 text-xs w-40" style={inputStyle} />
                        <button onClick={() => saveNotes(t.id)} className="text-xs font-bold" style={{ color: "var(--accent-emerald)" }}>✓</button>
                      </div>
                    ) : (
                      <span onClick={() => { setEditingId(t.id); setEditNotes(t.notes || ""); }}
                        className="text-xs cursor-pointer transition-colors"
                        style={{ color: t.notes ? "#64748b" : "#334155" }}>
                        {t.notes || "click to add"}
                      </span>
                    )}
                  </td>
                  <td className="p-4">
                    <div className="flex gap-2">
                      {t.status !== "warning" && t.status !== "cancelled" && (
                        <button onClick={() => updateStatus(t.id, "warning")} className="text-xs font-semibold" style={{ color: "var(--accent-amber)" }}>Warn</button>
                      )}
                      {t.status !== "escalated" && t.status !== "cancelled" && (
                        <button onClick={() => updateStatus(t.id, "escalated")} className="text-xs font-semibold" style={{ color: "var(--accent-purple)" }}>Escalate</button>
                      )}
                      {t.status !== "cancelled" && (
                        <button onClick={() => updateStatus(t.id, "cancelled")} className="text-xs font-semibold" style={{ color: "#475569" }}>Cancel</button>
                      )}
                    </div>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      <p className="text-xs font-mono" style={{ color: "#334155" }}>{tickets.length} tickets</p>
    </div>
  );
}
