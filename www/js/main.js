/* التشغيل: الدخول، العنوان، الإشعارات، زر الرجوع */
(function () {
  const $ = id => document.getElementById(id);

  function statusText() {
    if (App.tab !== 'chat') return;
    const sub = $('topSub');
    const st = Store.status;
    let txt;
    if (st === 'online') {
      const all = Store.devices.length, on = Store.onlineDevices().length;
      txt = all ? t('members', { n: all }) + '، ' + t('onlineN', { n: on }) : t('online');
    } else txt = st === 'offline' ? t('offline') : t('connecting');
    sub.textContent = txt;
    sub.classList.toggle('off', st === 'offline');
  }

  function buildAll() {
    App.applyLang();
    Theme.apply();
    Chat.build(); Prep.build(); PrintPage.build(); Settings.build();
    const tab = Store.lsGet('tab', 'chat');
    ['chat', 'prep', 'print', 'settings'].forEach(v => { $('view-' + v).hidden = v !== 'chat'; });
    App.showTab(tab);
    App.updateBadges();
  }

  function showLogin() {
    $('app').hidden = true; $('login').hidden = false;
    App.applyLang(); Theme.apply();
    Theme.paintWall($('loginWall'));
    $('lgName').value = Store.deviceName || '';
    $('lgName').placeholder = t('deviceNamePh');
    if (!API.configured()) $('lgErr').textContent = t('notConfigured');
  }

  async function doLogin(e) {
    e.preventDefault();
    const name = $('lgName').value.trim(), pass = $('lgPass').value;
    $('lgErr').textContent = '';
    if (!API.configured()) { $('lgErr').textContent = t('notConfigured'); return; }
    if (!name) { $('lgErr').textContent = t('needName'); return; }
    $('lgBtn').disabled = true;
    try {
      await API.login(pass);
      Store.deviceName = name; Store.lsSet('deviceName', name);
      $('lgPass').value = '';
      enter();
    } catch (err) {
      // نعرض السبب الحقيقي ليسهل الإصلاح
      const m = String(err.message || '');
      if (err.network) $('lgErr').textContent = t('noNet');
      else if (/invalid login credentials|invalid_credentials/i.test(m)) $('lgErr').textContent = t('wrongPassword');
      else $('lgErr').textContent = t('wrongPassword') + ' — [' + (err.status || '?') + '] ' + m.slice(0, 160);
    } finally { $('lgBtn').disabled = false; }
  }

  let started = false;
  async function enter() {
    $('login').hidden = true; $('app').hidden = false;
    await Theme.loadCustom();
    buildAll();
    if (!started) { started = true; Store.start(); } else Store.kick();
    if (Printer.isDesktop) {
      Printer.loadPrinters().then(() => { Prep.refresh(); Store.forceBeat(); });
      try { window.native.setAutostart(!!Printer.settings().autostart); } catch (e) { }
    }
  }

  // ---------- الرنين: طلب جديد → أجهزة المخزن فقط ----------
  function ringEnabled() { const v = Store.lsGet('ringHere', null); return v == null ? Printer.isStation() : !!v; }
  Store.bus.on('messages', ev => {
    if (!ev || !ev.fresh || !ev.fresh.length || !started) return;
    const orders = ev.fresh.filter(m => m.device_id !== Store.deviceId && m.kind === 'text' && !m.printed_at &&
      Date.now() - new Date(m.created_at).getTime() < 120000 && Labels.parseOrder(m.body).length);
    if (!orders.length || !ringEnabled()) return;
    Theme.ring();
    const m = orders[orders.length - 1];
    if ((document.hidden || !document.hasFocus()) && 'Notification' in window && Printer.isDesktop) {
      try { new Notification(m.sender, { body: m.body, silent: true, icon: 'icons/icon-192.png' }); } catch (e) { }
    }
  });

  window.Main = {
    statusText,
    relang() { buildAll(); },
    logout() { API.logout(); Store.reset(); location.reload(); }
  };

  // ---------- البدء ----------
  Theme.apply();
  if (window.matchMedia) matchMedia('(prefers-color-scheme: dark)').addEventListener('change', Theme.apply);
  App.initDock();
  $('loginForm').addEventListener('submit', doLogin);
  document.querySelectorAll('[data-lang]').forEach(b => b.addEventListener('click', () => { I18N.set(b.dataset.lang); showLogin(); }));
  App.onTab('chat', () => Chat.shown());
  App.onTab('prep', () => Prep.refresh());
  App.onTab('print', () => PrintPage.refresh());
  App.onTab('settings', () => { if (!Settings.page) Settings.draw(); });
  Store.bus.on('status', statusText);
  Store.bus.on('devices', statusText);
  API.onLogout = () => { showLogin(); };
  document.addEventListener('keydown', e => { if (e.key === 'Escape' && !document.querySelector('textarea:focus')) App.back(); });
  if (Printer.isDesktop && 'Notification' in window && Notification.permission === 'default') { try { Notification.requestPermission(); } catch (e) { } }

  if (API.loggedIn() && Store.deviceName) enter(); else showLogin();

  // زر الرجوع في أندرويد: يرجع خطوة، وفي المحادثة يحتاج ضغطتين للخروج
  const CapApp = window.Capacitor && Capacitor.Plugins && Capacitor.Plugins.App;
  if (CapApp) {
    CapApp.addListener('backButton', () => { if (!App.back()) CapApp.exitApp(); });
    CapApp.addListener('resume', () => Store.kick());
  }

  if ('serviceWorker' in navigator && location.protocol === 'https:' && !window.Capacitor && !window.native) {
    navigator.serviceWorker.register('sw.js').catch(() => {});
  }
})();
