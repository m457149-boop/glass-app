/* عميل Supabase خفيف جداً (REST فقط، بدون مكتبات) */
(function () {
  const C = window.APP_CONFIG;
  const LS_SESSION = 'session';
  let session = null;
  try { session = JSON.parse(localStorage.getItem(LS_SESSION) || 'null'); } catch (e) { session = null; }
  let refreshing = null;

  class ApiError extends Error {
    constructor(msg, status, network) { super(msg); this.status = status; this.network = !!network; }
  }

  function base() { return (C.SUPABASE_URL || '').replace(/\/+$/, ''); }

  async function rawFetch(url, opts, timeoutMs) {
    const ctl = new AbortController();
    const tm = setTimeout(() => ctl.abort(), timeoutMs || 20000);
    try {
      return await fetch(url, Object.assign({}, opts, { signal: ctl.signal }));
    } catch (e) {
      throw new ApiError('network', 0, true);
    } finally { clearTimeout(tm); }
  }

  function saveSession(s) {
    session = s;
    if (s) localStorage.setItem(LS_SESSION, JSON.stringify(s)); else localStorage.removeItem(LS_SESSION);
  }

  async function authRequest(grant, body) {
    const r = await rawFetch(base() + '/auth/v1/token?grant_type=' + grant, {
      method: 'POST',
      headers: { apikey: C.SUPABASE_KEY, 'Content-Type': 'application/json' },
      body: JSON.stringify(body)
    }, 20000);
    const j = await r.json().catch(() => ({}));
    if (!r.ok) throw new ApiError(j.error_description || j.msg || j.message || 'auth', r.status);
    saveSession({
      access_token: j.access_token,
      refresh_token: j.refresh_token,
      expires_at: Date.now() + ((j.expires_in || 3600) - 120) * 1000
    });
    return session;
  }

  async function refresh() {
    if (!session || !session.refresh_token) throw new ApiError('no-session', 401);
    if (!refreshing) {
      refreshing = authRequest('refresh_token', { refresh_token: session.refresh_token })
        .catch(e => {
          if (!e.network && (e.status === 400 || e.status === 401)) { saveSession(null); API.onLogout && API.onLogout(); }
          throw e;
        })
        .finally(() => { refreshing = null; });
    }
    return refreshing;
  }

  async function token() {
    if (!session) throw new ApiError('no-session', 401);
    if (Date.now() > session.expires_at) await refresh();
    return session.access_token;
  }

  async function req(method, path, opt) {
    opt = opt || {};
    let tries = 0;
    for (;;) {
      const headers = Object.assign({
        apikey: C.SUPABASE_KEY,
        Authorization: 'Bearer ' + await token()
      }, opt.headers || {});
      let body = opt.body;
      if (body !== undefined && !(body instanceof Blob) && typeof body !== 'string') {
        body = JSON.stringify(body);
        headers['Content-Type'] = 'application/json';
      }
      const r = await rawFetch(base() + path, { method, headers, body }, opt.timeout || 20000);
      if (r.status === 401 && tries === 0) { tries++; await refresh(); continue; }
      if (!r.ok) {
        const txt = await r.text().catch(() => '');
        throw new ApiError(txt || ('http ' + r.status), r.status);
      }
      if (opt.blob) return r.blob();
      if (r.status === 204) return null;
      const txt = await r.text();
      return txt ? JSON.parse(txt) : null;
    }
  }

  function qs(q) {
    if (!q) return '';
    const parts = [];
    for (const k in q) {
      const v = q[k];
      if (Array.isArray(v)) v.forEach(x => parts.push(encodeURIComponent(k) + '=' + encodeURIComponent(x)));
      else if (v !== undefined && v !== null) parts.push(encodeURIComponent(k) + '=' + encodeURIComponent(v));
    }
    return parts.length ? '?' + parts.join('&') : '';
  }

  const API = {
    ApiError,
    onLogout: null,
    configured() { return !!(C.SUPABASE_URL && C.SUPABASE_KEY); },
    loggedIn() { return !!session; },
    async login(password) {
      return authRequest('password', { email: C.GROUP_EMAIL, password });
    },
    logout() { saveSession(null); },
    select(table, q) { return req('GET', '/rest/v1/' + table + qs(q)); },
    insert(table, rows, o) {
      o = o || {};
      const prefer = ['return=' + (o.returning === false ? 'minimal' : 'representation')];
      if (o.upsert) prefer.push('resolution=' + (o.ignoreDuplicates ? 'ignore-duplicates' : 'merge-duplicates'));
      const q = o.onConflict ? { on_conflict: o.onConflict } : null;
      return req('POST', '/rest/v1/' + table + qs(q), { body: rows, headers: { Prefer: prefer.join(',') } });
    },
    update(table, q, patch) {
      return req('PATCH', '/rest/v1/' + table + qs(q), { body: patch, headers: { Prefer: 'return=representation' } });
    },
    remove(table, q) { return req('DELETE', '/rest/v1/' + table + qs(q)); },
    upload(path, blob, type) {
      return req('POST', '/storage/v1/object/media/' + path, {
        body: blob, timeout: 120000,
        headers: { 'Content-Type': type || blob.type || 'application/octet-stream', 'x-upsert': 'true', 'cache-control': '31536000' }
      });
    },
    download(path) {
      return req('GET', '/storage/v1/object/authenticated/media/' + path, { blob: true, timeout: 120000 });
    },
    removeFiles(paths) {
      if (!paths.length) return Promise.resolve();
      return req('DELETE', '/storage/v1/object/media', { body: { prefixes: paths } });
    }
  };
  window.API = API;
})();
