import { useState, useEffect, useCallback } from "react";
import { usePolling } from "../hooks/usePolling";
import { CapacityBar } from "../components/CapacityBar";
import { BarrierControl } from "../components/BarrierControl";
import * as api from "../lib/api";

function LiveClock() {
  const [now, setNow] = useState(new Date());
  useEffect(() => { const i = setInterval(() => setNow(new Date()), 1000); return () => clearInterval(i); }, []);
  return (
    <div className="text-right">
      <p className="text-3xl font-bold tabular-nums font-mono metric-glow-cyan" style={{ color: "var(--accent-cyan)" }}>
        {now.toLocaleTimeString("en-GB")}
      </p>
      <p className="text-sm font-medium mt-0.5" style={{ color: "#475569" }}>
        {now.toLocaleDateString("en-GB", { weekday: "long", day: "numeric", month: "long", year: "numeric" })}
      </p>
    </div>
  );
}

function MetricCard({ label, value, color, glow }: { label: string; value: string | number; color: string; glow: string }) {
  return (
    <div className="glass-card p-5">
      <p className="text-[11px] font-semibold uppercase tracking-wider mb-2" style={{ color: "#475569" }}>{label}</p>
      <p className={`text-3xl font-bold font-mono tabular-nums ${glow}`} style={{ color }}>
        {value}
      </p>
    </div>
  );
}

export function Overview() {
  const fetcher = useCallback(async () => {
    const [stats, capacity, barriers, events] = await Promise.allSettled([
      api.getStats(), api.getCapacity(), api.getBarriers(), api.getEvents(20),
    ]);
    return {
      stats: stats.status === "fulfilled" ? stats.value : {},
      capacity: capacity.status === "fulfilled" ? capacity.value : null,
      barriers: barriers.status === "fulfilled" ? barriers.value : [],
      events: events.status === "fulfilled" ? events.value : {},
    };
  }, []);

  const { data, refresh } = usePolling(fetcher, 10000);
  const s = data?.stats || {};
  const cap = data?.capacity;
  const barriers = Array.isArray(data?.barriers) ? data.barriers : data?.barriers?.barriers || [];
  const events = data?.events?.events || [];

  return (
    <div className="space-y-8">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-2xl font-bold tracking-tight" style={{ color: "#f1f5f9" }}>
            Kyle Rise Operations
          </h2>
          <p className="text-sm font-medium mt-1" style={{ color: "#475569" }}>Real-time car park overview</p>
        </div>
        <LiveClock />
      </div>

      {/* Metrics */}
      <div className="grid grid-cols-5 gap-5">
        <MetricCard label="Cars In" value={s.active_sessions ?? "-"} color="var(--accent-amber)" glow="metric-glow-amber" />
        <MetricCard label="Entries Today" value={s.today_entries ?? "-"} color="var(--accent-emerald)" glow="metric-glow-green" />
        <MetricCard label="Exits Today" value={s.today_exits ?? "-"} color="var(--accent-cyan)" glow="metric-glow-cyan" />
        <MetricCard label="Revenue Today" value={`£${Number(s.today_revenue || 0).toFixed(2)}`} color="var(--accent-emerald)" glow="metric-glow-emerald" />
        <MetricCard label="Open Tickets" value={s.open_tickets ?? "-"} color="var(--accent-red)" glow="metric-glow-red" />
      </div>

      {/* Capacity */}
      {cap && (
        <div className="grid grid-cols-3 gap-5">
          <CapacityBar label="Ground Floor" current={cap.gf.current} max={cap.gf.max} />
          <CapacityBar label="First Floor" current={cap["1f"].current} max={cap["1f"].max} />
          <CapacityBar label="Total" current={cap.total.current} max={cap.total.max} />
        </div>
      )}

      {/* Barriers + Activity */}
      <div className="grid grid-cols-3 gap-6">
        <div className="col-span-2 space-y-4">
          <h3 className="text-[11px] font-bold uppercase tracking-widest" style={{ color: "#475569" }}>
            Barrier Controls
          </h3>
          <div className="grid grid-cols-3 gap-4">
            {barriers.length > 0 ? barriers.map((b: any) => (
              <BarrierControl key={b.id || b.barrier_id} barrier={b} onAction={refresh} />
            )) : ["krs-gf", "krs-1f-entry", "krs-1f-exit"].map(id => (
              <BarrierControl key={id} barrier={{ id, name: id, state: "unknown" }} onAction={refresh} />
            ))}
          </div>
        </div>

        <div>
          <h3 className="text-[11px] font-bold uppercase tracking-widest mb-4" style={{ color: "#475569" }}>
            Live Activity
          </h3>
          <div className="glass-card p-4 max-h-[460px] overflow-y-auto space-y-1">
            {events.length === 0 && (
              <p className="text-xs text-center py-8" style={{ color: "#334155" }}>No recent events</p>
            )}
            {events.map((e: any, i: number) => {
              const isEntry = e.type?.includes("ENTRY");
              const isPay = e.type?.includes("PAYMENT");
              const icon = isPay ? "◇" : isEntry ? "▸" : "◂";
              const color = isPay ? "var(--accent-emerald)" : isEntry ? "var(--accent-cyan)" : "var(--accent-red)";
              return (
                <div
                  key={i}
                  className="activity-enter flex items-start gap-3 py-2.5 px-2 rounded-lg transition-colors"
                  style={{ borderBottom: "1px solid rgba(56, 189, 248, 0.04)" }}
                  onMouseEnter={(el) => { (el.currentTarget as HTMLElement).style.background = "rgba(56, 189, 248, 0.03)"; }}
                  onMouseLeave={(el) => { (el.currentTarget as HTMLElement).style.background = "transparent"; }}
                >
                  <span className="mt-0.5 text-xs font-bold" style={{ color }}>{icon}</span>
                  <div className="flex-1 min-w-0">
                    <p className="text-[13px] font-semibold font-mono" style={{ color: "#e2e8f0" }}>
                      {e.plate || e.type}
                    </p>
                    <p className="text-[11px] truncate" style={{ color: "#475569" }}>
                      {e.type}{e.detail ? ` — ${typeof e.detail === "string" ? e.detail : ""}` : ""}
                    </p>
                  </div>
                  <span className="text-[11px] font-mono whitespace-nowrap" style={{ color: "#334155" }}>
                    {e.created_at ? new Date(e.created_at).toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit" }) : ""}
                  </span>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
}
