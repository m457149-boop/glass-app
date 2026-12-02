/* محرر القوالب: معاينة كبيرة + صناديق تُسحب وتُكبّر باليد + خصائص كل سطر */
(function () {
  const { el, icon } = App;
  const S = 12; // بكسل لكل مم في المعاينة

  function open(tpl, isNew, onDone) {
    tpl = JSON.parse(JSON.stringify(tpl));
    tpl.data = Labels.normalize(tpl.data);
    const d = tpl.data;
    let active = 0;
    App.modal((box, close) => {
      const done = () => { close(); if (onDone) onDone(); };
      box.appendChild(el('div', { class: 'modal-h' }, [el('b', { text: isNew ? t('newTemplate') : t('editTemplate') }), el('button', { class: 'icon-btn', html: icon('x'), onclick: close })]));

      // ---------- المعاينة مع الصناديق ----------
      const cv = el('canvas', { class: 'ed-canvas' });
      const stage = el('div', { class: 'ed-stage' }, [cv]);
      const sample = el('input', { value: 'SAM A17/M17', class: 'ltr', style: 'font-weight:700' });
      const redraw = () => {
        Labels.render(d, sample.value.toUpperCase(), { canvas: cv, scale: S, mono: false });
        cv.style.width = d.w * S + 'px'; cv.style.height = d.h * S + 'px';
        stage.style.width = d.w * S + 'px'; stage.style.height = d.h * S + 'px';
        drawBoxes();
      };
      sample.addEventListener('input', redraw);

      function drawBoxes() {
        stage.querySelectorAll('.ed-box').forEach(b => b.remove());
        d.lines.forEach((ln, i) => {
          const b = el('div', { class: 'ed-box' + (i === active ? ' on' : ''), style: 'left:' + ln.x * S + 'px;top:' + ln.y * S + 'px;width:' + ln.w * S + 'px;height:' + ln.h * S + 'px' }, [el('i', { class: 'h' })]);
          b.addEventListener('pointerdown', e => startDrag(e, i, e.target.classList.contains('h') ? 'size' : 'move'));
          stage.appendChild(b);
        });
      }
      function startDrag(e, i, mode) {
        e.preventDefault(); e.stopPropagation();
        if (active !== i) { active = i; drawLines(); }
        const ln = d.lines[i], sx = e.clientX, sy = e.clientY, o = { x: ln.x, y: ln.y, w: ln.w, h: ln.h };
        const r1 = v => Math.round(v * 10) / 10;
        const mv = ev => {
          const dx = (ev.clientX - sx) / S, dy = (ev.clientY - sy) / S;
          if (mode === 'move') { ln.x = r1(Math.max(-1, Math.min(d.w - 0.5, o.x + dx))); ln.y = r1(Math.max(-1, Math.min(d.h - 0.5, o.y + dy))); }
          else { ln.w = r1(Math.max(0.8, o.w + dx)); ln.h = r1(Math.max(0.8, o.h + dy)); }
          redraw(); syncFields();
        };
        const up = () => { window.removeEventListener('pointermove', mv); window.removeEventListener('pointerup', up); };
        window.addEventListener('pointermove', mv); window.addEventListener('pointerup', up);
        drawBoxes();
      }

      const ed = el('div', { class: 'editor' });
      ed.appendChild(el('div', { class: 'prev' }, [stage]));
      ed.appendChild(el('div', { class: 'muted', style: 'text-align:center;margin:-4px 0 10px', text: t('dragHint') }));

      // ---------- خصائص القالب ----------
      const nameIn = el('input', { value: tpl.name, class: 'ltr' });
      nameIn.addEventListener('input', () => { tpl.name = nameIn.value; });
      const f = k => { const i = el('input', { type: 'number', step: '0.1', value: String(d[k]), inputmode: 'decimal' }); i.addEventListener('input', () => { d[k] = parseFloat(i.value) || 0; redraw(); }); return i; };
      ed.appendChild(el('div', { class: 'grid2' }, [
        el('label', null, [t('tplName'), nameIn]), el('label', null, [t('sample'), sample]),
        el('label', null, [t('width'), f('w')]), el('label', null, [t('height'), f('h')]),
        el('label', null, [t('pageWidth'), f('pageW')]), el('label', null, [t('pageHeight'), f('pageH')])
      ]));

      // ---------- الأسطر ----------
      ed.appendChild(el('div', { class: 'sec-t', text: t('lines'), style: 'padding:6px 2px' }));
      ed.appendChild(el('div', { class: 'muted', style: 'margin:0 2px 8px', text: t('nameHint') }));
      const linesBox = el('div');
      let fields = [];
      function syncFields() {
        fields.forEach(fl => { const v = d.lines[fl.i] && d.lines[fl.i][fl.k]; if (document.activeElement !== fl.inp) fl.inp.value = String(v); });
      }
      function seg(opts, value, onch) {
        const s = el('div', { class: 'seg' });
        opts.forEach(([v, lbl]) => s.appendChild(el('button', { type: 'button', class: v === value ? 'on' : '', html: lbl, onclick: e => { const b = e.currentTarget; onch(v); [...s.children].forEach(c => c.classList.toggle('on', c === b)); } })));
        return s;
      }
      function drawLines() {
        linesBox.innerHTML = ''; fields = [];
        d.lines.forEach((ln, idx) => {
          const txt = el('input', { value: ln.text, class: 'ltr' }); txt.addEventListener('input', () => { ln.text = txt.value; redraw(); });
          txt.addEventListener('focus', () => { if (active !== idx) { active = idx; markActive(); drawBoxes(); } });
          const font = el('select', { onchange: () => { ln.font = font.value; redraw(); } });
          Labels.FONT_NAMES.forEach(n => font.appendChild(el('option', { value: n, text: n })));
          font.value = ln.font;
          const bold = el('input', { type: 'checkbox' }); bold.checked = !!ln.bold; bold.addEventListener('change', () => { ln.bold = bold.checked; redraw(); });
          const num = k => {
            const i = el('input', { type: 'number', step: '0.1', value: String(ln[k]), inputmode: 'decimal' });
            i.addEventListener('input', () => { ln[k] = parseFloat(i.value) || 0; redraw(); });
            fields.push({ i: idx, k, inp: i });
            return el('label', null, [k.toUpperCase(), i]);
          };
          const row = el('div', { class: 'ln' + (idx === active ? ' on' : ''), onclick: () => { if (active !== idx) { active = idx; markActive(); drawBoxes(); } } }, [
            el('div', { class: 'r1' }, [txt, el('button', { class: 'icon-btn', html: icon('trash'), onclick: e => { e.stopPropagation(); d.lines.splice(idx, 1); active = Math.max(0, Math.min(active, d.lines.length - 1)); drawLines(); redraw(); } })]),
            el('div', { class: 'r2' }, [el('label', null, [t('font'), font]), el('label', { class: 'chk' }, [bold, t('bold')])]),
            el('div', { class: 'r4' }, [num('x'), num('y'), num('w'), num('h')]),
            el('div', { class: 'r3' }, [
              seg([['left', '⇤'], ['center', '↔'], ['right', '⇥']], ln.align || 'center', v => { ln.align = v; redraw(); }),
              seg([['shrink', t('fitShrink')], ['stretch', t('fitStretch')]], ln.fit || 'shrink', v => { ln.fit = v; redraw(); })
            ])
          ]);
          linesBox.appendChild(row);
        });
      }
      function markActive() { [...linesBox.children].forEach((c, i) => c.classList.toggle('on', i === active)); }
      drawLines();
      ed.appendChild(linesBox);
      ed.appendChild(el('button', { class: 'btn wide', html: icon('plus'), onclick: () => { d.lines.push(Labels.newLine(d)); active = d.lines.length - 1; drawLines(); redraw(); } }, [t('addLine')]));
      box.appendChild(ed);

      // ---------- حفظ / حذف ----------
      const foot = el('div', { class: 'modal-f' });
      if (!isNew) foot.appendChild(el('button', { class: 'btn danger', html: icon('trash'), onclick: async () => {
        if (Store.activeTemplates().length <= 1) return;
        close();
        if (!(await App.confirmBox(t('delConfirm')))) return;
        tpl.deleted = true; await Store.saveTemplate(tpl).catch(() => App.toast(t('noNet'), 'err')); if (onDone) onDone();
      } }, [t('del')]));
      foot.appendChild(el('button', { class: 'btn primary', text: t('save'), onclick: async () => {
        tpl.name = (tpl.name || '').trim() || 'TEMPLATE';
        try { await Store.saveTemplate(tpl); App.toast(t('saved'), 'ok'); done(); }
        catch (e) { App.toast(t('noNet'), 'err'); }
      } }));
      box.appendChild(foot);
      redraw();
    });
  }

  function blank() {
    const data = { w: 23.2, h: 15.7, pageW: 25.7, pageH: 15.7, lines: [] };
    data.lines.push(Labels.newLine(data));
    data.lines[0].y = 4.2; data.lines[0].h = 5.7; data.lines[0].x = 2.6; data.lines[0].w = 18;
    return { id: Store.uid().slice(0, 12), name: 'NEW', sort: 99, data };
  }
  function duplicate(tp) {
    const x = JSON.parse(JSON.stringify(tp)); x.id = Store.uid().slice(0, 12); x.name = tp.name + ' 2'; x.sort = (tp.sort || 0) + 0.5; return x;
  }

  window.Editor = { open, blank, duplicate };
})();
