export type BonfireId = 'bridge_overlook' | 'crossroads_chapel' | 'arbiters_gate';

export type SpellId = 'cinder_bolt' | 'ashen_ward' | 'ember_wave';

export type WeaponId = 'ashen_sword' | 'warden_claymore' | 'belfry_halberd';

export type TalismanId = 'ember_ring' | 'bell_seal' | 'iron_talisman' | 'ashen_fang';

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
    manaCost: 45,
    summary: 'Запускает пронзающее копьё раскалённого угля через весь мост.',
  },
  ashen_ward: {
    id: 'ashen_ward',
    name: 'Пепельный покров',
    manaCost: 55,
    summary: 'Окутывает ореолом пепла, полностью поглощая следующий удар и возвращая выносливость.',
  },
  ember_wave: {
    id: 'ember_wave',
    name: 'Волна углей',
    manaCost: 65,
    summary: 'Выпускает катящуюся огненную волну, сильно заполняющую шкалу оглушения.',
  },
};

export interface WeaponDefinition {
  id: WeaponId;
  name: string;
  summary: string;
  unlockHint: string;
  dmgMul: number;
  poiseMul: number;
  reachAdd: number;
  staminaMul: number;
  speedMul: number;
  arcColor: string;
  glowColor: string;
  widthAdd: number;
}

export const WEAPON_DEFS: Record<WeaponId, WeaponDefinition> = {
  ashen_sword: {
    id: 'ashen_sword',
    name: 'Пепельный меч',
    summary: 'Сбалансированный рыцарский клинок. Быстрые выпады и уверенная стойкость.',
    unlockHint: 'Доступно сразу',
    dmgMul: 1.0,
    poiseMul: 1.0,
    reachAdd: 0,
    staminaMul: 1.0,
    speedMul: 1.0,
    arcColor: '#e2ecf8',
    glowColor: '#93c5fd',
    widthAdd: 0,
  },
  warden_claymore: {
    id: 'warden_claymore',
    name: 'Клеймор Стража',
    summary: 'Тяжёлый двуручник: широкий раскол, высокий урон и оглушение ценой скорости.',
    unlockHint: 'Тайник цистерны (склеп)',
    dmgMul: 1.32,
    poiseMul: 1.48,
    reachAdd: 24,
    staminaMul: 1.24,
    speedMul: 0.84,
    arcColor: '#fef3c7',
    glowColor: '#f59e0b',
    widthAdd: 6,
  },
  belfry_halberd: {
    id: 'belfry_halberd',
    name: 'Алебарда Колокольни',
    summary: 'Длинное древковое оружие. Максимальная дальность и пробивание щитов.',
    unlockHint: 'Балкон реликвии (Колокольня)',
    dmgMul: 1.14,
    poiseMul: 1.18,
    reachAdd: 42,
    staminaMul: 1.08,
    speedMul: 0.96,
    arcColor: '#e0f2fe',
    glowColor: '#38bdf8',
    widthAdd: 3,
  },
};

export interface TalismanDefinition {
  id: TalismanId;
  name: string;
  summary: string;
  unlockHint: string;
}

export const TALISMAN_DEFS: Record<TalismanId, TalismanDefinition> = {
  ember_ring: {
    id: 'ember_ring',
    name: 'Кольцо Угля',
    summary: '+22% к силе заклинаний и −35% к накоплению ожога.',
    unlockHint: 'Доступно сразу',
  },
  bell_seal: {
    id: 'bell_seal',
    name: 'Печать Колокола',
    summary: '+32% к скорости восстановления выносливости и −22% к цене блока.',
    unlockHint: 'Усыпальница часовни',
  },
  iron_talisman: {
    id: 'iron_talisman',
    name: 'Талисман Железа',
    summary: '−20% к получаемому урону и усиленная защита щита.',
    unlockHint: 'Балкон реликвии (Колокольня)',
  },
  ashen_fang: {
    id: 'ashen_fang',
    name: 'Пепельный Клык',
    summary: '+30% к урону критического удара (рипоста) и +18% к тяжёлым атакам.',
    unlockHint: 'Победа над Арбитром или подход собора',
  },
};

export interface GearState {
  unlockedWeapons: WeaponId[];
  equippedWeapon: WeaponId;
  unlockedTalismans: TalismanId[];
  equippedTalismans: TalismanId[];
}

export const DEFAULT_GEAR_STATE: GearState = {
  unlockedWeapons: ['ashen_sword'],
  equippedWeapon: 'ashen_sword',
  unlockedTalismans: ['ember_ring'],
  equippedTalismans: ['ember_ring'],
};

export interface BonfireConfig {
  id: BonfireId;
  name: string;
  region: string;
  x: number;
  y: number;
  threatLevel: string;
}

export const BONFIRE_SAFE_RADIUS = 165;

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
    x: 8760,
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
  bossTransitioning: boolean;
  bossDying: boolean;
  regionName: string;
  activeZone: ZoneId;
  saveData: PlayerSaveData;
  gear: GearState;
  canFastTravel: boolean;
}

export type ZoneId = 'bridge' | 'crypt' | 'tower' | 'cathedral';

export interface Platform {
  x: number;
  y: number;
  w: number;
  h: number;
  oneWay?: boolean;
  style: 'bridge' | 'ledge' | 'balcony' | 'cathedral' | 'crypt' | 'stair' | 'rampart' | 'arch';
  zone?: ZoneId;
  deck?: 'stone' | 'grate' | 'timber' | 'marble';
  support?: 'arch' | 'corbel' | 'pillar' | 'wall' | 'none';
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
  kind?: 'spark' | 'smoke' | 'shard' | 'wood' | 'ceramic';
  rot?: number;
  vrot?: number;
  bounce?: number;
}

export interface GroundDecal {
  x: number;
  y: number;
  w: number;
  kind: 'scorch' | 'crack';
  life: number;
  maxLife: number;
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

export type ProjectileKind = 'bolt' | 'cinder_bolt' | 'ember_wave' | 'boss_wave' | 'boss_x_wave';
export type BoltVariant = 'iron' | 'volley' | 'retreat';

export interface Projectile {
  id: number;
  owner: 'player' | 'enemy';
  kind: ProjectileKind;
  variant?: BoltVariant;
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
    | 'ember_burst'
    | 'cross_slash'
    | 'whirlwind_dash'
    | 'double_jump_slam'
    | 'phase_roar';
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
