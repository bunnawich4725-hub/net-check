{
const CF = 'https://speed.cloudflare.com';
const $ = id => document.getElementById(id);
const sleep = ms => new Promise(r => setTimeout(r, ms));
const rnd = () => Math.random().toString(36).slice(2);
const store = {
  get(k, d) { try { const v = localStorage.getItem(k); return v ? JSON.parse(v) : d; } catch { return d; } },
  set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch {} }
};
const two = n => String(n).padStart(2, '0');
const clock = t => { const d = new Date(t); return two(d.getHours()) + ':' + two(d.getMinutes()) + ':' + two(d.getSeconds()); };
const day = t => { const d = new Date(t); return d.getDate() + '/' + (d.getMonth() + 1) + ' ' + two(d.getHours()) + ':' + two(d.getMinutes()); };
const fmt = n => n == null || isNaN(n) ? '-' : n >= 100 ? Math.round(n).toString() : n >= 10 ? n.toFixed(1) : n.toFixed(2);
const dur = ms => { const s = Math.round(ms / 1000); return s < 60 ? s + ' วินาที' : Math.floor(s / 60) + ' นาที ' + (s % 60) + ' วินาที'; };
const median = a => { const s = [...a].sort((x, y) => x - y); const m = s.length >> 1; return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2; };

/* ---------- connection status ---------- */
const conn = navigator.connection || navigator.mozConnection || navigator.webkitConnection;
const typeName = { wifi: 'WiFi', cellular: 'เน็ตมือถือ', ethernet: 'สายแลน', none: 'ไม่มีเน็ต', bluetooth: 'บลูทูธ', wimax: 'WiMAX', other: 'อื่นๆ', unknown: 'ไม่ทราบ' };
let meta = null;

function netType() {
  if (!conn) return 'ไม่ทราบ';
  const t = conn.type ? (typeName[conn.type] || conn.type) : '';
  const e = conn.effectiveType ? conn.effectiveType.toUpperCase() : '';
  return [t, e && ('ระดับ ' + e)].filter(Boolean).join(' ') || 'ไม่ทราบ';
}
function coloText() {
  if (!meta || !meta.colo) return 'ยังไม่ทราบ';
  const c = meta.colo;
  if (typeof c === 'object') return [c.city, c.cca2 || c.country].filter(Boolean).join(' · ') || c.iata || 'ไม่ทราบ';
  return c + (meta.city ? ' · ' + meta.city : '');
}
function showStatus() {
  const on = navigator.onLine;
  $('net').classList.toggle('off', !on);
  $('netText').textContent = on ? 'ออนไลน์ · ' + (conn && conn.type ? (typeName[conn.type] || conn.type) : 'เชื่อมต่อแล้ว') : 'ออฟไลน์';
  const rows = [
    ['ชนิดเน็ต', netType()],
    ['Chrome ประมาณความเร็ว', conn && conn.downlink ? conn.downlink + ' Mbps' : 'ไม่มีข้อมูล'],
    ['Chrome ประมาณ ping', conn && conn.rtt ? conn.rtt + ' ms' : 'ไม่มีข้อมูล'],
    ['ประหยัดเน็ต', conn && 'saveData' in conn ? (conn.saveData ? 'เปิด' : 'ปิด') : 'ไม่มีข้อมูล'],
    ['ผู้ให้บริการ', meta && meta.asOrganization ? meta.asOrganization : 'ยังไม่ทราบ'],
    ['เซิร์ฟเวอร์ที่วัด', coloText()]
  ];
  $('info').innerHTML = '';
  for (const [k, v] of rows) {
    const d = document.createElement('div');
    const s = document.createElement('span'); s.className = 'soft small'; s.textContent = k;
    const b = document.createElement('b'); b.textContent = v;
    d.append(s, b); $('info').append(d);
  }
}
async function loadMeta() {
  try {
    const r = await fetch(CF + '/meta', { cache: 'no-store' });
    if (r.ok) meta = await r.json();
  } catch {}
  showStatus();
}
addEventListener('online', () => { showStatus(); addLog('online'); });
addEventListener('offline', () => { showStatus(); addLog('offline'); });
if (conn && conn.addEventListener) conn.addEventListener('change', showStatus);

/* ---------- single ping ---------- */
let pingCount = 0;
async function ping(timeout = 3000) {
  const url = CF + '/__down?bytes=0&r=' + rnd();
  const ctl = new AbortController();
  const t = setTimeout(() => ctl.abort(), timeout);
  const t0 = performance.now();
  try {
    const r = await fetch(url, { cache: 'no-store', signal: ctl.signal });
    await r.arrayBuffer();
    let ms = performance.now() - t0;
    const e = performance.getEntriesByName(url).pop();
    if (e && e.requestStart > 0 && e.responseStart > e.requestStart) ms = e.responseStart - e.requestStart;
    const st = r.headers.get('server-timing');
    const m = st && st.match(/dur=([\d.]+)/);
    if (m) ms = Math.max(1, ms - parseFloat(m[1]));
    return ms;
  } catch { return null; }
  finally {
    clearTimeout(t);
    if (++pingCount % 100 === 0) try { performance.clearResourceTimings(); } catch {}
  }
}

/* ---------- anime scene ---------- */
const sc = $('scene');
const tiers = [
  [3, '1.1s', 'เดินต้วมเตี้ยม เน็ตยังช้า'],
  [15, '.62s', 'วิ่งเหยาะๆ'],
  [60, '.4s', 'วิ่งเต็มฝีเท้า'],
  [150, '.28s', 'วิ่งฉิว'],
  [Infinity, '.2s', 'เร็วแสง']
];
const tierOf = m => tiers.find(t => m < t[0]);
function scene(s, say) {
  sc.dataset.s = s;
  if (say != null) $('say').textContent = say;
}
let lastTier = null, liveLabel = '';
function live(v, unit, mode) {
  $('live').textContent = v == null ? '' : fmt(v) + ' ' + unit;
  if (!mode) return;
  const t = tierOf(v);
  if (t === lastTier) return;
  lastTier = t;
  sc.style.setProperty('--sp', t[1]);
  $('say').textContent = liveLabel + ' · ' + t[2];
}
function moodOf(r) {
  if (r.down >= 25 && r.ping < 80) return ['ok', 'เน็ตดีมาก'];
  if (r.down < 5 || r.ping > 200) return ['bad', 'เน็ตช้า'];
  return ['mid', 'เน็ตพอใช้'];
}
function tvShow(r) {
  const md = moodOf(r);
  const scr = $('tvScreen'); scr.innerHTML = '';
  const big = document.createElement('div'); big.className = 'tbig'; big.textContent = fmt(r.down);
  const sm = document.createElement('small'); sm.textContent = 'Mbps'; big.append(sm);
  const lab = document.createElement('div'); lab.className = 'tlab'; lab.textContent = 'ความเร็วโหลดลง';
  const row = document.createElement('div'); row.className = 'trow';
  for (const [k, v] of [['ขึ้น', r.up == null ? '-' : fmt(r.up)], ['ping', Math.round(r.ping)], ['jitter', Math.round(r.jitter)]]) {
    const sp = document.createElement('span'); sp.textContent = k + ' ';
    const b = document.createElement('b'); b.textContent = v; sp.append(b); row.append(sp);
  }
  const m = document.createElement('div'); m.className = 'tmood ' + md[0]; m.textContent = md[1];
  scr.append(big, lab, row, m);
  $('live').textContent = '';
  scene('tv', 'กดรีโมท เปิดทีวีดูผล');
}
function tvFail(msg) {
  const scr = $('tvScreen'); scr.innerHTML = '';
  const d = document.createElement('div'); d.className = 'tfail'; d.textContent = 'ไม่มีสัญญาณ';
  scr.append(d);
  $('live').textContent = '';
  scene('fail', msg);
}

/* ---------- download ---------- */
async function download(ms, cap, onLive) {
  let bytes = 0, stop = false, errs = 0;
  const ctls = new Set(), marks = [];
  const start = performance.now();
  async function worker(size) {
    while (!stop) {
      const ctl = new AbortController(); ctls.add(ctl);
      try {
        const r = await fetch(CF + '/__down?bytes=' + size + '&r=' + rnd(), { cache: 'no-store', signal: ctl.signal });
        if (!r.ok) throw new Error('http ' + r.status);
        const rd = r.body.getReader();
        for (;;) { const { done, value } = await rd.read(); if (done) break; bytes += value.length; if (bytes >= cap) { stop = true; ctls.forEach(c => c.abort()); break; } }
      } catch (e) { if (!stop && ++errs > 6) break; if (!stop) await sleep(300); }
      ctls.delete(ctl);
      if (bytes >= cap) stop = true;
      size = Math.min(size * 2, 1e7);
    }
  }
  const tick = setInterval(() => {
    const t = performance.now() - start; marks.push([t, bytes]);
    const old = marks.find(m => m[0] >= t - 1000) || marks[0];
    if (t > old[0]) onLive((bytes - old[1]) * 8 / ((t - old[0]) / 1000) / 1e6);
  }, 200);
  const ws = [worker(2e5), worker(1e6), worker(1e6)];
  await Promise.race([sleep(ms), Promise.all(ws)]);
  stop = true; ctls.forEach(c => c.abort()); clearInterval(tick);
  await Promise.allSettled(ws);
  const t = performance.now() - start;
  const skip = Math.min(1500, t * 0.3);
  const from = marks.find(m => m[0] >= skip) || marks[0] || [0, 0];
  if (!bytes) throw new Error('down');
  const mbps = t - from[0] > 300 ? (bytes - from[1]) * 8 / ((t - from[0]) / 1000) / 1e6 : bytes * 8 / (t / 1000) / 1e6;
  return { mbps, bytes };
}

/* ---------- upload ---------- */
function randomBlob(n) {
  const a = new Uint8Array(n);
  for (let i = 0; i < n; i += 65536) crypto.getRandomValues(a.subarray(i, Math.min(n, i + 65536)));
  return new Blob([a]);
}
function postOnce(blob, reg) {
  return new Promise((res, rej) => {
    const x = new XMLHttpRequest(); reg(x);
    x.open('POST', CF + '/__up?r=' + rnd());
    x.onload = () => x.status && x.status < 400 ? res(true) : rej(new Error('http ' + x.status));
    x.onerror = () => rej(new Error('net'));
    x.onabort = () => res(false);
    x.send(blob);
  });
}
async function upload(ms, cap, onLive) {
  const blobs = { s: randomBlob(25e4), m: randomBlob(1e6), l: randomBlob(4e6) };
  let bytes = 0, stop = false, errs = 0;
  const xs = new Set(), done = [];
  const start = performance.now();
  async function worker() {
    let b = blobs.s;
    while (!stop) {
      const t0 = performance.now();
      try {
        const ok = await postOnce(b, x => xs.add(x));
        if (ok) { bytes += b.size; if (bytes >= cap) stop = true; done.push([performance.now() - start, bytes]); onLive(b.size * 8 / ((performance.now() - t0) / 1000) / 1e6); }
        const took = performance.now() - t0;
        if (took < 700) b = b === blobs.s ? blobs.m : blobs.l;
      } catch { if (!stop && ++errs > 6) break; if (!stop) await sleep(300); }
    }
  }
  const ws = [worker(), worker()];
  await Promise.race([sleep(ms), Promise.all(ws)]);
  stop = true; xs.forEach(x => { try { x.abort(); } catch {} });
  await Promise.allSettled(ws);
  if (!bytes) throw new Error('up');
  const t = done[done.length - 1][0];
  const from = done.find(d => d[0] >= Math.min(1500, t * 0.3));
  const mbps = from && t - from[0] > 500 ? (bytes - from[1]) * 8 / ((t - from[0]) / 1000) / 1e6 : bytes * 8 / (t / 1000) / 1e6;
  return { mbps, bytes };
}

/* ---------- verdict ---------- */
function verdict(r) {
  const d = r.down, u = r.up ?? 0, p = r.ping, j = r.jitter;
  const items = [
    ['เปิดเว็บ แชท ส่งรูป', d >= 2 ? 2 : d >= 0.5 ? 1 : 0],
    ['ดูวิดีโอ HD', d >= 8 ? 2 : d >= 4 ? 1 : 0],
    ['ดูวิดีโอ 4K', d >= 30 ? 2 : d >= 20 ? 1 : 0],
    ['วิดีโอคอล', d >= 4 && u >= 3 && p < 100 && j < 30 ? 2 : d >= 1.5 && u >= 1 && p < 200 ? 1 : 0],
    ['เล่นเกมออนไลน์', p < 50 && j < 15 && (r.loss || 0) === 0 ? 2 : p < 100 && j < 30 ? 1 : 0],
    ['อัปโหลดคลิปหรือไลฟ์', u >= 10 ? 2 : u >= 4 ? 1 : 0]
  ];
  const word = ['ไม่ไหว', 'พอได้', 'ดี'], cls = ['bad', 'mid', 'ok'];
  $('verdict').innerHTML = '';
  for (const [k, v] of items) {
    const li = document.createElement('li');
    const a = document.createElement('span'); a.textContent = k;
    const b = document.createElement('b'); b.className = cls[v]; b.textContent = word[v];
    li.append(a, b); $('verdict').append(li);
  }
  $('vbox').hidden = false;
}

/* ---------- full test ---------- */
let testing = false;
async function runTest() {
  if (testing) return;
  testing = true;
  $('again').hidden = true; $('err').hidden = true; $('vbox').hidden = true;
  $('start').classList.add('on');
  await sleep(380);
  $('start').classList.remove('on');
  const res = { t: Date.now(), type: netType() };
  let used = 0;
  try {
    $('phase').textContent = 'กำลังวัด ping';
    scene('ping', 'เตรียมตัว วัด ping');
    await ping();
    const ps = []; let lost = 0;
    for (let i = 0; i < 12; i++) {
      const p = await ping();
      if (p == null) lost++; else { ps.push(p); live(p, 'ms'); }
      await sleep(120);
    }
    if (!ps.length) throw new Error('ping');
    res.ping = median(ps);
    res.jitter = ps.length > 1 ? ps.slice(1).reduce((s, p, i) => s + Math.abs(p - ps[i]), 0) / (ps.length - 1) : 0;
    res.loss = lost;

    $('phase').textContent = 'กำลังวัดความเร็วโหลดลง';
    liveLabel = 'วิ่งรอบโลก (โหลดลง)'; lastTier = null;
    scene('run'); live(0, 'Mbps', 'run');
    const dn = await download(8000, 40e6, v => live(v, 'Mbps', 'run'));
    res.down = dn.mbps; used += dn.bytes;

    $('phase').textContent = 'กำลังวัดความเร็วอัปโหลด';
    liveLabel = 'วิ่งกลับ (อัปโหลด)'; lastTier = null;
    scene('up'); live(0, 'Mbps', 'up');
    try {
      const up = await upload(8000, 15e6, v => live(v, 'Mbps', 'up'));
      res.up = up.mbps; used += up.bytes;
    } catch { res.up = null; }

    tvShow(res);
    $('phase').textContent = (lost ? 'ping หาย ' + lost + ' จาก 12 ครั้ง · ' : '') + 'วัดเสร็จ ' + clock(res.t);
    $('used').textContent = 'รอบนี้ใช้เน็ตไป ' + (used / 1e6).toFixed(0) + ' MB';
    verdict(res);
    const h = store.get('nc-hist', []); h.unshift(res); store.set('nc-hist', h.slice(0, 20)); showHist();
  } catch (e) {
    $('phase').textContent = 'วัดไม่สำเร็จ';
    tvFail('วัดไม่สำเร็จ');
    $('err').textContent = navigator.onLine ? 'ต่อเซิร์ฟเวอร์วัดความเร็วไม่ได้ ลองใหม่อีกครั้ง หรือเช็กว่าเน็ตใช้ได้ไหม' : 'ตอนนี้ไม่มีเน็ต ต่อเน็ตแล้วลองใหม่';
    $('err').hidden = false;
  }
  await sleep(1600);
  $('again').hidden = false; testing = false;
}
$('start').addEventListener('click', runTest);
$('again').addEventListener('click', runTest);

function showHist() {
  const h = store.get('nc-hist', []);
  const tb = $('hist'); tb.innerHTML = '';
  if (!h.length) { tb.innerHTML = '<tr><td colspan="5" class="soft">ยังไม่มีผล</td></tr>'; return; }
  for (const r of h) {
    const tr = document.createElement('tr');
    for (const v of [day(r.t), fmt(r.down), r.up == null ? '-' : fmt(r.up), r.ping == null ? '-' : Math.round(r.ping), r.type]) {
      const td = document.createElement('td'); td.textContent = v; tr.append(td);
    }
    tb.append(tr);
  }
}

/* ---------- watch mode ---------- */
let watching = false, timer = null, wakeLock = null, fails = 0, dropAt = null, okN = 0, allN = 0;
const pts = [];
let log = store.get('nc-log', []);

function addLog(kind, extra) {
  const e = { t: Date.now(), k: kind, ...extra };
  log.unshift(e); log = log.slice(0, 200); store.set('nc-log', log); showLog();
}
const logText = {
  start: () => 'เริ่มเฝ้าดู',
  stop: () => 'หยุดเฝ้าดู',
  drop: () => 'เน็ตหลุด',
  back: e => 'เน็ตกลับมา หลุดไป ' + dur(e.ms),
  slow: e => 'ช้ามาก ping ' + Math.round(e.ms) + ' ms',
  offline: () => 'มือถือบอกว่าไม่มีเน็ต',
  online: () => 'มือถือบอกว่ามีเน็ตแล้ว',
  hidden: () => 'พับหน้านี้ไว้ หยุดเช็กชั่วคราว',
  shown: e => 'กลับมาที่หน้านี้ ไม่ได้เช็กไป ' + dur(e.ms)
};
const logCls = { drop: 'bad', offline: 'bad', back: 'ok', online: 'ok', slow: 'mid', hidden: 'mid' };
function showLog() {
  const ul = $('log'); ul.innerHTML = '';
  if (!log.length) { ul.innerHTML = '<li class="soft">ยังไม่มีบันทึก</li>'; }
  for (const e of log.slice(0, 50)) {
    const li = document.createElement('li');
    const a = document.createElement('span'); a.className = logCls[e.k] || ''; a.textContent = (logText[e.k] || (() => e.k))(e);
    const b = document.createElement('span'); b.className = 'soft'; b.textContent = day(e.t).split(' ')[0] + ' ' + clock(e.t);
    li.append(a, b); ul.append(li);
  }
  $('sDrops').textContent = log.filter(e => e.k === 'drop').length;
}
$('clearLog').addEventListener('click', () => { log = []; store.set('nc-log', log); showLog(); });

async function check() {
  if (!watching) return;
  allN++;
  const p = navigator.onLine ? await ping(3000) : null;
  if (p == null) {
    fails++;
    if (fails === 2 && dropAt == null) { dropAt = Date.now() - 3000; addLog('drop'); }
    $('sNow').textContent = 'หลุด';
  } else {
    okN++;
    if (dropAt != null) { addLog('back', { ms: Date.now() - dropAt }); dropAt = null; }
    fails = 0;
    $('sNow').textContent = Math.round(p);
    if (p > 1000) addLog('slow', { ms: p });
  }
  pts.push(p); if (pts.length > 120) pts.shift();
  $('sUp').textContent = Math.round(okN / allN * 100);
  draw();
}

async function lockScreen() {
  if (!$('wake').checked || !('wakeLock' in navigator)) return;
  try { wakeLock = await navigator.wakeLock.request('screen'); } catch {}
}
function unlockScreen() { try { wakeLock && wakeLock.release(); } catch {} wakeLock = null; }
$('wake').addEventListener('change', () => { if (!watching) return; $('wake').checked ? lockScreen() : unlockScreen(); });

let hiddenAt = null;
document.addEventListener('visibilitychange', () => {
  if (!watching) return;
  if (document.hidden) { hiddenAt = Date.now(); addLog('hidden'); }
  else {
    if (hiddenAt) addLog('shown', { ms: Date.now() - hiddenAt });
    hiddenAt = null; lockScreen();
  }
});

$('watch').addEventListener('click', () => {
  watching = !watching;
  $('watch').textContent = watching ? 'หยุดเฝ้าดู' : 'เริ่มเฝ้าดู';
  if (watching) {
    fails = 0; dropAt = null; okN = 0; allN = 0; pts.length = 0;
    addLog('start'); lockScreen(); check(); timer = setInterval(check, 3000);
  } else {
    clearInterval(timer); unlockScreen();
    if (dropAt != null) { addLog('back', { ms: Date.now() - dropAt }); dropAt = null; }
    addLog('stop');
  }
});

const cv = $('chart');
function draw() {
  const w = cv.clientWidth, h = cv.clientHeight, dpr = devicePixelRatio || 1;
  if (!w) return;
  cv.width = w * dpr; cv.height = h * dpr;
  const g = cv.getContext('2d'); g.scale(dpr, dpr); g.clearRect(0, 0, w, h);
  const n = 120, bw = w / n;
  const max = Math.max(150, ...pts.filter(p => p != null));
  g.fillStyle = '#d6cfbf';
  g.fillRect(0, h - 1, w, 1);
  pts.forEach((p, i) => {
    const x = w - (pts.length - i) * bw;
    if (p == null) { g.fillStyle = '#b3261e'; g.fillRect(x, 0, Math.max(1, bw - 1), h); }
    else { const bh = Math.max(2, p / max * (h - 18)); g.fillStyle = p > 300 ? '#9a6400' : '#151412'; g.fillRect(x, h - bh, Math.max(1, bw - 1), bh); }
  });
  g.fillStyle = '#6b665c'; g.font = '12px "IBM Plex Sans Thai", sans-serif';
  g.fillText('สูงสุด ' + Math.round(max) + ' ms', 6, 14);
}
const ro = new ResizeObserver(draw); ro.observe(cv);

showStatus(); showLog(); showHist(); loadMeta();
const q = new URLSearchParams(location.search);
if (q.get('still')) sc.classList.add('still');
const demo = q.get('demo');
const sample = { down: 85.4, up: 32.1, ping: 24, jitter: 6 };
if (demo === 'ping') scene('ping', 'ตัวอย่าง: เตรียมตัว วัด ping');
if (demo === 'run' || demo === 'up') { liveLabel = demo === 'run' ? 'ตัวอย่าง: วิ่งรอบโลก (โหลดลง)' : 'ตัวอย่าง: วิ่งกลับ (อัปโหลด)'; scene(demo); live(85.4, 'Mbps', demo); }
if (demo === 'tv') tvShow(sample);
if (demo === 'fail') tvFail('ตัวอย่าง: วัดไม่สำเร็จ');
}
