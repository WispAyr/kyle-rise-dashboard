import { useCallback, useState, useEffect } from 'react';
import { usePolling } from '../hooks/usePolling';
import * as api from '../lib/api';

function duration(entry: string) {
  const ms = Date.now() - new Date(entry).getTime();
  const h = Math.floor(ms / 3600000); const m = Math.floor((ms % 3600000) / 60000);
  return h > 0 ? `${h}h ${m}m` : `${m}m`;
}

function LiveTimer({ entry }: { entry: string }) {
  const [, setTick] = useState(0);
  useEffect(() => { const i = setInterval(() => setTick(t => t + 1), 30000); return () => clearInterval(i); }, []);
  return <span className="tabular-nums">{duration(entry)}</span>;
}

function statusStyle(s: any) {
  switch (s.payment_status) {
    case 'paid': return { border: 'border-l-green-500', bg: 'bg-green-950/20', badge: 'bg-green-900 text-green-400', label: 'Paid' };
    case 'whitelisted': return { border: 'border-l-blue-500', bg: 'bg-blue-950/20', badge: 'bg-blue-900 text-blue-400', label: 'Whitelisted' };
    case 'grace': return { border: 'border-l-yellow-500', bg: 'bg-yellow-950/20', badge: 'bg-yellow-900 text-yellow-400', label: 'Grace' };
    case 'expired': return { border: 'border-l-purple-500', bg: 'bg-purple-950/20', badge: 'bg-purple-900 text-purple-400', label: 'Expired' };
    default: return { border: 'border-l-red-500', bg: 'bg-red-950/20', badge: 'bg-red-900 text-red-400', label: 'Unpaid' };
  }
}

export function Sessions() {
  const [search, setSearch] = useState('');
  const [showAll, setShowAll] = useState(false);
  const [selected, setSelected] = useState<any>(null);
  const [manualPlate, setManualPlate] = useState('');
  const [manualFloor, setManualFloor] = useState('GF');

  const fetcher = useCallback(() => api.getSessions(!showAll), [showAll]);
  const { data, refresh } = usePolling(fetcher, 10000);

  const sessions = (data?.sessions || []).filter((s: any) =>
    !search || s.plate.includes(search.toUpperCase())
  );

  const handleManualEntry = async () => {
    if (!manualPlate.trim()) return;
    await api.createEntry({ plate: manualPlate.toUpperCase().trim(), floor: manualFloor });
    setManualPlate('');
    refresh();
  };

  const handleMarkPaid = async (plate: string) => {
    await api.markPaid(plate);
    refresh();
  };

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <h2 className="text-xl font-bold text-white">Sessions</h2>
        <div className="flex items-center gap-3">
          <label className="flex items-center gap-1.5 text-sm text-gray-400">
            <input type="checkbox" checked={showAll} onChange={e => setShowAll(e.target.checked)} className="rounded" />
            Show closed
          </label>
          <input type="text" placeholder="Search plate..." value={search} onChange={e => setSearch(e.target.value)}
            className="bg-gray-900 border border-gray-700 rounded-lg px-3 py-1.5 text-sm text-gray-200 placeholder-gray-600 focus:outline-none focus:border-amber-500 font-mono uppercase" />
        </div>
      </div>

      {/* Manual entry */}
      <div className="bg-gray-900 border border-gray-800 rounded-xl p-3 flex items-center gap-3">
        <span className="text-xs text-gray-500">Manual Entry:</span>
        <input placeholder="PLATE" value={manualPlate} onChange={e => setManualPlate(e.target.value)}
          className="bg-gray-800 border border-gray-700 rounded px-2 py-1 text-sm text-white font-mono uppercase w-32" />
        <select value={manualFloor} onChange={e => setManualFloor(e.target.value)}
          className="bg-gray-800 border border-gray-700 rounded px-2 py-1 text-sm text-gray-300">
          <option value="GF">Ground Floor</option>
          <option value="1F">First Floor</option>
        </select>
        <button onClick={handleManualEntry} className="px-3 py-1 text-xs bg-amber-600 hover:bg-amber-500 rounded-lg font-medium">Add Entry</button>
      </div>

      <div className="bg-gray-900 border border-gray-800 rounded-xl overflow-hidden">
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b border-gray-800 text-gray-500 text-xs uppercase">
              <th className="text-left p-3">Plate</th>
              <th className="text-left p-3">Entry</th>
              <th className="text-left p-3">Duration</th>
              <th className="text-left p-3">Floor</th>
              <th className="text-left p-3">Amount</th>
              <th className="text-left p-3">Status</th>
              <th className="text-left p-3">Actions</th>
            </tr>
          </thead>
          <tbody>
            {sessions.length === 0 && <tr><td colSpan={7} className="p-6 text-center text-gray-600">No sessions</td></tr>}
            {sessions.map((s: any) => {
              const st = statusStyle(s);
              return (
                <tr key={s.id} onClick={() => setSelected(selected?.id === s.id ? null : s)}
                  className={`border-l-4 ${st.border} ${st.bg} border-b border-gray-800/50 cursor-pointer hover:bg-gray-800/30 transition-colors`}>
                  <td className="p-3 font-mono font-bold text-white">{s.plate}</td>
                  <td className="p-3 text-gray-400">{new Date(s.entry_time).toLocaleTimeString('en-GB')}</td>
                  <td className="p-3 text-gray-400">{s.active ? <LiveTimer entry={s.entry_time} /> : duration(s.entry_time)}</td>
                  <td className="p-3 text-gray-400">{s.floor}</td>
                  <td className="p-3 text-gray-400">£{Number(s.amount_due || 0).toFixed(2)}</td>
                  <td className="p-3"><span className={`text-xs px-2 py-0.5 rounded ${st.badge}`}>{st.label}</span></td>
                  <td className="p-3">
                    {s.active && s.payment_status === 'unpaid' && (
                      <button onClick={e => { e.stopPropagation(); handleMarkPaid(s.plate); }}
                        className="text-xs text-emerald-400 hover:text-emerald-300">Mark Paid</button>
                    )}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      {selected && (
        <div className="bg-gray-900 border border-gray-800 rounded-xl p-4">
          <h3 className="font-bold text-amber-400 mb-2">{selected.plate} — Session #{selected.id}</h3>
          <pre className="text-xs text-gray-400 overflow-auto max-h-60">{JSON.stringify(selected, null, 2)}</pre>
        </div>
      )}
    </div>
  );
}
