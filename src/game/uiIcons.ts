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

export interface BarFrameArt {
  url: string;
  aspect: number;
  leftPct: number;
  rightPct: number;
  topPct: number;
  bottomPct: number;
}

export interface HudArtSet {
  hpFrame: BarFrameArt;
  slimFrame: BarFrameArt;
  bossFrame: BarFrameArt;
  soulIcon: string;
  soundOn: string;
  soundOff: string;
  menuIcon: string;
}

const HUD_PLAYER_FRAME_SRC = '/src/assets/images/hud_player_frame_1797934166882.jpg';
const HUD_SLIM_FRAME_SRC = '/src/assets/images/hud_slim_frame_1797934167499.jpg';
const HUD_BOSS_FRAME_SRC = '/src/assets/images/hud_boss_frame_1797934167183.jpg';
const HUD_TOP_ICONS_SRC = '/src/assets/images/hud_top_icons_1797934169394.jpg';

const EMPTY_FRAME: BarFrameArt = {
  url: '',
  aspect: 6,
  leftPct: 12,
  rightPct: 12,
  topPct: 24,
  bottomPct: 24,
};

function processBarFrame(
  img: HTMLImageElement,
  fallback: { leftPct: number; rightPct: number; topPct: number; bottomPct: number },
  maxWidth: number,
  tolerance = 22,
): BarFrameArt {
  const c = document.createElement('canvas');
  const scale = Math.min(1, maxWidth / Math.max(1, img.width));
  c.width = Math.max(1, Math.round(img.width * scale));
  c.height = Math.max(1, Math.round(img.height * scale));
  const ctx = c.getContext('2d', { willReadFrequently: true });
  if (!ctx) return { ...EMPTY_FRAME, ...fallback };
  ctx.drawImage(img, 0, 0, c.width, c.height);
  clearOuterWhite(ctx, c.width, c.height);
  const cropped = cropAlphaBounds(c, 2);
  const w = cropped.width;
  const h = cropped.height;
  const cctx = cropped.getContext('2d', { willReadFrequently: true });
  if (!cctx || w < 10 || h < 10) return { ...EMPTY_FRAME, ...fallback };

  // Flood-fill the flat dark interior track starting from center so corner filigree stays crisp on top
  const imgData = cctx.getImageData(0, 0, w, h);
  const d = imgData.data;
  const cx = Math.floor(w / 2);
  const cy = Math.floor(h / 2);
  const startP = (cy * w + cx) * 4;
  const r0 = d[startP];
  const g0 = d[startP + 1];
  const b0 = d[startP + 2];

  const visited = new Uint8Array(w * h);
  const queue = new Int32Array(w * h);
  let head = 0;
  let tail = 0;

  let minX = w;
  let maxX = 0;
  let minY = h;
  let maxY = 0;

  const isSlotColor = (idx: number) => {
    const p = idx * 4;
    if (d[p + 3] < 200) return false;
    const dr = Math.abs(d[p] - r0);
    const dg = Math.abs(d[p + 1] - g0);
    const db = Math.abs(d[p + 2] - b0);
    return Math.max(dr, dg, db) <= tolerance && dr + dg + db <= tolerance * 2;
  };

  if (d[startP + 3] > 200 && Math.max(r0, g0, b0) < 95) {
    visited[cy * w + cx] = 1;
    queue[tail++] = cy * w + cx;
  }

  while (head < tail) {
    const i = queue[head++];
    const x = i % w;
    const y = (i - x) / w;
    d[i * 4 + 3] = 0;
    if (x < minX) minX = x;
    if (x > maxX) maxX = x;
    if (y < minY) minY = y;
    if (y > maxY) maxY = y;

    const nb = [i - 1, i + 1, i - w, i + w];
    for (let k = 0; k < 4; k++) {
      const ni = nb[k];
      if (ni < 0 || ni >= w * h) continue;
      const nx = ni % w;
      if (Math.abs(nx - x) > 1) continue;
      if (visited[ni]) continue;
      if (!isSlotColor(ni)) continue;
      visited[ni] = 1;
      queue[tail++] = ni;
    }
  }

  const slotW = maxX - minX + 1;
  const slotH = maxY - minY + 1;
  const validSlot = slotW > w * 0.42 && slotH > h * 0.14 && slotH < h * 0.85;
  if (validSlot) {
    cctx.putImageData(imgData, 0, 0);
  }

  return {
    url: cropped.toDataURL('image/png'),
    aspect: w / Math.max(1, h),
    leftPct: validSlot ? (minX / w) * 100 : fallback.leftPct,
    rightPct: validSlot ? ((w - 1 - maxX) / w) * 100 : fallback.rightPct,
    topPct: validSlot ? (minY / h) * 100 : fallback.topPct,
    bottomPct: validSlot ? ((h - 1 - maxY) / h) * 100 : fallback.bottomPct,
  };
}

let cachedHudPromise: Promise<HudArtSet> | null = null;

export function loadHudArt(): Promise<HudArtSet> {
  if (cachedHudPromise) return cachedHudPromise;
  cachedHudPromise = (async () => {
    const [playerImg, slimImg, bossImg, iconsImg] = await Promise.all([
      loadImg(HUD_PLAYER_FRAME_SRC),
      loadImg(HUD_SLIM_FRAME_SRC),
      loadImg(HUD_BOSS_FRAME_SRC),
      loadImg(HUD_TOP_ICONS_SRC),
    ]);

    const hpFrame = processBarFrame(
      playerImg,
      { leftPct: 14.5, rightPct: 14.5, topPct: 24, bottomPct: 24 },
      560,
      14,
    );
    const slimFrame = processBarFrame(
      slimImg,
      { leftPct: 8.5, rightPct: 8.5, topPct: 25, bottomPct: 25 },
      460,
      18,
    );
    const bossFrame = processBarFrame(
      bossImg,
      { leftPct: 15, rightPct: 15, topPct: 39, bottomPct: 39 },
      860,
      20,
    );

    const cellW = iconsImg.width / 4;
    const cellH = iconsImg.height;
    const extractIcon = (col: number): string => {
      const c = document.createElement('canvas');
      const sw = Math.round(cellW);
      const sh = Math.round(cellH);
      c.width = sw;
      c.height = sh;
      const ctx = c.getContext('2d', { willReadFrequently: true });
      if (!ctx) return '';
      ctx.drawImage(iconsImg, col * cellW, 0, cellW, cellH, 0, 0, sw, sh);
      clearOuterWhite(ctx, sw, sh);
      const cropped = cropAlphaBounds(c, 3);
      const out = document.createElement('canvas');
      const maxD = 128;
      const sc = Math.min(1, maxD / Math.max(cropped.width, cropped.height));
      out.width = Math.max(1, Math.round(cropped.width * sc));
      out.height = Math.max(1, Math.round(cropped.height * sc));
      const octx = out.getContext('2d');
      if (octx) octx.drawImage(cropped, 0, 0, out.width, out.height);
      return out.toDataURL('image/png');
    };

    return {
      hpFrame,
      slimFrame,
      bossFrame,
      soulIcon: extractIcon(0),
      soundOn: extractIcon(1),
      soundOff: extractIcon(2),
      menuIcon: extractIcon(3),
    };
  })().catch(() => ({
    hpFrame: EMPTY_FRAME,
    slimFrame: EMPTY_FRAME,
    bossFrame: EMPTY_FRAME,
    soulIcon: '',
    soundOn: '',
    soundOff: '',
    menuIcon: '',
  }));
  return cachedHudPromise;
}
