// Burst capture for the scan: a few frames ~80 ms apart are scored on a small copy (sharpness of the card area minus a glare
// penalty on the title strip) and only the best moment is kept as an ImageBitmap for the full-size copy. At most two bitmaps
// are alive at a time (the best so far and the one being scored). Everything here is best effort: scan() falls back to a single
// drawImage when createImageBitmap is missing or throws.

export const BURST_FRAMES = 4;      // frames per scan at most
export const BURST_GAP_MS = 80;     // pause between two frames
export const BURST_SIDE = 640;      // long side of the small scoring canvas
export const GLARE_LUMA = 245;      // luminance above this counts as glare
export const GLARE_STRIP = 0.14;    // top share of the card region where the title sits
export const GLARE_WEIGHT = 3;      // score *= 1 - GLARE_WEIGHT * glareShare (floored at 0.05): 33 % glare on the title wipes a frame out

/** data: RGBA ImageData.data of the whole small canvas (w x h); region: [x0, y0, x1, y1] in pixels. -> { sharp, glare, score } */
export function scoreRegion(data, w, h, region) {
  const x0 = Math.max(0, Math.floor(region[0])), y0 = Math.max(0, Math.floor(region[1]));
  const x1 = Math.min(w, Math.ceil(region[2])), y1 = Math.min(h, Math.ceil(region[3]));
  const rw = x1 - x0, rh = y1 - y0;
  if (rw < 3 || rh < 3) return { sharp: 0, glare: 0, score: 0 };
  const Y = new Float32Array(rw * rh);
  for (let y = 0; y < rh; y++) {
    let o = ((y0 + y) * w + x0) * 4, k = y * rw;
    for (let x = 0; x < rw; x++, o += 4) Y[k + x] = 0.299 * data[o] + 0.587 * data[o + 1] + 0.114 * data[o + 2];
  }
  // variance of the 4-neighbour Laplacian over the interior
  let sum = 0, sum2 = 0, n = 0;
  for (let y = 1; y < rh - 1; y++) {
    for (let x = 1; x < rw - 1; x++) {
      const i = y * rw + x;
      const l = 4 * Y[i] - Y[i - 1] - Y[i + 1] - Y[i - rw] - Y[i + rw];
      sum += l; sum2 += l * l; n++;
    }
  }
  const sharp = n ? sum2 / n - (sum / n) ** 2 : 0;
  const stripRows = Math.max(1, Math.round(rh * GLARE_STRIP));
  let hot = 0;
  for (let i = 0; i < stripRows * rw; i++) if (Y[i] > GLARE_LUMA) hot++;
  const glare = hot / (stripRows * rw);
  return { sharp, glare, score: sharp * Math.max(0.05, 1 - GLARE_WEIGHT * glare) };
}

const sleep = ms => new Promise(r => setTimeout(r, ms));

/**
 * Grabs up to `frames` frames of the playing video and returns the best one as
 * { bitmap, score, ms, index, scores } (ms = time createImageBitmap took for that frame) or null when nothing was captured.
 * Throws when the very first frame fails (caller falls back to a plain drawImage).
 * opts.size {width,height}: the processing size; bitmaps are created at that size when it is smaller than the video, so a
 * weak phone never holds more full-size frames than it will process anyway.
 * opts.region: [x0,y0,x1,y1] in frame fractions (guide or live outline). opts.alive(): false aborts. opts.onFirst(): called once.
 */
export async function captureBurst(video, opts = {}) {
  const { size = null, region = [0, 0, 1, 1], alive = () => true, onFirst = null, frames = BURST_FRAMES, gap = BURST_GAP_MS } = opts;
  const vw = video.videoWidth, vh = video.videoHeight;
  const sc = Math.min(1, BURST_SIDE / Math.max(vw, vh));
  const cvs = document.createElement('canvas');
  cvs.width = Math.max(1, Math.round(vw * sc)); cvs.height = Math.max(1, Math.round(vh * sc));
  const g = cvs.getContext('2d', { willReadFrequently: true });
  const px = [region[0] * cvs.width, region[1] * cvs.height, region[2] * cvs.width, region[3] * cvs.height];
  const bmpOpts = size && (size.width < vw || size.height < vh) ? { resizeWidth: size.width, resizeHeight: size.height, resizeQuality: 'medium' } : null;
  let best = null;
  const scores = [];
  try {
    onFirst?.();
    for (let i = 0; i < frames; i++) {
      if (i) await sleep(gap);
      if (!alive() || video.readyState < 2) break;
      let bmp = null;
      try {
        const t = performance.now();
        bmp = bmpOpts ? await createImageBitmap(video, bmpOpts) : await createImageBitmap(video);
        const ms = performance.now() - t;
        g.drawImage(bmp, 0, 0, cvs.width, cvs.height);
        const s = scoreRegion(g.getImageData(0, 0, cvs.width, cvs.height).data, cvs.width, cvs.height, px);
        scores.push(Math.round(s.score));
        if (!best || s.score > best.score) { best?.bitmap.close(); best = { bitmap: bmp, score: s.score, ms, index: i }; bmp = null; }
      } catch (e) {
        if (!best) throw e;   // nothing usable yet: let the caller fall back
        console.warn('burst frame', e);
        break;
      } finally {
        try { bmp?.close(); } catch { /* already closed */ }
      }
    }
  } catch (e) {
    try { best?.bitmap.close(); } catch { /* */ }
    throw e;
  } finally {
    cvs.width = cvs.height = 0;
  }
  return best && { ...best, scores };
}
