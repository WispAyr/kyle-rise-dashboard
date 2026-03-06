import { useState } from 'react';
import { liftBarrier, closeBarrier, latchBarrier, unlatchBarrier } from '../lib/api';

export function StatusDot({ status }: { status: string }) {
  const c: Record<string, string> = { online: 'bg-green-500', open: 'bg-green-500', offline: 'bg-red-500', closed: 'bg-red-500', warning: 'bg-yellow-500' };
  return <span className={`inline-block w-2.5 h-2.5 rounded-full ${c[status] || 'bg-gray-500'}`} />;
}

export function BarrierControl({ barrier, compact, onAction }: { barrier: any; compact?: boolean; onAction?: () => void }) {
  const [busy, setBusy] = useState('');
  const id = barrier?.id || barrier?.barrier_id || '';
  const name = barrier?.name || id;
  const state = barrier?.state || barrier?.status || 'unknown';
  const isOpen = state === 'open' || state === 'raised';

  const act = async (fn: (id: string) => Promise<any>, label: string) => {
    setBusy(label);
    try { await fn(id); onAction?.(); } catch (e) { console.error(e); }
    finally { setBusy(''); }
  };

  if (compact) {
    return (
      <div className="flex items-center gap-2">
        <StatusDot status={isOpen ? 'open' : 'closed'} />
        <span className="text-sm text-gray-300">{name}</span>
        <span className="text-xs text-gray-500">({state})</span>
        <button onClick={() => act(liftBarrier, 'lift')} disabled={!!busy} className="px-2 py-0.5 text-xs bg-green-600 hover:bg-green-500 rounded disabled:opacity-50">↑</button>
        <button onClick={() => act(closeBarrier, 'close')} disabled={!!busy} className="px-2 py-0.5 text-xs bg-red-600 hover:bg-red-500 rounded disabled:opacity-50">↓</button>
      </div>
    );
  }

  return (
    <div className="bg-gray-900 border border-gray-800 rounded-xl p-4">
      <div className="flex items-center justify-between mb-3">
        <div className="flex items-center gap-2">
          <StatusDot status={isOpen ? 'open' : 'closed'} />
          <h3 className="font-medium text-gray-200">{name}</h3>
        </div>
        <span className={`text-xs px-2 py-0.5 rounded ${isOpen ? 'bg-green-900 text-green-400' : 'bg-red-900 text-red-400'}`}>{state}</span>
      </div>
      {barrier?.last_activation && <p className="text-xs text-gray-500 mb-3">Last: {new Date(barrier.last_activation).toLocaleTimeString()}</p>}
      <div className="flex gap-2 flex-wrap">
        {[
          { fn: liftBarrier, l: 'Lift', c: 'bg-green-600 hover:bg-green-500' },
          { fn: closeBarrier, l: 'Close', c: 'bg-red-600 hover:bg-red-500' },
          { fn: latchBarrier, l: 'Latch Open', c: 'bg-amber-600 hover:bg-amber-500' },
          { fn: unlatchBarrier, l: 'Unlatch', c: 'bg-gray-600 hover:bg-gray-500' },
        ].map(b => (
          <button key={b.l} onClick={() => act(b.fn, b.l)} disabled={!!busy}
            className={`px-3 py-1.5 text-xs font-medium ${b.c} rounded-lg disabled:opacity-50 transition-colors`}>
            {busy === b.l ? '...' : b.l}
          </button>
        ))}
      </div>
    </div>
  );
}
