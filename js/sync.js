// "Eigener Server" (2026-12-03): the whole collection as one snapshot on the user's own MTG-Bibliothek server.
//
// Hidden in Hilfe, off by default; nobody needs it. The phone stays the main copy: after a change it uploads its backup
// (js/backup.js backupData, without the time stamp) and on start / return / online it loads a newer one. The server keeps a
// version number; an upload names the version it is based on and the server refuses it (409) when another device was
// faster. When both sides changed, the user picks which state wins. Server contract: mtg-bibliothek server/kk_sync.py.
//
// Meta 'sync' = { url, token, device, version (server version of the last agreed state, null = never), hash (SHA-256 of
// the local snapshot at that moment), last (ISO time of the last successful sync) }.
import * as store from './store.js';
import { backupData, readBackup } from './backup.js';
import { t } from './i18n.js';

const META = 'sync';
const TIMEOUT_MS = 30000;
const MAX_DOWNLOAD = 60 * 1024 * 1024;
const DEBOUNCE_MS = 4000;
const SHRINK = 0.8;          // upload that leaves fewer than 80 % of the server's cards: ask first
const SHRINK_MIN = 20;
const BACKUP_META = new Set(['storage', 'verdicts', 'roleOverrides', 'houseBans']);   // the settings backupData() carries

let cfg = null;
let ui = null;               // { apply(data) -> text, ask(info) -> 'local'|'server'|'later', toast, esc, fmtDate, onStatus }
let busy = false, again = false, timer = null, held = false, lastError = '';

const api = path => cfg.url + '/api/kk/v1/' + path;

async function request(path, { method = 'GET', body = null, auth = true, url = null } = {}) {
  const ctl = new AbortController();
  const t = setTimeout(() => ctl.abort(), TIMEOUT_MS);
  try {
    const headers = {};
    if (auth) headers.Authorization = 'Bearer ' + cfg.token;
    if (body != null) headers['Content-Type'] = 'application/json';
    const r = await fetch(url || api(path), { method, headers, body: body == null ? null : JSON.stringify(body), signal: ctl.signal, cache: 'no-store' });
    const len = Number(r.headers.get('content-length') || 0);
    if (len > MAX_DOWNLOAD) throw new Error(t('Die Antwort des Servers ist zu groß.'));
    const text = await r.text();
    if (text.length > MAX_DOWNLOAD) throw new Error(t('Die Antwort des Servers ist zu groß.'));
    let json = null;
    try { json = text ? JSON.parse(text) : null; } catch { /* not JSON */ }
    if (!r.ok) {
      const err = new Error(json?.error || t('Der Server antwortet mit Fehler {status}.', { status: r.status }));
      err.status = r.status;
      err.body = json;
      throw err;
    }
    return json;
  } catch (e) {
    if (e.name === 'AbortError') throw new Error(t('Der Server antwortet nicht.'));
    if (e instanceof TypeError) throw new Error(t('Der Server ist nicht erreichbar. Bist du im selben Netz bzw. ist Tailscale an?'));
    throw e;
  } finally { clearTimeout(t); }
}

async function sha256(text) {
  const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text));
  return [...new Uint8Array(buf)].map(b => b.toString(16).padStart(2, '0')).join('');
}

/** the local state as the server stores it -> { data, hash, copies, decks } */
async function snapshot() {
  const data = backupData();
  delete data.exported;   // the time stamp changes on every call; it must not count as a change
  return { data, hash: await sha256(JSON.stringify(data)), copies: data.copies, decks: data.decks.length };
}

async function save(patch) {
  cfg = { ...cfg, ...patch };
  await store.setMeta(META, cfg);
}

function status() { ui?.onStatus?.(state()); }

/** for the help panel */
export function state() {
  return { connected: !!cfg?.token, url: cfg?.url || '', device: cfg?.device || '', last: cfg?.last || null, error: lastError, busy, held };
}

async function upload(local, base) {
  const r = await request('snapshot', { method: 'PUT', body: { base_version: base, device: cfg.device, data: local.data } });
  await save({ version: r.version, hash: local.hash, last: new Date().toISOString() });
  await store.markBackedUp();   // the server holds this state: counts as a backup
}

async function download(quiet) {
  const r = await request('snapshot');
  if (!r?.data) return false;
  // the same checks as a backup file
  const file = new File([JSON.stringify(r.data)], 'server.json', { type: 'application/json' });
  const parsed = await readBackup(file);
  const extra = await ui.apply(parsed);
  const local = await snapshot();   // after migrations the local text may differ a little: that is the agreed state now
  await save({ version: r.version, hash: local.hash, last: new Date().toISOString() });
  const msg = parsed.decks?.length ? t('Stand vom Server geladen: {n} Karten, {d} Decks.', { n: parsed.copies, d: parsed.decks.length })
    : t('Stand vom Server geladen: {n} Karten.', { n: parsed.copies });
  if (!quiet) ui.toast(msg + (extra ? ' ' + ui.esc(extra) : ''), { ms: 5000 });
  return true;
}

async function resolve(info, local, manual) {
  if (held && !manual) return;
  const choice = await ui.ask({ server: info, local });
  if (choice === 'server') await download(false);
  else if (choice === 'local') { await upload(local, info.version); ui.toast(t('Dein Handy-Stand liegt jetzt auf dem Server.')); }
  else held = true;   // "Später": no more questions until the next start or a tap on "Jetzt abgleichen"
}

async function run(manual) {
  const info = await request('info');
  const local = await snapshot();
  const changed = local.hash !== cfg.hash;
  if (info.version === 0) {   // nothing on the server yet
    if (local.copies || local.decks) await upload(local, 0);
    else await save({ version: 0, hash: local.hash, last: new Date().toISOString() });
    return;
  }
  if (cfg.version == null) {   // first sync of this phone, the server already has a state
    if (!local.copies && !local.decks) return void await download(false);
    return resolve(info, local, true);
  }
  if (info.version === cfg.version) {
    if (!changed) return void await save({ last: new Date().toISOString() });
    if (info.copies >= SHRINK_MIN && local.copies < info.copies * SHRINK && !manual) {
      if (held) return;
      if (!confirm(t('Auf dem Handy sind nur noch {local} Karten, auf dem Server {server}. Soll der Server trotzdem den Handy-Stand bekommen?', { local: local.copies, server: info.copies }))) { held = true; return; }
    }
    try { await upload(local, cfg.version); } catch (e) {
      if (e.status !== 409) throw e;
      return resolve(e.body?.server || await request('info'), local, manual);
    }
    return;
  }
  // the server is newer
  if (!changed) return void await download(true);
  return resolve(info, local, manual);
}

/** one sync pass; manual = the user tapped "Jetzt abgleichen" (asks again after "Später") */
export async function syncNow({ manual = false } = {}) {
  if (!cfg?.token) return;
  if (busy) { again = true; return; }
  if (!navigator.onLine && !manual) return;
  if (manual) held = false;
  busy = true; status();
  try {
    await run(manual);
    lastError = '';
  } catch (e) {
    lastError = e.message || String(e);
    if (e.status === 401) { await save({ token: null }); lastError = t('Die Verbindung gilt nicht mehr. Bitte neu verbinden.'); }
    if (manual) ui.toast(ui.esc(lastError), { ms: 6000 });
  } finally {
    busy = false; status();
  }
  if (again) { again = false; schedule(); }
}

function schedule() {
  if (!cfg?.token) return;
  clearTimeout(timer);
  timer = setTimeout(() => syncNow(), DEBOUNCE_MS);
}

/** normalizes the address the user typed -> origin or throws */
function cleanUrl(text) {
  let s = String(text || '').trim().replace(/\/+$/, '');
  if (!s) throw new Error(t('Trag die Adresse deines Servers ein.'));
  if (!/^https?:\/\//i.test(s)) s = 'https://' + s;
  const u = new URL(s);
  const local = ['localhost', '127.0.0.1', '[::1]'].includes(u.hostname);
  if (u.protocol !== 'https:' && !local) throw new Error(t('Die Adresse muss mit https:// beginnen, sonst blockiert das Handy die Verbindung.'));
  return u.origin;
}

/** pairs this phone with a one-time code from the server page /kk/koppeln */
export async function connect(urlText, code, device) {
  const url = cleanUrl(urlText);
  const name = String(device || '').trim() || 'Handy';
  const r = await request('', { method: 'POST', auth: false, url: url + '/api/kk/v1/pair', body: { code, name } });
  cfg = { url, token: r.token, device: r.name, version: null, hash: null, last: null };
  await store.setMeta(META, cfg);
  held = false; lastError = '';
  await syncNow({ manual: true });
}

export async function disconnect() {
  if (cfg?.token) { try { await request('token', { method: 'DELETE' }); } catch { /* offline: the server page can remove it */ } }
  cfg = { url: cfg?.url || '', device: cfg?.device || '', token: null, version: null, hash: null, last: null };
  await store.setMeta(META, cfg);
  lastError = ''; status();
}

export async function initSync(hooks) {
  ui = hooks;
  cfg = await store.getMeta(META, null);
  store.onChange(schedule);
  store.onMeta(key => { if (BACKUP_META.has(key)) schedule(); });   // the running life game etc. are not in the backup
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible') syncNow();
    else if (timer) { clearTimeout(timer); timer = null; syncNow(); }   // leaving the app: send pending changes now
  });
  addEventListener('online', () => syncNow());
  if (cfg?.token) setTimeout(() => syncNow(), 1500);
}
