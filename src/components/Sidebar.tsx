const nav = [
  { id: "overview", label: "Overview", icon: "⬡" },
  { id: "sessions", label: "Sessions", icon: "◈" },
  { id: "payments", label: "Payments", icon: "◇" },
  { id: "whitelist", label: "Whitelist", icon: "◎" },
  { id: "tickets", label: "Tickets", icon: "△" },
  { id: "hardware", label: "Hardware", icon: "⚙" },
  { id: "settings", label: "Settings", icon: "⟐" },
];

export function Sidebar({ active, onNav }: { active: string; onNav: (id: string) => void }) {
  return (
    <aside
      className="w-[240px] flex flex-col h-screen fixed left-0 top-0 z-20"
      style={{
        background: "linear-gradient(180deg, #080e1f 0%, #060b18 100%)",
        borderRight: "1px solid rgba(56, 189, 248, 0.06)",
      }}
    >
      {/* Logo area */}
      <div className="px-5 pt-6 pb-5" style={{ borderBottom: "1px solid rgba(56, 189, 248, 0.06)" }}>
        <div className="flex items-center gap-3">
          <div
            className="w-9 h-9 rounded-xl flex items-center justify-center text-sm font-bold"
            style={{
              background: "linear-gradient(135deg, rgba(34, 211, 238, 0.15), rgba(45, 212, 191, 0.1))",
              border: "1px solid rgba(34, 211, 238, 0.2)",
              color: "var(--accent-cyan)",
            }}
          >
            KR
          </div>
          <div>
            <h1 className="text-[15px] font-bold tracking-tight" style={{ color: "#e2e8f0" }}>
              Kyle Rise
            </h1>
            <p className="text-[11px] font-medium tracking-wider uppercase" style={{ color: "rgba(34, 211, 238, 0.5)" }}>
              Operations
            </p>
          </div>
        </div>
      </div>

      {/* Navigation */}
      <nav className="flex-1 px-3 py-4 space-y-0.5">
        {nav.map((n) => {
          const isActive = active === n.id;
          return (
            <button
              key={n.id}
              onClick={() => onNav(n.id)}
              className="w-full text-left px-3 py-2.5 rounded-xl text-[13px] font-medium flex items-center gap-3 relative transition-all duration-200"
              style={{
                background: isActive
                  ? "linear-gradient(135deg, rgba(34, 211, 238, 0.08), rgba(34, 211, 238, 0.02))"
                  : "transparent",
                color: isActive ? "var(--accent-cyan)" : "#64748b",
                borderLeft: isActive ? "2px solid var(--accent-cyan)" : "2px solid transparent",
              }}
              onMouseEnter={(e) => {
                if (!isActive) {
                  (e.currentTarget as HTMLElement).style.background = "rgba(56, 189, 248, 0.04)";
                  (e.currentTarget as HTMLElement).style.color = "#94a3b8";
                }
              }}
              onMouseLeave={(e) => {
                if (!isActive) {
                  (e.currentTarget as HTMLElement).style.background = "transparent";
                  (e.currentTarget as HTMLElement).style.color = "#64748b";
                }
              }}
            >
              <span className="text-base opacity-70">{n.icon}</span>
              {n.label}
              {isActive && (
                <div
                  className="absolute right-3 w-1.5 h-1.5 rounded-full"
                  style={{ background: "var(--accent-cyan)", boxShadow: "0 0 8px rgba(34, 211, 238, 0.6)" }}
                />
              )}
            </button>
          );
        })}
      </nav>

      {/* Footer */}
      <div
        className="px-5 py-4 text-[11px] font-mono"
        style={{
          borderTop: "1px solid rgba(56, 189, 248, 0.06)",
          color: "#334155",
        }}
      >
        <div className="flex items-center justify-between">
          <span>KRS01</span>
          <span className="flex items-center gap-1.5">
            <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" style={{ boxShadow: "0 0 6px rgba(52, 211, 153, 0.5)" }} />
            Delta
          </span>
        </div>
      </div>
    </aside>
  );
}
