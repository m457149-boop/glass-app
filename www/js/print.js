/* الطباعة: محلياً (برنامج الويندوز) أو عن بعد (من الهاتف إلى الكمبيوتر) */
(function () {
  const isDesktop = !!(window.native && window.native.platform === 'desktop');
  const isApp = !!window.Capacitor;

  const DEF = { stationOn: true, defaultPrinter: '', offsetX: 0, offsetY: 0, rotate: 0, sizeMode: 'custom', autoStation: '', autostart: true, method: 'vector', darkness: 5, gap: 2, invert: false, speed: 4 };
  function settings() { return Object.assign({}, DEF, Store.lsGet('settings', {})); }
  function saveSettings(patch) { Store.lsSet('settings', Object.assign(settings(), patch)); applyInk(); }
  // درجة السواد 0..10 → سُمك إضافي للحروف + كثافة الطابعة (TSPL)
  function inkOf(dk) { return Math.max(0, (dk - 4) * 0.03); }          // 5 → 0.03 مم
  function densityOf(dk) { return Math.max(0, Math.min(15, Math.round(dk * 1.5))); } // 5 → 8
  function applyInk() { try { Labels.setInk(isDesktop ? inkOf(+settings().darkness) : 0); } catch (e) { } }
  applyInk();

  let localPrinters = [];
  async function loadPrinters() {
    if (!isDesktop) return [];
    try { localPrinters = await window.native.getPrinters(); } catch (e) { localPrinters = []; }
    return localPrinters;
  }
  function localDefaultPrinter() {
    const s = settings();
    if (s.defaultPrinter && localPrinters.some(p => p.name === s.defaultPrinter)) return s.defaultPrinter;
    const x = localPrinters.find(p => /xprinter|xp-|label|tsc|godex|zebra/i.test(p.name));
    if (x) return x.name;
    const d = localPrinters.find(p => p.isDefault);
    return d ? d.name : (localPrinters[0] && localPrinters[0].name) || '';
  }
  function isStation() { return isDesktop && settings().stationOn && localPrinters.length > 0; }

  // صور الملصقات PNG بدقة الطابعة
  function images(tpl, labels) {
    const out = [];
    labels.forEach(l => {
      const n = Math.max(0, parseInt(l.copies, 10) || 0);
      if (!n || !String(l.text || '').trim()) return;
      const cv = Labels.render(tpl.data, String(l.text).trim());
      out.push({ src: cv.toDataURL('image/png'), copies: n });
    });
    return out;
  }

  // الطريقة 1: نص حقيقي (SVG) عبر برنامج التعريف — مثل BarTender
  function svgs(tpl, labels, ink) {
    const out = [];
    labels.forEach(l => {
      const n = Math.max(0, parseInt(l.copies, 10) || 0);
      if (!n || !String(l.text || '').trim()) return;
      out.push({ svg: Labels.toSVG(tpl.data, String(l.text).trim(), { ink }), copies: n });
    });
    return out;
  }
  // الطريقة 2: لغة الطابعة مباشرة (TSPL) — كل نقطة كما هي، بلا تحجيم
  function tspl(tpl, labels, s) {
    const enc = new TextEncoder(), parts = [];
    const d = Labels.normalize(tpl.data);
    const pw = +d.pageW || d.w, ph = +d.pageH || d.h;
    const head = 'SIZE ' + pw + ' mm,' + ph + ' mm\r\nGAP ' + (+s.gap || 0) + ' mm,0 mm\r\nDIRECTION ' + (+s.rotate === 180 ? 0 : 1) + '\r\nREFERENCE 0,0\r\nDENSITY ' + densityOf(+s.darkness) + '\r\nSPEED ' + (+s.speed || 4) + '\r\nSET TEAR ON\r\n';
    parts.push(enc.encode(head));
    let count = 0;
    labels.forEach(l => {
      const n = Math.max(0, parseInt(l.copies, 10) || 0);
      if (!n || !String(l.text || '').trim()) return;
      const b = Labels.toBits(d, String(l.text).trim(), { ink: inkOf(+s.darkness), offsetX: +s.offsetX || 0, offsetY: +s.offsetY || 0, invert: !!s.invert });
      parts.push(enc.encode('CLS\r\nBITMAP 0,0,' + b.wb + ',' + b.h + ',0,'));
      parts.push(b.bits);
      parts.push(enc.encode('\r\nPRINT 1,' + n + '\r\n'));
      count += n;
    });
    const total = parts.reduce((a, p) => a + p.length, 0), all = new Uint8Array(total);
    let o = 0; parts.forEach(p => { all.set(p, o); o += p.length; });
    return { data: all, count };
  }

  async function printLocal(job, forceMethod) {
    const tpl = Store.template(job.template_id);
    const s = settings();
    const method = forceMethod || s.method;
    const printer = job.printer || localDefaultPrinter();
    if (method === 'tspl' && window.native.printRaw) {
      const t = tspl(tpl, job.labels, s);
      if (!t.count) return { ok: true, count: 0 };
      const res = await window.native.printRaw({ printer, data: t.data });
      if (!res || !res.ok) throw new Error((res && res.error) || 'print');
      return { ok: true, count: t.count };
    }
    const list = svgs(tpl, job.labels, inkOf(+s.darkness));
    if (!list.length) return { ok: true, count: 0 };
    const d = Labels.normalize(tpl.data);
    const res = await window.native.print({
      printer, svgs: list,
      w: d.w, h: d.h,
      pageW: +d.pageW || d.w, pageH: +d.pageH || d.h,
      offsetX: +s.offsetX || 0, offsetY: +s.offsetY || 0,
      rotate: +s.rotate || 0, sizeMode: s.sizeMode
    });
    if (!res || !res.ok) throw new Error((res && res.error) || 'print');
    return { ok: true, count: list.reduce((a, b) => a + b.copies, 0) };
  }

  // طباعة من متصفح الكمبيوتر بدون البرنامج (نافذة الطباعة العادية)
  function printBrowser(job) {
    const tpl = Store.template(job.template_id);
    const imgs = images(tpl, job.labels);
    const d = tpl.data;
    const pw = +d.pageW || d.w, ph = +d.pageH || d.h;
    let html = '<!doctype html><html><head><style>@page{size:' + pw + 'mm ' + ph + 'mm;margin:0}html,body{margin:0;padding:0}' +
      '.p{width:' + pw + 'mm;height:' + ph + 'mm;position:relative;overflow:hidden;page-break-after:always;break-after:page}' +
      '.p img{position:absolute;left:' + ((pw - d.w) / 2) + 'mm;top:' + ((ph - d.h) / 2) + 'mm;width:' + d.w + 'mm;height:' + d.h + 'mm;image-rendering:pixelated}</style></head><body>';
    imgs.forEach(im => { for (let i = 0; i < im.copies; i++) html += '<div class="p"><img src="' + im.src + '"></div>'; });
    html += '</body></html>';
    const f = document.createElement('iframe');
    f.style.cssText = 'position:fixed;width:0;height:0;border:0;left:-9999px';
    document.body.appendChild(f);
    f.contentDocument.open(); f.contentDocument.write(html); f.contentDocument.close();
    setTimeout(() => { f.contentWindow.focus(); f.contentWindow.print(); setTimeout(() => f.remove(), 60000); }, 300);
    return { ok: true, count: imgs.reduce((a, b) => a + b.copies, 0) };
  }

  // اختيارات الطابعة في صفحة التجهيز
  function targets() {
    const list = [];
    if (isDesktop && settings().stationOn) {
      localPrinters.forEach(p => list.push({ value: 'local|' + p.name, label: p.name, local: true }));
    }
    const online = new Set(Store.onlineStations().map(s => s.id));
    Store.stations().forEach(s => {
      if (s.id === Store.deviceId) return;
      (s.printers || []).forEach(p => list.push({
        value: s.id + '|' + p, label: s.name + ' · ' + p + (online.has(s.id) ? '' : ' (' + t('offline').replace('…', '') + ')'),
        station: s, online: online.has(s.id)
      }));
    });
    if (!isDesktop && !isApp) list.push({ value: 'browser', label: t('browserPrint') });
    return list;
  }

  function resolveAuto() {
    if (isStation()) return { local: true, printer: localDefaultPrinter(), label: localDefaultPrinter() };
    const s = settings();
    const all = Store.stations().filter(x => x.id !== Store.deviceId);
    const online = Store.onlineStations().filter(x => x.id !== Store.deviceId);
    let st = s.autoStation ? all.find(x => x.id === s.autoStation) : null;
    if (!st) st = online[0] || all[0] || null;
    if (!st) return null;
    const printer = st.default_printer || (st.printers || [])[0];
    return { station: st, printer, label: st.name + ' · ' + printer, online: online.some(o => o.id === st.id) };
  }

  // التنفيذ: target = 'auto' | 'local|name' | 'stationId|name' | 'browser'
  async function execute(target, templateId, labels, messageIds) {
    let dest;
    if (!target || target === 'auto') {
      dest = resolveAuto();
      if (!dest) throw new Error(t('noPrinter'));
    } else if (target === 'browser') {
      dest = { browser: true };
    } else {
      const i = target.indexOf('|');
      const sid = target.slice(0, i), printer = target.slice(i + 1);
      if (sid === 'local') dest = { local: true, printer, label: printer };
      else {
        const st = Store.device(sid);
        dest = { station: st || { id: sid, name: '?' }, printer, label: (st ? st.name : '?') + ' · ' + printer, online: Store.onlineStations().some(o => o.id === sid) };
      }
    }
    const tpl = Store.template(templateId);
    const job = { template_id: tpl.id, labels, printer: dest.printer };
    const n = labels.reduce((a, l) => a + (parseInt(l.copies, 10) || 0), 0);
    if (dest.browser) {
      printBrowser(job);
      await afterPrinted(messageIds, n, tpl.name, t('browserPrint'));
      return { done: true, n };
    }
    if (dest.local) {
      await printLocal(job);
      await afterPrinted(messageIds, n, tpl.name, dest.printer);
      return { done: true, n };
    }
    await Store.createJob(Object.assign(job, { station_id: dest.station.id, message_ids: messageIds || [] }));
    if (messageIds && messageIds.length) await Store.reserve(messageIds, dest.station.name);
    return { done: false, n, station: dest.station, online: dest.online };
  }

  async function afterPrinted(messageIds, n, tplName, printer) {
    // ❤️ على رسائل الطلب في المحادثة
    if (messageIds && messageIds.length) await Store.markPrinted(messageIds, Store.deviceName);
  }

  window.Printer = { inkOf, densityOf, isDesktop, isApp, settings, saveSettings, loadPrinters, get localPrinters() { return localPrinters; }, localDefaultPrinter, isStation, targets, resolveAuto, execute, printLocal, afterPrinted, images };
})();
