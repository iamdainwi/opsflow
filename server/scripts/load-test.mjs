import autocannon from 'autocannon';
import { createId } from '@paralleldrive/cuid2';
import mysql from 'mysql2/promise';

const runId=createId()
const API = process.env.LOAD_API_URL ?? 'http://localhost:3100';
const DB = process.env.DATABASE_URL;
const TICKETS = Number(process.env.LOAD_TICKETS ?? 10000);
const DURATION = Number(process.env.LOAD_DURATION ?? 10);
const CONNECTIONS = Number(process.env.LOAD_CONNECTIONS ?? 20);
const PASSWORD = 'LoadTest#12345';

if (!DB) throw new Error('DATABASE_URL is required');

const call = async (path, init = {}, token) => {
  const res = await fetch(API + path, {
    ...init,
    headers: {
      'Content-Type': 'application/json',
      ...(token && { Authorization: `Bearer ${token}` }),
    },
  });
  if (!res.ok) throw new Error(`${path} -> ${res.status} ${await res.text()}`);
  return res.json();
};

const db = await mysql.createConnection(DB);
const run = async (title, opts) => {
  const r = await autocannon({ duration: DURATION, connections: CONNECTIONS, ...opts });
  const row = {
    scenario: title,
    'req/s': Math.round(r.requests.average),
    'p50 ms': r.latency.p50,
    'p97.5 ms': r.latency.p97_5,
    'p99 ms': r.latency.p99,
    'max ms': r.latency.max,
    '2xx': r['2xx'],
    'non-2xx': r.non2xx,
    errors: r.errors,
  };
  return row;
};

try {
  const emp = { name: 'Load Employee', email: runId+'-emp@load.test', password: PASSWORD };
  const mgr = { name: 'Load Manager', email: runId+'-mgr@load.test', password: PASSWORD };
  for (const u of [emp, mgr]) await call('/auth/register', { method: 'POST', body: JSON.stringify(u) });
  await db.query("UPDATE users SET roles='manager' WHERE email=?", [mgr.email]);
  const [[empRow]] = await db.query('SELECT id FROM users WHERE email=?', [emp.email]);

  const rows = [];
  const cats = ['IT_ACCESS', 'INFRASTRUCTURE', 'PROCUREMENT'];
  const pris = ['LOW', 'MEDIUM', 'HIGH', 'CRITICAL'];
  const sts = ['OPEN', 'IN_REVIEW', 'APPROVED', 'REJECTED', 'CLOSED'];
  for (let i = 0; i < TICKETS; i++) {
    rows.push([createId(), `Load ticket ${i}`, 'seeded', cats[i % 3], pris[i % 4], sts[i % 5], empRow.id,
      new Date(Date.now() - i * 60000)]);
  }
  for (let i = 0; i < rows.length; i += 1000) {
    await db.query(
      'INSERT INTO tickets (id,title,description,category,priority,status,created_by,created_at) VALUES ?',
      [rows.slice(i, i + 1000)],
    );
  }
  const [[{ n }]] = await db.query('SELECT COUNT(*) n FROM tickets');
  console.log(`tickets in table: ${n}`);

  const empToken = (await call('/auth/login', { method: 'POST', body: JSON.stringify({ email: emp.email, password: PASSWORD }) })).accessToken;
  const mgrToken = (await call('/auth/login', { method: 'POST', body: JSON.stringify({ email: mgr.email, password: PASSWORD }) })).accessToken;
  const auth = (t) => ({ Authorization: `Bearer ${t}` });
  const [[{ id: ticketId }]] = await db.query('SELECT id FROM tickets WHERE created_by=? LIMIT 1', [empRow.id]);

  await call('/tickets/stats', {}, mgrToken);
  const results = [];
  results.push(await run('GET /tickets/stats (Redis-cached)', { url: `${API}/tickets/stats`, headers: auth(mgrToken) }));
  results.push(await run('GET /tickets?status=OPEN&limit=20 (staff, paginated)', { url: `${API}/tickets?status=OPEN&limit=20`, headers: auth(mgrToken) }));
  results.push(await run('GET /tickets?page=250&limit=20 (deep page)', { url: `${API}/tickets?page=250&limit=20`, headers: auth(mgrToken) }));
  results.push(await run('GET /tickets/:id', { url: `${API}/tickets/${ticketId}`, headers: auth(mgrToken) }));
  results.push(await run('POST /tickets (write + audit row)', {
    url: `${API}/tickets`, method: 'POST',
    headers: { ...auth(empToken), 'Content-Type': 'application/json' },
    body: JSON.stringify({ title: 'Load write', description: 'x', category: 'IT_ACCESS' }),
  }));
  console.table(results);
} finally {
  const emails=[runId+'-emp@load.test',runId+'-mgr@load.test']
  for(const [table,column] of [['audit_logs','actor_id'],['ticket_comments','author_id'],['tickets','created_by'],['sessions','user_id']]){
    await db.query('DELETE t FROM '+table+' t JOIN users u ON t.'+column+'=u.id WHERE u.email IN (?)',[emails])
  }
  await db.query('DELETE FROM users WHERE email IN (?)',[emails])
  await db.end();
}
