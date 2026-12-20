/**
 * Cuts out the hand-drawn forged-iron gothic UI button medallions and analog
 * compass D-pad from generated sprite sheets into crisp transparent PNG URLs.
 */

export interface UiIconSet {
  attack: string;
  heavy: string;
  roll: string;
  jump: string;
  shield: string;
  spell: string;
  estus: string;
  interact: string;
  dpad: string;
}

const UI_BUTTONS_SRC = '/src/assets/images/sheet_ui_buttons_1797670630059.jpg';
const UI_DPAD_SRC = '/src/assets/images/ui_dpad_medallion_1797670651269.jpg';

function loadImg(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = reject;
    img.src = src;
  });
}

function clearOuterWhite(ctx: CanvasRenderingContext2D, w: number, h: number): void {
  const imgData = ctx.getImageData(0, 0, w, h);
  const d = imgData.data;
  const visited = new Uint8Array(w * h);
  const queue = new Int32Array(w * h);
  let head = 0;
  let tail = 0;

  const isBg = (idx: number) => {
    const p = idx * 4;
    const r = d[p];
    const g = d[p + 1];
    const b = d[p + 2];
    const mx = Math.max(r, g, b);
    const mn = Math.min(r, g, b);
    return r > 224 && g > 224 && b > 222 && mx - mn < 26;
  };

  const push = (x: number, y: number) => {
    if (x < 0 || x >= w || y < 0 || y >= h) return;
    const i = y * w + x;
    if (visited[i]) return;
    if (!isBg(i)) return;
    visited[i] = 1;
    queue[tail++] = i;
  };

  for (let x = 0; x < w; x++) {
    push(x, 0);
    push(x, h - 1);
  }
  for (let y = 0; y < h; y++) {
    push(0, y);
    push(w - 1, y);
  }

  while (head < tail) {
    const i = queue[head++];
    d[i * 4 + 3] = 0;
    const x = i % w;
    const y = (i - x) / w;
    push(x + 1, y);
    push(x - 1, y);
    push(x, y + 1);
    push(x, y - 1);
  }

  // Soft 1px anti-halo edge feather against pure white
  for (let y = 1; y < h - 1; y++) {
    for (let x = 1; x < w - 1; x++) {
      const i = y * w + x;
      const p = i * 4;
      if (d[p + 3] === 0) continue;
      if (
        d[(i - 1) * 4 + 3] === 0 ||
        d[(i + 1) * 4 + 3] === 0 ||
        d[(i - w) * 4 + 3] === 0 ||
        d[(i + w) * 4 + 3] === 0
      ) {
        const lum = (d[p] + d[p + 1] + d[p + 2]) / 3;
        if (lum > 180) {
          d[p + 3] = Math.round(d[p + 3] * Math.max(0.15, (255 - lum) / 75));
        }
      }
    }
  }

  ctx.putImageData(imgData, 0, 0);
}

function cropAlphaBounds(src: HTMLCanvasElement, pad = 4): HTMLCanvasElement {
  const ctx = src.getContext('2d', { willReadFrequently: true });
  if (!ctx) return src;
  const { width: w, height: h } = src;
  const d = ctx.getImageData(0, 0, w, h).data;
  let x0 = w;
  let y0 = h;
  let x1 = 0;
  let y1 = 0;
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      if (d[(y * w + x) * 4 + 3] > 24) {
        if (x < x0) x0 = x;
        if (y < y0) y0 = y;
        if (x > x1) x1 = x;
        if (y > y1) y1 = y;
      }
    }
  }
  if (x1 <= x0 || y1 <= y0) return src;
  const cx = Math.max(0, x0 - pad);
  const cy = Math.max(0, y0 - pad);
  const cw = Math.min(w - cx, x1 - x0 + 1 + pad * 2);
  const ch = Math.min(h - cy, y1 - y0 + 1 + pad * 2);
  const out = document.createElement('canvas');
  out.width = cw;
  out.height = ch;
  const octx = out.getContext('2d');
  if (octx) octx.drawImage(src, cx, cy, cw, ch, 0, 0, cw, ch);
  return out;
}

let cachedPromise: Promise<UiIconSet> | null = null;

export function loadUiButtonIcons(): Promise<UiIconSet> {
  if (cachedPromise) return cachedPromise;
  cachedPromise = (async () => {
    const [sheet, dpadImg] = await Promise.all([loadImg(UI_BUTTONS_SRC), loadImg(UI_DPAD_SRC)]);
    const cellW = sheet.width / 4;
    const cellH = sheet.height / 2;

    const extractCell = (col: number, row: number): string => {
      const c = document.createElement('canvas');
      const sw = Math.round(cellW);
      const sh = Math.round(cellH);
      c.width = sw;
      c.height = sh;
      const ctx = c.getContext('2d', { willReadFrequently: true });
      if (!ctx) return '';
      ctx.drawImage(sheet, col * cellW, row * cellH, cellW, cellH, 0, 0, sw, sh);
      clearOuterWhite(ctx, sw, sh);
      const cropped = cropAlphaBounds(c, 4);
      // Export at crisp 192px max dimension for fast rendering on mobile
      const out = document.createElement('canvas');
      const maxD = 192;
      const sc = Math.min(1, maxD / Math.max(cropped.width, cropped.height));
      out.width = Math.max(1, Math.round(cropped.width * sc));
      out.height = Math.max(1, Math.round(cropped.height * sc));
      const octx = out.getContext('2d');
      if (octx) octx.drawImage(cropped, 0, 0, out.width, out.height);
      return out.toDataURL('image/png');
    };

    const dc = document.createElement('canvas');
    const dm = 320;
    const dsc = Math.min(1, dm / Math.max(dpadImg.width, dpadImg.height));
    dc.width = Math.round(dpadImg.width * dsc);
    dc.height = Math.round(dpadImg.height * dsc);
    const dctx = dc.getContext('2d', { willReadFrequently: true });
    let dpadUrl = '';
    if (dctx) {
      dctx.drawImage(dpadImg, 0, 0, dc.width, dc.height);
      clearOuterWhite(dctx, dc.width, dc.height);
      dpadUrl = cropAlphaBounds(dc, 4).toDataURL('image/png');
    }

    return {
      attack: extractCell(0, 0),
      heavy: extractCell(1, 0),
      roll: extractCell(2, 0),
      jump: extractCell(3, 0),
      shield: extractCell(0, 1),
      spell: extractCell(1, 1),
      estus: extractCell(2, 1),
      interact: extractCell(3, 1),
      dpad: dpadUrl,
    };
  })().catch(() => ({
    attack: '',
    heavy: '',
    roll: '',
    jump: '',
    shield: '',
    spell: '',
    estus: '',
    interact: '',
    dpad: '',
  }));
  return cachedPromise;
}
