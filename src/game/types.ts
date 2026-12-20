export type BonfireId = 'bridge_overlook' | 'crossroads_chapel' | 'arbiters_gate';

export type SpellId = 'cinder_bolt' | 'ashen_ward' | 'ember_wave';

export type GameScreen = 'TITLE' | 'PLAYING' | 'BONFIRE' | 'INVENTORY' | 'DEAD' | 'VICTORY';

export type InteractTargetKind =
  | 'BONFIRE_LIGHT'
  | 'BONFIRE_REST'
  | 'LEVER'
  | 'LOWER_LEVER'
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
    name: 'Пепельный болт',
    manaCost: 24,
    summary: 'Запускает пронзающее копьё раскалённого угля через весь мост.',
  },
  ashen_ward: {
    id: 'ashen_ward',
    name: 'Пепельный покров',
    manaCost: 30,
    summary: 'Окутывает ореолом пепла, полностью поглощая следующий удар и возвращая выносливость.',
  },
  ember_wave: {
    id: 'ember_wave',
    name: 'Волна углей',
    manaCost: 36,
    summary: 'Выпускает катящуюся огненную волну, сильно заполняющую шкалу оглушения.',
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
    name: 'У края моста',
    region: 'Западный форпост',
    x: 310,
    y: 440,
    threatLevel: 'Низкая',
  },
  {
    id: 'crossroads_chapel',
    name: 'Часовня перекрёстка',
    region: 'Расколотый акведук',
    x: 3580,
    y: 440,
    threatLevel: 'Средняя',
  },
  {
    id: 'arbiters_gate',
    name: 'Врата Арбитра',
    region: 'Преддверие собора',
    x: 6560,
    y: 440,
    threatLevel: 'Высокая',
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
  style: 'bridge' | 'ledge' | 'balcony' | 'cathedral' | 'crypt' | 'stair' | 'rampart' | 'arch';
}

export interface InputState {
  moveX: number;
  moveY: number;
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
  kind?: 'spark' | 'smoke' | 'shard';
  rot?: number;
  vrot?: number;
}

export interface ShockwaveRing {
  x: number;
  y: number;
  radius: number;
  maxRadius: number;
  color: string;
  lineWidth: number;
  life: number;
  maxLife: number;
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
  kind?: 'light' | 'heavy' | 'parry' | 'boss' | 'riposte' | 'thrust';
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
  attackKind:
    | 'thrust'
    | 'cleave'
    | 'sweep'
    | 'guard'
    | 'shoot'
    | 'volley'
    | 'retreat_shot'
    | 'leap'
    | 'pounce'
    | 'frenzy'
    | 'heavy_slash'
    | 'delayed_slam'
    | 'feint_lunge'
    | 'spin_combo'
    | 'sweep_1'
    | 'sweep_2'
    | 'jump_slam'
    | 'ember_burst';
  parryableWindow: boolean;
  hitPlayerThisSwing: boolean;
  flashTimer: number;
  animTime: number;
  phase: 1 | 2;
  grounded: boolean;
  leapt?: boolean;
  hurtTimer?: number;
  hurtDir?: 1 | -1;
  windupDuration?: number;
  feintStage?: 0 | 1 | 2;
  comboStep?: number;
  guardTimer?: number;
  patrolMinX: number;
  patrolMaxX: number;
}
