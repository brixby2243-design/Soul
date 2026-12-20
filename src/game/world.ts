import type { EnemyEntity, Platform } from './types';

export const WORLD_WIDTH = 8320;
export const GROUND_Y = 440;
export const CRYPT_FLOOR_Y = 720;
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

// Boss Arena Fog Barrier
export const FOG_GATE_X = 6880;
export const BOSS_ARENA_MIN_X = 6900;
export const BOSS_ARENA_MAX_X = 8160;

// Hidden Relic tucked on the western dead-end balcony of Branch B
export const SOUL_CACHE_POS = { x: 4025, y: 216 };

// Explicit solid crypt chamber X bounds (referenced by engine for rendering & soul drop clamping)
export const CRYPT_MIN_X = 940;
export const CRYPT_MAX_X = 2020;

export const PLATFORMS: Platform[] = [
  // === ZONE 1: WEST OUTPOST SANCTUARY (Bonfire 1 overlook) ===
  { x: 0, y: GROUND_Y, w: 600, h: 600, style: 'bridge' },
  { x: 600, y: 416, w: 340, h: 624, style: 'arch' }, // 24px smooth step rise

  // === ZONE 2: MAIN BRIDGE APPROACH TO SEALED GATE I (x=2060) ===
  { x: 940, y: GROUND_Y, w: 340, h: 28, style: 'bridge' }, // west bridge deck over Branch A
  // One-way iron grate hatch allowing player to drop DOWN into Branch A crypt (or walk straight toward Gate I)
  { x: 1280, y: GROUND_Y, w: 220, h: 22, oneWay: true, style: 'ledge' },
  { x: 1500, y: GROUND_Y, w: 560, h: 28, style: 'bridge' }, // east bridge leading directly into locked Gate I

  // === BRANCH A (DEAD-END UNDERGROUND CRYPT -> LEVER I @ x=1020, y=720) ===
  // Solid dividing retaining wall forcing player down-east and looping back west underneath!
  { x: 1180, y: 468, w: 56, h: 134, style: 'crypt' }, // clears 118px tall crawl tunnel y=602..720!
  // Solid west & east dead-end crypt boundary walls
  { x: 904, y: 440, w: 36, h: 420, style: 'crypt' },
  { x: 2020, y: 440, w: 40, h: 420, style: 'crypt' },
  // Stepped descent/ascent ledges (all steps <= 94px vertical, comfortably below 118px jump apex!)
  { x: 1280, y: 532, w: 260, h: 24, oneWay: true, style: 'ledge' },
  { x: 1550, y: 626, w: 420, h: 24, oneWay: true, style: 'ledge' },
  // Solid deep catacomb floor (west dead end houses Lever I!)
  { x: 940, y: CRYPT_FLOOR_Y, w: 1080, h: 320, style: 'crypt' },

  // Impassable solid stone gatehouse tower wall directly ABOVE Gate I (prevents jumping over Gate I!)
  { x: 2036, y: -160, w: 58, h: 370, style: 'rampart' },

  // === ZONE 3: RUINED AQUEDUCT & CROSSROADS CHAPEL (Bonfire 2 @ x=3580) ===
  { x: 2060, y: GROUND_Y, w: 660, h: 600, style: 'bridge' },
  // Single clear, fair 80px flat chasm between 2720..2800 (440 -> 440)
  { x: 2800, y: GROUND_Y, w: 160, h: 600, style: 'bridge' }, // landing apron
  { x: 2960, y: 416, w: 360, h: 624, style: 'arch' }, // 24px stepped viaduct
  { x: 3320, y: GROUND_Y, w: 640, h: 600, style: 'bridge' }, // Crossroads Chapel Terrace (Bonfire 2)
  // Overhead bypass arch above the chasm
  { x: 2660, y: 304, w: 200, h: 24, oneWay: true, style: 'arch' },

  // === ZONE 4: CITADEL APPROACH TO SEALED GATE II (x=5620) ===
  { x: 3960, y: GROUND_Y, w: 1660, h: 600, style: 'bridge' },

  // === BRANCH B (DEAD-END SKYWARD BELL-TOWER -> LEVER II @ x=5475, y=128) ===
  { x: 4130, y: 348, w: 280, h: 26, oneWay: true, style: 'balcony' }, // Tier 1 (92px up)
  { x: 4490, y: 268, w: 320, h: 28, oneWay: true, style: 'arch' }, // Tier 2 (80px up, 80px gap)
  // Western Dead-End Exploration Balcony (holds hidden Soul Relic!)
  { x: 4180, y: 220, w: 240, h: 24, oneWay: true, style: 'ledge' },
  { x: 3940, y: 216, w: 180, h: 24, oneWay: true, style: 'rampart' },
  // Eastern ascent to Dead-End Belfry Sanctum
  { x: 4890, y: 196, w: 260, h: 28, oneWay: true, style: 'arch' }, // Tier 3 (72px up, 80px gap)
  { x: 5220, y: 128, w: 340, h: 28, oneWay: true, style: 'rampart' }, // DEAD-END Sanctum housing Lever II!
  // Return drop-down terrace directly before Gate II
  { x: 5200, y: 288, w: 220, h: 22, oneWay: true, style: 'ledge' },
  // Impassable solid stone tower wall enclosing Branch B dead end AND sealing top of Gate II!
  { x: 5560, y: -260, w: 94, h: 470, style: 'rampart' },

  // === ZONE 5: CATHEDRAL APPROACH (Bonfire 3 @ x=6560 -> Fog Gate @ x=6880) ===
  { x: 5620, y: GROUND_Y, w: 1280, h: 600, style: 'bridge' },

  // === ZONE 6: RUINED CATHEDRAL BOSS ARENA ===
  { x: 6900, y: GROUND_Y, w: 1420, h: 600, style: 'cathedral' },
  // Symmetrical nave side galleries for tactical evasion against Arbiter slams
  { x: 7045, y: 324, w: 160, h: 22, oneWay: true, style: 'ledge' },
  { x: 7865, y: 324, w: 160, h: 22, oneWay: true, style: 'ledge' },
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
}

export interface RubbleDecoProp {
  x: number;
  y: number;
  w: number;
  flip?: boolean;
}

export interface GargoyleProp {
  x: number;
  y: number;
  facing: 1 | -1;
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
}

export const STAIR_DECO_PROPS: StairDecoProp[] = [
  { x: 598, y: GROUND_Y, h: 68, flip: false }, // Zone 1 rise 440 -> 416
  { x: 938, y: 416, h: 68, flip: true }, // Step onto Zone 2 416 -> 440
  { x: 2958, y: GROUND_Y, h: 68, flip: false }, // Viaduct rise 440 -> 416
  { x: 3320, y: GROUND_Y, h: 72, flip: true }, // Viaduct descent 416 -> 440
];

// Sculpted stone arches + vertical load-bearing piers anchored flush to real floors
export const ARCH_DECO_PROPS: ArchDecoProp[] = [
  { x: 1410, y: 532, w: 260, pierBaseY: CRYPT_FLOOR_Y },
  { x: 1760, y: 626, w: 410, pierBaseY: CRYPT_FLOOR_Y },
  { x: 2760, y: 304, w: 224, pierBaseY: GROUND_Y },
  { x: 4270, y: 348, w: 280, pierBaseY: GROUND_Y },
  { x: 4650, y: 268, w: 320, pierBaseY: GROUND_Y },
  { x: 5020, y: 196, w: 260, pierBaseY: GROUND_Y },
  { x: 5390, y: 128, w: 335, pierBaseY: GROUND_Y },
];

export const RUBBLE_DECO_PROPS: RubbleDecoProp[] = [
  { x: 465, y: GROUND_Y, w: 118, flip: false },
  { x: 840, y: 416, w: 104, flip: true },
  { x: 1380, y: CRYPT_FLOOR_Y, w: 144, flip: true },
  { x: 1740, y: CRYPT_FLOOR_Y, w: 138, flip: false },
  { x: 2350, y: GROUND_Y, w: 124, flip: false },
  { x: 3120, y: 416, w: 120, flip: true },
  { x: 4045, y: GROUND_Y, w: 118, flip: false },
  { x: 4820, y: GROUND_Y, w: 132, flip: true },
  { x: 6080, y: GROUND_Y, w: 136, flip: false },
  { x: 7340, y: GROUND_Y, w: 112, flip: true },
  { x: 7770, y: GROUND_Y, w: 116, flip: false },
];

// Sightline lamps & braziers — AMBER guides Branch A -> Gate I, BLUE guides Branch B -> Gate II!
export const LANTERNS: LanternProp[] = [
  // Zone 1 Sanctuary framing Bonfire 1
  { x: 138, y: GROUND_Y, style: 'lamp', armDir: 1, tint: 'amber' },
  { x: 415, y: GROUND_Y, style: 'lamp', armDir: -1, tint: 'amber' },
  { x: 695, y: 416, style: 'lamp', armDir: 1, tint: 'amber' },

  // Zone 2 + Branch A (AMBER sigil trail down into the dead-end crypt -> Lever I!)
  { x: 1240, y: GROUND_Y, style: 'brazier', tint: 'amber' },
  { x: 1530, y: GROUND_Y, style: 'brazier', tint: 'amber' },
  { x: 1965, y: GROUND_Y, style: 'brazier', tint: 'amber' }, // Gate I marker
  { x: 1410, y: 532, style: 'brazier', tint: 'amber' },
  { x: 1790, y: 626, style: 'brazier', tint: 'amber' },
  { x: 1860, y: CRYPT_FLOOR_Y, style: 'brazier', tint: 'amber' },
  { x: 1420, y: CRYPT_FLOOR_Y, style: 'brazier', tint: 'amber' },
  { x: 1090, y: CRYPT_FLOOR_Y, style: 'brazier', tint: 'amber' }, // frames Lever I!

  // Zone 3 Ruined Aqueduct & Crossroads Chapel (Bonfire 2)
  { x: 2210, y: GROUND_Y, style: 'lamp', armDir: 1, tint: 'amber' },
  { x: 2655, y: GROUND_Y, style: 'lamp', armDir: 1, tint: 'amber' }, // chasm west lip
  { x: 2855, y: GROUND_Y, style: 'lamp', armDir: -1, tint: 'amber' }, // chasm east landing
  { x: 3140, y: 416, style: 'lamp', armDir: 1, tint: 'amber' },
  { x: 3455, y: GROUND_Y, style: 'lamp', armDir: 1, tint: 'blue' },
  { x: 3715, y: GROUND_Y, style: 'lamp', armDir: -1, tint: 'blue' },

  // Zone 4 + Branch B (BLUE sigil trail skyward into Bell-Tower -> Lever II!)
  { x: 4085, y: GROUND_Y, style: 'brazier', tint: 'blue' },
  { x: 4270, y: 348, style: 'lamp', armDir: 1, tint: 'blue' },
  { x: 4650, y: 268, style: 'brazier', tint: 'blue' },
  { x: 4290, y: 220, style: 'lamp', armDir: -1, tint: 'blue' }, // points toward Soul Relic!
  { x: 5020, y: 196, style: 'brazier', tint: 'blue' },
  { x: 5405, y: 128, style: 'brazier', tint: 'blue' }, // frames Lever II!
  { x: 5510, y: GROUND_Y, style: 'brazier', tint: 'blue' }, // Gate II marker

  // Zone 5 Cathedral Approach & Bonfire 3
  { x: 5820, y: GROUND_Y, style: 'lamp', armDir: 1, tint: 'amber' },
  { x: 6435, y: GROUND_Y, style: 'lamp', armDir: 1, tint: 'amber' },
  { x: 6765, y: GROUND_Y, style: 'brazier', tint: 'amber' },

  // Zone 6 Symmetrical Cathedral Boss Nave
  { x: 7025, y: GROUND_Y, style: 'brazier', tint: 'amber' },
  { x: 7550, y: GROUND_Y, style: 'brazier', tint: 'amber' },
  { x: 8085, y: GROUND_Y, style: 'brazier', tint: 'amber' },
];

export const GARGOYLE_PROPS: GargoyleProp[] = [
  { x: 68, y: GROUND_Y, facing: 1 },
  { x: 530, y: GROUND_Y, facing: -1 },
  { x: 1920, y: GROUND_Y, facing: -1 }, // frames Gate I west
  { x: 2145, y: GROUND_Y, facing: 1 }, // frames Gate I east
  { x: 2690, y: GROUND_Y, facing: 1 }, // warns of chasm west
  { x: 2840, y: GROUND_Y, facing: -1 }, // chasm east landing
  { x: 3920, y: GROUND_Y, facing: 1 }, // marks start of Branch B ascent
  { x: 5465, y: GROUND_Y, facing: -1 }, // frames Gate II west
  { x: 5715, y: GROUND_Y, facing: 1 }, // frames Gate II east
  { x: 6490, y: GROUND_Y, facing: 1 },
  { x: 6962, y: GROUND_Y, facing: 1 }, // cathedral west nave
  { x: 8155, y: GROUND_Y, facing: -1 }, // cathedral east nave
];

export const SARCOPHAGUS_PROPS: SarcophagusProp[] = [
  { x: 1320, y: CRYPT_FLOOR_Y },
  { x: 1690, y: CRYPT_FLOOR_Y },
  { x: 2305, y: GROUND_Y },
  { x: 4720, y: GROUND_Y },
  { x: 5980, y: GROUND_Y },
  { x: 7255, y: GROUND_Y },
  { x: 7815, y: GROUND_Y },
];

export const BANNER_PROPS: BannerProp[] = [
  { x: 215, y: 162, baseY: GROUND_Y, h: 112, color: '#5c1f24' },
  { x: 760, y: 142, baseY: 416, h: 112, color: '#3b242c' },
  { x: 1985, y: 132, baseY: GROUND_Y, h: 118, color: '#8f4f14' }, // amber banner at Gate I
  { x: 2420, y: 158, baseY: GROUND_Y, h: 114, color: '#5c1f24' },
  { x: 3580, y: 148, baseY: GROUND_Y, h: 120, color: '#3b242c' },
  { x: 4650, y: 74, baseY: 268, h: 102, color: '#1d4d73' }, // blue banner inside Branch B
  { x: 5525, y: 132, baseY: GROUND_Y, h: 118, color: '#1d4d73' }, // blue banner at Gate II
  { x: 7025, y: 118, baseY: GROUND_Y, h: 134, color: '#6b1d1d' },
  { x: 7550, y: 112, baseY: GROUND_Y, h: 142, color: '#7a221b' },
  { x: 8085, y: 118, baseY: GROUND_Y, h: 134, color: '#6b1d1d' },
];

// Chains strictly bolted to real undersides or cathedral vaulted ceiling
export const CHAIN_PROPS: ChainProp[] = [
  { x: 1360, topY: 468, len: 60 },
  { x: 1700, topY: 468, len: 118 },
  { x: 1860, topY: 468, len: 118 },
  { x: 4250, topY: 374, len: 60 },
  { x: 4650, topY: 296, len: 110 },
  { x: 5340, topY: 156, len: 92 },
  { x: 5470, topY: 156, len: 92 },
  { x: 7125, topY: 0, len: 158 },
  { x: 7325, topY: 0, len: 170 },
  { x: 7785, topY: 0, len: 170 },
  { x: 7950, topY: 0, len: 158 },
];

export const CATHEDRAL_WINDOWS_XS = [7155, 7425, 7695, 7965];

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
    // Zone 2 Bridge guardian right in front of sealed Gate I
    make({
      kind: 'footman',
      name: 'Страж Западных врат',
      x: 1790,
      y: GROUND_Y,
      w: 58,
      h: 98,
      facing: -1,
      maxHp: 155,
      maxPoise: 58,
      soulsReward: 210,
      attackKind: 'cleave',
      patrolMinX: 1555,
      patrolMaxX: 1995,
    }),
    // Branch A (Underground Crypt leading to dead-end Lever I)
    make({
      kind: 'hound',
      name: 'Пепельный пёс склепа',
      x: 1740,
      y: 626,
      w: 76,
      h: 62,
      facing: -1,
      maxHp: 108,
      maxPoise: 38,
      soulsReward: 215,
      attackKind: 'leap',
      patrolMinX: 1580,
      patrolMaxX: 1930,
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
      patrolMaxX: 1950,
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
      patrolMinX: 1080,
      patrolMaxX: 1410,
    }),
    // Zone 3 Ruined Aqueduct & Crossroads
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
    // Zone 4 Citadel Approach & Branch B (Bell-Tower dead end -> Lever II)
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
      patrolMaxX: 5540,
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
    // Zone 5 Cathedral Approach sentinels
    make({
      kind: 'crossbowman',
      name: 'Пепельный арбалетчик',
      x: 5980,
      y: GROUND_Y,
      w: 56,
      h: 94,
      facing: -1,
      maxHp: 112,
      maxPoise: 40,
      soulsReward: 265,
      attackKind: 'volley',
      patrolMinX: 5800,
      patrolMaxX: 6180,
    }),
    make({
      kind: 'footman',
      name: 'Полый рыцарь собора',
      x: 6260,
      y: GROUND_Y,
      w: 58,
      h: 98,
      facing: -1,
      maxHp: 175,
      maxPoise: 64,
      soulsReward: 280,
      attackKind: 'cleave',
      patrolMinX: 6040,
      patrolMaxX: 6440,
    }),
  ];

  if (includeBoss) {
    list.push(
      make({
        kind: 'boss',
        name: 'Арбитр Пепла',
        x: 7580,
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
