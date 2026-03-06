import { useState, useEffect, useCallback } from 'react';
import { usePolling } from '../hooks/usePolling';
import { CapacityBar } from '../components/CapacityBar';
import { BarrierControl } from '../components/BarrierControl';
import * as api from '../lib/api';

function LiveClock() {
  const [now, setNow] = useState(new Date());
  useEffect(() => { const i = setInterval(() => setNow(new Date()), 1000); return () => clearInterval(i); }, []);
  return (
    <div className="text-right">
      <p className="text-2xl font-bold text-white tabular-nums">{now.toLocaleTimeString('en-GB')}</p>
      <p className="text-sm text-gray-500">{now.toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })}</p>
    </div>
  );
}

function MetricCard({ label, value, color = 'text-white' }: { label: string; value: string | number; color?: string }) {
  return (
    <div className="bg-gray-900 border border-gray-800 rounded-xl p-4">
      <p className="text-xs text-gray-500 uppercase tracking-wide">{label}</p>
      <p className={`text-2xl font-bold mt-1 ${color}`}>{value}</p>
    </div>
  );
}

export function Overview() {
  const fetcher = useCallback(async () => {
    const [stats, capacity, barriers, events] = await Promise.allSettled([
      api.getStats(), api.getCapacity(), api.getBarriers(), api.getEvents(20),
    ]);
    return {
      stats: stats.status === 'fulfilled' ? stats.value : {},
      capacity: capacity.status === 'fulfilled' ? capacity.value : null,
      barriers: barriers.status === 'fulfilled' ? barriers.value : [],
      events: events.status === 'fulfilled' ? events.value : {},
    };
  }, []);

  const { data, refresh } = usePolling(fetcher, 10000);
  const s = data?.stats || {};
  const cap = data?.capacity;
  const barriers = Array.isArray(data?.barriers) ? data.barriers : data?.barriers?.barriers || [];
  const events = data?.events?.events || [];

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-2xl font-bold text-white">Kyle Rise Operations</h2>
          <p className="text-sm text-gray-500">Real-time car park overview</p>
        </div>
        <LiveClock />
      </div>

      {/* Metrics */}
      <div className="grid grid-cols-5 gap-4">
        <MetricCard label="Cars In" value={s.active_sessions ?? '-'} color="text-amber-400" />
        <MetricCard label="Entries Today" value={s.today_entries ?? '-'} color="text-green-400" />
        <MetricCard label="Exits Today" value={s.today_exits ?? '-'} color="text-blue-400" />
        <MetricCard label="Revenue Today" value={`£${Number(s.today_revenue || 0).toFixed(2)}`} color="text-emerald-400" />
        <MetricCard label="Open Tickets" value={s.open_tickets ?? '-'} color="text-red-400" />
      </div>

      {/* Capacity */}
      {cap && (
        <div className="grid grid-cols-3 gap-4">
          <CapacityBar label="Ground Floor" current={cap.gf.current} max={cap.gf.max} />
          <CapacityBar label="First Floor" current={cap['1f'].current} max={cap['1f'].max} />
          <CapacityBar label="Total" current={cap.total.current} max={cap.total.max} />
        </div>
      )}

      {/* Barriers + Activity */}
      <div className="grid grid-cols-3 gap-4">
        <div className="col-span-2 space-y-3">
          <h3 className="text-sm font-semibold text-gray-400 uppercase tracking-wide">Barrier Controls</h3>
          <div className="grid grid-cols-3 gap-3">
            {barriers.length > 0 ? barriers.map((b: any) => (
              <BarrierControl key={b.id || b.barrier_id} barrier={b} onAction={refresh} />
            )) : ['krs-gf', 'krs-1f-entry', 'krs-1f-exit'].map(id => (
              <BarrierControl key={id} barrier={{ id, name: id, state: 'unknown' }} onAction={refresh} />
            ))}
          </div>
        </div>

        <div>
          <h3 className="text-sm font-semibold text-gray-400 uppercase tracking-wide mb-3">Live Activity</h3>
          <div className="bg-gray-900 border border-gray-800 rounded-xl p-3 max-h-[420px] overflow-y-auto space-y-2">
            {events.length === 0 && <p className="text-xs text-gray-600">No recent events</p>}
            {events.map((e: any, i: number) => {
              const isEntry = e.type?.includes('ENTRY');
              const isPay = e.type?.includes('PAYMENT');
              const icon = isPay ? '💳' : isEntry ? '→' : '←';
              const color = isPay ? 'text-emerald-400' : isEntry ? 'text-green-400' : 'text-red-400';
              return (
                <div key={i} className="flex items-start gap-2 text-xs border-b border-gray-800 pb-2 last:border-0">
                  <span className={`mt-0.5 ${color}`}>{icon}</span>
                  <div className="flex-1 min-w-0">
                    <p className="font-medium text-gray-300">{e.plate || e.type}</p>
                    <p className="text-gray-600 truncate">{e.type}{e.detail ? ` — ${typeof e.detail === 'string' ? e.detail : ''}` : ''}</p>
                  </div>
                  <span className="text-gray-600 whitespace-nowrap">
                    {e.created_at ? new Date(e.created_at).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' }) : ''}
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
