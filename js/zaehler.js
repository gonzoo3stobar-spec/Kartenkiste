// Counter (Gonzo 2026-12-03): tells Gonzo how many people set up the Kartenkiste and how often it starts.
// The signal holds only the word "install" or "start". No id, no cookie, nothing about the collection; the counter
// (zaehler/ worker on Cloudflare) keeps one number per day. Only the live site counts (not the dev server or the tailnet).
// Opting out is stored in localStorage at the user's request, the only thing kept on the device for this.

const HIT = 'https://kartenkiste-zaehler.gonzoo3stobar.workers.dev/hit';
const LIVE = 'gonzoo3stobar-spec.github.io';
const OFF = 'kk-zaehlung';

export function counterOn() {
  try { return localStorage.getItem(OFF) !== 'aus'; } catch { return true; }
}
export function setCounter(on) {
  try { if (on) localStorage.removeItem(OFF); else localStorage.setItem(OFF, 'aus'); } catch { /* private mode */ }
}
/** kind: 'install' | 'start'; silent when offline or blocked */
export function ping(kind) {
  if (location.hostname !== LIVE || !counterOn()) return;
  try { if (navigator.sendBeacon && navigator.sendBeacon(HIT, kind)) return; } catch { /* */ }
  fetch(HIT, { method: 'POST', body: kind, mode: 'no-cors', keepalive: true, credentials: 'omit' }).catch(() => {});
}
