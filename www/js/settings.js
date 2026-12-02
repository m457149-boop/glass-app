/* الإعدادات بأسلوب تيليجرام: صفحة رئيسية + صفحات فرعية */
(function () {
  const { el, icon } = App;
  let root, scroll, inner, page = null, mainScroll = 0;

  const PAGES = {
    profile: { ic: 'camera', color: '#ff7a59', title: 'profile', draw: drawProfile },
    appearance: { ic: 'palette', color: '#8b7cf6', title: 'appearance', draw: drawAppearance },
    notifications: { ic: 'bell', color: '#ff5b57', title: 'notifications', draw: drawNotifications },
    printing: { ic: 'tag', color: '#f08a34', title: 'printing', draw: drawPrinting },
    templates: { ic: 'layers', color: '#3d7bfd', title: 'editLabels', draw: drawTemplates },
    dictionary: { ic: 'book', color: '#33c27f', title: 'dictionary', draw: drawDictionary },
    devices: { ic: 'devices', color: '#2fb7c1', title: 'devices', draw: drawDevices }
  };

  // ---------- عناصر مساعدة ----------
  function sw(checked, onchange) {
    const i = el('input', { type: 'checkbox' }); i.checked = !!checked;
    i.addEventListener('change', () => onchange(i.checked));
    return el('label', { class: 'switch' }, [i, el('i')]);
  }
  function item(label, ctrl, hint, ic, color) {
    return el('div', { class: 's-item' }, [ic ? el('span', { class: 's-ic', style: 'background:' + color, html: icon(ic) }) : null,
      el('div', { class: 'k' }, [label, hint ? el('small', { text: hint }) : null]), ctrl]);
  }
  function navItem(key, value) {
    const p = PAGES[key];
    return el('button', { class: 's-item', onclick: () => open(key) }, [
      el('span', { class: 's-ic', style: 'background:' + p.color, html: icon(p.ic) }),
      el('div', { class: 'k', text: t(p.title) }), value ? el('span', { class: 'v', text: value }) : null, el('span', { class: 'chev', html: icon('chev') })]);
  }
  function select(opts, value, onchange) {
    const s = el('select', { onchange: () => onchange(s.value) });
    opts.forEach(o => s.appendChild(el('option', { value: o[0], text: o[1] })));
    s.value = value; return s;
  }
  function num(value, step, onchange) {
    const i = el('input', { type: 'number', step: step || '0.1', value: String(value), inputmode: 'decimal' });
    i.addEventListener('change', () => onchange(parseFloat(i.value) || 0));
    return i;
  }
  function slider(label, min, max, value, onchange) {
    const b = el('b', { text: String(value) });
    const r = el('input', { type: 'range', min, max, step: 1, value: String(value) });
    r.addEventListener('input', () => { b.textContent = r.value; onchange(+r.value); });
    return el('div', { class: 'slider-row' }, [el('div', { class: 'top' }, [el('span', { text: label }), b]), r]);
  }
  const card = kids => el('div', { class: 'card' }, kids);
  const sec = txt => el('div', { class: 'sec-t', text: txt });

  function build() {
    root = document.getElementById('view-settings');
    root.innerHTML = '';
    scroll = el('div', { class: 'page-scroll' });
    inner = el('div', { class: 'page-inner' });
    scroll.appendChild(inner); root.appendChild(scroll);
    draw();
  }
  function open(key) {
    if (!inner) build();
    if (!page) mainScroll = scroll.scrollTop;
    page = key;
    draw();
    scroll.scrollTop = 0;
  }
  function close() {
    if (!page) return false;
    page = null; draw();
    scroll.scrollTop = mainScroll;
    return true;
  }
  async function draw() {
    if (!inner) return;
    const keep = scroll.scrollTop;
    inner.innerHTML = '';
    if (page && PAGES[page]) {
      App.setHeader({ tab: 'settings', title: t(PAGES[page].title) });
      await PAGES[page].draw();
      scroll.scrollTop = keep;
    } else {
      App.setHeader(null);
      drawMain();
    }
  }

  // ---------- الصفحة الرئيسية ----------
  function drawMain() {
    const me = Object.assign({}, Store.me(), { name: Store.deviceName });
    const av = App.avatar(me, 'big');
    inner.appendChild(card([el('button', { class: 'profile-card', style: 'width:100%', onclick: () => open('profile') }, [
      av, el('div', { class: 'n', text: Store.deviceName }), el('div', { class: 's', text: t(Store.status === 'online' ? 'online' : 'offline') })])]));
    const th = Theme.theme(Theme.prefs().theme);
    inner.appendChild(card([
      navItem('appearance', th.icon),
      navItem('notifications'),
      navItem('printing', Printer.isStation() ? Printer.localDefaultPrinter() : ''),
      navItem('templates', String(Store.activeTemplates().length)),
      navItem('dictionary', String(Store.names.size)),
      navItem('devices', String(Store.onlineDevices().length) + '/' + Store.devices.length)
    ]));
    inner.appendChild(card([
      item(t('language'), select([['ar', 'العربية'], ['fr', 'Français']], I18N.lang, v => { I18N.set(v); Main.relang(); }), null, 'globe', '#a970ff')
    ]));
    inner.appendChild(card([
      el('button', { class: 's-item', style: 'color:var(--err)', onclick: async () => { if (await App.confirmBox(t('logout') + '؟')) Main.logout(); } }, [
        el('span', { class: 's-ic', style: 'background:var(--err)', html: icon('logout') }), el('div', { class: 'k', text: t('logout') })]),
      item(t('version'), el('span', { class: 'v', text: APP_CONFIG.VERSION + (Printer.isDesktop ? ' · Windows' : Printer.isApp ? ' · Android' : ' · Web') }))
    ]));
  }

  // ---------- الملف الشخصي ----------
  function drawProfile() {
    const me = Object.assign({}, Store.me(), { name: Store.deviceName });
    const file = el('input', { type: 'file', accept: 'image/*', hidden: true });
    file.addEventListener('change', async () => {
      const f = file.files[0]; file.value = ''; if (!f) return;
      try {
        const blob = await Chat.compress(f, 320, 0.85, true);
        const path = await Store.uploadFile('avatars', blob, 'jpg');
        Store.updateMe({ avatar_path: path }); App.toast(t('saved'), 'ok'); draw();
      } catch (e) { App.toast(t('noNet'), 'err'); }
    });
    const nameIn = el('input', { value: Store.deviceName, maxlength: 30 });
    nameIn.addEventListener('change', () => {
      const v = nameIn.value.trim(); if (!v) { nameIn.value = Store.deviceName; return; }
      Store.deviceName = v; Store.lsSet('deviceName', v); Store.updateMe({ name: v }); App.toast(t('saved'), 'ok');
    });
    inner.appendChild(card([el('div', { class: 'profile-card' }, [App.avatar(me, 'big'), file,
      el('button', { class: 'btn', html: icon('camera'), onclick: () => file.click() }, [t('changePhoto')]),
      me.avatar_path ? el('button', { class: 'link', style: 'color:var(--err)', text: t('removePhoto'), onclick: () => { Store.updateMe({ avatar_path: null }); draw(); } }) : null])]));
    inner.appendChild(card([item(t('deviceName'), nameIn)]));
  }

  // ---------- المظهر (مثل تيليجرام) ----------
  async function drawAppearance() {
    await Theme.loadCustom();
    const p = Theme.prefs();
    // معاينة
    const prev = el('div', { class: 'preview-chat' });
    const pw = el('div', { class: 'wall' }); prev.appendChild(pw); Theme.paintWall(pw);
    const pi = el('div', { class: 'pc-inner' });
    pi.appendChild(el('div', { class: 'msg last' }, [el('div', { class: 'bubble' }, [el('div', { class: 'sender', style: 'color:#ff7a59', text: 'SPH' }), el('span', { class: 'body-text', text: t('previewIn') }), el('span', { class: 'meta', text: '09:41' })])]));
    pi.appendChild(el('div', { class: 'msg out last' }, [el('div', { class: 'bubble' }, [el('span', { class: 'body-text', text: t('previewOut') }), el('span', { class: 'meta', html: '09:42 ' + icon('checks') }),
      el('div', { class: 'reacts' }, [el('span', { class: 'react' }, [el('span', { text: '❤️' }), el('span', { class: 'avs' }, [App.avatar({ name: 'S' }, 's18')])])])])]));
    prev.appendChild(pi);
    inner.appendChild(card([prev]));

    // لون الثيم
    const tr = el('div', { class: 'theme-row' });
    Theme.THEMES.forEach(th => tr.appendChild(el('button', { class: 'theme-sw' + (p.theme === th.id ? ' on' : ''), onclick: () => { Theme.save({ theme: th.id }); draw(); } }, [
      el('span', { class: 'b1', style: 'background:linear-gradient(135deg,' + th.out[0] + ',' + th.out[1] + ')' }), el('span', { class: 'b2' }), el('span', { class: 'e', text: th.icon })])));
    inner.appendChild(sec(t('themeColor')));
    inner.appendChild(card([tr,
      item(t('nightMode'), select([['dark', t('modeDark')], ['light', t('modeLight')], ['auto', t('modeAuto')]], p.mode, v => { Theme.save({ mode: v }); draw(); }), null, 'moon', '#5b5bd6')]));

    // الخلفية
    inner.appendChild(sec(t('wallpaper')));
    const grid = el('div', { class: 'wall-grid' });
    const gal = el('input', { type: 'file', accept: 'image/*', hidden: true });
    gal.addEventListener('change', async () => {
      const f = gal.files[0]; gal.value = ''; if (!f) return;
      try { const blob = await Chat.compress(f, 1600, 0.82); await Store.idb.put('wallpaper', blob); await Theme.loadCustom(); Theme.save({ wall: 'custom' }); draw(); } catch (e) { }
    });
    const tile = (id, label) => {
      const w = el('div', { class: 'wall' }); w._ov = { wall: id };
      const tl = el('button', { class: 'wall-tile' + (p.wall === id ? ' on' : ''), onclick: () => { Theme.save({ wall: id }); draw(); } }, [w, label ? el('span', { class: 'lbl', text: label }) : null,
        p.wall === id ? el('span', { class: 'chk', html: icon('check') }) : null]);
      requestAnimationFrame(() => Theme.paintWall(w, null, { wall: id }));
      return tl;
    };
    if (Theme.customUrl) grid.appendChild(tile('custom', ''));
    Theme.WALLS.forEach(wl => grid.appendChild(tile(wl.id, '')));
    grid.appendChild(el('button', { class: 'wall-tile', style: 'display:flex;flex-direction:column;align-items:center;justify-content:center;gap:6px;background:var(--panel2);color:var(--accent);font-weight:700;font-size:13px', onclick: () => gal.click() }, [el('span', { html: icon('image') }), t('fromGallery')]));
    inner.appendChild(card([grid, gal,
      item(t('blur'), sw(p.blur, v => { Theme.save({ blur: v }); draw(); })),
      slider(t('dim'), 0, 70, p.dim, v => { Theme.save({ dim: v }); Theme.paintWall(pw); })
    ]));

    // الخط والزوايا
    inner.appendChild(card([
      slider(t('fontSize'), 12, 22, p.font, v => Theme.save({ font: v })),
      slider(t('corners'), 4, 24, p.radius, v => Theme.save({ radius: v }))
    ]));
  }

  // ---------- الإشعارات (صوت موحد) ----------
  function drawNotifications() {
    const ring = Store.lsGet('ringHere', null);
    inner.appendChild(card([item(t('ringHere'), sw(ring == null ? Printer.isStation() : ring, v => Store.lsSet('ringHere', v)), t('ringHint'), 'bell', '#ff5b57')]));
    inner.appendChild(sec(t('sound')));
    const cur = Store.appSettings.sound || { type: 'tone', id: 'glass' };
    const c = card([]);
    const choose = async v => { await Store.setAppSetting('sound', v).catch(() => App.toast(t('noNet'), 'err')); draw(); Theme.ring(true); };
    Theme.TONES.forEach(tn => c.appendChild(el('button', { class: 'tone-row' + (cur.type === 'tone' && cur.id === tn.id ? ' on' : ''), onclick: () => { Theme.playTone(tn.id); choose({ type: 'tone', id: tn.id }); } }, [el('span', { class: 'r' }), el('span', { class: 'k', text: tn.name })])));
    if (cur.type === 'file') c.appendChild(el('button', { class: 'tone-row on', onclick: () => Theme.ring(true) }, [el('span', { class: 'r' }), el('span', { class: 'k', text: '🎵 ' + (cur.name || 'audio') })]));
    const file = el('input', { type: 'file', accept: 'audio/*', hidden: true });
    file.addEventListener('change', async () => {
      const f = file.files[0]; file.value = ''; if (!f) return;
      if (f.size > 1.5 * 1024 * 1024) { App.toast('max 1.5 MB', 'err'); return; }
      try {
        const ext = (f.name.split('.').pop() || 'mp3').toLowerCase().slice(0, 5);
        const path = await Store.uploadFile('sounds', f, ext);
        await choose({ type: 'file', path, name: f.name });
      } catch (e) { App.toast(t('noNet'), 'err'); }
    });
    c.appendChild(el('button', { class: 's-item', onclick: () => file.click() }, [el('span', { class: 's-ic', style: 'background:#a970ff', html: icon('music') }), el('div', { class: 'k', text: t('customSound') })]));
    c.appendChild(file);
    inner.appendChild(c);
    inner.appendChild(el('button', { class: 'btn wide', html: icon('bell'), onclick: () => Theme.ring(true) }, [t('test')]));
  }

  // ---------- الطباعة ----------
  async function drawPrinting() {
    const s = Printer.settings();
    const c = card([]);
    if (Printer.isDesktop) {
      await Printer.loadPrinters();
      c.appendChild(item(t('stationOn'), sw(s.stationOn, v => { Printer.saveSettings({ stationOn: v }); Station.refresh(); draw(); }), t('stationHint')));
      if (s.stationOn) {
        const pl = Printer.localPrinters.map(p => [p.name, p.name]);
        c.appendChild(item(t('defaultPrinter'), select(pl.length ? pl : [['', '—']], Printer.localDefaultPrinter(), v => { Printer.saveSettings({ defaultPrinter: v }); Station.refresh(); })));
        c.appendChild(item(t('autostart'), sw(s.autostart, v => { Printer.saveSettings({ autostart: v }); window.native.setAutostart(v); })));
      }
    }
    if (!Printer.isStation()) {
      const onl = new Set(Store.onlineStations().map(x => x.id));
      const opts = [['', t('firstOnline')]].concat(Store.stations().filter(x => x.id !== Store.deviceId).map(x => [x.id, x.name + (onl.has(x.id) ? ' ●' : ' ○')]));
      c.appendChild(item(t('autoTarget'), select(opts, s.autoStation || '', v => { Printer.saveSettings({ autoStation: v }); Prep.refresh(); }), t('autoTargetHint')));
    }
    inner.appendChild(c);
    if (Printer.isDesktop && s.stationOn) {
      // ---------- جودة الطباعة ----------
      inner.appendChild(sec(t('quality')));
      const q = card([
        item(t('method'), select([['vector', t('methodVector')], ['tspl', t('methodTspl')]], s.method, v => { Printer.saveSettings({ method: v }); draw(); }), t(s.method === 'tspl' ? 'methodTsplHint' : 'methodVectorHint')),
        slider(t('darkness'), 0, 10, s.darkness, v => Printer.saveSettings({ darkness: v }))
      ]);
      if (s.method === 'tspl') {
        q.appendChild(item(t('gapMM'), num(s.gap, '0.5', v => Printer.saveSettings({ gap: v })), t('gapHint')));
        q.appendChild(item(t('invert'), sw(s.invert, v => Printer.saveSettings({ invert: v })), t('invertHint')));
      }
      inner.appendChild(q);
      inner.appendChild(el('button', { class: 'btn wide', text: t('comparePrint'), onclick: comparePrint }));
      inner.appendChild(el('div', { class: 'muted', style: 'text-align:center;padding:4px 8px', text: t('compareHint') }));
      inner.appendChild(sec(t('calibration')));
      inner.appendChild(card([
        item(t('offsetX'), num(s.offsetX, '0.1', v => Printer.saveSettings({ offsetX: v }))),
        item(t('offsetY'), num(s.offsetY, '0.1', v => Printer.saveSettings({ offsetY: v }))),
        item(t('rotate'), select([['0', '0°'], ['90', '90°'], ['180', '180°'], ['270', '270°']], String(s.rotate), v => Printer.saveSettings({ rotate: +v }))),
        item(t('sizeMode'), select([['custom', t('sizeCustom')], ['driver', t('sizeDriver')]], s.sizeMode, v => Printer.saveSettings({ sizeMode: v })))
      ]));
      inner.appendChild(el('button', { class: 'btn primary wide', text: t('testPrint'), onclick: testPrint }));
    }
  }
  // نفس الملصق بالطريقتين لتختار الأفضل بعينك
  async function comparePrint() {
    try {
      const tp = Store.template('superx') || Store.activeTemplates()[0];
      const job = { template_id: tp.id, labels: [{ text: 'SAM A17', copies: 1 }], printer: Printer.localDefaultPrinter() };
      await Printer.printLocal(job, 'vector');
      await Printer.printLocal(job, 'tspl');
      App.toast(t('done') + ' — 1: ' + t('methodVector') + ' · 2: TSPL', 'ok', 6000);
    } catch (e) { App.toast(t('failed') + ': ' + (e.message || e), 'err', 8000); }
  }
  async function testPrint() {
    try {
      const tp = Store.activeTemplates()[0];
      await Printer.printLocal({ template_id: tp.id, labels: [{ text: 'SAM A12', copies: 1 }], printer: Printer.localDefaultPrinter() });
      App.toast(t('done'), 'ok');
    } catch (e) { App.toast(t('failed') + ': ' + (e.message || e), 'err'); }
  }

  // ---------- القوالب ----------
  function drawTemplates() {
    const c = card([]);
    Store.activeTemplates().forEach(tp => {
      const cv = el('canvas');
      Labels.render(tp.data, 'SAM A12', { canvas: cv });
      c.appendChild(el('div', { class: 'tpl-item' }, [cv, el('div', { class: 'n', text: tp.name }),
        el('button', { class: 'icon-btn', html: icon('copy'), title: t('duplicate'), onclick: () => Editor.open(Editor.duplicate(tp), true, draw) }),
        el('button', { class: 'icon-btn', html: icon('edit'), title: t('edit'), onclick: () => Editor.open(tp, false, draw) })]));
    });
    inner.appendChild(c);
    inner.appendChild(el('button', { class: 'btn primary wide', html: icon('plus'), onclick: () => Editor.open(Editor.blank(), true, draw) }, [t('newTemplate')]));
    inner.appendChild(el('div', { class: 'muted', style: 'text-align:center;padding:6px', text: t('importBtw') }));
  }

  // ---------- القاموس ----------
  function drawDictionary() {
    const search = el('input', { placeholder: t('search'), style: 'width:100%' });
    const dl = el('div', { class: 'dict' });
    const drawDict = () => {
      dl.innerHTML = '';
      const q = search.value.toLowerCase();
      const all = [...Store.names.values()].filter(n => !q || n.key.indexOf(q) >= 0 || n.value.toLowerCase().indexOf(q) >= 0)
        .sort((a, b) => (b.uses || 0) - (a.uses || 0)).slice(0, 300);
      if (!all.length) dl.appendChild(el('div', { class: 's-item muted', text: t('empty') }));
      all.forEach(n => dl.appendChild(el('div', { class: 's-item', style: 'direction:ltr' }, [
        el('div', { class: 'k' }, [el('b', { text: n.value }), el('small', { text: n.key + ' · ' + (n.uses || 0) })]),
        el('button', { class: 'icon-btn', html: icon('trash'), onclick: async () => { if (await App.confirmBox(t('delConfirm'))) { await Store.deleteName(n.key); drawDict(); } } })])));
    };
    search.addEventListener('input', drawDict);
    inner.appendChild(card([el('div', { class: 's-item' }, [el('div', { class: 'k' }, [search, el('small', { text: t('dictHint') })])]), dl]));
    drawDict();
  }

  // ---------- الأجهزة ----------
  function drawDevices() {
    const c = card([]);
    const online = new Set(Store.onlineDevices().map(d => d.id));
    [...Store.devices].sort((a, b) => (online.has(b.id) - online.has(a.id)) || a.name.localeCompare(b.name)).forEach(d => {
      c.appendChild(el('div', { class: 'dev-row' }, [App.avatar(d, 's36'), el('div', { class: 'k' }, [
        el('b', { text: d.name + (d.id === Store.deviceId ? ' ✓' : '') }),
        el('small', { class: online.has(d.id) ? 'on' : '', text: App.ago(d.last_seen) + (d.is_station ? ' · ' + t('printsHere') + ': ' + (d.printers || []).join(', ') : '') })])]));
    });
    if (!Store.devices.length) c.appendChild(el('div', { class: 's-item muted', text: t('empty') }));
    inner.appendChild(c);
  }

  App.onBack(() => (App.tab === 'settings' ? close() : false));
  Store.bus.on('templates', () => { if (inner && App.tab === 'settings' && (page === 'templates' || !page) && document.getElementById('modal').hidden) draw(); });
  Store.bus.on('devices', () => { if (inner && App.tab === 'settings' && page === 'devices') draw(); });
  Store.bus.on('appSettings', () => { if (inner && App.tab === 'settings' && page === 'notifications') draw(); });

  window.Settings = { build, draw, open, close, get page() { return page; } };
})();
