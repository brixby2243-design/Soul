import type { EnemyEntity, Platform } from './types';

export const WORLD_WIDTH = 4640;
export const GROUND_Y = 440;
export const PIT_DEATH_Y = 760;

export const SHORTCUT_GATE_X = 2420;
export const SHORTCUT_GATE_TOP_Y = 290;
export const SHORTCUT_LEVER_X = 2590;
export const SHORTCUT_LEVER_Y = 300; // upper parapet platform

export const FOG_GATE_X = 3260;
export const BOSS_ARENA_MIN_X = 3280;
export const BOSS_ARENA_MAX_X = 4520;

export const SOUL_CACHE_POS = { x: 1090, y: 270 }; // on elevated ruin platform

export const PLATFORMS: Platform[] = [
  // Zone 1: Western Bridge Overlook (Bonfire #1 at x=340)
  { x: 0, y: GROUND_Y, w: 920, h: 280, style: 'bridge' },

  // Gap jump #1 (920..1030 = 110px comfortable jump) + elevated ruin cache ledge
  { x: 1030, y: GROUND_Y, w: 620, h: 280, style: 'bridge' },
  { x: 1010, y: 318, w: 190, h: 26, oneWay: true, style: 'ledge' },

  // Elevated parapet stepping stone over middle viaduct
  { x: 1380, y: 336, w: 180, h: 26, oneWay: true, style: 'ledge' },

  // Gap jump #2 (1650..1760 = 110px)
  { x: 1760, y: GROUND_Y, w: 660, h: 280, style: 'bridge' },

  // Archer Balcony overlooking Courtyard
  { x: 1990, y: 312, w: 230, h: 26, oneWay: true, style: 'balcony' },

  // Zone 3: Gatehouse & Metroidvania Shortcut Parapet
  // Lower gatehouse floor (blocked by iron portcullis until lever is pulled!)
  { x: 2420, y: GROUND_Y, w: 860, h: 280, style: 'bridge' },
  // Stepping ledge climbing up to the upper parapet to bypass the locked portcullis
  { x: 2295, y: 356, w: 120, h: 24, oneWay: true, style: 'ledge' },
  // Upper parapet holding the Iron Lever that unlocks the shortcut gate below
  { x: 2430, y: 300, w: 300, h: 26, oneWay: true, style: 'balcony' },

  // Zone 4: Ruined Cathedral Approach & Boss Arena
  { x: 3280, y: GROUND_Y, w: 1360, h: 280, style: 'cathedral' },
  // Subtle tactical side ledges inside cathedral for dodging waves (optional verticality)
  { x: 3440, y: 328, w: 150, h: 22, oneWay: true, style: 'ledge' },
  { x: 4210, y: 328, w: 150, h: 22, oneWay: true, style: 'ledge' },
];

export interface LanternProp {
  x: number;
  y: number;
  style: 'lamp' | 'brazier';
}

export const LANTERNS: LanternProp[] = [
  { x: 140, y: GROUND_Y, style: 'lamp' },
  { x: 640, y: GROUND_Y, style: 'lamp' },
  { x: 1120, y: GROUND_Y, style: 'lamp' },
  { x: 1540, y: GROUND_Y, style: 'lamp' },
  { x: 1850, y: GROUND_Y, style: 'lamp' },
  { x: 2320, y: GROUND_Y, style: 'lamp' },
  { x: 2770, y: GROUND_Y, style: 'lamp' },
  { x: 3170, y: GROUND_Y, style: 'brazier' },
  { x: 3390, y: GROUND_Y, style: 'brazier' },
  { x: 3820, y: GROUND_Y, style: 'brazier' },
  { x: 4260, y: GROUND_Y, style: 'brazier' },
  { x: 4480, y: GROUND_Y, style: 'brazier' },
];

export const GARGOYLE_XS = [84, 880, 1615, 2440, 3230, 4520];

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
    attackCooldown: 0.6,
    parryableWindow: false,
    hitPlayerThisSwing: false,
    flashTimer: 0,
    animTime: Math.random() * 6,
    phase: 1,
    grounded: true,
  });

  const list: EnemyEntity[] = [
    // Footman #1 — classic first duel right past Bonfire Overlook
    make({
      kind: 'footman',
      name: 'Hollowed Footman',
      x: 740,
      y: GROUND_Y,
      w: 58,
      h: 98,
      facing: -1,
      maxHp: 110,
      maxPoise: 55,
      soulsReward: 150,
      attackKind: 'thrust',
      patrolMinX: 620,
      patrolMaxX: 860,
    }),
    // Footman #2 — guards viaduct after gap #1
    make({
      kind: 'footman',
      name: 'Hollowed Footman',
      x: 1270,
      y: GROUND_Y,
      w: 58,
      h: 98,
      facing: -1,
      maxHp: 120,
      maxPoise: 55,
      soulsReward: 160,
      attackKind: 'thrust',
      patrolMinX: 1080,
      patrolMaxX: 1540,
    }),
    // Hound #1 — aggressive leap on courtyard approach
    make({
      kind: 'hound',
      name: 'Cinder Hound',
      x: 1930,
      y: GROUND_Y,
      w: 76,
      h: 62,
      facing: -1,
      maxHp: 90,
      maxPoise: 42,
      soulsReward: 180,
      attackKind: 'leap',
      patrolMinX: 1800,
      patrolMaxX: 2280,
    }),
    // Crossbowman #1 — perched on elevated balcony firing amber bolts
    make({
      kind: 'crossbowman',
      name: 'Ashlit Crossbowman',
      x: 2120,
      y: 312,
      w: 56,
      h: 94,
      facing: -1,
      maxHp: 85,
      maxPoise: 40,
      soulsReward: 200,
      attackKind: 'shoot',
      patrolMinX: 2030,
      patrolMaxX: 2180,
    }),
    // Footman #3 — guards the shortcut parapet near the Iron Lever
    make({
      kind: 'footman',
      name: 'Hollowed Footman',
      x: 2630,
      y: 300,
      w: 58,
      h: 98,
      facing: -1,
      maxHp: 125,
      maxPoise: 58,
      soulsReward: 170,
      attackKind: 'thrust',
      patrolMinX: 2470,
      patrolMaxX: 2690,
    }),
    // Hound #2 — patrols near Gatehouse exit before Bonfire #2
    make({
      kind: 'hound',
      name: 'Cinder Hound',
      x: 2740,
      y: GROUND_Y,
      w: 76,
      h: 62,
      facing: -1,
      maxHp: 95,
      maxPoise: 42,
      soulsReward: 185,
      attackKind: 'leap',
      patrolMinX: 2490,
      patrolMaxX: 2880,
    }),
  ];

  if (includeBoss) {
    list.push(
      make({
        kind: 'boss',
        name: 'The Cinder Arbiter',
        x: 4100,
        y: GROUND_Y,
        w: 118,
        h: 178,
        facing: -1,
        maxHp: 1150,
        maxPoise: 145,
        soulsReward: 5000,
        attackKind: 'heavy_slash',
        patrolMinX: BOSS_ARENA_MIN_X + 80,
        patrolMaxX: BOSS_ARENA_MAX_X - 80,
      }),
    );
  }

  return list;
}
