// اختبار شامل: هاتف (المحل) + كمبيوتر (المخزن بطابعة)
const { chromium } = require('/opt/npm-tools/node_modules/playwright');
const assert = require('assert');
const URL0 = 'http://localhost:8787/';
const OUT = process.env.OUT || '/home/claude/glass-app/test/shots';
require('fs').mkdirSync(OUT, { recursive: true });

const nativeMock = () => {
  window.__prints = [];
  window.native = {
    platform: 'desktop',
    getPrinters: async () => [{ name: 'Xprinter XP-350B', isDefault: true }, { name: 'Microsoft Print to PDF', isDefault: false }],
    print: async (o) => { const L = o.svgs || o.images; window.__prints.push({ printer: o.printer, n: L.reduce((a, b) => a + b.copies, 0), copies: L.map(i => i.copies), w: o.w, svg: !!o.svgs }); return { ok: true }; },
    printRaw: async (o) => { window.__raw = (window.__raw || []).concat([o.data]); return { ok: true }; },
    setAutostart: () => {}
  };
};
const step = s => console.log('✓ ' + s);

(async () => {
  const browser = await chromium.launch({ args: ['--use-fake-ui-for-media-stream', '--use-fake-device-for-media-stream', '--autoplay-policy=no-user-gesture-required'] });
  const errors = [];
  const phone = await browser.newContext({ viewport: { width: 390, height: 820 }, hasTouch: true, isMobile: true, deviceScaleFactor: 2, permissions: ['microphone'] });
  const pc = await browser.newContext({ viewport: { width: 1200, height: 800 } });
  await pc.addInitScript(nativeMock);
  const A = await phone.newPage(), B = await pc.newPage();
  for (const [n, p] of [['A', A], ['B', B]]) {
    p.on('pageerror', e => errors.push(n + ' pageerror: ' + e.message));
    p.on('console', m => { if (m.type() === 'error' && !/400|ERR_INTERNET_DISCONNECTED/.test(m.text())) errors.push(n + ' console: ' + m.text()); });
  }
  await A.goto(URL0); await B.goto(URL0);

  // ---- الدخول ----
  await A.fill('#lgName', 'محل SPH'); await A.fill('#lgPass', 'wrong'); await A.click('#lgBtn');
  await A.waitForFunction(() => document.getElementById('lgErr').textContent.length > 0);
  await A.fill('#lgPass', 'test123'); await A.click('#lgBtn');
  await A.waitForSelector('#app:not([hidden])');
  await B.fill('#lgName', 'المخزن'); await B.fill('#lgPass', 'test123'); await B.click('#lgBtn');
  await B.waitForSelector('#app:not([hidden])');
  await A.waitForFunction(() => Store._serverTemplates && Store.activeTemplates().length === 7, null, { timeout: 20000 });
  await A.waitForFunction(() => Store.onlineStations().length === 1, null, { timeout: 25000 });
  step('login + station online');
  assert.strictEqual(await A.locator('#dock .badge, #dockBtn .plus').count(), 0);
  step('no + and no red badge');

  // ---- الإرسال من الهاتف ----
  const send = async (txt) => { await A.fill('.composer textarea', txt); await A.click('.round-btn'); await A.waitForTimeout(60); };
  for (const m of ['.', 'm11*10', 'smart8*10', 'note60*10', 'm13*30', '.', 'a55×10']) await send(m);
  await A.waitForFunction(() => Store.pending.length === 0 && Store.messages.size >= 7, null, { timeout: 15000 });

  // ---- المخزن: Enter يرسل، Ctrl+Enter سطر جديد ----
  await B.waitForFunction(() => Store.messages.size >= 7, null, { timeout: 15000 });
  await B.click('.composer textarea');
  await B.keyboard.type('سطر 1'); await B.keyboard.press('Control+Enter'); await B.keyboard.type('سطر 2');
  assert.strictEqual(await B.inputValue('.composer textarea'), 'سطر 1\nسطر 2');
  await B.keyboard.press('Shift+Enter'); await B.keyboard.type('سطر 3');
  assert.strictEqual(await B.inputValue('.composer textarea'), 'سطر 1\nسطر 2\nسطر 3');
  await B.keyboard.press('Enter');
  await B.waitForFunction(() => [...Store.messages.values()].some(m => m.body === 'سطر 1\nسطر 2\nسطر 3'), null, { timeout: 10000 });
  step('PC: Enter sends, Ctrl/Shift+Enter new line');

  // ---- التجهيز: تصحيح يستبدل الاقتراح القديم ----
  await B.evaluate(() => App.showTab('prep'));
  assert.strictEqual(await B.isHidden('#dock'), true);
  await B.waitForFunction(() => document.querySelectorAll('#view-prep .card').length === 3);
  const g1 = B.locator('#view-prep .card').nth(1);
  const in0 = g1.locator('.row input').first();
  await in0.fill('SAM M11'); await in0.press('Tab');
  await B.waitForFunction(() => Store.lookup('m11') === 'SAM M11');
  const oldGone = await B.evaluate(() => ![...Store.names.values()].some(n => n.value === 'M11'));
  assert.ok(oldGone, 'old suggestion M11 replaced');
  step('edited name replaces old suggestion');

  // اقتراحات في حقل التجهيز
  const in3 = g1.locator('.row input').nth(3);
  await in3.fill(''); await in3.type('sam m1');
  await B.waitForSelector('.sugg-list.floating:not([hidden]) .sugg-item');
  await B.screenshot({ path: OUT + '/pc-prep-suggest.png' });
  await B.keyboard.press('Escape');

  // ---- التحديد بالدوائر (الكمبيوتر) وطباعة المحدد ----
  await in3.fill('SAM M13');
  await g1.locator('.chips button', { hasText: 'SUPER GLASS' }).click();
  await g1.locator('.row').nth(0).locator('.ck').click();
  await g1.locator('.row').nth(3).locator('.ck').click();
  const g2 = B.locator('#view-prep .card').nth(2);
  await g2.locator('.card-h .ck').click();
  await B.waitForSelector('#view-prep .sel-bar:not([hidden])');
  assert.strictEqual(await B.textContent('#topTitle'), '3 محدد');
  assert.ok((await B.textContent('.sel-bar .btn')).includes('5'));
  assert.strictEqual(await g1.locator('.card-h .ck.part').count(), 1);
  await B.screenshot({ path: OUT + '/pc-select.png' });
  await B.click('.sel-bar .btn');
  await B.waitForFunction(() => window.__prints.length === 2);
  const p0 = await B.evaluate(() => window.__prints);
  assert.deepStrictEqual(p0.map(p => p.n), [4, 1]);
  await B.waitForFunction(() => !document.querySelector('#view-prep').classList.contains('selecting'));
  const left = await B.locator('#view-prep .card').nth(1).locator('.row input').evaluateAll(r => r.map(x => x.value));
  assert.deepStrictEqual(left, ['SMART8', 'NOTE60']);
  step('select rows+card → printed 5 labels (each card its template), rest kept');

  // ❤️ في الهاتف
  await A.waitForFunction(() => document.querySelectorAll('#view-chat .react').length >= 3, null, { timeout: 15000 });
  const hearts = await A.$$eval('#view-chat .msg', ms => ms.filter(m => m.querySelector('.react')).map(m => m.querySelector('.body-text').textContent));
  assert.deepStrictEqual(hearts, ['m11*10', 'm13*30', 'a55×10']);
  step('❤️ on: ' + hearts.join(', '));

  // ---- الهاتف: ضغط مطول للتحديد ----
  await A.evaluate(() => App.showTab('prep'));
  await A.waitForSelector('#view-prep .card .row');
  assert.strictEqual(await A.locator('#view-prep .row .ck').first().isVisible(), false);
  const row = A.locator('#view-prep .card').nth(1).locator('.row').first();
  const bb = await row.boundingBox();
  await A.touchscreen.tap(bb.x + 70, bb.y + bb.height - 6).catch(() => {});
  await row.dispatchEvent('pointerdown', { pointerType: 'touch', clientX: bb.x + 70, clientY: bb.y + bb.height - 6, button: 0 });
  await A.waitForTimeout(600);
  await row.dispatchEvent('pointerup', { pointerType: 'touch' });
  await A.waitForSelector('#view-prep.selecting');
  assert.strictEqual(await A.locator('#view-prep .row .ck').first().isVisible(), true);
  await A.screenshot({ path: OUT + '/phone-select.png' });
  assert.strictEqual(await A.evaluate(() => App.back()), true);
  assert.strictEqual(await A.evaluate(() => Prep.selecting), false);
  await A.evaluate(() => App.showTab('chat'));
  step('phone: long-press selection, back exits');

  // ---- اقتراحات المحادثة: أسهم + مسافة + ×10 ----
  await B.evaluate(() => App.showTab('chat'));
  await B.click('.composer textarea');
  await B.keyboard.type('sam m1');
  await B.waitForSelector('.sugg-list.in-chat:not([hidden]) .sugg-item');
  await B.screenshot({ path: OUT + '/pc-chat-suggest.png' });
  await B.keyboard.press('Space');
  assert.strictEqual(await B.inputValue('.composer textarea'), 'sam m1 ');
  await B.keyboard.press('Backspace');
  await B.keyboard.press('ArrowDown'); await B.keyboard.press('ArrowUp');
  await B.keyboard.press('Space');
  const v1 = await B.inputValue('.composer textarea');
  assert.ok(/^SAM M1[13]×10$/.test(v1), v1);
  const selTxt = await B.evaluate(() => { const ta = document.querySelector('.composer textarea'); return ta.value.slice(ta.selectionStart, ta.selectionEnd); });
  assert.strictEqual(selTxt, '10');
  await B.keyboard.type('30');
  assert.ok(/×30$/.test(await B.inputValue('.composer textarea')));
  await B.keyboard.press('Control+Enter');
  await B.keyboard.type('a5'); await B.keyboard.press('Tab');
  assert.ok(/\nA55×10$/.test(await B.inputValue('.composer textarea')), await B.inputValue('.composer textarea'));
  await B.keyboard.press('Enter');
  step('chat suggestions: Space only after arrows, Tab picks, ×10 selected');

  // ---- صفحة الطباعة: لكل سطر قالبه ----
  await B.evaluate(() => App.showTab('print'));
  await B.waitForSelector('#view-print .row input');
  const pin = B.locator('#view-print .row input').first();
  await pin.fill('SAM A12');
  await B.click('#view-print .row .stepper button >> nth=1');
  await pin.press('Enter');
  const pin2 = B.locator('#view-print .row input').nth(1);
  await pin2.fill('IPH 15 PRO MAX');
  await B.locator('#view-print .row').nth(1).locator('.tpl-pill').click();
  await B.click('.ctx .menu button:has-text("Super X")');
  await B.waitForTimeout(200);
  await B.screenshot({ path: OUT + '/pc-print.png' });
  const before = await B.evaluate(() => window.__prints.length);
  await B.click('#view-print .big-btn');
  await B.waitForFunction(b => window.__prints.length === b + 2, before);
  assert.deepStrictEqual((await B.evaluate(() => window.__prints.slice(-2))).map(p => p.n), [2, 1]);
  assert.deepStrictEqual(await B.locator('#view-print .row input').evaluateAll(r => r.map(x => x.value)), ['']);
  await B.click('#view-print .link');
  await B.waitForFunction(b => window.__prints.length === b + 4, before);
  step('print page: per-row templates, clears, redo last');

  // ---- المحرر: سحب صندوق ----
  await B.click('#view-print .chips .ghost >> nth=0');
  await B.waitForSelector('.ed-box');
  const box = B.locator('.ed-box').first();
  const b0 = await box.boundingBox();
  const x0 = await B.inputValue('.ln.on .r4 input >> nth=0');
  await B.mouse.move(b0.x + b0.width / 2, b0.y + b0.height / 2); await B.mouse.down();
  await B.mouse.move(b0.x + b0.width / 2 + 24, b0.y + b0.height / 2, { steps: 4 }); await B.mouse.up();
  const x1 = await B.inputValue('.ln.on .r4 input >> nth=0');
  assert.ok(Math.abs(parseFloat(x1) - parseFloat(x0) - 2) < 0.3, x0 + ' → ' + x1);
  await B.screenshot({ path: OUT + '/pc-editor.png' });
  await B.click('.modal-f .btn.primary');
  step('editor: drag box moves line (' + x0 + ' → ' + x1 + ' mm)');

  // ---- الخط الرفيع: يظهر في المحادثة فقط ----
  await A.evaluate(() => App.showTab('chat'));
  assert.strictEqual(await A.isVisible('#dock'), true);
  await A.click('#dockBtn');
  await A.waitForSelector('#navSheet:not([hidden])');
  assert.strictEqual(await A.locator('#navSheet .badge').count(), 0);
  await A.screenshot({ path: OUT + '/phone-nav.png' });
  await A.click('#navSheet [data-tab=print]');
  assert.strictEqual(await A.isVisible('#dock'), false);
  await A.screenshot({ path: OUT + '/phone-print.png' });
  assert.strictEqual(await A.evaluate(() => App.back()), true);
  assert.strictEqual(await A.evaluate(() => App.back()), true);
  assert.strictEqual(await A.evaluate(() => App.back()), false);
  step('thin line only in chat; nav has 4 pages; double-back');

  // ---- طباعة عن بعد ----
  await A.evaluate(() => App.showTab('prep'));
  const before2 = await B.evaluate(() => window.__prints.length);
  await A.waitForSelector('#view-prep .card .exec');
  await A.locator('#view-prep .card').nth(1).locator('.exec').click();
  await B.waitForFunction(b => window.__prints.length > b, before2, { timeout: 20000 });
  step('remote print phone → pc');

  await A.evaluate(() => App.showTab('chat'));
  await A.waitForTimeout(800);
  await A.screenshot({ path: OUT + '/phone-chat.png' });
  await A.click('.composer textarea'); await A.keyboard.type('sam m');
  await A.waitForSelector('.sugg-list.in-chat:not([hidden])');
  await A.screenshot({ path: OUT + '/phone-suggest.png' });
  await A.click('.sugg-list.in-chat .sugg-item >> nth=0');
  assert.ok(/×10$/.test(await A.inputValue('.composer textarea')));
  step('phone suggestion tap → ×10');

  console.log(errors.length ? 'ERRORS:\n' + errors.join('\n') : '✓ no console errors');
  await browser.close();
  process.exit(errors.length ? 1 : 0);
})().catch(e => { console.error('FAIL', e); process.exit(1); });
