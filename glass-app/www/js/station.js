/* جهاز الطباعة: الكمبيوتر الموصول بالطابعة يستقبل الأوامر من كل الأجهزة */
(function () {
  if (!(window.native && window.native.platform === 'desktop')) return;
  let lastPrinters = 0, lastClean = Store.lsGet('lastClean', 0), busy = false, wasStation = null;
  const done = new Set();

  async function processJobs() {
    if (busy) return;
    busy = true;
    try {
      const jobs = await API.select('print_jobs', { station_id: 'eq.' + Store.deviceId, status: 'eq.pending', order: 'id.asc', limit: 20 });
      for (const job of jobs) {
        if (done.has(job.id)) continue;
        // حجز الأمر أولاً حتى لا يُطبع مرتين
        const claimed = await API.update('print_jobs', { id: 'eq.' + job.id, status: 'eq.pending' }, { status: 'printing' });
        if (!claimed || !claimed.length) continue;
        done.add(job.id);
        const ids = Array.isArray(job.message_ids) ? job.message_ids : [];
        try {
          const r = await Printer.printLocal(job);
          await API.update('print_jobs', { id: 'eq.' + job.id }, { status: 'done' });
          await Store.markPrinted(ids, Store.deviceName, Store.deviceId); // ❤️
          App.toast(t('done') + ' (' + r.count + ') — ' + job.sender, 'ok');
        } catch (e) {
          const msg = String(e.message || e);
          await API.update('print_jobs', { id: 'eq.' + job.id }, { status: 'error', error: msg }).catch(() => {});
          await Store.unmarkPrinted(ids).catch(() => {});
          App.toast(t('failed') + ': ' + msg, 'err', 8000);
        }
      }
    } finally { busy = false; }
  }

  // حذف الرسائل والملفات الأقدم من 7 أيام (مرة في اليوم)
  async function cleanup() {
    const now = Date.now();
    if (now - lastClean < 864e5) return;
    lastClean = now; Store.lsSet('lastClean', now);
    const before = new Date(now - 7 * 864e5).toISOString();
    const old = await API.select('messages', { created_at: 'lt.' + before, select: 'id,media_path', limit: 1000 });
    const paths = old.map(m => m.media_path).filter(Boolean);
    if (paths.length) await API.removeFiles(paths).catch(() => {});
    if (old.length) {
      await API.remove('reactions', { message_id: 'in.(' + old.map(m => m.id).join(',') + ')' }).catch(() => {});
      await API.remove('messages', { created_at: 'lt.' + before });
    }
    await API.remove('print_jobs', { created_at: 'lt.' + before }).catch(() => {});
  }

  window.Station = {
    async tick() {
      const now = Date.now();
      if (now - lastPrinters > 60000) { lastPrinters = now; await Printer.loadPrinters(); }
      const on = Printer.isStation();
      if (on !== wasStation) { wasStation = on; Store.forceBeat(); }
      if (!on) return;
      await processJobs();
      cleanup().catch(() => {});
    },
    refresh() { lastPrinters = 0; wasStation = null; Store.forceBeat(); }
  };
})();
