/* الاقتراحات: قائمة عمودية مثل تيليجرام
   ⬆️⬇️ للتنقل · Tab يختار دائماً · المسافة و Enter تختار فقط بعد التنقل بالأسهم · نقرة تختار */
(function () {
  const { el } = App;
  const QTY_SPLIT = /[*×]/;

  function attach(input, opt) {
    opt = opt || {};
    const chat = opt.mode === 'chat';
    const list = el('div', { class: 'sugg-list' + (chat ? ' in-chat' : ' floating'), hidden: true, role: 'listbox' });
    list._input = input;
    if (chat) opt.container.appendChild(list); else document.body.appendChild(list);
    let items = [], hi = 0, navigated = false, open = false, picking = false;

    function query() {
      if (!chat) return input.value.trim();
      const ln = line();
      const star = ln.text.search(QTY_SPLIT);
      if (star >= 0 && input.selectionStart > ln.start + star) return '';
      return (star >= 0 ? ln.text.slice(0, star) : ln.text).trim();
    }
    function line() {
      const v = input.value, pos = input.selectionStart;
      const start = v.lastIndexOf('\n', pos - 1) + 1;
      let end = v.indexOf('\n', pos); if (end < 0) end = v.length;
      return { start, end, text: v.slice(start, end) };
    }
    function update() {
      const q = query();
      items = q ? Store.suggest(q, 6).filter(s => s.toUpperCase() !== q.toUpperCase()) : [];
      if (!items.length || document.activeElement !== input) return hide();
      hi = Math.min(hi, items.length - 1); if (!navigated) hi = 0;
      list.innerHTML = '';
      items.forEach((s, i) => {
        const b = el('button', { type: 'button', class: 'sugg-item' + (i === hi ? ' on' : ''), role: 'option' }, [
          el('span', { class: 'sg-ic', text: (s.match(/[A-Z0-9]/) || ['•'])[0] }), el('span', { class: 'sg-t', text: s })]);
        const q2 = q.toUpperCase(), idx = s.toUpperCase().indexOf(q2);
        if (idx >= 0 && q2) { const tEl = b.querySelector('.sg-t'); tEl.textContent = ''; tEl.append(s.slice(0, idx), el('b', { text: s.slice(idx, idx + q2.length) }), s.slice(idx + q2.length)); }
        b.addEventListener('mousedown', e => e.preventDefault());
        b.addEventListener('click', () => pick(i));
        list.appendChild(b);
      });
      if (!chat && !list.isConnected) document.body.appendChild(list);
      list.hidden = false; open = true;
      if (!chat) place();
    }
    function place() {
      const r = input.getBoundingClientRect();
      list.style.left = r.left + 'px'; list.style.width = Math.max(200, r.width) + 'px';
      const below = innerHeight - r.bottom, h = Math.min(items.length * 44 + 8, 280);
      if (below < h + 10 && r.top > h + 10) { list.style.top = ''; list.style.bottom = (innerHeight - r.top + 4) + 'px'; }
      else { list.style.bottom = ''; list.style.top = (r.bottom + 4) + 'px'; }
    }
    function hide() { list.hidden = true; open = false; navigated = false; hi = 0; }
    function move(d) {
      hi = (hi + d + items.length) % items.length; navigated = true;
      [...list.children].forEach((c, i) => c.classList.toggle('on', i === hi));
      const c = list.children[hi]; if (c) c.scrollIntoView({ block: 'nearest' });
    }
    function pick(i) {
      const s = items[i]; if (!s) return;
      if (chat) {
        const ln = line();
        const star = ln.text.search(QTY_SPLIT);
        let qty = '10', sign = '×';
        if (star >= 0) { sign = ln.text[star]; qty = (ln.text.slice(star + 1).match(/\d+/) || ['10'])[0]; }
        const v = input.value;
        const insert = s + sign + qty;
        input.value = v.slice(0, ln.start) + insert + v.slice(ln.end);
        const a = ln.start + s.length + 1;
        input.focus(); input.setSelectionRange(a, a + qty.length); // العدد مظلل: اكتب رقماً ليحل محله
      } else {
        input.value = s;
        input.focus(); input.setSelectionRange(s.length, s.length);
      }
      hide();
      picking = true;
      input.dispatchEvent(new Event('input', { bubbles: true }));
      picking = false;
      hide();
      if (opt.onPick) opt.onPick(s);
    }

    input.addEventListener('keydown', e => {
      if (!open) return;
      if (e.key === 'ArrowDown') { e.preventDefault(); move(1); }
      else if (e.key === 'ArrowUp') { e.preventDefault(); move(-1); }
      else if (e.key === 'Tab') { e.preventDefault(); e.stopImmediatePropagation(); pick(hi); }
      else if ((e.key === ' ' || e.key === 'Enter') && navigated) { e.preventDefault(); e.stopImmediatePropagation(); pick(hi); }
      else if (e.key === 'Escape') { e.preventDefault(); e.stopImmediatePropagation(); hide(); }
    });
    input.addEventListener('input', () => { if (picking) return; navigated = false; update(); });
    input.addEventListener('click', update);
    input.addEventListener('focus', update);
    input.addEventListener('keyup', e => { if (e.key === 'ArrowLeft' || e.key === 'ArrowRight' || e.key === 'Home' || e.key === 'End') update(); });
    input.addEventListener('blur', () => setTimeout(hide, 120));
    window.addEventListener('resize', () => { if (open && !chat) place(); });
    document.addEventListener('scroll', () => { if (open && !chat) place(); }, true);
    return { update, hide, get open() { return open; }, destroy() { list.remove(); } };
  }

  // إزالة القوائم العائمة اليتيمة (عند إعادة بناء البطاقات)
  setInterval(() => {
    document.querySelectorAll('.sugg-list.floating').forEach(l => { if (!l._input || !l._input.isConnected) l.remove(); });
  }, 20000);

  window.Suggest = { attach };
})();
