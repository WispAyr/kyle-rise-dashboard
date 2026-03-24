const express = require('express');
const path = require('path');
const { Pool } = require('pg');

const Database = require('better-sqlite3');
const app = express();
const PORT = 3950;

const pool = new Pool({ user: 'noc', database: 'pos_db', host: '192.168.195.33', port: 5432 });

// Kyle Rise payments SQLite DB (from payments.kylerise.info)
const PAYMENTS_DB_PATH = '/root/kyle-rise-payments/payments.db';
let paymentsDb;
try { paymentsDb = new Database(PAYMENTS_DB_PATH, { readonly: true }); } catch (e) { console.error('Could not open payments.db:', e.message); }

app.use(express.static(path.join(__dirname)));

// Proxy barrier log API
app.get('/api/log', async (req, res) => {
  try {
    const url = new URL('http://192.168.195.165:3100/api/log');
    for (const [k, v] of Object.entries(req.query)) url.searchParams.set(k, v);
    const resp = await fetch(url.toString());
    res.json(await resp.json());
  } catch (err) {
    console.error('Barrier API proxy error:', err.message);
    res.status(502).json({ error: 'Barrier API unavailable' });
  }
});

// Kyle Surface occupancy from ANPR movements
app.get('/api/surface/today', async (req, res) => {
  try {
    const result = await pool.query(`
      SELECT direction, COUNT(*) as count
      FROM movements
      WHERE "siteId" = 'KCS01'
        AND "timestamp" >= CURRENT_DATE
        AND discarded = false
      GROUP BY direction
    `);
    const counts = { ENTRY: 0, EXIT: 0 };
    for (const row of result.rows) {
      if (row.direction === 'ENTRY' || row.direction === 'EXIT') {
        counts[row.direction] = parseInt(row.count);
      }
    }
    // Also get hourly breakdown for chart
    const hourly = await pool.query(`
      SELECT EXTRACT(HOUR FROM "timestamp")::int as hour, direction, COUNT(*) as count
      FROM movements
      WHERE "siteId" = 'KCS01'
        AND "timestamp" >= CURRENT_DATE
        AND discarded = false
      GROUP BY hour, direction
      ORDER BY hour
    `);
    const hourlyData = {};
    for (const row of hourly.rows) {
      if (!hourlyData[row.hour]) hourlyData[row.hour] = { entries: 0, exits: 0 };
      if (row.direction === 'ENTRY') hourlyData[row.hour].entries = parseInt(row.count);
      if (row.direction === 'EXIT') hourlyData[row.hour].exits = parseInt(row.count);
    }
    // Recent events
    const recent = await pool.query(`
      SELECT vrm, direction, "timestamp"
      FROM movements
      WHERE "siteId" = 'KCS01'
        AND "timestamp" >= CURRENT_DATE
        AND discarded = false
      ORDER BY "timestamp" DESC
      LIMIT 10
    `);
    res.json({
      entries: counts.ENTRY,
      exits: counts.EXIT,
      current: Math.max(0, counts.ENTRY - counts.EXIT),
      hourly: hourlyData,
      recentEvents: recent.rows.map(r => ({
        vrm: anonymiseVrm(r.vrm),
        direction: r.direction,
        time: r.timestamp,
      })),
      timestamp: new Date().toISOString(),
    });
  } catch (err) {
    console.error('Surface query error:', err.message);
    res.status(500).json({ error: 'Database query failed' });
  }
});

// Visitor analytics — covers both KCS01 and KMS01
const KYLE_SITES = ['KCS01', 'KMS01'];

app.get('/api/visitors/today', async (req, res) => {
  try {
    const client = await pool.connect();
    try {
      const todayResult = await client.query(`
        SELECT DISTINCT vrm FROM movements
        WHERE "siteId" = ANY($1) AND "timestamp"::date = CURRENT_DATE AND discarded = false
      `, [KYLE_SITES]);
      const todayVrms = todayResult.rows.map(r => r.vrm);

      if (todayVrms.length === 0) {
        return res.json({ total: 0, new: 0, returning: 0, regular: 0, newPct: 0, returningPct: 0, regularPct: 0, topRegulars: [], timestamp: new Date().toISOString() });
      }

      const historyResult = await client.query(`
        SELECT vrm, COUNT(DISTINCT "timestamp"::date) as visit_days FROM movements
        WHERE "siteId" = ANY($1) AND vrm = ANY($2)
          AND "timestamp"::date < CURRENT_DATE AND "timestamp"::date >= CURRENT_DATE - INTERVAL '30 days'
          AND discarded = false
        GROUP BY vrm
      `, [KYLE_SITES, todayVrms]);

      const historyMap = new Map();
      for (const row of historyResult.rows) historyMap.set(row.vrm, parseInt(row.visit_days));

      let newCount = 0, returningCount = 0, regularCount = 0;
      const regularVrms = [];

      for (const vrm of todayVrms) {
        const pastDays = historyMap.get(vrm) || 0;
        if (pastDays === 0) newCount++;
        else if (pastDays < 3) returningCount++;
        else { regularCount++; regularVrms.push(vrm); }
      }

      let topRegulars = [];
      if (regularVrms.length > 0) {
        const totalVisits = await client.query(`
          SELECT vrm, COUNT(*) as total_visits FROM movements
          WHERE "siteId" = ANY($1) AND vrm = ANY($2) AND discarded = false
          GROUP BY vrm ORDER BY total_visits DESC LIMIT 10
        `, [KYLE_SITES, regularVrms]);
        topRegulars = totalVisits.rows.map(r => ({ vrm: anonymiseVrm(r.vrm), visits: parseInt(r.total_visits) }));
      }

      const total = todayVrms.length;
      res.json({
        total, new: newCount, returning: returningCount, regular: regularCount,
        newPct: total ? Math.round((newCount / total) * 100) : 0,
        returningPct: total ? Math.round((returningCount / total) * 100) : 0,
        regularPct: total ? Math.round((regularCount / total) * 100) : 0,
        topRegulars, timestamp: new Date().toISOString(),
      });
    } finally { client.release(); }
  } catch (err) {
    console.error('Visitor query error:', err.message);
    res.status(500).json({ error: 'Database query failed' });
  }
});

// Vehicle status breakdown — paid / whitelisted / unpaid
const KYLE_MOVEMENT_SITES = ['KCS01', 'KMS01'];

app.get('/api/vehicle-status/today', async (req, res) => {
  try {
    const client = await pool.connect();
    try {
      // Get today's unique vehicles
      const vehicles = await client.query(`
        SELECT DISTINCT m.vrm, m."siteId",
          MIN(m.timestamp) as first_seen, MAX(m.timestamp) as last_seen
        FROM movements m
        WHERE m."siteId" = ANY($1) AND m.timestamp >= CURRENT_DATE AND NOT m.discarded
        GROUP BY m.vrm, m."siteId"
      `, [KYLE_MOVEMENT_SITES]);

      const vrms = vehicles.rows.map(r => r.vrm);
      if (vrms.length === 0) {
        return res.json({ total: 0, whitelisted: 0, paid: 0, unpaid: 0, grace: 0, breakdown: [], timestamp: new Date().toISOString() });
      }

      // Get active permits for these VRMs
      const permits = await client.query(`
        SELECT vrm, type, "siteId" FROM permits
        WHERE vrm = ANY($1) AND active = true
      `, [vrms]);
      const permitMap = new Map();
      for (const p of permits.rows) permitMap.set(p.vrm + ':' + p.siteId, p.type);

      // Get valid payments for these VRMs today
      const payments = await client.query(`
        SELECT DISTINCT vrm, "siteId" FROM payments
        WHERE vrm = ANY($1) AND "siteId" = ANY($2)
          AND "expiryTime" >= CURRENT_DATE
          AND "startTime" <= NOW()
      `, [vrms, KYLE_MOVEMENT_SITES]);
      const paidSet = new Set();
      for (const p of payments.rows) paidSet.add(p.vrm + ':' + p.siteId);

      let whitelisted = 0, paid = 0, unpaid = 0, grace = 0;
      const breakdown = [];

      for (const v of vehicles.rows) {
        const key = v.vrm + ':' + v.siteId;
        const permitType = permitMap.get(key) || permitMap.get(v.vrm + ':' + v.siteId);
        const hasPaid = paidSet.has(key);
        const minutesSinceEntry = (Date.now() - new Date(v.first_seen).getTime()) / 60000;

        let status;
        if (permitType) {
          status = permitType === 'QRWHITELIST' ? 'QR_WHITELIST' : 'WHITELISTED';
          whitelisted++;
        } else if (hasPaid) {
          status = 'PAID';
          paid++;
        } else if (minutesSinceEntry <= 10) {
          status = 'GRACE';
          grace++;
        } else {
          status = 'UNPAID';
          unpaid++;
        }

        breakdown.push({
          vrm: anonymiseVrm(v.vrm),
          site: v.siteId,
          status,
          firstSeen: v.first_seen,
          lastSeen: v.last_seen,
        });
      }

      // Payment provider summary
      const providerSummary = await client.query(`
        SELECT pp.name, COUNT(*) as count, COALESCE(SUM(p.amount),0) as total
        FROM payments p
        JOIN payment_providers pp ON p."providerId" = pp.id
        WHERE p."siteId" = ANY($1) AND p."ingestedAt" >= CURRENT_DATE
        GROUP BY pp.name ORDER BY count DESC
      `, [KYLE_MOVEMENT_SITES]);

      res.json({
        total: vehicles.rows.length,
        whitelisted,
        paid,
        unpaid,
        grace,
        providers: providerSummary.rows.map(r => ({ name: r.name, count: parseInt(r.count), total: parseFloat(r.total) })),
        breakdown: breakdown.sort((a,b) => {
          const order = { UNPAID: 0, GRACE: 1, PAID: 2, WHITELISTED: 3, QR_WHITELIST: 3 };
          return (order[a.status] || 4) - (order[b.status] || 4);
        }),
        timestamp: new Date().toISOString(),
      });
    } finally { client.release(); }
  } catch (err) {
    console.error('Vehicle status error:', err.message);
    res.status(500).json({ error: 'Database query failed' });
  }
});

// Multi-storey payment & pass status from payments.kylerise.info SQLite DB
app.get('/api/multi-status/today', (req, res) => {
  if (!paymentsDb) return res.status(500).json({ error: 'Payments DB not available' });
  try {
    const today = new Date().toISOString().slice(0, 10);

    // Today's payments
    const payments = paymentsDb.prepare(`
      SELECT reg_number, status, amount_pence, duration_hours, created_at, paid_at
      FROM payments WHERE created_at >= ? ORDER BY created_at DESC
    `).all(today);

    const paidPayments = payments.filter(p => p.status === 'paid');
    const pendingPayments = payments.filter(p => p.status === 'pending');
    const totalRevenue = paidPayments.reduce((s, p) => s + p.amount_pence, 0);

    // Active staff passes
    const staffPasses = paymentsDb.prepare(`
      SELECT staff_name as name, reg_number as plate, pass_type, status FROM staff_passes WHERE status = 'paid'
    `).all();

    // Active resident passes
    let residentPasses = [];
    try { residentPasses = paymentsDb.prepare(`SELECT * FROM resident_passes WHERE status = 'paid'`).all(); } catch(e) {}

    // Blacklisted
    const blacklist = paymentsDb.prepare(`SELECT * FROM blacklist`).all();

    // Retailers
    const retailers = paymentsDb.prepare(`SELECT * FROM retailers`).all();

    // Active parking sessions
    const activeSessions = paymentsDb.prepare(`
      SELECT plate, entry_time, status FROM parking_sessions WHERE status = 'active'
    `).all();

    res.json({
      payments: {
        today: payments.length,
        paid: paidPayments.length,
        pending: pendingPayments.length,
        totalRevenue: totalRevenue / 100,
        recentPaid: paidPayments.slice(0, 10).map(p => ({
          vrm: anonymiseVrm(p.reg_number),
          amount: (p.amount_pence / 100).toFixed(2),
          duration: p.duration_hours + 'h',
          time: p.paid_at || p.created_at,
        })),
      },
      passes: {
        staff: staffPasses.length,
        staffPlates: staffPasses.map(s => anonymiseVrm(s.plate)),
        residents: residentPasses.length,
        residentPlates: residentPasses.map(r => anonymiseVrm(r.reg_number || r.plate || '')),
      },
      blacklist: blacklist.length,
      retailers: retailers.length,
      activeSessions: activeSessions.length,
      timestamp: new Date().toISOString(),
    });
  } catch (err) {
    console.error('Multi status error:', err.message);
    res.status(500).json({ error: 'Query failed' });
  }
});

function anonymiseVrm(vrm) {
  if (!vrm || vrm.length < 5) return '***';
  return vrm.substring(0, 4) + ' ' + '*'.repeat(Math.max(vrm.length - 4, 3));
}

app.listen(PORT, '0.0.0.0', () => console.log(`Kyle Rise Dashboard on http://0.0.0.0:${PORT}`));
