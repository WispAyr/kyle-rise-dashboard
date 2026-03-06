const BASE = '/api';

async function get(url: string) {
  const r = await fetch(url);
  if (!r.ok) throw new Error(`${r.status} ${r.statusText}`);
  return r.json();
}

async function post(url: string, body?: any) {
  const r = await fetch(url, { method: 'POST', headers: body ? { 'Content-Type': 'application/json' } : {}, body: body ? JSON.stringify(body) : undefined });
  if (!r.ok) { const t = await r.text().catch(() => ''); throw new Error(`${r.status} ${t}`); }
  return r.json().catch(() => ({}));
}

async function put(url: string, body: any) {
  const r = await fetch(url, { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
  if (!r.ok) throw new Error(`${r.status}`);
  return r.json().catch(() => ({}));
}

async function patch(url: string, body: any) {
  const r = await fetch(url, { method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
  if (!r.ok) throw new Error(`${r.status}`);
  return r.json().catch(() => ({}));
}

async function del(url: string) {
  const r = await fetch(url, { method: 'DELETE' });
  if (!r.ok) throw new Error(`${r.status}`);
  return r.json().catch(() => ({}));
}

// Stats & Overview
export const getStats = () => get(`${BASE}/stats`);
export const getCapacity = () => get(`${BASE}/capacity`);
export const getEvents = (limit = 30) => get(`${BASE}/events?limit=${limit}`);

// Sessions
export const getSessions = (active = true) => get(`${BASE}/sessions?active=${active}`);
export const getSession = (plate: string) => get(`${BASE}/sessions/${plate}`);
export const getSessionAmount = (plate: string) => get(`${BASE}/sessions/${plate}/amount`);
export const createEntry = (data: { plate: string; floor?: string; camera?: string; barrier?: string }) => post(`${BASE}/sessions/entry`, data);
export const createExit = (data: { plate: string; camera?: string; barrier?: string }) => post(`${BASE}/sessions/exit`, data);
export const markPaid = (plate: string, data?: { amount?: number; reference?: string; provider?: string }) => post(`${BASE}/sessions/${plate}/mark-paid`, data || {});

// Payments
export const getPayments = (limit = 100) => get(`${BASE}/payments?limit=${limit}`);
export const getPaymentStats = () => get(`${BASE}/payments/stats`);

// Whitelist
export const getWhitelist = (category?: string) => get(`${BASE}/whitelist${category ? '?category=' + category : ''}`);
export const addWhitelist = (data: { plate: string; category: string; reason?: string; expires_at?: string }) => post(`${BASE}/whitelist`, data);
export const bulkWhitelist = (data: { plates: string[]; category: string; reason?: string }) => post(`${BASE}/whitelist/bulk`, data);
export const removeWhitelist = (id: number) => del(`${BASE}/whitelist/${id}`);

// Tickets
export const getTickets = (status?: string) => get(`${BASE}/tickets${status ? '?status=' + status : ''}`);
export const updateTicket = (id: number, data: { status?: string; notes?: string }) => patch(`${BASE}/tickets/${id}`, data);

// Settings
export const getSettings = () => get(`${BASE}/settings`);
export const saveSettings = (data: Record<string, string>) => put(`${BASE}/settings`, data);

// Barrier Control (proxied to :3100)
export const getBarriers = () => get('/barriers/api/barriers');
export const liftBarrier = (id: string) => post(`/barriers/api/barrier/${id}/lift`);
export const closeBarrier = (id: string) => post(`/barriers/api/barrier/${id}/close`);
export const latchBarrier = (id: string) => post(`/barriers/api/barrier/${id}/latch-open`);
export const unlatchBarrier = (id: string) => post(`/barriers/api/barrier/${id}/unlatch`);

// Display Driver (proxied to :3950)
export const getDisplayBollards = () => get('/display/bollards');
export const getDisplayHealth = () => get('/display/health');
export const setDisplayPreset = (name: string) => post(`/display/display/preset/${name}`);

// SentryFlow (proxied to :3890)
export const getSentryEvents = (limit = 20) => get(`/sentry/api/events?limit=${limit}`);
export const getSentryBarriers = () => get('/sentry/api/barriers');
export const getSentryBollards = () => get('/sentry/api/bollards');
