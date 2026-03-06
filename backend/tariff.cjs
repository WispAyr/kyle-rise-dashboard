const db = require('./db.cjs');

function getSetting(key) {
  const row = db.prepare('SELECT value FROM settings WHERE key = ?').get(key);
  return row ? row.value : null;
}

function getSettings() {
  const rows = db.prepare('SELECT key, value FROM settings').all();
  const out = {};
  for (const r of rows) out[r.key] = r.value;
  return out;
}

function setSetting(key, value) {
  db.prepare('INSERT INTO settings (key, value, updated_at) VALUES (?, ?, datetime(\'now\')) ON CONFLICT(key) DO UPDATE SET value = excluded.value, updated_at = excluded.updated_at')
    .run(key, String(value));
}

function calculateAmount(entryTime, exitTime) {
  const entry = new Date(entryTime);
  const exit = exitTime ? new Date(exitTime) : new Date();
  const graceMin = parseFloat(getSetting('grace.entry_minutes') || '10');

  let diffMs = exit - entry;
  diffMs -= graceMin * 60 * 1000;
  if (diffMs <= 0) return 0;

  const hours = diffMs / (1000 * 60 * 60);
  const ratePerHour = parseFloat(getSetting('tariff.rate_per_hour') || '0.60');
  const flatRate12h = parseFloat(getSetting('tariff.flat_rate_12h') || '5.00');
  const overstayRate = parseFloat(getSetting('tariff.overstay_rate_per_hour') || '1.00');

  if (hours <= 0) return 0;
  if (hours <= 8) return Math.round(Math.ceil(hours) * ratePerHour * 100) / 100;
  if (hours <= 12) return flatRate12h;
  const extra = Math.ceil(hours - 12);
  return Math.round((flatRate12h + extra * overstayRate) * 100) / 100;
}

module.exports = { calculateAmount, getSetting, getSettings, setSetting };
