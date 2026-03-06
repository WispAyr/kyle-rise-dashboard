// VPS push/poll integration
// Delta pushes entries to VPS, polls VPS for payment status on exit

const { getSetting } = require('./tariff.cjs');

function getVpsUrl() {
  return (getSetting('vps.payment_url') || 'https://payments.kylerise.info').replace(/\/$/, '');
}

function isVpsEnabled() {
  return getSetting('vps.push_enabled') === 'true';
}

// Push a new entry to VPS
async function pushEntry(session) {
  if (!isVpsEnabled()) return { ok: false, reason: 'vps_disabled' };
  const url = `${getVpsUrl()}/api/sessions/entry`;
  try {
    const res = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        plate: session.plate,
        entry_time: session.entry_time,
        floor: session.floor,
        site: getSetting('site.code') || 'KRS01',
        session_id: session.id,
      }),
      signal: AbortSignal.timeout(5000),
    });
    if (!res.ok) return { ok: false, reason: `http_${res.status}` };
    return { ok: true, data: await res.json().catch(() => ({})) };
  } catch (e) {
    console.error('[VPS] Push entry failed:', e.message);
    return { ok: false, reason: e.message };
  }
}

// Check payment status on VPS for a plate
async function checkPayment(plate) {
  if (!isVpsEnabled()) return { ok: false, reason: 'vps_disabled' };
  const url = `${getVpsUrl()}/api/sessions/${encodeURIComponent(plate)}`;
  try {
    const res = await fetch(url, {
      signal: AbortSignal.timeout(5000),
    });
    if (!res.ok) return { ok: false, reason: `http_${res.status}` };
    const data = await res.json();
    return { ok: true, data };
  } catch (e) {
    console.error('[VPS] Check payment failed:', e.message);
    return { ok: false, reason: e.message };
  }
}

// Retry pushing un-pushed sessions (called periodically)
async function retryPushes(db) {
  if (!isVpsEnabled()) return;
  const unpushed = db.prepare('SELECT * FROM sessions WHERE vps_pushed = 0 AND active = 1 ORDER BY id LIMIT 20').all();
  for (const s of unpushed) {
    const result = await pushEntry(s);
    if (result.ok) {
      db.prepare('UPDATE sessions SET vps_pushed = 1, updated_at = datetime(\'now\') WHERE id = ?').run(s.id);
    }
  }
}

module.exports = { pushEntry, checkPayment, retryPushes, getVpsUrl, isVpsEnabled };
