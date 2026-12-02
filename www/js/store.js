/* المزامنة: الرسائل، التفاعلات، الأجهزة، القوالب، القاموس، صندوق الإرسال (يعمل مع الإنترنت الضعيف) */
(function () {
  const listeners = {};
  const bus = {
    on(ev, fn) { (listeners[ev] = listeners[ev] || []).push(fn); },
    emit(ev, a) { (listeners[ev] || []).forEach(fn => { try { fn(a); } catch (e) { console.error(e); } }); }
  };
  function uid() {
    if (window.crypto && crypto.randomUUID) return crypto.randomUUID();
    return 'x' + Date.now().toString(36) + Math.random().toString(36).slice(2, 12);
  }
  function lsGet(k, d) { try { const v = localStorage.getItem(k); return v == null ? d : JSON.parse(v); } catch (e) { return d; } }
  function lsSet(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) { /* ممتلئ */ } }

  // ---------- IndexedDB: ملفات في انتظار الإرسال + الخلفية ----------
  const idb = {
    db: null,
    open() {
      if (this.db) return Promise.resolve(this.db);
      return new Promise((res, rej) => {
        const r = indexedDB.open('glass', 1);
        r.onupgradeneeded = () => r.result.createObjectStore('blobs');
        r.onsuccess = () => { this.db = r.result; res(this.db); };
        r.onerror = () => rej(r.error);
      });
    },
    async put(k, v) { const db = await this.open(); return new Promise((res, rej) => { const tx = db.transaction('blobs', 'readwrite'); tx.objectStore('blobs').put(v, k); tx.oncomplete = res; tx.onerror = () => rej(tx.error); }); },
    async get(k) { const db = await this.open(); return new Promise((res, rej) => { const r = db.transaction('blobs').objectStore('blobs').get(k); r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error); }); },
    async del(k) { const db = await this.open(); return new Promise(res => { const tx = db.transaction('blobs', 'readwrite'); tx.objectStore('blobs').delete(k); tx.oncomplete = res; tx.onerror = res; }); }
  };

  const KEEP_DAYS = 3;
  const S = {
    bus, uid, lsGet, lsSet, idb,
    deviceId: lsGet('deviceId', null),
    deviceName: lsGet('deviceName', ''),
    messages: new Map(),           // id → row
    pending: lsGet('outbox', []),  // لم تصل بعد
    reactions: new Map(),          // message_id → [rows]
    devices: [],
    templates: [],
    names: new Map(),
    appSettings: lsGet('cache_appsettings', {}),
    jobs: new Map(),
    status: 'connecting',
    cursors: lsGet('cursors', {}),
    mediaCache: new Map(),
    _seen: {}
  };
  if (!S.deviceId) { S.deviceId = uid(); lsSet('deviceId', S.deviceId); }

  // ---------- فتح سريع من النسخة المحفوظة ----------
  lsGet('cache_messages', []).forEach(m => S.messages.set(m.id, m));
  lsGet('cache_reactions', []).forEach(r => addReaction(r));
  S.templates = lsGet('cache_templates', []);
  lsGet('cache_names', []).forEach(n => S.names.set(n.key, n));
  S.devices = lsGet('cache_devices', []);
  if (!S.templates.length) S.templates = Labels.DEFAULT_TEMPLATES.map(t => Object.assign({ deleted: false }, JSON.parse(JSON.stringify(t))));

  function addReaction(r) {
    const arr = S.reactions.get(r.message_id) || [];
    const i = arr.findIndex(x => x.device_id === r.device_id && x.emoji === r.emoji);
    if (i >= 0) arr[i] = r; else arr.push(r);
    S.reactions.set(r.message_id, arr);
  }

  let saveTimer = null;
  function persist() {
    clearTimeout(saveTimer);
    saveTimer = setTimeout(() => {
      const cutoff = Date.now() - KEEP_DAYS * 864e5;
      const msgs = [...S.messages.values()].filter(m => new Date(m.created_at).getTime() > cutoff).slice(-500);
      const ids = new Set(msgs.map(m => m.id));
      const reacts = [];
      S.reactions.forEach((arr, mid) => { if (ids.has(mid)) arr.forEach(r => reacts.push(r)); });
      lsSet('cache_messages', msgs);
      lsSet('cache_reactions', reacts);
      lsSet('cache_templates', S.templates);
      lsSet('cache_names', [...S.names.values()]);
      lsSet('cache_devices', S.devices);
      lsSet('cache_appsettings', S.appSettings);
      lsSet('cursors', S.cursors);
    }, 400);
  }
  S.persist = persist;

  function setStatus(st) { if (S.status !== st) { S.status = st; bus.emit('status', st); } }
  function maxTs(rows, cur) {
    let m = cur || null;
    rows.forEach(r => { if (r.updated_at && (!m || r.updated_at > m)) m = r.updated_at; });
    return m;
  }

  // ---------- السحب الدوري ----------
  async function pullMessages() {
    const q = S.cursors.messages
      ? { updated_at: 'gte.' + S.cursors.messages, order: 'updated_at.asc', limit: 300 }
      : { created_at: 'gte.' + new Date(Date.now() - KEEP_DAYS * 864e5).toISOString(), order: 'updated_at.asc', limit: 300 };
    const rows = await API.select('messages', q);
    const fresh = [], changed = [];
    rows.forEach(r => {
      const old = S.messages.get(r.id);
      if (!old || old.updated_at !== r.updated_at) {
        if (!old) fresh.push(r); else changed.push(r);
        S.messages.set(r.id, r);
        const pi = S.pending.findIndex(p => p.client_id === r.client_id);
        if (pi >= 0) { S.pending.splice(pi, 1); lsSet('outbox', S.pending); }
      }
    });
    S.cursors.messages = maxTs(rows, S.cursors.messages);
    if (fresh.length || changed.length) { persist(); bus.emit('messages', { fresh, changed }); }
    return rows.length === 300;
  }

  async function pullTable(table, apply, extraQ) {
    const q = Object.assign(S.cursors[table] ? { updated_at: 'gte.' + S.cursors[table] } : {}, extraQ || {}, { order: 'updated_at.asc', limit: 1000 });
    const all = await API.select(table, q);
    const seen = S._seen[table] || (S._seen[table] = new Set());
    const rows = all.filter(r => { const k = (r.id || r.key) + '@' + r.updated_at; if (seen.has(k)) return false; seen.add(k); return true; });
    if (rows.length) { apply(rows); S.cursors[table] = maxTs(rows, S.cursors[table]); persist(); }
    return { all, rows };
  }

  async function pullReactions() {
    const first = !S.cursors.reactions ? { created_at: 'gte.' + new Date(Date.now() - KEEP_DAYS * 864e5).toISOString() } : null;
    await pullTable('reactions', rows => { rows.forEach(addReaction); bus.emit('reactions', rows); }, first);
  }

  let templatesSeeded = false;
  async function pullMeta() {
    const tp = await pullTable('templates', rows => {
      const map = new Map(S.templates.map(t => [t.id, t]));
      rows.forEach(r => map.set(r.id, r));
      S.templates = [...map.values()];
      bus.emit('templates');
    });
    S._serverTemplates = true;
    if (!templatesSeeded && !S.cursors.templates && !tp.all.length) {
      templatesSeeded = true;
      await API.insert('templates', Labels.DEFAULT_TEMPLATES, { upsert: true, ignoreDuplicates: true, returning: false });
      return pullMeta();
    }
    await pullTable('names', rows => { rows.forEach(r => S.names.set(r.key, r)); bus.emit('names'); });
    await pullTable('app_settings', rows => { rows.forEach(r => { S.appSettings[r.key] = r.value; }); bus.emit('appSettings'); });
  }

  // ---------- الجهاز: نبضة كل 30 ثانية (متصل، صورة، آخر ما شوهد) ----------
  let lastBeat = 0, beatDirty = true;
  S.me = function () { return S.devices.find(d => d.id === S.deviceId) || { id: S.deviceId, name: S.deviceName }; };
  S.updateMe = function (patch) {
    const me = Object.assign({}, S.me(), patch);
    const i = S.devices.findIndex(d => d.id === S.deviceId);
    if (i >= 0) S.devices[i] = me; else S.devices.push(me);
    beatDirty = true; persist(); bus.emit('devices');
    kick();
  };
  let lastDevices = 0;
  async function beat() {
    const now = Date.now();
    if (beatDirty || now - lastBeat >= 30000) {
      lastBeat = now; beatDirty = false;
      const me = S.me();
      const row = {
        id: S.deviceId, name: S.deviceName, avatar_path: me.avatar_path || null,
        last_read: me.last_read || 0, last_seen: new Date().toISOString()
      };
      if (window.Printer && Printer.isDesktop) {
        Object.assign(row, {
          is_station: Printer.isStation(),
          printers: Printer.isStation() ? Printer.localPrinters.map(p => p.name) : [],
          default_printer: Printer.isStation() ? Printer.localDefaultPrinter() : null
        });
      }
      await API.insert('devices', [row], { upsert: true, onConflict: 'id', returning: false });
      lastDevices = 0;
    }
    // قائمة الأجهزة كل 8 ثوانٍ (متصل/شوهدت/الصور)
    if (now - lastDevices >= 8000) {
      lastDevices = now;
      const all = await API.select('devices', { order: 'name.asc' });
      const sig = JSON.stringify(all.map(d => [d.id, d.name, d.avatar_path, d.last_read, d.is_station, d.printers, Math.floor((Date.now() - new Date(d.last_seen)) / 90000) > 0]));
      S.devices = all; persist();
      if (sig !== S._devSig) { S._devSig = sig; bus.emit('devices'); }
    }
  }
  S.forceBeat = function () { beatDirty = true; kick(); };

  // آخر رسالة شوهدت (للعلامة الزرقاء ✓✓)
  S.markRead = function () {
    let max = 0;
    S.messages.forEach(m => { if (m.id > max) max = m.id; });
    const me = S.me();
    if (max > (me.last_read || 0)) S.updateMe({ last_read: max });
  };
  S.isSeen = function (m) {
    if (!m.id) return false;
    return S.devices.some(d => d.id !== S.deviceId && (d.last_read || 0) >= m.id);
  };
  S.onlineDevices = function () {
    const now = Date.now();
    return S.devices.filter(d => now - new Date(d.last_seen).getTime() < 90000);
  };
  S.onlineStations = function () { return S.onlineDevices().filter(d => d.is_station && (d.printers || []).length); };
  S.stations = function () { return S.devices.filter(d => d.is_station && (d.printers || []).length); };
  S.device = function (id) { return S.devices.find(d => d.id === id); };

  // ---------- صندوق الإرسال ----------
  let flushing = false;
  async function flush() {
    if (flushing || !S.pending.length) return;
    flushing = true;
    try {
      for (const p of S.pending.slice()) {
        if (p.blobKey && !p.uploaded) {
          const blob = await idb.get(p.blobKey);
          if (blob) await API.upload(p.media_path, blob, blob.type);
          p.uploaded = true; lsSet('outbox', S.pending);
        }
        const row = {
          client_id: p.client_id, sender: p.sender, device_id: p.device_id, kind: p.kind,
          body: p.body || null, media_path: p.media_path || null, duration: p.duration || null, reply_to: p.reply_to || null
        };
        const res = await API.insert('messages', [row], { upsert: true, onConflict: 'client_id', ignoreDuplicates: true });
        const i = S.pending.indexOf(p);
        if (i >= 0) S.pending.splice(i, 1);
        lsSet('outbox', S.pending);
        if (p.blobKey) idb.del(p.blobKey);
        if (res && res[0]) S.messages.set(res[0].id, res[0]);
        bus.emit('messages', { fresh: [], changed: [] });
      }
    } finally { flushing = false; }
  }

  S.sendMessage = async function (kind, body, blob, extra) {
    const client_id = uid();
    const p = { client_id, kind, body: body || null, sender: S.deviceName, device_id: S.deviceId, created_at: new Date().toISOString(), pending: true };
    if (blob) {
      const ext = kind === 'image' ? 'jpg' : (blob.type.indexOf('ogg') >= 0 ? 'ogg' : (blob.type.indexOf('mp4') >= 0 ? 'm4a' : 'webm'));
      p.media_path = new Date().toISOString().slice(0, 10) + '/' + client_id + '.' + ext;
      p.blobKey = client_id;
      await idb.put(client_id, blob);
      S.mediaCache.set(p.media_path, URL.createObjectURL(blob));
    }
    if (extra) Object.assign(p, extra);
    S.pending.push(p); lsSet('outbox', S.pending);
    bus.emit('messages', { fresh: [], changed: [], mine: true });
    kick();
    return p;
  };

  S.editMessage = async function (m, body) {
    body = String(body || '').trim();
    if (!body || body === m.body) return;
    if (m.pending) {
      const p = S.pending.find(x => x.client_id === m.client_id);
      if (p) { p.body = body; lsSet('outbox', S.pending); }
      bus.emit('messages', { fresh: [], changed: [] });
      return;
    }
    const now = new Date().toISOString();
    Object.assign(m, { body, edited_at: now, printed_at: null, printed_by: null });
    (S.reactions.get(m.id) || []).forEach(r => { if (r.emoji === 'print') r.removed = true; });
    bus.emit('messages', { fresh: [], changed: [m] }); bus.emit('reactions', []);
    await API.update('messages', { id: 'eq.' + m.id }, { body, edited_at: now, printed_at: null, printed_by: null });
    await API.update('reactions', { message_id: 'eq.' + m.id, emoji: 'eq.print' }, { removed: true }).catch(() => {});
  };

  S.deleteMessage = async function (m) {
    if (m.pending) {
      const i = S.pending.findIndex(p => p.client_id === m.client_id);
      if (i >= 0) { S.pending.splice(i, 1); lsSet('outbox', S.pending); }
      bus.emit('messages', { fresh: [], changed: [] });
      return;
    }
    m.deleted = true; bus.emit('messages', { fresh: [], changed: [m] });
    await API.update('messages', { id: 'eq.' + m.id }, { deleted: true });
  };

  // ---------- التفاعلات ----------
  S.reactionsOf = function (mid) { return (S.reactions.get(mid) || []).filter(r => !r.removed); };
  S.react = async function (m, emoji) {
    if (!m.id) return;
    const mine = S.reactionsOf(m.id).filter(r => r.device_id === S.deviceId && r.emoji !== 'print');
    const same = mine.find(r => r.emoji === emoji);
    const rows = [];
    mine.forEach(r => { r.removed = true; rows.push({ message_id: m.id, device_id: S.deviceId, emoji: r.emoji, removed: true }); });
    if (!same) {
      const r = { message_id: m.id, device_id: S.deviceId, emoji, removed: false, created_at: new Date().toISOString() };
      addReaction(r); rows.push({ message_id: m.id, device_id: S.deviceId, emoji, removed: false });
    }
    persist(); bus.emit('reactions', []);
    // دمج حسب المفتاح الثلاثي حتى لا تتكرر
    for (const r of rows) await API.insert('reactions', [r], { upsert: true, onConflict: 'message_id,device_id,emoji', returning: false });
  };

  // تمت الطباعة: ❤️ تلقائي من الجهاز الذي طبع
  S.markPrinted = async function (ids, byName, byDevice) {
    ids = [...new Set(ids.filter(Boolean))];
    if (!ids.length) return;
    const now = new Date().toISOString();
    byDevice = byDevice || S.deviceId;
    ids.forEach(id => {
      const m = S.messages.get(id); if (m) { m.printed_at = now; m.printed_by = byName; }
      addReaction({ message_id: id, device_id: byDevice, emoji: 'print', removed: false, created_at: now });
    });
    persist();
    bus.emit('messages', { fresh: [], changed: [] }); bus.emit('reactions', []);
    await API.update('messages', { id: 'in.(' + ids.join(',') + ')' }, { printed_at: now, printed_by: byName });
    await API.insert('reactions', ids.map(id => ({ message_id: id, device_id: byDevice, emoji: 'print', removed: false })), { upsert: true, onConflict: 'message_id,device_id,emoji', returning: false });
  };
  // حجز الرسائل أثناء الطباعة عن بعد (حتى لا يطبعها شخص آخر مرتين)
  S.reserve = async function (ids, byName) {
    ids = ids.filter(Boolean); if (!ids.length) return;
    const now = new Date().toISOString();
    ids.forEach(id => { const m = S.messages.get(id); if (m) { m.printed_at = now; m.printed_by = byName; } });
    bus.emit('messages', { fresh: [], changed: [] });
    await API.update('messages', { id: 'in.(' + ids.join(',') + ')' }, { printed_at: now, printed_by: byName });
  };
  S.unmarkPrinted = async function (ids) {
    ids = ids.filter(Boolean); if (!ids.length) return;
    ids.forEach(id => { const m = S.messages.get(id); if (m) { m.printed_at = null; m.printed_by = null; } });
    bus.emit('messages', { fresh: [], changed: [] });
    await API.update('messages', { id: 'in.(' + ids.join(',') + ')' }, { printed_at: null, printed_by: null });
  };

  // ---------- تحميل الصور والصوت ----------
  const loading = new Map();
  S.media = function (path) {
    if (!path) return Promise.reject(new Error('no path'));
    if (S.mediaCache.has(path)) return Promise.resolve(S.mediaCache.get(path));
    if (loading.has(path)) return loading.get(path);
    const pr = (async () => {
      let blob = null;
      try { const c = await caches.open('glass-media'); const hit = await c.match('/media/' + path); if (hit) blob = await hit.blob(); } catch (e) { }
      if (!blob) {
        blob = await API.download(path);
        try { const c = await caches.open('glass-media'); await c.put('/media/' + path, new Response(blob)); } catch (e) { }
      }
      const url = URL.createObjectURL(blob);
      S.mediaCache.set(path, url);
      return url;
    })().finally(() => loading.delete(path));
    loading.set(path, pr);
    return pr;
  };
  S.uploadFile = async function (folder, blob, ext) {
    const path = folder + '/' + uid() + '.' + ext;
    await API.upload(path, blob, blob.type);
    S.mediaCache.set(path, URL.createObjectURL(blob));
    return path;
  };

  // ---------- القاموس ----------
  S.learn = function (pairs) {
    const rows = [];
    pairs.forEach(p => {
      const key = Labels.normKey(p.raw);
      const value = String(p.value || '').trim();
      if (!key || !value) return;
      const old = S.names.get(key);
      const row = { key, value, uses: old ? (old.uses || 0) + 1 : 1 };
      S.names.set(key, Object.assign({}, old || {}, row));
      rows.push(row);
    });
    if (!rows.length) return;
    persist();
    API.insert('names', rows, { upsert: true, onConflict: 'key', returning: false }).catch(() => {});
  };
  // تعديل اسم: الاقتراح القديم يُستبدل بالجديد
  S.replaceName = function (raw, oldV, newV) {
    newV = String(newV || '').trim().toUpperCase(); oldV = String(oldV || '').trim().toUpperCase();
    if (!newV || newV === oldV) return;
    const rows = new Map();
    const put = (key, value) => { if (!key) return; const o = S.names.get(key); const r = { key, value, uses: (o ? o.uses || 0 : 0) + 1 }; S.names.set(key, Object.assign({}, o || {}, r)); rows.set(key, r); };
    if (raw) put(Labels.normKey(raw), newV);
    if (oldV) S.names.forEach(n => { if (n.value.toUpperCase() === oldV) put(n.key, newV); });
    put(Labels.normKey(newV), newV);
    persist(); bus.emit('names');
    API.insert('names', [...rows.values()], { upsert: true, onConflict: 'key', returning: false }).catch(() => {});
  };
  S.lookup = function (raw) { const n = S.names.get(Labels.normKey(raw)); return n ? n.value : null; };
  S.suggest = function (prefix, limit) {
    const k = Labels.normKey(prefix);
    if (!k) return [];
    const seen = new Set(), out = [];
    const all = [...S.names.values()].sort((a, b) => (b.uses || 0) - (a.uses || 0));
    for (const n of all) {
      const vk = Labels.normKey(n.value);
      if ((n.key.startsWith(k) || vk.indexOf(k) >= 0) && !seen.has(n.value)) {
        seen.add(n.value); out.push(n.value);
        if (out.length >= (limit || 6)) break;
      }
    }
    return out;
  };
  S.deleteName = async function (key) {
    S.names.delete(key); persist(); bus.emit('names');
    await API.remove('names', { key: 'eq.' + key }).catch(() => {});
  };

  // ---------- القوالب ----------
  S.activeTemplates = function () {
    return S.templates.filter(t => !t.deleted).sort((a, b) => (a.sort || 0) - (b.sort || 0) || a.name.localeCompare(b.name));
  };
  S.template = function (id) { return S.templates.find(t => t.id === id && !t.deleted) || S.activeTemplates()[0]; };
  S.saveTemplate = async function (tpl) {
    const i = S.templates.findIndex(t => t.id === tpl.id);
    if (i >= 0) S.templates[i] = tpl; else S.templates.push(tpl);
    persist(); bus.emit('templates');
    await API.insert('templates', [{ id: tpl.id, name: tpl.name, data: tpl.data, sort: tpl.sort || 0, deleted: !!tpl.deleted }], { upsert: true, onConflict: 'id', returning: false });
  };

  // ---------- إعدادات موحدة ----------
  S.setAppSetting = async function (key, value) {
    S.appSettings[key] = value; persist(); bus.emit('appSettings');
    await API.insert('app_settings', [{ key, value }], { upsert: true, onConflict: 'key', returning: false });
  };

  // ---------- أوامر الطباعة عن بعد ----------
  S.createJob = async function (job) {
    const row = Object.assign({ client_id: uid(), sender: S.deviceName, device_id: S.deviceId, status: 'pending' }, job);
    const res = await API.insert('print_jobs', [row], { upsert: true, onConflict: 'client_id', ignoreDuplicates: true });
    const r = (res && res[0]) || row;
    S.jobs.set(r.client_id, r);
    return r;
  };
  async function pullMyJobs() {
    const mine = [...S.jobs.values()].filter(j => (j.status === 'pending' || j.status === 'printing') && j.id);
    if (!mine.length) return;
    const rows = await API.select('print_jobs', { id: 'in.(' + mine.map(j => j.id).join(',') + ')', select: 'id,client_id,status,error,station_id' });
    rows.forEach(r => {
      const old = S.jobs.get(r.client_id);
      if (old && old.status !== r.status) { Object.assign(old, r); bus.emit('job', old); }
    });
  }

  // ---------- الحلقة الرئيسية ----------
  let timer = null, running = false;
  async function tick() {
    if (running) return;
    running = true;
    try {
      await flush();
      let more = await pullMessages();
      while (more) more = await pullMessages();
      await pullReactions();
      await beat();
      const now = Date.now();
      if (!S._lastMeta || now - S._lastMeta > 15000) { S._lastMeta = now; await pullMeta(); }
      await pullMyJobs();
      if (window.Station) await Station.tick();
      setStatus('online');
    } catch (e) {
      if (e && (e.network || e.status === 0)) setStatus('offline');
      else { console.warn(e); if (S.status === 'connecting') setStatus('offline'); }
    } finally {
      running = false;
      schedule();
    }
  }
  function schedule() {
    clearTimeout(timer);
    const delay = S.status === 'offline' ? 5000 : (document.hidden && !(window.Printer && Printer.isDesktop) ? 12000 : 2500);
    timer = setTimeout(tick, delay);
  }
  function kick() { clearTimeout(timer); timer = setTimeout(tick, 30); }
  S.kick = kick;
  S.start = function () {
    document.addEventListener('visibilitychange', () => { if (!document.hidden) kick(); });
    window.addEventListener('online', kick);
    kick();
  };
  S.reset = function () {
    ['cache_messages', 'cache_reactions', 'cache_templates', 'cache_names', 'cache_devices', 'cache_appsettings', 'cursors', 'outbox'].forEach(k => localStorage.removeItem(k));
  };

  window.Store = S;
})();
