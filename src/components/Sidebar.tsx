const nav = [
  { id: 'overview', label: 'Overview', icon: '📊' },
  { id: 'sessions', label: 'Sessions', icon: '🚗' },
  { id: 'payments', label: 'Payments', icon: '💳' },
  { id: 'whitelist', label: 'Whitelist', icon: '📋' },
  { id: 'tickets', label: 'Tickets', icon: '🎫' },
  { id: 'hardware', label: 'Hardware', icon: '⚙️' },
  { id: 'settings', label: 'Settings', icon: '🔧' },
];

export function Sidebar({ active, onNav }: { active: string; onNav: (id: string) => void }) {
  return (
    <aside className="w-56 bg-gray-900 border-r border-gray-800 flex flex-col h-screen fixed left-0 top-0 z-20">
      <div className="p-4 border-b border-gray-800">
        <h1 className="text-lg font-bold text-amber-500">Kyle Rise</h1>
        <p className="text-xs text-gray-500">Parking Operations</p>
      </div>
      <nav className="flex-1 p-2 space-y-1">
        {nav.map(n => (
          <button
            key={n.id}
            onClick={() => onNav(n.id)}
            className={`w-full text-left px-3 py-2 rounded-lg text-sm flex items-center gap-2 transition-colors ${
              active === n.id ? 'bg-amber-500/15 text-amber-400' : 'text-gray-400 hover:bg-gray-800 hover:text-gray-200'
            }`}
          >
            <span>{n.icon}</span>
            {n.label}
          </button>
        ))}
      </nav>
      <div className="p-3 border-t border-gray-800 text-xs text-gray-600">KRS01 • Delta</div>
    </aside>
  );
}
