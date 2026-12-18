export type BonfireId = 'bridge_overlook' | 'arbiters_gate';

export type SpellId = 'cinder_bolt' | 'ashen_ward' | 'ember_wave';

export type GameScreen = 'TITLE' | 'PLAYING' | 'BONFIRE' | 'INVENTORY' | 'DEAD' | 'VICTORY';

export type InteractTargetKind =
  | 'BONFIRE_LIGHT'
  | 'BONFIRE_REST'
  | 'LEVER'
  | 'FOG_GATE'
  | 'BLOODSTAIN'
  | 'SOUL_CACHE';

export interface SpellDefinition {
  id: SpellId;
  name: string;
  manaCost: number;
  summary: string;
}

export const SPELL_DEFS: Record<SpellId, SpellDefinition> = {
  cinder_bolt: {
    id: 'cinder_bolt',
    name: 'Cinder Bolt',
    manaCost: 24,
    summary: 'Hurls a piercing lance of forged ember across the bridge.',
  },
  ashen_ward: {
    id: 'ashen_ward',
    name: 'Ashen Ward',
    manaCost: 30,
    summary: 'Raises a spectral ash halo that absorbs the next incoming hit.',
  },
  ember_wave: {
    id: 'ember_wave',
    name: 'Ember Wave',
    manaCost: 36,
    summary: 'Sends a rolling wave of fire forward that builds heavy stagger.',
  },
};

export interface BonfireConfig {
  id: BonfireId;
  name: string;
  region: string;
  x: number;
  y: number;
  threatLevel: string;
}

export const BONFIRES: BonfireConfig[] = [
  {
    id: 'bridge_overlook',
    name: 'Bridge Overlook',
    region: 'Ashlit Gothic Bridge',
    x: 340,
    y: 440,
    threatLevel: 'Low',
  },
  {
    id: 'arbiters_gate',
    name: "Arbiter's Gate",
    region: 'Ruined Cathedral Approach',
    x: 2980,
    y: 440,
    threatLevel: 'High',
  },
];

export interface PlayerSaveData {
  souls: number;
  level: number;
  vigor: number;
  endurance: number;
  strength: number;
  mind: number;
  estusCount: number;
  estusMax: number;
  estusLevel: number;
  attunedSpell: SpellId;
  bonfireId: BonfireId;
  litBonfires: BonfireId[];
  shortcutUnlocked: boolean;
  bossDefeated: boolean;
  soulCacheClaimed: boolean;
  hasDroppedSouls: boolean;
  droppedSoulsAmount: number;
  droppedSoulsX: number;
  droppedSoulsY: number;
  deaths: number;
}

export const DEFAULT_SAVE_DATA: PlayerSaveData = {
  souls: 0,
  level: 1,
  vigor: 10,
  endurance: 10,
  strength: 10,
  mind: 10,
  estusCount: 3,
  estusMax: 3,
  estusLevel: 0,
  attunedSpell: 'cinder_bolt',
  bonfireId: 'bridge_overlook',
  litBonfires: [],
  shortcutUnlocked: false,
  bossDefeated: false,
  soulCacheClaimed: false,
  hasDroppedSouls: false,
  droppedSoulsAmount: 0,
  droppedSoulsX: 0,
  droppedSoulsY: 0,
  deaths: 0,
};

export interface InteractPrompt {
  kind: InteractTargetKind;
  label: string;
  targetId?: string;
}

export interface HudSnapshot {
  hp: number;
  maxHp: number;
  hpGhost: number;
  stamina: number;
  maxStamina: number;
  mana: number;
  maxMana: number;
  souls: number;
  estusCount: number;
  estusMax: number;
  attunedSpell: SpellId;
  wardActive: boolean;
  burnBuildup: number;
  isBurned: boolean;
  staminaExhausted: boolean;
  shieldState: 'IDLE' | 'PARRY' | 'BLOCK';
  parryReadyHint: boolean;
  riposteAvailable: boolean;
  interactPrompt: InteractPrompt | null;
  activeBanner: { text: string; tone: 'death' | 'bonfire' | 'victory' | 'shortcut' } | null;
  bossActive: boolean;
  bossName: string;
  bossHp: number;
  bossMaxHp: number;
  bossHpGhost: number;
  bossStagger: number;
  bossMaxStagger: number;
  bossStaggered: boolean;
  bossPhase: 1 | 2;
  regionName: string;
  saveData: PlayerSaveData;
  canFastTravel: boolean;
}

export interface Platform {
  x: number;
  y: number;
  w: number;
  h: number;
  oneWay?: boolean;
  style: 'bridge' | 'ledge' | 'balcony' | 'cathedral';
}

export interface InputState {
  moveX: number; // -1..1
  moveY: number; // -1..1
  jumpHeld: boolean;
  shieldHeld: boolean;
}

export interface CombatText {
  x: number;
  y: number;
  vy: number;
  text: string;
  subtext?: string;
  color: string;
  size: number;
  life: number;
  maxLife: number;
}

export interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  color: string;
  alpha: number;
  life: number;
  maxLife: number;
  gravity: number;
  glow?: boolean;
}

export interface SlashArc {
  x: number;
  y: number;
  facing: 1 | -1;
  radius: number;
  startAngle: number;
  endAngle: number;
  color: string;
  glowColor: string;
  width: number;
  life: number;
  maxLife: number;
}

export interface Projectile {
  id: number;
  owner: 'player' | 'enemy';
  kind: 'bolt' | 'cinder_bolt' | 'ember_wave' | 'boss_wave';
  x: number;
  y: number;
  vx: number;
  vy: number;
  radius: number;
  damage: number;
  poiseDamage: number;
  life: number;
  maxLife: number;
  parried?: boolean;
  burn?: number;
}

export type EnemyKind = 'footman' | 'crossbowman' | 'hound' | 'boss';

export type EnemyState =
  | 'IDLE'
  | 'PATROL'
  | 'CHASE'
  | 'RETREAT'
  | 'WINDUP'
  | 'ATTACK'
  | 'RECOVER'
  | 'STAGGERED'
  | 'HURT'
  | 'DEAD';

export interface EnemyEntity {
  id: number;
  kind: EnemyKind;
  name: string;
  x: number;
  y: number;
  spawnX: number;
  spawnY: number;
  vx: number;
  vy: number;
  w: number;
  h: number;
  facing: 1 | -1;
  hp: number;
  maxHp: number;
  hpGhost: number;
  poise: number;
  maxPoise: number;
  staggerTimer: number;
  soulsReward: number;
  state: EnemyState;
  stateTimer: number;
  attackCooldown: number;
  attackKind: 'thrust' | 'shoot' | 'leap' | 'heavy_slash' | 'sweep_1' | 'sweep_2' | 'jump_slam' | 'ember_burst';
  parryableWindow: boolean;
  hitPlayerThisSwing: boolean;
  flashTimer: number;
  animTime: number;
  phase: 1 | 2;
  grounded: boolean;
  leapt?: boolean;
  patrolMinX: number;
  patrolMaxX: number;
}
