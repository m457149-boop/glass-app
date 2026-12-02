/* صفحة التجهيز: الرسائل بين نقطتين "." = طلبية → ملصقات → زر واحد → ❤️
   التحديد: ضغط مطول (الهاتف والكمبيوتر) + دوائر صغيرة ظاهرة دائماً في الكمبيوتر */
(function () {
  const { el, icon } = App;
  let root, scroll, inner, sel, emptyEl, toggleBtn, bar, selBar, selBtn;
  const cards = new Map();
  let showDone = false;
  const hidden = new Set(Store.lsGet('prep_hidden', []));
  const picked = new Set();     // مفاتيح الأسطر المحددة
  let selecting = false;

  function lastTpl() { const id = Store.lsGet('lastTpl', null); const ts = Store.activeTemplates(); return (ts.find(x => x.id === id) || ts[0] || {}).id; }
  const msgSig = m => (m.edited_at || '') + '|' + (m.body || '');

  function build() {
    root = document.getElementById('view-prep');
    root.innerHTML = '';
    scroll = el('div', { class: 'page-scroll' });
    inner = el('div', { class: 'page-inner' });
    scroll.appendChild(inner);
    root.appendChild(scroll);
    sel = el('select', { onchange: () => Store.lsSet('prepTarget', sel.value) });
    bar = el('div', { class: 'prep-bar' }, [el('span', { class: 'lbl', text: t('printer') }), sel]);
    emptyEl = el('div', { class: 'empty' }, [el('div', { class: 'big', text: t('prepEmpty') }), el('div', { text: t('prepEmptySub') })]);
    toggleBtn = el('button', { class: 'link', onclick: () => { showDone = !showDone; refresh(); } });
    selBtn = el('button', { class: 'btn primary wide big-btn', onclick: printSelected });
    selBar = el('div', { class: 'sel-bar', hidden: true }, [selBtn]);
    root.appendChild(selBar);
    cards.clear();
    refresh();
  }

  // ---------- تجميع الرسائل في طلبيات ----------
  function groups() {
    const msgs = [...Store.messages.values()].filter(m => m.kind === 'text' && !m.deleted && m.id)
      .sort((a, b) => (a.created_at < b.created_at ? -1 : a.created_at > b.created_at ? 1 : a.id - b.id));
    const open = new Map(), out = [];
    msgs.forEach(m => {
      if (Labels.isSeparator(m.body)) { open.delete(m.device_id); return; }
      let g = open.get(m.device_id);
      const last = g && g.msgs[g.msgs.length - 1];
      if (!g || (last && new Date(m.created_at) - new Date(last.created_at) > 12 * 3600e3)) {
        g = { key: 'g' + m.id, device_id: m.device_id, sender: m.sender, msgs: [] };
        open.set(m.device_id, g); out.push(g);
      }
      g.msgs.push(m);
    });
    const cutoff = Date.now() - 2 * 864e5;
    out.forEach(g => {
      g.visible = g.msgs.filter(m => Labels.parseOrder(m.body).length && (!m.printed_at || (showDone && new Date(m.created_at).getTime() > cutoff)));
      g.pending = g.visible.some(m => !m.printed_at);
    });
    return out.filter(g => g.visible.length && !hidden.has(g.key));
  }
  function pendingCount() { return groups().filter(g => g.pending).length; }

  function syncState(g) {
    const key = 'prep_' + g.key;
    const st = Store.lsGet(key, null) || { tpl: lastTpl(), rows: [] };
    const vis = new Map(g.visible.map(m => [m.id, m]));
    const rows = [];
    g.visible.forEach(m => {
      const sig = msgSig(m);
      const have = st.rows.filter(r => r.mid === m.id && r.sig === sig);
      if (have.length) rows.push(...have);
      else Labels.parseOrder(m.body).forEach((it, i) => rows.push({ rk: m.id + ':' + i + ':' + sig.length, mid: m.id, sig, raw: it.raw, text: Store.lookup(it.raw) || it.raw.toUpperCase(), count: it.count }));
    });
    st.rows.filter(r => !r.mid).forEach(r => rows.push(r));
    st.rows = rows.filter(r => !r.mid || vis.has(r.mid));
    if (!Store.template(st.tpl)) st.tpl = lastTpl();
    st._key = key;
    return st;
  }

  function refresh() {
    if (!inner) return;
    fillTargets();
    const list = groups();
    const want = [{ key: 'bar', node: bar }, { key: 'extra', g: null }].concat(list.map(g => ({ key: g.key, g })));
    const keys = new Set(want.map(w => w.key));
    for (const k of [...cards.keys()]) if (!keys.has(k)) cards.delete(k);
    const desired = [], focusFix = [];
    want.forEach(w => {
      if (w.node) { desired.push(w.node); return; }
      const sig = w.g ? w.g.visible.map(m => m.id + msgSig(m) + (m.printed_at ? 'p' : '') + Store.reactionsOf(m.id).map(r => r.emoji + r.device_id).join()).join('#') + (Store.device(w.g.device_id) || {}).avatar_path : 'extra';
      let c = cards.get(w.key);
      if (!c || c.sig !== sig) {
        const focus = captureFocus(c && c.node);
        c = Object.assign({ sig }, makeCard(w.g)); cards.set(w.key, c);
        if (focus) focusFix.push([c.node, focus]);
      }
      desired.push(c.node);
    });
    if (!list.length) desired.push(emptyEl);
    toggleBtn.textContent = showDone ? t('hideDone') : t('showDone');
    desired.push(toggleBtn);
    Chat.reconcile(inner, desired);
    focusFix.forEach(([n, f]) => restoreFocus(n, f));
    // أسطر محددة لم تعد موجودة
    const live = new Set(); cards.forEach(c => c.state.rows.forEach(r => live.add(r.rk)));
    [...picked].forEach(k => { if (!live.has(k)) picked.delete(k); });
    paintSelection();
  }
  function captureFocus(node) {
    const a = document.activeElement;
    if (!node || !a || !node.contains(a) || !a.dataset.rk) return null;
    return { rk: a.dataset.rk, s: a.selectionStart, e: a.selectionEnd };
  }
  function restoreFocus(node, f) {
    const i = node.querySelector('input[data-rk="' + CSS.escape(f.rk) + '"]');
    if (i) { i.focus(); try { i.setSelectionRange(f.s, f.e); } catch (e) { } }
  }
  function fillTargets() {
    const auto = Printer.resolveAuto();
    const items = [{ value: 'auto', label: t('auto') + (auto ? ' — ' + auto.label : '') }].concat(Printer.targets());
    const sig = items.map(o => o.value + o.label).join('|');
    if (sel._sig === sig) return;
    sel._sig = sig;
    const cur = Store.lsGet('prepTarget', 'auto');
    sel.innerHTML = '';
    items.forEach(o => sel.appendChild(el('option', { value: o.value, text: o.label })));
    sel.value = items.some(o => o.value === cur) ? cur : 'auto';
  }

  function reactsMini(mid) {
    const rs = Store.reactionsOf(mid);
    if (!rs.length) return null;
    const g = new Map();
    rs.forEach(r => { const e = r.emoji === 'print' ? '❤️' : r.emoji; g.set(e, (g.get(e) || []).concat(r.device_id)); });
    const box = el('span', { style: 'display:inline-flex;gap:4px' });
    g.forEach((devs, e) => {
      const chip = el('span', { class: 'react' }, [el('span', { text: e })]);
      const avs = el('span', { class: 'avs' });
      [...new Set(devs)].slice(0, 3).forEach(id => avs.appendChild(App.avatar(Store.device(id) || { id, name: '?' }, 's18')));
      chip.appendChild(avs); box.appendChild(chip);
    });
    return box;
  }

  // ---------- التحديد ----------
  function enterSel() { if (!selecting) { selecting = true; root.classList.add('selecting'); } }
  function exitSel() { selecting = false; picked.clear(); root.classList.remove('selecting'); paintSelection(); }
  function toggleRow(rk) { picked.has(rk) ? picked.delete(rk) : picked.add(rk); if (picked.size) enterSel(); paintSelection(); }
  function toggleCard(c) {
    const rks = c.state.rows.map(r => r.rk);
    const all = rks.length && rks.every(k => picked.has(k));
    rks.forEach(k => all ? picked.delete(k) : picked.add(k));
    if (picked.size) enterSel(); paintSelection();
  }
  function selectAll() { cards.forEach(c => { if (c.g === null && !c.state.rows.some(r => r.text.trim())) return; c.state.rows.forEach(r => picked.add(r.rk)); }); enterSel(); paintSelection(); }
  function selectedLabels() {
    let n = 0;
    cards.forEach(c => c.state.rows.forEach(r => { if (picked.has(r.rk) && r.text.trim()) n += r.count; }));
    return n;
  }
  function paintSelection() {
    if (!root) return;
    if (selecting && !picked.size) { selecting = false; root.classList.remove('selecting'); }
    cards.forEach(c => {
      const rks = c.state.rows.map(r => r.rk);
      const n = rks.filter(k => picked.has(k)).length;
      c.ck.className = 'ck' + (n && n === rks.length ? ' on' : n ? ' part' : '');
      c.node.classList.toggle('picked', n > 0);
      c.rowCks.forEach(([rk, ck, rowEl]) => { const on = picked.has(rk); ck.className = 'ck' + (on ? ' on' : ''); rowEl.classList.toggle('picked', on); });
    });
    selBar.hidden = !selecting;
    selBtn.textContent = t('printSelected', { n: selectedLabels() });
    if (App.tab === 'prep') {
      if (selecting) App.setHeader({ tab: 'prep', lead: 'x', onLead: exitSel, title: t('selectedN', { n: picked.size }), actions: [{ text: t('selectAll'), onclick: selectAll }] });
      else App.setHeader(null);
    }
  }
  // ضغط مطول على عنصر (لمس أو فأرة)
  function longPress(target, fn) {
    let tm = null, x0 = 0, y0 = 0, fired = false;
    const skip = e => e.target.closest('input,button,select,.stepper,canvas.no');
    target.addEventListener('pointerdown', e => {
      if (skip(e) || (e.pointerType === 'mouse' && e.button !== 0)) return;
      x0 = e.clientX; y0 = e.clientY; fired = false;
      tm = setTimeout(() => { tm = null; fired = true; if (navigator.vibrate) navigator.vibrate(12); fn(); }, 450);
    });
    const cancel = e => { if (tm && (!e || e.type !== 'pointermove' || Math.hypot(e.clientX - x0, e.clientY - y0) > 10)) { clearTimeout(tm); tm = null; } };
    target.addEventListener('pointermove', cancel);
    target.addEventListener('pointerup', () => cancel());
    target.addEventListener('pointercancel', () => cancel());
    target.addEventListener('pointerleave', () => cancel());
    target.addEventListener('contextmenu', e => { if (fired || tm) e.preventDefault(); });
    target.addEventListener('click', e => { if (fired) { e.preventDefault(); e.stopPropagation(); fired = false; } }, true);
  }

  // ---------- البطاقة ----------
  function makeCard(g) {
    const extra = !g;
    const state = extra ? (Store.lsGet('prep_extra', null) || { tpl: lastTpl(), rows: [{ rk: 'x' + Date.now(), raw: '', text: '', count: 1 }] }) : syncState(g);
    if (!Store.template(state.tpl)) state.tpl = lastTpl();
    const save = () => { const c = Object.assign({}, state); delete c._key; Store.lsSet(extra ? 'prep_extra' : state._key, c); };
    save();
    const allDone = g && !g.pending;
    const card = el('div', { class: 'card' + (allDone ? ' done' : '') });
    const me = { node: card, state, g, save, rowCks: [] };

    const ck = el('button', { class: 'ck', 'aria-label': 'select', onclick: e => { e.stopPropagation(); toggleCard(me); } });
    me.ck = ck;
    const head = el('div', { class: 'card-h' }, [ck]);
    if (extra) head.appendChild(el('span', { class: 'who grow', style: 'color:var(--accent)', text: t('extraLabels') }));
    else {
      const dev = Store.device(g.device_id) || { id: g.device_id, name: g.sender };
      head.appendChild(App.avatar(dev, 's36'));
      const f = g.visible[0], l = g.visible[g.visible.length - 1];
      head.appendChild(el('div', { class: 'grow' }, [
        el('div', { class: 'who', style: 'color:' + App.nameColor(dev), text: dev.name || g.sender }),
        el('div', { class: 'when', text: App.hhmm(f.created_at) + (l !== f ? ' – ' + App.hhmm(l.created_at) : '') + ' · ' + g.visible.length })
      ]));
      if (g.pending) head.appendChild(el('button', { class: 'icon-btn', title: t('dismiss'), html: icon('x'), onclick: () => { hidden.add(g.key); Store.lsSet('prep_hidden', [...hidden].slice(-300)); refresh(); } }));
    }
    head.addEventListener('click', e => { if (selecting && !e.target.closest('button')) toggleCard(me); });
    longPress(head, () => { enterSel(); const rks = state.rows.map(r => r.rk); if (!rks.every(k => picked.has(k))) toggleCard(me); });
    card.appendChild(head);

    const chips = el('div', { class: 'chips' });
    const rowsEls = [];
    function drawChips() {
      chips.innerHTML = '';
      Store.activeTemplates().forEach(tp => chips.appendChild(el('button', {
        class: tp.id === state.tpl ? 'on' : '', text: tp.name,
        onclick: () => { state.tpl = tp.id; Store.lsSet('lastTpl', tp.id); save(); drawChips(); rowsEls.forEach(r => r.draw()); }
      })));
    }
    drawChips();
    card.appendChild(chips);

    const rowsBox = el('div', { class: 'rows' });
    const execBtn = el('button', { class: 'btn primary exec' });
    function updateTotal() {
      const n = state.rows.reduce((a, r) => a + (r.text.trim() ? r.count : 0), 0);
      execBtn.textContent = (allDone ? t('reprint') : t('execute')) + ' (' + n + ')';
      if (selecting) paintSelection();
    }
    function addRow(r) {
      const cv = el('canvas', { width: 186, height: 126 });
      const inp = el('input', { class: 'name', value: r.text, autocomplete: 'off', spellcheck: 'false', autocapitalize: 'characters', 'data-rk': r.rk, placeholder: t('namePh') });
      const cnt = el('span', { text: String(r.count) });
      let tmr = null, before = r.text;
      const draw = () => { const tp = Store.template(state.tpl); if (tp) Labels.render(tp.data, r.text, { canvas: cv }); };
      inp.addEventListener('input', () => { r.text = inp.value.toUpperCase(); save(); updateTotal(); clearTimeout(tmr); tmr = setTimeout(draw, 120); });
      inp.addEventListener('change', () => { if (r.text.trim() && r.text !== before) { Store.replaceName(r.raw || before, before, r.text); before = r.text; } });
      Suggest.attach(inp, { mode: 'field', onPick: v => { if (v !== before) { Store.replaceName(r.raw || before, before, v); before = v; } } });
      const mid = el('div', { class: 'mid' }, [inp]);
      const m = r.mid ? Store.messages.get(r.mid) : null;
      if (m) {
        const it = Labels.parseOrder(m.body).find(x => x.raw === r.raw);
        const info = el('div', { class: 'rinfo' }, [el('span', { text: it && it.qty != null ? r.raw + '×' + it.qty : r.raw })]);
        if (m.edited_at) info.appendChild(el('span', { class: 'ed', text: '✎ ' + t('edited') }));
        const rm = reactsMini(m.id); if (rm) info.appendChild(rm);
        mid.appendChild(info);
      }
      const rowEl = el('div', { class: 'row' + (r.count ? '' : ' zero') });
      const rck = el('button', { class: 'ck', 'aria-label': 'select', onclick: e => { e.stopPropagation(); toggleRow(r.rk); } });
      me.rowCks.push([r.rk, rck, rowEl]);
      const step = d => { r.count = Math.max(0, Math.min(999, r.count + d)); cnt.textContent = r.count; rowEl.classList.toggle('zero', !r.count); save(); updateTotal(); };
      [rck, cv, mid,
        el('div', { class: 'stepper' }, [el('button', { html: icon('minus'), onclick: () => step(-1) }), cnt, el('button', { html: icon('plus'), onclick: () => step(1) })]),
        el('button', { class: 'x', html: icon('x'), onclick: () => { const i = state.rows.indexOf(r); if (i >= 0) state.rows.splice(i, 1); picked.delete(r.rk); rowEl.remove(); save(); updateTotal(); paintSelection(); } })
      ].forEach(x => rowEl.appendChild(x));
      rowEl.addEventListener('click', e => { if (selecting && !e.target.closest('input,button,.stepper')) toggleRow(r.rk); });
      longPress(rowEl, () => { enterSel(); if (!picked.has(r.rk)) toggleRow(r.rk); });
      rowsBox.appendChild(rowEl);
      const o = { draw, inp }; rowsEls.push(o);
      requestAnimationFrame(draw);
      return o;
    }
    state.rows.forEach(addRow);
    card.appendChild(rowsBox);

    const add = el('button', { class: 'add', html: icon('plus'), onclick: () => {
      const r = { rk: 'x' + Date.now(), raw: '', text: '', count: 1 }; state.rows.push(r); save(); const o = addRow(r); o.inp.focus(); updateTotal(); paintSelection();
    } }, [t('addLabel')]);
    execBtn.addEventListener('click', () => execute(me, execBtn));
    card.appendChild(el('div', { class: 'card-f' }, [add, execBtn]));
    updateTotal();
    return me;
  }

  // يطبع أسطراً من بطاقة واحدة (كلها أو المحددة فقط)
  async function printCard(me, onlyPicked) {
    const st = me.state;
    const use = st.rows.filter(r => r.text.trim() && r.count > 0 && (!onlyPicked || picked.has(r.rk)));
    if (!use.length) return null;
    const labels = use.map(r => ({ text: r.text.trim().toUpperCase(), copies: r.count }));
    const mids = [...new Set(use.map(r => r.mid).filter(Boolean))];
    Store.learn(use.filter(r => r.raw && !Store.lookup(r.raw)).map(r => ({ raw: r.raw, value: r.text.trim().toUpperCase() })));
    Store.lsSet('lastTpl', st.tpl);
    const res = await Printer.execute(sel.value, st.tpl, labels, mids);
    // إزالة ما طُبع من البطاقة
    if (!me.g) {
      st.rows = st.rows.filter(r => !use.includes(r));
      if (!st.rows.length) st.rows.push({ rk: 'x' + Date.now(), raw: '', text: '', count: 1 });
      me.save();
    } else { st.rows = st.rows.filter(r => !(r.mid && mids.includes(r.mid)) && !use.includes(r)); me.save(); }
    me.sig = 'reset';
    return res;
  }
  function report(results) {
    const n = results.reduce((a, r) => a + (r ? r.n : 0), 0);
    const remote = results.find(r => r && !r.done);
    if (remote) App.toast(remote.online ? t('sentToStation', { s: remote.station.name }) : t('stationOffline'), remote.online ? '' : 'err', remote.online ? 2600 : 6000);
    else App.toast(t('done') + ' (' + n + ')', 'ok');
  }

  let busy = false;
  async function execute(me, btn) {
    if (busy) return;
    busy = true;
    const old = btn.textContent;
    btn.disabled = true; btn.textContent = t('executing');
    try {
      const r = await printCard(me, false);
      if (r) report([r]);
      refresh();
    } catch (e) {
      App.toast(t('failed') + ': ' + (e.message || e), 'err', 7000);
    } finally {
      busy = false; btn.disabled = false;
      if (btn.isConnected && btn.textContent === t('executing')) btn.textContent = old;
    }
  }

  // طباعة المحدد: كل بطاقة بقالبها، الأقدم أولاً، ثم الإضافية
  async function printSelected() {
    if (busy || !picked.size) return;
    busy = true; selBtn.disabled = true; selBtn.textContent = t('executing');
    const results = [];
    try {
      const list = [...cards.values()].filter(c => c.g).concat([...cards.values()].filter(c => !c.g));
      for (const c of list) {
        if (!c.state.rows.some(r => picked.has(r.rk))) continue;
        results.push(await printCard(c, true));
      }
      report(results);
      exitSel();
      refresh();
    } catch (e) {
      App.toast(t('failed') + ': ' + (e.message || e), 'err', 7000);
      refresh();
    } finally { busy = false; selBtn.disabled = false; paintSelection(); }
  }

  let rt = null;
  const soon = () => { clearTimeout(rt); rt = setTimeout(() => { if (inner) refresh(); }, 60); };
  Store.bus.on('messages', soon);
  Store.bus.on('reactions', soon);
  Store.bus.on('templates', () => { if (inner) { cards.forEach(c => c.node.remove()); cards.clear(); refresh(); } });
  Store.bus.on('devices', () => { if (sel) fillTargets(); soon(); });
  Store.bus.on('job', j => {
    if (j.status === 'done') App.toast(t('done') + ' — ' + ((Store.device(j.station_id) || {}).name || ''), 'ok');
    else if (j.status === 'error') App.toast(t('failed') + ': ' + (j.error || ''), 'err', 7000);
  });
  App.onBack(() => { if (App.tab === 'prep' && selecting) { exitSel(); return true; } return false; });
  document.addEventListener('keydown', e => { if (e.key === 'Escape' && selecting && App.tab === 'prep') { e.stopPropagation(); exitSel(); } }, true);

  window.Prep = { build, refresh, pendingCount, get selecting() { return selecting; }, paint: paintSelection };
})();
