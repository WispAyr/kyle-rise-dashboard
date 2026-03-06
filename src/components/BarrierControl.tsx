import { useState } from "react";
import { liftBarrier, closeBarrier, latchBarrier, unlatchBarrier } from "../lib/api";

export function StatusDot({ status }: { status: string }) {
  const colors: Record<string, { bg: string; shadow: string }> = {
    online: { bg: "#34d399", shadow: "rgba(52, 211, 153, 0.5)" },
    open: { bg: "#34d399", shadow: "rgba(52, 211, 153, 0.5)" },
    offline: { bg: "#f87171", shadow: "rgba(248, 113, 113, 0.5)" },
    closed: { bg: "#f87171", shadow: "rgba(248, 113, 113, 0.5)" },
    warning: { bg: "#fbbf24", shadow: "rgba(251, 191, 36, 0.5)" },
  };
  const c = colors[status] || { bg: "#475569", shadow: "transparent" };
  return (
    <span
      className="inline-block w-2.5 h-2.5 rounded-full"
      style={{ background: c.bg, boxShadow: `0 0 8px ${c.shadow}` }}
    />
  );
}

export function BarrierControl({ barrier, compact, onAction }: { barrier: any; compact?: boolean; onAction?: () => void }) {
  const [busy, setBusy] = useState("");
  const id = barrier?.id || barrier?.barrier_id || "";
  const name = barrier?.name || id;
  const state = barrier?.state || barrier?.status || "unknown";
  const isOpen = state === "open" || state === "raised";

  const act = async (fn: (id: string) => Promise<any>, label: string) => {
    setBusy(label);
    try { await fn(id); onAction?.(); } catch (e) { console.error(e); }
    finally { setBusy(""); }
  };

  if (compact) {
    return (
      <div className="flex items-center gap-2">
        <StatusDot status={isOpen ? "open" : "closed"} />
        <span className="text-sm" style={{ color: "#cbd5e1" }}>{name}</span>
        <span className="text-xs font-mono" style={{ color: "#475569" }}>({state})</span>
        <button onClick={() => act(liftBarrier, "lift")} disabled={!!busy}
          className="px-2 py-0.5 text-xs rounded-md font-medium disabled:opacity-50 transition-all"
          style={{ background: "rgba(52, 211, 153, 0.1)", color: "var(--accent-emerald)", border: "1px solid rgba(52, 211, 153, 0.2)" }}>
          ↑
        </button>
        <button onClick={() => act(closeBarrier, "close")} disabled={!!busy}
          className="px-2 py-0.5 text-xs rounded-md font-medium disabled:opacity-50 transition-all"
          style={{ background: "rgba(248, 113, 113, 0.1)", color: "var(--accent-red)", border: "1px solid rgba(248, 113, 113, 0.2)" }}>
          ↓
        </button>
      </div>
    );
  }

  const buttons = [
    { fn: liftBarrier, l: "Lift", color: "--accent-emerald", rgb: "52, 211, 153" },
    { fn: closeBarrier, l: "Close", color: "--accent-red", rgb: "248, 113, 113" },
    { fn: latchBarrier, l: "Latch Open", color: "--accent-amber", rgb: "251, 191, 36" },
    { fn: unlatchBarrier, l: "Unlatch", color: "--accent-cyan", rgb: "34, 211, 238" },
  ];

  return (
    <div className="glass-card p-5">
      <div className="flex items-center justify-between mb-4">
        <div className="flex items-center gap-2.5">
          <StatusDot status={isOpen ? "open" : "closed"} />
          <h3 className="text-sm font-semibold" style={{ color: "#e2e8f0" }}>{name}</h3>
        </div>
        <span
          className="text-[10px] font-bold px-2.5 py-1 rounded-full uppercase tracking-wider"
          style={{
            background: isOpen ? "rgba(52, 211, 153, 0.1)" : "rgba(248, 113, 113, 0.1)",
            color: isOpen ? "var(--accent-emerald)" : "var(--accent-red)",
            border: `1px solid ${isOpen ? "rgba(52, 211, 153, 0.2)" : "rgba(248, 113, 113, 0.2)"}`,
          }}
        >
          {state}
        </span>
      </div>

      {/* Visual barrier */}
      <div className="flex items-center justify-center my-4 h-8">
        <div className="relative w-full h-1 rounded-full" style={{ background: "rgba(30, 41, 59, 0.8)" }}>
          <div
            className={`absolute left-0 h-1 rounded-full transition-all duration-700 ${isOpen ? "barrier-active" : ""}`}
            style={{
              width: isOpen ? "15%" : "100%",
              background: isOpen
                ? "linear-gradient(90deg, var(--accent-emerald), transparent)"
                : "linear-gradient(90deg, var(--accent-red), rgba(248, 113, 113, 0.3))",
              boxShadow: isOpen ? "0 0 12px rgba(52, 211, 153, 0.3)" : "0 0 8px rgba(248, 113, 113, 0.2)",
            }}
          />
          {/* Pivot point */}
          <div
            className="absolute left-0 top-1/2 -translate-y-1/2 w-3 h-3 rounded-full"
            style={{
              background: isOpen ? "var(--accent-emerald)" : "var(--accent-red)",
              boxShadow: `0 0 10px ${isOpen ? "rgba(52, 211, 153, 0.5)" : "rgba(248, 113, 113, 0.5)"}`,
            }}
          />
        </div>
      </div>

      {barrier?.last_activation && (
        <p className="text-[11px] font-mono mb-3" style={{ color: "#475569" }}>
          Last: {new Date(barrier.last_activation).toLocaleTimeString()}
        </p>
      )}

      <div className="flex gap-2 flex-wrap">
        {buttons.map((b) => (
          <button
            key={b.l}
            onClick={() => act(b.fn, b.l)}
            disabled={!!busy}
            className="px-3 py-1.5 text-[11px] font-semibold rounded-lg disabled:opacity-40 transition-all duration-200"
            style={{
              background: `rgba(${b.rgb}, 0.08)`,
              color: `var(${b.color})`,
              border: `1px solid rgba(${b.rgb}, 0.15)`,
            }}
            onMouseEnter={(e) => {
              (e.currentTarget as HTMLElement).style.background = `rgba(${b.rgb}, 0.15)`;
              (e.currentTarget as HTMLElement).style.borderColor = `rgba(${b.rgb}, 0.3)`;
              (e.currentTarget as HTMLElement).style.boxShadow = `0 0 12px rgba(${b.rgb}, 0.15)`;
            }}
            onMouseLeave={(e) => {
              (e.currentTarget as HTMLElement).style.background = `rgba(${b.rgb}, 0.08)`;
              (e.currentTarget as HTMLElement).style.borderColor = `rgba(${b.rgb}, 0.15)`;
              (e.currentTarget as HTMLElement).style.boxShadow = "none";
            }}
          >
            {busy === b.l ? "···" : b.l}
          </button>
        ))}
      </div>
    </div>
  );
}
