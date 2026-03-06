import { useCallback, useState, useEffect } from 'react';
import { usePolling } from '../hooks/usePolling';
import * as api from '../lib/api';

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div className="bg-gray-900 border border-gray-800 rounded-xl p-5">
      <h3 className="text-sm font-semibold text-amber-400 uppercase tracking-wide mb-4">{title}</h3>
      {children}
    </div>
  );
}

function Field({ label, value, onChange, type = 'text', suffix }: { label: string; value: string; onChange: (v: string) => void; type?: string; suffix?: string }) {
  return (
    <div className="flex items-center justify-between py-2">
      <label className="text-sm text-gray-300">{label}</label>
      <div className="flex items-center gap-2">
        <input type={type} value={value} onChange={e => onChange(e.target.value)}
          className="bg-gray-800 border border-gray-700 rounded px-3 py-1.5 text-sm text-white w-32 text-right focus:outline-none focus:border-amber-500" />
        {suffix && <span className="text-xs text-gray-500 w-12">{suffix}</span>}
      </div>
    </div>
  );
}

export function Settings() {
  const fetcher = useCallback(() => api.getSettings(), []);
  const { data } = usePolling(fetcher, 60000);
  const [local, setLocal] = useState<Record<string, string>>({});
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);

  useEffect(() => {
    if (data) setLocal(data);
  }, [data]);

  const set = (key: string, value: string) => setLocal(prev => ({ ...prev, [key]: value }));

  const save = async () => {
    setSaving(true);
    try {
      await api.saveSettings(local);
      setSaved(true);
      setTimeout(() => setSaved(false), 2000);
    } catch (e: any) { alert(e.message); }
    finally { setSaving(false); }
  };

  if (!data) return <div className="text-gray-500">Loading settings...</div>;

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <h2 className="text-xl font-bold text-white">Settings</h2>
        <button onClick={save} disabled={saving}
          className={`px-4 py-2 text-sm font-medium rounded-lg transition-colors ${saved ? 'bg-green-600 text-white' : 'bg-amber-600 hover:bg-amber-500 text-white'} disabled:opacity-50`}>
          {saving ? 'Saving...' : saved ? '✓ Saved' : 'Save All'}
        </button>
      </div>

      <div className="grid grid-cols-2 gap-6">
        <Section title="Floor Capacity">
          <p className="text-xs text-gray-500 mb-3">Maximum parking spaces per floor</p>
          <Field label="Ground Floor (GF)" value={local['capacity.gf_max'] || '40'} onChange={v => set('capacity.gf_max', v)} type="number" suffix="spaces" />
          <Field label="First Floor (1F)" value={local['capacity.1f_max'] || '40'} onChange={v => set('capacity.1f_max', v)} type="number" suffix="spaces" />
          <div className="border-t border-gray-800 mt-2 pt-2 flex items-center justify-between text-sm">
            <span className="text-gray-400 font-medium">Total</span>
            <span className="text-white font-bold">{(parseInt(local['capacity.gf_max'] || '40') + parseInt(local['capacity.1f_max'] || '40'))} spaces</span>
          </div>
        </Section>

        <Section title="Tariff">
          <Field label="Rate per hour (1-8h)" value={local['tariff.rate_per_hour'] || '0.60'} onChange={v => set('tariff.rate_per_hour', v)} type="number" suffix="£/hr" />
          <Field label="Flat rate (≤12h)" value={local['tariff.flat_rate_12h'] || '5.00'} onChange={v => set('tariff.flat_rate_12h', v)} type="number" suffix="£" />
          <Field label="Overstay rate (>12h)" value={local['tariff.overstay_rate_per_hour'] || '1.00'} onChange={v => set('tariff.overstay_rate_per_hour', v)} type="number" suffix="£/hr" />
          <div className="border-t border-gray-800 mt-3 pt-3">
            <p className="text-xs text-gray-500">Tariff: £{local['tariff.rate_per_hour'] || '0.60'}/hr for 1-8h → £{local['tariff.flat_rate_12h'] || '5.00'} flat ≤12h → +£{local['tariff.overstay_rate_per_hour'] || '1.00'}/hr after</p>
          </div>
        </Section>

        <Section title="Grace Periods">
          <Field label="Entry grace" value={local['grace.entry_minutes'] || '10'} onChange={v => set('grace.entry_minutes', v)} type="number" suffix="mins" />
          <Field label="Exit grace" value={local['grace.exit_minutes'] || '10'} onChange={v => set('grace.exit_minutes', v)} type="number" suffix="mins" />
          <Field label="Auto-expire sessions" value={local['session.auto_expire_hours'] || '24'} onChange={v => set('session.auto_expire_hours', v)} type="number" suffix="hours" />
        </Section>

        <Section title="VPS Payment Integration">
          <div className="space-y-3">
            <div className="flex items-center justify-between py-2">
              <label className="text-sm text-gray-300">Push entries to VPS</label>
              <button onClick={() => set('vps.push_enabled', local['vps.push_enabled'] === 'true' ? 'false' : 'true')}
                className={`relative w-10 h-5 rounded-full transition-colors ${local['vps.push_enabled'] === 'true' ? 'bg-green-600' : 'bg-gray-700'}`}>
                <span className={`absolute top-0.5 w-4 h-4 rounded-full bg-white transition-transform ${local['vps.push_enabled'] === 'true' ? 'left-5' : 'left-0.5'}`} />
              </button>
            </div>
            <div>
              <label className="text-xs text-gray-500 block mb-1">Payment URL</label>
              <input value={local['vps.payment_url'] || ''} onChange={e => set('vps.payment_url', e.target.value)}
                className="w-full bg-gray-800 border border-gray-700 rounded px-3 py-1.5 text-sm text-white focus:outline-none focus:border-amber-500" />
            </div>
          </div>
        </Section>

        <Section title="Monday.com Sync">
          <div className="space-y-3">
            <div className="flex items-center justify-between py-2">
              <label className="text-sm text-gray-300">Enable sync</label>
              <button onClick={() => set('monday.enabled', local['monday.enabled'] === 'true' ? 'false' : 'true')}
                className={`relative w-10 h-5 rounded-full transition-colors ${local['monday.enabled'] === 'true' ? 'bg-green-600' : 'bg-gray-700'}`}>
                <span className={`absolute top-0.5 w-4 h-4 rounded-full bg-white transition-transform ${local['monday.enabled'] === 'true' ? 'left-5' : 'left-0.5'}`} />
              </button>
            </div>
            <div>
              <label className="text-xs text-gray-500 block mb-1">API Key</label>
              <input type="password" value={local['monday.api_key'] || ''} onChange={e => set('monday.api_key', e.target.value)}
                className="w-full bg-gray-800 border border-gray-700 rounded px-3 py-1.5 text-sm text-white focus:outline-none focus:border-amber-500" />
            </div>
            <div>
              <label className="text-xs text-gray-500 block mb-1">Board ID</label>
              <input value={local['monday.board_id'] || ''} onChange={e => set('monday.board_id', e.target.value)}
                className="w-full bg-gray-800 border border-gray-700 rounded px-3 py-1.5 text-sm text-white focus:outline-none focus:border-amber-500" />
            </div>
            <Field label="Sync interval" value={local['monday.sync_interval_minutes'] || '15'} onChange={v => set('monday.sync_interval_minutes', v)} type="number" suffix="mins" />
          </div>
        </Section>

        <Section title="Site">
          <Field label="Site code" value={local['site.code'] || 'KRS01'} onChange={v => set('site.code', v)} />
          <Field label="Site name" value={local['site.name'] || 'Kyle Rise'} onChange={v => set('site.name', v)} />
        </Section>
      </div>
    </div>
  );
}
