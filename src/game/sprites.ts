/**
 * Loads generated gothic character sprites and cleanly strips their pure solid
 * white backgrounds using border flood-fill + neutral-white island cleanup,
 * then auto-crops to the tight non-transparent bounding box so every sprite
 * stands crisply grounded on the stone bridge floor.
 */

export type SpriteKey = 'knight' | 'boss' | 'footman' | 'crossbowman' | 'hound';

export interface ProcessedSprite {
  canvas: HTMLCanvasElement;
  width: number;
  height: number;
  nativeFacing: 1 | -1;
}

export interface GameAssets {
  bg: HTMLImageElement | null;
  sprites: Partial<Record<SpriteKey, ProcessedSprite>>;
  ready: boolean;
}

const SPRITE_SOURCES: Record<SpriteKey, { src: string; nativeFacing: 1 | -1 }> = {
  knight: {
    src: '/src/assets/images/sprite_ashen_knight_1797619067618.jpg',
    nativeFacing: 1,
  },
  boss: {
    src: '/src/assets/images/sprite_cinder_arbiter_1797619068788.jpg',
    nativeFacing: 1,
  },
  footman: {
    src: '/src/assets/images/sprite_hollowed_footman_1797619068072.jpg',
    nativeFacing: -1,
  },
  crossbowman: {
    src: '/src/assets/images/sprite_ashlit_crossbowman_1797619069558.jpg',
    nativeFacing: 1,
  },
  hound: {
    src: '/src/assets/images/sprite_cinder_hound_1797619067866.jpg',
    nativeFacing: 1,
  },
};

export const BG_SRC = '/src/assets/images/bg_ashlit_bridge_1797619067218.jpg';

function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = (err) => reject(err);
    img.src = src;
  });
}

function processSpriteImage(img: HTMLImageElement, nativeFacing: 1 | -1): ProcessedSprite {
  // Downscale slightly to keep crisp 2D detail while minimizing mobile GPU memory
  const maxDim = 420;
  const scale = Math.min(1, maxDim / Math.max(img.width, img.height));
  const w = Math.max(1, Math.round(img.width * scale));
  const h = Math.max(1, Math.round(img.height * scale));

  const work = document.createElement('canvas');
  work.width = w;
  work.height = h;
  const ctx = work.getContext('2d', { willReadFrequently: true });
  if (!ctx) {
    return { canvas: work, width: w, height: h, nativeFacing };
  }

  ctx.drawImage(img, 0, 0, w, h);
  const imageData = ctx.getImageData(0, 0, w, h);
  const d = imageData.data;

  const isOuterWhite = (idx: number): boolean => {
    const r = d[idx];
    const g = d[idx + 1];
    const b = d[idx + 2];
    const max = Math.max(r, g, b);
    const min = Math.min(r, g, b);
    return min >= 224 && max - min <= 26;
  };

  // Flood-fill from all four edges to mark connected background pixels
  const visited = new Uint8Array(w * h);
  const queue = new Int32Array(w * h);
  let head = 0;
  let tail = 0;

  const push = (x: number, y: number) => {
    const pos = y * w + x;
    if (visited[pos]) return;
    if (isOuterWhite(pos * 4)) {
      visited[pos] = 1;
      queue[tail++] = pos;
    }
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
    const pos = queue[head++];
    const x = pos % w;
    const y = (pos - x) / w;
    d[pos * 4 + 3] = 0;
    if (x > 0) push(x - 1, y);
    if (x < w - 1) push(x + 1, y);
    if (y > 0) push(x, y - 1);
    if (y < h - 1) push(x, y + 1);
  }

  // Also clear pure neutral white enclosed pockets (e.g., between legs, bowstring gaps, cape tears)
  for (let i = 0; i < w * h; i++) {
    const idx = i * 4;
    if (d[idx + 3] === 0) continue;
    const r = d[idx];
    const g = d[idx + 1];
    const b = d[idx + 2];
    const max = Math.max(r, g, b);
    const min = Math.min(r, g, b);
    if (min >= 244 && max - min <= 10) {
      d[idx + 3] = 0;
    }
  }

  // Soft 1-pixel edge defringe for crisp dark ink silhouettes over dark gothic sky
  for (let y = 1; y < h - 1; y++) {
    for (let x = 1; x < w - 1; x++) {
      const pos = y * w + x;
      const idx = pos * 4;
      if (d[idx + 3] === 0) continue;
      const hasTransparentNeighbor =
        d[(pos - 1) * 4 + 3] === 0 ||
        d[(pos + 1) * 4 + 3] === 0 ||
        d[(pos - w) * 4 + 3] === 0 ||
        d[(pos + w) * 4 + 3] === 0;
      if (hasTransparentNeighbor) {
        const lum = (d[idx] + d[idx + 1] + d[idx + 2]) / 3;
        if (lum > 180) {
          d[idx + 3] = Math.round(d[idx + 3] * 0.32);
        } else if (lum > 130) {
          d[idx] = Math.round(d[idx] * 0.72);
          d[idx + 1] = Math.round(d[idx + 1] * 0.72);
          d[idx + 2] = Math.round(d[idx + 2] * 0.72);
        }
      }
    }
  }

  ctx.putImageData(imageData, 0, 0);

  // Auto-crop tightly to visible pixels
  let minX = w;
  let minY = h;
  let maxX = 0;
  let maxY = 0;
  let found = false;
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const a = d[(y * w + x) * 4 + 3];
      if (a > 24) {
        found = true;
        if (x < minX) minX = x;
        if (y < minY) minY = y;
        if (x > maxX) maxX = x;
        if (y > maxY) maxY = y;
      }
    }
  }

  if (!found) {
    return { canvas: work, width: w, height: h, nativeFacing };
  }

  const cw = Math.max(1, maxX - minX + 1);
  const ch = Math.max(1, maxY - minY + 1);
  const cropped = document.createElement('canvas');
  cropped.width = cw;
  cropped.height = ch;
  const cctx = cropped.getContext('2d');
  if (cctx) {
    cctx.drawImage(work, minX, minY, cw, ch, 0, 0, cw, ch);
  }
  return { canvas: cropped, width: cw, height: ch, nativeFacing };
}

export async function loadGameAssets(): Promise<GameAssets> {
  const assets: GameAssets = {
    bg: null,
    sprites: {},
    ready: false,
  };

  const bgPromise = loadImage(BG_SRC)
    .then((img) => {
      assets.bg = img;
    })
    .catch((err) => console.warn('Failed to load background image:', err));

  const spriteEntries = Object.entries(SPRITE_SOURCES) as [
    SpriteKey,
    { src: string; nativeFacing: 1 | -1 },
  ][];

  await Promise.all([
    bgPromise,
    ...spriteEntries.map(async ([key, cfg]) => {
      try {
        const img = await loadImage(cfg.src);
        assets.sprites[key] = processSpriteImage(img, cfg.nativeFacing);
      } catch (err) {
        console.warn(`Failed to load sprite ${key}:`, err);
      }
    }),
  ]);

  assets.ready = true;
  return assets;
}
