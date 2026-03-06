/**
 * Monday.com Whitelist Sync for Kyle Rise Dashboard
 * Syncs from ANPR Whitelists board → dashboard whitelist table
 * Groups: "Kyle Rise" (group_mkvfb5c2) = KCM01, "Kyle Surface" (group_mkw2c9e8) = KCS01
 */
const db = require('./db.cjs');
const { getSetting } = require('./tariff.cjs');

const MONDAY_API = 'https://api.monday.com/v2';
const BOARD_ID = '1893468235';

// Groups to sync — both Kyle Rise multi-storey and surface
const SYNC_GROUPS = [
  { id: 'group_mkvfb5c2', title: 'Kyle Rise', site: 'KCM01' },
  { id: 'group_mkw2c9e8', title: 'Kyle Surface', site: 'KCS01' },
];

// Column IDs from the board schema
const COL = {
  startDate: 'date_mkpj4ap1',
  endDate: 'date_mkqeq1q6',
  notes: 'text_mm02xt9q',
  status: 'color_mm0xfs4',
};

async function fetchMondayItems(apiKey) {
  const groupIds = SYNC_GROUPS.map(g => `"${g.id}"`).join(', ');
  const query = `{
    boards(ids: ${BOARD_ID}) {
      groups(ids: [${groupIds}]) {
        id title
        items_page(limit: 200) {
          items {
            id name
            column_values { id text }
          }
        }
      }
    }
  }`;

  const res = await fetch(MONDAY_API, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'Authorization': apiKey },
    body: JSON.stringify({ query }),
    signal: AbortSignal.timeout(15000),
  });

  if (!res.ok) throw new Error(`Monday API ${res.status}`);
  const data = await res.json();
  
  if (data.errors) throw new Error(`Monday API: ${data.errors[0]?.message || JSON.stringify(data.errors)}`);
  
  return data.data.boards[0].groups;
}

function isValidPlate(name) {
  // Filter out placeholder numbers and empty entries
  if (!name || name.trim().length < 3) return false;
  if (/^\d+$/.test(name.trim())) return false; // pure numbers like "1", "2"
  return true;
}

async function syncWhitelist() {
  const enabled = getSetting('monday.enabled');
  if (enabled !== 'true') {
    console.log('[MONDAY] Sync disabled');
    return { synced: false, reason: 'disabled' };
  }

  const apiKey = getSetting('monday.api_key');
  if (!apiKey) {
    console.log('[MONDAY] No API key configured');
    return { synced: false, reason: 'no_api_key' };
  }

  try {
    const groups = await fetchMondayItems(apiKey);
    
    let totalAdded = 0;
    let totalUpdated = 0;
    let totalSkipped = 0;

    // Prepare statements
    const findExisting = db.prepare('SELECT id, reason, expires_at FROM whitelist WHERE plate = ? AND category = ? AND source = ?');
    const insertWl = db.prepare(
      'INSERT INTO whitelist (plate, category, reason, expires_at, added_by, source, monday_item_id, active) VALUES (?, ?, ?, ?, ?, ?, ?, 1)'
    );
    const updateWl = db.prepare(
      'UPDATE whitelist SET reason = ?, expires_at = ?, active = 1, updated_at = datetime(\'now\') WHERE id = ?'
    );
    const deactivateStale = db.prepare(
      'UPDATE whitelist SET active = 0, updated_at = datetime(\'now\') WHERE source = ? AND category = ? AND plate NOT IN (SELECT value FROM json_each(?))'
    );

    for (const group of groups) {
      const groupConfig = SYNC_GROUPS.find(g => g.id === group.id);
      if (!groupConfig) continue;

      const validPlates = [];

      for (const item of group.items_page.items) {
        const plate = item.name.toUpperCase().replace(/\s+/g, '');
        if (!isValidPlate(item.name)) {
          totalSkipped++;
          continue;
        }

        const cols = {};
        for (const cv of item.column_values) {
          cols[cv.id] = cv.text;
        }

        const category = cols[COL.status] || 'Monday.com';
        const reason = [cols[COL.notes], groupConfig.title].filter(Boolean).join(' — ');
        const expiresAt = cols[COL.endDate] || null;

        validPlates.push(plate);

        const existing = findExisting.get(plate, category, `monday-${groupConfig.site}`);
        if (existing) {
          // Update if reason or expiry changed
          if (existing.reason !== reason || existing.expires_at !== expiresAt) {
            updateWl.run(reason, expiresAt, existing.id);
            totalUpdated++;
          }
        } else {
          try {
            insertWl.run(plate, category, reason, expiresAt, 'monday-sync', `monday-${groupConfig.site}`, item.id);
            totalAdded++;
          } catch (e) {
            // Duplicate — might exist under different category
            if (!e.message.includes('UNIQUE')) throw e;
            totalSkipped++;
          }
        }
      }

      // Deactivate plates removed from Monday
      deactivateStale.run(`monday-${groupConfig.site}`, groupConfig.title, JSON.stringify(validPlates));
    }

    const summary = `[MONDAY] Sync complete: +${totalAdded} added, ~${totalUpdated} updated, ${totalSkipped} skipped`;
    console.log(summary);

    // Log the sync event
    db.prepare('INSERT INTO events_log (type, plate, detail) VALUES (?, ?, ?)')
      .run('MONDAY_SYNC', null, JSON.stringify({ added: totalAdded, updated: totalUpdated, skipped: totalSkipped }));

    return { synced: true, added: totalAdded, updated: totalUpdated, skipped: totalSkipped };
  } catch (err) {
    console.error(`[MONDAY] Sync failed: ${err.message}`);
    return { synced: false, error: err.message };
  }
}

module.exports = { syncWhitelist, BOARD_ID, SYNC_GROUPS };
