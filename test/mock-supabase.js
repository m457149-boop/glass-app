// خادم تجريبي يحاكي Supabase (للاختبار فقط)
const http = require('http');
const fs = require('fs');
const path = require('path');
const PORT = +process.env.PORT || 8787;
const WWW = path.join(__dirname, '..', 'www');
const PASSWORD = 'test123';
const db = { messages: [], print_jobs: [], devices: [], templates: [], names: [], reactions: [], app_settings: [] };
const pk = { messages: 'id', print_jobs: 'id', devices: 'id', templates: 'id', names: 'key', reactions: 'id', app_settings: 'key' };
const seq = { messages: 0, print_jobs: 0, reactions: 0 };
const files = new Map();
const tokens = new Set();
let lastTs = 0;
function ts() { let n = Date.now() * 1000; if (n <= lastTs) n = lastTs + 1; lastTs = n; const ms = Math.floor(n / 1000); return new Date(ms).toISOString().replace('Z', '') + String(n % 1000).padStart(3, '0') + '+00:00'; }
const log = [];

function cors(res) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Headers', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET,POST,PATCH,DELETE,OPTIONS');
}
function json(res, code, obj) { cors(res); res.writeHead(code, { 'Content-Type': 'application/json' }); res.end(obj === undefined ? '' : JSON.stringify(obj)); }
function body(req) { return new Promise(r => { const c = []; req.on('data', d => c.push(d)); req.on('end', () => r(Buffer.concat(c))); }); }

function matchFilter(row, k, v) {
  const i = v.indexOf('.'); const op = v.slice(0, i), val = v.slice(i + 1);
  const x = row[k];
  if (op === 'eq') return String(x) === val;
  if (op === 'gt') return x != null && x > (typeof x === 'number' ? +val : val);
  if (op === 'gte') return x != null && x >= (typeof x === 'number' ? +val : val);
  if (op === 'lt') return x != null && x < (typeof x === 'number' ? +val : val);
  if (op === 'in') return val.slice(1, -1).split(',').map(s => s.trim()).includes(String(x));
  throw new Error('op ' + op);
}
function query(table, params) {
  let rows = db[table].slice();
  for (const [k, v] of params) {
    if (['order', 'limit', 'select', 'on_conflict'].includes(k)) continue;
    rows = rows.filter(r => matchFilter(r, k, v));
  }
  const ord = params.get('order');
  if (ord) { const [c, dir] = ord.split('.'); rows.sort((a, b) => (a[c] < b[c] ? -1 : a[c] > b[c] ? 1 : 0) * (dir === 'desc' ? -1 : 1)); }
  const lim = params.get('limit'); if (lim) rows = rows.slice(0, +lim);
  return rows;
}
function defaults(table, r) {
  const now = ts();
  if (pk[table] === 'id' && r.id == null && seq[table] != null) r.id = ++seq[table];
  if (table === 'messages') Object.assign(r, Object.assign({ created_at: now, kind: 'text', deleted: false, printed_at: null, printed_by: null, media_path: null, duration: null }, r));
  if (table === 'print_jobs') Object.assign(r, Object.assign({ created_at: now, status: 'pending', error: null, message_ids: [] }, r));
  if (table === 'reactions') Object.assign(r, Object.assign({ created_at: now, removed: false }, r));
  if (table === 'devices') Object.assign(r, Object.assign({ is_station: false, printers: [], last_read: 0, avatar_path: null }, r));
  if (table === 'messages') Object.assign(r, Object.assign({ reply_to: null, edited_at: null }, r));
  if (table === 'templates') Object.assign(r, Object.assign({ sort: 0, deleted: false }, r));
  if (table === 'names') Object.assign(r, Object.assign({ uses: 1 }, r));
  r.updated_at = now;
  return r;
}

http.createServer(async (req, res) => {
  const u = new URL(req.url, 'http://x');
  if (req.method === 'OPTIONS') { cors(res); res.writeHead(204); return res.end(); }
  try {
    if (u.pathname === '/__log') return json(res, 200, { log, db: { messages: db.messages.length, jobs: db.print_jobs } });
    if (u.pathname === '/__db') return json(res, 200, db);
    if (u.pathname === '/auth/v1/token') {
      const b = JSON.parse((await body(req)).toString() || '{}');
      const g = u.searchParams.get('grant_type');
      if ((g === 'password' && b.password === PASSWORD) || (g === 'refresh_token' && tokens.has('r:' + b.refresh_token))) {
        const a = 'a' + Math.random().toString(36).slice(2), r = 'r' + Math.random().toString(36).slice(2);
        tokens.add(a); tokens.add('r:' + r);
        return json(res, 200, { access_token: a, refresh_token: r, expires_in: 3600 });
      }
      return json(res, 400, { error_description: 'Invalid login credentials' });
    }
    if (u.pathname.startsWith('/rest/') || u.pathname.startsWith('/storage/')) {
      const tok = (req.headers.authorization || '').replace('Bearer ', '');
      if (!tokens.has(tok)) return json(res, 401, { message: 'JWT' });
      log.push(req.method + ' ' + u.pathname + u.search);
      if (log.length > 2000) log.shift();
    }
    if (u.pathname.startsWith('/rest/v1/')) {
      const table = u.pathname.slice(9);
      if (!db[table]) return json(res, 404, { message: 'no table' });
      const p = u.searchParams;
      if (req.method === 'GET') return json(res, 200, query(table, p));
      if (req.method === 'POST') {
        let rows = JSON.parse((await body(req)).toString()); if (!Array.isArray(rows)) rows = [rows];
        const prefer = req.headers.prefer || '';
        const conflict = p.get('on_conflict') || pk[table];
        const out = [];
        for (const r0 of rows) {
          const r = Object.assign({}, r0);
          const cols = conflict.split(',');
          const ex = cols.every(c => r[c] != null) ? db[table].find(x => cols.every(c => String(x[c]) === String(r[c]))) : null;
          if (ex) {
            if (prefer.includes('ignore-duplicates')) continue;
            if (prefer.includes('merge-duplicates')) { Object.assign(ex, r, { updated_at: ts() }); out.push(ex); continue; }
            return json(res, 409, { message: 'duplicate' });
          }
          defaults(table, r); db[table].push(r); out.push(r);
        }
        return json(res, 201, prefer.includes('return=minimal') ? undefined : out);
      }
      if (req.method === 'PATCH') {
        const patch = JSON.parse((await body(req)).toString());
        const rows = query(table, p);
        const now = ts();
        rows.forEach(r => Object.assign(r, patch, { updated_at: now }));
        return json(res, 200, rows);
      }
      if (req.method === 'DELETE') {
        const rows = query(table, p);
        db[table] = db[table].filter(r => !rows.includes(r));
        return json(res, 200, rows);
      }
    }
    if (u.pathname.startsWith('/storage/v1/object/')) {
      let rest = u.pathname.slice('/storage/v1/object/'.length);
      if (req.method === 'POST') { const b = await body(req); files.set(rest.replace(/^media\//, ''), { b, type: req.headers['content-type'] }); return json(res, 200, { Key: rest }); }
      if (req.method === 'GET') {
        rest = rest.replace(/^authenticated\/media\//, '');
        const f = files.get(rest); if (!f) return json(res, 404, { message: 'nf' });
        cors(res); res.writeHead(200, { 'Content-Type': f.type }); return res.end(f.b);
      }
      if (req.method === 'DELETE') { const b = JSON.parse((await body(req)).toString()); (b.prefixes || []).forEach(x => files.delete(x)); return json(res, 200, []); }
    }
    if (u.pathname === '/js/config.js') {
      res.writeHead(200, { 'Content-Type': 'text/javascript' });
      return res.end(`window.APP_CONFIG={SUPABASE_URL:'http://localhost:${PORT}',SUPABASE_KEY:'anon-test',GROUP_EMAIL:'group@glass.app',VERSION:'1.0.0-test'};`);
    }
    // ملفات التطبيق
    let fp = path.join(WWW, decodeURIComponent(u.pathname));
    if (!fp.startsWith(WWW)) return json(res, 403, {});
    if (fs.existsSync(fp) && fs.statSync(fp).isDirectory()) fp = path.join(fp, 'index.html');
    if (!fs.existsSync(fp)) return json(res, 404, {});
    const ext = path.extname(fp);
    const types = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css', '.png': 'image/png', '.svg': 'image/svg+xml', '.webmanifest': 'application/manifest+json' };
    res.writeHead(200, { 'Content-Type': types[ext] || 'application/octet-stream' });
    fs.createReadStream(fp).pipe(res);
  } catch (e) { console.error(e); json(res, 500, { message: String(e) }); }
}).listen(PORT, () => console.log('mock on ' + PORT));
