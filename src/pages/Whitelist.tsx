import { useCallback, useState } from 'react';
import { usePolling } from '../hooks/usePolling';
import * as api from '../lib/api';

const CATEGORIES = ['Staff', 'Resident', 'VIP', 'Contractor', 'Management', 'Monday.com'];

export function Whitelist() {
  const [search, setSearch] = useState('');
  const [activeTab, setActiveTab] = useState('all');
  const [showAdd, setShowAdd] = useState(false);
  const [showBulk, setShowBulk] = useState(false);
  const [plate, setPlate] = useState('');
  const [category, setCategory] = useState('Staff');
  const [reason, setReason] = useState('');
  const [expires, setExpires] = useState('');
  const [bulkText, setBulkText] = useState('');
  const [busy, setBusy] = useState(false);

  const fetcher = useCallback(() => api.getWhitelist(activeTab === 'all' ? undefined : activeTab), [activeTab]);
  const { data, refresh } = usePolling(fetcher, 30000);

  const list = (data?.whitelist || []).filter((w: any) =>
    !search || w.plate.includes(search.toUpperCase())
  );

  const handleAdd = async () => {
    if (!plate.trim()) return;
    setBusy(true);
    try {
      await api.addWhitelist({ plate: plate.toUpperCase().trim(), category, reason: reason || undefined, expires_at: expires || undefined });
      setPlate(''); setReason(''); setExpires(''); setShowAdd(false); refresh();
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
      setBulkText(''); setShowBulk(false); refresh();
    } catch (e: any) { alert(e.message); }
    finally { setBusy(false); }
  };

  const handleDelete = async (id: number) => {
    if (!confirm('Remove from whitelist?')) return;
    await api.removeWhitelist(id); refresh();
  };

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <h2 className="text-xl font-bold text-white">Whitelist</h2>
        <div className="flex items-center gap-2">
          <input type="text" placeholder="Search..." value={search} onChange={e => setSearch(e.target.value)}
            className="bg-gray-900 border border-gray-700 rounded-lg px-3 py-1.5 text-sm text-gray-200 placeholder-gray-600 focus:outline-none focus:border-amber-500 font-mono uppercase" />
          <button onClick={() => setShowBulk(true)} className="px-3 py-1.5 text-xs bg-gray-700 hover:bg-gray-600 rounded-lg font-medium">Bulk Import</button>
          <button onClick={() => setShowAdd(true)} className="px-3 py-1.5 text-xs bg-amber-600 hover:bg-amber-500 rounded-lg font-medium">+ Add Vehicle</button>
        </div>
      </div>

      {/* Category tabs */}
      <div className="flex gap-1 bg-gray-900 rounded-lg p-1 w-fit">
        {['all', ...CATEGORIES].map(c => (
          <button key={c} onClick={() => setActiveTab(c)}
            className={`px-3 py-1.5 text-xs rounded-md transition-colors ${activeTab === c ? 'bg-amber-500/20 text-amber-400' : 'text-gray-500 hover:text-gray-300'}`}>
            {c === 'all' ? 'All' : c}
          </button>
        ))}
      </div>

      {/* Add form */}
      {showAdd && (
        <div className="bg-gray-900 border border-amber-500/30 rounded-xl p-4 space-y-3">
          <h3 className="font-semibold text-amber-400">Add to Whitelist</h3>
          <div className="flex gap-3 flex-wrap">
            <input placeholder="PLATE" value={plate} onChange={e => setPlate(e.target.value)}
              className="bg-gray-800 border border-gray-700 rounded px-3 py-1.5 text-sm text-white font-mono uppercase flex-1 min-w-[120px]" />
            <select value={category} onChange={e => setCategory(e.target.value)}
              className="bg-gray-800 border border-gray-700 rounded px-3 py-1.5 text-sm text-gray-300">
              {CATEGORIES.map(c => <option key={c}>{c}</option>)}
            </select>
            <input placeholder="Reason (optional)" value={reason} onChange={e => setReason(e.target.value)}
              className="bg-gray-800 border border-gray-700 rounded px-3 py-1.5 text-sm text-gray-300 flex-1" />
            <input type="date" value={expires} onChange={e => setExpires(e.target.value)}
              className="bg-gray-800 border border-gray-700 rounded px-3 py-1.5 text-sm text-gray-300" />
          </div>
          <div className="flex gap-2">
            <button onClick={handleAdd} disabled={busy} className="px-4 py-1.5 text-sm bg-amber-600 hover:bg-amber-500 rounded-lg disabled:opacity-50">{busy ? 'Adding...' : 'Add'}</button>
            <button onClick={() => setShowAdd(false)} className="px-4 py-1.5 text-sm bg-gray-700 rounded-lg">Cancel</button>
          </div>
        </div>
      )}

      {/* Bulk form */}
      {showBulk && (
        <div className="bg-gray-900 border border-amber-500/30 rounded-xl p-4 space-y-3">
          <h3 className="font-semibold text-amber-400">Bulk Import</h3>
          <textarea value={bulkText} onChange={e => setBulkText(e.target.value)} rows={5} placeholder="One plate per line, or comma-separated"
            className="w-full bg-gray-800 border border-gray-700 rounded px-3 py-2 text-sm text-white font-mono uppercase" />
          <div className="flex gap-3 items-center">
            <select value={category} onChange={e => setCategory(e.target.value)}
              className="bg-gray-800 border border-gray-700 rounded px-3 py-1.5 text-sm text-gray-300">
              {CATEGORIES.map(c => <option key={c}>{c}</option>)}
            </select>
            <input placeholder="Reason" value={reason} onChange={e => setReason(e.target.value)}
              className="bg-gray-800 border border-gray-700 rounded px-3 py-1.5 text-sm text-gray-300 flex-1" />
          </div>
          <div className="flex gap-2">
            <button onClick={handleBulk} disabled={busy} className="px-4 py-1.5 text-sm bg-amber-600 hover:bg-amber-500 rounded-lg disabled:opacity-50">{busy ? 'Importing...' : 'Import'}</button>
            <button onClick={() => setShowBulk(false)} className="px-4 py-1.5 text-sm bg-gray-700 rounded-lg">Cancel</button>
          </div>
        </div>
      )}

      {/* Table */}
      <div className="bg-gray-900 border border-gray-800 rounded-xl overflow-hidden">
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b border-gray-800 text-gray-500 text-xs uppercase">
              <th className="text-left p-3">Plate</th>
              <th className="text-left p-3">Category</th>
              <th className="text-left p-3">Reason</th>
              <th className="text-left p-3">Added</th>
              <th className="text-left p-3">Expires</th>
              <th className="text-left p-3">Actions</th>
            </tr>
          </thead>
          <tbody>
            {list.length === 0 && <tr><td colSpan={6} className="p-6 text-center text-gray-600">No vehicles</td></tr>}
            {list.map((w: any) => {
              const catColors: Record<string, string> = {
                Staff: 'bg-blue-900 text-blue-400', Resident: 'bg-green-900 text-green-400', VIP: 'bg-purple-900 text-purple-400',
                Contractor: 'bg-orange-900 text-orange-400', Management: 'bg-amber-900 text-amber-400', 'Monday.com': 'bg-pink-900 text-pink-400',
              };
              return (
                <tr key={w.id} className="border-b border-gray-800/50 hover:bg-gray-800/30">
                  <td className="p-3 font-mono font-bold text-white">{w.plate}</td>
                  <td className="p-3"><span className={`text-xs px-2 py-0.5 rounded ${catColors[w.category] || 'bg-gray-800 text-gray-400'}`}>{w.category}</span></td>
                  <td className="p-3 text-gray-400">{w.reason || '-'}</td>
                  <td className="p-3 text-gray-500">{new Date(w.created_at).toLocaleDateString('en-GB')}</td>
                  <td className="p-3 text-gray-500">{w.expires_at ? new Date(w.expires_at).toLocaleDateString('en-GB') : 'Never'}</td>
                  <td className="p-3"><button onClick={() => handleDelete(w.id)} className="text-xs text-red-400 hover:text-red-300">Remove</button></td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      <p className="text-xs text-gray-600">{list.length} vehicles</p>
    </div>
  );
}
