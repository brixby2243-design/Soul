/**
 * High-precision loader and silhouette slicer for the gothic backdrop,
 * seamless stone masonry texture, architectural props, and all 6 hand-drawn
 * frame-by-frame sprite sheets.
 *
 * Key cutout improvements:
 * - True minimum-ink-valley row/column splitting (never chops blades/capes).
 * - Perceptual border flood-fill + feathered anti-halo color decontamination
 *   against #FFFFFF so dark ink outlines stay razor-crisp on dark stone and
 *   silver armor highlights/eyes/teeth are never eaten.
 * - Large-pocket interior clearing (>= 18px connected white regions only).
 * - Connected-component caption/arrow stripping for boss captions and lever arrow.
 * - Neutral-tone boot-centroid anchoring so feet never slide sideways on swings.
 */

export type PropKey =
  | 'gargoyle'
  | 'window'
  | 'bonfire'
  | 'lantern'
  | 'sarcophagus'
  | 'fogPortal'
  | 'fogArch'
  | 'shortcutArch'
  | 'shortcutPortcullis'
  | 'streetLamp'
  | 'brazier'
  | 'pillar'
  | 'chainBracket'
  | 'balustrade'
  | 'soulRelic'
  | 'ruinStair'
  | 'ruinArch'
  | 'ruinRubble'
  | 'gateAmber'
  | 'gateBlue'
  | 'trimCoping'
  | 'trimCorbel'
  | 'trimGrate'
  | 'trimPlinth'
  | 'wallSconce'
  | 'altarPlinth'
  | 'bronzeBell'
  | 'buttressPilaster'
  | 'slabIntact'
  | 'slabCracked'
  | 'slabMossy'
  | 'slabMarble'
  | 'parapetIntact'
  | 'parapetBroken'
  | 'parapetBreach'
  | 'parapetIron'
  | 'statueWeeping'
  | 'statueKnight'
  | 'graveStone'
  | 'memorialStele'
  | 'fallenGreatsword'
  | 'fallenHalberd'
  | 'bannerCrimson'
  | 'bannerBlue'
  | 'propBarrels'
  | 'propCrates'
  | 'propUrns'
  | 'propBones'
  | 'rubbleShards'
  | 'rubbleColumn'
  | 'rootsHanging'
  | 'rootsCorner';

export interface ProcessedSprite {
  canvas: HTMLCanvasElement;
  width: number;
  height: number;
}

export interface SpriteFrame {
  canvas: HTMLCanvasElement;
  flashCanvas?: HTMLCanvasElement;
  w: number;
  h: number;
  anchorX: number; // 0..1 normalized pivot X
  anchorY: number; // 0..1 normalized pivot Y
}

export interface SpriteBank {
  knightRun: SpriteFrame[];
  knightRoll: SpriteFrame[];
  knightIdle: SpriteFrame[];
  knightJumpUp: SpriteFrame[];
  knightFall: SpriteFrame[];
  knightLand: SpriteFrame[];
  knightLight1: SpriteFrame[];
  knightLight2: SpriteFrame[];
  knightHeavy: SpriteFrame[];
  knightParry: SpriteFrame[];
  knightBlock: SpriteFrame[];
  knightRiposte: SpriteFrame[];
  knightHeal: SpriteFrame[];
  knightHurt: SpriteFrame[];
  knightDead: SpriteFrame[];
  knightRefH: number;

  bossIdle: SpriteFrame[];
  bossWalk: SpriteFrame[];
  bossHeavySlash: SpriteFrame[];
  bossDashWindup: SpriteFrame[];
  bossLunge: SpriteFrame[];
  bossUppercut: SpriteFrame[];
  bossStagger: SpriteFrame[];
  bossRoar: SpriteFrame[];
  bossDead: SpriteFrame[];
  bossDelayedSlam: SpriteFrame[];
  bossSpinCombo: SpriteFrame[];
  bossRefH: number;

  // Phase 2: Dual Flaming Sword Arbiter
  bossP2Idle: SpriteFrame[];
  bossP2Walk: SpriteFrame[];
  bossP2Roar: SpriteFrame[];
  bossP2Stagger: SpriteFrame[];
  bossP2Dead: SpriteFrame[];
  bossP2CrossWindup: SpriteFrame[];
  bossP2CrossSlash: SpriteFrame[];
  bossP2WhirlWindup: SpriteFrame[];
  bossP2WhirlDash: SpriteFrame[];
  bossP2JumpLaunch: SpriteFrame[];
  bossP2JumpDive: SpriteFrame[];
  bossP2JumpImpact: SpriteFrame[];
  bossP2Recover: SpriteFrame[];
  bossP2RefH: number;

  footmanIdle: SpriteFrame[];
  footmanWalk: SpriteFrame[];
  footmanWindup: SpriteFrame[];
  footmanThrust: SpriteFrame[];
  footmanRecover: SpriteFrame[];
  footmanCleave: SpriteFrame[];
  footmanSweep: SpriteFrame[];
  footmanGuard: SpriteFrame[];
  footmanHurt: SpriteFrame[];
  footmanStagger: SpriteFrame[];
  footmanFall: SpriteFrame[];
  footmanDead: SpriteFrame[];
  footmanRefH: number;

  xbowIdle: SpriteFrame[];
  xbowAim: SpriteFrame[];
  xbowFire: SpriteFrame[];
  xbowRecoil: SpriteFrame[];
  xbowRetreat: SpriteFrame[];
  xbowReload: SpriteFrame[];
  xbowVolley: SpriteFrame[];
  xbowRetreatShot: SpriteFrame[];
  xbowHurt: SpriteFrame[];
  xbowStagger: SpriteFrame[];
  xbowFall: SpriteFrame[];
  xbowDead: SpriteFrame[];
  xbowRefH: number;

  houndRun: SpriteFrame[];
  houndIdle: SpriteFrame[];
  houndCrouch: SpriteFrame[];
  houndLeap: SpriteFrame[];
  houndLand: SpriteFrame[];
  houndWalk: SpriteFrame[];
  houndBite: SpriteFrame[];
  houndHurt: SpriteFrame[];
  houndStagger: SpriteFrame[];
  houndDead: SpriteFrame[];
  houndRefH: number;

  bonfireLit: SpriteFrame[];
  lanternFrames: SpriteFrame[];
  bannerFrames: SpriteFrame[];
  bloodstain: SpriteFrame | null;
  leverBase: SpriteFrame | null;

  vfxLightSlash: SpriteFrame | null;
  vfxHeavySlash: SpriteFrame | null;
  vfxParryBurst: SpriteFrame | null;
  vfxCritBurst: SpriteFrame | null;
  vfxSmoke: SpriteFrame | null;
  vfxSparks: SpriteFrame | null;

  // Hand-drawn weapon, projectile & magic sprites
  projBolt: SpriteFrame | null;
  projBoltIron: SpriteFrame | null;
  projBoltVolley: SpriteFrame | null;
  projBoltRetreat: SpriteFrame | null;
  projCinderBolt: SpriteFrame | null;
  projEmberWave: SpriteFrame | null;
  projBossWave: SpriteFrame | null;
  projBossXWave: SpriteFrame | null;
  fxBossPillar: SpriteFrame | null;
  fxLavaFissure: SpriteFrame | null;
  fxVolcanoErupt: SpriteFrame | null;
  fxWardSigil: SpriteFrame | null;
  fxParryCrescent: SpriteFrame | null;
  fxSpearThrust: SpriteFrame | null;
  fxShockwaveCrest: SpriteFrame | null;
}

export interface GameAssets {
  bg: HTMLImageElement | null;
  cathedralBg: HTMLImageElement | null;
  stonePattern: CanvasPattern | null;
  stoneCanvas: HTMLCanvasElement | null;
  cryptPattern: CanvasPattern | null;
  cryptCanvas: HTMLCanvasElement | null;
  towerPattern: CanvasPattern | null;
  towerCanvas: HTMLCanvasElement | null;
  cathedralPattern: CanvasPattern | null;
  cathedralCanvas: HTMLCanvasElement | null;
  props: Partial<Record<PropKey, ProcessedSprite>>;
  sprites: SpriteBank;
  ready: boolean;
}

export const BG_SRC = '/src/assets/images/bg_ashlit_bridge_1797619067218.jpg';
export const CATHEDRAL_BG_SRC = '/src/assets/images/asset_cathedral_arena_bg_1797669719841.jpg';
export const STONE_TEX_SRC = '/src/assets/images/tex_gothic_stone_bridge_1797620516657.jpg';
export const CRYPT_TEX_SRC = '/src/assets/images/tex_zone_crypt_1797912928256.jpg';
export const TOWER_TEX_SRC = '/src/assets/images/tex_zone_tower_1797912928536.jpg';
export const CATHEDRAL_TEX_SRC = '/src/assets/images/tex_zone_cathedral_1797912928950.jpg';

const NEW_PROP_SRCS = {
  fogPortal: '/src/assets/images/asset_fog_portal_1797669717269.jpg',
  shortcutGate: '/src/assets/images/asset_shortcut_gate_1797669717993.jpg',
  lampBrazier: '/src/assets/images/asset_lamp_brazier_1797669718082.jpg',
  archKit: '/src/assets/images/asset_arch_kit_1797669719633.jpg',
  soulRelic: '/src/assets/images/asset_soul_relic_1797669720849.jpg',
  labyrinthRuins: '/src/assets/images/prop_labyrinth_ruins_1797670630181.jpg',
  labyrinthGates: '/src/assets/images/prop_labyrinth_gates_1797750556222.jpg',
  projectilesMagic: '/src/assets/images/sheet_projectiles_magic_1797750547787.jpg',
  projectilesV2: '/src/assets/images/sheet_projectiles_v2_1797912931970.jpg',
  platformTrimKit: '/src/assets/images/prop_platform_trim_kit_1797912930497.jpg',
  archDetails: '/src/assets/images/prop_arch_details_1797912931850.jpg',
  deckSlabs: '/src/assets/images/sheet_deck_slabs_1797914322697.jpg',
  parapetsV2: '/src/assets/images/sheet_parapets_v2_1797914324063.jpg',
  statuesGraves: '/src/assets/images/sheet_statues_graves_1797914324954.jpg',
  fallenBanners: '/src/assets/images/sheet_fallen_banners_1797914326331.jpg',
  clutterCrypt: '/src/assets/images/sheet_clutter_crypt_1797914327308.jpg',
  rubbleRoots: '/src/assets/images/sheet_rubble_roots_1797914326582.jpg',
  weaponFxIcons: '/src/assets/images/sheet_weapon_fx_icons_1797750549585.jpg',
};

const PROP_SOURCES: Partial<Record<PropKey, { src: string; maxDim: number; minInteriorArea: number }>> = {
  gargoyle: {
    src: '/src/assets/images/prop_gargoyle_statue_1797620515690.jpg',
    maxDim: 680,
    minInteriorArea: 28,
  },
  window: {
    src: '/src/assets/images/prop_cathedral_window_1797620516960.jpg',
    maxDim: 820,
    minInteriorArea: 0, // preserve stained glass panes!
  },
  bonfire: {
    src: '/src/assets/images/prop_gothic_bonfire_1797620517684.jpg',
    maxDim: 560,
    minInteriorArea: 26,
  },
  lantern: {
    src: '/src/assets/images/prop_gothic_lantern_1797620518045.jpg',
    maxDim: 480,
    minInteriorArea: 22,
  },
  sarcophagus: {
    src: '/src/assets/images/prop_stone_sarcophagus_1797620518670.jpg',
    maxDim: 680,
    minInteriorArea: 0,
  },
  soulRelic: {
    src: NEW_PROP_SRCS.soulRelic,
    maxDim: 520,
    minInteriorArea: 0, // preserve glowing golden flame wisps & filigree glass!
  },
};

const SHEET_SRCS = {
  knightMotion: '/src/assets/images/sheet_knight_motion_1797621339020.jpg',
  knightCombat: '/src/assets/images/sheet_knight_combat_1797621341647.jpg',
  bossP1Core: '/src/assets/images/boss_p1_core_1797932524002.jpg',
  bossP1Attacks: '/src/assets/images/boss_p1_attacks_1797932524184.jpg',
  bossP2Core: '/src/assets/images/boss_p2_core_1797932525978.jpg',
  bossP2Attacks: '/src/assets/images/boss_p2_attacks_1797932527869.jpg',
  bossP2Fx: '/src/assets/images/boss_p2_fx_1797932526644.jpg',
  enemiesHumanoid: '/src/assets/images/sheet_enemies_humanoid_1797621342832.jpg',
  cinderHound: '/src/assets/images/sheet_cinder_hound_1797621343102.jpg',
  worldVfx: '/src/assets/images/sheet_world_vfx_1797621343430.jpg',
  footmanExtra: '/src/assets/images/sheet_footman_extra_1797670628812.jpg',
  xbowExtra: '/src/assets/images/sheet_xbow_match_extra_1797750553340.jpg',
  houndExtra: '/src/assets/images/sheet_hound_match_extra_1797750554726.jpg',
};

export function createEmptySpriteBank(): SpriteBank {
  return {
    knightRun: [],
    knightRoll: [],
    knightIdle: [],
    knightJumpUp: [],
    knightFall: [],
    knightLand: [],
    knightLight1: [],
    knightLight2: [],
    knightHeavy: [],
    knightParry: [],
    knightBlock: [],
    knightRiposte: [],
    knightHeal: [],
    knightHurt: [],
    knightDead: [],
    knightRefH: 180,

    bossIdle: [],
    bossWalk: [],
    bossHeavySlash: [],
    bossDashWindup: [],
    bossLunge: [],
    bossUppercut: [],
    bossStagger: [],
    bossRoar: [],
    bossDead: [],
    bossDelayedSlam: [],
    bossSpinCombo: [],
    bossRefH: 220,

    bossP2Idle: [],
    bossP2Walk: [],
    bossP2Roar: [],
    bossP2Stagger: [],
    bossP2Dead: [],
    bossP2CrossWindup: [],
    bossP2CrossSlash: [],
    bossP2WhirlWindup: [],
    bossP2WhirlDash: [],
    bossP2JumpLaunch: [],
    bossP2JumpDive: [],
    bossP2JumpImpact: [],
    bossP2Recover: [],
    bossP2RefH: 220,

    footmanIdle: [],
    footmanWalk: [],
    footmanWindup: [],
    footmanThrust: [],
    footmanRecover: [],
    footmanCleave: [],
    footmanSweep: [],
    footmanGuard: [],
    footmanHurt: [],
    footmanStagger: [],
    footmanFall: [],
    footmanDead: [],
    footmanRefH: 180,

    xbowIdle: [],
    xbowAim: [],
    xbowFire: [],
    xbowRecoil: [],
    xbowRetreat: [],
    xbowReload: [],
    xbowVolley: [],
    xbowRetreatShot: [],
    xbowHurt: [],
    xbowStagger: [],
    xbowFall: [],
    xbowDead: [],
    xbowRefH: 180,

    houndRun: [],
    houndIdle: [],
    houndCrouch: [],
    houndLeap: [],
    houndLand: [],
    houndWalk: [],
    houndBite: [],
    houndHurt: [],
    houndStagger: [],
    houndDead: [],
    houndRefH: 130,

    bonfireLit: [],
    lanternFrames: [],
    bannerFrames: [],
    bloodstain: null,
    leverBase: null,

    vfxLightSlash: null,
    vfxHeavySlash: null,
    vfxParryBurst: null,
    vfxCritBurst: null,
    vfxSmoke: null,
    vfxSparks: null,

    projBolt: null,
    projBoltIron: null,
    projBoltVolley: null,
    projBoltRetreat: null,
    projCinderBolt: null,
    projEmberWave: null,
    projBossWave: null,
    projBossXWave: null,
    fxBossPillar: null,
    fxLavaFissure: null,
    fxVolcanoErupt: null,
    fxWardSigil: null,
    fxParryCrescent: null,
    fxSpearThrust: null,
    fxShockwaveCrest: null,
  };
}

function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = (err) => reject(err);
    img.src = src;
  });
}

/**
 * Removes #FFFFFF background via 4-way border flood-fill, optionally clears
 * only large enclosed background pockets (preserving tiny eye/blade gleams),
 * and runs soft feathered anti-halo color decontamination on border pixels.
 */
function matteWhiteBackground(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  minInteriorArea: number,
): void {
  const imageData = ctx.getImageData(0, 0, w, h);
  const d = imageData.data;

  // Perceptual whiteness test: stops cleanly at dark ink outlines and colored flames/highlights
  const isBgWhite = (idx: number): boolean => {
    const r = d[idx];
    const g = d[idx + 1];
    const b = d[idx + 2];
    const max = Math.max(r, g, b);
    const min = Math.min(r, g, b);
    return min >= 224 && max - min <= 24;
  };

  const isStrictInteriorWhite = (idx: number): boolean => {
    const r = d[idx];
    const g = d[idx + 1];
    const b = d[idx + 2];
    const max = Math.max(r, g, b);
    const min = Math.min(r, g, b);
    return min >= 241 && max - min <= 12;
  };

  // 1. Border flood-fill removal
  const visited = new Uint8Array(w * h);
  const queue = new Int32Array(w * h);
  let head = 0;
  let tail = 0;

  const push = (x: number, y: number) => {
    const pos = y * w + x;
    if (visited[pos]) return;
    if (isBgWhite(pos * 4)) {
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

  // 2. Clear ONLY large enclosed pure-white gaps (between legs, cape arches, ribs)
  if (minInteriorArea > 0) {
    const seen = new Uint8Array(w * h);
    const stack = new Int32Array(w * h);
    for (let y = 1; y < h - 1; y++) {
      for (let x = 1; x < w - 1; x++) {
        const start = y * w + x;
        if (seen[start] || d[start * 4 + 3] === 0) continue;
        if (!isStrictInteriorWhite(start * 4)) continue;

        let stLen = 0;
        let compLen = 0;
        seen[start] = 1;
        stack[stLen++] = start;
        const comp: number[] = [];

        while (stLen > 0) {
          const p = stack[--stLen];
          comp.push(p);
          compLen++;
          const px = p % w;
          const py = (p - px) / w;
          if (px > 0) {
            const np = p - 1;
            if (!seen[np] && d[np * 4 + 3] > 0 && isStrictInteriorWhite(np * 4)) {
              seen[np] = 1;
              stack[stLen++] = np;
            }
          }
          if (px < w - 1) {
            const np = p + 1;
            if (!seen[np] && d[np * 4 + 3] > 0 && isStrictInteriorWhite(np * 4)) {
              seen[np] = 1;
              stack[stLen++] = np;
            }
          }
          if (py > 0) {
            const np = p - w;
            if (!seen[np] && d[np * 4 + 3] > 0 && isStrictInteriorWhite(np * 4)) {
              seen[np] = 1;
              stack[stLen++] = np;
            }
          }
          if (py < h - 1) {
            const np = p + w;
            if (!seen[np] && d[np * 4 + 3] > 0 && isStrictInteriorWhite(np * 4)) {
              seen[np] = 1;
              stack[stLen++] = np;
            }
          }
        }

        if (compLen >= minInteriorArea) {
          for (let i = 0; i < comp.length; i++) {
            d[comp[i] * 4 + 3] = 0;
          }
        }
      }
    }
  }

  // 3. Soft 2-pass anti-halo color decontamination on boundary pixels touching alpha === 0
  for (let pass = 0; pass < 2; pass++) {
    const toFade: { idx: number; a: number; r: number; g: number; b: number }[] = [];
    for (let y = 1; y < h - 1; y++) {
      for (let x = 1; x < w - 1; x++) {
        const pos = y * w + x;
        const idx = pos * 4;
        const a0 = d[idx + 3];
        if (a0 === 0) continue;
        const touchesBg =
          d[(pos - 1) * 4 + 3] === 0 ||
          d[(pos + 1) * 4 + 3] === 0 ||
          d[(pos - w) * 4 + 3] === 0 ||
          d[(pos + w) * 4 + 3] === 0;
        if (!touchesBg) continue;

        const r = d[idx];
        const g = d[idx + 1];
        const b = d[idx + 2];
        const lum = 0.299 * r + 0.587 * g + 0.114 * b;
        const chroma = Math.max(r, g, b) - Math.min(r, g, b);

        // Kill neutral white/light-grey JPEG fringe around dark ink outlines
        if (chroma <= 26 && lum >= 188) {
          const factor = Math.max(0.08, Math.min(1, (242 - lum) / 54));
          const na = Math.round(a0 * factor * (pass === 0 ? 0.85 : 0.7));
          // Color decontaminate toward dark neutral charcoal
          const nr = Math.round(Math.max(0, r * factor * 0.65));
          const ng = Math.round(Math.max(0, g * factor * 0.65));
          const nb = Math.round(Math.max(0, b * factor * 0.65));
          toFade.push({ idx, a: na, r: nr, g: ng, b: nb });
        } else if (pass === 0 && chroma <= 28 && lum >= 148) {
          // Slight edge darkening removes bright rim aliasing against dark castle stone
          toFade.push({
            idx,
            a: a0,
            r: Math.round(r * 0.72),
            g: Math.round(g * 0.72),
            b: Math.round(b * 0.72),
          });
        }
      }
    }
    for (const f of toFade) {
      d[f.idx] = f.r;
      d[f.idx + 1] = f.g;
      d[f.idx + 2] = f.b;
      d[f.idx + 3] = f.a;
    }
  }

  ctx.putImageData(imageData, 0, 0);
}

/**
 * Keeps only connected opaque components with at least `minArea` pixels.
 * When `onlyLargest` is true, keeps solely the single largest connected shape —
 * completely removing floating red arrows, stray outlines, and tiny text letters!
 */
function pruneComponents(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  opts: { onlyLargest?: boolean; minArea?: number },
): void {
  const imageData = ctx.getImageData(0, 0, w, h);
  const d = imageData.data;
  const label = new Int32Array(w * h);
  const areas: number[] = [0];
  let nextId = 1;
  const stack = new Int32Array(w * h);

  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const start = y * w + x;
      if (label[start] !== 0 || d[start * 4 + 3] <= 24) continue;
      const id = nextId++;
      let stLen = 0;
      let area = 0;
      label[start] = id;
      stack[stLen++] = start;

      while (stLen > 0) {
        const p = stack[--stLen];
        area++;
        const px = p % w;
        const py = (p - px) / w;
        for (let dy = -1; dy <= 1; dy++) {
          const ny = py + dy;
          if (ny < 0 || ny >= h) continue;
          for (let dx = -1; dx <= 1; dx++) {
            if (dx === 0 && dy === 0) continue;
            const nx = px + dx;
            if (nx < 0 || nx >= w) continue;
            const np = ny * w + nx;
            if (label[np] === 0 && d[np * 4 + 3] > 24) {
              label[np] = id;
              stack[stLen++] = np;
            }
          }
        }
      }
      areas.push(area);
    }
  }

  let keepId = -1;
  if (opts.onlyLargest && areas.length > 1) {
    let best = -1;
    for (let id = 1; id < areas.length; id++) {
      if (areas[id] > best) {
        best = areas[id];
        keepId = id;
      }
    }
  }

  const minArea = opts.minArea ?? 0;
  for (let i = 0; i < w * h; i++) {
    const id = label[i];
    if (id === 0) continue;
    const drop = opts.onlyLargest ? id !== keepId : areas[id] < minArea;
    if (drop) d[i * 4 + 3] = 0;
  }

  ctx.putImageData(imageData, 0, 0);
}

function tightCropCanvas(src: HTMLCanvasElement, pad = 2): HTMLCanvasElement {
  const w = src.width;
  const h = src.height;
  const ctx = src.getContext('2d', { willReadFrequently: true });
  if (!ctx) return src;
  const d = ctx.getImageData(0, 0, w, h).data;

  let minX = w;
  let minY = h;
  let maxX = -1;
  let maxY = -1;
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      if (d[(y * w + x) * 4 + 3] > 28) {
        if (x < minX) minX = x;
        if (y < minY) minY = y;
        if (x > maxX) maxX = x;
        if (y > maxY) maxY = y;
      }
    }
  }
  if (maxX < minX || maxY < minY) return src;
  minX = Math.max(0, minX - pad);
  minY = Math.max(0, minY - pad);
  maxX = Math.min(w - 1, maxX + pad);
  maxY = Math.min(h - 1, maxY + pad);
  const cw = maxX - minX + 1;
  const ch = maxY - minY + 1;
  const out = document.createElement('canvas');
  out.width = cw;
  out.height = ch;
  const octx = out.getContext('2d');
  if (octx) octx.drawImage(src, minX, minY, cw, ch, 0, 0, cw, ch);
  return out;
}

export function buildFlashCanvas(src: HTMLCanvasElement): HTMLCanvasElement {
  const fc = document.createElement('canvas');
  fc.width = src.width;
  fc.height = src.height;
  const fctx = fc.getContext('2d');
  if (!fctx) return src;
  fctx.drawImage(src, 0, 0);
  fctx.globalCompositeOperation = 'source-in';
  fctx.fillStyle = '#fff5de';
  fctx.fillRect(0, 0, fc.width, fc.height);
  return fc;
}

function processCutout(
  img: HTMLImageElement,
  maxDim: number,
  minInteriorArea: number,
): ProcessedSprite {
  const scale = Math.min(1, maxDim / Math.max(img.width, img.height));
  const w = Math.max(1, Math.round(img.width * scale));
  const h = Math.max(1, Math.round(img.height * scale));

  const work = document.createElement('canvas');
  work.width = w;
  work.height = h;
  const ctx = work.getContext('2d', { willReadFrequently: true });
  if (!ctx) return { canvas: work, width: w, height: h };

  ctx.drawImage(img, 0, 0, w, h);
  matteWhiteBackground(ctx, w, h, minInteriorArea);
  pruneComponents(ctx, w, h, { minArea: 40 });
  const cropped = tightCropCanvas(work, 2);
  return { canvas: cropped, width: cropped.width, height: cropped.height };
}

type AnchorMode = 'foot' | 'center' | 'top' | 'bottom';

interface SliceOptions {
  anchorMode?: AnchorMode;
  minInteriorArea?: number;
  onlyLargest?: boolean;
  minComponentArea?: number;
  buildFlash?: boolean;
  /** Optional explicit normalized horizontal cut points inside the row [0..1] */
  xCuts?: number[];
}

function makeFrameFromRect(
  sheet: HTMLCanvasElement,
  sx: number,
  sy: number,
  sw: number,
  sh: number,
  opts: SliceOptions,
): SpriteFrame | null {
  const x0 = Math.max(0, Math.floor(sx));
  const y0 = Math.max(0, Math.floor(sy));
  const w = Math.max(1, Math.min(sheet.width - x0, Math.ceil(sw)));
  const h = Math.max(1, Math.min(sheet.height - y0, Math.ceil(sh)));

  const cell = document.createElement('canvas');
  cell.width = w;
  cell.height = h;
  const ctx = cell.getContext('2d', { willReadFrequently: true });
  if (!ctx) return null;
  ctx.drawImage(sheet, x0, y0, w, h, 0, 0, w, h);

  matteWhiteBackground(ctx, w, h, opts.minInteriorArea ?? 26);

  if (opts.onlyLargest) {
    pruneComponents(ctx, w, h, { onlyLargest: true });
  } else if (opts.minComponentArea && opts.minComponentArea > 0) {
    pruneComponents(ctx, w, h, { minArea: opts.minComponentArea });
  }

  const cropped = tightCropCanvas(cell, 2);
  const cw = cropped.width;
  const ch = cropped.height;
  if (cw < 8 || ch < 8) return null;

  const mode = opts.anchorMode ?? 'foot';
  let anchorX = 0.5;
  let anchorY = 1;

  if (mode === 'center') {
    anchorX = 0.5;
    anchorY = 0.5;
  } else if (mode === 'bottom') {
    anchorX = 0.5;
    anchorY = 0.96;
  } else if (mode === 'top') {
    const cctx = cropped.getContext('2d', { willReadFrequently: true });
    if (cctx) {
      const d = cctx.getImageData(0, 0, cw, ch).data;
      let sumX = 0;
      let count = 0;
      const topEnd = Math.max(2, Math.ceil(ch * 0.12));
      for (let y = 0; y < topEnd; y++) {
        for (let x = 0; x < cw; x++) {
          if (d[(y * cw + x) * 4 + 3] > 90) {
            sumX += x;
            count++;
          }
        }
      }
      if (count > 0) anchorX = sumX / count / cw;
    }
    anchorY = 0.04;
  } else {
    // Foot anchor: strictly prefer neutral armored/boot pixels in bottom 22%
    // (ignores glowing orange flame bursts & white slash arcs so feet stay locked!)
    const cctx = cropped.getContext('2d', { willReadFrequently: true });
    if (cctx) {
      const d = cctx.getImageData(0, 0, cw, ch).data;
      const bandStart = Math.floor(ch * 0.78);
      let sumX = 0;
      let count = 0;
      let fallbackSum = 0;
      let fallbackCount = 0;
      for (let y = bandStart; y < ch; y++) {
        for (let x = 0; x < cw; x++) {
          const idx = (y * cw + x) * 4;
          if (d[idx + 3] < 140) continue;
          const r = d[idx];
          const g = d[idx + 1];
          const b = d[idx + 2];
          const chroma = Math.max(r, g, b) - Math.min(r, g, b);
          const lum = 0.299 * r + 0.587 * g + 0.114 * b;
          fallbackSum += x;
          fallbackCount++;
          // Armored boots & stone-toned legs have low chroma and darker/mid luminance
          if (chroma < 48 && lum < 175) {
            sumX += x;
            count++;
          }
        }
      }
      if (count >= 12) {
        anchorX = sumX / count / cw;
      } else if (fallbackCount > 0) {
        anchorX = fallbackSum / fallbackCount / cw;
      }
      anchorX = Math.max(0.26, Math.min(0.74, anchorX));
    }
    anchorY = 0.985;
  }

  return {
    canvas: cropped,
    flashCanvas: opts.buildFlash ? buildFlashCanvas(cropped) : undefined,
    w: cw,
    h: ch,
    anchorX,
    anchorY,
  };
}

/**
 * Finds the lowest-ink vertical gutter near each target cut X position inside
 * a horizontal row band, guaranteeing splits ALWAYS fall through pure white
 * space between characters instead of chopping swords, spears, or capes.
 */
function findValleyCuts(
  mask: Uint8Array,
  sw: number,
  y0: number,
  y1: number,
  count: number,
): number[] {
  const colSums = new Int32Array(sw);
  for (let y = y0; y <= y1; y++) {
    const off = y * sw;
    for (let x = 0; x < sw; x++) {
      colSums[x] += mask[off + x];
    }
  }

  const cuts: number[] = [0];
  const cellW = sw / count;
  const searchHalf = Math.round(cellW * 0.36);

  for (let i = 1; i < count; i++) {
    const center = Math.round(i * cellW);
    const lo = Math.max(cuts[i - 1] + 36, center - searchHalf);
    const hi = Math.min(sw - (count - i) * 36, center + searchHalf);

    let bestX = center;
    let bestScore = Infinity;
    for (let x = lo; x <= hi; x++) {
      // Score uses 5px smoothed density + tiny tie-break favoring ideal center
      const smooth =
        (colSums[Math.max(0, x - 2)] +
          colSums[Math.max(0, x - 1)] +
          colSums[x] +
          colSums[Math.min(sw - 1, x + 1)] +
          colSums[Math.min(sw - 1, x + 2)]) *
        10;
      const distPenalty = Math.abs(x - center) * 0.08;
      const score = smooth + distPenalty;
      if (score < bestScore) {
        bestScore = score;
        bestX = x;
      }
    }
    cuts.push(bestX);
  }
  cuts.push(sw);
  return cuts;
}

/**
 * Slices a horizontal row using either explicit normalized X cuts or
 * automatic minimum-ink-valley cuts.
 */
function sliceRow(
  rawSheet: HTMLCanvasElement,
  mask: Uint8Array,
  y0Norm: number,
  y1Norm: number,
  expectedCount: number,
  opts: SliceOptions = {},
): SpriteFrame[] {
  const sw = rawSheet.width;
  const sh = rawSheet.height;
  const y0 = Math.max(0, Math.floor(y0Norm * sh));
  const y1 = Math.min(sh - 1, Math.ceil(y1Norm * sh));
  const bandH = Math.max(1, y1 - y0 + 1);

  const cuts =
    opts.xCuts && opts.xCuts.length === expectedCount + 1
      ? opts.xCuts.map((c) => Math.round(c * sw))
      : findValleyCuts(mask, sw, y0, y1, expectedCount);

  const out: SpriteFrame[] = [];
  for (let i = 0; i < expectedCount; i++) {
    const x0 = cuts[i];
    const x1 = cuts[i + 1];
    const f = makeFrameFromRect(rawSheet, x0, y0, Math.max(1, x1 - x0), bandH, opts);
    if (f) out.push(f);
  }
  return out;
}

/**
 * Finds horizontal row-separating blank valleys between `rowCount` stacked rows.
 */
function findRowValleys(mask: Uint8Array, sw: number, sh: number, rowCount: number): number[] {
  const rowSums = new Int32Array(sh);
  for (let y = 0; y < sh; y++) {
    const off = y * sw;
    for (let x = 0; x < sw; x++) {
      rowSums[y] += mask[off + x];
    }
  }
  const cuts: number[] = [0];
  const rowH = sh / rowCount;
  const searchHalf = Math.round(rowH * 0.22);
  for (let i = 1; i < rowCount; i++) {
    const center = Math.round(i * rowH);
    const lo = Math.max(cuts[i - 1] + 50, center - searchHalf);
    const hi = Math.min(sh - (rowCount - i) * 50, center + searchHalf);
    let bestY = center;
    let bestScore = Infinity;
    for (let y = lo; y <= hi; y++) {
      const score =
        rowSums[Math.max(0, y - 1)] * 10 +
        rowSums[y] * 10 +
        rowSums[Math.min(sh - 1, y + 1)] * 10 +
        Math.abs(y - center) * 0.05;
      if (score < bestScore) {
        bestScore = score;
        bestY = y;
      }
    }
    cuts.push(bestY);
  }
  cuts.push(sh);
  return cuts;
}

function prepareSheet(img: HTMLImageElement): { canvas: HTMLCanvasElement; mask: Uint8Array } {
  // Keep native 1376x768 resolution for crisp dark-gothic ink linework!
  const w = img.width;
  const h = img.height;
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d', { willReadFrequently: true });
  const mask = new Uint8Array(w * h);
  if (!ctx) return { canvas: c, mask };
  ctx.drawImage(img, 0, 0, w, h);
  const d = ctx.getImageData(0, 0, w, h).data;
  for (let i = 0; i < w * h; i++) {
    const idx = i * 4;
    const r = d[idx];
    const g = d[idx + 1];
    const b = d[idx + 2];
    const max = Math.max(r, g, b);
    const min = Math.min(r, g, b);
    if (!(min >= 226 && max - min <= 24)) {
      mask[i] = 1;
    }
  }
  return { canvas: c, mask };
}

function medianHeight(frames: SpriteFrame[], fallback: number): number {
  if (frames.length === 0) return fallback;
  const hs = frames.map((f) => f.h).sort((a, b) => a - b);
  return hs[Math.floor(hs.length / 2)] || fallback;
}

export async function loadGameAssets(targetCtx?: CanvasRenderingContext2D): Promise<GameAssets> {
  const assets: GameAssets = {
    bg: null,
    cathedralBg: null,
    stonePattern: null,
    stoneCanvas: null,
    cryptPattern: null,
    cryptCanvas: null,
    towerPattern: null,
    towerCanvas: null,
    cathedralPattern: null,
    cathedralCanvas: null,
    props: {},
    sprites: createEmptySpriteBank(),
    ready: false,
  };

  const bgPromise = loadImage(BG_SRC)
    .then((img) => {
      assets.bg = img;
    })
    .catch((err) => console.warn('Failed to load bg:', err));

  const cathedralBgPromise = loadImage(CATHEDRAL_BG_SRC)
    .then((img) => {
      assets.cathedralBg = img;
    })
    .catch((err) => console.warn('Failed to load cathedral bg:', err));

  const loadTilePattern = (
    src: string,
    tw: number,
    th: number,
    onDone: (c: HTMLCanvasElement, pat: CanvasPattern | null) => void,
    label: string,
  ) =>
    loadImage(src)
      .then((img) => {
        const sc = document.createElement('canvas');
        sc.width = tw;
        sc.height = th;
        const sctx = sc.getContext('2d');
        if (sctx) {
          sctx.drawImage(img, 0, 0, sc.width, sc.height);
          onDone(sc, targetCtx ? targetCtx.createPattern(sc, 'repeat') : null);
        }
      })
      .catch((err) => console.warn(`Failed to load ${label} texture:`, err));

  const stonePromise = loadTilePattern(
    STONE_TEX_SRC,
    640,
    360,
    (c, p) => {
      assets.stoneCanvas = c;
      assets.stonePattern = p;
    },
    'stone',
  );
  const cryptTexPromise = loadTilePattern(
    CRYPT_TEX_SRC,
    480,
    270,
    (c, p) => {
      assets.cryptCanvas = c;
      assets.cryptPattern = p;
    },
    'crypt',
  );
  const towerTexPromise = loadTilePattern(
    TOWER_TEX_SRC,
    480,
    270,
    (c, p) => {
      assets.towerCanvas = c;
      assets.towerPattern = p;
    },
    'tower',
  );
  const cathedralTexPromise = loadTilePattern(
    CATHEDRAL_TEX_SRC,
    460,
    258,
    (c, p) => {
      assets.cathedralCanvas = c;
      assets.cathedralPattern = p;
    },
    'cathedral',
  );

  const propEntries = Object.entries(PROP_SOURCES) as [
    PropKey,
    { src: string; maxDim: number; minInteriorArea: number },
  ][];

  const propPromises = propEntries.map(async ([key, cfg]) => {
    try {
      const img = await loadImage(cfg.src);
      assets.props[key] = processCutout(img, cfg.maxDim, cfg.minInteriorArea);
    } catch (err) {
      console.warn(`Failed to load prop ${key}:`, err);
    }
  });

  // New illustrated Fog Portal (both sealed misty wall & cleared open arch frame)
  const fogPortalPromise = loadImage(NEW_PROP_SRCS.fogPortal)
    .then((img) => {
      const full = processCutout(img, 860, 0);
      assets.props.fogPortal = full;

      // Build open stone arch frame by softly clearing inner mist doorway
      const openCanvas = document.createElement('canvas');
      openCanvas.width = full.width;
      openCanvas.height = full.height;
      const octx = openCanvas.getContext('2d', { willReadFrequently: true });
      if (octx) {
        octx.drawImage(full.canvas, 0, 0);
        octx.globalCompositeOperation = 'destination-out';
        octx.beginPath();
        const cx = full.width * 0.5;
        const doorW = full.width * 0.42;
        const topY = full.height * 0.34;
        octx.moveTo(cx - doorW / 2, full.height);
        octx.lineTo(cx - doorW / 2, topY + doorW * 0.55);
        octx.quadraticCurveTo(cx - doorW / 2, topY, cx, topY - 12);
        octx.quadraticCurveTo(cx + doorW / 2, topY, cx + doorW / 2, topY + doorW * 0.55);
        octx.lineTo(cx + doorW / 2, full.height);
        octx.closePath();
        octx.fill();
        octx.globalCompositeOperation = 'source-over';
        assets.props.fogArch = { canvas: openCanvas, width: full.width, height: full.height };
      }
    })
    .catch((err) => console.warn('Failed fogPortal:', err));

  // New illustrated Shortcut Gate (split cleanly into stationary stone arch + sliding iron portcullis)
  const shortcutPromise = loadImage(NEW_PROP_SRCS.shortcutGate)
    .then((img) => {
      const full = processCutout(img, 860, 0);
      const cw = full.width;
      const ch = full.height;
      // Inner doorway rectangle holding the riveted spiked iron portcullis
      const dx = Math.round(cw * 0.25);
      const dy = Math.round(ch * 0.39);
      const dw = Math.round(cw * 0.5);
      const dh = Math.round(ch * 0.56);

      // Extract sliding iron portcullis layer (clear white gaps between bars!)
      const portCanvas = document.createElement('canvas');
      portCanvas.width = dw;
      portCanvas.height = dh;
      const pctx = portCanvas.getContext('2d', { willReadFrequently: true });
      if (pctx) {
        pctx.drawImage(full.canvas, dx, dy, dw, dh, 0, 0, dw, dh);
        matteWhiteBackground(pctx, dw, dh, 22);
        assets.props.shortcutPortcullis = { canvas: portCanvas, width: dw, height: dh };
      }

      // Stationary stone arch frame with hollow doorway opening
      const archCanvas = document.createElement('canvas');
      archCanvas.width = cw;
      archCanvas.height = ch;
      const actx = archCanvas.getContext('2d');
      if (actx) {
        actx.drawImage(full.canvas, 0, 0);
        actx.clearRect(dx, dy, dw, dh + 6);
        assets.props.shortcutArch = { canvas: archCanvas, width: cw, height: ch };
      }
    })
    .catch((err) => console.warn('Failed shortcutGate:', err));

  // New illustrated Streetlamp + Clawed Brazier pair
  const lampBrazierPromise = loadImage(NEW_PROP_SRCS.lampBrazier)
    .then((img) => {
      const { canvas, mask } = prepareSheet(img);
      const cuts = findValleyCuts(mask, canvas.width, 0, canvas.height - 1, 2);

      // Left: ornate gothic streetlamp with glowing warm lantern (preserve soft candle aura!)
      const lampW = Math.max(1, cuts[1] - cuts[0]);
      const lc = document.createElement('canvas');
      lc.width = lampW;
      lc.height = canvas.height;
      const lctx = lc.getContext('2d', { willReadFrequently: true });
      if (lctx) {
        lctx.drawImage(canvas, cuts[0], 0, lampW, canvas.height, 0, 0, lampW, canvas.height);
        matteWhiteBackground(lctx, lampW, canvas.height, 28);
        pruneComponents(lctx, lampW, canvas.height, { onlyLargest: true });
        const cropped = tightCropCanvas(lc, 2);
        assets.props.streetLamp = { canvas: cropped, width: cropped.width, height: cropped.height };
      }

      // Right: clawed iron standing brazier with ember bed
      const brW = Math.max(1, cuts[2] - cuts[1]);
      const bc = document.createElement('canvas');
      bc.width = brW;
      bc.height = canvas.height;
      const bctx = bc.getContext('2d', { willReadFrequently: true });
      if (bctx) {
        bctx.drawImage(canvas, cuts[1], 0, brW, canvas.height, 0, 0, brW, canvas.height);
        matteWhiteBackground(bctx, brW, canvas.height, 28);
        pruneComponents(bctx, brW, canvas.height, { onlyLargest: true });
        const cropped = tightCropCanvas(bc, 2);
        assets.props.brazier = { canvas: cropped, width: cropped.width, height: cropped.height };
      }
    })
    .catch((err) => console.warn('Failed lampBrazier:', err));

  // New illustrated Architectural Kit: Pillar, Overhead Iron Chain Bracket, Stone Balustrade
  const archKitPromise = loadImage(NEW_PROP_SRCS.archKit)
    .then((img) => {
      const { canvas, mask } = prepareSheet(img);
      const cuts = findValleyCuts(mask, canvas.width, 0, canvas.height - 1, 3);
      const keys: PropKey[] = ['pillar', 'chainBracket', 'balustrade'];
      keys.forEach((key, idx) => {
        const x0 = cuts[idx];
        const w = Math.max(1, cuts[idx + 1] - x0);
        const c = document.createElement('canvas');
        c.width = w;
        c.height = canvas.height;
        const cctx = c.getContext('2d', { willReadFrequently: true });
        if (!cctx) return;
        cctx.drawImage(canvas, x0, 0, w, canvas.height, 0, 0, w, canvas.height);
        matteWhiteBackground(cctx, w, canvas.height, key === 'balustrade' ? 24 : 28);
        pruneComponents(cctx, w, canvas.height, { onlyLargest: true });
        const cropped = tightCropCanvas(c, 2);
        assets.props[key] = { canvas: cropped, width: cropped.width, height: cropped.height };
      });
    })
    .catch((err) => console.warn('Failed archKit:', err));

  const s = assets.sprites;

  // 1. Knight Motion (3 clean caption-free rows x 6 cols)
  const knightMotionP = loadImage(SHEET_SRCS.knightMotion)
    .then((img) => {
      const { canvas, mask } = prepareSheet(img);
      const ry = findRowValleys(mask, canvas.width, canvas.height, 3);
      s.knightRun = sliceRow(canvas, mask, ry[0] / canvas.height, ry[1] / canvas.height, 6, {
        buildFlash: true,
        minComponentArea: 60,
      });
      s.knightRoll = sliceRow(canvas, mask, ry[1] / canvas.height, ry[2] / canvas.height, 6, {
        buildFlash: true,
        minComponentArea: 60,
      });
      const r2 = sliceRow(canvas, mask, ry[2] / canvas.height, ry[3] / canvas.height, 6, {
        buildFlash: true,
        minComponentArea: 60,
      });
      s.knightIdle = r2.slice(0, 2);
      s.knightJumpUp = r2.slice(2, 4);
      s.knightFall = r2.slice(4, 5);
      s.knightLand = r2.slice(5, 6);
      s.knightRefH = medianHeight(s.knightIdle.length ? s.knightIdle : s.knightRun, 185);
    })
    .catch((err) => console.warn('Failed knightMotion sheet:', err));

  // 2. Knight Combat (3 clean caption-free rows x 6 cols)
  const knightCombatP = loadImage(SHEET_SRCS.knightCombat)
    .then((img) => {
      const { canvas, mask } = prepareSheet(img);
      const ry = findRowValleys(mask, canvas.width, canvas.height, 3);
      const light = sliceRow(canvas, mask, ry[0] / canvas.height, ry[1] / canvas.height, 6, {
        buildFlash: true,
        minInteriorArea: 42,
        minComponentArea: 32,
      });
      const heavy = sliceRow(canvas, mask, ry[1] / canvas.height, ry[2] / canvas.height, 6, {
        buildFlash: true,
        minInteriorArea: 42,
        minComponentArea: 28,
      });
      const util = sliceRow(canvas, mask, ry[2] / canvas.height, ry[3] / canvas.height, 6, {
        buildFlash: true,
        minInteriorArea: 34,
        minComponentArea: 28,
      });
      s.knightLight1 = light.slice(0, 3);
      s.knightLight2 = light.slice(3, 6);
      s.knightHeavy = heavy;
      if (util[0]) s.knightParry = [util[0]];
      if (util[1]) s.knightBlock = [util[1]];
      if (util[2]) s.knightRiposte = [util[2]];
      if (util[3]) s.knightHeal = [util[3]];
      if (util[4]) s.knightHurt = [util[4]];
      if (util[5]) s.knightDead = [util[5]];
      if (s.knightIdle.length === 0 && util[1]) {
        s.knightRefH = util[1].h;
      }
    })
    .catch((err) => console.warn('Failed knightCombat sheet:', err));

  // 3. Boss Phase 1 Core (clean caption-free 2x4 grid, greatsword ALWAYS held)
  const bossP1CoreP = loadImage(SHEET_SRCS.bossP1Core)
    .then((img) => {
      const { canvas, mask } = prepareSheet(img);
      const ry = findRowValleys(mask, canvas.width, canvas.height, 2);
      const r0 = sliceRow(canvas, mask, ry[0] / canvas.height, ry[1] / canvas.height, 4, {
        buildFlash: true,
        minInteriorArea: 36,
        minComponentArea: 120,
      });
      const r1 = sliceRow(canvas, mask, ry[1] / canvas.height, ry[2] / canvas.height, 4, {
        buildFlash: true,
        minInteriorArea: 36,
        minComponentArea: 120,
      });
      s.bossIdle = [r0[0], r0[1]].filter(Boolean);
      s.bossWalk = [r0[2], r0[3], r1[0]].filter(Boolean);
      s.bossStagger = r1[1] ? [r1[1]] : [];
      s.bossRoar = r1[2] ? [r1[2]] : [];
      s.bossDead = r1[3] ? [r1[3]] : [];
      s.bossRefH = medianHeight(s.bossIdle, 240);
    })
    .catch((err) => console.warn('Failed bossP1Core sheet:', err));

  // 3b. Boss Phase 1 Attacks (clean caption-free 2x4 grid)
  const bossP1AtkP = loadImage(SHEET_SRCS.bossP1Attacks)
    .then((img) => {
      const { canvas, mask } = prepareSheet(img);
      const ry = findRowValleys(mask, canvas.width, canvas.height, 2);
      const r0 = sliceRow(canvas, mask, ry[0] / canvas.height, ry[1] / canvas.height, 4, {
        buildFlash: true,
        minInteriorArea: 36,
        minComponentArea: 120,
      });
      const r1 = sliceRow(canvas, mask, ry[1] / canvas.height, ry[2] / canvas.height, 4, {
        buildFlash: true,
        minInteriorArea: 36,
        minComponentArea: 120,
      });
      s.bossHeavySlash = [r0[0], r0[1], r0[2], r1[3]].filter(Boolean);
      if (r0[0] && r0[1] && r0[2]) {
        s.bossDelayedSlam = [r0[0], r0[0], r0[0], r0[1], r0[1], r0[2]];
      }
      s.bossSpinCombo = [r0[3], r1[0], r1[0], r1[3]].filter(Boolean);
      s.bossDashWindup = r1[1] ? [r1[1]] : [];
      s.bossLunge = r1[2] ? [r1[2]] : [];
      s.bossUppercut = r1[3] ? [r1[3]] : [];
    })
    .catch((err) => console.warn('Failed bossP1Attacks sheet:', err));

  // 3c. Boss Phase 2 Dual Flaming Sword Core (clean caption-free 2x4 grid)
  const bossP2CoreP = loadImage(SHEET_SRCS.bossP2Core)
    .then((img) => {
      const { canvas, mask } = prepareSheet(img);
      const ry = findRowValleys(mask, canvas.width, canvas.height, 2);
      const r0 = sliceRow(canvas, mask, ry[0] / canvas.height, ry[1] / canvas.height, 4, {
        buildFlash: true,
        minInteriorArea: 36,
        minComponentArea: 120,
      });
      const r1 = sliceRow(canvas, mask, ry[1] / canvas.height, ry[2] / canvas.height, 4, {
        buildFlash: true,
        minInteriorArea: 36,
        minComponentArea: 120,
      });
      s.bossP2Idle = [r0[0], r0[1]].filter(Boolean);
      s.bossP2Walk = [r0[2], r0[3], r1[0]].filter(Boolean);
      s.bossP2Roar = r1[1] ? [r1[1]] : [];
      s.bossP2Stagger = r1[2] ? [r1[2]] : [];
      s.bossP2Dead = r1[3] ? [r1[3]] : [];
      s.bossP2RefH = medianHeight(s.bossP2Idle, 240);
    })
    .catch((err) => console.warn('Failed bossP2Core sheet:', err));

  // 3d. Boss Phase 2 Dual Flaming Sword Attacks (clean caption-free 2x4 grid)
  const bossP2AtkP = loadImage(SHEET_SRCS.bossP2Attacks)
    .then((img) => {
      const { canvas, mask } = prepareSheet(img);
      const ry = findRowValleys(mask, canvas.width, canvas.height, 2);
      const r0 = sliceRow(canvas, mask, ry[0] / canvas.height, ry[1] / canvas.height, 4, {
        buildFlash: true,
        minInteriorArea: 36,
        minComponentArea: 120,
      });
      const r1 = sliceRow(canvas, mask, ry[1] / canvas.height, ry[2] / canvas.height, 4, {
        buildFlash: true,
        minInteriorArea: 36,
        minComponentArea: 120,
      });
      s.bossP2CrossWindup = r0[0] ? [r0[0]] : [];
      s.bossP2CrossSlash = r0[1] ? [r0[1]] : [];
      s.bossP2WhirlWindup = r0[2] ? [r0[2]] : [];
      s.bossP2WhirlDash = r0[3] ? [r0[3]] : [];
      s.bossP2JumpLaunch = r1[0] ? [r1[0]] : [];
      s.bossP2JumpDive = r1[1] ? [r1[1]] : [];
      s.bossP2JumpImpact = r1[2] ? [r1[2]] : [];
      s.bossP2Recover = r1[3] ? [r1[3]] : [];
    })
    .catch((err) => console.warn('Failed bossP2Attacks sheet:', err));

  // 3e. Boss Projectiles & Transformation FX (1x4 clean horizontal sheet)
  const bossP2FxP = loadImage(SHEET_SRCS.bossP2Fx)
    .then((img) => {
      const { canvas, mask } = prepareSheet(img);
      const rBottom = sliceRow(canvas, mask, 0.02, 0.98, 4, {
        anchorMode: 'bottom',
        minInteriorArea: 0,
        minComponentArea: 24,
      });
      const rCenter = sliceRow(canvas, mask, 0.02, 0.98, 4, {
        anchorMode: 'center',
        minInteriorArea: 0,
        minComponentArea: 24,
      });
      s.projBossWave = rBottom[0] ?? null;
      s.projBossXWave = rCenter[1] ?? null;
      s.fxBossPillar = rBottom[2] ?? null;
      s.fxLavaFissure = rBottom[3] ?? null;
    })
    .catch((err) => console.warn('Failed bossP2Fx sheet:', err));

  // 4. Humanoid Enemies (Hollowed Footman + Ashlit Crossbowman)
  const enemiesP = loadImage(SHEET_SRCS.enemiesHumanoid)
    .then((img) => {
      const { canvas, mask } = prepareSheet(img);
      const ry = findRowValleys(mask, canvas.width, canvas.height, 3);
      const r0 = sliceRow(canvas, mask, ry[0] / canvas.height, ry[1] / canvas.height, 6, {
        buildFlash: true,
        minInteriorArea: 28,
        minComponentArea: 45,
      });
      const r1 = sliceRow(canvas, mask, ry[1] / canvas.height, ry[2] / canvas.height, 6, {
        buildFlash: true,
        minInteriorArea: 28,
        minComponentArea: 30,
      });
      const r2 = sliceRow(canvas, mask, ry[2] / canvas.height, ry[3] / canvas.height, 6, {
        buildFlash: true,
        minInteriorArea: 28,
        minComponentArea: 45,
      });
      if (r0[0]) s.footmanIdle = [r0[0]];
      s.footmanWalk = r0.slice(1, 3);
      if (r0[3]) s.footmanWindup = [r0[3]];
      if (r0[4]) s.footmanThrust = [r0[4]];
      if (r0[5]) s.footmanRecover = [r0[5]];
      if (r2[0]) s.footmanStagger = [r2[0]];
      if (r2[1]) s.footmanFall = [r2[1]];
      if (r2[2]) s.footmanDead = [r2[2]];
      s.footmanRefH = medianHeight(r0.slice(0, 3), 185);

      if (r1[0]) s.xbowIdle = [r1[0]];
      if (r1[1]) s.xbowAim = [r1[1]];
      if (r1[2]) s.xbowFire = [r1[2]];
      if (r1[3]) s.xbowRecoil = [r1[3]];
      if (r1[4]) s.xbowRetreat = [r1[4]];
      if (r1[5]) s.xbowReload = [r1[5]];
      if (r2[3]) s.xbowStagger = [r2[3]];
      if (r2[4]) s.xbowFall = [r2[4]];
      if (r2[5]) s.xbowDead = [r2[5]];
      s.xbowRefH = medianHeight(r1.slice(0, 2), 182);
    })
    .catch((err) => console.warn('Failed enemiesHumanoid sheet:', err));

  // 5. Cinder Hound (2 rows: 5 gallop frames top + 6 action frames bottom)
  const houndP = loadImage(SHEET_SRCS.cinderHound)
    .then((img) => {
      const { canvas, mask } = prepareSheet(img);
      const ry = findRowValleys(mask, canvas.width, canvas.height, 2);
      const r0 = sliceRow(canvas, mask, ry[0] / canvas.height, ry[1] / canvas.height, 5, {
        buildFlash: true,
        minInteriorArea: 28,
        minComponentArea: 45,
      });
      const r1 = sliceRow(canvas, mask, ry[1] / canvas.height, ry[2] / canvas.height, 6, {
        buildFlash: true,
        minInteriorArea: 28,
        minComponentArea: 45,
      });
      s.houndRun = r0;
      if (r1[0]) s.houndIdle = [r1[0]];
      if (r1[1]) s.houndCrouch = [r1[1]];
      if (r1[2]) s.houndLeap = [r1[2]];
      if (r1[3]) s.houndLand = [r1[3]];
      if (r1[4]) s.houndStagger = [r1[4]];
      if (r1[5]) s.houndDead = [r1[5]];
      s.houndRefH = medianHeight(s.houndIdle.length ? s.houndIdle : r0, 128);
    })
    .catch((err) => console.warn('Failed cinderHound sheet:', err));

  // 6. World Props & VFX (3 clean rows; explicit slots for VFX + onlyLargest strips red arrow on lever!)
  const worldVfxP = loadImage(SHEET_SRCS.worldVfx)
    .then((img) => {
      const { canvas, mask } = prepareSheet(img);
      const ry = findRowValleys(mask, canvas.width, canvas.height, 3);

      // Row 0: 6 animated bonfire flame frames
      s.bonfireLit = sliceRow(canvas, mask, ry[0] / canvas.height, ry[1] / canvas.height, 6, {
        anchorMode: 'bottom',
        minInteriorArea: 30,
        minComponentArea: 24,
      });

      // Row 1: lanterns (2), banners (2), bloodstain (1), lever (onlyLargest removes red arrow + outline!)
      const r1y0 = ry[1] / canvas.height;
      const r1y1 = ry[2] / canvas.height;
      const r1Cuts = [0, 0.175, 0.34, 0.505, 0.675, 0.825, 1.0];

      const lantern0 = makeFrameFromRect(
        canvas,
        r1Cuts[0] * canvas.width,
        r1y0 * canvas.height,
        (r1Cuts[1] - r1Cuts[0]) * canvas.width,
        (r1y1 - r1y0) * canvas.height,
        { anchorMode: 'top', minInteriorArea: 26, onlyLargest: true },
      );
      const lantern1 = makeFrameFromRect(
        canvas,
        r1Cuts[1] * canvas.width,
        r1y0 * canvas.height,
        (r1Cuts[2] - r1Cuts[1]) * canvas.width,
        (r1y1 - r1y0) * canvas.height,
        { anchorMode: 'top', minInteriorArea: 26, onlyLargest: true },
      );
      if (lantern0) s.lanternFrames.push(lantern0);
      if (lantern1) s.lanternFrames.push(lantern1);

      const banner0 = makeFrameFromRect(
        canvas,
        r1Cuts[2] * canvas.width,
        r1y0 * canvas.height,
        (r1Cuts[3] - r1Cuts[2]) * canvas.width,
        (r1y1 - r1y0) * canvas.height,
        { anchorMode: 'top', minInteriorArea: 30, onlyLargest: true },
      );
      const banner1 = makeFrameFromRect(
        canvas,
        r1Cuts[3] * canvas.width,
        r1y0 * canvas.height,
        (r1Cuts[4] - r1Cuts[3]) * canvas.width,
        (r1y1 - r1y0) * canvas.height,
        { anchorMode: 'top', minInteriorArea: 30, onlyLargest: true },
      );
      if (banner0) s.bannerFrames.push(banner0);
      if (banner1) s.bannerFrames.push(banner1);

      const blood = makeFrameFromRect(
        canvas,
        r1Cuts[4] * canvas.width,
        r1y0 * canvas.height,
        (r1Cuts[5] - r1Cuts[4]) * canvas.width,
        (r1y1 - r1y0) * canvas.height,
        { anchorMode: 'bottom', minInteriorArea: 0, minComponentArea: 40 },
      );
      if (blood) s.bloodstain = blood;

      const lever = makeFrameFromRect(
        canvas,
        r1Cuts[5] * canvas.width,
        r1y0 * canvas.height,
        (r1Cuts[6] - r1Cuts[5]) * canvas.width,
        (r1y1 - r1y0) * canvas.height,
        { anchorMode: 'bottom', minInteriorArea: 26, onlyLargest: true },
      );
      if (lever) s.leverBase = lever;

      // Row 2: Explicit non-overlapping VFX slots (preserves bright white cores & detached sparks!)
      const r2 = sliceRow(canvas, mask, ry[2] / canvas.height, ry[3] / canvas.height, 6, {
        anchorMode: 'center',
        minInteriorArea: 0,
        xCuts: [0, 0.18, 0.352, 0.515, 0.678, 0.838, 1.0],
      });
      s.vfxLightSlash = r2[0] ?? null;
      s.vfxHeavySlash = r2[1] ?? null;
      s.vfxParryBurst = r2[2] ?? null;
      s.vfxCritBurst = r2[3] ?? null;
      s.vfxSmoke = r2[4] ?? null;
      s.vfxSparks = r2[5] ?? null;
    })
    .catch((err) => console.warn('Failed worldVfx sheet:', err));

  // New illustrated Organic Labyrinth Ruins: Crumbled Stairs, Arched Bridge Span, Rubble Cluster
  const ruinsPromise = loadImage(NEW_PROP_SRCS.labyrinthRuins)
    .then((img) => {
      const { canvas, mask } = prepareSheet(img);
      const cuts = findValleyCuts(mask, canvas.width, 0, canvas.height - 1, 3);
      const keys: PropKey[] = ['ruinStair', 'ruinArch', 'ruinRubble'];
      keys.forEach((key, idx) => {
        const x0 = cuts[idx];
        const w = Math.max(1, cuts[idx + 1] - x0);
        const c = document.createElement('canvas');
        c.width = w;
        c.height = canvas.height;
        const cctx = c.getContext('2d', { willReadFrequently: true });
        if (!cctx) return;
        cctx.drawImage(canvas, x0, 0, w, canvas.height, 0, 0, w, canvas.height);
        matteWhiteBackground(cctx, w, canvas.height, 26);
        pruneComponents(cctx, w, canvas.height, { onlyLargest: true });
        const cropped = tightCropCanvas(c, 2);
        assets.props[key] = { canvas: cropped, width: cropped.width, height: cropped.height };
      });
    })
    .catch((err) => console.warn('Failed labyrinthRuins:', err));

  // New illustrated Dual Sealed Labyrinth Gates (Left = Amber Sun/Skull Gate I, Right = Cerulean Bell/Moon Gate II)
  const labyrinthGatesPromise = loadImage(NEW_PROP_SRCS.labyrinthGates)
    .then((img) => {
      const { canvas, mask } = prepareSheet(img);
      const cuts = findValleyCuts(mask, canvas.width, 0, canvas.height - 1, 2);
      const keys: PropKey[] = ['gateAmber', 'gateBlue'];
      keys.forEach((key, idx) => {
        const x0 = cuts[idx];
        const w = Math.max(1, cuts[idx + 1] - x0);
        const c = document.createElement('canvas');
        c.width = w;
        c.height = canvas.height;
        const cctx = c.getContext('2d', { willReadFrequently: true });
        if (!cctx) return;
        cctx.drawImage(canvas, x0, 0, w, canvas.height, 0, 0, w, canvas.height);
        matteWhiteBackground(cctx, w, canvas.height, 26);
        pruneComponents(cctx, w, canvas.height, { minArea: 80 });
        const cropped = tightCropCanvas(c, 2);
        assets.props[key] = { canvas: cropped, width: cropped.width, height: cropped.height };
      });
    })
    .catch((err) => console.warn('Failed labyrinthGates:', err));

  // Fallback/legacy molten wave sprite (slot 3 = roaring boss lava wave!)
  const projectilesMagicP = loadImage(NEW_PROP_SRCS.projectilesMagic)
    .then((img) => {
      const { canvas, mask } = prepareSheet(img);
      const r = sliceRow(canvas, mask, 0.02, 0.98, 4, {
        anchorMode: 'center',
        minInteriorArea: 0,
        minComponentArea: 14,
      });
      if (!s.projBolt) s.projBolt = r[0] ?? null;
      if (!s.projCinderBolt) s.projCinderBolt = r[1] ?? null;
      if (!s.projEmberWave) s.projEmberWave = r[2] ?? null;
    })
    .catch((err) => console.warn('Failed projectilesMagic:', err));

  // New strictly horizontal right-facing size-matched Projectile Sheet v2
  const projectilesV2P = loadImage(NEW_PROP_SRCS.projectilesV2)
    .then((img) => {
      const { canvas, mask } = prepareSheet(img);
      const cw = canvas.width;
      const ch = canvas.height;
      // Top row (y: 0.03..0.32): 3 distinct crossbow bolts pointing straight right!
      const topRow = sliceRow(canvas, mask, 0.03, 0.32, 3, {
        anchorMode: 'center',
        minInteriorArea: 0,
        minComponentArea: 6,
        xCuts: [0, 0.34, 0.66, 1.0],
      });
      if (topRow[0]) {
        s.projBoltIron = topRow[0];
        s.projBolt = topRow[0];
      }
      if (topRow[1]) s.projBoltVolley = topRow[1];
      if (topRow[2]) s.projBoltRetreat = topRow[2];

      // Bottom-left middle lance (y: 0.35..0.64, x: 0..0.34) — sleek horizontal Cinder Bolt!
      const cinderFrame = makeFrameFromRect(canvas, 0, ch * 0.35, cw * 0.34, ch * 0.29, {
        anchorMode: 'center',
        minInteriorArea: 0,
        minComponentArea: 6,
      });
      if (cinderFrame) s.projCinderBolt = cinderFrame;

      // Bottom-center rolling flame crest (y: 0.50..0.96, x: 0.34..0.67) — Ember Wave!
      const emberFrame = makeFrameFromRect(canvas, cw * 0.34, ch * 0.5, cw * 0.33, ch * 0.46, {
        anchorMode: 'bottom',
        minInteriorArea: 0,
        minComponentArea: 10,
      });
      if (emberFrame) s.projEmberWave = emberFrame;

      // Bottom-right volcanic eruption (y: 0.34..0.96, x: 0.66..1.0) — boss slam crater burst!
      const eruptFrame = makeFrameFromRect(canvas, cw * 0.66, ch * 0.34, cw * 0.34, ch * 0.62, {
        anchorMode: 'bottom',
        minInteriorArea: 0,
        minComponentArea: 14,
      });
      if (eruptFrame) s.fxVolcanoErupt = eruptFrame;
    })
    .catch((err) => console.warn('Failed projectilesV2:', err));

  // New volumetric Platform Trim Kit (coping block, corbel bracket, iron grate/timber deck, square stone plinth)
  const trimKitPromise = loadImage(NEW_PROP_SRCS.platformTrimKit)
    .then((img) => {
      const { canvas, mask } = prepareSheet(img);
      const cuts = findValleyCuts(mask, canvas.width, 0, canvas.height - 1, 4);
      const keys: PropKey[] = ['trimCoping', 'trimCorbel', 'trimGrate', 'trimPlinth'];
      keys.forEach((key, idx) => {
        const x0 = cuts[idx];
        const w = Math.max(1, cuts[idx + 1] - x0);
        const c = document.createElement('canvas');
        c.width = w;
        c.height = canvas.height;
        const cctx = c.getContext('2d', { willReadFrequently: true });
        if (!cctx) return;
        cctx.drawImage(canvas, x0, 0, w, canvas.height, 0, 0, w, canvas.height);
        matteWhiteBackground(cctx, w, canvas.height, key === 'trimGrate' ? 18 : 28);
        pruneComponents(cctx, w, canvas.height, { onlyLargest: true });
        const cropped = tightCropCanvas(c, 2);
        assets.props[key] = { canvas: cropped, width: cropped.width, height: cropped.height };
      });
    })
    .catch((err) => console.warn('Failed platformTrimKit:', err));

  // New Architectural Storytelling Details (wall sconce, altar plinth, bronze hanging bell, buttress pilaster)
  const archDetailsPromise = loadImage(NEW_PROP_SRCS.archDetails)
    .then((img) => {
      const { canvas, mask } = prepareSheet(img);
      const cuts = findValleyCuts(mask, canvas.width, 0, canvas.height - 1, 4);
      const keys: PropKey[] = ['wallSconce', 'altarPlinth', 'bronzeBell', 'buttressPilaster'];
      keys.forEach((key, idx) => {
        const x0 = cuts[idx];
        const w = Math.max(1, cuts[idx + 1] - x0);
        const c = document.createElement('canvas');
        c.width = w;
        c.height = canvas.height;
        const cctx = c.getContext('2d', { willReadFrequently: true });
        if (!cctx) return;
        cctx.drawImage(canvas, x0, 0, w, canvas.height, 0, 0, w, canvas.height);
        matteWhiteBackground(cctx, w, canvas.height, key === 'bronzeBell' ? 18 : 24);
        pruneComponents(cctx, w, canvas.height, { minArea: 45 });
        const cropped = tightCropCanvas(c, 2);
        assets.props[key] = { canvas: cropped, width: cropped.width, height: cropped.height };
      });
    })
    .catch((err) => console.warn('Failed archDetails:', err));

  // Helper to slice a 2x2 grid of wide orthographic architectural strips cleanly
  const loadGrid2x2 = (
    src: string,
    keys: [PropKey, PropKey, PropKey, PropKey],
    minInterior: number,
    minArea: number,
    label: string,
  ) =>
    loadImage(src)
      .then((img) => {
        const { canvas, mask } = prepareSheet(img);
        const ry = findRowValleys(mask, canvas.width, canvas.height, 2);
        const rows: [PropKey, PropKey][] = [
          [keys[0], keys[1]],
          [keys[2], keys[3]],
        ];
        rows.forEach((pair, rIdx) => {
          const y0 = ry[rIdx];
          const y1 = ry[rIdx + 1];
          const rh = Math.max(1, y1 - y0);
          const xs = findValleyCuts(mask, canvas.width, y0, Math.min(canvas.height - 1, y1), 2);
          pair.forEach((key, cIdx) => {
            const x0 = xs[cIdx];
            const w = Math.max(1, xs[cIdx + 1] - x0);
            const c = document.createElement('canvas');
            c.width = w;
            c.height = rh;
            const cctx = c.getContext('2d', { willReadFrequently: true });
            if (!cctx) return;
            cctx.drawImage(canvas, x0, y0, w, rh, 0, 0, w, rh);
            matteWhiteBackground(cctx, w, rh, minInterior);
            pruneComponents(cctx, w, rh, { minArea });
            const cropped = tightCropCanvas(c, 1);
            assets.props[key] = { canvas: cropped, width: cropped.width, height: cropped.height };
          });
        });
      })
      .catch((err) => console.warn(`Failed ${label}:`, err));

  // Helper to slice a 1x4 row preserving detached details (bones, pebbles, urns, shields)
  const loadRow4 = (
    src: string,
    keys: [PropKey, PropKey, PropKey, PropKey],
    minInterior: number,
    minArea: number,
    label: string,
  ) =>
    loadImage(src)
      .then((img) => {
        const { canvas, mask } = prepareSheet(img);
        const cuts = findValleyCuts(mask, canvas.width, 0, canvas.height - 1, 4);
        keys.forEach((key, idx) => {
          const x0 = cuts[idx];
          const w = Math.max(1, cuts[idx + 1] - x0);
          const c = document.createElement('canvas');
          c.width = w;
          c.height = canvas.height;
          const cctx = c.getContext('2d', { willReadFrequently: true });
          if (!cctx) return;
          cctx.drawImage(canvas, x0, 0, w, canvas.height, 0, 0, w, canvas.height);
          matteWhiteBackground(cctx, w, canvas.height, minInterior);
          pruneComponents(cctx, w, canvas.height, { minArea });
          const cropped = tightCropCanvas(c, 2);
          assets.props[key] = { canvas: cropped, width: cropped.width, height: cropped.height };
        });
      })
      .catch((err) => console.warn(`Failed ${label}:`, err));

  // 4 strictly flat side-on floor slab strips (replaces repeating 3/4 coping cube!)
  const deckSlabsPromise = loadGrid2x2(
    NEW_PROP_SRCS.deckSlabs,
    ['slabIntact', 'slabCracked', 'slabMossy', 'slabMarble'],
    18,
    18,
    'deckSlabs',
  );

  // 4 strictly flat side-on parapet & railing sections (intact, broken, breached, iron fence)
  const parapetsV2Promise = loadGrid2x2(
    NEW_PROP_SRCS.parapetsV2,
    ['parapetIntact', 'parapetBroken', 'parapetBreach', 'parapetIron'],
    22,
    18,
    'parapetsV2',
  );

  // 4 gothic stone statues & grave markers
  const statuesGravesPromise = loadRow4(
    NEW_PROP_SRCS.statuesGraves,
    ['statueWeeping', 'statueKnight', 'graveStone', 'memorialStele'],
    24,
    24,
    'statuesGraves',
  );

  // 4 fallen knight weapons & clan banners
  const fallenBannersPromise = loadRow4(
    NEW_PROP_SRCS.fallenBanners,
    ['fallenGreatsword', 'fallenHalberd', 'bannerCrimson', 'bannerBlue'],
    24,
    20,
    'fallenBanners',
  );

  // 4 barrels, crates, funerary urns & bone/armor piles
  const clutterCryptPromise = loadRow4(
    NEW_PROP_SRCS.clutterCrypt,
    ['propBarrels', 'propCrates', 'propUrns', 'propBones'],
    22,
    16,
    'clutterCrypt',
  );

  // 4 rubble shards, fallen column drum, hanging & wall-hugging crypt roots
  const rubbleRootsPromise = loadRow4(
    NEW_PROP_SRCS.rubbleRoots,
    ['rubbleShards', 'rubbleColumn', 'rootsHanging', 'rootsCorner'],
    20,
    14,
    'rubbleRoots',
  );

  // New illustrated Weapon & Combat FX (ward sigil, parry crescent, spear thrust, ground shockwave crest)
  const weaponFxP = loadImage(NEW_PROP_SRCS.weaponFxIcons)
    .then((img) => {
      const { canvas, mask } = prepareSheet(img);
      const r = sliceRow(canvas, mask, 0.02, 0.98, 4, {
        anchorMode: 'center',
        minInteriorArea: 28,
        minComponentArea: 18,
      });
      s.fxWardSigil = r[0] ?? null;
      s.fxParryCrescent = r[1] ?? null;
      s.fxSpearThrust = r[2] ?? null;
      s.fxShockwaveCrest = r[3] ?? null;
    })
    .catch((err) => console.warn('Failed weaponFxIcons:', err));

  // Extra Footman Frames (3 rows x 6 cols: smooth 6-frame march, cleave/sweep/guard, violent hurt/stagger)
  const footmanExtraP = loadImage(SHEET_SRCS.footmanExtra)
    .then((img) => {
      const { canvas, mask } = prepareSheet(img);
      const ry = findRowValleys(mask, canvas.width, canvas.height, 3);
      const r0 = sliceRow(canvas, mask, ry[0] / canvas.height, ry[1] / canvas.height, 6, {
        buildFlash: true,
        minInteriorArea: 28,
        minComponentArea: 45,
      });
      const r1 = sliceRow(canvas, mask, ry[1] / canvas.height, ry[2] / canvas.height, 6, {
        buildFlash: true,
        minInteriorArea: 28,
        minComponentArea: 45,
      });
      const r2 = sliceRow(canvas, mask, ry[2] / canvas.height, ry[3] / canvas.height, 6, {
        buildFlash: true,
        minInteriorArea: 28,
        minComponentArea: 45,
      });
      if (r0.length >= 4) s.footmanWalk = r0;
      s.footmanCleave = r1.slice(0, 3);
      if (r1[3]) s.footmanSweep = [r1[3]];
      if (r1[4]) s.footmanGuard = [r1[4]];
      if (r1[5]) s.footmanThrust = [...s.footmanThrust, r1[5]];
      s.footmanHurt = r2.slice(0, 4);
      if (r2[4]) s.footmanRecover = [...s.footmanRecover, r2[4]];
      if (r2[5]) s.footmanIdle = [...s.footmanIdle, r2[5]];
    })
    .catch((err) => console.warn('Failed footmanExtra sheet:', err));

  // Matching Extra Crossbowman Frames (exact same brown-leather hooded armored archer — 3 rows!)
  const xbowExtraP = loadImage(SHEET_SRCS.xbowExtra)
    .then((img) => {
      const { canvas, mask } = prepareSheet(img);
      const ry = findRowValleys(mask, canvas.width, canvas.height, 3);
      const r0 = sliceRow(canvas, mask, ry[0] / canvas.height, ry[1] / canvas.height, 5, {
        buildFlash: true,
        minInteriorArea: 28,
        minComponentArea: 22,
        xCuts: [0, 0.175, 0.478, 0.672, 0.825, 1.0],
      });
      const r2 = sliceRow(canvas, mask, ry[2] / canvas.height, ry[3] / canvas.height, 6, {
        buildFlash: true,
        minInteriorArea: 28,
        minComponentArea: 26,
        xCuts: [0, 0.172, 0.34, 0.502, 0.67, 0.835, 1.0],
      });
      s.xbowVolley = r0.slice(0, 2);
      if (r0[2]) s.xbowRetreatShot = [r0[2]];
      s.xbowHurt = r0.slice(3, 5);
      if (r2[0] && r2[1]) s.xbowReload = [r2[0], r2[1], ...s.xbowReload];
      if (r2[2]) s.xbowStagger = [r2[2], ...s.xbowStagger];
      if (r2.length >= 6) s.xbowRetreat = [r2[3], r2[4], r2[5]];
    })
    .catch((err) => console.warn('Failed xbowExtra sheet:', err));

  // Matching Extra Hound Frames (exact same gaunt grey collared smoking hound — 2 rows!)
  const houndExtraP = loadImage(SHEET_SRCS.houndExtra)
    .then((img) => {
      const { canvas, mask } = prepareSheet(img);
      const ry = findRowValleys(mask, canvas.width, canvas.height, 2);
      const r0 = sliceRow(canvas, mask, ry[0] / canvas.height, ry[1] / canvas.height, 4, {
        buildFlash: true,
        minInteriorArea: 28,
        minComponentArea: 35,
      });
      const r1 = sliceRow(canvas, mask, ry[1] / canvas.height, ry[2] / canvas.height, 6, {
        buildFlash: true,
        minInteriorArea: 28,
        minComponentArea: 35,
      });
      s.houndWalk = r0.slice(0, 2);
      if (r0[2]) s.houndCrouch = [r0[2], ...s.houndCrouch];
      if (r0[3]) s.houndBite = [r0[3]];
      if (r1[2]) s.houndLeap = [r1[2], ...s.houndLeap];
      if (r1[3]) s.houndLand = [r1[3], ...s.houndLand];
      if (r1[4]) s.houndHurt = [r1[4]];
      if (r1[5]) s.houndStagger = [r1[5], ...s.houndStagger];
    })
    .catch((err) => console.warn('Failed houndExtra sheet:', err));

  await Promise.all([
    bgPromise,
    cathedralBgPromise,
    stonePromise,
    cryptTexPromise,
    towerTexPromise,
    cathedralTexPromise,
    ...propPromises,
    fogPortalPromise,
    shortcutPromise,
    labyrinthGatesPromise,
    lampBrazierPromise,
    archKitPromise,
    ruinsPromise,
    trimKitPromise,
    archDetailsPromise,
    deckSlabsPromise,
    parapetsV2Promise,
    statuesGravesPromise,
    fallenBannersPromise,
    clutterCryptPromise,
    rubbleRootsPromise,
    projectilesMagicP,
    projectilesV2P,
    weaponFxP,
    knightMotionP,
    knightCombatP,
    bossP1CoreP,
    bossP1AtkP,
    bossP2CoreP,
    bossP2AtkP,
    bossP2FxP,
    enemiesP,
    footmanExtraP,
    xbowExtraP,
    houndP,
    houndExtraP,
    worldVfxP,
  ]);

  assets.ready = true;
  return assets;
}
