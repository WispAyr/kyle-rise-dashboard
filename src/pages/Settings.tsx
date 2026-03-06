import { useCallback, useState, useEffect } from "react";
import { usePolling } from "../hooks/usePolling";
import * as api from "../lib/api";

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div className="glass-card p-6">
      <h3 className="text-[11px] font-bold uppercase tracking-widest mb-5" style={{ color: "var(--accent-cyan)" }}>{title}</h3>
      {children}
    </div>
  );
}

function Field({ label, value, onChange, type = "text", suffix }: { label: string; value: string; onChange: (v: string) => void; type?: string; suffix?: string }) {
  return (
    <div className="flex items-center justify-between py-2.5" style={{ borderBottom: "1px solid rgba(56, 189, 248, 0.04)" }}>
      <label className="text-sm font-medium" style={{ color: "#94a3b8" }}>{label}</label>
      <div className="flex items-center gap-2">
        <input type={type} value={value} onChange={e => onChange(e.target.value)}
          className="rounded-lg px-3 py-1.5 text-sm font-mono w-32 text-right"
          style={{ background: "rgba(15, 23, 42, 0.8)", border: "1px solid var(--border-subtle)", color: "#e2e8f0" }} />
        {suffix && <span className="text-[11px] font-medium w-12" style={{ color: "#475569" }}>{suffix}</span>}
      </div>
    </div>
  );
}

export function Settings() {
  const fetcher = useCallback(() => api.getSettings(), []);
  const { data } = usePolling(fetcher, 60000);
  const [local, setLocal] = useState<Record<string, string>>({});
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);

  useEffect(() => {
    if (data) setLocal(data);
  }, [data]);

  const set = (key: string, value: string) => setLocal(prev => ({ ...prev, [key]: value }));

  const save = async () => {
    setSaving(true);
    try {
      await api.saveSettings(local);
      setSaved(true);
      setTimeout(() => setSaved(false), 2000);
    } catch (e: any) { alert(e.message); }
    finally { setSaving(false); }
  };

  if (!data) return <div style={{ color: "#334155" }} className="text-center py-20">Loading settings...</div>;

  const inputStyle = { background: "rgba(15, 23, 42, 0.8)", border: "1px solid var(--border-subtle)", color: "#e2e8f0" };

  return (
    <div className="space-y-8">
      <div className="flex items-center justify-between">
        <h2 className="text-2xl font-bold tracking-tight" style={{ color: "#f1f5f9" }}>Settings</h2>
        <button onClick={save} disabled={saving}
          className="px-5 py-2.5 text-sm font-semibold rounded-xl transition-all disabled:opacity-50"
          style={{
            background: saved
              ? "rgba(52, 211, 153, 0.15)"
              : "linear-gradient(135deg, rgba(34, 211, 238, 0.15), rgba(34, 211, 238, 0.05))",
            color: saved ? "var(--accent-emerald)" : "var(--accent-cyan)",
            border: `1px solid ${saved ? "rgba(52, 211, 153, 0.3)" : "rgba(34, 211, 238, 0.3)"}`,
            boxShadow: saved ? "0 0 16px rgba(52, 211, 153, 0.15)" : "none",
          }}>
          {saving ? "Saving..." : saved ? "✓ Saved" : "Save All"}
        </button>
      </div>

      <div className="grid grid-cols-2 gap-6">
        <Section title="Floor Capacity">
          <p className="text-xs mb-4" style={{ color: "#475569" }}>Maximum parking spaces per floor</p>
          <Field label="Ground Floor (GF)" value={local["capacity.gf_max"] || "40"} onChange={v => set("capacity.gf_max", v)} type="number" suffix="spaces" />
          <Field label="First Floor (1F)" value={local["capacity.1f_max"] || "40"} onChange={v => set("capacity.1f_max", v)} type="number" suffix="spaces" />
          <div className="flex items-center justify-between pt-3 mt-2" style={{ borderTop: "1px solid var(--border-subtle)" }}>
            <span className="text-sm font-semibold" style={{ color: "#94a3b8" }}>Total</span>
            <span className="text-lg font-bold font-mono" style={{ color: "#e2e8f0" }}>
              {(parseInt(local["capacity.gf_max"] || "40") + parseInt(local["capacity.1f_max"] || "40"))} spaces
            </span>
          </div>
        </Section>

        <Section title="Tariff">
          <Field label="Rate per hour (1-8h)" value={local["tariff.rate_per_hour"] || "0.60"} onChange={v => set("tariff.rate_per_hour", v)} type="number" suffix="£/hr" />
          <Field label="Flat rate (≤12h)" value={local["tariff.flat_rate_12h"] || "5.00"} onChange={v => set("tariff.flat_rate_12h", v)} type="number" suffix="£" />
          <Field label="Overstay rate (>12h)" value={local["tariff.overstay_rate_per_hour"] || "1.00"} onChange={v => set("tariff.overstay_rate_per_hour", v)} type="number" suffix="£/hr" />
          <div className="pt-3 mt-2" style={{ borderTop: "1px solid var(--border-subtle)" }}>
            <p className="text-xs" style={{ color: "#475569" }}>
              £{local["tariff.rate_per_hour"] || "0.60"}/hr for 1-8h → £{local["tariff.flat_rate_12h"] || "5.00"} flat ≤12h → +£{local["tariff.overstay_rate_per_hour"] || "1.00"}/hr after
            </p>
          </div>
        </Section>

        <Section title="Grace Periods">
          <Field label="Entry grace" value={local["grace.entry_minutes"] || "10"} onChange={v => set("grace.entry_minutes", v)} type="number" suffix="mins" />
          <Field label="Exit grace" value={local["grace.exit_minutes"] || "10"} onChange={v => set("grace.exit_minutes", v)} type="number" suffix="mins" />
          <Field label="Auto-expire sessions" value={local["session.auto_expire_hours"] || "24"} onChange={v => set("session.auto_expire_hours", v)} type="number" suffix="hours" />
        </Section>

        <Section title="VPS Payment Integration">
          <div className="space-y-4">
            <div className="flex items-center justify-between py-2">
              <label className="text-sm font-medium" style={{ color: "#94a3b8" }}>Push entries to VPS</label>
              <button onClick={() => set("vps.push_enabled", local["vps.push_enabled"] === "true" ? "false" : "true")}
                className="relative w-11 h-6 rounded-full transition-colors toggle-track"
                style={{ background: local["vps.push_enabled"] === "true" ? "var(--accent-emerald)" : "rgba(71, 85, 105, 0.5)" }}>
                <span className="absolute top-1 w-4 h-4 rounded-full bg-white transition-transform toggle-thumb"
                  style={{ left: local["vps.push_enabled"] === "true" ? "24px" : "4px" }} />
              </button>
            </div>
            <div>
              <label className="text-[11px] font-semibold uppercase tracking-wider block mb-2" style={{ color: "#475569" }}>Payment URL</label>
              <input value={local["vps.payment_url"] || ""} onChange={e => set("vps.payment_url", e.target.value)}
                className="w-full rounded-lg px-3 py-2 text-sm" style={inputStyle} />
            </div>
          </div>
        </Section>

        <Section title="Monday.com Sync">
          <div className="space-y-4">
            <div className="flex items-center justify-between py-2">
              <label className="text-sm font-medium" style={{ color: "#94a3b8" }}>Enable sync</label>
              <button onClick={() => set("monday.enabled", local["monday.enabled"] === "true" ? "false" : "true")}
                className="relative w-11 h-6 rounded-full transition-colors toggle-track"
                style={{ background: local["monday.enabled"] === "true" ? "var(--accent-emerald)" : "rgba(71, 85, 105, 0.5)" }}>
                <span className="absolute top-1 w-4 h-4 rounded-full bg-white transition-transform toggle-thumb"
                  style={{ left: local["monday.enabled"] === "true" ? "24px" : "4px" }} />
              </button>
            </div>
            <div>
              <label className="text-[11px] font-semibold uppercase tracking-wider block mb-2" style={{ color: "#475569" }}>API Key</label>
              <input type="password" value={local["monday.api_key"] || ""} onChange={e => set("monday.api_key", e.target.value)}
                className="w-full rounded-lg px-3 py-2 text-sm" style={inputStyle} />
            </div>
            <div>
              <label className="text-[11px] font-semibold uppercase tracking-wider block mb-2" style={{ color: "#475569" }}>Board ID</label>
              <input value={local["monday.board_id"] || ""} onChange={e => set("monday.board_id", e.target.value)}
                className="w-full rounded-lg px-3 py-2 text-sm" style={inputStyle} />
            </div>
            <Field label="Sync interval" value={local["monday.sync_interval_minutes"] || "15"} onChange={v => set("monday.sync_interval_minutes", v)} type="number" suffix="mins" />
          </div>
        </Section>

        <Section title="Site">
          <Field label="Site code" value={local["site.code"] || "KRS01"} onChange={v => set("site.code", v)} />
          <Field label="Site name" value={local["site.name"] || "Kyle Rise"} onChange={v => set("site.name", v)} />
        </Section>
      </div>
    </div>
  );
}
