const Database = require('better-sqlite3');
const path = require('path');
const fs = require('fs');

const DB_PATH = path.join(__dirname, '..', 'data', 'kyle-rise.db');
fs.mkdirSync(path.dirname(DB_PATH), { recursive: true });

const db = new Database(DB_PATH);
db.pragma('journal_mode = WAL');
db.pragma('foreign_keys = ON');

db.exec(`
  CREATE TABLE IF NOT EXISTS sessions (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    plate TEXT NOT NULL,
    entry_time TEXT NOT NULL DEFAULT (datetime('now')),
    exit_time TEXT,
    floor TEXT DEFAULT 'GF',
    entry_camera TEXT,
    exit_camera TEXT,
    entry_barrier TEXT,
    payment_status TEXT NOT NULL DEFAULT 'unpaid',
    amount_due REAL DEFAULT 0,
    amount_paid REAL DEFAULT 0,
    payment_ref TEXT,
    exit_allowed INTEGER DEFAULT 0,
    vps_pushed INTEGER DEFAULT 0,
    active INTEGER DEFAULT 1,
    created_at TEXT NOT NULL DEFAULT (datetime('now')),
    updated_at TEXT NOT NULL DEFAULT (datetime('now'))
  );

  CREATE TABLE IF NOT EXISTS payments (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    session_id INTEGER REFERENCES sessions(id),
    plate TEXT NOT NULL,
    amount REAL NOT NULL,
    provider TEXT DEFAULT 'stripe',
    reference TEXT,
    created_at TEXT NOT NULL DEFAULT (datetime('now'))
  );

  CREATE TABLE IF NOT EXISTS whitelist (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    plate TEXT NOT NULL,
    category TEXT NOT NULL DEFAULT 'Staff',
    reason TEXT,
    added_by TEXT DEFAULT 'manual',
    expires_at TEXT,
    active INTEGER DEFAULT 1,
    created_at TEXT NOT NULL DEFAULT (datetime('now')),
    updated_at TEXT NOT NULL DEFAULT (datetime('now')),
    UNIQUE(plate, category)
  );

  CREATE TABLE IF NOT EXISTS tickets (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    session_id INTEGER REFERENCES sessions(id),
    plate TEXT NOT NULL,
    reason TEXT NOT NULL,
    status TEXT NOT NULL DEFAULT 'open',
    notes TEXT,
    amount_owed REAL DEFAULT 0,
    entry_time TEXT,
    exit_time TEXT,
    created_at TEXT NOT NULL DEFAULT (datetime('now')),
    updated_at TEXT NOT NULL DEFAULT (datetime('now'))
  );

  CREATE TABLE IF NOT EXISTS settings (
    key TEXT PRIMARY KEY,
    value TEXT NOT NULL,
    updated_at TEXT NOT NULL DEFAULT (datetime('now'))
  );

  CREATE TABLE IF NOT EXISTS events_log (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    type TEXT NOT NULL,
    plate TEXT,
    detail TEXT,
    created_at TEXT NOT NULL DEFAULT (datetime('now'))
  );

  CREATE INDEX IF NOT EXISTS idx_sessions_plate ON sessions(plate);
  CREATE INDEX IF NOT EXISTS idx_sessions_active ON sessions(active);
  CREATE INDEX IF NOT EXISTS idx_sessions_floor ON sessions(floor, active);
  CREATE INDEX IF NOT EXISTS idx_whitelist_plate ON whitelist(plate);
  CREATE INDEX IF NOT EXISTS idx_tickets_status ON tickets(status);
  CREATE INDEX IF NOT EXISTS idx_events_created ON events_log(created_at);
`);

const defaults = {
  'tariff.rate_per_hour': '0.60',
  'tariff.flat_rate_12h': '5.00',
  'tariff.overstay_rate_per_hour': '1.00',
  'grace.entry_minutes': '10',
  'grace.exit_minutes': '10',
  'session.auto_expire_hours': '24',
  'capacity.gf_max': '40',
  'capacity.1f_max': '40',
  'monday.enabled': 'false',
  'monday.api_key': '',
  'monday.board_id': '',
  'monday.sync_interval_minutes': '15',
  'vps.payment_url': 'https://payments.kylerise.info',
  'vps.push_enabled': 'true',
  'site.code': 'KRS01',
  'site.name': 'Kyle Rise',
};

const upsert = db.prepare('INSERT OR IGNORE INTO settings (key, value) VALUES (?, ?)');
for (const [k, v] of Object.entries(defaults)) upsert.run(k, v);

module.exports = db;
