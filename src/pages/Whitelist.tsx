import { useCallback, useState } from "react";
import { usePolling } from "../hooks/usePolling";
import * as api from "../lib/api";

const CATEGORIES = ["Staff", "Resident", "VIP", "Contractor", "Management", "Monday.com"];
const catColors: Record<string, { color: string; rgb: string }> = {
  Staff: { color: "var(--accent-cyan)", rgb: "34, 211, 238" },
  Resident: { color: "var(--accent-emerald)", rgb: "52, 211, 153" },
  VIP: { color: "var(--accent-purple)", rgb: "167, 139, 250" },
  Contractor: { color: "var(--accent-amber)", rgb: "251, 191, 36" },
  Management: { color: "#f472b6", rgb: "244, 114, 182" },
  "Monday.com": { color: "#fb923c", rgb: "251, 146, 60" },
};

export function Whitelist() {
  const [search, setSearch] = useState("");
  const [activeTab, setActiveTab] = useState("all");
  const [showAdd, setShowAdd] = useState(false);
  const [showBulk, setShowBulk] = useState(false);
  const [plate, setPlate] = useState("");
  const [category, setCategory] = useState("Staff");
  const [reason, setReason] = useState("");
  const [expires, setExpires] = useState("");
  const [bulkText, setBulkText] = useState("");
  const [busy, setBusy] = useState(false);

  const fetcher = useCallback(() => api.getWhitelist(activeTab === "all" ? undefined : activeTab), [activeTab]);
  const { data, refresh } = usePolling(fetcher, 30000);

  const list = (data?.whitelist || []).filter((w: any) =>
    !search || w.plate.includes(search.toUpperCase())
  );

  const handleAdd = async () => {
    if (!plate.trim()) return;
    setBusy(true);
    try {
      await api.addWhitelist({ plate: plate.toUpperCase().trim(), category, reason: reason || undefined, expires_at: expires || undefined });
      setPlate(""); setReason(""); setExpires(""); setShowAdd(false); refresh();
    } catch (e: any) { alert(e.message); }
    finally { setBusy(false); }
  };

  const handleBulk = async () => {
    const plates = bulkText.split(/[\n,;]+/).map(p => p.trim().toUpperCase()).filter(Boolean);
    if (!plates.length) return;
    setBusy(true);
    try {
      const r = await api.bulkWhitelist({ plates, category, reason: reason || undefined });
      alert(`Added ${r.added} vehicles`);
      setBulkText(""); setShowBulk(false); refresh();
    } catch (e: any) { alert(e.message); }
    finally { setBusy(false); }
  };

  const handleDelete = async (id: number) => {
    if (!confirm("Remove from whitelist?")) return;
    await api.removeWhitelist(id); refresh();
  };

  const inputStyle = { background: "rgba(15, 23, 42, 0.8)", border: "1px solid var(--border-subtle)", color: "#e2e8f0" };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <h2 className="text-2xl font-bold tracking-tight" style={{ color: "#f1f5f9" }}>Whitelist</h2>
        <div className="flex items-center gap-3">
          <input type="text" placeholder="Search..." value={search} onChange={e => setSearch(e.target.value)}
            className="rounded-xl px-4 py-2 text-sm font-mono uppercase w-44" style={inputStyle} />
          <button onClick={() => setShowBulk(true)}
            className="px-4 py-2 text-xs font-semibold rounded-lg transition-all"
            style={{ background: "rgba(71, 85, 105, 0.15)", color: "#94a3b8", border: "1px solid var(--border-subtle)" }}>
            Bulk Import
          </button>
          <button onClick={() => setShowAdd(true)} className="btn-primary px-4 py-2 text-xs font-semibold rounded-lg">+ Add Vehicle</button>
        </div>
      </div>

      {/* Category tabs */}
      <div className="flex gap-1 p-1 rounded-xl w-fit" style={{ background: "var(--bg-card)" }}>
        {["all", ...CATEGORIES].map(c => (
          <button key={c} onClick={() => setActiveTab(c)}
            className="px-4 py-2 text-xs font-semibold rounded-lg transition-all"
            style={{
              background: activeTab === c ? "rgba(34, 211, 238, 0.08)" : "transparent",
              color: activeTab === c ? "var(--accent-cyan)" : "#475569",
              border: activeTab === c ? "1px solid rgba(34, 211, 238, 0.15)" : "1px solid transparent",
            }}>
            {c === "all" ? "All" : c}
          </button>
        ))}
      </div>

      {/* Add form */}
      {showAdd && (
        <div className="glass-card p-5 space-y-4" style={{ borderColor: "rgba(34, 211, 238, 0.15)" }}>
          <h3 className="font-semibold text-sm" style={{ color: "var(--accent-cyan)" }}>Add to Whitelist</h3>
          <div className="flex gap-3 flex-wrap">
            <input placeholder="PLATE" value={plate} onChange={e => setPlate(e.target.value)}
              className="rounded-lg px-3 py-2 text-sm font-mono uppercase flex-1 min-w-[120px]" style={inputStyle} />
            <select value={category} onChange={e => setCategory(e.target.value)}
              className="rounded-lg px-3 py-2 text-sm" style={inputStyle}>
              {CATEGORIES.map(c => <option key={c}>{c}</option>)}
            </select>
            <input placeholder="Reason (optional)" value={reason} onChange={e => setReason(e.target.value)}
              className="rounded-lg px-3 py-2 text-sm flex-1" style={inputStyle} />
            <input type="date" value={expires} onChange={e => setExpires(e.target.value)}
              className="rounded-lg px-3 py-2 text-sm" style={inputStyle} />
          </div>
          <div className="flex gap-3">
            <button onClick={handleAdd} disabled={busy} className="btn-primary px-5 py-2 text-sm font-semibold rounded-lg disabled:opacity-50">
              {busy ? "Adding..." : "Add"}
            </button>
            <button onClick={() => setShowAdd(false)} className="px-5 py-2 text-sm rounded-lg" style={{ background: "rgba(71, 85, 105, 0.15)", color: "#94a3b8" }}>Cancel</button>
          </div>
        </div>
      )}

      {/* Bulk form */}
      {showBulk && (
        <div className="glass-card p-5 space-y-4" style={{ borderColor: "rgba(34, 211, 238, 0.15)" }}>
          <h3 className="font-semibold text-sm" style={{ color: "var(--accent-cyan)" }}>Bulk Import</h3>
          <textarea value={bulkText} onChange={e => setBulkText(e.target.value)} rows={5} placeholder="One plate per line, or comma-separated"
            className="w-full rounded-lg px-3 py-2 text-sm font-mono uppercase" style={inputStyle} />
          <div className="flex gap-3 items-center">
            <select value={category} onChange={e => setCategory(e.target.value)} className="rounded-lg px-3 py-2 text-sm" style={inputStyle}>
              {CATEGORIES.map(c => <option key={c}>{c}</option>)}
            </select>
            <input placeholder="Reason" value={reason} onChange={e => setReason(e.target.value)}
              className="rounded-lg px-3 py-2 text-sm flex-1" style={inputStyle} />
          </div>
          <div className="flex gap-3">
            <button onClick={handleBulk} disabled={busy} className="btn-primary px-5 py-2 text-sm font-semibold rounded-lg disabled:opacity-50">
              {busy ? "Importing..." : "Import"}
            </button>
            <button onClick={() => setShowBulk(false)} className="px-5 py-2 text-sm rounded-lg" style={{ background: "rgba(71, 85, 105, 0.15)", color: "#94a3b8" }}>Cancel</button>
          </div>
        </div>
      )}

      {/* Table */}
      <div className="glass-card overflow-hidden">
        <table className="w-full text-sm ops-table">
          <thead>
            <tr style={{ borderBottom: "1px solid var(--border-subtle)" }}>
              {["Plate", "Category", "Reason", "Added", "Expires", "Actions"].map(h => (
                <th key={h} className="text-left p-4 text-[11px] font-bold uppercase tracking-widest" style={{ color: "#475569", background: "var(--bg-card)" }}>{h}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {list.length === 0 && <tr><td colSpan={6} className="p-8 text-center" style={{ color: "#334155" }}>No vehicles</td></tr>}
            {list.map((w: any) => {
              const cc = catColors[w.category] || { color: "#64748b", rgb: "100, 116, 139" };
              return (
                <tr key={w.id} style={{ borderBottom: "1px solid rgba(56, 189, 248, 0.04)" }}>
                  <td className="p-4 font-mono font-bold" style={{ color: "#f1f5f9" }}>{w.plate}</td>
                  <td className="p-4">
                    <span className="text-[11px] font-bold px-2.5 py-1 rounded-full"
                      style={{ background: `rgba(${cc.rgb}, 0.1)`, color: cc.color, border: `1px solid rgba(${cc.rgb}, 0.2)` }}>
                      {w.category}
                    </span>
                  </td>
                  <td className="p-4" style={{ color: "#64748b" }}>{w.reason || "-"}</td>
                  <td className="p-4 font-mono text-xs" style={{ color: "#334155" }}>{new Date(w.created_at).toLocaleDateString("en-GB")}</td>
                  <td className="p-4 font-mono text-xs" style={{ color: "#334155" }}>{w.expires_at ? new Date(w.expires_at).toLocaleDateString("en-GB") : "Never"}</td>
                  <td className="p-4">
                    <button onClick={() => handleDelete(w.id)} className="text-xs font-semibold transition-colors"
                      style={{ color: "var(--accent-red)" }}
                      onMouseEnter={(e) => { (e.currentTarget as HTMLElement).style.textShadow = "0 0 12px rgba(248, 113, 113, 0.5)"; }}
                      onMouseLeave={(e) => { (e.currentTarget as HTMLElement).style.textShadow = "none"; }}>
                      Remove
                    </button>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      <p className="text-xs font-mono" style={{ color: "#334155" }}>{list.length} vehicles</p>
    </div>
  );
}
