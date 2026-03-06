export function CapacityBar({ label, current, max }: { label: string; current: number; max: number }) {
  const pct = max > 0 ? Math.round((current / max) * 100) : 0;
  const available = Math.max(0, max - current);
  const color = pct >= 100 ? 'bg-red-500' : pct >= 90 ? 'bg-amber-500' : pct >= 70 ? 'bg-yellow-500' : 'bg-green-500';
  const textColor = pct >= 100 ? 'text-red-400' : pct >= 90 ? 'text-amber-400' : 'text-green-400';
  const badge = pct >= 100 ? 'FULL' : pct >= 90 ? 'NEARLY FULL' : null;

  return (
    <div className="bg-gray-900 border border-gray-800 rounded-xl p-4">
      <div className="flex items-center justify-between mb-1">
        <h3 className="font-semibold text-gray-200">{label}</h3>
        {badge && (
          <span className={`text-[10px] font-bold px-2 py-0.5 rounded ${pct >= 100 ? 'bg-red-900 text-red-400' : 'bg-amber-900 text-amber-400'}`}>
            {badge}
          </span>
        )}
      </div>
      <p className={`text-3xl font-bold tabular-nums ${textColor}`}>
        {current} <span className="text-base font-normal text-gray-500">/ {max}</span>
      </p>
      <div className="mt-2 h-3 bg-gray-800 rounded-full overflow-hidden">
        <div className={`h-full ${color} rounded-full transition-all duration-500`} style={{ width: `${Math.min(pct, 100)}%` }} />
      </div>
      <div className="flex justify-between mt-1">
        <span className="text-xs text-gray-500">{available} available</span>
        <span className="text-xs text-gray-500">{pct}%</span>
      </div>
    </div>
  );
}
