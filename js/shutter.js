// Immediate shutter feedback; no assets or network requests required.
let shutterAudio = null;
export function shutterFeedback(video) {
  try { navigator.vibrate?.(35); } catch { /* optional hardware */ }
  try {
    video?.animate?.([{ opacity: 0.35 }, { opacity: 1 }], { duration: 160 });
  } catch { /* optional animation */ }
  try {
    const Audio = window.AudioContext || window.webkitAudioContext;
    if (!Audio) return;
    if (!shutterAudio || shutterAudio.state === 'closed') shutterAudio = new Audio();
    const ctx = shutterAudio;
    const play = () => {
      if (ctx.state !== 'running') return;
      const osc = ctx.createOscillator(), gain = ctx.createGain();
      const t = ctx.currentTime;
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(1200, t);
      osc.frequency.exponentialRampToValueAtTime(300, t + 0.065);
      gain.gain.setValueAtTime(0.0001, t);
      gain.gain.exponentialRampToValueAtTime(0.12, t + 0.004);
      gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.075);
      osc.connect(gain).connect(ctx.destination);
      osc.onended = () => { osc.disconnect(); gain.disconnect(); };
      osc.start(t); osc.stop(t + 0.08);
    };
    if (ctx.state === 'running') play();
    else ctx.resume().then(play).catch(() => {});
  } catch { /* feedback must never prevent a scan */ }
}

// ---- feedback when the result arrives ---------------------------------------------------------------------------------------
// kind 'ok' (card recognised) or 'fail' (nothing readable); el = the camera box that flashes green / red.
let hapticLabel = null;
function iosHaptic() {
  // Safari 17.4+ ticks when a <input switch> is toggled by a click; elsewhere this does nothing (best effort)
  try {
    if (!hapticLabel) {
      const label = document.createElement('label');
      label.setAttribute('aria-hidden', 'true');
      label.style.cssText = 'position:fixed;left:-100px;top:0;width:1px;height:1px;opacity:0;overflow:hidden;pointer-events:none';
      const input = document.createElement('input');
      input.type = 'checkbox'; input.setAttribute('switch', ''); input.tabIndex = -1;
      label.append(input);
      document.body.append(label);
      hapticLabel = label;
    }
    hapticLabel.click();
  } catch { /* optional */ }
}
function pulse(ms) {
  let vibrated = false;
  try { if (navigator.vibrate) vibrated = navigator.vibrate(ms); } catch { /* optional hardware */ }
  if (!vibrated) iosHaptic();
}
function tones(list) {
  try {
    const Audio = window.AudioContext || window.webkitAudioContext;
    if (!Audio) return;
    if (!shutterAudio || shutterAudio.state === 'closed') shutterAudio = new Audio();
    const ctx = shutterAudio;
    const play = () => {
      if (ctx.state !== 'running') return;
      for (const [freq, at, dur, type, vol] of list) {
        const osc = ctx.createOscillator(), gain = ctx.createGain();
        const t = ctx.currentTime + at;
        osc.type = type;
        osc.frequency.setValueAtTime(freq, t);
        gain.gain.setValueAtTime(0.0001, t);
        gain.gain.exponentialRampToValueAtTime(vol, t + 0.01);
        gain.gain.exponentialRampToValueAtTime(0.0001, t + dur);
        osc.connect(gain).connect(ctx.destination);
        osc.onended = () => { osc.disconnect(); gain.disconnect(); };
        osc.start(t); osc.stop(t + dur + 0.02);
      }
    };
    if (ctx.state === 'running') play();
    else ctx.resume().then(play).catch(() => {});
  } catch { /* feedback must never break the result */ }
}
function flash(el, color) {
  try {
    if (!el || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const f = document.createElement('div');
    f.style.cssText = `position:absolute;inset:0;pointer-events:none;border-radius:inherit;background:${color}`;
    el.append(f);
    const done = () => f.remove();
    if (f.animate) f.animate([{ opacity: 0.55 }, { opacity: 0 }], { duration: 420, easing: 'ease-out' }).onfinish = done;
    else setTimeout(done, 420);
  } catch { /* optional animation */ }
}
export function resultFeedback(kind, el) {
  if (kind === 'ok') {
    pulse(60);
    flash(el, 'rgba(76,175,80,.9)');
    tones([[660, 0, 0.11, 'sine', 0.12], [880, 0.1, 0.16, 'sine', 0.12]]);
  } else {
    pulse(160);
    flash(el, 'rgba(224,80,80,.9)');
    tones([[170, 0, 0.26, 'triangle', 0.16]]);
  }
}
