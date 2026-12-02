/* محرك الملصقات: كل سطر داخل صندوق (x,y,w,h بالمليمتر) مثل BarTender
   - النص يملأ ارتفاع الصندوق دائماً (تمدد عمودي)
   - العرض: "shrink" يُضغط إذا كان أعرض من الصندوق، "stretch" يُمدّ ليملأ العرض كاملاً */
(function () {
  const DPMM = 8; // 203 dpi = دقة طابعات Xprinter

  const FONTS = {
    'Arial': "Arial, 'Liberation Sans', Roboto, sans-serif",
    'Arial Black': "'Arial Black', 'Arial Bold', sans-serif-black, Arial, sans-serif",
    'Arial Rounded MT Bold': "'Arial Rounded MT Bold', 'Arial Rounded MT', 'Varela Round', Arial, sans-serif",
    'SimSun': "SimSun, NSimSun, 'Songti SC', 'Noto Serif CJK SC', 'Times New Roman', serif",
    'Arial Narrow': "'Arial Narrow', 'Liberation Sans Narrow', sans-serif-condensed, 'Roboto Condensed', Arial, sans-serif"
  };
  const FONT_NAMES = Object.keys(FONTS);

  const BASE = { w: 23.2, h: 15.7, pageW: 25.7, pageH: 15.7 };
  function B(text, font, x, y, w, h, o) { return Object.assign({ text, font, bold: true, x, y, w, h, align: 'center', fit: 'shrink' }, o || {}); }

  // القوالب السبعة: الصناديق مقاسة من ملفاتك الأصلية (بالمليمتر)
  const DEFAULT_TEMPLATES = [
    { id: 'hdplus', name: 'HD+', sort: 1, data: Object.assign({}, BASE, { lines: [
      B('{NAME}', 'Arial Narrow', 1.5, 3.2, 20.2, 5.2), B('BLACK', 'Arial Black', 3.6, 9.9, 16.0, 3.2)] }) },
    { id: 'hdog', name: 'HD OG.', sort: 2, data: Object.assign({}, BASE, { lines: [
      B('HD+', 'Arial Narrow', 1.1, 1.6, 21.0, 3.2, { align: 'left' }), B('{NAME}', 'Arial Narrow', 1.1, 5.5, 21.0, 3.2), B('BLACK 10PCS', 'Arial Narrow', 1.1, 9.4, 21.0, 3.4)] }) },
    { id: 'superglass', name: 'SUPER GLASS', sort: 3, data: Object.assign({}, BASE, { lines: [
      B('SUPER GLASS', 'Arial Narrow', 1.3, 2.0, 20.6, 5.6), B('{NAME}', 'Arial Narrow', 2.1, 10.1, 19.0, 4.2)] }) },
    { id: 'superx', name: 'Super X', sort: 4, data: Object.assign({}, BASE, { lines: [
      B('{NAME}', 'SimSun', 1.1, 2.5, 21.0, 6.7), B('10PCS BLACK', 'SimSun', 2.2, 11.1, 18.8, 2.2)] }) },
    { id: 'bjlm', name: 'BJLM', sort: 5, data: Object.assign({}, BASE, { lines: [
      B('{NAME}', 'Arial Narrow', 2.6, 4.2, 18.0, 5.7)] }) },
    { id: 'model1', name: 'MODEL1', sort: 6, data: Object.assign({}, BASE, { lines: [
      B('FOR {REST}', 'Arial', 3.0, 2.2, 17.2, 3.5), B('{LAST}', 'Arial', 1.7, 7.9, 19.8, 4.9)] }) },
    { id: 'model2', name: 'MODEL2', sort: 7, data: Object.assign({}, BASE, { lines: [
      B('FOR {REST}', 'Arial', 3.1, 2.2, 17.0, 3.7), B('{LAST}', 'Arial', 2.2, 7.9, 18.8, 4.9)] }) }
  ];

  // تحويل القوالب القديمة (ارتفاع نسبي) إلى صناديق
  function normalize(data) {
    if (!data || !Array.isArray(data.lines)) return data;
    if (data.lines.every(l => l.x != null)) return data;
    const pad = +data.pad || 1.2, gap = +data.gap || 0.5;
    const W = data.w - pad * 2, H = data.h - pad * 2;
    const lines = data.lines.filter(l => (l.text || '').trim());
    const tot = lines.reduce((s, l) => s + (+l.h || 1), 0) || 1;
    const usable = H - gap * Math.max(0, lines.length - 1);
    let y = pad;
    const out = [];
    lines.forEach(l => {
      const h = usable * (+l.h || 1) / tot, w = W * (+l.wpct || 100) / 100;
      out.push(B(l.text, l.font, (data.w - w) / 2, y, w, h, { bold: l.bold !== false }));
      y += h + gap;
    });
    return Object.assign({}, data, { lines: out });
  }

  let mctx = null;
  function measureCtx() { if (!mctx) mctx = document.createElement('canvas').getContext('2d'); return mctx; }
  function fontStr(line, px) { return (line.bold ? 'bold ' : '') + px + 'px ' + (FONTS[line.font] || FONTS['Arial']); }

  // {NAME} = الاسم كاملاً، {REST} = كل الكلمات عدا الأخيرة، {LAST} = الكلمة الأخيرة
  function fill(text, name) {
    const n = String(name || '').replace(/\s+/g, ' ').trim();
    const parts = n ? n.split(' ') : [];
    const last = parts.length ? parts[parts.length - 1] : '';
    const rest = parts.slice(0, -1).join(' ');
    return String(text || '').split('{NAME}').join(n).split('{REST}').join(rest).split('{LAST}').join(last).replace(/\s+/g, ' ').trim();
  }

  // يحسب مكان كل سطر (يُستعمل للرسم وللمحرر)
  function layout(data, name) {
    data = normalize(data);
    const c = measureCtx();
    return (data.lines || []).map(l => {
      const text = fill(l.text, name);
      const box = { x: +l.x || 0, y: +l.y || 0, w: Math.max(0.5, +l.w || 1), h: Math.max(0.5, +l.h || 1) };
      if (!text) return { line: l, box, text };
      c.font = fontStr(l, 100);
      const m = c.measureText(text);
      const left = m.actualBoundingBoxLeft || 0, right = m.actualBoundingBoxRight || m.width;
      const asc = m.actualBoundingBoxAscent || 72, desc = m.actualBoundingBoxDescent || 0;
      const nw = Math.max(1, left + right), nh = Math.max(1, asc + desc);
      const size = 100 * (box.h * DPMM) / nh;                 // الارتفاع يملأ الصندوق
      const natural = nw * size / 100;                        // العرض الطبيعي
      const boxW = box.w * DPMM;
      const sx = l.fit === 'stretch' ? boxW / natural : l.fit === 'none' ? 1 : Math.min(1, boxW / natural);
      const drawW = natural * sx;
      const x0 = box.x * DPMM + (l.align === 'left' ? 0 : l.align === 'right' ? boxW - drawW : (boxW - drawW) / 2);
      return { line: l, box, text, size, sx, x0, left: left * size / 100, base: box.y * DPMM + asc * size / 100, drawW };
    });
  }

  // يرسم ملصقاً واحداً على canvas بدقة الطابعة
  function render(data, name, opt) {
    opt = opt || {};
    data = normalize(data);
    const scale = opt.scale || DPMM, k = scale / DPMM;
    const cw = Math.round(data.w * scale), ch = Math.round(data.h * scale);
    const cv = opt.canvas || document.createElement('canvas');
    cv.width = cw; cv.height = ch;
    const ctx = cv.getContext('2d');
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, cw, ch);
    ctx.scale(k, k);
    ctx.direction = 'ltr'; ctx.textAlign = 'left'; ctx.textBaseline = 'alphabetic';
    ctx.fillStyle = '#000';
    const ink = (opt.ink != null ? opt.ink : inkMM) * DPMM; // سُمك إضافي للحروف (درجة السواد)
    layout(data, name).forEach(r => {
      if (!r.text) return;
      ctx.save();
      ctx.font = fontStr(r.line, r.size);
      ctx.translate(r.x0, r.base); ctx.scale(r.sx, 1);
      ctx.fillText(r.text, r.left, 0);
      if (ink > 0.05) { ctx.lineJoin = 'round'; ctx.lineWidth = ink / Math.max(0.3, r.sx); ctx.strokeStyle = '#000'; ctx.strokeText(r.text, r.left, 0); }
      ctx.restore();
    });
    if (opt.mono !== false) threshold(ctx, cw, ch);
    return cv;
  }

  function threshold(ctx, w, h) {
    const img = ctx.getImageData(0, 0, w, h), d = img.data;
    for (let i = 0; i < d.length; i += 4) {
      const v = (d[i] * 0.299 + d[i + 1] * 0.587 + d[i + 2] * 0.114) < 150 ? 0 : 255;
      d[i] = d[i + 1] = d[i + 2] = v; d[i + 3] = 255;
    }
    ctx.putImageData(img, 0, 0);
  }

  // ------------- قراءة الطلبات -------------
  // "m13*30" أو "m13×30" → { raw:'m13', qty:30, count:3 }
  const QTY_RE = /^(.*?\S)\s*[*×xX]\s*(\d{1,4})\s*$/;
  function parseOrder(text) {
    const items = [];
    String(text || '').split(/\r?\n/).forEach(line => {
      const s = line.replace(/[‎‏‪-‮⁨⁩]/g, '').trim();
      if (!s) return;
      let raw = s, qty = null;
      const m = s.match(QTY_RE);
      if (m) { raw = m[1].trim(); qty = parseInt(m[2], 10); }
      if (!/[a-z0-9]/i.test(raw)) return;
      if (!m && (raw.length > 30 || /[\u0600-\u06FF]/.test(raw))) return; // كلام عربي عادي ليس طلباً
      const count = qty == null ? 1 : Math.max(1, Math.ceil(qty / 10));
      items.push({ raw, qty, count });
    });
    return items;
  }
  function normKey(s) { return String(s || '').toLowerCase().replace(/\s+/g, '').replace(/[^\p{L}\p{N}+\/.\-]/gu, ''); }
  function isSeparator(text) {
    const s = String(text || '').replace(/[‎‏‪-‮]/g, '').trim();
    return !!s && /^[\s.…·•\-_,،]+$/.test(s);
  }
  function newLine(data) {
    const n = (data.lines || []).length;
    return B(n ? 'TEXT' : '{NAME}', 'Arial Narrow', 1.5, Math.min(data.h - 4, 1.5 + n * 4.5), data.w - 3, 3.5);
  }

  let inkMM = 0;
  function setInk(mm) { inkMM = Math.max(0, +mm || 0); }

  // ملصق كنص حقيقي (SVG) — الطابعة ترسم الحروف بنفسها، حواف ناعمة مثل BarTender
  const esc = v => String(v).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  function toSVG(data, name, opt) {
    opt = opt || {};
    data = normalize(data);
    const W = data.w * DPMM, H = data.h * DPMM;
    const ink = (opt.ink != null ? opt.ink : inkMM) * DPMM;
    let out = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ' + W + ' ' + H + '" width="' + data.w + 'mm" height="' + data.h + 'mm" text-rendering="geometricPrecision" shape-rendering="crispEdges">';
    layout(data, name).forEach(r => {
      if (!r.text) return;
      const fam = esc(FONTS[r.line.font] || FONTS['Arial']);
      const sw = ink > 0.05 ? ' stroke="#000" stroke-linejoin="round" stroke-width="' + (ink / Math.max(0.3, r.sx)).toFixed(2) + '"' : '';
      out += '<text transform="translate(' + r.x0.toFixed(2) + ' ' + r.base.toFixed(2) + ') scale(' + r.sx.toFixed(4) + ' 1)" x="' + r.left.toFixed(2) + '" y="0" font-family="' + fam + '" font-weight="' + (r.line.bold ? 'bold' : 'normal') + '" font-size="' + r.size.toFixed(2) + '" fill="#000"' + sw + ' xml:space="preserve">' + esc(r.text) + '</text>';
    });
    return out + '</svg>';
  }

  // ملصق كنقاط للطابعة مباشرة (TSPL BITMAP): كل بكسل = نقطة حرارية، بلا أي تحجيم
  function toBits(data, name, opt) {
    opt = opt || {};
    data = normalize(data);
    const pw = +data.pageW || data.w, ph = +data.pageH || data.h;
    const PW = Math.round(pw * DPMM), PH = Math.round(ph * DPMM);
    const lab = render(data, name, { ink: opt.ink });
    const cv = document.createElement('canvas'); cv.width = PW; cv.height = PH;
    const c = cv.getContext('2d'); c.fillStyle = '#fff'; c.fillRect(0, 0, PW, PH);
    const dx = Math.round(((pw - data.w) / 2 + (+opt.offsetX || 0)) * DPMM), dy = Math.round(((ph - data.h) / 2 + (+opt.offsetY || 0)) * DPMM);
    if (opt.rotate === 180) { c.translate(PW, PH); c.rotate(Math.PI); }
    c.drawImage(lab, dx, dy);
    const px = c.getImageData(0, 0, PW, PH).data;
    const wb = Math.ceil(PW / 8), bits = new Uint8Array(wb * PH);
    for (let y = 0; y < PH; y++) for (let xb = 0; xb < wb; xb++) {
      let v = 0;
      for (let b = 0; b < 8; b++) {
        const x = xb * 8 + b;
        const white = x >= PW || px[(y * PW + x) * 4] > 127;
        if (white) v |= (0x80 >> b); // TSPL: 1 = أبيض، 0 = أسود
      }
      bits[y * wb + xb] = opt.invert ? (~v & 0xff) : v;
    }
    return { wb, h: PH, bits, pw, ph };
  }

  window.Labels = { setInk, toSVG, toBits, DPMM, FONTS, FONT_NAMES, DEFAULT_TEMPLATES, render, layout, normalize, fill, parseOrder, normKey, isSeparator, newLine };
})();
