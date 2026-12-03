import { CaptureQuality } from './quality.js';
import { shutterFeedback, resultFeedback } from './shutter.js';
import { captureBurst } from './burst.js';
// Kartenkiste app: scan -> add to the collection, collection list, backup file, help, first-start intro.
// The engine (OpenCV, OCR, card data) loads from Cache Storage after the first start (engine.js); the collection lives in
// IndexedDB (store.js). UI text German, English through t() (i18n.js, tools/i18n/README.md).

import { registerWorker, ensureData, loadEngine, requestPersist, storageInfo, installedManifest } from './engine.js';
import { recognize } from './pipeline.js';
import { guideRect } from './detect.js';
import * as store from './store.js';
import { saveBackup, readBackup } from './backup.js';
import { initCsv, openCsv } from './csv.js';
import { loadMigrations, applyMigrations, migrationText } from './migrate.js';
import * as collView from './collview.js';
import { LiveHint } from './live.js';
import { helpHtml, INSTALL, SCAN_TIPS } from './help.js';
import { zubehoerHtml, categoryHtml } from './zubehoer.js';
import { ping, counterOn, setCounter } from './zaehler.js';
import { loadPrices, refreshPrices, priceNow, priceOf, fmtPrice, totalOf, pricesAt, stale, CUR } from './prices.js';
import * as storage from './storage.js';
import * as decks from './decks.js';
import { RELEASES, newestId, since } from './changelog.js';
import { initTyping, openTyping } from './typing.js';
import { initDeckUi, renderDecks, addCardTo } from './deckui.js';
import { formatsHtml } from './commander.js';
import { initLifeUi, loadLifeState, renderLife, leaveLife, refreshLife } from './lifeui.js';
import { initStorageUi, openSorting, openStorage, entryBox, bindEntryBox, sectionToast, systemChoice } from './storeui.js';
import * as sync from './sync.js';
import { t, tn, lang, langChosen, LOCALE, isEn, guessLang, setLang, translateDom } from './i18n.js';

const $ = id => document.getElementById(id);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const imgUrl = (id, size = 'normal') => `https://cards.scryfall.io/${size}/front/${id[0]}/${id[1]}/${id}.jpg`;
const params = new URLSearchParams(location.search);
const ua = navigator.userAgent;
const isIOS = /iPhone|iPad|iPod/.test(ua) || (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1);
const isAndroid = /Android/.test(ua);
const standalone = () => matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;
const GONE_TAG = `<span class="proxy gone">${t('bei Scryfall entfernt')}</span>`;
const fmtDate = iso => { try { return new Date(iso).toLocaleDateString(LOCALE, { day: 'numeric', month: 'long', year: 'numeric' }); } catch { return iso; } };
// names of the card languages in the UI language (the name LANG_DE stays: typing.js gets it under that name)
const LANG_DE = { en: t('Englisch'), de: t('Deutsch'), fr: t('Französisch'), it: t('Italienisch'), es: t('Spanisch'), pt: t('Portugiesisch'), ja: t('Japanisch'), ko: t('Koreanisch'), ru: t('Russisch'), zhs: t('Chinesisch'), zht: t('Chinesisch (trad.)'), ph: t('Phyrexianisch') };
const CONF = { high: [t('Sicher erkannt'), 'ok'], medium: [t('Wahrscheinlich richtig'), 'mid'], low: [t('Unsicher, bitte prüfen'), 'bad'], none: [t('Nicht erkannt'), 'bad'] };

// English: static texts of index.html, the install manifest and the page description (index.html itself stays German)
if (isEn) {
  translateDom(document.body);
  document.querySelector('link[rel=manifest]')?.setAttribute('href', 'manifest-en.webmanifest');
  document.querySelector('meta[name=description]')?.setAttribute('content', 'Scan your cards and keep your collection on your phone. By GonzooTV.');
}

let ctx = null;            // recognition engine
let stream = null;
let logEnabled = false;    // dev server only (/log): scans are reported for the test runs
let installPrompt = null;  // Android: beforeinstallprompt
let reminderShown = false;
let scanning = false;
const live = new LiveHint($('video'), $('overlay'), onHint);
const captureQuality = new CaptureQuality(navigator.deviceMemory);

// ---- small UI helpers -------------------------------------------------------------------------------------------------
let toastTimer = 0;
function toast(html, { ms = 3500, action = null } = {}) {
  const t = $('toast');
  t.innerHTML = `<span>${html}</span>${action ? `<button>${esc(action.label)}</button>` : ''}`;
  if (action) t.querySelector('button').onclick = e => { e.stopPropagation(); t.hidden = true; action.run(); };
  t.onclick = () => { t.hidden = true; };   // a tap closes it
  t.hidden = false;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => { t.hidden = true; }, ms);
}
// iOS home-screen apps can size the fixed body shorter than the window (Gonzo's screenshot 03.12.: an empty strip under the
// tabs). Only then the body gets the window height; everywhere else nothing changes.
function fitShell() {
  const b = document.body;
  b.style.height = '';
  if (innerHeight - b.getBoundingClientRect().height > 8) b.style.height = innerHeight + 'px';
}
addEventListener('resize', fitShell);
addEventListener('orientationchange', () => setTimeout(fitShell, 300));
fitShell();

function chip(text, kind = '') {
  const c = $('chip');
  if (c.textContent === text) return;
  console.log('chip ' + text);
  c.textContent = text; c.className = 'chip status ' + kind;   // floats over the top while something loads, fades out at "Bereit"
  if (!ctx && stream) onHint('idle');   // the hint over the camera shows the loading stage too
  stage(text);
}
// test server only: every loading stage goes to /log, so a start that hangs on the phone shows where
let stageT0 = performance.now(), lastStage = '';
function stage(text) {
  const key = text.replace(/\d+ %/, m => (Math.floor(parseInt(m) / 25) * 25) + ' %');   // progress in 25 % steps
  if (key === lastStage) return;
  lastStage = key;
  sendLog('stage', { stage: text, ms: Math.round(performance.now() - stageT0) });
}

// beforeClose() -> false keeps the sheet open (asked by ×, a tap beside the sheet and every closeSheet() call)
function openSheet(html, onClose = null, { beforeClose = null } = {}) {
  const s = $('sheet'), b = $('sheet-body');
  // the × sits in its own bar above the scrolling part: floating over the text it hid prices and dates (Gonzo 2026-12-03)
  b.innerHTML = `<div class="sheet-bar"><button class="sheet-close" aria-label="${t('Schließen')}">×</button></div><div class="sheet-scroll">${html}</div>`;
  s.hidden = false;
  s._onClose = onClose;
  s._beforeClose = beforeClose;
  b.querySelector('.sheet-close').onclick = () => closeSheet();
  b.onclick = null; b.onchange = null;
  b.querySelector('.sheet-scroll').scrollTop = 0;
  return b;
}
function closeSheet(force = false) {
  const s = $('sheet');
  if (s.hidden) return true;
  if (!force && s._beforeClose && !s._beforeClose()) return false;
  s._beforeClose = null;
  s.hidden = true;
  $('sheet-body').innerHTML = '';
  const f = s._onClose; s._onClose = null;
  if (f) f();
  return true;
}
$('sheet').addEventListener('click', e => { if (e.target === $('sheet')) closeSheet(); });

// ---- screens --------------------------------------------------------------------------------------------------------
let current = 'scan';
function show(name) {
  if (current === 'life' && name !== 'life') leaveLife();
  current = name;
  for (const s of ['scan', 'coll', 'decks', 'life', 'shop', 'help']) $('screen-' + s).hidden = s !== name;
  for (const b of document.querySelectorAll('.tabs button')) b.classList.toggle('on', b.dataset.screen === name);
  if (name === 'scan') { maybeStartCamera(); } else { stopCamera(); }
  if (name === 'coll') renderCollection();
  if (name === 'decks') renderDecks();
  if (name === 'life') renderLife();
  if (name === 'shop') {
    const el = $('screen-shop');
    el.innerHTML = zubehoerHtml();
    el.onclick = e => { const b = e.target.closest('[data-cat]'); if (b) openSheet(categoryHtml(b.dataset.cat)); };
  }
  if (name === 'help') renderHelp();
  document.querySelector('main').scrollTo(0, 0);   // the page itself never scrolls (app shell), only <main>
}
for (const b of document.querySelectorAll('.tabs button')) b.onclick = () => show(b.dataset.screen);
$('go-coll').onclick = () => show('coll');

// ---- camera + live hint -----------------------------------------------------------------------------------------------
let cameraStarting = false;   // the camera permission prompt may be open: "Was ist neu?" waits for it
let cameraEpoch = 0;
async function startCamera() {
  if (stream) return true;
  if (cameraStarting || document.hidden || current !== 'scan') return false;
  cameraStarting = true;
  const epoch = cameraEpoch;
  let candidate = null;
  try {
    candidate = await navigator.mediaDevices.getUserMedia({ audio: false, video: {
      facingMode: { ideal: 'environment' },
      width: { ideal: 3840 }, height: { ideal: 2160 },
      frameRate: { ideal: 15, max: 24 },
    } });
    // Permission requests can resolve after leaving the camera or backgrounding the app.
    if (epoch !== cameraEpoch || document.hidden || current !== 'scan') {
      candidate.getTracks().forEach(t => t.stop());
      return false;
    }
    stream = candidate;
    const v = $('video');
    v.srcObject = stream;
    await v.play();
    if (epoch !== cameraEpoch || stream !== candidate) return false;
    await boostResolution(candidate.getVideoTracks()[0]);   // best effort, never fails the stream
    if (epoch !== cameraEpoch || stream !== candidate) return false;
    setupCamTools(candidate.getVideoTracks()[0]);
    $('cam-start').hidden = true;
    $('scan-note').textContent = '';
    store.setMeta('cameraOk', true).catch(e => console.warn('camera preference', e));
    placeGuide();
    updateShutter();
    if (ctx) live.start(ctx.cv);
    $('hint').hidden = false;
    onHint(ctx ? 'searching' : 'idle');
    return true;
  } catch (e) {
    candidate?.getTracks().forEach(t => t.stop());
    resetCamTools();
    if (epoch !== cameraEpoch) return false;
    if (stream === candidate) stream = null;
    $('video').srcObject = null;
    $('cam-start').hidden = false;
    $('scan-note').innerHTML = e && e.name === 'NotAllowedError'
      ? t('Die Kamera ist nicht erlaubt. Erlaube sie in den Einstellungen des Handys für diese App und tippe dann auf „Kamera starten“.')
      : t('Die Kamera startet nicht: {msg}', { msg: esc(e?.message || e) });
    updateShutter();
    return false;
  } finally {
    cameraStarting = false;
    if (epoch !== cameraEpoch && current === 'scan' && !document.hidden) maybeStartCamera();
  }
}
function stopCamera() {
  cameraEpoch++;
  live.stop();
  resetCamTools();
  if (stream) { stream.getTracks().forEach(t => t.stop()); stream = null; }
  $('video').srcObject = null;
  $('cam-start').hidden = false;
  $('hint').hidden = true;
  updateShutter();
}
async function maybeStartCamera() {
  if (current !== 'scan' || stream || cameraStarting || document.hidden || !$('intro').hidden) return;
  if (await store.getMeta('cameraOk', false)) startCamera();
}
$('cam-start').onclick = () => startCamera();
document.addEventListener('visibilitychange', () => { if (document.hidden) stopCamera(); else maybeStartCamera(); });

// ---- best resolution, zoom, torch (optional browser features: every call is guarded, a failure never blocks the camera) ----
// Safari often delivers 1080x1920 for an ideal-4K request; the track capabilities tell what the sensor can do.
async function boostResolution(track) {
  try {
    const caps = track?.getCapabilities?.();
    const maxW = caps?.width?.max, maxH = caps?.height?.max;
    if (!maxW || !maxH || !track.applyConstraints) return;
    const px = () => { const st = track.getSettings?.() || {}; return (st.width || 0) * (st.height || 0); };
    const start = track.getSettings?.() || {};
    let bestPx = px(), best = { width: start.width, height: start.height };
    if (bestPx >= maxW * maxH) return;
    const long = Math.max(maxW, maxH), short = Math.min(maxW, maxH);
    const portraitNow = (start.height || 0) >= (start.width || 0);
    const pairs = portraitNow ? [[short, long], [long, short]] : [[long, short], [short, long]];
    for (const [width, height] of pairs) {
      try {
        await track.applyConstraints({ width: { ideal: width }, height: { ideal: height }, frameRate: { ideal: 15, max: 24 } });
        if (px() > bestPx) { bestPx = px(); const st = track.getSettings(); best = { width: st.width, height: st.height }; }
      } catch (e) { console.warn('resolution try', width, height, e); }
    }
    const now = track.getSettings?.() || {};
    if (best.width && (now.width !== best.width || now.height !== best.height)) {
      try { await track.applyConstraints({ width: { ideal: best.width }, height: { ideal: best.height }, frameRate: { ideal: 15, max: 24 } }); } catch (e) { console.warn('resolution restore', e); }
    }
    const end = track.getSettings?.() || {};
    sendLog('camera', { from: `${start.width}x${start.height}`, to: `${end.width}x${end.height}`, max: `${maxW}x${maxH}` });
  } catch (e) { console.warn('boostResolution', e); }
}
const camTools = { track: null, zoomLevels: [], zoomIdx: 0, torch: false };
function resetCamTools() {
  Object.assign(camTools, { track: null, zoomLevels: [], zoomIdx: 0, torch: false });
  $('zoom-btn').hidden = true; $('torch-btn').hidden = true;
  $('zoom-btn').textContent = '1×';
  $('torch-btn').setAttribute('aria-pressed', 'false');
}
function setupCamTools(track) {
  resetCamTools();
  try {
    const caps = track?.getCapabilities?.();
    if (!caps) return;
    camTools.track = track;
    if (caps.zoom && Number.isFinite(caps.zoom.max)) {
      const lo = Math.max(1, caps.zoom.min || 1), hi = caps.zoom.max;
      const levels = [lo, ...[2, 3].filter(z => z > lo && z <= hi + 0.01)];
      if (levels.length > 1) { camTools.zoomLevels = levels; $('zoom-btn').hidden = false; }
    }
    if (caps.torch) $('torch-btn').hidden = false;
  } catch (e) { console.warn('camera tools', e); }
}
$('zoom-btn').onclick = async () => {
  const t = camTools;
  if (!t.track || t.zoomLevels.length < 2) return;
  const next = (t.zoomIdx + 1) % t.zoomLevels.length;
  try {
    await t.track.applyConstraints({ advanced: [{ zoom: t.zoomLevels[next] }] });
    t.zoomIdx = next;
    $('zoom-btn').textContent = Math.round(t.zoomLevels[next]) + '×';
  } catch (e) { console.warn('zoom', e); }
};
$('torch-btn').onclick = async () => {
  const t = camTools;
  if (!t.track) return;
  try {
    await t.track.applyConstraints({ advanced: [{ torch: !t.torch }] });
    t.torch = !t.torch;
    $('torch-btn').setAttribute('aria-pressed', String(t.torch));
  } catch (e) { console.warn('torch', e); }
};

function placeGuide() {
  const v = $('video'), g = $('guide');
  const fw = v.videoWidth, fh = v.videoHeight;
  if (!fw) { g.style.display = 'none'; return; }
  const [x0, y0, x1, y1] = guideRect(fw, fh);
  const box = v.getBoundingClientRect(), sc = Math.max(box.width / fw, box.height / fh);
  const ox = (box.width - fw * sc) / 2, oy = (box.height - fh * sc) / 2;
  Object.assign(g.style, { display: 'block', left: ox + x0 * fw * sc + 'px', top: oy + y0 * fh * sc + 'px', width: (x1 - x0) * fw * sc + 'px', height: (y1 - y0) * fh * sc + 'px' });
}
addEventListener('resize', () => stream && placeGuide());
$('video').addEventListener('loadedmetadata', () => { placeGuide(); updateShutter(); });
$('video').addEventListener('resize', () => stream && placeGuide());
$('video').addEventListener('loadeddata', updateShutter);

// "Näher ran": a found card that covers less than this share of the guide rectangle's area (hint only, the shutter stays usable)
const SMALL_CARD_RATIO = 0.45;
// automatic trigger: quad still for this many ticks in a row (corner movement below AUTO_STILL_MOVE of the frame diagonal),
// and after a scan the card must be gone for AUTO_REARM_TICKS ticks before the next automatic scan
const AUTO_STILL_TICKS = 3, AUTO_STILL_MOVE = 0.015, AUTO_REARM_TICKS = 2;
let hintState = 'idle', cardSmall = false, autoOn = false;
const auto = { prev: null, still: 0, gone: 0, needGone: false };
const quadArea = q => Math.abs(q.reduce((a, [x, y], i) => { const [x2, y2] = q[(i + 1) % q.length]; return a + x * y2 - x2 * y; }, 0)) / 2;
function quadMove(a, b, fw, fh) {   // largest distance of a corner of b to the nearest corner of a, as share of the frame diagonal
  const diag = Math.hypot(fw, fh);
  return Math.max(...b.map(([x, y]) => Math.min(...a.map(([u, v]) => Math.hypot((x - u) * fw, (y - v) * fh))))) / diag;
}
function onHint(state) {
  hintState = state;
  if (state !== 'found') cardSmall = false;
  if (state === 'idle') Object.assign(auto, { prev: null, still: 0, gone: 0 });
  renderHint();
}
function renderHint() {
  const h = $('hint'), state = hintState, failed = $('guide').classList.contains('fail');
  $('guide').classList.toggle('found', state === 'found' && !cardSmall && !failed);
  if (failed) { h.className = 'hint'; h.textContent = t('Karte nicht lesbar'); return; }
  if (!ctx) { h.className = 'hint'; h.textContent = $('chip').textContent || t('Erkennung startet …'); return; }
  if (state === 'found' && cardSmall) { h.className = 'hint near'; h.textContent = t('Näher ran: Die Karte soll den Rahmen füllen'); }
  else if (state === 'found') { h.className = 'hint found'; h.textContent = t('Karte erkannt ✓ Jetzt auslösen'); }
  else { h.className = 'hint'; h.textContent = t('Karte in den Rahmen legen'); }
}
function onTick(found, quad) {
  const v = $('video'), fw = v.videoWidth, fh = v.videoHeight;
  let small = false;
  if (found && quad && fw) {
    const [x0, y0, x1, y1] = guideRect(fw, fh);
    small = quadArea(quad) / ((x1 - x0) * (y1 - y0)) < SMALL_CARD_RATIO;
  }
  if (small !== cardSmall) { cardSmall = small; renderHint(); }
  // automatic trigger
  if (!found || !quad) {
    auto.prev = null; auto.still = 0;
    if (++auto.gone >= AUTO_REARM_TICKS) auto.needGone = false;
    return;
  }
  auto.gone = 0;
  const move = auto.prev ? quadMove(auto.prev, quad, fw, fh) : Infinity;
  auto.prev = quad;
  auto.still = move < AUTO_STILL_MOVE ? auto.still + 1 : 0;
  if (!autoOn || auto.needGone || small || scanning || !$('sheet').hidden || !$('intro').hidden || current !== 'scan') return;
  if (auto.still >= AUTO_STILL_TICKS) { auto.still = 0; shoot(true); }
}
live.onTick = onTick;
$('auto-scan').onchange = e => {
  autoOn = e.target.checked;
  store.setMeta('autoScan', autoOn).catch(err => console.warn('autoScan preference', err));
};
function updateShutter() { const v = $('video'); $('shutter').disabled = !(ctx && stream && v.readyState >= 2 && v.videoWidth && v.videoHeight) || scanning; }

// ---- scanning ---------------------------------------------------------------------------------------------------------
async function scanFrame() {
  const v = $('video');
  if (!ctx || !stream || scanning || v.readyState < 2 || !v.videoWidth || !v.videoHeight) return null;
  const epoch = cameraEpoch;
  scanning = true; updateShutter();
  live.pause(true);
  const { cv } = ctx;
  let c = null, src = null, r = null;
  try {
    $('cam').classList.add('busy');
    c = document.createElement('canvas');
    let copyMs = 0, pixels = 0, feedbackSent = false, winner = null, burstMs = 0;
    // burst: a few frames, keep the sharpest one without glare on the title (falls back to one plain frame on any problem)
    if (typeof createImageBitmap === 'function' && !params.get('noburst')) {
      try {
        const g0 = guideRect(v.videoWidth, v.videoHeight);
        const q = live.state === 'found' && live.quad ? live.quad : null;
        const xs = q ? q.map(p => p[0]) : [], ys = q ? q.map(p => p[1]) : [];
        const region = q ? [Math.max(0, Math.min(...xs)), Math.max(0, Math.min(...ys)), Math.min(1, Math.max(...xs)), Math.min(1, Math.max(...ys))] : g0;
        winner = await captureBurst(v, { size: captureQuality.size(v.videoWidth, v.videoHeight), region, alive: () => epoch === cameraEpoch && !document.hidden && current === 'scan',
          onFirst: () => { shutterFeedback(v); feedbackSent = true; } });
        if (winner) burstMs = winner.ms;
        if (winner) sendLog('burst', { scores: winner.scores, picked: winner.index });
      } catch (e) {
        console.warn('burst capture, using a single frame', e);
        winner = null;
      }
      if (epoch !== cameraEpoch || document.hidden || current !== 'scan') { try { winner?.bitmap.close(); } catch { /* */ } return null; }
    }
    try {
      for (let attempt = 0; attempt < 2; attempt++) {
        const size = captureQuality.size(v.videoWidth, v.videoHeight);
        pixels = size.width * size.height;
        try {
          const t = performance.now();
          c.width = size.width; c.height = size.height;
          const g = c.getContext('2d');
          let drew = false;
          if (winner) {
            try { g.drawImage(winner.bitmap, 0, 0, c.width, c.height); drew = true; } catch (e) { console.warn('burst draw, using a single frame', e); }
            try { winner.bitmap.close(); } catch { /* */ }
            winner = null;
          }
          if (!drew) g.drawImage(v, 0, 0, c.width, c.height);
          copyMs = burstMs + performance.now() - t;
          if (!feedbackSent) { shutterFeedback(v); feedbackSent = true; }
          await new Promise(resolve => setTimeout(resolve, 0));
          if (epoch !== cameraEpoch || document.hidden || current !== 'scan') return null;
          const readStart = performance.now();
          src = cv.imread(c);
          copyMs += performance.now() - readStart;
          break;
        } catch (e) {
          const allocationError = e instanceof RangeError || /memory|allocat|enlarge/i.test(String(e?.message || e));
          if (attempt || !allocationError || !captureQuality.lower(pixels)) throw e;
          c.width = c.height = 0;
          burstMs = 0;
          toast(t('Die Bildgröße wurde an den verfügbaren Speicher angepasst.'));
        }
      }
    } finally {
      try { winner?.bitmap.close(); } catch { /* */ }
    }
    r = await recognize(ctx, { src, guide: guideRect(src.cols, src.rows), keepWarp: logEnabled });
    captureQuality.record(pixels, v.videoWidth * v.videoHeight, copyMs, r.confidence);
    if (logEnabled) sendScanLog(r, src);
    return epoch === cameraEpoch && current === 'scan' && !document.hidden ? r : null;
  } catch (e) {
    console.error(e);
    toast(t('Beim Erkennen ist ein Fehler passiert. Du kannst es erneut versuchen: {msg}', { msg: esc(e?.message || e) }));
    return null;
  } finally {
    try { src?.delete(); } catch (e) { console.warn('scan cleanup', e); }
    try { r?.warped?.delete(); } catch (e) { console.warn('warp cleanup', e); }
    if (c) { c.width = 0; c.height = 0; }
    $('cam').classList.remove('busy');
    scanning = false; updateShutter();
    live.pause(false);
  }
}
// one path for the shutter button and the automatic trigger; a card that was just scanned is not scanned again by the
// automatic until it has left the picture (auto.needGone)
async function shoot(fromAuto = false) {
  if (scanning) return;
  auto.needGone = true; auto.gone = 0; auto.still = 0;
  if (fromAuto) sendLog('autoscan-fire', { ticks: live.ticks });
  const r = await scanFrame();
  if (window.__kk) window.__kk.scans++;
  if (r) { live.pause(true); showResult(r); }
}
$('shutter').onclick = () => shoot();

function cardOf(i) {
  const row = ctx.db.row(i);
  const rel = row.rel ? String(row.rel) : '';   // released as yyyymmdd
  return { i, card_id: row.id, name: row.name, printed_name: row.printed_name, set_code: row.set_code, collector_number: row.collector_number, lang: row.lang,
    rel: rel.length === 8 ? `${rel.slice(0, 4)}-${rel.slice(4, 6)}-${rel.slice(6)}` : rel, oracle: row.oracle, oracle_id: ctx.db.oracleId(row.oracle) };
}
/** cardOf by Scryfall card id -> null while the card data is not loaded or the id is unknown (deck prices, deckui.js) */
function cardById(id) {
  if (!ctx?.db || !id) return null;
  const i = ctx.db.indexOfId(id);
  return i >= 0 ? cardOf(i) : null;
}

// result sheet: the best card (or the one picked by hand) with add / other version / discard
function showResult(r) {
  const best = r.detected && r.candidates?.length && r.confidence !== 'none' ? r.candidates[0] : null;
  resultFeedback(best ? 'ok' : 'fail', $('cam'));
  if (!best) {
    // the camera frame blinks red twice and stays red while this sheet is open (Gonzo 2026-12-04: "App bekommt Rot")
    const gd = $('guide');
    gd.classList.remove('found'); gd.classList.add('fail'); renderHint();
    const b = openSheet(`<h2>${t('Keine Karte erkannt')}</h2>
      <p>${r.detected ? t('Die App hat eine Karte gefunden, aber nicht lesen können.') : t('Die App hat im Bild keine Karte gefunden.')}
      ${t('Lege die Karte auf eine dunkle, ruhige Unterlage und warte, bis der Rahmen grün wird.')}</p>
      <div class="buttons"><button class="primary" data-act="again">${t('Nochmal scannen')}</button><button data-act="search">${t('Karte suchen')}</button></div>`, () => { gd.classList.remove('fail'); renderHint(); live.pause(false); });
    b.querySelector('[data-act=again]').onclick = closeSheet;
    b.querySelector('[data-act=search]').onclick = () => openSearch();
    return;
  }
  const alts = r.candidates.slice(1).map(c => c.i);
  showCard(cardOf(best.i), { confidence: r.confidence, alts });
}

// adds copies to the collection (shared by scan, typing, decks) -> { entry, events }; proxy marks the entry (it counts for the whole entry)
async function addToCollection(card, { qty = 1, foil = 0, proxy = 0 } = {}) {
  const before = store.items.get(store.keyOf(card.card_id, foil));
  let e = await store.addCard(card, { foil, qty });
  if (proxy && (!before || before.proxy)) e = await store.setProxy(e.key, true);
  else if (proxy) toast(t('Diese Karte ist schon als echte Karte in der Sammlung. Setze „Proxy“ in der Karte selbst, wenn alle Exemplare Proxys sind.'), { ms: 6000 });
  const events = await storage.placeCopies();
  if (events.length) setTimeout(() => sectionToast(events), 800);
  checkReminder(true);
  return { entry: store.items.get(e.key) || e, events };
}
let scanDeckId = null;   // deck mode: a scanned copy goes into the collection and this deck
const scanDeck = () => (scanDeckId && store.decks.has(scanDeckId) ? scanDeckId : null);
async function setScanDeck(id) { scanDeckId = id; await store.setMeta('scanDeck', id); renderScanDeck(); }
function renderScanDeck() {
  const el = $('scan-deck'), d = scanDeck() && store.decks.get(scanDeck());
  el.innerHTML = d ? `<span>${t('Scannt ins Deck <b>{name}</b>', { name: esc(d.name) })}</span><button class="xs" data-act="off">${t('Aus')}</button>` : '';
  el.hidden = !d;
  if (d) el.querySelector('[data-act=off]').onclick = () => setScanDeck(null);
}
const collectionTarget = () => ({ label: t('Zur Sammlung hinzufügen'), addLabel: t('Zur Sammlung hinzufügen'), add: async (card, o) => {
  const { entry } = await addToCollection(card, o);
  if (!o.quiet) toast(t('Hinzugefügt: <b>{name}</b> (jetzt {n}×)', { name: esc(card.printed_name || card.name), n: entry.qty }));
} });

function showCard(card, { confidence = null, alts = [], qty = 1, foil = 0 } = {}) {
  const [label, cls] = confidence ? CONF[confidence] : [t('Von dir gewählt'), 'ok'];
  const name = card.printed_name || card.name;
  const have = (store.items.get(store.keyOf(card.card_id, 0))?.qty || 0) + (store.items.get(store.keyOf(card.card_id, 1))?.qty || 0);
  const b = openSheet(`
    <div class="result">
      <img class="cardimg" crossorigin="anonymous" src="${imgUrl(card.card_id)}" alt="${esc(name)}">
      <div class="result-info">
        <h2>${esc(name)}</h2>
        ${card.printed_name && card.printed_name !== card.name ? `<div class="small">${esc(card.name)}</div>` : ''}
        <div class="small">${esc(card.set_code.toUpperCase())} #${esc(card.collector_number)} · ${esc(LANG_DE[card.lang] || card.lang)}</div>
        <div class="conf ${cls}">${label}</div>
        ${have ? `<div class="small">${t('Schon in der Sammlung: {n}×', { n: have })}</div>` : ''}
        <div class="small" data-price>${navigator.onLine ? t('Preis wird geladen …') : ''}</div>
        <div class="row">
          <div class="stepper"><button data-act="minus" aria-label="${t('weniger')}">−</button><b data-qty>${qty}</b><button data-act="plus" aria-label="${t('mehr')}">+</button></div>
          <label class="check"><input type="checkbox" data-foil ${foil ? 'checked' : ''}> Foil</label>
          <label class="check"><input type="checkbox" data-proxy> Proxy</label>
        </div>
      </div>
    </div>
    <div class="buttons stack">
      <button class="primary" data-act="add">${scanDeck() ? esc(t('In Sammlung und Deck „{name}“', { name: store.decks.get(scanDeck()).name })) : t('Zur Sammlung hinzufügen')}</button>
      ${scanDeck() ? `<button data-act="addonly">${t('Nur in die Sammlung')}</button>` : ''}
      ${scanDeck() && storage.rolesReady() && card.oracle_id && !store.decks.get(scanDeck()).commanders.some(c => c.oracle_id === card.oracle_id) ? `<button data-act="addcmd">${t('Als Commander des Decks')}</button>` : ''}
      <button data-act="other">${t('Andere Version wählen')}</button>
      <button data-act="discard" class="ghost">${t('Verwerfen')}</button>
    </div>`, () => live.pause(false));
  let n = qty;
  const q = b.querySelector('[data-qty]');
  b.querySelector('[data-act=minus]').onclick = () => { n = Math.max(1, n - 1); q.textContent = n; };
  b.querySelector('[data-act=plus]').onclick = () => { n = Math.min(99, n + 1); q.textContent = n; };
  b.querySelector('[data-act=discard]').onclick = closeSheet;
  // live price (Scryfall), only when online; follows the foil switch
  const priceEl = b.querySelector('[data-price]');
  const showPrice = () => { const p = priceOf({ card_id: card.card_id, foil: b.querySelector('[data-foil]').checked ? 1 : 0 }); priceEl.textContent = p ? t('Preis: {price}', { price: fmtPrice(p) }) : t('Kein Preis bei Scryfall'); };
  if (navigator.onLine) priceNow(card).then(p => { if (priceEl.isConnected) { if (p !== null || priceOf({ card_id: card.card_id, foil: 0 })) showPrice(); else priceEl.textContent = ''; } });
  b.querySelector('[data-foil]').addEventListener('change', () => { if (priceEl.textContent) showPrice(); });
  b.querySelector('[data-act=other]').onclick = () => openVersions(card, alts, { qty: n, foil: b.querySelector('[data-foil]').checked ? 1 : 0 });
  const doAdd = async (toDeck, asCommander = false) => {
    const foilNow = b.querySelector('[data-foil]').checked ? 1 : 0, proxy = b.querySelector('[data-proxy]').checked ? 1 : 0;
    if (asCommander) { const ok = await addCardTo(scanDeck(), card, { qty: 1, foil: foilNow, proxy, own: true, commander: true }); if (ok === false) return; closeSheet(); return; }
    const { entry: e, events } = await addToCollection(card, { foil: foilNow, qty: n, proxy });
    if (toDeck) await decks.addCard(scanDeck(), card, n);
    closeSheet();
    const fresh = e.copies.slice(-n);
    const where = fresh.some(c => storage.hintOf(e, c) === 'binder') ? t('gehört in den Ordner ({price})', { price: fmtPrice(priceOf(e)) })
      : fresh[0]?.h ? t('Fach: {name}', { name: esc(storage.sectionName(fresh[0].h)) }) : '';
    toast(`${t('Hinzugefügt: <b>{name}</b>', { name: esc(name) })}${e.qty > n ? t(' (jetzt {n}×)', { n: e.qty }) : ''}${toDeck ? t(' · Deck „{name}“', { name: esc(store.decks.get(scanDeck()).name) }) : ''}${where ? '<br><span class="small">' + where + '</span>' : ''}`, {
      action: { label: t('Rückgängig'), run: async () => { await store.setQty(e.key, e.qty - n); if (toDeck) { const dd = store.decks.get(scanDeck()); const cur = dd?.cards.find(c => c.oracle_id === card.oracle_id); if (cur) await decks.setQty(dd.id, card.oracle_id, cur.qty - n); } toast(t('Rückgängig gemacht')); } },
    });
  };
  b.querySelector('[data-act=add]').onclick = () => doAdd(!!scanDeck());
  b.querySelector('[data-act=addonly]')?.addEventListener('click', () => doAdd(false));
  b.querySelector('[data-act=addcmd]')?.addEventListener('click', () => doAdd(false, true));
}

// other printings: the other candidates of the scan first, then every printing of the card (newest first)
function openVersions(card, alts, keep) {
  const seen = new Set([card.i]);
  const altCards = alts.filter(i => !seen.has(i) && seen.add(i)).map(cardOf);
  const prints = ctx.db.printingsOf(card.oracle).filter(i => !seen.has(i)).map(cardOf)
    .sort((a, b) => (b.rel || '').localeCompare(a.rel || '') || a.set_code.localeCompare(b.set_code) || a.collector_number.localeCompare(b.collector_number, 'en', { numeric: true }));
  const row = c => `<li data-i="${c.i}"><img loading="lazy" crossorigin="anonymous" src="${imgUrl(c.card_id, 'small')}" alt="">
    <div><b>${esc(c.printed_name || c.name)}</b><div class="small">${esc(c.set_code.toUpperCase())} #${esc(c.collector_number)} · ${esc(LANG_DE[c.lang] || c.lang)}${c.rel ? ' · ' + esc(c.rel.slice(0, 4)) : ''}</div></div></li>`;
  const b = openSheet(`<h2>${t('Andere Version')}</h2>
    ${altCards.length ? `<h3>${t('Andere Treffer des Scans')}</h3><ul class="plist">${altCards.map(row).join('')}</ul>` : ''}
    <h3>${t('Alle Drucke von {name} ({n})', { name: esc(card.name), n: prints.length + 1 })}</h3>
    <input type="search" data-filter placeholder="${t('Set oder Nummer, z. B. MKM oder 123')}" autocomplete="off">
    <ul class="plist" data-prints></ul>
    <div class="buttons"><button data-act="search">${t('Andere Karte suchen')}</button></div>`, () => live.pause(false));
  const list = b.querySelector('[data-prints]');
  const render = () => {
    const f = b.querySelector('[data-filter]').value.trim().toLowerCase();
    const hits = f ? prints.filter(c => c.set_code.includes(f) || c.collector_number.toLowerCase() === f || (c.lang === f)) : prints;
    list.innerHTML = hits.slice(0, 80).map(row).join('') + (hits.length > 80 ? `<li class="small">${t('… und {n} weitere. Filtere nach dem Set.', { n: hits.length - 80 })}</li>` : '');
  };
  render();
  b.querySelector('[data-filter]').oninput = render;
  b.querySelector('[data-act=search]').onclick = () => openSearch();
  b.addEventListener('click', e => {
    const li = e.target.closest('li[data-i]');
    if (li) { const c = cardOf(Number(li.dataset.i)); showCard(c, { alts, ...keep }); }
  });
}

// search by name (when a scan fails): the typing sheet (names -> card -> edition, language, quantity, foil, proxy; list mode)
function openSearch() {
  if (!ctx) { toast(t('Die Erkennung startet noch. Gleich nochmal versuchen.')); return; }
  live.pause(true);
  openTyping(collectionTarget());
}
$('search-open').onclick = () => openSearch();

// ---- collection -------------------------------------------------------------------------------------------------------
/** condition and note of an entry as one small line (nothing while neither is filled in) */
function infoLine(e) {
  const conds = store.condsOf(e), notes = store.notesOf(e);
  if (!conds.length && !notes.length) return '';
  const first = notes[0] ? `${t('„{note}“', { note: notes[0].length > 40 ? notes[0].slice(0, 39) + '…' : notes[0] })}${notes.length > 1 ? t(' und {n} weitere', { n: notes.length - 1 }) : ''}` : '';
  return `<div class="small cinfo-line">${esc([conds.length ? t('Zustand {list}', { list: conds.join(', ') }) : '', first].filter(Boolean).join(' · '))}</div>`;
}
function renderCollection() {
  const items = [...store.items.values()];
  const total = store.totalCount();
  $('coll-count').textContent = items.length ? tn(total, '{n} Karte, {k} verschiedene', '{n} Karten, {k} verschiedene', { k: items.length }) : '';
  renderValue(items);
  renderStoreBar(items);
  $('coll-empty').innerHTML = items.length ? '' : `<div class="box">
    <p>${t('<b>Noch keine Karten.</b> Scanne deine erste Karte. Wenn du schon eine Sicherung hast, lade sie hier.')}</p>
    <div class="buttons"><button class="primary" data-act="restore">${t('Sicherung laden')}</button><button data-act="scan">${t('Zum Scannen')}</button></div></div>`;
  if (!items.length) {
    $('coll-empty').querySelector('[data-act=restore]').onclick = () => $('file').click();
    $('coll-empty').querySelector('[data-act=scan]').onclick = () => show('scan');
  }
  const shown = collView.apply(items, $('coll-filter').value);
  collView.renderTools($('coll-tools'), shown.length, items.length, renderCollection);
  $('coll-list').innerHTML = shown.map(e => `<li data-key="${esc(e.key)}">
      <img loading="lazy" crossorigin="anonymous" src="${imgUrl(e.card_id, 'small')}" data-big="${esc(e.card_id)}" alt="">
      <div class="ci"><b>${esc(e.printed_name || e.name)}</b>
        <div class="small">${esc(e.set_code.toUpperCase())} #${esc(e.collector_number)} · ${esc(e.lang)}${e.foil ? ' · <span class="foil">Foil</span>' : ''}${e.proxy ? ' · <span class="proxy">Proxy</span>' : ''}${e.gone ? ' · ' + GONE_TAG : ''}</div>
        <div class="small place">${esc(storage.placesText(e))}</div>${infoLine(e)}</div>
      <div class="qty">${e.qty}×${priceOf(e) ? `<div class="small">${fmtPrice(priceOf(e))}</div>` : ''}</div></li>`).join('')
    + (items.length && !shown.length ? `<li class="cnone small">${t('Keine Karte passt zu Suche und Filter.')}</li>` : '');
  renderReminder();
}
$('coll-filter').oninput = renderCollection;

// storage: the pile to put away and the sections / binder / Bulk
function renderStoreBar(items) {
  const el = $('coll-store');
  if (!items.length) { el.innerHTML = ''; return; }
  const n = storage.openCount();
  el.innerHTML = `<div class="storebar"><button class="${n ? 'primary' : ''}" data-act="sort">${t('Einsortieren')}${n ? ` <b class="badge">${n}</b>` : ''}</button>
    <button data-act="store">${t('Fächer &amp; Ordner')}</button></div>`;
  el.querySelector('[data-act=sort]').onclick = () => openSorting();
  el.querySelector('[data-act=store]').onclick = () => openStorage();
}
async function pricesFor(progress) {
  if (!navigator.onLine) { toast(t('Für Preise braucht die App Internet.')); return 0; }
  try {
    const n = await refreshPrices([...store.items.values()], (done, all) => progress(t('Lädt {done}/{all} …', { done, all })));
    toast(t('Preise geladen: {n} von {all} Karten. Quelle: Scryfall (Cardmarket).', { n, all: new Set([...store.items.values()].map(e => e.card_id)).size }), { ms: 5000 });
    return n;
  } catch (e) { toast(t('Preise konnten nicht geladen werden: {msg}', { msg: esc(e?.message || e) })); return 0; }
}

// collection value: live prices on a tap (Scryfall calls prices older than 24 h stale)
function renderValue(items) {
  const el = $('coll-value');
  if (!items.length) { el.innerHTML = ''; return; }
  const at = pricesAt();
  const { eur, missing, proxies } = totalOf(items);
  const when = at ? new Date(at).toLocaleString(LOCALE, { day: 'numeric', month: 'numeric', hour: '2-digit', minute: '2-digit' }) : null;
  el.innerHTML = `<div class="value"><div>${at ? `<b>${t('Wert ca. {price}', { price: fmtPrice({ value: eur, cur: CUR }) })}</b>
      <div class="small">${t('Preise vom {when}', { when: esc(when) })}${stale() ? t(', älter als ein Tag') : ''}${missing ? tn(missing, ' · {n} Karte ohne Euro-Preis', ' · {n} Karten ohne Euro-Preis') : ''}${proxies ? tn(proxies, ' · ohne {n} Proxy', ' · ohne {n} Proxys') : ''}</div>`
      : `<b>${t('Wert der Sammlung')}</b><div class="small">${t('Noch keine Preise geladen.')}</div>`}</div>
    <button data-act="prices">${t('Preise aktualisieren')}</button></div>`;
  el.querySelector('[data-act=prices]').onclick = async ev => {
    const btn = ev.currentTarget;
    btn.disabled = true;
    await pricesFor(t => { btn.textContent = t; });
    renderCollection();
  };
}
$('coll-list').onclick = e => { const li = e.target.closest('li[data-key]'); if (li) openEntry(li.dataset.key); };
store.onChange(() => { if (current === 'coll') renderCollection(); if (current === 'decks') renderDecks(); if (current === 'life') refreshLife(); updateDot(); });

function openEntry(key) {
  const e = store.items.get(key);
  if (!e) return;
  const name = e.printed_name || e.name;
  const b = openSheet(`<div class="result">
      <img class="cardimg" crossorigin="anonymous" src="${imgUrl(e.card_id)}" alt="${esc(name)}">
      <div class="result-info"><h2>${esc(name)}</h2>
        ${e.printed_name && e.printed_name !== e.name ? `<div class="small">${esc(e.name)}</div>` : ''}
        <div class="small">${esc(e.set_code.toUpperCase())} #${esc(e.collector_number)} · ${esc(LANG_DE[e.lang] || e.lang)}</div>
        <div class="small">${t('Hinzugefügt am {date}', { date: esc(fmtDate(e.added)) })}</div>
        ${priceOf(e) ? `<div class="small">${t('Preis: {price} pro Karte', { price: fmtPrice(priceOf(e)) })}</div>` : ''}
        ${formatsHtml(e.oracle_id)}
        <div class="row">
          <div class="stepper"><button data-act="minus" aria-label="${t('weniger')}">−</button><b data-qty>${e.qty}</b><button data-act="plus" aria-label="${t('mehr')}">+</button></div>
          <label class="check"><input type="checkbox" data-foil ${e.foil ? 'checked' : ''}> Foil</label>
          <label class="check" title="${t('Nachgedruckte Karte: zählt nicht zum Sammlungswert und kommt nicht in den Ordner oder in Bulk.')}"><input type="checkbox" data-proxy ${e.proxy ? 'checked' : ''}> Proxy</label>
        </div>
        ${e.proxy ? `<div class="small">${t('Proxy: zählt als Karte, aber nicht zum Wert, und kommt nie in den Ordner oder nach Bulk.')}</div>` : ''}
        ${e.gone ? `<div class="small">${GONE_TAG} ${typeof e.gone === 'string' ? t('Scryfall führt diese Karte nicht mehr (seit {date}).', { date: esc(fmtDate(e.gone)) }) : t('Scryfall führt diese Karte nicht mehr.')} ${t('Sie bleibt in deiner Sammlung, aber Bild und Preis fehlen vielleicht.')}</div>` : ''}</div></div>
    ${entryBox(e)}
    <div class="buttons stack"><button data-act="remove" class="danger">${t('Aus der Sammlung entfernen')}</button></div>`);
  let k = key;
  bindEntryBox(b, key, nk => openEntry(nk));
  const q = b.querySelector('[data-qty]');
  const setQ = async n => {
    const r = await store.setQty(k, n);
    if (!r) { closeSheet(); return; }
    const ev = await storage.placeCopies();
    if (ev.length) sectionToast(ev);
    openEntry(k);
  };
  b.querySelector('[data-act=minus]').onclick = () => setQ((store.items.get(k)?.qty || 1) - 1);
  b.querySelector('[data-act=plus]').onclick = () => setQ((store.items.get(k)?.qty || 0) + 1);
  b.querySelector('[data-foil]').onchange = async ev => { const r = await store.setFoil(k, ev.target.checked); if (r) openEntry(r.key); };
  b.querySelector('[data-proxy]').onchange = async ev => { await store.setProxy(k, ev.target.checked); openEntry(k); };
  b.querySelector('[data-act=remove]').onclick = async () => {
    const cur = store.items.get(k);
    if (!cur) return closeSheet();
    await store.setQty(k, 0);
    closeSheet();
    toast(t('Entfernt: <b>{name}</b>', { name: esc(name) }), { action: { label: t('Rückgängig'), run: async () => { await store.saveEntries([cur], 1); } } });
  };
}

// ---- backup -----------------------------------------------------------------------------------------------------------
function doSave() {
  if (!store.items.size) { toast(t('Die Sammlung ist noch leer.')); return; }
  // no await before saveBackup(): Safari only opens the share sheet straight from the tap
  saveBackup().then(async how => {
    if (how === 'cancelled') { toast(t('Sicherung abgebrochen.')); return; }
    await store.markBackedUp();
    renderReminder(); updateDot();
    toast(how === 'shared' ? t('Sicherung weitergegeben. Am besten in iCloud Drive oder Google Drive ablegen.') : t('Sicherung als Datei heruntergeladen (Ordner „Downloads“).'), { ms: 5000 });
  });
}
$('save').onclick = doSave;
$('csv-open').onclick = () => openCsv();
$('load').onclick = () => $('file').click();
$('file').onchange = async ev => {
  const file = ev.target.files?.[0];
  ev.target.value = '';
  if (!file) return;
  let data;
  try { data = await readBackup(file); } catch (e) { toast(esc(e.message), { ms: 6000 }); return; }
  const when = data.exported ? t(' vom {date}', { date: fmtDate(data.exported) }) : '';
  const nowCount = store.totalCount();
  const sizeOf = (cards, nDecks) => t('{n} Karten', { n: cards }) + (nDecks ? t(', {n} Decks', { n: nDecks }) : '');
  if (nowCount && !confirm(t('Deine Sammlung ({now}) wird durch die Sicherung{when} ({file}) ersetzt. Fortfahren?', { now: sizeOf(nowCount, store.decks.size), when, file: sizeOf(data.copies, data.decks?.length) }))) return;
  const migText = await applyBackup(data);
  toast(`${t('Sicherung{when} geladen: {n} Karten', { when, n: data.copies })}${data.skipped ? t(', {n} Einträge unlesbar', { n: data.skipped }) : ''}.${migText ? ' ' + esc(migText) : ''}`, { ms: migText ? 8000 : 5000 });
  if (!$('intro').hidden) finishIntro();
  show('coll');
};

/** replaces the collection with a checked backup (readBackup result): backup file and the own server's state -> migration text */
async function applyBackup(data) {
  await store.replaceAll(data.entries);
  if (data.meta) await storage.restoreMeta(data.meta);
  if (data.decks) await store.replaceDecks(data.decks); else if (data.meta) await store.replaceDecks([]);
  if (data.games) await store.replaceGames(data.games);   // files before version 4 have no games: the ones on the phone stay
  if (data.houseBans) await decks.setHouse(data.houseBans);   // files without house rules keep the list on the phone
  const migR = await runMigrations(ctx?.db || null);   // an old file may hold card ids Scryfall has moved since
  if (ctx) await storage.backfillOracles(ctx.db);
  await storage.placeCopies();
  await store.markBackedUp();
  $('scan-banner').innerHTML = '';
  renderScanDeck();
  return migR ? migrationText(migR) : '';
}

// ---- own server ("Eigener Server", js/sync.js): hidden in the help tab ---------------------------------------------------
/** both sides changed: the user picks -> 'local' | 'server' | 'later' */
// the server's counts are numbers only (its answer goes into innerHTML)
const num = v => (Number.isFinite(Number(v)) ? Math.max(0, Math.floor(Number(v))) : 0);
const amount = s => `${tn(num(s.copies), '{n} Karte', '{n} Karten')}, ${tn(num(s.decks), '{n} Deck', '{n} Decks')}`;
function askSync({ server, local }) {
  return new Promise(res => {
    let picked = 'later';
    const when = server.updated_at ? new Date(server.updated_at).toLocaleString(LOCALE, { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }) : '';
    const b = openSheet(`<h2>${t('Welcher Stand soll gelten?')}</h2>
      <p>${t('Auf dem Handy und auf deinem Server hat sich seit dem letzten Abgleich etwas geändert.')}</p>
      <div class="sync-row"><span>${t('Dieses Handy')}</span><b>${amount(local)}</b></div>
      <div class="sync-row"><span>Server${server.device ? (when ? t(' (zuletzt „{device}“, {when})', { device: esc(server.device), when: esc(when) }) : t(' (zuletzt „{device}“)', { device: esc(server.device) })) : ''}</span><b>${amount(server)}</b></div>
      <p class="small">${t('Der andere Stand wird ersetzt. Der Server hebt die letzten 20 Stände auf.')}</p>
      <div class="sheet-foot stack"><button class="primary" data-act="local">${t('Handy-Stand behalten')}</button><button data-act="server">${t('Server-Stand laden')}</button><button class="ghost" data-act="later">${t('Später')}</button></div>`,
      () => res(picked));
    for (const k of ['local', 'server', 'later']) b.querySelector(`[data-act=${k}]`).onclick = () => { picked = k; closeSheet(); };
  });
}

function syncPanelHtml() {
  const s = sync.state();
  const last = s.last ? new Date(s.last).toLocaleString(LOCALE, { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }) : t('noch nie');
  const body = s.connected
    ? `<p>${t('Verbunden mit <b>{url}</b> als „{device}“.', { url: esc(s.url), device: esc(s.device) })}</p>
       <p class="small" id="sync-line">${s.busy ? t('Gleicht gerade ab …') : t('Letzter Abgleich: {when}', { when: esc(last) })}${s.error ? ` · <span class="bad">${esc(s.error)}</span>` : ''}</p>
       <div class="buttons"><button id="sync-now">${t('Jetzt abgleichen')}</button><button class="ghost" id="sync-off">${t('Trennen')}</button></div>`
    : `<p>${t('Wer selbst eine MTG-Bibliothek betreibt, kann die Sammlung damit abgleichen. Öffne dazu auf dem Server die Seite <b>/kk/koppeln</b> und erzeuge dort einen Code.')}</p>
       ${s.error ? `<p class="small bad">${esc(s.error)}</p>` : ''}
       <label class="field">${t('Adresse')}<input id="sync-url" type="url" inputmode="url" autocomplete="off" autocapitalize="off" spellcheck="false" placeholder="${t('https://mein-server.example')}" value="${esc(s.url)}"></label>
       <label class="field">Code<input id="sync-code" autocomplete="off" autocapitalize="characters" spellcheck="false" placeholder="ABCD 2345"></label>
       <label class="field">${t('Name dieses Geräts')}<input id="sync-name" autocomplete="off" value="${esc(s.device || (isIOS ? 'iPhone' : isAndroid ? 'Android' : 'Browser'))}"></label>
       <div class="buttons"><button class="primary" id="sync-go">${t('Verbinden')}</button></div>`;
  return `<details class="sync-panel"><summary>${t('Eigener Server')}</summary>${body}</details>`;
}

function bindSyncPanel() {
  const el = $('sync-box');
  if (!el) return;
  const open = el.querySelector('details')?.open;
  el.innerHTML = syncPanelHtml();
  if (open) el.querySelector('details').open = true;
  const go = $('sync-go');
  if (go) go.onclick = async () => {
    go.disabled = true; go.textContent = t('Verbinde …');
    try { await sync.connect($('sync-url').value, $('sync-code').value, $('sync-name').value); toast(t('Mit dem Server verbunden.')); }
    catch (e) { toast(esc(e.message), { ms: 6000 }); }
    bindSyncPanel();
  };
  const now = $('sync-now');
  if (now) now.onclick = () => sync.syncNow({ manual: true });
  const off = $('sync-off');
  if (off) off.onclick = async () => {
    if (!confirm(t('Dieses Handy vom Server trennen? Deine Sammlung auf dem Handy bleibt, sie wird nur nicht mehr abgeglichen.'))) return;
    await sync.disconnect();
    toast(t('Vom Server getrennt.'));
  };
}

async function renderReminder() {
  const s = await store.backupState();
  const el = $('coll-banner');
  if (!s.due) { el.innerHTML = ''; return; }
  el.innerHTML = `<div class="banner warn"><span>${t('Seit der letzten Sicherung hat sich viel getan ({n} Änderungen). Speichere jetzt eine Sicherung.', { n: s.changes })}</span><button>${t('Jetzt sichern')}</button></div>`;
  el.querySelector('button').onclick = doSave;
}
async function updateDot() { const s = await store.backupState(); document.querySelector('.tabs .dot').hidden = !s.due; }
async function checkReminder(afterAdd) {
  const s = await store.backupState();
  updateDot();
  if (s.due && afterAdd && !reminderShown) {
    reminderShown = true;
    setTimeout(() => toast(t('{n} Änderungen seit der letzten Sicherung.', { n: s.changes }), { ms: 7000, action: { label: t('Jetzt sichern'), run: doSave } }), 3700);
  }
}

function emptyStartBanner() {
  if (store.items.size) return;
  const el = $('scan-banner');
  el.innerHTML = `<div class="banner"><span>${t('Deine Sammlung ist leer. Hast du eine Sicherung?')}</span><button data-act="load">${t('Sicherung laden')}</button><button data-act="x" class="ghost" aria-label="${t('Ausblenden')}">×</button></div>`;
  el.querySelector('[data-act=load]').onclick = () => $('file').click();
  el.querySelector('[data-act=x]').onclick = () => { el.innerHTML = ''; };
}

// ---- "Was ist neu?" (js/changelog.js) -----------------------------------------------------------------------------------
// English: an entry's `en` part ({ date, title, points }); entries without one are left out
const inLang = list => (isEn ? list.filter(r => r.en).map(r => ({ ...r, ...r.en })) : list);
function newsHtml(list, title) {
  return `<h2>${esc(title)}</h2>${inLang(list).map(r => `<div class="news"><h3>${esc(r.title)} <span class="small">${esc(r.date)}</span></h3>
    <ul>${r.points.map(p => `<li>${esc(p)}</li>`).join('')}</ul></div>`).join('')}
    <div class="sheet-foot"><button class="primary" data-act="ok">${t('Verstanden')}</button></div>`;
}
export function showNews(list = inLang(RELEASES).slice(0, 5), title = t('Was ist neu?')) {
  const b = openSheet(newsHtml(list, title));
  b.querySelector('[data-act=ok]').onclick = () => closeSheet();
  return b;
}
/** after an update: once, when the app is idle on the start screen (no intro, no sheet, no data download, no camera prompt) */
async function maybeShowNews() {
  const last = await store.getMeta('lastSeenRelease', null);
  if (last === newestId()) return;
  if (!(await store.getMeta('introDone', false))) { await store.setMeta('lastSeenRelease', newestId()); return; }   // new user
  const list = since(last, 3);
  if (!inLang(list).length) { await store.setMeta('lastSeenRelease', newestId()); return; }   // nothing in this language
  const t0 = Date.now();
  while (!$('intro').hidden || !$('sheet').hidden || cameraStarting || !ctx) {
    if (Date.now() - t0 > 10 * 60 * 1000) return;   // try again on the next start
    await new Promise(r => setTimeout(r, 700));
  }
  const b = openSheet(newsHtml(list, t('Neu in der Kartenkiste')), () => store.setMeta('lastSeenRelease', newestId()));
  b.querySelector('[data-act=ok]').onclick = () => closeSheet();
}

// ---- help -------------------------------------------------------------------------------------------------------------
async function renderHelp() {
  const el = $('screen-help');
  // language switch on top, labelled in both languages so nobody gets stuck in the wrong one
  el.innerHTML = `<div class="lang-row"><span class="small">Sprache · Language</span><div class="seg">${[['de', 'Deutsch'], ['en', 'English']].map(([l, n]) => `<button data-lang="${l}" class="${l === lang ? 'on' : ''}" aria-pressed="${l === lang}">${n}</button>`).join('')}</div></div>`   // i18n-ok
    + `<div class="buttons"><button id="news-open">${t('Was ist neu?')}</button></div>` + helpHtml({ inApp: true }) + `<div class="buttons"><button id="intro-again">${t('Einführung nochmal ansehen')}</button></div><div id="sync-box"></div>`;
  for (const btn of el.querySelectorAll('[data-lang]')) btn.onclick = () => setLang(btn.dataset.lang);
  bindSyncPanel();
  $('news-open').onclick = () => showNews();
  $('help-save').onclick = doSave;
  $('help-load').onclick = () => $('file').click();
  $('intro-again').onclick = () => showIntro();
  const cnt = $('help-count');
  if (cnt) { cnt.checked = counterOn(); cnt.onchange = () => { setCounter(cnt.checked); toast(cnt.checked ? t('Zählung ist eingeschaltet. Danke!') : t('Zählung ist ausgeschaltet.')); }; }
  const [info, man, last] = await Promise.all([storageInfo(), installedManifest(), store.getMeta('lastBackup')]);
  const mb = v => v == null ? '?' : v >= 1e9 ? (v / 1e9).toLocaleString(LOCALE, { minimumFractionDigits: 1, maximumFractionDigits: 1 }) + ' GB' : (v / 1e6).toFixed(0) + ' MB';
  const st = $('help-status');
  if (!st) return;
  st.innerHTML = `<div><b>${t('Dauerhafter Speicher:')}</b> ${info.persisted === true ? t('ja, das Handy räumt die Daten nicht von selbst weg') : info.persisted === false ? t('nicht gewährt. Das Handy darf die Daten bei Platzmangel löschen, deshalb ist die Sicherungsdatei wichtig.') : t('unbekannt')}</div>
    <div><b>${t('Belegt:')}</b> ${mb(info.usage)}${info.quota ? t(' von {total}', { total: mb(info.quota) }) : ''}</div>
    <div><b>${t('Kartenliste:')}</b> ${man ? t('Stand {date} (Version {v})', { date: esc(man.pack_date), v: esc(man.version) }) : t('noch nicht geladen')}</div>
    <div><b>${t('Sammlung:')}</b> ${t('{n} Karten · letzte Sicherung: {when}', { n: store.totalCount(), when: last ? esc(fmtDate(last)) : t('noch keine') })}</div>
    <div><b>${t('Als App installiert:')}</b> ${standalone() ? t('ja') : t('nein, läuft im Browser')}</div>
    <div class="small">${t('Anzeige: Fenster {w} × {h}, Bildschirm {sw} × {sh}, Rahmen {f}', { w: innerWidth, h: innerHeight, sw: screen.width, sh: screen.height, f: Math.round(document.body.getBoundingClientRect().height) })}${document.body.style.height ? t(' (angepasst)') : ''}</div>`;
}

// ---- first start intro --------------------------------------------------------------------------------------------------
const introProgress = { text: '', pct: null };
function installStep() {
  if (standalone()) return `<p class="ok">${t('✓ Die App ist schon auf deinem Home-Bildschirm. Gut so.')}</p>`;
  if (isIOS) return `<p>${t('Lege die Kartenkiste auf den Home-Bildschirm. Erst dann merkt sich das iPhone deine Sammlung dauerhaft.')}</p>
    <ol><li>${t('Unten auf das Teilen-Symbol tippen (Quadrat mit Pfeil nach oben).')}</li><li>${t('<b>„Zum Home-Bildschirm“</b> wählen und auf „Hinzufügen“ tippen.')}</li><li>${t('Die App über das neue Symbol öffnen und dort weitermachen.')}</li></ol>
    <p class="small">${t('Safari und die installierte App haben getrennte Speicher. Scanne deshalb gleich in der installierten App.')}</p>`;
  if (isAndroid) return `<p>${t('Installiere die Kartenkiste als App. Dann startet sie wie jede andere App und funktioniert offline.')}</p>
    ${installPrompt ? `<div class="buttons"><button class="primary" data-act="install">${t('App installieren')}</button></div>` : `<ol><li>${t('Oben rechts in Chrome auf die drei Punkte tippen.')}</li><li>${t('<b>„App installieren“</b> wählen.')}</li><li>${t('Die App über das neue Symbol öffnen.')}</li></ol>`}`;
  return `<p>${t('Am besten nutzt du die Kartenkiste auf dem Handy. So installierst du sie:')}</p>${INSTALL}`;
}
const INTRO = [
  () => `<div class="intro-logo"><img src="icons/icon-512.png" alt=""></div>
    <h2>${t('Willkommen in der Kartenkiste')}</h2>
    <p>${t('Scanne deine Karten mit der Kamera und führe deine Sammlung im Handy. Die App braucht kein Konto und funktioniert auch offline.')}</p>
    <div class="progress-box"><div class="small" data-ptext>${esc(introProgress.text)}</div><div class="bar"><i data-pbar style="width:${introProgress.pct ?? 0}%"></i></div></div>
    <p class="small">${t('Die Kartenkiste ist von GonzooTV.')}</p>`,
  () => `<h2>${t('Auf den Home-Bildschirm')}</h2>${installStep()}`,
  () => `<h2>${t('So scannst du gut')}</h2>${SCAN_TIPS}
    <p class="small">${t('Beim ersten Scannen fragt das Handy, ob die App die Kamera benutzen darf. Tippe auf „Erlauben“. Die Bilder bleiben im Handy.')}</p>`,
  () => {
    const placed = [...store.items.values()].some(e => e.copies.some(c => c.h));
    return `<h2>${t('Wie sortierst du deine Karten?')}</h2>
    <p>${t('Die App sagt dir zu jeder Karte, in welches Fach deiner Kiste sie gehört. Such dir aus, wie deine Kiste aufgeteilt ist.')}</p>
    ${systemChoice(storage.getSettings().system, 'intro-system')}
    <p class="small">${placed ? t('Ändern kannst du das unter Sammlung → „Fächer & Ordner“. Dort zeigt die App zuerst, welche Karten umziehen.')
      : t('Du kannst das später unter Sammlung → „Fächer & Ordner“ ändern. Teure Karten ab 3 € schlägt die App für den Ordner vor.')}</p>`;
  },
  () => `<h2>${t('Deine Sammlung sichern')}</h2>
    <p>${t('Deine Sammlung liegt nur in diesem Handy. Speichere ab und zu eine Sicherungsdatei, dann kannst du sie auf jedem Handy zurückholen.')}
    ${t('Auf dem iPhone legst du sie in iCloud Drive ab, auf Android in Google Drive.')}</p>
    <p>${t('Hast du schon eine Sicherung? Dann lade sie jetzt.')}</p>
    <div class="buttons stack"><button class="primary" data-act="done">${t("Los geht's")}</button><button data-act="restore">${t('Ich habe eine Sicherung')}</button></div>`,
];
// first start only: "Which language do you speak?" before the intro. Both buttons stay in their own language; the phone's
// language is suggested (highlighted, first). German goes on at once, English reloads the page in English.
function askLanguage() {
  return new Promise(resolve => {
    const guess = guessLang();
    const opts = [['de', 'Deutsch', 'Welche Sprache sprichst du?', 'Du kannst die Sprache später unter Hilfe ändern.'], ['en', 'English', 'Which language do you speak?', 'You can change it later under Help.']];   // i18n-ok: the question shows both languages
    if (guess === 'en') opts.reverse();
    const el = $('intro');
    el.hidden = false;
    el.innerHTML = `<div class="intro-body lang-pick">
      <div class="intro-logo"><img src="icons/icon-512.png" alt=""></div>
      ${opts.map(o => `<h2 lang="${o[0]}">${o[2]}</h2>`).join('')}
      <div class="buttons stack">${opts.map(o => `<button data-lang="${o[0]}" lang="${o[0]}" class="${o[0] === guess ? 'primary' : ''}">${o[1]}</button>`).join('')}</div>
      ${opts.map(o => `<p class="small" lang="${o[0]}">${o[3]}</p>`).join('')}
    </div>`;   // i18n-ok: shown in both languages on purpose
    for (const b of el.querySelectorAll('[data-lang]')) b.onclick = () => {
      const l = b.dataset.lang;
      sendLog('language', { picked: l, guess });
      setLang(l);   // English reloads; German needs no reload (the page is German already)
      if (l === 'de') resolve(l);
    };
  });
}

let introStep = 0;
function showIntro(step = 0) {
  introStep = step;
  stopCamera();
  const el = $('intro');
  el.hidden = false;
  const last = introStep === INTRO.length - 1;
  el.innerHTML = `<div class="intro-body">${INTRO[introStep]()}</div>
    <div class="intro-nav">
      <button data-act="back" class="ghost" ${introStep ? '' : 'style="visibility:hidden"'}>${t('Zurück')}</button>
      <span class="dots">${INTRO.map((_, i) => `<i class="${i === introStep ? 'on' : ''}"></i>`).join('')}</span>
      <button data-act="next" class="ghost" ${last ? 'style="visibility:hidden"' : ''}>${t('Weiter')}</button>
    </div>`;
  el.querySelector('[data-act=back]').onclick = () => showIntro(Math.max(0, introStep - 1));
  el.querySelector('[data-act=next]').onclick = () => showIntro(Math.min(INTRO.length - 1, introStep + 1));
  el.querySelector('[data-act=done]')?.addEventListener('click', finishIntro);
  el.querySelectorAll('input[name=intro-system]').forEach(r => r.addEventListener('change', async () => {
    if ([...store.items.values()].some(e => e.copies.some(c => c.h))) { showIntro(introStep); return; }   // with sections: only via the Umräumliste
    await storage.setSettings({ system: r.value }, { allowSystem: true });
    showIntro(introStep);
  }));
  if ([...store.items.values()].some(e => e.copies.some(c => c.h))) el.querySelectorAll('input[name=intro-system]').forEach(r => { r.disabled = true; });
  el.querySelector('[data-act=restore]')?.addEventListener('click', () => $('file').click());
  el.querySelector('[data-act=install]')?.addEventListener('click', async () => {
    installPrompt.prompt();
    const r = await installPrompt.userChoice.catch(() => null);
    installPrompt = null;
    if (r?.outcome === 'accepted') toast(t('Installiert. Öffne die App jetzt über das neue Symbol.'), { ms: 6000 });
    showIntro(introStep);
  });
}
async function finishIntro() {
  $('intro').hidden = true;
  await store.setMeta('introDone', true);
  await store.setMeta('lastSeenRelease', newestId());
  requestPersist().then(p => store.setMeta('persisted', p));
  show(current);
}
function setProgress(text, pct = null) {
  introProgress.text = text; introProgress.pct = pct;
  const t = document.querySelector('[data-ptext]'), b = document.querySelector('[data-pbar]');
  if (t) t.textContent = text;
  if (b) b.style.width = (pct ?? 0) + '%';
}
addEventListener('beforeinstallprompt', e => { e.preventDefault(); installPrompt = e; if (!$('intro').hidden && introStep === 1) showIntro(1); });

// ---- dev logging (only on the test server) ------------------------------------------------------------------------------
function matToJpeg(cv, mat, maxSide = 700) {
  const c = document.createElement('canvas');
  const sc = Math.min(1, maxSide / Math.max(mat.cols, mat.rows));
  const m = new cv.Mat();
  cv.resize(mat, m, new cv.Size(Math.round(mat.cols * sc), Math.round(mat.rows * sc)), 0, 0, cv.INTER_AREA);
  cv.imshow(c, m); m.delete();
  return c.toDataURL('image/jpeg', 0.8);
}
function sendScanLog(r, src) {
  const { cv } = ctx;
  const best = r.candidates?.[0];
  const info = c => ({ id: c.card_id, name: c.name, printed: c.printed_name, set: c.set_code, cn: c.collector_number, lang: c.lang, score: c.score, why: c.reasons });
  const images = { frame: matToJpeg(cv, src, 900) };
  if (r.warped) images.warped = matToJpeg(cv, r.warped, 700);
  const body = { kind: 'scan', app: 'kartenkiste', at: new Date().toISOString(), env: { ua, standalone: standalone(), camera: stream?.getVideoTracks()[0]?.getSettings?.() ? `${$('video').videoWidth}x${$('video').videoHeight}` : null, hint: live.state, live: live.stats() },
    data: { timing: r.timing, method: r.method, refit: r.refit, rotated: r.rotated, title: r.title, bottomText: r.bottomText, bottom: r.bottom, confidence: r.confidence, best: best ? info(best) : null, top: (r.candidates || []).slice(0, 5).map(info) }, images };
  fetch('log', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) }).catch(() => {});
}
function sendLog(kind, data) {
  if (!logEnabled) return;
  fetch('log', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ kind, app: 'kartenkiste', at: new Date().toISOString(), env: { ua, standalone: standalone() }, data }) }).catch(() => {});
}

// ---- test hooks for headless runs -------------------------------------------------------------------------------------
// ?fakecam=dev/frames/a.png,dev/frames/b.png shows still images as the camera (intro skipped);
// ?autoscan=1 then waits per image for "Karte erkannt" (max 6 s), shoots and reports everything to /log.
let fakeFrame = null;
async function devHooks() {
  const fake = params.get('fakecam');
  if (!fake) return;
  await store.setMeta('introDone', true);
  await store.setMeta('cameraOk', true);
  if (params.get('autotrigger')) { await store.setMeta('autoScan', true); autoOn = true; }   // headless test of the automatic trigger
  const imgs = await Promise.all(fake.split(',').map(async u => { const i = new Image(); i.src = u; await i.decode(); return i; }));
  const c = document.createElement('canvas'); c.width = imgs[0].width; c.height = imgs[0].height;
  const g = c.getContext('2d');
  let k = 0;
  const paint = () => { const im = imgs[k]; g.fillStyle = '#000'; g.fillRect(0, 0, c.width, c.height); g.drawImage(im, 0, 0, c.width, c.height); };
  paint();
  setInterval(paint, 100);
  fakeFrame = { count: imgs.length, names: fake.split(','), set: n => { k = n; paint(); } };
  window.__kk = { fakeFrame, scans: 0, closeSheet: () => closeSheet(true), state: () => ({ hint: hintState, small: cardSmall, scanning, sheet: !$('sheet').hidden, auto: { ...auto }, ticks: live.ticks, autoOn }) };
  navigator.mediaDevices.getUserMedia = async () => c.captureStream(10);
}
async function autoscan() {
  const sleep = ms => new Promise(r => setTimeout(r, ms));
  while (!stream || !$('video').videoWidth) await sleep(100);
  const out = [];
  for (let k = 0; k < fakeFrame.count; k++) {
    fakeFrame.set(k);
    live.hits = 0; live.set('searching');
    const t0 = performance.now();
    let found = null;
    while (performance.now() - t0 < 6000) { if (live.state === 'found') { found = Math.round(performance.now() - t0); break; } await sleep(50); }
    const r = await scanFrame();
    const best = r?.candidates?.[0];
    out.push({ frame: fakeFrame.names[k], hintMs: found, liveMs: Math.round(live.lastMs), detected: r?.detected, method: r?.method, confidence: r?.confidence,
      best: best ? `${best.name} ${best.set_code}#${best.collector_number}` : null, total: Math.round(r?.timing?.total || 0) });
    live.pause(false);
  }
  console.log('autoscan', JSON.stringify(out));
  await fetch('log', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ kind: 'autoscan', app: 'kartenkiste', at: new Date().toISOString(), env: { ua }, data: out }) }).catch(() => {});
}

// ---- card migrations (migrate.js): ids Scryfall merged or deleted, from pack/migrations.json -------------------------------
async function runMigrations(db) {
  try {
    const mig = await loadMigrations('pack/migrations.json');
    const r = await applyMigrations(store, mig, db);
    if (r.merged || r.gone || r.deckCards) sendLog('migrations', { at: mig?.at, ...r });
    return r;
  } catch (e) { console.warn('migrations', e); return null; }
}

// ---- start --------------------------------------------------------------------------------------------------------------
async function init() {
  await devHooks();
  if (fakeFrame) maybeStartCamera();
  const worker = registerWorker((what, info) => sendLog('stage', { stage: what, ...info, ms: Math.round(performance.now() - stageT0) }));
  await store.load();
  await storage.loadMeta();
  await loadPrices().catch(() => {});
  await decks.loadHouse();
  initStorageUi({ openSheet, closeSheet, toast, esc, imgUrl, openEntry, refreshPrices: pricesFor });
  initTyping({ ctx: () => ctx, cardOf, openSheet, closeSheet, toast, esc, imgUrl, LANG_DE, priceOf, priceNow, fmtPrice });
  initDeckUi({ openSheet, closeSheet, toast, esc, imgUrl, cardOf, cardById, show, scanDeck, setScanDeck, addToCollection });
  initLifeUi({ openSheet, closeSheet, toast, esc, imgUrl });
  collView.initCollView({ openSheet, closeSheet, esc });
  initCsv({ ctx: () => ctx, cardOf, openSheet, closeSheet, toast, esc, afterImport: async () => {
    const ev = await storage.placeCopies();
    if (ev.length) setTimeout(() => sectionToast(ev), 6200);   // after the import toast
    checkReminder(true);
  } });
  await collView.loadView();
  await loadLifeState();
  await sync.initSync({ apply: applyBackup, ask: askSync, toast, esc, onStatus: () => {
    if (current !== 'help') return;
    if (document.activeElement?.closest?.('#sync-box input')) return;   // do not wipe what the user is typing
    bindSyncPanel();
  } });
  scanDeckId = await store.getMeta('scanDeck', null);
  renderScanDeck();
  autoOn = autoOn || (await store.getMeta('autoScan', false)) === true;
  $('auto-scan').checked = autoOn;
  const introDone = await store.getMeta('introDone', false);
  if (!langChosen) {
    // installed before the English version (intro done or cards on the phone): stays German and is never asked
    if (introDone || store.items.size) setLang('de', { reload: false });
    else await askLanguage();
  }
  if (!introDone || params.get('intro')) showIntro();
  else if (!store.items.size) emptyStartBanner();
  updateDot();
  await Promise.race([fetch('log-enabled', { cache: 'no-store' }).then(r => { logEnabled = r.status === 204; }).catch(() => {}), new Promise(r => setTimeout(r, 1500))]);
  sendLog('stage', { stage: 'start', ms: Math.round(performance.now() - stageT0), worker: 'serviceWorker' in navigator, caches: typeof caches !== 'undefined' });
  const swOk = await worker;
  let shellFiles = null;
  try { shellFiles = (await (await caches.open((await caches.keys()).find(k => k.startsWith('kk-shell-')) || 'kk-shell')).keys()).map(r => new URL(r.url).pathname.replace(/^\//, '')); } catch { /* */ }
  sendLog('stage', { stage: 'worker', ...swOk, shell: shellFiles ? shellFiles.length : null, ms: Math.round(performance.now() - stageT0) });

  // data: first start downloads everything (progress), later starts check the version in the background
  let data;
  for (;;) {
    try {
      data = await ensureData(p => {
        if (p.phase !== 'install') return;
        const pct = p.total ? Math.floor(100 * p.done / p.total) : 100;
        chip(t('Kartenliste {pct} %', { pct }), 'busy');
        setProgress(t('Kartenliste wird geladen: {pct} %. Das passiert nur beim ersten Start.', { pct }), pct);
      }, (what, info) => sendLog('stage', { stage: what, ...info, ms: Math.round(performance.now() - stageT0) }));
      break;
    } catch (e) {
      sendLog('error', { where: 'ensureData', name: e?.name, message: String(e?.message || e), stack: e?.stack });
      const offline = e?.code === 'offline';
      chip(offline ? t('Offline') : t('Fehler'), 'bad');
      setProgress(offline ? t('Für den ersten Start braucht die App einmal Internet. Sie versucht es gleich wieder.') : t('Laden fehlgeschlagen: {msg}', { msg: e?.message || e }), 0);
      $('scan-note').textContent = offline ? t('Für den ersten Start braucht die App einmal Internet (etwa 30 MB, am besten im WLAN).') : t('Die Kartenliste konnte nicht geladen werden ({msg}). Die App versucht es gleich wieder.', { msg: e?.message || e });
      await new Promise(r => setTimeout(r, 5000));
    }
  }
  setProgress(t('Kartenliste ist geladen. Die Erkennung startet …'), 100);
  if (data.firstInstall) ping('install');   // counter: see zaehler.js, opt-out in Hilfe
  ping('start');
  const rolesP = storage.loadRoles();
  if (data.installedNow || introDone) requestPersist().then(p => store.setMeta('persisted', p));
  data.update?.then(u => { toast(t('Neue Kartenliste geladen. Sie gilt ab dem nächsten Start der App.'), { ms: 6000 }); sendLog('update', u); })
    .catch(e => console.warn('background update', e));

  chip(t('Erkennung startet'), 'busy');
  try {
    ctx = await loadEngine(text => chip(text.replace(' …', ''), 'busy'));
  } catch (e) {
    console.error(e);
    chip(t('Fehler'), 'bad');
    $('scan-note').textContent = t('Die Erkennung startet nicht: {msg}. Schließe die App und öffne sie neu.', { msg: e?.message || e });
    sendLog('error', { message: String(e?.message || e), stack: e?.stack });
    return;
  }
  chip(t('Bereit'), 'ok');
  const migText = migrationText((await runMigrations(ctx.db)) || { merged: 0, gone: 0, deckCards: 0 });
  // storage: oracle ids for entries from before v2 / old backups, then a section for every copy without one
  let sectionsShown = false;
  try {
    await storage.backfillOracles(ctx.db);
    if ((await rolesP) || (await storage.loadRoles())) {
      const ev = await storage.placeCopies();
      if (ev.length && store.items.size) { sectionToast(ev, migText ? esc(migText) : ''); sectionsShown = true; }   // one toast for both
    }
  } catch (e) { console.warn('storage', e); }
  if (migText && !sectionsShown) toast(esc(migText), { ms: 7000 });
  setProgress(t('Alles bereit. Die App funktioniert jetzt auch offline.'), 100);
  $('scan-note').textContent = '';
  updateShutter();
  if (stream) { live.start(ctx.cv); onHint('searching'); }
  if (fakeFrame && params.get('autoscan')) autoscan();
  maybeShowNews().catch(e => console.warn('news', e));
  sendLog('load', { timings: ctx.timings, data: { version: data.version, installedNow: data.installedNow, updated: data.updated }, worker: swOk });
}

show('scan');
init().catch(e => { console.error(e); chip(t('Fehler'), 'bad'); $('scan-note').textContent = t('Fehler beim Start: {msg}', { msg: e?.message || e }); });
