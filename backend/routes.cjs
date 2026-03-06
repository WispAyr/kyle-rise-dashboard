const express = require('express');
const db = require('./db.cjs');
const { calculateAmount, getSetting, getSettings, setSetting } = require('./tariff.cjs');
const vps = require('./vps.cjs');

const router = express.Router();

// --- Helpers ---
function barrierToFloor(barrier) {
  if (!barrier) return 'GF';
  if (barrier.includes('1f')) return '1F';
  return 'GF';
}

function isWhitelisted(plate) {
  return db.prepare('SELECT id FROM whitelist WHERE plate = ? AND active = 1 AND (expires_at IS NULL OR expires_at > datetime(\'now\'))').get(plate.toUpperCase());
}

function logEvent(type, plate, detail) {
  db.prepare('INSERT INTO events_log (type, plate, detail) VALUES (?, ?, ?)').run(type, plate || null, typeof detail === 'string' ? detail : JSON.stringify(detail));
}

// --- Sessions ---
// Entry webhook (from SentryFlow or manual)
router.post('/sessions/entry', async (req, res) => {
  const { plate, floor, camera, barrier, entry_time } = req.body;
  if (!plate) return res.status(400).json({ error: 'plate required' });

  const normPlate = plate.toUpperCase().replace(/\s+/g, '');
  const assignedFloor = floor || barrierToFloor(barrier);

  // Check for existing active session
  const existing = db.prepare('SELECT id FROM sessions WHERE plate = ? AND active = 1').get(normPlate);
  if (existing) {
    logEvent('DUPLICATE_ENTRY', normPlate, { existing_id: existing.id });
    return res.json({ ok: true, session_id: existing.id, duplicate: true });
  }

  const wl = isWhitelisted(normPlate);
  const payStatus = wl ? 'whitelisted' : 'unpaid';

  const result = db.prepare(
    'INSERT INTO sessions (plate, floor, entry_camera, entry_barrier, payment_status, entry_time) VALUES (?, ?, ?, ?, ?, ?)'
  ).run(normPlate, assignedFloor, camera || null, barrier || null, payStatus, entry_time || new Date().toISOString());

  const session = db.prepare('SELECT * FROM sessions WHERE id = ?').get(result.lastInsertRowid);
  logEvent('ENTRY', normPlate, { session_id: session.id, floor: assignedFloor, whitelisted: !!wl });

  // Push to VPS (fire and forget)
  vps.pushEntry(session).then(r => {
    if (r.ok) db.prepare('UPDATE sessions SET vps_pushed = 1, updated_at = datetime(\'now\') WHERE id = ?').run(session.id);
  });

  res.json({ ok: true, session_id: session.id, floor: assignedFloor, whitelisted: !!wl });
});

// Exit webhook
router.post('/sessions/exit', async (req, res) => {
  const { plate, camera, barrier } = req.body;
  if (!plate) return res.status(400).json({ error: 'plate required' });

  const normPlate = plate.toUpperCase().replace(/\s+/g, '');
  const session = db.prepare('SELECT * FROM sessions WHERE plate = ? AND active = 1 ORDER BY entry_time DESC LIMIT 1').get(normPlate);

  if (!session) {
    logEvent('EXIT_NO_SESSION', normPlate, {});
    return res.json({ ok: true, allowed: true, reason: 'no_session' });
  }

  const graceExit = parseFloat(getSetting('grace.exit_minutes') || '10');
  const entryGrace = parseFloat(getSetting('grace.entry_minutes') || '10');
  const entryMs = Date.now() - new Date(session.entry_time).getTime();

  // Within entry grace period — free exit
  if (entryMs < entryGrace * 60 * 1000) {
    db.prepare('UPDATE sessions SET exit_time = datetime(\'now\'), exit_camera = ?, active = 0, payment_status = \'grace\', exit_allowed = 1, updated_at = datetime(\'now\') WHERE id = ?')
      .run(camera || null, session.id);
    logEvent('EXIT_GRACE', normPlate, { session_id: session.id, reason: 'entry_grace' });
    return res.json({ ok: true, allowed: true, reason: 'entry_grace_period' });
  }

  // Whitelisted — always allowed
  if (session.payment_status === 'whitelisted' || isWhitelisted(normPlate)) {
    db.prepare('UPDATE sessions SET exit_time = datetime(\'now\'), exit_camera = ?, active = 0, payment_status = \'whitelisted\', exit_allowed = 1, updated_at = datetime(\'now\') WHERE id = ?')
      .run(camera || null, session.id);
    logEvent('EXIT_WHITELISTED', normPlate, { session_id: session.id });
    return res.json({ ok: true, allowed: true, reason: 'whitelisted' });
  }

  // Paid locally
  if (session.payment_status === 'paid') {
    db.prepare('UPDATE sessions SET exit_time = datetime(\'now\'), exit_camera = ?, active = 0, exit_allowed = 1, updated_at = datetime(\'now\') WHERE id = ?')
      .run(camera || null, session.id);
    logEvent('EXIT_PAID', normPlate, { session_id: session.id });
    return res.json({ ok: true, allowed: true, reason: 'paid' });
  }

  // Fallback: check VPS for payment
  const vpsResult = await vps.checkPayment(normPlate);
  if (vpsResult.ok && vpsResult.data && (vpsResult.data.payment_status === 'paid' || vpsResult.data.paid)) {
    const amt = vpsResult.data.amount_paid || vpsResult.data.amount || 0;
    db.prepare('UPDATE sessions SET exit_time = datetime(\'now\'), exit_camera = ?, active = 0, payment_status = \'paid\', amount_paid = ?, exit_allowed = 1, updated_at = datetime(\'now\') WHERE id = ?')
      .run(camera || null, amt, session.id);
    db.prepare('INSERT INTO payments (session_id, plate, amount, provider, reference) VALUES (?, ?, ?, ?, ?)')
      .run(session.id, normPlate, amt, 'stripe-vps', vpsResult.data.payment_ref || null);
    logEvent('EXIT_PAID_VPS_FALLBACK', normPlate, { session_id: session.id });
    return res.json({ ok: true, allowed: true, reason: 'paid_vps_fallback' });
  }

  // Unpaid exit — generate ticket
  const amount = calculateAmount(session.entry_time);
  db.prepare('UPDATE sessions SET exit_time = datetime(\'now\'), exit_camera = ?, active = 0, amount_due = ?, exit_allowed = 0, updated_at = datetime(\'now\') WHERE id = ?')
    .run(camera || null, amount, session.id);

  db.prepare('INSERT INTO tickets (session_id, plate, reason, amount_owed, entry_time, exit_time) VALUES (?, ?, ?, ?, ?, datetime(\'now\'))')
    .run(session.id, normPlate, 'UNPAID_EXIT', amount, session.entry_time);

  logEvent('EXIT_UNPAID', normPlate, { session_id: session.id, amount });
  return res.json({ ok: true, allowed: false, reason: 'unpaid', amount_owed: amount, ticket: true });
});

// Mark paid (called by VPS push or manual)
router.post('/sessions/:plate/mark-paid', (req, res) => {
  const normPlate = req.params.plate.toUpperCase().replace(/\s+/g, '');
  const { amount, reference, provider } = req.body;

  const session = db.prepare('SELECT * FROM sessions WHERE plate = ? AND active = 1 ORDER BY entry_time DESC LIMIT 1').get(normPlate);
  if (!session) return res.status(404).json({ error: 'no active session' });

  const amt = amount || calculateAmount(session.entry_time);

  db.prepare('UPDATE sessions SET payment_status = \'paid\', amount_paid = ?, amount_due = ?, payment_ref = ?, exit_allowed = 1, updated_at = datetime(\'now\') WHERE id = ?')
    .run(amt, amt, reference || null, session.id);

  db.prepare('INSERT INTO payments (session_id, plate, amount, provider, reference) VALUES (?, ?, ?, ?, ?)')
    .run(session.id, normPlate, amt, provider || 'stripe', reference || null);

  logEvent('PAYMENT', normPlate, { session_id: session.id, amount: amt, provider: provider || 'stripe' });
  res.json({ ok: true, session_id: session.id, amount: amt });
});

// Get session for a plate (VPS lookup or dashboard)
router.get('/sessions/:plate', (req, res) => {
  const normPlate = req.params.plate.toUpperCase().replace(/\s+/g, '');
  const session = db.prepare('SELECT * FROM sessions WHERE plate = ? AND active = 1 ORDER BY entry_time DESC LIMIT 1').get(normPlate);
  if (!session) return res.status(404).json({ error: 'no active session' });
  session.amount_due = calculateAmount(session.entry_time);
  res.json(session);
});

// Calculate amount for a plate
router.get('/sessions/:plate/amount', (req, res) => {
  const normPlate = req.params.plate.toUpperCase().replace(/\s+/g, '');
  const session = db.prepare('SELECT * FROM sessions WHERE plate = ? AND active = 1 ORDER BY entry_time DESC LIMIT 1').get(normPlate);
  if (!session) return res.status(404).json({ error: 'no active session' });
  const amount = calculateAmount(session.entry_time);
  res.json({ plate: normPlate, amount, entry_time: session.entry_time, floor: session.floor });
});

// List active sessions
router.get('/sessions', (req, res) => {
  const active = req.query.active !== 'false';
  const limit = Math.min(parseInt(req.query.limit) || 100, 500);
  let sessions;
  if (active) {
    sessions = db.prepare('SELECT * FROM sessions WHERE active = 1 ORDER BY entry_time DESC LIMIT ?').all(limit);
  } else {
    sessions = db.prepare('SELECT * FROM sessions ORDER BY entry_time DESC LIMIT ?').all(limit);
  }
  // Recalculate live amounts
  for (const s of sessions) {
    if (s.active && s.payment_status === 'unpaid') {
      s.amount_due = calculateAmount(s.entry_time);
    }
  }
  res.json({ sessions, count: sessions.length });
});

// --- Capacity ---
router.get('/capacity', (req, res) => {
  const gfMax = parseInt(getSetting('capacity.gf_max') || '40');
  const f1Max = parseInt(getSetting('capacity.1f_max') || '40');
  const gfCurrent = db.prepare('SELECT COUNT(*) as c FROM sessions WHERE floor = \'GF\' AND active = 1').get().c;
  const f1Current = db.prepare('SELECT COUNT(*) as c FROM sessions WHERE floor = \'1F\' AND active = 1').get().c;

  res.json({
    gf: { current: gfCurrent, max: gfMax, available: Math.max(0, gfMax - gfCurrent), full: gfCurrent >= gfMax, pct: Math.round((gfCurrent / gfMax) * 100) },
    '1f': { current: f1Current, max: f1Max, available: Math.max(0, f1Max - f1Current), full: f1Current >= f1Max, pct: Math.round((f1Current / f1Max) * 100) },
    total: { current: gfCurrent + f1Current, max: gfMax + f1Max, available: Math.max(0, (gfMax + f1Max) - (gfCurrent + f1Current)), full: (gfCurrent + f1Current) >= (gfMax + f1Max), pct: Math.round(((gfCurrent + f1Current) / (gfMax + f1Max)) * 100) },
  });
});

// --- Payments ---
router.get('/payments', (req, res) => {
  const limit = Math.min(parseInt(req.query.limit) || 100, 500);
  const payments = db.prepare('SELECT * FROM payments ORDER BY created_at DESC LIMIT ?').all(limit);
  res.json({ payments, count: payments.length });
});

router.get('/payments/stats', (req, res) => {
  const today = db.prepare("SELECT COALESCE(SUM(amount),0) as total, COUNT(*) as count FROM payments WHERE date(created_at) = date('now')").get();
  const week = db.prepare("SELECT COALESCE(SUM(amount),0) as total, COUNT(*) as count FROM payments WHERE created_at >= datetime('now', '-7 days')").get();
  const month = db.prepare("SELECT COALESCE(SUM(amount),0) as total, COUNT(*) as count FROM payments WHERE created_at >= datetime('now', '-30 days')").get();
  res.json({ today: { revenue: today.total, count: today.count }, week: { revenue: week.total, count: week.count }, month: { revenue: month.total, count: month.count } });
});

// --- Whitelist ---
router.get('/whitelist', (req, res) => {
  const cat = req.query.category;
  let items;
  if (cat && cat !== 'all') {
    items = db.prepare('SELECT * FROM whitelist WHERE active = 1 AND category = ? ORDER BY plate').all(cat);
  } else {
    items = db.prepare('SELECT * FROM whitelist WHERE active = 1 ORDER BY category, plate').all();
  }
  res.json({ whitelist: items, count: items.length });
});

router.post('/whitelist', (req, res) => {
  const { plate, category, reason, expires_at, added_by } = req.body;
  if (!plate) return res.status(400).json({ error: 'plate required' });
  try {
    const result = db.prepare('INSERT INTO whitelist (plate, category, reason, expires_at, added_by) VALUES (?, ?, ?, ?, ?)')
      .run(plate.toUpperCase().replace(/\s+/g, ''), category || 'Staff', reason || null, expires_at || null, added_by || 'manual');
    logEvent('WHITELIST_ADD', plate.toUpperCase(), { category, reason });
    res.json({ ok: true, id: result.lastInsertRowid });
  } catch (e) {
    if (e.message.includes('UNIQUE')) return res.status(409).json({ error: 'plate already whitelisted in this category' });
    throw e;
  }
});

router.post('/whitelist/bulk', (req, res) => {
  const { plates, category, reason } = req.body;
  if (!plates || !Array.isArray(plates)) return res.status(400).json({ error: 'plates array required' });
  const ins = db.prepare('INSERT OR IGNORE INTO whitelist (plate, category, reason, added_by) VALUES (?, ?, ?, ?)');
  const tx = db.transaction((list) => {
    let added = 0;
    for (const p of list) {
      const r = ins.run(p.toUpperCase().replace(/\s+/g, ''), category || 'Staff', reason || null, 'bulk');
      if (r.changes) added++;
    }
    return added;
  });
  const added = tx(plates);
  logEvent('WHITELIST_BULK', null, { count: added, category });
  res.json({ ok: true, added });
});

router.delete('/whitelist/:id', (req, res) => {
  const item = db.prepare('SELECT plate FROM whitelist WHERE id = ?').get(req.params.id);
  db.prepare('UPDATE whitelist SET active = 0, updated_at = datetime(\'now\') WHERE id = ?').run(req.params.id);
  if (item) logEvent('WHITELIST_REMOVE', item.plate, {});
  res.json({ ok: true });
});

// --- Tickets ---
router.get('/tickets', (req, res) => {
  const status = req.query.status;
  const limit = Math.min(parseInt(req.query.limit) || 100, 500);
  let items;
  if (status && status !== 'all') {
    items = db.prepare('SELECT * FROM tickets WHERE status = ? ORDER BY created_at DESC LIMIT ?').all(status, limit);
  } else {
    items = db.prepare('SELECT * FROM tickets ORDER BY created_at DESC LIMIT ?').all(limit);
  }
  res.json({ tickets: items, count: items.length });
});

router.patch('/tickets/:id', (req, res) => {
  const { status, notes } = req.body;
  if (status) db.prepare('UPDATE tickets SET status = ?, updated_at = datetime(\'now\') WHERE id = ?').run(status, req.params.id);
  if (notes !== undefined) db.prepare('UPDATE tickets SET notes = ?, updated_at = datetime(\'now\') WHERE id = ?').run(notes, req.params.id);
  logEvent('TICKET_UPDATE', null, { ticket_id: req.params.id, status, notes });
  res.json({ ok: true });
});

// --- Events Log ---
router.get('/events', (req, res) => {
  const limit = Math.min(parseInt(req.query.limit) || 50, 200);
  const events = db.prepare('SELECT * FROM events_log ORDER BY created_at DESC LIMIT ?').all(limit);
  res.json({ events, count: events.length });
});

// --- Settings ---
router.get('/settings', (req, res) => {
  res.json(getSettings());
});

router.put('/settings', (req, res) => {
  const updates = req.body;
  if (typeof updates !== 'object') return res.status(400).json({ error: 'object required' });
  for (const [k, v] of Object.entries(updates)) {
    setSetting(k, v);
  }
  logEvent('SETTINGS_UPDATE', null, updates);
  res.json({ ok: true });
});

// --- Stats (overview) ---
router.get('/stats', (req, res) => {
  const activeSessions = db.prepare('SELECT COUNT(*) as c FROM sessions WHERE active = 1').get().c;
  const todayEntries = db.prepare("SELECT COUNT(*) as c FROM sessions WHERE date(entry_time) = date('now')").get().c;
  const todayExits = db.prepare("SELECT COUNT(*) as c FROM sessions WHERE date(exit_time) = date('now') AND active = 0").get().c;
  const todayRevenue = db.prepare("SELECT COALESCE(SUM(amount),0) as t FROM payments WHERE date(created_at) = date('now')").get().t;
  const openTickets = db.prepare("SELECT COUNT(*) as c FROM tickets WHERE status = 'open'").get().c;
  res.json({ active_sessions: activeSessions, today_entries: todayEntries, today_exits: todayExits, today_revenue: todayRevenue, open_tickets: openTickets });
});

module.exports = router;

// --- Monday.com Sync ---
const { syncWhitelist } = require('./monday-sync.cjs');

router.post('/monday/sync', async (req, res) => {
  try {
    const result = await syncWhitelist();
    res.json(result);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.get('/monday/status', (req, res) => {
  const mondayItems = db.prepare("SELECT COUNT(*) as c FROM whitelist WHERE source LIKE 'monday-%' AND active = 1").get().c;
  const lastSync = db.prepare("SELECT created_at FROM events_log WHERE type = 'MONDAY_SYNC' ORDER BY created_at DESC LIMIT 1").get();
  res.json({ 
    enabled: getSetting('monday.enabled') === 'true',
    board_id: getSetting('monday.board_id'),
    synced_count: mondayItems,
    last_sync: lastSync?.created_at || null,
    interval_minutes: parseInt(getSetting('monday.sync_interval_minutes') || '15'),
  });
});
