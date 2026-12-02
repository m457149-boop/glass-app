/* صفحة المحادثة — مثل تيليجرام: فقاعات، رد، تعديل، تفاعلات، شوهدت، صور، صوت */
(function () {
  const { el, icon } = App;
  const EMOJIS = ['❤️', '👍', '🔥', '😂', '👌', '😮'];
  let root, list, inner, spacer, ta, btnMain, btnAttach, fileIn, recBar, ctxBar, toBottom, lineBox;
  const nodes = new Map();
  let rec = null, mode = null; // mode = {type:'reply'|'edit', m}
  const isDesktopLike = () => Printer.isDesktop || (window.matchMedia && matchMedia('(pointer:fine)').matches && !('ontouchstart' in window));

  function build() {
    root = document.getElementById('view-chat');
    root.innerHTML = '';
    nodes.clear();
    const wall = el('div', { class: 'wall' });
    root.appendChild(wall); Theme.paintWall(wall);
    list = el('div', { class: 'chat-list' });
    inner = el('div', { class: 'chat-inner' });
    spacer = el('div', { class: 'chat-spacer' });
    list.appendChild(inner); list.appendChild(spacer);
    root.appendChild(list);

    ctxBar = el('div', { class: 'ctx-bar', hidden: true });
    ta = el('textarea', { rows: 1, placeholder: t('writeMessage'), enterkeyhint: 'enter' });
    btnAttach = el('button', { class: 'icon-btn', html: icon('clip'), title: t('photo'), onclick: () => fileIn.click() });
    fileIn = el('input', { type: 'file', accept: 'image/*', hidden: true, onchange: onFile });
    recBar = el('div', { class: 'rec', hidden: true });
    lineBox = el('div', { class: 'line' }, [btnAttach, ta, recBar, fileIn]);
    const composer = el('div', { class: 'composer' }, [ctxBar, lineBox]);
    btnMain = el('button', { class: 'round-btn', html: icon('mic'), onclick: onMain });
    const cw = el('div', { class: 'composer-wrap' });
    root.appendChild(cw);
    Suggest.attach(ta, { mode: 'chat', container: cw });
    cw.appendChild(el('div', { class: 'composer-row' }, [composer, btnMain]));
    toBottom = el('button', { class: 'to-bottom', hidden: true, html: icon('down'), onclick: () => { list.scrollTo({ top: list.scrollHeight, behavior: 'smooth' }); } });
    root.appendChild(toBottom);

    ta.addEventListener('input', onInput);
    ta.addEventListener('keydown', e => {
      // الكمبيوتر: Enter يرسل، Shift+Enter أو Ctrl+Enter سطر جديد
      if (e.key === 'Enter' && (e.ctrlKey || e.metaKey) && !e.shiftKey) {
        e.preventDefault();
        const a = ta.selectionStart, b = ta.selectionEnd;
        ta.value = ta.value.slice(0, a) + '\n' + ta.value.slice(b);
        ta.setSelectionRange(a + 1, a + 1); onInput(); return;
      }
      if (e.key === 'Enter' && !e.shiftKey && isDesktopLike()) { e.preventDefault(); sendText(); }
      if (e.key === 'Escape' && mode) setMode(null);
      if (e.key === 'ArrowUp' && !ta.value && isDesktopLike()) { const m = lastMine(); if (m) { e.preventDefault(); setMode({ type: 'edit', m }); } }
    });
    list.addEventListener('scroll', onScroll, { passive: true });
    list.addEventListener('contextmenu', e => { const b = e.target.closest('.bubble'); if (!b) return; e.preventDefault(); showCtx(b, e.clientX, e.clientY); });
    list.addEventListener('dblclick', e => { const b = e.target.closest('.bubble'); if (b && b._msg && b._msg.id) { Store.react(b._msg, '👍'); window.getSelection && window.getSelection().removeAllRanges(); } });
    bindTouch();
    render(true);
  }

  // ---------- اللمس: ضغط مطول + سحب للرد + نقرتان 👍 ----------
  function bindTouch() {
    let lp = null, sx = 0, sy = 0, cur = null, dx = 0, lastTap = 0, swiping = false;
    list.addEventListener('touchstart', e => {
      const msg = e.target.closest('.msg'); const b = e.target.closest('.bubble');
      if (!msg || !b) return;
      cur = msg; sx = e.touches[0].clientX; sy = e.touches[0].clientY; dx = 0; swiping = false;
      lp = setTimeout(() => { lp = null; if (!swiping) showCtx(b, sx, sy); }, 480);
    }, { passive: true });
    list.addEventListener('touchmove', e => {
      if (!cur) return;
      const x = e.touches[0].clientX - sx, y = e.touches[0].clientY - sy;
      if (Math.abs(x) > 8 || Math.abs(y) > 8) { if (lp) { clearTimeout(lp); lp = null; } }
      if (!swiping && Math.abs(x) > 14 && Math.abs(x) > Math.abs(y) * 1.5) swiping = true;
      if (swiping) {
        dx = Math.max(-80, Math.min(80, x));
        cur.style.transition = 'none';
        cur.style.transform = 'translateX(' + dx + 'px)';
        const ic = cur.querySelector('.swipe-ic'); if (ic) ic.style.opacity = Math.min(1, Math.abs(dx) / 60);
      }
    }, { passive: true });
    const end = () => {
      if (lp) { clearTimeout(lp); lp = null; }
      if (!cur) return;
      const m = cur.querySelector('.bubble') && cur.querySelector('.bubble')._msg;
      if (swiping) {
        if (Math.abs(dx) > 55 && m && m.id) { setMode({ type: 'reply', m }); if (navigator.vibrate) navigator.vibrate(12); }
        cur.style.transition = ''; cur.style.transform = '';
        const ic = cur.querySelector('.swipe-ic'); if (ic) ic.style.opacity = 0;
      } else {
        const now = Date.now();
        if (now - lastTap < 300 && m && m.id) { Store.react(m, '👍'); lastTap = 0; } else lastTap = now;
      }
      cur = null; swiping = false;
    };
    list.addEventListener('touchend', end, { passive: true });
    list.addEventListener('touchcancel', end, { passive: true });
  }

  // ---------- الرسائل ----------
  function allMessages() {
    const arr = [...Store.messages.values()].filter(m => !m.deleted);
    const known = new Set(arr.map(m => m.client_id));
    Store.pending.forEach(p => { if (!known.has(p.client_id)) arr.push(Object.assign({ pending: true }, p)); });
    arr.sort((a, b) => (a.created_at < b.created_at ? -1 : a.created_at > b.created_at ? 1 : 0));
    return arr.filter(m => m.kind !== 'system');
  }
  function lastMine() {
    const a = allMessages().filter(m => m.device_id === Store.deviceId && m.kind === 'text' && m.id);
    return a[a.length - 1];
  }
  function snippet(m) {
    if (!m) return '';
    if (m.kind === 'image') return '🖼 ' + t('photo');
    if (m.kind === 'voice') return '🎤 ' + t('voice');
    return (m.body || '').replace(/\s+/g, ' ').slice(0, 80);
  }
  function devOf(m) { return Store.device(m.device_id) || { id: m.device_id, name: m.sender }; }

  // التفاعلات: ❤️ الطباعة + اليدوية، مع صور من تفاعل
  function reactSig(m) { return Store.reactionsOf(m.id).map(r => r.emoji + r.device_id).sort().join(','); }
  function reactsEl(m) {
    const rs = Store.reactionsOf(m.id);
    if (!rs.length) return null;
    const groups = new Map();
    rs.forEach(r => {
      const e = r.emoji === 'print' ? '❤️' : r.emoji;
      const g = groups.get(e) || { e, devs: [], me: false };
      if (!g.devs.includes(r.device_id)) g.devs.push(r.device_id);
      if (r.device_id === Store.deviceId && r.emoji !== 'print') g.me = true;
      groups.set(e, g);
    });
    const box = el('div', { class: 'reacts' });
    groups.forEach(g => {
      const chip = el('button', { class: 'react' + (g.me ? ' me' : ''), onclick: ev => { ev.stopPropagation(); Store.react(m, g.e); } }, [el('span', { text: g.e })]);
      if (g.devs.length <= 3) {
        const avs = el('span', { class: 'avs' });
        g.devs.forEach(id => avs.appendChild(App.avatar(Store.device(id) || { id, name: '?' }, 's18')));
        chip.appendChild(avs);
      } else chip.appendChild(el('span', { class: 'n', text: String(g.devs.length) }));
      box.appendChild(chip);
    });
    return box;
  }

  function bubbleFor(m, first, last) {
    const mine = m.device_id === Store.deviceId;
    const dev = devOf(m);
    const wrap = el('div', { class: 'msg' + (mine ? ' out' : '') + (first ? ' first' : '') + (last ? ' last' : '') + (Labels.isSeparator(m.body) && m.kind === 'text' ? ' sep-msg' : '') });
    wrap.dataset.id = m.id || '';
    const slot = el('div', { class: 'av-slot' });
    if (!mine && last) slot.appendChild(App.avatar(dev, 's36'));
    wrap.appendChild(slot);
    const meta = el('span', { class: 'meta' });
    if (m.edited_at) meta.appendChild(el('span', { text: t('edited') + ' ' }));
    meta.appendChild(document.createTextNode(App.hhmm(m.created_at)));
    if (mine) meta.insertAdjacentHTML('beforeend', m.pending ? icon('clock') : Store.isSeen(m) ? '<span class="seen">' + icon('checks') + '</span>' : icon('check'));
    const b = el('div', { class: 'bubble' + (m.kind === 'image' ? ' img-bubble' : '') });
    if (!mine && first) b.appendChild(el('div', { class: 'sender', text: dev.name || m.sender, style: 'color:' + App.nameColor(dev) + (m.kind === 'image' ? ';padding:3px 7px 2px' : '') }));
    if (m.reply_to) {
      const q = Store.messages.get(m.reply_to);
      b.appendChild(el('div', { class: 'quote', onclick: ev => { ev.stopPropagation(); jumpTo(m.reply_to); } }, [
        el('b', { text: q ? (devOf(q).name || q.sender) : '…' }), el('span', { text: q ? (q.deleted ? '—' : snippet(q)) : '…' })]));
    }
    if (m.kind === 'image') {
      const img = el('img', { alt: '' });
      Store.media(m.media_path).then(u => { img.src = u; }).catch(() => {});
      img.addEventListener('click', () => openViewer(img.src));
      b.appendChild(img); b.appendChild(meta);
    } else if (m.kind === 'voice') {
      b.appendChild(voiceWidget(m)); b.appendChild(meta);
    } else {
      b.appendChild(el('span', { class: 'body-text', text: m.body || '' }));
      b.appendChild(meta);
    }
    const r = m.id ? reactsEl(m) : null; if (r) b.appendChild(r);
    b._msg = m;
    wrap.appendChild(b);
    wrap.appendChild(el('div', { class: 'swipe-ic', html: icon('reply') }));
    return wrap;
  }

  function voiceWidget(m) {
    const play = el('button', { class: 'play', html: icon('play') });
    const wave = el('div', { class: 'wave' });
    let h = 0; for (const c of String(m.client_id || m.id)) h = (h * 33 + c.charCodeAt(0)) % 9973;
    const bars = [];
    for (let i = 0; i < 28; i++) { h = (h * 73 + 41) % 9973; const ib = el('i', { style: 'height:' + (20 + h % 80) + '%' }); bars.push(ib); wave.appendChild(ib); }
    const fmt = s => { s = Math.max(0, Math.round(s || 0)); return Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0'); };
    const dur = el('span', { class: 'dur', text: fmt(m.duration) });
    let audio = null;
    const prog = p => bars.forEach((b, i) => b.classList.toggle('on', i / bars.length < p));
    play.addEventListener('click', async ev => {
      ev.stopPropagation();
      if (!audio) {
        audio = new Audio();
        audio.addEventListener('timeupdate', () => { const d = isFinite(audio.duration) ? audio.duration : (m.duration || 1); prog(audio.currentTime / d); dur.textContent = fmt(audio.currentTime); });
        audio.addEventListener('ended', () => { play.innerHTML = icon('play'); prog(0); dur.textContent = fmt(m.duration); });
        audio.addEventListener('pause', () => { play.innerHTML = icon('play'); });
        audio.addEventListener('play', () => { play.innerHTML = icon('pause'); });
        try { audio.src = await Store.media(m.media_path); } catch (e) { App.toast(t('noNet'), 'err'); audio = null; return; }
      }
      if (audio.paused) { if (window._playing && window._playing !== audio) window._playing.pause(); window._playing = audio; audio.play().catch(() => {}); }
      else audio.pause();
    });
    return el('div', { class: 'voice' }, [play, wave, dur]);
  }

  function render(forceBottom) {
    if (!inner) return;
    const nearBottom = list.scrollHeight - list.scrollTop - list.clientHeight < 150;
    const msgs = allMessages();
    const order = [];
    let lastDay = null;
    msgs.forEach((m, i) => {
      const day = new Date(m.created_at).toDateString();
      if (day !== lastDay) {
        lastDay = day;
        const k = 'day:' + day;
        order.push(reuse(k, k + I18N.lang, () => el('div', { class: 'day', text: App.dayLabel(m.created_at) })));
      }
      const prev = msgs[i - 1], next = msgs[i + 1];
      const same = (a, b2) => a && b2 && a.device_id === b2.device_id && new Date(a.created_at).toDateString() === new Date(b2.created_at).toDateString() && Math.abs(new Date(a.created_at) - new Date(b2.created_at)) < 600000;
      const first = !same(prev, m), last = !same(m, next);
      const k = 'm:' + (m.client_id || m.id);
      const dev = devOf(m);
      const q = m.reply_to ? Store.messages.get(m.reply_to) : null;
      const sig = [k, first, last, !!m.pending, m.id && m.device_id === Store.deviceId ? Store.isSeen(m) : '', m.edited_at || '', m.body, m.id ? reactSig(m) : '', dev.avatar_path || '', dev.name, q ? q.body + q.deleted : '', I18N.lang].join('|');
      order.push(reuse(k, sig, () => bubbleFor(m, first, last)));
    });
    const keys = new Set(order.map(o => o.k));
    for (const k of [...nodes.keys()]) if (!keys.has(k)) nodes.delete(k);
    reconcile(inner, order.map(o => o.node));
    if (forceBottom || nearBottom) list.scrollTop = list.scrollHeight;
    onScroll();
  }
  function reuse(k, sig, make) {
    const c = nodes.get(k);
    if (c && c.sig === sig) return { k, node: c.node };
    const node = make();
    nodes.set(k, { sig, node });
    return { k, node };
  }
  // ترتيب العقد دون إعادة إنشائها (لا يتوقف الصوت ولا تُعاد الصور)
  function reconcile(parent, desired) {
    const set = new Set(desired);
    [...parent.children].forEach(ch => { if (!set.has(ch)) ch.remove(); });
    let ref = parent.firstChild;
    desired.forEach(n => { if (n === ref) ref = ref.nextSibling; else parent.insertBefore(n, ref); });
  }
  function onScroll() {
    const far = list.scrollHeight - list.scrollTop - list.clientHeight > 300;
    toBottom.hidden = !far;
    if (!far && App.tab === 'chat' && !document.hidden) Store.markRead();
  }
  function jumpTo(id) {
    const n = inner.querySelector('.msg[data-id="' + id + '"]');
    if (!n) return;
    n.scrollIntoView({ block: 'center', behavior: 'smooth' });
    n.classList.remove('hl'); void n.offsetWidth; n.classList.add('hl');
  }

  // ---------- القائمة: تفاعلات + رد/نسخ/تعديل/حذف ----------
  function showCtx(b, x, y) {
    const m = b._msg; if (!m) return;
    document.querySelectorAll('.ctx-wrap').forEach(c => c.remove());
    const wrapEl = el('div', { class: 'ctx-wrap' });
    const box = el('div', { class: 'ctx' });
    const close = () => wrapEl.remove();
    if (m.id) {
      const mineR = Store.reactionsOf(m.id).filter(r => r.device_id === Store.deviceId).map(r => r.emoji);
      const em = el('div', { class: 'emojis' });
      EMOJIS.forEach(e => em.appendChild(el('button', { class: mineR.includes(e) ? 'on' : '', text: e, onclick: () => { close(); Store.react(m, e); } })));
      box.appendChild(em);
    }
    const menu = el('div', { class: 'menu' });
    const item = (ic, label, fn, cls) => menu.appendChild(el('button', { class: cls || '', html: icon(ic), onclick: () => { close(); fn(); } }, [label]));
    if (m.id) item('reply', t('reply'), () => setMode({ type: 'reply', m }));
    if (m.kind === 'text') item('copy', t('copy'), () => { try { navigator.clipboard.writeText(m.body || ''); App.toast(t('copied'), 'ok'); } catch (e) { } });
    if (m.kind === 'text') item('edit', t('edit'), () => setMode({ type: 'edit', m }));
    item('trash', t('del'), async () => { if (await App.confirmBox(t('delConfirm'))) Store.deleteMessage(m).catch(() => App.toast(t('noNet'), 'err')); }, 'danger');
    box.appendChild(menu);
    wrapEl.appendChild(box);
    wrapEl.addEventListener('click', e => { if (e.target === wrapEl) close(); });
    document.body.appendChild(wrapEl);
    const r = box.getBoundingClientRect();
    box.style.left = Math.max(8, Math.min(x - r.width / 2, innerWidth - r.width - 8)) + 'px';
    box.style.top = Math.max(8, Math.min(y - 30, innerHeight - r.height - 8)) + 'px';
    if (navigator.vibrate) navigator.vibrate(8);
  }

  function openViewer(src) {
    if (!src) return;
    document.body.appendChild(el('div', { class: 'viewer', onclick: e => e.currentTarget.remove() }, [el('img', { src })]));
  }

  // ---------- الرد والتعديل ----------
  function setMode(md) {
    mode = md;
    ctxBar.innerHTML = '';
    ctxBar.hidden = !md;
    if (md) {
      const dev = devOf(md.m);
      ctxBar.appendChild(el('span', { class: 'ic', html: icon(md.type === 'edit' ? 'edit' : 'reply') }));
      ctxBar.appendChild(el('div', { class: 'q' }, [el('b', { text: md.type === 'edit' ? t('editing') : t('replyingTo', { s: dev.name || md.m.sender }) }), el('span', { text: snippet(md.m) })]));
      ctxBar.appendChild(el('button', { class: 'icon-btn', html: icon('x'), onclick: () => { if (mode && mode.type === 'edit') ta.value = ''; setMode(null); onInput(); } }));
      if (md.type === 'edit') { ta.value = md.m.body || ''; onInput(); }
      ta.focus();
      const end = ta.value.length; ta.setSelectionRange(end, end);
    }
  }

  // ---------- الكتابة والاقتراحات ----------
  function autosize() { ta.style.height = 'auto'; ta.style.height = Math.min(150, ta.scrollHeight) + 'px'; }
  function onInput() { autosize(); btnMain.innerHTML = icon(ta.value.trim() || (mode && mode.type === 'edit') ? 'send' : 'mic'); }
  function sendText() {
    const v = ta.value.trim();
    if (mode && mode.type === 'edit') {
      const m = mode.m; setMode(null); ta.value = ''; onInput();
      if (v) Store.editMessage(m, v).catch(() => App.toast(t('noNet'), 'err'));
      return;
    }
    if (!v) return;
    Store.learn(Labels.parseOrder(v).filter(it => !Store.lookup(it.raw)).map(it => ({ raw: it.raw, value: it.raw.toUpperCase() })));
    Store.sendMessage('text', v, null, mode && mode.type === 'reply' ? { reply_to: mode.m.id } : null);
    setMode(null);
    ta.value = ''; onInput();
    render(true);
    if (isDesktopLike()) ta.focus();
  }

  function onMain() {
    if (rec) return stopRec(true);
    if (ta.value.trim() || (mode && mode.type === 'edit')) return sendText();
    startRec();
  }

  // ---------- الصور ----------
  async function onFile() {
    const f = fileIn.files[0]; fileIn.value = '';
    if (!f) return;
    try {
      const blob = await compress(f, 1280, 0.72);
      await Store.sendMessage('image', null, blob, mode && mode.type === 'reply' ? { reply_to: mode.m.id } : null);
      setMode(null); render(true);
    } catch (e) { App.toast(String(e.message || e), 'err'); }
  }
  function compress(file, max, q, square) {
    return new Promise((res, rej) => {
      const url = URL.createObjectURL(file);
      const img = new Image();
      img.onload = () => {
        const c = document.createElement('canvas');
        if (square) {
          const s = Math.min(img.width, img.height);
          c.width = c.height = max;
          c.getContext('2d').drawImage(img, (img.width - s) / 2, (img.height - s) / 2, s, s, 0, 0, max, max);
        } else {
          const k = Math.min(1, max / Math.max(img.width, img.height));
          c.width = Math.round(img.width * k); c.height = Math.round(img.height * k);
          c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
        }
        URL.revokeObjectURL(url);
        c.toBlob(b => b ? res(b) : rej(new Error('image')), 'image/jpeg', q);
      };
      img.onerror = () => { URL.revokeObjectURL(url); rej(new Error('image')); };
      img.src = url;
    });
  }

  // ---------- الرسائل الصوتية ----------
  async function startRec() {
    if (!navigator.mediaDevices || !window.MediaRecorder) { App.toast(t('micDenied'), 'err'); return; }
    let stream;
    try { stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true } }); }
    catch (e) { App.toast(t('micDenied'), 'err'); return; }
    const types = ['audio/webm;codecs=opus', 'audio/ogg;codecs=opus', 'audio/mp4', 'audio/webm'];
    const mime = types.find(x => MediaRecorder.isTypeSupported && MediaRecorder.isTypeSupported(x)) || '';
    const mr = new MediaRecorder(stream, mime ? { mimeType: mime, audioBitsPerSecond: 24000 } : undefined);
    const chunks = [];
    mr.ondataavailable = e => { if (e.data && e.data.size) chunks.push(e.data); };
    rec = { mr, stream, chunks, t0: Date.now(), send: false };
    mr.onstop = async () => {
      stream.getTracks().forEach(tr => tr.stop());
      const r = rec; rec = null; clearInterval(r.iv);
      recBar.hidden = true; ta.hidden = false; btnAttach.hidden = false; btnMain.innerHTML = icon('mic');
      if (!r.send || !chunks.length) return;
      const dur = Math.round((Date.now() - r.t0) / 1000);
      if (dur < 1) return;
      const blob = new Blob(chunks, { type: (mr.mimeType || 'audio/webm').split(';')[0] });
      await Store.sendMessage('voice', null, blob, Object.assign({ duration: dur }, mode && mode.type === 'reply' ? { reply_to: mode.m.id } : {}));
      setMode(null); render(true);
    };
    mr.start(500);
    ta.hidden = true; btnAttach.hidden = true; recBar.hidden = false; recBar.innerHTML = '';
    const tm = el('span', { text: '0:00' });
    recBar.appendChild(el('button', { class: 'icon-btn', html: icon('trash'), onclick: () => stopRec(false) }));
    recBar.appendChild(el('span', { class: 'dot' }));
    recBar.appendChild(tm);
    recBar.appendChild(el('span', { style: 'color:var(--muted);font-weight:400', text: t('recording') }));
    btnMain.innerHTML = icon('send');
    rec.iv = setInterval(() => {
      const s = Math.round((Date.now() - rec.t0) / 1000);
      tm.textContent = Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0');
      if (s >= 180) stopRec(true);
    }, 500);
  }
  function stopRec(send) { if (!rec) return; rec.send = send; try { rec.mr.stop(); } catch (e) { } }

  Store.bus.on('messages', ev => { if (inner) render(ev && ev.mine); });
  Store.bus.on('reactions', () => { if (inner) render(false); });
  Store.bus.on('devices', () => { if (inner) render(false); });
  document.addEventListener('visibilitychange', () => { if (!document.hidden && list) onScroll(); });
  App.onBack(() => { if (mode) { if (mode.type === 'edit') ta.value = ''; setMode(null); onInput(); return true; } return false; });

  window.Chat = { reconcile, build, render, compress, repaint() { const w = root && root.querySelector('.wall'); if (w) Theme.paintWall(w); }, shown() { onScroll(); } };
})();
