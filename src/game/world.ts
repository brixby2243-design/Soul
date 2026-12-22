import type { PropKey } from './sprites';
import type { EnemyEntity, Platform, TalismanId, WeaponId, ZoneId } from './types';

export const WORLD_WIDTH = 10520;
export const GROUND_Y = 440;
export const CRYPT_FLOOR_Y = 720;
export const CELLAR_FLOOR_Y = 532;
export const PIT_DEATH_Y = 1040;

// === GATE I: WEST BRIDGE SEAL (Amber Sun/Skull Gate — opened by Branch A dead-end lever!) ===
export const LOWER_SHORTCUT_GATE_X = 2060;
export const LOWER_SHORTCUT_GATE_TOP_Y = 210;
export const LOWER_SHORTCUT_LEVER_X = 1020;
export const LOWER_SHORTCUT_LEVER_Y = CRYPT_FLOOR_Y;

// === GATE II: BELL-TOWER CATHEDRAL SEAL (Cerulean Moon/Bell Gate — opened by Branch B dead-end lever!) ===
export const SHORTCUT_GATE_X = 5620;
export const SHORTCUT_GATE_TOP_Y = 210;
export const SHORTCUT_LEVER_X = 5475;
export const SHORTCUT_LEVER_Y = 128;

// New Courtyard transition X (between «Двор Колокольни» and «Преддверие собора»)
export const COURTYARD_END_X = 7820;

// Boss Arena Fog Barrier (shifted +2200px east)
export const FOG_GATE_X = 9080;
export const BOSS_ARENA_MIN_X = 9100;
export const BOSS_ARENA_MAX_X = 10360;

// Primary Hidden Relic tucked on the western dead-end balcony of Branch B (+600 souls + 1 Estus)
export const SOUL_CACHE_POS = { x: 4025, y: 216 };

// Bonus labyrinth hidden stashes (persisted locally without altering Firestore schema)
export interface BonusCacheDef {
  id: string;
  x: number;
  y: number;
  souls: number;
  label: string;
  tint: 'amber' | 'blue';
  weaponReward?: WeaponId;
  talismanReward?: TalismanId;
}

export const BONUS_CACHES: BonusCacheDef[] = [
  {
    id: 'crypt_cistern',
    x: 1945,
    y: CRYPT_FLOOR_Y,
    souls: 350,
    label: 'Клеймор Стража',
    tint: 'amber',
    weaponReward: 'warden_claymore',
  },
  {
    id: 'chapel_cellar',
    x: 3445,
    y: CELLAR_FLOOR_Y,
    souls: 400,
    label: 'Печать Колокола',
    tint: 'blue',
    talismanReward: 'bell_seal',
  },
  {
    id: 'approach_fang',
    x: 8458,
    y: GROUND_Y,
    souls: 280,
    label: 'Пепельный Клык',
    tint: 'amber',
    talismanReward: 'ashen_fang',
  },
];

// Explicit solid crypt & cellar chamber X bounds (used for interior shading & soul-drop clamping)
export const CRYPT_MIN_X = 940;
export const CRYPT_MAX_X = 2020;
export const CELLAR_MIN_X = 3360;
export const CELLAR_MAX_X = 3890;

export const PLATFORMS: Platform[] = [
  // === ZONE 1: WEST OUTPOST SANCTUARY (Bonfire 1 overlook) ===
  { x: 0, y: GROUND_Y, w: 600, h: 600, style: 'bridge', zone: 'bridge', deck: 'stone', support: 'arch' },
  { x: 600, y: 416, w: 340, h: 624, style: 'arch', zone: 'bridge', deck: 'stone', support: 'arch' }, // 24px smooth rise

  // === ZONE 2: MAIN BRIDGE OVER BRANCH A -> SEALED GATE I (x=2060) ===
  { x: 940, y: GROUND_Y, w: 340, h: 28, style: 'bridge', zone: 'bridge', deck: 'stone', support: 'none' },
  // West one-way iron grate hatch into Branch A underground crypt
  { x: 1280, y: GROUND_Y, w: 220, h: 24, oneWay: true, style: 'ledge', zone: 'crypt', deck: 'grate', support: 'corbel' },
  { x: 1500, y: GROUND_Y, w: 310, h: 28, style: 'bridge', zone: 'bridge', deck: 'stone', support: 'none' },
  // East one-way iron grate hatch (fast loop exit / secondary drop into flooded cistern!)
  { x: 1810, y: GROUND_Y, w: 170, h: 24, oneWay: true, style: 'ledge', zone: 'crypt', deck: 'grate', support: 'corbel' },
  { x: 1980, y: GROUND_Y, w: 80, h: 28, style: 'bridge', zone: 'bridge', deck: 'stone', support: 'none' },

  // === BRANCH A: UNDERGROUND CRYPT & CISTERNS -> AMBER LEVER I @ (1020, 720) ===
  // Dividing masonry wall forcing player down-east around the loop and back west underneath
  { x: 1180, y: 468, w: 56, h: 134, style: 'crypt', zone: 'crypt', deck: 'stone', support: 'wall' }, // 118px crawl tunnel y=602..720
  // Solid west & east crypt retaining walls
  { x: 904, y: 440, w: 36, h: 420, style: 'crypt', zone: 'crypt', deck: 'stone', support: 'wall' },
  { x: 2020, y: 440, w: 40, h: 420, style: 'crypt', zone: 'crypt', deck: 'stone', support: 'wall' },
  // Internal loop landings (all vertical steps <= 94px, below 118px jump apex!)
  { x: 1265, y: 532, w: 245, h: 24, oneWay: true, style: 'ledge', zone: 'crypt', deck: 'timber', support: 'corbel' },
  { x: 1760, y: 532, w: 240, h: 24, oneWay: true, style: 'ledge', zone: 'crypt', deck: 'grate', support: 'corbel' }, // East loop shaft
  { x: 1550, y: 626, w: 265, h: 24, oneWay: true, style: 'ledge', zone: 'crypt', deck: 'stone', support: 'corbel' }, // Mid cistern bridge
  // Solid deep catacomb floor (west dead end = Amber Lever I; east cistern alcove = Bonus Cache!)
  { x: 940, y: CRYPT_FLOOR_Y, w: 1080, h: 320, style: 'crypt', zone: 'crypt', deck: 'stone', support: 'wall' },

  // Impassable solid gatehouse tower wall directly ABOVE Gate I
  { x: 2036, y: -160, w: 58, h: 370, style: 'rampart', zone: 'bridge', deck: 'stone', support: 'wall' },

  // === ZONE 3: RUINED AQUEDUCT & CROSSROADS CHAPEL (Bonfire 2 @ x=3580) ===
  { x: 2060, y: GROUND_Y, w: 660, h: 600, style: 'bridge', zone: 'bridge', deck: 'stone', support: 'arch' },
  // Fair 80px flat chasm between 2720..2800
  { x: 2800, y: GROUND_Y, w: 160, h: 600, style: 'bridge', zone: 'bridge', deck: 'stone', support: 'arch' },
  { x: 2960, y: 416, w: 360, h: 624, style: 'arch', zone: 'bridge', deck: 'stone', support: 'arch' },
  // Overhead bypass arch above the chasm
  { x: 2660, y: 304, w: 200, h: 24, oneWay: true, style: 'arch', zone: 'bridge', deck: 'stone', support: 'corbel' },

  // Crossroads Chapel terrace with hidden cellar drop-hatch!
  { x: 3320, y: GROUND_Y, w: 370, h: 28, style: 'bridge', zone: 'cathedral', deck: 'marble', support: 'none' },
  // Secret Chapel Cellar one-way iron grate hatch (leads to hidden reliquary under Bonfire 2!)
  { x: 3690, y: GROUND_Y, w: 160, h: 24, oneWay: true, style: 'ledge', zone: 'crypt', deck: 'grate', support: 'corbel' },
  { x: 3850, y: GROUND_Y, w: 110, h: 28, style: 'bridge', zone: 'cathedral', deck: 'marble', support: 'none' },
  // Chapel Cellar solid chamber walls & floor (92px drop -> effortless jump right back out!)
  { x: 3320, y: 440, w: 40, h: 320, style: 'crypt', zone: 'crypt', deck: 'stone', support: 'wall' },
  { x: 3890, y: 440, w: 70, h: 320, style: 'crypt', zone: 'crypt', deck: 'stone', support: 'wall' },
  { x: 3360, y: CELLAR_FLOOR_Y, w: 530, h: 508, style: 'crypt', zone: 'crypt', deck: 'stone', support: 'wall' },

  // === ZONE 4: CITADEL APPROACH TO SEALED GATE II (x=5620) ===
  { x: 3960, y: GROUND_Y, w: 1660, h: 600, style: 'bridge', zone: 'tower', deck: 'stone', support: 'arch' },

  // === BRANCH B: SKYWARD BELL-TOWER (2 entry forks + cross-loop + bell overlook -> Lever II @ 5475, 128) ===
  // West Entry Fork (Tier 1 west: 92px up)
  { x: 4130, y: 348, w: 280, h: 26, oneWay: true, style: 'balcony', zone: 'tower', deck: 'timber', support: 'corbel' },
  // East Entry Fork (Tier 1 east: 92px up — alternative ascent route!)
  { x: 4885, y: 348, w: 230, h: 26, oneWay: true, style: 'balcony', zone: 'tower', deck: 'grate', support: 'corbel' },
  // Central Bell-Tower Landing (Tier 2: 80px up from EITHER fork!)
  { x: 4490, y: 268, w: 320, h: 28, oneWay: true, style: 'arch', zone: 'tower', deck: 'stone', support: 'pillar' },
  // West Belfry Gallery -> Dead-End Soul Relic Balcony
  { x: 4180, y: 220, w: 240, h: 24, oneWay: true, style: 'ledge', zone: 'tower', deck: 'timber', support: 'corbel' },
  { x: 3940, y: 216, w: 180, h: 24, oneWay: true, style: 'rampart', zone: 'tower', deck: 'stone', support: 'corbel' },
  // Upper Cross-Nave Bell Overlook Bridge (links West Gallery -> East Tier 3 right beneath the bronze bell!)
  { x: 4500, y: 148, w: 280, h: 22, oneWay: true, style: 'ledge', zone: 'tower', deck: 'grate', support: 'corbel' },
  // East Tier 3 Ascent
  { x: 4890, y: 196, w: 260, h: 28, oneWay: true, style: 'arch', zone: 'tower', deck: 'stone', support: 'pillar' },
  // Dead-End Belfry Sanctum housing Cerulean Lever II!
  { x: 5220, y: 128, w: 340, h: 28, oneWay: true, style: 'rampart', zone: 'tower', deck: 'stone', support: 'pillar' },
  // Fast return drop-down iron catwalk directly before Gate II
  { x: 5200, y: 288, w: 220, h: 22, oneWay: true, style: 'ledge', zone: 'tower', deck: 'grate', support: 'corbel' },
  // Impassable solid stone bell-tower wall enclosing Branch B dead end AND sealing top of Gate II!
  { x: 5560, y: -260, w: 94, h: 470, style: 'rampart', zone: 'tower', deck: 'stone', support: 'wall' },

  // === ZONE 5A: ДВОР КОЛОКОЛЬНИ (x=5620..7820) + ZONE 5B: CATHEDRAL APPROACH (Bonfire 3 @ x=8760 -> Fog Gate @ x=9080) ===
  { x: 5620, y: GROUND_Y, w: 3480, h: 600, style: 'bridge', zone: 'cathedral', deck: 'marble', support: 'arch' },
  // Elevated Courtyard side galleries & central crossing for flanking/dodging
  { x: 5940, y: 344, w: 280, h: 24, oneWay: true, style: 'balcony', zone: 'cathedral', deck: 'marble', support: 'corbel' },
  { x: 6490, y: 316, w: 320, h: 24, oneWay: true, style: 'arch', zone: 'cathedral', deck: 'stone', support: 'pillar' },
  { x: 7060, y: 344, w: 270, h: 24, oneWay: true, style: 'balcony', zone: 'cathedral', deck: 'marble', support: 'corbel' },

  // === ZONE 6: RUINED CATHEDRAL BOSS ARENA (shifted +2200px) ===
  { x: 9100, y: GROUND_Y, w: 1420, h: 600, style: 'cathedral', zone: 'cathedral', deck: 'marble', support: 'arch' },
  // Symmetrical marble nave side galleries
  { x: 9245, y: 324, w: 160, h: 22, oneWay: true, style: 'ledge', zone: 'cathedral', deck: 'marble', support: 'corbel' },
  { x: 10065, y: 324, w: 160, h: 22, oneWay: true, style: 'ledge', zone: 'cathedral', deck: 'marble', support: 'corbel' },
];

export const PIT_GAPS: { x0: number; x1: number }[] = [
  { x0: 2720, x1: 2800 },
];

export interface StairDecoProp {
  x: number;
  y: number;
  h: number;
  flip?: boolean;
}

export interface ArchDecoProp {
  x: number;
  y: number;
  w: number;
  pierBaseY: number;
  zone?: ZoneId;
}

export interface RubbleDecoProp {
  x: number;
  y: number;
  w: number;
  flip?: boolean;
  variant?: 'ruin' | 'shards' | 'column';
}

export interface StoryProp {
  x: number;
  y: number;
  key: PropKey;
  h: number;
  flip?: boolean;
  plinthH?: number;
  alpha?: number;
}

export interface HangingRootProp {
  x: number;
  y: number;
  w: number;
  flip?: boolean;
}

export interface GargoyleProp {
  x: number;
  y: number;
  facing: 1 | -1;
  plinthH?: number;
}

export interface SarcophagusProp {
  x: number;
  y: number;
}

export interface BannerProp {
  x: number;
  y: number;
  baseY: number;
  h: number;
  color: string;
}

export interface ChainProp {
  x: number;
  topY: number;
  len: number;
}

export interface LanternProp {
  x: number;
  y: number;
  style: 'lamp' | 'brazier';
  armDir?: 1 | -1;
  tint?: 'amber' | 'blue';
  plinthH?: number;
}

export interface WallSconceProp {
  x: number;
  y: number;
  facing: 1 | -1; // 1 = mounted on left wall facing right, -1 = right wall facing left
  tint: 'amber' | 'blue';
}

export interface HangingBellProp {
  x: number;
  y: number;
  w: number;
  chainTopY: number;
  tint?: 'amber' | 'blue';
}

export interface PilasterProp {
  x: number;
  baseY: number;
  h: number;
  zone?: ZoneId;
}

export const STAIR_DECO_PROPS: StairDecoProp[] = [
  { x: 598, y: GROUND_Y, h: 68, flip: false },
  { x: 938, y: 416, h: 68, flip: true },
  { x: 2958, y: GROUND_Y, h: 68, flip: false },
  { x: 3320, y: GROUND_Y, h: 72, flip: true },
];

// Sculpted stone arches + vertical load-bearing piers anchored flush to real floors
export const ARCH_DECO_PROPS: ArchDecoProp[] = [
  { x: 1388, y: 532, w: 245, pierBaseY: CRYPT_FLOOR_Y, zone: 'crypt' },
  { x: 1682, y: 626, w: 265, pierBaseY: CRYPT_FLOOR_Y, zone: 'crypt' },
  { x: 2760, y: 304, w: 224, pierBaseY: GROUND_Y, zone: 'bridge' },
  { x: 4270, y: 348, w: 280, pierBaseY: GROUND_Y, zone: 'tower' },
  { x: 5000, y: 348, w: 230, pierBaseY: GROUND_Y, zone: 'tower' },
  { x: 4650, y: 268, w: 320, pierBaseY: GROUND_Y, zone: 'tower' },
  { x: 5020, y: 196, w: 260, pierBaseY: GROUND_Y, zone: 'tower' },
  { x: 5390, y: 128, w: 335, pierBaseY: GROUND_Y, zone: 'tower' },
  { x: 6080, y: 344, w: 280, pierBaseY: GROUND_Y, zone: 'cathedral' },
  { x: 6650, y: 316, w: 320, pierBaseY: GROUND_Y, zone: 'cathedral' },
  { x: 7195, y: 344, w: 270, pierBaseY: GROUND_Y, zone: 'cathedral' },
];

// Varied rubble piles (ruin, broken shards, fallen column drum) tucked against walls, piers & corners
export const RUBBLE_DECO_PROPS: RubbleDecoProp[] = [
  { x: 560, y: GROUND_Y, w: 102, flip: false, variant: 'ruin' },
  { x: 900, y: 416, w: 96, flip: true, variant: 'shards' },
  { x: 1245, y: CRYPT_FLOOR_Y, w: 124, flip: true, variant: 'column' },
  { x: 1860, y: CRYPT_FLOOR_Y, w: 108, flip: false, variant: 'shards' },
  { x: 2625, y: GROUND_Y, w: 118, flip: false, variant: 'column' },
  { x: 3275, y: 416, w: 98, flip: true, variant: 'ruin' },
  { x: 3840, y: CELLAR_FLOOR_Y, w: 102, flip: false, variant: 'shards' },
  { x: 4000, y: GROUND_Y, w: 116, flip: false, variant: 'column' },
  { x: 5515, y: GROUND_Y, w: 96, flip: true, variant: 'shards' },
  { x: 6365, y: GROUND_Y, w: 110, flip: true, variant: 'column' },
  { x: 7475, y: GROUND_Y, w: 102, flip: false, variant: 'ruin' },
  { x: 9010, y: GROUND_Y, w: 118, flip: false, variant: 'column' },
  { x: 9215, y: GROUND_Y, w: 96, flip: true, variant: 'shards' },
  { x: 10345, y: GROUND_Y, w: 108, flip: false, variant: 'ruin' },
];

// Hanging subterranean crypt roots & dry ivy anchored strictly beneath real solid ledges & ceilings
export const HANGING_ROOT_PROPS: HangingRootProp[] = [
  { x: 1065, y: 468, w: 132, flip: false },
  { x: 1295, y: 468, w: 112, flip: true },
  { x: 1515, y: 468, w: 146, flip: false },
  { x: 1745, y: 468, w: 128, flip: true },
  { x: 1940, y: 468, w: 108, flip: false },
  { x: 1405, y: 556, w: 96, flip: true },
  { x: 1685, y: 650, w: 106, flip: false },
  { x: 2760, y: 328, w: 124, flip: false },
  { x: 3440, y: 468, w: 112, flip: false },
  { x: 3630, y: 468, w: 126, flip: true },
  { x: 3810, y: 468, w: 104, flip: false },
  { x: 4235, y: 374, w: 96, flip: true },
  { x: 4990, y: 374, w: 92, flip: false },
  { x: 4645, y: 296, w: 110, flip: true },
];

// Curated environmental storytelling props — statues, graves, fallen arms, clan banners, clutter & wall roots
// Placed strictly flush on real floors/ledges without crowding combat lanes or the center of Boss Arena
export const STORY_PROPS: StoryProp[] = [
  // === ZONE 1: OUTPOST & WATCHTOWER (Bridge Watch crimson heraldry) ===
  { x: 18, y: GROUND_Y, key: 'rootsCorner', h: 112, flip: true, alpha: 0.9 },
  { x: 195, y: GROUND_Y, key: 'propBarrels', h: 52, flip: false },
  { x: 256, y: GROUND_Y, key: 'propCrates', h: 58, flip: true },
  { x: 486, y: GROUND_Y, key: 'fallenGreatsword', h: 78, flip: false },
  { x: 650, y: 416, key: 'bannerCrimson', h: 124, flip: false, alpha: 0.94 },
  { x: 862, y: 416, key: 'propBarrels', h: 48, flip: true },

  // === ZONE 2: APPROACH TO GATE I (Crimson outpost & graves) ===
  { x: 1030, y: GROUND_Y, key: 'graveStone', h: 58, flip: false },
  { x: 1110, y: GROUND_Y, key: 'fallenHalberd', h: 86, flip: true },
  { x: 1368, y: GROUND_Y, key: 'statueKnight', h: 112, flip: false, plinthH: 20 },
  { x: 1648, y: GROUND_Y, key: 'propCrates', h: 56, flip: false },
  { x: 1712, y: GROUND_Y, key: 'propBarrels', h: 48, flip: true },
  { x: 1842, y: GROUND_Y, key: 'bannerCrimson', h: 132, flip: true, alpha: 0.94 },

  // === BRANCH A: UNDERGROUND CRYPT & CISTERN (Bones, urns, weeping statue, roots) ===
  { x: 966, y: CRYPT_FLOOR_Y, key: 'rootsCorner', h: 128, flip: true, alpha: 0.92 },
  { x: 1165, y: CRYPT_FLOOR_Y, key: 'propBones', h: 36, flip: false },
  { x: 1218, y: CRYPT_FLOOR_Y, key: 'propUrns', h: 50, flip: true },
  { x: 1378, y: 532, key: 'propUrns', h: 42, flip: false },
  { x: 1498, y: CRYPT_FLOOR_Y, key: 'graveStone', h: 62, flip: true },
  { x: 1582, y: CRYPT_FLOOR_Y, key: 'statueWeeping', h: 118, flip: false, plinthH: 18 },
  { x: 1638, y: 626, key: 'propBones', h: 32, flip: true },
  { x: 1785, y: CRYPT_FLOOR_Y, key: 'fallenGreatsword', h: 74, flip: true },
  { x: 1875, y: 532, key: 'propBarrels', h: 46, flip: false },
  { x: 1994, y: CRYPT_FLOOR_Y, key: 'rootsCorner', h: 122, flip: false, alpha: 0.92 },

  // === ZONE 3: RUINED AQUEDUCT, CROSSROADS CHAPEL & SECRET CELLAR ===
  { x: 2295, y: GROUND_Y, key: 'graveStone', h: 56, flip: false },
  { x: 2368, y: GROUND_Y, key: 'fallenGreatsword', h: 78, flip: false },
  { x: 2515, y: GROUND_Y, key: 'statueKnight', h: 114, flip: true, plinthH: 22 },
  { x: 2895, y: GROUND_Y, key: 'propUrns', h: 48, flip: false },
  { x: 3045, y: 416, key: 'memorialStele', h: 116, flip: false, plinthH: 16 },
  { x: 3212, y: 416, key: 'fallenHalberd', h: 84, flip: false },
  { x: 3388, y: GROUND_Y, key: 'bannerCrimson', h: 128, flip: false, alpha: 0.94 },
  { x: 3756, y: GROUND_Y, key: 'statueWeeping', h: 110, flip: true, plinthH: 16 },
  // Secret Chapel Cellar
  { x: 3386, y: CELLAR_FLOOR_Y, key: 'rootsCorner', h: 98, flip: true, alpha: 0.92 },
  { x: 3495, y: CELLAR_FLOOR_Y, key: 'propUrns', h: 48, flip: false },
  { x: 3690, y: CELLAR_FLOOR_Y, key: 'propBones', h: 36, flip: true },
  { x: 3772, y: CELLAR_FLOOR_Y, key: 'propCrates', h: 54, flip: false },
  { x: 3864, y: CELLAR_FLOOR_Y, key: 'rootsCorner', h: 98, flip: false, alpha: 0.92 },

  // === ZONE 4 & BRANCH B: SKYWARD BELL-TOWER (Blue Bell-Tower heraldry!) ===
  { x: 4050, y: GROUND_Y, key: 'bannerBlue', h: 130, flip: false, alpha: 0.94 },
  { x: 4185, y: GROUND_Y, key: 'propBarrels', h: 50, flip: false },
  { x: 4248, y: GROUND_Y, key: 'propCrates', h: 58, flip: true },
  { x: 4445, y: GROUND_Y, key: 'fallenHalberd', h: 86, flip: true },
  { x: 4610, y: GROUND_Y, key: 'statueKnight', h: 116, flip: false, plinthH: 20 },
  { x: 4780, y: GROUND_Y, key: 'graveStone', h: 58, flip: false },
  { x: 5110, y: GROUND_Y, key: 'bannerBlue', h: 130, flip: true, alpha: 0.94 },
  { x: 5340, y: GROUND_Y, key: 'propCrates', h: 56, flip: false },
  // Elevated Tower Landings
  { x: 4195, y: 348, key: 'propBarrels', h: 44, flip: true },
  { x: 4950, y: 348, key: 'propCrates', h: 46, flip: false },
  { x: 4565, y: 268, key: 'bannerBlue', h: 112, flip: false, alpha: 0.94 },
  { x: 4735, y: 268, key: 'fallenGreatsword', h: 72, flip: true },
  { x: 4355, y: 220, key: 'propUrns', h: 44, flip: true },
  { x: 4092, y: 216, key: 'statueWeeping', h: 98, flip: true, plinthH: 12 }, // Relic balcony guardian
  { x: 5085, y: 196, key: 'fallenHalberd', h: 80, flip: true },
  { x: 5285, y: 128, key: 'bannerBlue', h: 118, flip: true, alpha: 0.94 },
  { x: 5345, y: 128, key: 'propUrns', h: 44, flip: false },
  { x: 5534, y: 128, key: 'rootsCorner', h: 96, flip: false, alpha: 0.9 },

  // === ZONE 5A: ДВОР КОЛОКОЛЬНИ (New expanded outer courtyard, x=5620..7820) ===
  { x: 5810, y: GROUND_Y, key: 'bannerBlue', h: 132, flip: false, alpha: 0.94 },
  { x: 5905, y: GROUND_Y, key: 'propBarrels', h: 52, flip: false },
  { x: 5968, y: GROUND_Y, key: 'propCrates', h: 56, flip: true },
  { x: 6045, y: 344, key: 'propUrns', h: 44, flip: false },
  { x: 6188, y: 344, key: 'fallenHalberd', h: 78, flip: true },
  { x: 6265, y: GROUND_Y, key: 'statueKnight', h: 118, flip: false, plinthH: 20 },
  { x: 6435, y: GROUND_Y, key: 'graveStone', h: 58, flip: true },
  { x: 6600, y: 316, key: 'bannerBlue', h: 116, flip: false, alpha: 0.94 },
  { x: 6765, y: 316, key: 'propCrates', h: 44, flip: true },
  { x: 6885, y: GROUND_Y, key: 'fallenGreatsword', h: 80, flip: false },
  { x: 7000, y: GROUND_Y, key: 'propUrns', h: 50, flip: true },
  { x: 7145, y: 344, key: 'statueWeeping', h: 98, flip: false, plinthH: 14 },
  { x: 7275, y: GROUND_Y, key: 'memorialStele', h: 126, flip: true, plinthH: 18 },
  { x: 7420, y: GROUND_Y, key: 'propBarrels', h: 50, flip: true },
  { x: 7605, y: GROUND_Y, key: 'bannerBlue', h: 132, flip: true, alpha: 0.94 },
  { x: 7745, y: GROUND_Y, key: 'statueKnight', h: 120, flip: true, plinthH: 20 },

  // === ZONE 5B: CATHEDRAL APPROACH (shifted +2200px: Memorial steles, graves, fallen arms) ===
  { x: 7990, y: GROUND_Y, key: 'bannerBlue', h: 130, flip: false, alpha: 0.94 },
  { x: 8135, y: GROUND_Y, key: 'memorialStele', h: 128, flip: false, plinthH: 18 },
  { x: 8245, y: GROUND_Y, key: 'graveStone', h: 60, flip: true },
  { x: 8388, y: GROUND_Y, key: 'fallenGreatsword', h: 82, flip: false },
  { x: 8528, y: GROUND_Y, key: 'propBones', h: 36, flip: false },
  { x: 8590, y: GROUND_Y, key: 'statueWeeping', h: 122, flip: false, plinthH: 20 },
  { x: 8895, y: GROUND_Y, key: 'propUrns', h: 52, flip: true },

  // === ZONE 6: CATHEDRAL BOSS ARENA (Flanks ONLY — keep x=9400..10160 clean for combat clarity!) ===
  { x: 9275, y: GROUND_Y, key: 'memorialStele', h: 132, flip: false, plinthH: 20, alpha: 0.92 },
  { x: 9338, y: GROUND_Y, key: 'propUrns', h: 50, flip: false, alpha: 0.9 },
  { x: 9310, y: 324, key: 'statueWeeping', h: 102, flip: false, alpha: 0.9 },
  { x: 10128, y: 324, key: 'statueKnight', h: 102, flip: true, alpha: 0.9 },
  { x: 10200, y: GROUND_Y, key: 'propUrns', h: 50, flip: true, alpha: 0.9 },
  { x: 10245, y: GROUND_Y, key: 'memorialStele', h: 132, flip: true, plinthH: 20, alpha: 0.92 },
  { x: 10456, y: GROUND_Y, key: 'rootsCorner', h: 128, flip: false, alpha: 0.9 },
];

// Sightline lamps & braziers — AMBER guides Branch A -> Gate I, BLUE guides Branch B -> Gate II!
export const LANTERNS: LanternProp[] = [
  // Zone 1 Sanctuary framing Bonfire 1
  { x: 140, y: GROUND_Y, style: 'lamp', armDir: 1, tint: 'amber', plinthH: 18 },
  { x: 422, y: GROUND_Y, style: 'lamp', armDir: -1, tint: 'amber', plinthH: 18 },
  { x: 698, y: 416, style: 'lamp', armDir: 1, tint: 'amber', plinthH: 14 },

  // Zone 2 + Branch A (AMBER trail down into the dead-end crypt -> Lever I + cistern cache!)
  { x: 1245, y: GROUND_Y, style: 'brazier', tint: 'amber', plinthH: 16 },
  { x: 1532, y: GROUND_Y, style: 'brazier', tint: 'amber', plinthH: 16 },
  { x: 1965, y: GROUND_Y, style: 'brazier', tint: 'amber', plinthH: 22 },
  { x: 1445, y: 532, style: 'brazier', tint: 'amber' },
  { x: 1735, y: 626, style: 'brazier', tint: 'amber' },
  { x: 1845, y: CRYPT_FLOOR_Y, style: 'brazier', tint: 'amber', plinthH: 16 }, // cistern guide
  { x: 1430, y: CRYPT_FLOOR_Y, style: 'brazier', tint: 'amber', plinthH: 16 },
  { x: 1110, y: CRYPT_FLOOR_Y, style: 'brazier', tint: 'amber', plinthH: 18 }, // frames Lever I

  // Zone 3 Ruined Aqueduct, Crossroads Chapel & secret cellar
  { x: 2225, y: GROUND_Y, style: 'lamp', armDir: 1, tint: 'amber', plinthH: 16 },
  { x: 2655, y: GROUND_Y, style: 'lamp', armDir: 1, tint: 'amber', plinthH: 18 },
  { x: 2855, y: GROUND_Y, style: 'lamp', armDir: -1, tint: 'amber', plinthH: 18 },
  { x: 3145, y: 416, style: 'lamp', armDir: 1, tint: 'amber', plinthH: 14 },
  { x: 3445, y: GROUND_Y, style: 'lamp', armDir: 1, tint: 'blue', plinthH: 18 },
  { x: 3670, y: GROUND_Y, style: 'lamp', armDir: -1, tint: 'blue', plinthH: 18 },
  { x: 3615, y: CELLAR_FLOOR_Y, style: 'brazier', tint: 'blue', plinthH: 14 }, // cellar glow hint

  // Zone 4 + Branch B (BLUE trail skyward into Bell-Tower -> Lever II & Relic!)
  { x: 4088, y: GROUND_Y, style: 'brazier', tint: 'blue', plinthH: 18 },
  { x: 4930, y: GROUND_Y, style: 'brazier', tint: 'blue', plinthH: 18 }, // east fork marker!
  { x: 4270, y: 348, style: 'lamp', armDir: 1, tint: 'blue' },
  { x: 5000, y: 348, style: 'lamp', armDir: -1, tint: 'blue' },
  { x: 4650, y: 268, style: 'brazier', tint: 'blue', plinthH: 12 },
  { x: 4285, y: 220, style: 'lamp', armDir: -1, tint: 'blue' }, // points to Soul Relic
  { x: 5020, y: 196, style: 'brazier', tint: 'blue' },
  { x: 5395, y: 128, style: 'brazier', tint: 'blue' }, // frames Lever II
  { x: 5510, y: GROUND_Y, style: 'brazier', tint: 'blue', plinthH: 22 },

  // Zone 5A Двор Колокольни
  { x: 5845, y: GROUND_Y, style: 'lamp', armDir: 1, tint: 'blue', plinthH: 20 },
  { x: 6085, y: 344, style: 'brazier', tint: 'blue' },
  { x: 6535, y: GROUND_Y, style: 'brazier', tint: 'blue', plinthH: 18 },
  { x: 6695, y: 316, style: 'brazier', tint: 'blue' },
  { x: 7195, y: 344, style: 'lamp', armDir: -1, tint: 'amber' },
  { x: 7530, y: GROUND_Y, style: 'lamp', armDir: 1, tint: 'amber', plinthH: 20 },

  // Zone 5B Cathedral Approach & Bonfire 3 (shifted +2200px)
  { x: 8030, y: GROUND_Y, style: 'lamp', armDir: 1, tint: 'amber', plinthH: 20 },
  { x: 8635, y: GROUND_Y, style: 'lamp', armDir: 1, tint: 'amber', plinthH: 20 },
  { x: 8965, y: GROUND_Y, style: 'brazier', tint: 'amber', plinthH: 22 },

  // Zone 6 Symmetrical Cathedral Boss Nave (shifted +2200px)
  { x: 9228, y: GROUND_Y, style: 'brazier', tint: 'amber', plinthH: 22 },
  { x: 9750, y: GROUND_Y, style: 'brazier', tint: 'amber', plinthH: 22 },
  { x: 10282, y: GROUND_Y, style: 'brazier', tint: 'amber', plinthH: 22 },
];

// Wall sconces strictly bolted onto REAL masonry walls and piers!
export const WALL_SCONCE_PROPS: WallSconceProp[] = [
  { x: 944, y: 585, facing: 1, tint: 'amber' }, // crypt west wall
  { x: 1178, y: 535, facing: -1, tint: 'amber' }, // dividing wall west face
  { x: 1238, y: 535, facing: 1, tint: 'amber' }, // dividing wall east face
  { x: 2016, y: 585, facing: -1, tint: 'amber' }, // crypt east wall (above cistern!)
  { x: 2034, y: 130, facing: -1, tint: 'amber' }, // Gate I gatehouse wall
  { x: 2096, y: 130, facing: 1, tint: 'amber' },
  { x: 3364, y: 492, facing: 1, tint: 'blue' }, // chapel cellar west wall
  { x: 3886, y: 492, facing: -1, tint: 'blue' }, // chapel cellar east wall
  { x: 5556, y: 60, facing: -1, tint: 'blue' }, // Belfry sanctum east wall
  { x: 5656, y: 120, facing: 1, tint: 'blue' }, // Gate II east flank
];

// Hanging bronze bell-tower landmarks (visual orientation without a mini-map!)
export const HANGING_BELLS: HangingBellProp[] = [
  { x: 4650, y: 20, w: 92, chainTopY: -180, tint: 'blue' }, // Iconic Bell-Tower landmark above overlook bridge!
  { x: 3580, y: 185, w: 54, chainTopY: -80, tint: 'blue' }, // Small Crossroads Chapel bell
];

// Carved gothic buttress pilasters framing major thresholds, gates, and cathedral nave
export const PILASTER_PROPS: PilasterProp[] = [
  { x: 1938, baseY: GROUND_Y, h: 176, zone: 'bridge' },
  { x: 2158, baseY: GROUND_Y, h: 176, zone: 'bridge' },
  { x: 3342, baseY: GROUND_Y, h: 162, zone: 'cathedral' },
  { x: 3822, baseY: GROUND_Y, h: 162, zone: 'cathedral' },
  { x: 5486, baseY: GROUND_Y, h: 186, zone: 'tower' },
  { x: 5718, baseY: GROUND_Y, h: 186, zone: 'cathedral' },
  { x: 6650, baseY: GROUND_Y, h: 192, zone: 'cathedral' },
  { x: 7820, baseY: GROUND_Y, h: 196, zone: 'cathedral' },
  { x: 9165, baseY: GROUND_Y, h: 210, zone: 'cathedral' },
  { x: 9750, baseY: GROUND_Y, h: 224, zone: 'cathedral' },
  { x: 10345, baseY: GROUND_Y, h: 210, zone: 'cathedral' },
];

// Gargoyles seated strictly on carved stone plinths flanking thresholds, gates & chasms
export const GARGOYLE_PROPS: GargoyleProp[] = [
  { x: 68, y: GROUND_Y, facing: 1, plinthH: 34 },
  { x: 530, y: GROUND_Y, facing: -1, plinthH: 34 },
  { x: 1910, y: GROUND_Y, facing: -1, plinthH: 36 }, // Gate I west
  { x: 2180, y: GROUND_Y, facing: 1, plinthH: 36 }, // Gate I east
  { x: 2685, y: GROUND_Y, facing: 1, plinthH: 30 }, // Chasm lip west
  { x: 2838, y: GROUND_Y, facing: -1, plinthH: 30 }, // Chasm lip east
  { x: 3922, y: GROUND_Y, facing: 1, plinthH: 32 }, // Branch B threshold
  { x: 5455, y: GROUND_Y, facing: -1, plinthH: 36 }, // Gate II west
  { x: 5740, y: GROUND_Y, facing: 1, plinthH: 36 }, // Gate II east
  { x: 7775, y: GROUND_Y, facing: -1, plinthH: 34 }, // Courtyard threshold west
  { x: 7865, y: GROUND_Y, facing: 1, plinthH: 34 }, // Courtyard threshold east
  { x: 8690, y: GROUND_Y, facing: 1, plinthH: 34 },
  { x: 9160, y: GROUND_Y, facing: 1, plinthH: 40 }, // Cathedral nave west
  { x: 10355, y: GROUND_Y, facing: -1, plinthH: 40 }, // Cathedral nave east
];

// Architecturally realistic placement: sarcophagi ONLY inside crypt, chapel cellar, and cathedral nave bays!
export const SARCOPHAGUS_PROPS: SarcophagusProp[] = [
  { x: 1320, y: CRYPT_FLOOR_Y }, // Underground crypt west bay
  { x: 1685, y: CRYPT_FLOOR_Y }, // Underground crypt east bay
  { x: 3560, y: CELLAR_FLOOR_Y }, // Crossroads Chapel secret burial cellar
  { x: 9445, y: GROUND_Y }, // Cathedral west side bay
  { x: 10025, y: GROUND_Y }, // Cathedral east side bay
];

// Deduplicated tall animated pole banners (spaced cleanly away from clan STORY_PROPS banners!)
export const BANNER_PROPS: BannerProp[] = [
  { x: 215, y: 162, baseY: GROUND_Y, h: 112, color: '#5c1f24' },
  { x: 2420, y: 158, baseY: GROUND_Y, h: 114, color: '#5c1f24' },
  { x: 3580, y: 148, baseY: GROUND_Y, h: 120, color: '#3b242c' },
  { x: 6650, y: 126, baseY: GROUND_Y, h: 128, color: '#2b3e5a' },
  { x: 7820, y: 122, baseY: GROUND_Y, h: 132, color: '#5c1f24' },
  { x: 9228, y: 118, baseY: GROUND_Y, h: 134, color: '#6b1d1d' },
  { x: 9750, y: 112, baseY: GROUND_Y, h: 142, color: '#7a221b' },
  { x: 10282, y: 118, baseY: GROUND_Y, h: 134, color: '#6b1d1d' },
];

// Chains strictly bolted to real undersides or cathedral vaulted ceiling
export const CHAIN_PROPS: ChainProp[] = [
  { x: 1360, topY: 468, len: 62 },
  { x: 1690, topY: 468, len: 126 },
  { x: 1850, topY: 468, len: 62 },
  { x: 3770, topY: 464, len: 56 }, // Chapel Cellar grate drop cue
  { x: 4250, topY: 374, len: 60 },
  { x: 4990, topY: 374, len: 60 },
  { x: 4650, topY: 296, len: 110 },
  { x: 5340, topY: 156, len: 92 },
  { x: 5470, topY: 156, len: 92 },
  { x: 6080, topY: 368, len: 48 },
  { x: 7195, topY: 368, len: 48 },
  { x: 9325, topY: 0, len: 158 },
  { x: 9525, topY: 0, len: 170 },
  { x: 9985, topY: 0, len: 170 },
  { x: 10150, topY: 0, len: 158 },
];

export const CATHEDRAL_WINDOWS_XS = [9355, 9625, 9895, 10165];

export function createInitialEnemies(includeBoss: boolean): EnemyEntity[] {
  let id = 1;
  const make = (
    partial: Omit<
      EnemyEntity,
      | 'id'
      | 'spawnX'
      | 'spawnY'
      | 'vx'
      | 'vy'
      | 'hp'
      | 'hpGhost'
      | 'poise'
      | 'staggerTimer'
      | 'state'
      | 'stateTimer'
      | 'attackCooldown'
      | 'parryableWindow'
      | 'hitPlayerThisSwing'
      | 'flashTimer'
      | 'animTime'
      | 'phase'
      | 'grounded'
    >,
  ): EnemyEntity => ({
    ...partial,
    id: id++,
    spawnX: partial.x,
    spawnY: partial.y,
    vx: 0,
    vy: 0,
    hp: partial.maxHp,
    hpGhost: partial.maxHp,
    poise: 0,
    staggerTimer: 0,
    state: 'PATROL',
    stateTimer: 0,
    attackCooldown: 0.72,
    parryableWindow: false,
    hitPlayerThisSwing: false,
    flashTimer: 0,
    animTime: Math.random() * 6,
    phase: 1,
    grounded: true,
    hurtTimer: 0,
    hurtDir: -1,
    windupDuration: 0.6,
    feintStage: 0,
    comboStep: 0,
    guardTimer: 0,
  });

  const list: EnemyEntity[] = [
    // Zone 1 Watchtower guard
    make({
      kind: 'footman',
      name: 'Полый пехотинец',
      x: 785,
      y: 416,
      w: 58,
      h: 98,
      facing: -1,
      maxHp: 135,
      maxPoise: 52,
      soulsReward: 180,
      attackKind: 'thrust',
      patrolMinX: 635,
      patrolMaxX: 900,
    }),
    // Zone 2 Bridge guardian before sealed Gate I
    make({
      kind: 'footman',
      name: 'Страж Западных врат',
      x: 1715,
      y: GROUND_Y,
      w: 58,
      h: 98,
      facing: -1,
      maxHp: 155,
      maxPoise: 58,
      soulsReward: 210,
      attackKind: 'cleave',
      patrolMinX: 1530,
      patrolMaxX: 1790,
    }),
    // Branch A (Underground Crypt & Cisterns)
    make({
      kind: 'hound',
      name: 'Пепельный пёс склепа',
      x: 1690,
      y: 626,
      w: 76,
      h: 62,
      facing: -1,
      maxHp: 108,
      maxPoise: 38,
      soulsReward: 215,
      attackKind: 'leap',
      patrolMinX: 1565,
      patrolMaxX: 1795,
    }),
    make({
      kind: 'footman',
      name: 'Полый палач склепа',
      x: 1545,
      y: CRYPT_FLOOR_Y,
      w: 58,
      h: 98,
      facing: 1,
      maxHp: 160,
      maxPoise: 60,
      soulsReward: 240,
      attackKind: 'sweep',
      patrolMinX: 1330,
      patrolMaxX: 1900,
    }),
    make({
      kind: 'crossbowman',
      name: 'Арбалетчик гробницы',
      x: 1255,
      y: CRYPT_FLOOR_Y,
      w: 56,
      h: 94,
      facing: 1,
      maxHp: 100,
      maxPoise: 36,
      soulsReward: 225,
      attackKind: 'shoot',
      patrolMinX: 1090,
      patrolMaxX: 1410,
    }),
    // Zone 3 Ruined Aqueduct & Crossroads Chapel
    make({
      kind: 'footman',
      name: 'Полый пехотинец',
      x: 2430,
      y: GROUND_Y,
      w: 58,
      h: 98,
      facing: -1,
      maxHp: 150,
      maxPoise: 56,
      soulsReward: 220,
      attackKind: 'thrust',
      patrolMinX: 2180,
      patrolMaxX: 2660,
    }),
    make({
      kind: 'hound',
      name: 'Пепельный пёс',
      x: 3140,
      y: 416,
      w: 76,
      h: 62,
      facing: -1,
      maxHp: 118,
      maxPoise: 40,
      soulsReward: 235,
      attackKind: 'frenzy',
      patrolMinX: 2990,
      patrolMaxX: 3285,
    }),
    // Secret Chapel Cellar guardian
    make({
      kind: 'hound',
      name: 'Гончая усыпальницы',
      x: 3580,
      y: CELLAR_FLOOR_Y,
      w: 76,
      h: 62,
      facing: 1,
      maxHp: 116,
      maxPoise: 38,
      soulsReward: 220,
      attackKind: 'pounce',
      patrolMinX: 3420,
      patrolMaxX: 3820,
    }),
    // Zone 4 Citadel Approach & Branch B (Bell-Tower)
    make({
      kind: 'footman',
      name: 'Полый латник',
      x: 4380,
      y: GROUND_Y,
      w: 58,
      h: 98,
      facing: -1,
      maxHp: 162,
      maxPoise: 62,
      soulsReward: 250,
      attackKind: 'cleave',
      patrolMinX: 4060,
      patrolMaxX: 4720,
    }),
    make({
      kind: 'hound',
      name: 'Пепельный пёс',
      x: 4980,
      y: GROUND_Y,
      w: 76,
      h: 62,
      facing: -1,
      maxHp: 122,
      maxPoise: 42,
      soulsReward: 245,
      attackKind: 'pounce',
      patrolMinX: 4760,
      patrolMaxX: 5260,
    }),
    make({
      kind: 'crossbowman',
      name: 'Снайпер моста',
      x: 5340,
      y: GROUND_Y,
      w: 56,
      h: 94,
      facing: -1,
      maxHp: 108,
      maxPoise: 38,
      soulsReward: 250,
      attackKind: 'volley',
      patrolMinX: 5160,
      patrolMaxX: 5520,
    }),
    // Branch B Upper Bell-Tower guards
    make({
      kind: 'footman',
      name: 'Страж башни',
      x: 4655,
      y: 268,
      w: 58,
      h: 98,
      facing: -1,
      maxHp: 158,
      maxPoise: 58,
      soulsReward: 260,
      attackKind: 'thrust',
      patrolMinX: 4520,
      patrolMaxX: 4785,
    }),
    make({
      kind: 'crossbowman',
      name: 'Дозорный колокольни',
      x: 4265,
      y: 220,
      w: 56,
      h: 94,
      facing: 1,
      maxHp: 102,
      maxPoise: 36,
      soulsReward: 255,
      attackKind: 'shoot',
      patrolMinX: 4205,
      patrolMaxX: 4395,
    }),
    make({
      kind: 'footman',
      name: 'Рыцарь Колокольни',
      x: 5315,
      y: 128,
      w: 58,
      h: 98,
      facing: -1,
      maxHp: 180,
      maxPoise: 66,
      soulsReward: 295,
      attackKind: 'sweep',
      patrolMinX: 5250,
      patrolMaxX: 5455,
    }),
    // === Zone 5A: «Двор Колокольни» — new courtyard patrols! ===
    make({
      kind: 'footman',
      name: 'Страж двора',
      x: 6080,
      y: GROUND_Y,
      w: 58,
      h: 98,
      facing: -1,
      maxHp: 155,
      maxPoise: 58,
      soulsReward: 240,
      attackKind: 'sweep',
      patrolMinX: 5860,
      patrolMaxX: 6320,
    }),
    make({
      kind: 'hound',
      name: 'Гончая двора',
      x: 6420,
      y: GROUND_Y,
      w: 62,
      h: 54,
      facing: -1,
      maxHp: 96,
      maxPoise: 24,
      soulsReward: 210,
      attackKind: 'leap',
      patrolMinX: 6200,
      patrolMaxX: 6720,
    }),
    make({
      kind: 'crossbowman',
      name: 'Стрелок галереи',
      x: 6650,
      y: 316,
      w: 56,
      h: 94,
      facing: -1,
      maxHp: 108,
      maxPoise: 38,
      soulsReward: 255,
      attackKind: 'shoot',
      patrolMinX: 6520,
      patrolMaxX: 6780,
    }),
    make({
      kind: 'footman',
      name: 'Тяжёлый латник',
      x: 7180,
      y: GROUND_Y,
      w: 60,
      h: 100,
      facing: -1,
      maxHp: 185,
      maxPoise: 68,
      soulsReward: 290,
      attackKind: 'cleave',
      patrolMinX: 6940,
      patrolMaxX: 7420,
    }),
    make({
      kind: 'hound',
      name: 'Гончая преддверия',
      x: 7560,
      y: GROUND_Y,
      w: 62,
      h: 54,
      facing: -1,
      maxHp: 102,
      maxPoise: 26,
      soulsReward: 225,
      attackKind: 'frenzy',
      patrolMinX: 7380,
      patrolMaxX: 7740,
    }),
    // === Zone 5B: Cathedral Approach sentinels (shifted +2200px, staying clear of Bonfire 3 @ 8760) ===
    make({
      kind: 'crossbowman',
      name: 'Пепельный арбалетчик',
      x: 8180,
      y: GROUND_Y,
      w: 56,
      h: 94,
      facing: -1,
      maxHp: 112,
      maxPoise: 40,
      soulsReward: 265,
      attackKind: 'volley',
      patrolMinX: 8000,
      patrolMaxX: 8380,
    }),
    make({
      kind: 'footman',
      name: 'Полый рыцарь собора',
      x: 8460,
      y: GROUND_Y,
      w: 58,
      h: 98,
      facing: -1,
      maxHp: 175,
      maxPoise: 64,
      soulsReward: 280,
      attackKind: 'cleave',
      patrolMinX: 8240,
      patrolMaxX: 8570,
    }),
  ];

  if (includeBoss) {
    list.push(
      make({
        kind: 'boss',
        name: 'Арбитр Пепла',
        x: 9780,
        y: GROUND_Y,
        w: 116,
        h: 178,
        facing: -1,
        maxHp: 1250,
        maxPoise: 150,
        soulsReward: 2600,
        attackKind: 'heavy_slash',
        patrolMinX: BOSS_ARENA_MIN_X + 60,
        patrolMaxX: BOSS_ARENA_MAX_X - 60,
      }),
    );
  }

  return list;
}
