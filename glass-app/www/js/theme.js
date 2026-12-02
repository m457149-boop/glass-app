/* المظهر: الثيمات، الخلفيات (مع الضبابية)، حجم الخط، زوايا الفقاعات، الأصوات */
(function () {
  // ثيمات بألوان متدرجة مثل Unigram
  const THEMES = [
    { id: 'violet', icon: '💎', out: ['#8a5cf6', '#3d7bfd'], accent: '#8b7cf6', bgD: '#0c0b14', bgL: '#e8e4f7' },
    { id: 'blue', icon: '🐳', out: ['#2f6fd6', '#2aa6e0'], accent: '#4a9be8', bgD: '#0b1220', bgL: '#dfe9f3' },
    { id: 'green', icon: '🌿', out: ['#1f9d6b', '#47c27a'], accent: '#3fbf86', bgD: '#09130f', bgL: '#e0efe6' },
    { id: 'pink', icon: '🌷', out: ['#d63a7c', '#f36b8f'], accent: '#ee5d92', bgD: '#150a10', bgL: '#f6e3ea' },
    { id: 'orange', icon: '🔥', out: ['#e5631f', '#f3a32b'], accent: '#f08a34', bgD: '#140d07', bgL: '#f6ead9' },
    { id: 'teal', icon: '🧊', out: ['#0f8b9a', '#30c3c9'], accent: '#2fb7c1', bgD: '#071214', bgL: '#dcefef' },
    { id: 'purple', icon: '💜', out: ['#7b2ff2', '#c04bf2'], accent: '#b06cf6', bgD: '#100916', bgL: '#ece2f6' },
    { id: 'night', icon: '🌙', out: ['#3a4556', '#556377'], accent: '#7d93b2', bgD: '#08090c', bgL: '#e5e7ea' }
  ];

  // رسومات خلفية خاصة بكم: هواتف، زجاج، علب، أدوات…
  function doodle(color) {
    const s = 'fill="none" stroke="' + color + '" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"';
    const g = (x, y, r, inner) => '<g transform="translate(' + x + ' ' + y + ') rotate(' + r + ')">' + inner + '</g>';
    const phone = '<rect x="-11" y="-20" width="22" height="40" rx="5" ' + s + '/><path d="M-4 -16h8" ' + s + '/><circle cx="0" cy="15" r="1.5" ' + s + '/>';
    const glass = '<rect x="-12" y="-20" width="24" height="40" rx="4" ' + s + '/><path d="M-6 -12l8 -4M-6 -4l12 -6M-4 6l8 -4" ' + s + '/>';
    const box = '<path d="M-14 -6l14 -8 14 8v16l-14 8 -14 -8z M-14 -6l14 8 14 -8 M0 2v16" ' + s + '/>';
    const star = '<path d="M0 -10l3 7 7 1 -5 5 1 7 -6 -3 -6 3 1 -7 -5 -5 7 -1z" ' + s + '/>';
    const heart = '<path d="M0 8c-9 -6 -12 -10 -12 -14 0 -4 3 -6 6 -6 3 0 5 2 6 4 1 -2 3 -4 6 -4 3 0 6 2 6 6 0 4 -3 8 -12 14z" ' + s + '/>';
    const spark = '<path d="M0 -10v20M-10 0h20M-6 -6l12 12M6 -6l-12 12" ' + s + '/>';
    const tag = '<path d="M-12 -8h16l8 8 -8 8h-16z" ' + s + '/><circle cx="-6" cy="0" r="2" ' + s + '/>';
    const screw = '<path d="M-3 -18h6v10h-6z M0 -8v24 M-3 16h6" ' + s + '/>';
    const plug = '<path d="M-8 -6h16v8a8 8 0 0 1 -16 0z M-4 -6v-8 M4 -6v-8 M0 10v8" ' + s + '/>';
    const headset = '<path d="M-12 4v-4a12 12 0 0 1 24 0v4" ' + s + '/><rect x="-14" y="2" width="6" height="10" rx="2" ' + s + '/><rect x="8" y="2" width="6" height="10" rx="2" ' + s + '/>';
    const bat = '<rect x="-14" y="-7" width="26" height="14" rx="3" ' + s + '/><path d="M14 -3v6 M-9 -3v6 M-4 -3v6" ' + s + '/>';
    const dots = '<circle cx="-6" cy="0" r="1.6" ' + s + '/><circle cx="0" cy="0" r="1.6" ' + s + '/><circle cx="6" cy="0" r="1.6" ' + s + '/>';
    const items = [
      g(30, 34, -12, phone), g(98, 22, 8, star), g(160, 40, 14, glass), g(236, 26, -6, heart), g(290, 52, 20, spark),
      g(60, 100, 10, box), g(134, 112, -18, tag), g(206, 96, 6, headset), g(276, 120, -10, phone),
      g(22, 168, 18, plug), g(92, 176, -4, spark), g(160, 170, 12, bat), g(232, 176, -14, glass), g(300, 190, 4, dots),
      g(48, 238, -8, heart), g(118, 250, 16, screw), g(186, 240, -20, star), g(258, 252, 8, box),
      g(18, 300, 6, dots), g(84, 306, -14, glass), g(150, 300, 10, phone), g(222, 310, -2, tag), g(292, 296, 14, heart)
    ].join('');
    const svg = '<svg xmlns="http://www.w3.org/2000/svg" width="320" height="330" viewBox="0 0 320 330">' + items + '</svg>';
    return 'url("data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg) + '")';
  }

  // الخلفيات الجاهزة (كلها مرسومة بالكود = خفيفة جداً)
  const WALLS = [
    { id: 'doodle', name: 'doodle' },
    { id: 'mesh', name: 'mesh' },
    { id: 'aurora', name: 'aurora' },
    { id: 'waves', name: 'waves' },
    { id: 'shapes', name: 'shapes' },
    { id: 'plain', name: 'plain' }
  ];
  function wallCss(id, th, dark) {
    const bg = dark ? th.bgD : th.bgL;
    const [a, b] = th.out;
    const al = (hex, o) => hex + Math.round(o * 255).toString(16).padStart(2, '0');
    switch (id) {
      case 'mesh': return 'radial-gradient(at 15% 20%,' + al(a, dark ? .45 : .35) + ' 0,transparent 55%),radial-gradient(at 85% 30%,' + al(b, dark ? .4 : .3) + ' 0,transparent 55%),radial-gradient(at 50% 95%,' + al(a, dark ? .35 : .25) + ' 0,transparent 60%),' + bg;
      case 'aurora': return 'linear-gradient(160deg,' + al(a, dark ? .55 : .35) + ',transparent 45%),linear-gradient(330deg,' + al(b, dark ? .5 : .35) + ',transparent 50%),' + bg;
      case 'waves': return 'repeating-radial-gradient(circle at 0 100%,' + al(a, dark ? .18 : .14) + ' 0 18px,transparent 18px 46px),repeating-radial-gradient(circle at 100% 0,' + al(b, dark ? .16 : .12) + ' 0 22px,transparent 22px 54px),' + bg;
      case 'shapes': return 'radial-gradient(circle at 80% 18%,' + al(a, .9) + ' 0 90px,transparent 91px),radial-gradient(circle at 10% 70%,' + al(b, .85) + ' 0 140px,transparent 141px),radial-gradient(circle at 70% 95%,' + al(a, .6) + ' 0 70px,transparent 71px),' + bg;
      case 'plain': return bg;
      default: return doodle(dark ? 'rgba(255,255,255,0.11)' : 'rgba(0,0,0,0.10)') + ',radial-gradient(at 30% 10%,' + al(a, dark ? .14 : .12) + ',transparent 60%),radial-gradient(at 80% 90%,' + al(b, dark ? .12 : .1) + ',transparent 60%),' + bg;
    }
  }

  const DEF = { theme: 'violet', mode: 'dark', wall: 'doodle', blur: false, dim: 0, font: 15, radius: 16 };
  function prefs() { return Object.assign({}, DEF, Store.lsGet('look', {})); }
  function save(p) { Store.lsSet('look', Object.assign(prefs(), p)); apply(); }
  function isDark(p) { return p.mode === 'dark' || (p.mode === 'auto' && window.matchMedia && matchMedia('(prefers-color-scheme: dark)').matches); }
  function theme(id) { return THEMES.find(t => t.id === id) || THEMES[0]; }

  let customUrl = null;
  async function loadCustom() {
    try {
      const b = await Store.idb.get('wallpaper');
      if (customUrl) URL.revokeObjectURL(customUrl);
      customUrl = b ? URL.createObjectURL(b) : null;
    } catch (e) { customUrl = null; }
  }

  function apply() {
    const p = prefs(), th = theme(p.theme), dark = isDark(p);
    const r = document.documentElement;
    r.dataset.theme = dark ? 'dark' : 'light';
    r.style.setProperty('--out1', th.out[0]);
    r.style.setProperty('--out2', th.out[1]);
    r.style.setProperty('--accent', th.accent);
    r.style.setProperty('--fs', p.font + 'px');
    r.style.setProperty('--br', p.radius + 'px');
    const meta = document.querySelector('meta[name=theme-color]');
    if (meta) meta.content = dark ? th.bgD : th.bgL;
    document.querySelectorAll('.wall').forEach(w => paintWall(w, p, w._ov));
  }
  function paintWall(el, p, override) {
    p = Object.assign({}, p || prefs(), override || {});
    const th = theme(p.theme), dark = isDark(p);
    const img = el.querySelector('.wall-img') || el.appendChild(Object.assign(document.createElement('div'), { className: 'wall-img' }));
    const dim = el.querySelector('.wall-dim') || el.appendChild(Object.assign(document.createElement('div'), { className: 'wall-dim' }));
    if (p.wall === 'custom' && customUrl) {
      img.style.background = 'center/cover no-repeat url("' + customUrl + '")';
      img.style.filter = p.blur ? 'blur(16px) saturate(1.2)' : 'none';
      img.style.inset = p.blur ? '-40px' : '0';
    } else {
      img.style.background = wallCss(p.wall === 'custom' ? 'doodle' : p.wall, th, dark);
      img.style.backgroundSize = p.wall === 'doodle' || p.wall === 'custom' ? '320px 330px, cover, cover, cover' : 'cover';
      img.style.filter = p.blur && p.wall !== 'doodle' ? 'blur(14px)' : 'none';
      img.style.inset = p.blur ? '-40px' : '0';
    }
    dim.style.background = 'rgba(0,0,0,' + ((+p.dim || 0) / 100) + ')';
  }

  // ---------- الأصوات (موحدة لكل الأجهزة) ----------
  const TONES = [
    { id: 'glass', name: 'Glass', notes: [[1318, 0, .09], [1760, .09, .16]] },
    { id: 'drop', name: 'Drop', notes: [[880, 0, .07], [660, .07, .07], [990, .15, .2]] },
    { id: 'bell', name: 'Bell', notes: [[1046, 0, .5], [1568, 0, .35]], bell: true },
    { id: 'pop', name: 'Pop', notes: [[520, 0, .05], [1040, .05, .08]] },
    { id: 'chime', name: 'Chime', notes: [[784, 0, .15], [988, .15, .15], [1175, .3, .3]] },
    { id: 'alert', name: 'Alert', notes: [[1200, 0, .12], [1200, .2, .12], [1500, .4, .2]] }
  ];
  let actx = null;
  function ctx() { if (!actx) { const C = window.AudioContext || window.webkitAudioContext; actx = C ? new C() : null; } if (actx && actx.state === 'suspended') actx.resume(); return actx; }
  ['pointerdown', 'keydown'].forEach(ev => window.addEventListener(ev, () => ctx(), { once: true }));
  function playTone(id, vol) {
    const c = ctx(); if (!c) return;
    const tone = TONES.find(t => t.id === id) || TONES[0];
    const t0 = c.currentTime + 0.02, v = vol == null ? 0.25 : vol;
    tone.notes.forEach(([f, st, d]) => {
      const o = c.createOscillator(), g = c.createGain();
      o.type = tone.bell ? 'triangle' : 'sine'; o.frequency.value = f;
      g.gain.setValueAtTime(0.0001, t0 + st);
      g.gain.exponentialRampToValueAtTime(v, t0 + st + 0.012);
      g.gain.exponentialRampToValueAtTime(0.0001, t0 + st + d + (tone.bell ? 0.6 : 0.08));
      o.connect(g); g.connect(c.destination);
      o.start(t0 + st); o.stop(t0 + st + d + (tone.bell ? 0.7 : 0.1));
    });
  }
  let lastRing = 0;
  async function ring(force) {
    const now = Date.now();
    if (!force && now - lastRing < 2500) return;
    lastRing = now;
    const s = Store.appSettings.sound || { type: 'tone', id: 'glass' };
    if (s.type === 'file' && s.path) {
      try { const a = new Audio(await Store.media(s.path)); a.volume = 0.9; await a.play(); return; } catch (e) { /* نغمة احتياطية */ }
    }
    playTone(s.id || 'glass');
  }

  window.Theme = { THEMES, WALLS, TONES, prefs, save, apply, paintWall, isDark, theme, loadCustom, wallCss, playTone, ring, get customUrl() { return customUrl; } };
})();
