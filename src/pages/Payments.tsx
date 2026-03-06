import { useCallback } from 'react';
import { usePolling } from '../hooks/usePolling';
import * as api from '../lib/api';

export function Payments() {
  const fetcher = useCallback(() => Promise.all([api.getPayments(), api.getPaymentStats()]), []);
  const { data } = usePolling(fetcher, 30000);

  const payments = data?.[0]?.payments || [];
  const stats = data?.[1] || { today: {}, week: {}, month: {} };

  const typeCounts: Record<string, number> = {};
  payments.forEach((p: any) => { const t = p.provider || 'unknown'; typeCounts[t] = (typeCounts[t] || 0) + 1; });
  const total = Math.max(1, Object.values(typeCounts).reduce((a, b) => a + b, 0));
  const colors: Record<string, string> = { stripe: 'bg-purple-500', 'stripe-vps': 'bg-blue-500', manual: 'bg-green-500', unknown: 'bg-gray-500' };

  return (
    <div className="space-y-4">
      <h2 className="text-xl font-bold text-white">Payments</h2>

      <div className="grid grid-cols-3 gap-4">
        {[
          { label: 'Today', rev: stats.today?.revenue, count: stats.today?.count },
          { label: 'This Week', rev: stats.week?.revenue, count: stats.week?.count },
          { label: 'This Month', rev: stats.month?.revenue, count: stats.month?.count },
        ].map(p => (
          <div key={p.label} className="bg-gray-900 border border-gray-800 rounded-xl p-4">
            <p className="text-xs text-gray-500 uppercase">{p.label}</p>
            <p className="text-3xl font-bold text-emerald-400 mt-1">£{Number(p.rev || 0).toFixed(2)}</p>
            <p className="text-xs text-gray-500 mt-1">{p.count || 0} payments</p>
          </div>
        ))}
      </div>

      {Object.keys(typeCounts).length > 0 && (
        <div className="bg-gray-900 border border-gray-800 rounded-xl p-4">
          <h3 className="text-sm font-semibold text-gray-400 mb-3">Payment Providers</h3>
          <div className="flex h-4 rounded-full overflow-hidden">
            {Object.entries(typeCounts).map(([t, c]) => (
              <div key={t} className={colors[t] || 'bg-gray-500'} style={{ width: `${(c / total) * 100}%` }} title={`${t}: ${c}`} />
            ))}
          </div>
          <div className="flex gap-4 mt-2 text-xs text-gray-500">
            {Object.entries(typeCounts).map(([t, c]) => (
              <span key={t} className="flex items-center gap-1">
                <span className={`w-2 h-2 rounded ${colors[t] || 'bg-gray-500'}`} />{t}: {c}
              </span>
            ))}
          </div>
        </div>
      )}

      <div className="bg-gray-900 border border-gray-800 rounded-xl overflow-hidden">
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b border-gray-800 text-gray-500 text-xs uppercase">
              <th className="text-left p-3">Plate</th>
              <th className="text-left p-3">Amount</th>
              <th className="text-left p-3">Provider</th>
              <th className="text-left p-3">Reference</th>
              <th className="text-left p-3">Time</th>
            </tr>
          </thead>
          <tbody>
            {payments.length === 0 && <tr><td colSpan={5} className="p-6 text-center text-gray-600">No payments</td></tr>}
            {payments.map((p: any) => (
              <tr key={p.id} className="border-b border-gray-800/50 hover:bg-gray-800/30">
                <td className="p-3 font-mono font-bold text-white">{p.plate}</td>
                <td className="p-3 text-emerald-400 font-medium">£{Number(p.amount).toFixed(2)}</td>
                <td className="p-3 text-gray-400">{p.provider}</td>
                <td className="p-3 text-gray-500 text-xs font-mono">{p.reference || '-'}</td>
                <td className="p-3 text-gray-400">{new Date(p.created_at).toLocaleString('en-GB')}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
