import { useCallback, useState } from 'react';
import { usePolling } from '../hooks/usePolling';
import * as api from '../lib/api';

const STATUSES = ['all', 'open', 'warning', 'escalated', 'cancelled'];

export function Tickets() {
  const [statusFilter, setStatusFilter] = useState('all');
  const [editingId, setEditingId] = useState<number | null>(null);
  const [editNotes, setEditNotes] = useState('');

  const fetcher = useCallback(() => api.getTickets(statusFilter === 'all' ? undefined : statusFilter), [statusFilter]);
  const { data, refresh } = usePolling(fetcher, 30000);
  const tickets = data?.tickets || [];

  const updateStatus = async (id: number, status: string) => {
    await api.updateTicket(id, { status }); refresh();
  };

  const saveNotes = async (id: number) => {
    await api.updateTicket(id, { notes: editNotes }); setEditingId(null); refresh();
  };

  const exportCSV = () => {
    const rows = [['ID', 'Plate', 'Reason', 'Status', 'Amount', 'Entry', 'Exit', 'Created', 'Notes']];
    tickets.forEach((t: any) => rows.push([t.id, t.plate, t.reason, t.status, t.amount_owed, t.entry_time || '', t.exit_time || '', t.created_at, t.notes || '']));
    const blob = new Blob([rows.map(r => r.join(',')).join('\n')], { type: 'text/csv' });
    const a = document.createElement('a'); a.href = URL.createObjectURL(blob);
    a.download = `tickets-${new Date().toISOString().slice(0, 10)}.csv`; a.click();
  };

  const statusColors: Record<string, string> = {
    open: 'bg-red-900 text-red-400', warning: 'bg-amber-900 text-amber-400',
    escalated: 'bg-purple-900 text-purple-400', cancelled: 'bg-gray-800 text-gray-500',
  };

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <h2 className="text-xl font-bold text-white">Tickets</h2>
        <button onClick={exportCSV} className="px-3 py-1.5 text-xs bg-amber-600 hover:bg-amber-500 rounded-lg font-medium">Export CSV</button>
      </div>

      <div className="flex gap-1 bg-gray-900 rounded-lg p-1 w-fit">
        {STATUSES.map(s => (
          <button key={s} onClick={() => setStatusFilter(s)}
            className={`px-3 py-1.5 text-xs rounded-md capitalize transition-colors ${statusFilter === s ? 'bg-amber-500/20 text-amber-400' : 'text-gray-500 hover:text-gray-300'}`}>
            {s}
          </button>
        ))}
      </div>

      <div className="bg-gray-900 border border-gray-800 rounded-xl overflow-hidden">
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b border-gray-800 text-gray-500 text-xs uppercase">
              <th className="text-left p-3">#</th>
              <th className="text-left p-3">Plate</th>
              <th className="text-left p-3">Reason</th>
              <th className="text-left p-3">Amount</th>
              <th className="text-left p-3">Status</th>
              <th className="text-left p-3">Created</th>
              <th className="text-left p-3">Notes</th>
              <th className="text-left p-3">Actions</th>
            </tr>
          </thead>
          <tbody>
            {tickets.length === 0 && <tr><td colSpan={8} className="p-6 text-center text-gray-600">No tickets</td></tr>}
            {tickets.map((t: any) => (
              <tr key={t.id} className="border-b border-gray-800/50 hover:bg-gray-800/30">
                <td className="p-3 text-gray-500">{t.id}</td>
                <td className="p-3 font-mono font-bold text-white">{t.plate}</td>
                <td className="p-3">
                  <span className="text-xs px-2 py-0.5 rounded bg-gray-800 text-gray-400">{t.reason}</span>
                </td>
                <td className="p-3 text-red-400">£{Number(t.amount_owed || 0).toFixed(2)}</td>
                <td className="p-3">
                  <span className={`text-xs px-2 py-0.5 rounded ${statusColors[t.status] || 'bg-gray-800 text-gray-400'}`}>{t.status}</span>
                </td>
                <td className="p-3 text-gray-500">{new Date(t.created_at).toLocaleString('en-GB')}</td>
                <td className="p-3">
                  {editingId === t.id ? (
                    <div className="flex gap-1">
                      <input value={editNotes} onChange={e => setEditNotes(e.target.value)}
                        className="bg-gray-800 border border-gray-700 rounded px-2 py-0.5 text-xs text-gray-300 w-40" />
                      <button onClick={() => saveNotes(t.id)} className="text-xs text-green-400">✓</button>
                    </div>
                  ) : (
                    <span onClick={() => { setEditingId(t.id); setEditNotes(t.notes || ''); }}
                      className="text-xs text-gray-500 cursor-pointer hover:text-gray-300">{t.notes || 'click to add'}</span>
                  )}
                </td>
                <td className="p-3">
                  <div className="flex gap-1">
                    {t.status !== 'warning' && t.status !== 'cancelled' && (
                      <button onClick={() => updateStatus(t.id, 'warning')} className="text-xs text-amber-400 hover:text-amber-300">Warn</button>
                    )}
                    {t.status !== 'escalated' && t.status !== 'cancelled' && (
                      <button onClick={() => updateStatus(t.id, 'escalated')} className="text-xs text-purple-400 hover:text-purple-300">Escalate</button>
                    )}
                    {t.status !== 'cancelled' && (
                      <button onClick={() => updateStatus(t.id, 'cancelled')} className="text-xs text-gray-500 hover:text-gray-300">Cancel</button>
                    )}
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="text-xs text-gray-600">{tickets.length} tickets</p>
    </div>
  );
}
