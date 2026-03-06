const db = require('./db.cjs');
const { getSetting } = require('./tariff.cjs');
const { calculateAmount } = require('./tariff.cjs');
const vps = require('./vps.cjs');

// Auto-expire sessions older than threshold
function expireSessions() {
  const hours = parseFloat(getSetting('session.auto_expire_hours') || '24');
  const expired = db.prepare(
    `UPDATE sessions SET active = 0, payment_status = CASE WHEN payment_status = 'unpaid' THEN 'expired' ELSE payment_status END, updated_at = datetime('now')
     WHERE active = 1 AND entry_time < datetime('now', '-' || ? || ' hours')`
  ).run(hours);
  if (expired.changes > 0) {
    console.log(`[CRON] Expired ${expired.changes} sessions (>${hours}h)`);
    // Generate tickets for expired unpaid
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

function startCron() {
  // Run every 5 minutes
  setInterval(() => {
    expireSessions();
    retryVpsPushes();
  }, 5 * 60 * 1000);

  // Initial run
  setTimeout(() => {
    expireSessions();
    retryVpsPushes();
  }, 10000);

  console.log('[CRON] Background tasks started');
}

module.exports = { startCron, expireSessions };
