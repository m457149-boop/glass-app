/* صفحة الطباعة: اطبع ما تريد — لكل سطر قالبه، معاينة كبيرة، إعادة آخر طباعة */
(function () {
  const { el, icon } = App;
  let root, inner, prevCv, prevName, chipsBox, rowsBox, sel, printBtn, redoBtn, state, active = null;

  function blankRow(tpl) { return { rk: 'p' + Date.now() + Math.random().toString(36).slice(2, 6), tpl: tpl || state.tpl, text: '', count: 1 }; }
  function load() {
    const ts = Store.activeTemplates();
    state = Store.lsGet('print_page', null) || { tpl: (ts[0] || {}).id, rows: [] };
    if (!Store.template(state.tpl)) state.tpl = (ts[0] || {}).id;
    if (!state.rows.length) state.rows.push(blankRow());
  }
  const save = () => Store.lsSet('print_page', state);

  function build() {
    root = document.getElementById('view-print');
    root.innerHTML = '';
    load();
    const scroll = el('div', { class: 'page-scroll' });
    inner = el('div', { class: 'page-inner' });
    scroll.appendChild(inner); root.appendChild(scroll);

    // المعاينة الكبيرة + القوالب
    prevCv = el('canvas', { class: 'big-prev' });
    prevName = el('div', { class: 'prev-name' });
    chipsBox = el('div', { class: 'chips wrap' });
    inner.appendChild(el('div', { class: 'card' }, [
      el('div', { class: 'big-prev-wrap' }, [prevCv]), prevName, chipsBox]));

    // الأسطر
    rowsBox = el('div', { class: 'rows' });
    inner.appendChild(el('div', { class: 'card' }, [rowsBox,
      el('div', { class: 'card-f' }, [el('button', { class: 'add', html: icon('plus'), onclick: () => { const r = blankRow(active ? active.tpl : state.tpl); state.rows.push(r); save(); drawRows(); focusRow(r); } }, [t('addRow')]), el('span')])]));

    // الطابعة + زر الطباعة
    sel = el('select', { onchange: () => Store.lsSet('prepTarget', sel.value) });
    inner.appendChild(el('div', { class: 'prep-bar' }, [el('span', { class: 'lbl', text: t('printer') }), sel]));
    printBtn = el('button', { class: 'btn primary wide big-btn', onclick: doPrint });
    redoBtn = el('button', { class: 'link', text: t('redoLast'), onclick: redo });
    inner.appendChild(printBtn);
    inner.appendChild(redoBtn);
    drawChips(); drawRows(); fillTargets(); total();
  }

  function drawChips() {
    chipsBox.innerHTML = '';
    const cur = active ? active.tpl : state.tpl;
    Store.activeTemplates().forEach(tp => {
      const b = el('button', { class: tp.id === cur ? 'on' : '', text: tp.name, onclick: () => {
        if (active) active.tpl = tp.id;
        state.tpl = tp.id; save(); drawChips(); drawRows(true); preview();
      } });
      chipsBox.appendChild(b);
    });
    chipsBox.appendChild(el('button', { class: 'ghost', html: icon('edit'), title: t('editTemplate'), onclick: () => { const tp = Store.template(cur); if (tp) Editor.open(tp, false, () => { drawChips(); preview(); drawRows(true); }); } }));
    chipsBox.appendChild(el('button', { class: 'ghost', html: icon('plus'), onclick: () => Editor.open(Editor.blank(), true, () => { drawChips(); }) }, [t('newTplShort')]));
  }

  function preview() {
    const r = active || state.rows[0];
    const tp = Store.template(r ? r.tpl : state.tpl);
    if (!tp) return;
    Labels.render(tp.data, r && r.text ? r.text : 'SAM A12', { canvas: prevCv, scale: 14 });
    prevName.textContent = tp.name;
  }

  function drawRows(keepFocus) {
    const f = keepFocus && document.activeElement && document.activeElement.dataset.rk;
    rowsBox.innerHTML = '';
    state.rows.forEach(r => {
      if (!Store.template(r.tpl)) r.tpl = state.tpl;
      const tp = Store.template(r.tpl);
      const cv = el('canvas', { width: 186, height: 126 });
      const tplBtn = el('button', { class: 'tpl-pill', text: tp ? tp.name : '?', onclick: e => pickTpl(e, r) });
      const inp = el('input', { class: 'name', value: r.text, autocomplete: 'off', spellcheck: 'false', autocapitalize: 'characters', 'data-rk': r.rk, placeholder: t('namePh') });
      let before = r.text, tmr = null;
      const draw = () => { const p = Store.template(r.tpl); if (p) Labels.render(p.data, r.text, { canvas: cv }); };
      inp.addEventListener('input', () => { r.text = inp.value.toUpperCase(); save(); total(); clearTimeout(tmr); tmr = setTimeout(() => { draw(); if (active === r) preview(); }, 100); });
      inp.addEventListener('focus', () => { setActive(r); });
      inp.addEventListener('change', () => { if (r.text.trim() && r.text !== before) { Store.replaceName(before, before, r.text); before = r.text; } });
      Suggest.attach(inp, { mode: 'field', onPick: v => { if (v !== before) { Store.replaceName(before, before, v); before = v; } } });
      inp.addEventListener('keydown', e => { if (e.key === 'Enter' && !e.defaultPrevented) { e.preventDefault(); const nr = blankRow(r.tpl); state.rows.splice(state.rows.indexOf(r) + 1, 0, nr); save(); drawRows(); focusRow(nr); } });
      const cnt = el('span', { text: String(r.count) });
      const step = d => { r.count = Math.max(1, Math.min(999, r.count + d)); cnt.textContent = r.count; save(); total(); };
      const row = el('div', { class: 'row' + (active === r ? ' active' : '') }, [cv,
        el('div', { class: 'mid' }, [inp, el('div', { class: 'rinfo' }, [tplBtn])]),
        el('div', { class: 'stepper' }, [el('button', { html: icon('minus'), onclick: () => step(-1) }), cnt, el('button', { html: icon('plus'), onclick: () => step(1) })]),
        el('button', { class: 'x', html: icon('x'), onclick: () => { state.rows.splice(state.rows.indexOf(r), 1); if (!state.rows.length) state.rows.push(blankRow()); if (active === r) active = null; save(); drawRows(); total(); preview(); } })]);
      row.addEventListener('click', e => { if (!e.target.closest('button,input')) setActive(r); });
      rowsBox.appendChild(row);
      requestAnimationFrame(draw);
    });
    if (f) { const i = rowsBox.querySelector('input[data-rk="' + CSS.escape(f) + '"]'); if (i) i.focus(); }
    preview();
  }
  function setActive(r) {
    if (active === r) return;
    active = r;
    [...rowsBox.children].forEach((c, i) => c.classList.toggle('active', state.rows[i] === r));
    drawChips(); preview();
  }
  function focusRow(r) { const i = rowsBox.querySelector('input[data-rk="' + CSS.escape(r.rk) + '"]'); if (i) i.focus(); }

  function pickTpl(e, r) {
    e.stopPropagation();
    document.querySelectorAll('.ctx-wrap').forEach(c => c.remove());
    const wrap = el('div', { class: 'ctx-wrap' });
    const menu = el('div', { class: 'menu' });
    Store.activeTemplates().forEach(tp => menu.appendChild(el('button', { class: tp.id === r.tpl ? 'cur' : '', onclick: () => { r.tpl = tp.id; save(); wrap.remove(); drawRows(); setActive(r); preview(); } }, [tp.name])));
    const box = el('div', { class: 'ctx' }, [menu]);
    wrap.appendChild(box);
    wrap.addEventListener('click', ev => { if (ev.target === wrap) wrap.remove(); });
    document.body.appendChild(wrap);
    const b = e.currentTarget.getBoundingClientRect(), rr = box.getBoundingClientRect();
    box.style.left = Math.max(8, Math.min(b.left, innerWidth - rr.width - 8)) + 'px';
    box.style.top = Math.max(8, Math.min(b.bottom + 4, innerHeight - rr.height - 8)) + 'px';
  }

  function total() {
    const n = state.rows.reduce((a, r) => a + (r.text.trim() ? r.count : 0), 0);
    printBtn.textContent = t('printN', { n });
    redoBtn.hidden = !Store.lsGet('print_last', null);
  }
  function fillTargets() {
    const auto = Printer.resolveAuto();
    const items = [{ value: 'auto', label: t('auto') + (auto ? ' — ' + auto.label : '') }].concat(Printer.targets());
    const sig = items.map(o => o.value + o.label).join('|');
    if (sel._sig === sig) return;
    sel._sig = sig; sel.innerHTML = '';
    items.forEach(o => sel.appendChild(el('option', { value: o.value, text: o.label })));
    const cur = Store.lsGet('prepTarget', 'auto');
    sel.value = items.some(o => o.value === cur) ? cur : 'auto';
  }

  // الأسطر المتتالية بنفس القالب = أمر واحد، بالترتيب
  async function run(rows) {
    const use = rows.filter(r => r.text.trim() && r.count > 0);
    if (!use.length) return null;
    const groups = [];
    use.forEach(r => { const g = groups[groups.length - 1]; if (g && g.tpl === r.tpl) g.labels.push({ text: r.text.trim().toUpperCase(), copies: r.count }); else groups.push({ tpl: r.tpl, labels: [{ text: r.text.trim().toUpperCase(), copies: r.count }] }); });
    const res = [];
    for (const g of groups) res.push(await Printer.execute(sel.value, g.tpl, g.labels, []));
    const n = res.reduce((a, r) => a + r.n, 0);
    const remote = res.find(r => !r.done);
    if (remote) App.toast(remote.online ? t('sentToStation', { s: remote.station.name }) : t('stationOffline'), remote.online ? '' : 'err', remote.online ? 2600 : 6000);
    else App.toast(t('done') + ' (' + n + ')', 'ok');
    return res;
  }
  let busy = false;
  async function doPrint() {
    if (busy) return;
    busy = true; printBtn.disabled = true; printBtn.textContent = t('executing');
    try {
      const rows = state.rows.map(r => Object.assign({}, r));
      const res = await run(rows);
      if (res) {
        Store.lsSet('print_last', rows.filter(r => r.text.trim()));
        Store.learn(rows.filter(r => r.text.trim() && !Store.lookup(r.text)).map(r => ({ raw: r.text, value: r.text.trim().toUpperCase() })));
        state.rows = [blankRow(state.tpl)]; active = null; save(); drawRows();
      }
    } catch (e) { App.toast(t('failed') + ': ' + (e.message || e), 'err', 7000); }
    finally { busy = false; printBtn.disabled = false; total(); }
  }
  async function redo() {
    const last = Store.lsGet('print_last', null);
    if (!last || busy) return;
    busy = true;
    try { await run(last); } catch (e) { App.toast(t('failed') + ': ' + (e.message || e), 'err', 7000); }
    finally { busy = false; }
  }

  Store.bus.on('templates', () => { if (inner) { drawChips(); drawRows(true); } });
  Store.bus.on('devices', () => { if (sel) fillTargets(); });

  window.PrintPage = { build, refresh() { if (inner) { fillTargets(); total(); } } };
})();
