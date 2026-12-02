// برنامج الويندوز: نفس التطبيق + طباعة صامتة مباشرة على طابعة Xprinter
const { app, BrowserWindow, ipcMain, protocol, net, shell, Tray, Menu, session, nativeImage } = require('electron');
const path = require('path');
const fs = require('fs');
const os = require('os');
const { pathToFileURL } = require('url');

const WWW = path.join(__dirname, 'www');
let win = null, tray = null, quitting = false;

protocol.registerSchemesAsPrivileged([{ scheme: 'app', privileges: { standard: true, secure: true, supportFetchAPI: true, corsEnabled: true, stream: true } }]);

app.commandLine.appendSwitch('autoplay-policy', 'no-user-gesture-required');
if (process.platform === 'win32') app.setAppUserModelId('com.sph.glass');
if (!app.requestSingleInstanceLock()) { app.quit(); }
app.on('second-instance', () => { if (win) { if (win.isMinimized()) win.restore(); win.show(); win.focus(); } });

function createWindow() {
  const startHidden = process.argv.includes('--hidden');
  win = new BrowserWindow({
    width: 1100, height: 760, minWidth: 380, minHeight: 500,
    title: 'GLASS', show: !startHidden, autoHideMenuBar: true, backgroundColor: '#17212b',
    icon: path.join(__dirname, 'icon.png'),
    webPreferences: { preload: path.join(__dirname, 'preload.js'), contextIsolation: true, nodeIntegration: false, sandbox: true, backgroundThrottling: false }
  });
  win.setMenuBarVisibility(false);
  win.loadURL('app://glass/index.html');
  win.webContents.setWindowOpenHandler(({ url }) => { shell.openExternal(url); return { action: 'deny' }; });
  win.on('close', e => {
    // يبقى يعمل في الخلفية ليستقبل أوامر الطباعة
    if (!quitting) { e.preventDefault(); win.hide(); }
  });
}

function createTray() {
  try {
    const img = nativeImage.createFromPath(path.join(__dirname, 'icon.png')).resize({ width: 16, height: 16 });
    tray = new Tray(img);
    tray.setToolTip('GLASS');
    tray.setContextMenu(Menu.buildFromTemplate([
      { label: 'فتح GLASS', click: () => { win.show(); win.focus(); } },
      { type: 'separator' },
      { label: 'خروج', click: () => { quitting = true; app.quit(); } }
    ]));
    tray.on('click', () => { win.show(); win.focus(); });
  } catch (e) { /* بدون أيقونة */ }
}

app.whenReady().then(() => {
  protocol.handle('app', req => {
    const u = new URL(req.url);
    let p = path.normalize(path.join(WWW, decodeURIComponent(u.pathname)));
    if (!p.startsWith(WWW)) return new Response('no', { status: 403 });
    if (fs.existsSync(p) && fs.statSync(p).isDirectory()) p = path.join(p, 'index.html');
    return net.fetch(pathToFileURL(p).toString());
  });
  session.defaultSession.setPermissionRequestHandler((wc, perm, cb) => cb(['media', 'clipboard-sanitized-write', 'notifications'].includes(perm)));
  session.defaultSession.setPermissionCheckHandler((wc, perm) => ['media', 'clipboard-sanitized-write', 'notifications'].includes(perm));
  createWindow();
  createTray();
});
app.on('before-quit', () => { quitting = true; });
app.on('window-all-closed', () => { if (quitting) app.quit(); });

// ---------------- الطابعات ----------------
ipcMain.handle('printers', async () => {
  const list = await win.webContents.getPrintersAsync();
  return list.map(p => ({ name: p.name, isDefault: !!p.isDefault }));
});

ipcMain.handle('autostart', (e, on) => {
  try { app.setLoginItemSettings({ openAtLogin: !!on, args: ['--hidden'] }); } catch (err) { }
  return true;
});

// طابور: أمر واحد في كل مرة
let queue = Promise.resolve();
ipcMain.handle('print', (e, o) => {
  const run = queue.then(() => printJob(o)).catch(err => ({ ok: false, error: String(err && err.message || err) }));
  queue = run.then(() => {}, () => {});
  return run;
});

function printJob(o) {
  return new Promise(resolve => {
    const rot = ((+o.rotate || 0) % 360 + 360) % 360;
    const swap = rot === 90 || rot === 270;
    const pw = +o.pageW || o.w, ph = +o.pageH || o.h;
    const PW = swap ? ph : pw, PH = swap ? pw : ph;
    const left = (PW - o.w) / 2 + (+o.offsetX || 0), top = (PH - o.h) / 2 + (+o.offsetY || 0);
    let pages = '';
    for (const im of o.images) for (let i = 0; i < im.copies; i++) {
      pages += '<div class="p"><img src="' + im.src + '"></div>';
    }
    const html = '<!doctype html><html><head><meta charset="utf-8"><style>' +
      '@page{size:' + PW + 'mm ' + PH + 'mm;margin:0}html,body{margin:0;padding:0;background:#fff}' +
      '.p{width:' + PW + 'mm;height:' + PH + 'mm;position:relative;overflow:hidden;page-break-after:always;break-after:page}' +
      '.p:last-child{page-break-after:auto;break-after:auto}' +
      '.p img{position:absolute;left:' + left + 'mm;top:' + top + 'mm;width:' + o.w + 'mm;height:' + o.h + 'mm;image-rendering:pixelated;' +
      'transform-origin:' + (o.w / 2) + 'mm ' + (o.h / 2) + 'mm;transform:rotate(' + rot + 'deg)}' +
      '</style></head><body>' + pages + '</body></html>';
    const file = path.join(os.tmpdir(), 'glass-print-' + Date.now() + '.html');
    fs.writeFileSync(file, html);
    const pw2 = new BrowserWindow({ show: false, webPreferences: { sandbox: true } });
    const done = r => { try { pw2.destroy(); } catch (e) { } try { fs.unlinkSync(file); } catch (e) { } resolve(r); };
    const timer = setTimeout(() => done({ ok: false, error: 'timeout' }), 60000);
    pw2.loadFile(file).then(async () => {
      try { await pw2.webContents.executeJavaScript('Promise.all([...document.images].map(i=>i.decode().catch(()=>{}))).then(()=>true)'); } catch (e) { }
      const opts = { silent: true, printBackground: true, deviceName: o.printer || '', margins: { marginType: 'none' }, copies: 1, scaleFactor: 100 };
      if (o.sizeMode !== 'driver') opts.pageSize = { width: Math.round(PW * 1000), height: Math.round(PH * 1000) };
      pw2.webContents.print(opts, (ok, reason) => { clearTimeout(timer); done(ok ? { ok: true } : { ok: false, error: reason || 'failed' }); });
    }).catch(err => { clearTimeout(timer); done({ ok: false, error: String(err) }); });
  });
}
