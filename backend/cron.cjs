const db = require('./db.cjs');
const { getSetting, calculateAmount } = require('./tariff.cjs');
const vps = require('./vps.cjs');
const { syncWhitelist } = require('./monday-sync.cjs');

// Auto-expire sessions older than threshold
function expireSessions() {
  const hours = parseFloat(getSetting('session.auto_expire_hours') || '24');
  const expired = db.prepare(
    `UPDATE sessions SET active = 0, payment_status = CASE WHEN payment_status = 'unpaid' THEN 'expired' ELSE payment_status END, updated_at = datetime('now')
     WHERE active = 1 AND entry_time < datetime('now', '-' || ? || ' hours')`
  ).run(hours);
  if (expired.changes > 0) {
    console.log(`[CRON] Expired ${expired.changes} sessions (>${hours}h)`);
    const expiredSessions = db.prepare(
      `SELECT * FROM sessions WHERE payment_status = 'expired' AND id NOT IN (SELECT COALESCE(session_id,0) FROM tickets WHERE reason = 'OVERSTAY')`
    ).all();
    for (const s of expiredSessions) {
      const amount = calculateAmount(s.entry_time, s.exit_time || new Date().toISOString());
      db.prepare('INSERT INTO tickets (session_id, plate, reason, amount_owed, entry_time) VALUES (?, ?, ?, ?, ?)')
        .run(s.id, s.plate, 'OVERSTAY', amount, s.entry_time);
    }
  }
}

// Retry VPS pushes for failed entries
function retryVpsPushes() {
  vps.retryPushes(db);
}

// Monday.com whitelist sync
async function runMondaySync() {
  try {
    const result = await syncWhitelist();
    if (result.synced) {
      console.log(`[CRON] Monday sync: +${result.added} added, ~${result.updated} updated`);
    }
  } catch (err) {
    console.error(`[CRON] Monday sync error: ${err.message}`);
  }
}

function startCron() {
  // Session expiry + VPS retry: every 5 minutes
  setInterval(() => {
    expireSessions();
    retryVpsPushes();
  }, 5 * 60 * 1000);

  // Monday.com sync: every 15 minutes
  const syncInterval = parseInt(getSetting('monday.sync_interval_minutes') || '15');
  setInterval(() => {
    runMondaySync();
  }, syncInterval * 60 * 1000);

  // Initial runs
  setTimeout(() => {
    expireSessions();
    retryVpsPushes();
  }, 10000);

  // Initial Monday sync after 15s
  setTimeout(() => {
    runMondaySync();
  }, 15000);

  console.log(`[CRON] Background tasks started (Monday sync every ${syncInterval}min)`);
}

module.exports = { startCron, expireSessions, runMondaySync };
