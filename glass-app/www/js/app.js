/* أدوات الواجهة المشتركة: أيقونات، رسائل، نوافذ، صور الأجهزة، التنقل، القائمة الجانبية */
(function () {
  const P = {
    chat: '<path d="M21 12a8 8 0 0 1-11.6 7.1L4 20l1-4.6A8 8 0 1 1 21 12z"/>',
    box: '<path d="M21 8 12 3 3 8v8l9 5 9-5z"/><path d="m3 8 9 5 9-5M12 13v8"/>',
    gear: '<circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z"/>',
    clip: '<path d="m21.4 11.1-9.2 9.2a6 6 0 0 1-8.5-8.5l9.2-9.2a4 4 0 0 1 5.7 5.7l-9.2 9.2a2 2 0 0 1-2.8-2.8l8.5-8.5"/>',
    mic: '<rect x="9" y="2" width="6" height="12" rx="3"/><path d="M5 10a7 7 0 0 0 14 0M12 17v5"/>',
    send: '<path d="M4 12 20 4l-4 16-4-7z" fill="currentColor" stroke="currentColor"/>',
    play: '<path d="M7 4v16l13-8z" fill="currentColor" stroke="none"/>',
    pause: '<path d="M7 4h4v16H7zM14 4h4v16h-4z" fill="currentColor" stroke="none"/>',
    trash: '<path d="M3 6h18M8 6V4h8v2M6 6l1 15h10l1-15"/>',
    plus: '<path d="M12 5v14M5 12h14"/>',
    minus: '<path d="M5 12h14"/>',
    x: '<path d="M18 6 6 18M6 6l12 12"/>',
    check: '<path d="m5 12 5 5L20 7"/>',
    checks: '<path d="m2 12 5 5L18 6M12 16l1 1L23 6"/>',
    clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
    copy: '<rect x="9" y="9" width="12" height="12" rx="2"/><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"/>',
    alert: '<circle cx="12" cy="12" r="9"/><path d="M12 8v4M12 16h.01"/>',
    edit: '<path d="M12 20h9M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4z"/>',
    reply: '<path d="M9 14 4 9l5-5"/><path d="M4 9h10a6 6 0 0 1 6 6v4"/>',
    menu: '<path d="M4 6h16M4 12h16M4 18h16"/>',
    back: '<path d="M19 12H5M12 19l-7-7 7-7"/>',
    chev: '<path d="m9 18 6-6-6-6"/>',
    down: '<path d="m6 9 6 6 6-6"/>',
    moon: '<path d="M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8z"/>',
    palette: '<circle cx="13.5" cy="6.5" r="1"/><circle cx="17.5" cy="10.5" r="1"/><circle cx="8.5" cy="7.5" r="1"/><circle cx="6.5" cy="12.5" r="1"/><path d="M12 2a10 10 0 0 0 0 20c1 0 2-.8 2-2 0-.5-.2-1-.5-1.4-.3-.3-.5-.8-.5-1.3 0-1.1.9-2 2-2h2.3A5.7 5.7 0 0 0 22 9.6C22 5.4 17.5 2 12 2z"/>',
    bell: '<path d="M18 8a6 6 0 1 0-12 0c0 7-3 9-3 9h18s-3-2-3-9M13.7 21a2 2 0 0 1-3.4 0"/>',
    tag: '<path d="M20.6 13.4 13.4 20.6a2 2 0 0 1-2.8 0L3 13V3h10l7.6 7.6a2 2 0 0 1 0 2.8z"/><circle cx="7.5" cy="7.5" r="1.5"/>',
    layers: '<path d="m12 2 10 5-10 5L2 7z"/><path d="m2 17 10 5 10-5M2 12l10 5 10-5"/>',
    book: '<path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20V3H6.5A2.5 2.5 0 0 0 4 5.5z"/><path d="M4 19.5V21h16"/>',
    devices: '<rect x="2" y="4" width="14" height="11" rx="2"/><rect x="17" y="8" width="5" height="12" rx="1"/><path d="M6 19h6"/>',
    globe: '<circle cx="12" cy="12" r="10"/><path d="M2 12h20M12 2a15 15 0 0 1 0 20M12 2a15 15 0 0 0 0 20"/>',
    logout: '<path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4M16 17l5-5-5-5M21 12H9"/>',
    camera: '<path d="M23 19a2 2 0 0 1-2 2H3a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h4l2-3h6l2 3h4a2 2 0 0 1 2 2z"/><circle cx="12" cy="13" r="4"/>',
    image: '<rect x="3" y="3" width="18" height="18" rx="2"/><circle cx="8.5" cy="8.5" r="1.5"/><path d="m21 15-5-5L5 21"/>',
    music: '<path d="M9 18V5l12-2v13"/><circle cx="6" cy="18" r="3"/><circle cx="18" cy="16" r="3"/>'
  };
  function icon(n) { return '<svg class="i" viewBox="0 0 24 24" aria-hidden="true">' + (P[n] || '') + '</svg>'; }

  function el(tag, attrs, kids) {
    const e = document.createElement(tag);
    if (attrs) for (const k in attrs) {
      const v = attrs[k];
      if (v == null || v === false) continue;
      if (k === 'class') e.className = v;
      else if (k === 'text') e.textContent = v;
      else if (k === 'html') e.innerHTML = v;
      else if (k.startsWith('on')) e.addEventListener(k.slice(2), v);
      else if (k === 'style') e.style.cssText = v;
      else e.setAttribute(k, v === true ? '' : v);
    }
    (kids || []).forEach(c => { if (c != null) e.appendChild(typeof c === 'string' ? document.createTextNode(c) : c); });
    return e;
  }

  function toast(msg, kind, ms) {
    const box = document.getElementById('toasts');
    const tEl = el('div', { class: 'toast ' + (kind || ''), html: icon(kind === 'err' ? 'alert' : kind === 'ok' ? 'checks' : 'clock') });
    tEl.appendChild(el('span', { text: msg }));
    box.appendChild(tEl);
    while (box.children.length > 3) box.firstChild.remove();
    setTimeout(() => tEl.remove(), ms || (kind === 'err' ? 5000 : 2600));
  }

  function modal(build) {
    const m = document.getElementById('modal'), box = document.getElementById('modalBox');
    box.innerHTML = '';
    const close = () => { m.hidden = true; box.innerHTML = ''; m.onclick = null; };
    build(box, close);
    m.hidden = false;
    m.onclick = e => { if (e.target === m) close(); };
    return close;
  }
  function confirmBox(msg) {
    return new Promise(res => {
      modal((box, close) => {
        box.appendChild(el('div', { class: 'modal-h' }, [el('b', { text: msg })]));
        box.appendChild(el('div', { class: 'modal-f' }, [
          el('button', { class: 'btn', text: t('no'), onclick: () => { close(); res(false); } }),
          el('button', { class: 'btn primary', text: t('yes'), onclick: () => { close(); res(true); } })
        ]));
      });
    });
  }

  // صورة الجهاز: صورته إن وجدت، وإلا حرف بلون ثابت
  const COLORS = [['#ff7a59', '#ff4f7b'], ['#5b8cff', '#36c2ff'], ['#33c27f', '#7bd84f'], ['#a970ff', '#ff6fd8'], ['#ffb340', '#ff7d3c'], ['#2ec4b6', '#3a86ff'], ['#ef476f', '#ffd166']];
  function hash(s) { let h = 0; for (const c of String(s || '')) h = (h * 31 + c.codePointAt(0)) | 0; return Math.abs(h); }
  function avatar(dev, cls) {
    dev = dev || {};
    const name = (dev.name || dev.sender || '?').trim();
    const c = COLORS[hash(dev.id || name) % COLORS.length];
    const a = el('div', { class: 'avatar ' + (cls || ''), style: 'background:linear-gradient(135deg,' + c[0] + ',' + c[1] + ')' });
    a.textContent = [...name][0] ? [...name][0].toUpperCase() : '?';
    if (dev.avatar_path) {
      Store.media(dev.avatar_path).then(u => { a.textContent = ''; a.appendChild(el('img', { src: u, alt: '' })); }).catch(() => {});
    }
    return a;
  }
  function nameColor(dev) { return COLORS[hash((dev && (dev.id || dev.name)) || '') % COLORS.length][0]; }

  function hhmm(iso) {
    const d = new Date(iso);
    return String(d.getHours()).padStart(2, '0') + ':' + String(d.getMinutes()).padStart(2, '0');
  }
  function dayLabel(iso) {
    const d = new Date(iso), now = new Date();
    const a = new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();
    const b = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
    if (a === b) return t('today');
    if (b - a === 864e5) return t('yesterday');
    return d.toLocaleDateString(I18N.lang === 'ar' ? 'ar-DZ' : 'fr-FR', { day: 'numeric', month: 'long' });
  }
  function ago(iso) {
    const s = (Date.now() - new Date(iso).getTime()) / 1000;
    if (s < 90) return t('lastSeenNow');
    const fmt = s < 3600 ? Math.round(s / 60) + (I18N.lang === 'ar' ? ' د' : ' min') : s < 86400 ? hhmm(iso) : dayLabel(iso);
    return t('lastSeenAgo', { t: fmt });
  }

  // ---------- التنقل بين الصفحات (يبقى كل شيء في مكانه) ----------
  let current = 'chat';
  const hooks = {};
  const backHandlers = [];
  function showTab(name) {
    if (current !== name) {
      current = name;
      ['chat', 'prep', 'print', 'settings'].forEach(v => { document.getElementById('view-' + v).hidden = v !== name; });
      Store.lsSet('tab', name);
    }
    document.querySelectorAll('#navSheet [data-tab]').forEach(b => b.classList.toggle('active', b.dataset.tab === name));
    document.getElementById('dock').hidden = name !== 'chat'; // الخط الرفيع في المحادثة فقط
    hideNav();
    if (hooks[name]) hooks[name]();
    updateHeader();
  }
  // العنوان العلوي: ☰ في المحادثة، ← في غيرها
  let headerOverride = null;
  function setHeader(o) { headerOverride = o; updateHeader(); }
  const TITLES = { prep: 'tabPrep', print: 'tabPrint', settings: 'tabSettings' };
  function updateHeader() {
    const lead = document.getElementById('btnLead');
    const titleEl = document.getElementById('topTitle'), sub = document.getElementById('topSub'), av = document.getElementById('topAvatar');
    const acts = document.getElementById('topActions');
    acts.innerHTML = '';
    const o = headerOverride && headerOverride.tab === current ? headerOverride : null;
    if (current === 'chat' && !o) {
      lead.innerHTML = icon('menu'); lead.classList.remove('flip');
      lead.onclick = openDrawer;
      av.hidden = false; titleEl.textContent = 'GLASS';
      if (window.Main) Main.statusText();
      return;
    }
    av.hidden = true;
    if (o && o.lead === 'x') { lead.innerHTML = icon('x'); lead.classList.remove('flip'); lead.onclick = o.onLead; }
    else { lead.innerHTML = icon('back'); lead.classList.add('flip'); lead.onclick = () => back(); }
    titleEl.textContent = o ? o.title : t(TITLES[current] || 'tabChat');
    sub.textContent = o && o.sub ? o.sub : '';
    sub.classList.remove('off');
    ((o && o.actions) || []).forEach(a => acts.appendChild(el('button', { class: 'top-act', text: a.text, onclick: a.onclick })));
  }

  // الرجوع: نافذة ← قائمة ← صفحة فرعية ← المحادثة ← (ضغطتان للخروج)
  let lastBack = 0;
  function back() {
    const m = document.getElementById('modal'); if (!m.hidden) { m.hidden = true; return true; }
    const v = document.querySelector('.viewer, .ctx-wrap'); if (v) { v.remove(); return true; }
    if (!document.getElementById('navSheet').hidden) { hideNav(); return true; }
    if (!document.getElementById('drawer').hidden) { closeDrawer(); return true; }
    for (let i = backHandlers.length - 1; i >= 0; i--) if (backHandlers[i]()) return true;
    if (current !== 'chat') { showTab('chat'); return true; }
    const now = Date.now();
    if (now - lastBack < 2000) return false;
    lastBack = now; toast(t('pressAgain'));
    return true;
  }

  // ---------- الزر السفلي: نقرة أو سحب للأعلى ----------
  function showNav() { updateBadges(); document.getElementById('navSheet').hidden = false; }
  function hideNav() { document.getElementById('navSheet').hidden = true; }
  function initDock() {
    const btn = document.getElementById('dockBtn');
    let y0 = null, moved = false;
    btn.addEventListener('pointerdown', e => { y0 = e.clientY; moved = false; try { btn.setPointerCapture(e.pointerId); } catch (x) { } });
    btn.addEventListener('pointermove', e => { if (y0 != null && y0 - e.clientY > 18 && !moved) { moved = true; showNav(); } });
    btn.addEventListener('pointerup', () => { if (y0 != null && !moved) showNav(); y0 = null; });
    btn.addEventListener('pointercancel', () => { y0 = null; });
    const sheet = document.getElementById('navSheet');
    sheet.addEventListener('click', e => { const b = e.target.closest('[data-tab]'); if (b) showTab(b.dataset.tab); else if (e.target === sheet) hideNav(); });
  }

  // ---------- القائمة الجانبية ☰ ----------
  function openDrawer() {
    const d = document.getElementById('drawer'), box = document.getElementById('drawerBox');
    box.innerHTML = '';
    const me = Store.me();
    const head = el('div', { class: 'drawer-head' }, [avatar(Object.assign({}, me, { name: Store.deviceName }), 's64'),
      el('div', { class: 'n', text: Store.deviceName }), el('div', { class: 's', text: Store.status === 'online' ? t('online') : t('offline') })]);
    box.appendChild(head);
    const items = el('div', { class: 'drawer-items' });
    const it = (ic, label, fn, extra) => items.appendChild(el('button', { class: 'd-item', onclick: () => { closeDrawer(); fn(); } }, [el('span', { class: 'ic', html: icon(ic) }), el('span', { class: 'grow', text: label }), extra || null]));
    it('box', t('tabPrep'), () => showTab('prep'));
    it('tag', t('tabPrint'), () => showTab('print'));
    it('palette', t('appearance'), () => { showTab('settings'); Settings.open('appearance'); });
    it('bell', t('notifications'), () => { showTab('settings'); Settings.open('notifications'); });
    it('devices', t('devices'), () => { showTab('settings'); Settings.open('devices'); });
    it('gear', t('tabSettings'), () => { showTab('settings'); Settings.open(null); });
    const p = Theme.prefs();
    const sw = el('label', { class: 'switch' }, [Object.assign(el('input', { type: 'checkbox' }), { checked: Theme.isDark(p) }), el('i')]);
    sw.querySelector('input').addEventListener('change', e => { Theme.save({ mode: e.target.checked ? 'dark' : 'light' }); });
    items.appendChild(el('div', { class: 'd-item' }, [el('span', { class: 'ic', html: icon('moon') }), el('span', { class: 'grow', text: t('nightMode') }), sw]));
    box.appendChild(items);
    d.hidden = false;
    d.onclick = e => { if (e.target === d) closeDrawer(); };
  }
  function closeDrawer() { document.getElementById('drawer').hidden = true; }

  function updateBadges() { /* لا أرقام ولا دوائر حمراء (حسب الطلب) */ }

  function applyLang() {
    document.documentElement.lang = I18N.lang;
    document.documentElement.dir = I18N.lang === 'ar' ? 'rtl' : 'ltr';
    document.querySelectorAll('[data-t]').forEach(e => { e.textContent = t(e.dataset.t); });
    document.querySelectorAll('[data-ic]').forEach(e => { e.innerHTML = icon(e.dataset.ic); });
  }

  window.App = {
    icon, el, toast, modal, confirmBox, avatar, nameColor, hhmm, dayLabel, ago, applyLang,
    showTab, back, setHeader, updateHeader, initDock, openDrawer, updateBadges, showNav, hideNav,
    get tab() { return current; },
    onTab(name, fn) { hooks[name] = fn; },
    onBack(fn) { backHandlers.push(fn); }
  };
})();
