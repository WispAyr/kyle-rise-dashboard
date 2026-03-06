import { useCallback } from 'react';
import { usePolling } from '../hooks/usePolling';
import { BarrierControl, StatusDot } from '../components/BarrierControl';
import * as api from '../lib/api';

const PRESETS = ['default', 'welcome', 'full', 'closed'];

export function Hardware() {
  const fetcher = useCallback(async () => {
    const [barriers, bollards, displayBollards, health] = await Promise.allSettled([
      api.getBarriers(), api.getSentryBollards(), api.getDisplayBollards(), api.getDisplayHealth(),
    ]);
    return {
      barriers: barriers.status === 'fulfilled' ? barriers.value : [],
      bollards: bollards.status === 'fulfilled' ? bollards.value : [],
      displayBollards: displayBollards.status === 'fulfilled' ? displayBollards.value : [],
      health: health.status === 'fulfilled' ? health.value : null,
    };
  }, []);

  const { data, refresh } = usePolling(fetcher, 15000);
  const barriers = Array.isArray(data?.barriers) ? data.barriers : data?.barriers?.barriers || [];
  const bollards = Array.isArray(data?.displayBollards) ? data.displayBollards : data?.displayBollards?.bollards || [];
  const fallbackBollards = Array.isArray(data?.bollards) ? data.bollards : data?.bollards?.bollards || [];
  const allBollards = bollards.length > 0 ? bollards : fallbackBollards;

  return (
    <div className="space-y-6">
      <h2 className="text-xl font-bold text-white">Barriers & Hardware</h2>

      <div>
        <h3 className="text-sm font-semibold text-gray-400 uppercase tracking-wide mb-3">Barriers</h3>
        <div className="grid grid-cols-3 gap-4">
          {barriers.length > 0 ? barriers.map((b: any) => (
            <BarrierControl key={b.id || b.barrier_id} barrier={b} onAction={refresh} />
          )) : ['krs-gf', 'krs-1f-entry', 'krs-1f-exit'].map(id => (
            <BarrierControl key={id} barrier={{ id, name: id, state: 'unknown' }} onAction={refresh} />
          ))}
        </div>
      </div>

      {/* Floor layout */}
      <div className="bg-gray-900 border border-gray-800 rounded-xl p-6">
        <h3 className="text-sm font-semibold text-gray-400 uppercase tracking-wide mb-4">Floor Layout</h3>
        <div className="grid grid-cols-2 gap-6">
          {[
            { name: 'Ground Floor', ids: ['gf'] },
            { name: 'First Floor', ids: ['1f-entry', '1f-exit'] },
          ].map(floor => (
            <div key={floor.name} className="border border-gray-700 rounded-lg p-4">
              <h4 className="font-medium text-gray-300 mb-3">{floor.name}</h4>
              <div className="flex items-center justify-around">
                {floor.ids.map(bId => {
                  const b = barriers.find((x: any) => (x.id || x.barrier_id || '')?.includes(bId));
                  const isOpen = b && (b.state === 'open' || b.status === 'open');
                  return (
                    <div key={bId} className="text-center">
                      <div className="text-xs text-gray-500 mb-1">{bId.includes('entry') ? 'Entry' : bId.includes('exit') ? 'Exit' : 'Entry/Exit'}</div>
                      <div className={`w-16 h-3 rounded ${isOpen ? 'bg-green-500' : b ? 'bg-red-500' : 'bg-gray-700'}`} />
                      <div className="text-[10px] text-gray-600 mt-1">krs-{bId}</div>
                    </div>
                  );
                })}
                <div className="flex-1 border-t border-dashed border-gray-700 mx-4" />
                <div className="text-gray-600 text-xs">Parking</div>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Bollards */}
      <div>
        <h3 className="text-sm font-semibold text-gray-400 uppercase tracking-wide mb-3">IceCloud Bollards</h3>
        <div className="grid grid-cols-3 gap-4">
          {allBollards.length > 0 ? allBollards.map((b: any, i: number) => (
            <div key={i} className="bg-gray-900 border border-gray-800 rounded-xl p-4">
              <div className="flex items-center justify-between mb-2">
                <div className="flex items-center gap-2">
                  <StatusDot status={b.online || b.connected ? 'online' : 'offline'} />
                  <span className="font-medium text-gray-200">{b.name || b.id || `Bollard ${i + 1}`}</span>
                </div>
                <span className="text-xs text-gray-600">{b.ip || ''}</span>
              </div>
              {(b.last_heartbeat || b.last_seen) && (
                <p className="text-xs text-gray-600">Last seen: {new Date(b.last_heartbeat || b.last_seen).toLocaleTimeString('en-GB')}</p>
              )}
            </div>
          )) : [
            { name: 'krs-entry', ip: '.200' }, { name: 'krs-exit', ip: '.201' }, { name: 'krs-combo', ip: '.203' }
          ].map(b => (
            <div key={b.name} className="bg-gray-900 border border-gray-800 rounded-xl p-4">
              <div className="flex items-center gap-2">
                <StatusDot status="offline" />
                <span className="font-medium text-gray-200">{b.name}</span>
                <span className="text-xs text-gray-600">{b.ip}</span>
              </div>
              <p className="text-xs text-gray-600 mt-1">No data</p>
            </div>
          ))}
        </div>
      </div>

      {/* Display presets */}
      <div>
        <h3 className="text-sm font-semibold text-gray-400 uppercase tracking-wide mb-3">LED Display Presets</h3>
        <div className="flex gap-3">
          {PRESETS.map(p => (
            <button key={p} onClick={() => api.setDisplayPreset(p)}
              className="px-4 py-2 text-sm bg-gray-800 hover:bg-gray-700 border border-gray-700 rounded-lg capitalize transition-colors">{p}</button>
          ))}
        </div>
      </div>
    </div>
  );
}
