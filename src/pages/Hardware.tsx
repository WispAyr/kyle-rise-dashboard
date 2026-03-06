import { useCallback } from "react";
import { usePolling } from "../hooks/usePolling";
import { BarrierControl, StatusDot } from "../components/BarrierControl";
import * as api from "../lib/api";

const PRESETS = ["default", "welcome", "full", "closed"];

export function Hardware() {
  const fetcher = useCallback(async () => {
    const [barriers, bollards, displayBollards, health] = await Promise.allSettled([
      api.getBarriers(), api.getSentryBollards(), api.getDisplayBollards(), api.getDisplayHealth(),
    ]);
    return {
      barriers: barriers.status === "fulfilled" ? barriers.value : [],
      bollards: bollards.status === "fulfilled" ? bollards.value : [],
      displayBollards: displayBollards.status === "fulfilled" ? displayBollards.value : [],
      health: health.status === "fulfilled" ? health.value : null,
    };
  }, []);

  const { data, refresh } = usePolling(fetcher, 15000);
  const barriers = Array.isArray(data?.barriers) ? data.barriers : data?.barriers?.barriers || [];
  const bollards = Array.isArray(data?.displayBollards) ? data.displayBollards : data?.displayBollards?.bollards || [];
  const fallbackBollards = Array.isArray(data?.bollards) ? data.bollards : data?.bollards?.bollards || [];
  const allBollards = bollards.length > 0 ? bollards : fallbackBollards;

  return (
    <div className="space-y-8">
      <h2 className="text-2xl font-bold tracking-tight" style={{ color: "#f1f5f9" }}>Barriers & Hardware</h2>

      <div>
        <h3 className="text-[11px] font-bold uppercase tracking-widest mb-4" style={{ color: "#475569" }}>Barriers</h3>
        <div className="grid grid-cols-3 gap-5">
          {barriers.length > 0 ? barriers.map((b: any) => (
            <BarrierControl key={b.id || b.barrier_id} barrier={b} onAction={refresh} />
          )) : ["krs-gf", "krs-1f-entry", "krs-1f-exit"].map(id => (
            <BarrierControl key={id} barrier={{ id, name: id, state: "unknown" }} onAction={refresh} />
          ))}
        </div>
      </div>

      {/* Floor layout */}
      <div className="glass-card p-6">
        <h3 className="text-[11px] font-bold uppercase tracking-widest mb-5" style={{ color: "#475569" }}>Floor Layout</h3>
        <div className="grid grid-cols-2 gap-6">
          {[
            { name: "Ground Floor", ids: ["gf"] },
            { name: "First Floor", ids: ["1f-entry", "1f-exit"] },
          ].map(floor => (
            <div key={floor.name} className="rounded-xl p-5" style={{ background: "rgba(15, 23, 42, 0.5)", border: "1px solid var(--border-subtle)" }}>
              <h4 className="font-semibold text-sm mb-4" style={{ color: "#94a3b8" }}>{floor.name}</h4>
              <div className="flex items-center justify-around">
                {floor.ids.map(bId => {
                  const b = barriers.find((x: any) => (x.id || x.barrier_id || "")?.includes(bId));
                  const isOpen = b && (b.state === "open" || b.status === "open");
                  return (
                    <div key={bId} className="text-center">
                      <div className="text-[10px] font-semibold uppercase mb-2" style={{ color: "#475569" }}>
                        {bId.includes("entry") ? "Entry" : bId.includes("exit") ? "Exit" : "Entry/Exit"}
                      </div>
                      <div
                        className={`w-20 h-2 rounded-full transition-all duration-700 ${isOpen ? "barrier-active" : ""}`}
                        style={{
                          background: isOpen
                            ? "linear-gradient(90deg, var(--accent-emerald), rgba(52, 211, 153, 0.3))"
                            : b ? "linear-gradient(90deg, var(--accent-red), rgba(248, 113, 113, 0.3))" : "rgba(71, 85, 105, 0.3)",
                          boxShadow: isOpen ? "0 0 12px rgba(52, 211, 153, 0.3)" : b ? "0 0 8px rgba(248, 113, 113, 0.2)" : "none",
                        }}
                      />
                      <div className="text-[10px] font-mono mt-1" style={{ color: "#334155" }}>krs-{bId}</div>
                    </div>
                  );
                })}
                <div className="flex-1 mx-4" style={{ borderTop: "1px dashed rgba(56, 189, 248, 0.1)" }} />
                <div className="text-xs font-medium" style={{ color: "#334155" }}>Parking</div>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Bollards */}
      <div>
        <h3 className="text-[11px] font-bold uppercase tracking-widest mb-4" style={{ color: "#475569" }}>IceCloud Bollards</h3>
        <div className="grid grid-cols-3 gap-5">
          {allBollards.length > 0 ? allBollards.map((b: any, i: number) => (
            <div key={i} className="glass-card p-5">
              <div className="flex items-center justify-between mb-2">
                <div className="flex items-center gap-2.5">
                  <StatusDot status={b.online || b.connected ? "online" : "offline"} />
                  <span className="text-sm font-semibold" style={{ color: "#e2e8f0" }}>{b.name || b.id || `Bollard ${i + 1}`}</span>
                </div>
                <span className="text-[11px] font-mono" style={{ color: "#334155" }}>{b.ip || ""}</span>
              </div>
              {(b.last_heartbeat || b.last_seen) && (
                <p className="text-[11px] font-mono" style={{ color: "#334155" }}>
                  Last seen: {new Date(b.last_heartbeat || b.last_seen).toLocaleTimeString("en-GB")}
                </p>
              )}
            </div>
          )) : [
            { name: "krs-entry", ip: ".200" }, { name: "krs-exit", ip: ".201" }, { name: "krs-combo", ip: ".203" }
          ].map(b => (
            <div key={b.name} className="glass-card p-5">
              <div className="flex items-center gap-2.5">
                <StatusDot status="offline" />
                <span className="text-sm font-semibold" style={{ color: "#e2e8f0" }}>{b.name}</span>
                <span className="text-[11px] font-mono" style={{ color: "#334155" }}>{b.ip}</span>
              </div>
              <p className="text-[11px] mt-2" style={{ color: "#334155" }}>No data</p>
            </div>
          ))}
        </div>
      </div>

      {/* Display presets */}
      <div>
        <h3 className="text-[11px] font-bold uppercase tracking-widest mb-4" style={{ color: "#475569" }}>LED Display Presets</h3>
        <div className="flex gap-3">
          {PRESETS.map(p => (
            <button key={p} onClick={() => api.setDisplayPreset(p)}
              className="px-5 py-2.5 text-sm font-semibold capitalize rounded-xl transition-all"
              style={{ background: "rgba(15, 23, 42, 0.5)", border: "1px solid var(--border-subtle)", color: "#94a3b8" }}
              onMouseEnter={(e) => {
                (e.currentTarget as HTMLElement).style.borderColor = "rgba(34, 211, 238, 0.3)";
                (e.currentTarget as HTMLElement).style.color = "var(--accent-cyan)";
              }}
              onMouseLeave={(e) => {
                (e.currentTarget as HTMLElement).style.borderColor = "rgba(56, 189, 248, 0.08)";
                (e.currentTarget as HTMLElement).style.color = "#94a3b8";
              }}>
              {p}
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}
