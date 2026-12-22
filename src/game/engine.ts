import { sound } from './audio';
import {
  drawBossSprite,
  drawCrossbowmanSprite,
  drawFootmanSprite,
  drawHoundSprite,
  drawPlayerSprite,
  drawSpriteFrame,
} from './animator';
import { createEmptySpriteBank, loadGameAssets, type GameAssets } from './sprites';
import {
  BONFIRE_SAFE_RADIUS,
  BONFIRES,
  DEFAULT_GEAR_STATE,
  DEFAULT_SAVE_DATA,
  SPELL_DEFS,
  TALISMAN_DEFS,
  WEAPON_DEFS,
  type BonfireId,
  type CombatText,
  type EnemyEntity,
  type EnemyState,
  type GameScreen,
  type GearState,
  type GroundDecal,
  type HudSnapshot,
  type InputState,
  type InteractPrompt,
  type Particle,
  type PlayerSaveData,
  type Projectile,
  type ShockwaveRing,
  type SlashArc,
  type SpellId,
  type TalismanId,
  type WeaponId,
  type ZoneId,
} from './types';
import {
  ARCH_DECO_PROPS,
  BANNER_PROPS,
  BONUS_CACHES,
  BOSS_ARENA_MAX_X,
  BOSS_ARENA_MIN_X,
  CATHEDRAL_WINDOWS_XS,
  CELLAR_FLOOR_Y,
  CELLAR_MAX_X,
  CELLAR_MIN_X,
  CHAIN_PROPS,
  COURTYARD_END_X,
  createInitialEnemies,
  CRYPT_FLOOR_Y,
  CRYPT_MAX_X,
  CRYPT_MIN_X,
  FOG_GATE_X,
  GARGOYLE_PROPS,
  GROUND_Y,
  HANGING_BELLS,
  HANGING_ROOT_PROPS,
  LANTERNS,
  LOWER_SHORTCUT_GATE_TOP_Y,
  LOWER_SHORTCUT_GATE_X,
  LOWER_SHORTCUT_LEVER_X,
  LOWER_SHORTCUT_LEVER_Y,
  PILASTER_PROPS,
  PIT_DEATH_Y,
  PIT_GAPS,
  PLATFORMS,
  RUBBLE_DECO_PROPS,
  SARCOPHAGUS_PROPS,
  SHORTCUT_GATE_TOP_Y,
  SHORTCUT_GATE_X,
  SHORTCUT_LEVER_X,
  SHORTCUT_LEVER_Y,
  SOUL_CACHE_POS,
  STAIR_DECO_PROPS,
  STORY_PROPS,
  WALL_SCONCE_PROPS,
  WORLD_WIDTH,
} from './world';

const LOWER_SHORTCUT_KEY = 'ashlit_bridge_lower_shortcut_v1';
const BONUS_CACHES_KEY = 'ashlit_bonus_caches_v1';
const GEAR_STORAGE_KEY = 'ashlit_gear_v1';

const GRAVITY = 1680;
const PLAYER_W = 48;
const PLAYER_H = 88;
const PARRY_TAP_MS = 195;
const PARRY_ACTIVE_SEC = 0.28;
const ROLL_DURATION_SEC = 0.82;
const ROLL_IFRAMES_SEC = 0.42;
const ROLL_SPEED = 305;
const BASE_MOVE_SPEED = 162;
const JUMP_VELOCITY = -560;

export function getLevelUpCost(level: number): number {
  return Math.round(250 + (level - 1) * 185 + Math.pow(level - 1, 1.35) * 45);
}

export function getEstusUpgradeCost(estusLevel: number): number {
  return 420 + estusLevel * 380;
}

export function getMaxHp(vigor: number): number {
  return Math.round(140 + (vigor - 10) * 26);
}

export function getMaxStamina(endurance: number): number {
  return Math.round(100 + (endurance - 10) * 14);
}

export function getMaxMana(mind: number): number {
  return Math.round(80 + (mind - 10) * 16);
}

export function getWeaponDamage(strength: number): number {
  return Math.round(38 + (strength - 10) * 5.2);
}

export function getEstusHealAmount(estusLevel: number, maxHp: number): number {
  return Math.round(maxHp * (0.48 + estusLevel * 0.08));
}

export interface EngineCallbacks {
  onHudUpdate: (snapshot: HudSnapshot) => void;
  onScreenChange: (screen: GameScreen) => void;
  onSaveRequested: (save: PlayerSaveData) => void;
}

export class AshlitGameEngine {
  private canvas: HTMLCanvasElement;
  private ctx: CanvasRenderingContext2D;
  private callbacks: EngineCallbacks;
  private assets: GameAssets = {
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

  private rafId = 0;
  private lastTs = 0;
  private hudEmitTimer = 0;
  private time = 0;
  private running = false;

  private screen: GameScreen = 'TITLE';

  // Camera & Souls impact juice
  private camX = 0;
  private camY = 0;
  private camZoom = 1;
  private targetZoom = 1;
  private shakeTimer = 0;
  private shakeMag = 0;
  private kickX = 0;
  private kickY = 0;
  private hitstopTimer = 0;
  private bannerTimer = 0;
  private activeBanner: HudSnapshot['activeBanner'] = null;
  private crimsonFlash = 0;
  private parryFlash = 0;
  private parryBurstX = 0;
  private parryBurstY = 0;
  private parryBurstLife = 0;
  private gateOpenAnim = 0;
  private lowerShortcutUnlocked = false;
  private lowerGateOpenAnim = 0;
  private claimedBonusCaches = new Set<string>();
  private gear: GearState = {
    unlockedWeapons: [...DEFAULT_GEAR_STATE.unlockedWeapons],
    equippedWeapon: DEFAULT_GEAR_STATE.equippedWeapon,
    unlockedTalismans: [...DEFAULT_GEAR_STATE.unlockedTalismans],
    equippedTalismans: [...DEFAULT_GEAR_STATE.equippedTalismans],
  };
  private gateCutscene: {
    targetX: number;
    targetY: number;
    timer: number;
    duration: number;
    isBlue: boolean;
    bellPlayed: boolean;
  } | null = null;
  private stoneSparkCooldown = 0;

  private save: PlayerSaveData = { ...DEFAULT_SAVE_DATA, litBonfires: [] };

  // Input + action buffer for weighty yet responsive Souls combat
  private input: InputState = { moveX: 0, moveY: 0, jumpHeld: false, shieldHeld: false };
  private bufferedAction: 'LIGHT' | 'HEAVY' | 'ROLL' | 'PARRY' | null = null;
  private bufferTimer = 0;
  private shieldDownTime = 0;
  private shieldTapPending = false;
  private jumpBufferTimer = 0;
  private coyoteTimer = 0;
  private dropThroughTimer = 0;

  // Player state
  private px = 220;
  private py = GROUND_Y;
  private pvx = 0;
  private pvy = 0;
  private pFacing: 1 | -1 = 1;
  private pGrounded = true;
  private wasGrounded = true;
  private landSquash = 1;
  private landPauseTimer = 0;
  private pHp = 140;
  private pHpGhost = 140;
  private pStamina = 100;
  private pMana = 80;
  private staminaRegenDelay = 0;
  private staminaExhausted = false;
  private wardActive = false;
  private burnBuildup = 0;
  private burnTimer = 0;
  private burnTick = 0;
  private footstepTimer = 0;
  private invulnTimer = 0;
  private hurtTimer = 0;

  private action:
    | 'IDLE'
    | 'LIGHT_1'
    | 'LIGHT_2'
    | 'LIGHT_3'
    | 'HEAVY'
    | 'RIPOSTE'
    | 'ROLL'
    | 'PARRY'
    | 'BLOCK'
    | 'HEAL'
    | 'CAST'
    | 'DEAD' = 'IDLE';
  private actionTimer = 0;
  private actionDuration = 0;
  private actionHitIds = new Set<number>();
  private comboWindow = 0;
  private nextComboStep: 1 | 2 | 3 = 1;
  private rollDir: 1 | -1 = 1;
  private parryWindowTimer = 0;
  private healApplied = false;
  private castApplied = false;
  private actionArcSpawned = false;

  // Fading hand-drawn death corpses & critical burst VFX sprites
  private deadCorpses: {
    kind: EnemyEntity['kind'];
    x: number;
    y: number;
    facing: 1 | -1;
    phase: 1 | 2;
    life: number;
    maxLife: number;
  }[] = [];
  private critBursts: { x: number; y: number; life: number; maxLife: number; scale: number }[] = [];
  private volcanoErupts: { x: number; y: number; life: number; maxLife: number; scale: number }[] = [];
  private bossPillars: { x: number; y: number; life: number; maxLife: number }[] = [];
  private bossTransition: {
    bossId: number;
    timer: number;
    duration: number;
    stage: 'kneel' | 'ignite' | 'roar' | 'settle';
    pillarSpawned: boolean;
    ignited: boolean;
    roared: boolean;
  } | null = null;
  private bossDeath: {
    bossId: number;
    timer: number;
    duration: number;
    stage: 'kneel' | 'extinguish' | 'collapse';
    bellPlayed: boolean;
    collapsed: boolean;
    bannerShown: boolean;
  } | null = null;
  private bossStepTimer = 0;
  private groundDecals: GroundDecal[] = [];
  private destructibles: {
    id: number;
    x: number;
    y: number;
    key: 'propBarrels' | 'propCrates' | 'propUrns';
    h: number;
    flip: boolean;
    kind: 'wood' | 'urn';
    broken: boolean;
  }[] = [];

  // World entities & FX
  private enemies: EnemyEntity[] = [];
  private projectiles: Projectile[] = [];
  private particles: Particle[] = [];
  private shockwaves: ShockwaveRing[] = [];
  private ambientEmbers: { x: number; y: number; vx: number; vy: number; r: number; a: number }[] = [];
  private mistBands: { x: number; y: number; w: number; h: number; spd: number; a: number }[] = [];
  private slashArcs: SlashArc[] = [];
  private combatTexts: CombatText[] = [];
  private nextProjectileId = 1;

  // Boss fight state
  private bossActive = false;
  private fogSealed = false;

  private viewW = 960;
  private viewH = 540;

  constructor(canvas: HTMLCanvasElement, callbacks: EngineCallbacks) {
    this.canvas = canvas;
    const context = canvas.getContext('2d');
    if (!context) throw new Error('Could not acquire 2D context');
    this.ctx = context;
    this.callbacks = callbacks;

    for (let i = 0; i < 54; i++) {
      this.ambientEmbers.push({
        x: Math.random() * 1400,
        y: Math.random() * 720,
        vx: -20 - Math.random() * 34,
        vy: -14 - Math.random() * 28,
        r: 1 + Math.random() * 2.4,
        a: 0.25 + Math.random() * 0.6,
      });
    }

    for (let i = 0; i < 14; i++) {
      this.mistBands.push({
        x: Math.random() * WORLD_WIDTH,
        y: GROUND_Y - 35 + Math.random() * 130,
        w: 280 + Math.random() * 340,
        h: 55 + Math.random() * 65,
        spd: 14 + Math.random() * 22,
        a: 0.08 + Math.random() * 0.12,
      });
    }

    try {
      this.lowerShortcutUnlocked = window.localStorage.getItem(LOWER_SHORTCUT_KEY) === '1';
      const rawCaches = window.localStorage.getItem(BONUS_CACHES_KEY);
      if (rawCaches) {
        const parsed = JSON.parse(rawCaches);
        if (Array.isArray(parsed)) {
          this.claimedBonusCaches = new Set(parsed.filter((v): v is string => typeof v === 'string'));
        }
      }
      const rawGear = window.localStorage.getItem(GEAR_STORAGE_KEY);
      if (rawGear) {
        const pg = JSON.parse(rawGear) as Partial<GearState>;
        const uw = Array.isArray(pg.unlockedWeapons)
          ? pg.unlockedWeapons.filter((w): w is WeaponId => w in WEAPON_DEFS)
          : [];
        const ut = Array.isArray(pg.unlockedTalismans)
          ? pg.unlockedTalismans.filter((t): t is TalismanId => t in TALISMAN_DEFS)
          : [];
        if (!uw.includes('ashen_sword')) uw.unshift('ashen_sword');
        if (!ut.includes('ember_ring')) ut.unshift('ember_ring');
        this.gear = {
          unlockedWeapons: Array.from(new Set(uw)),
          equippedWeapon:
            pg.equippedWeapon && uw.includes(pg.equippedWeapon) ? pg.equippedWeapon : 'ashen_sword',
          unlockedTalismans: Array.from(new Set(ut)),
          equippedTalismans: Array.isArray(pg.equippedTalismans)
            ? pg.equippedTalismans.filter((t): t is TalismanId => ut.includes(t)).slice(0, 2)
            : ['ember_ring'],
        };
      }
    } catch {
      this.lowerShortcutUnlocked = false;
      this.claimedBonusCaches = new Set();
    }
    this.lowerGateOpenAnim = this.lowerShortcutUnlocked ? 1 : 0;
    this.resetDestructibles();

    this.applySaveData(this.save, true);
    void loadGameAssets(this.ctx).then((loaded) => {
      this.assets = loaded;
    });
    this.handleResize();
  }

  public startLoop(): void {
    if (this.running) return;
    this.running = true;
    this.lastTs = performance.now();
    const tick = (ts: number) => {
      if (!this.running) return;
      const dt = Math.min(0.05, Math.max(0.001, (ts - this.lastTs) / 1000));
      this.lastTs = ts;
      this.update(dt);
      this.render();
      this.rafId = requestAnimationFrame(tick);
    };
    this.rafId = requestAnimationFrame(tick);
  }

  public stopLoop(): void {
    this.running = false;
    cancelAnimationFrame(this.rafId);
  }

  private computeViewScale(w: number, h: number): number {
    // On compact mobile landscape screens (e.g. iPhone ~390px tall), zoom ~35% closer so combat & sprites read large
    if (h <= 540) {
      return Math.max(0.88, Math.min(1.38, Math.min((h / 565) * 1.36, w / 720)));
    }
    return Math.max(0.72, Math.min(1.38, Math.min(h / 565, w / 920)));
  }

  private computeVerticalFocusRatio(h: number): number {
    // Lift the battle lane slightly higher on compact phones so it sits clearly above bottom touch buttons
    return h <= 540 ? 0.49 : 0.58;
  }

  private syncMusicMood(): void {
    if (this.screen === 'DEAD' || this.screen === 'VICTORY' || this.bossDeath) {
      sound.setMusicMood('silent');
      return;
    }
    if (this.bossActive) {
      const boss = this.enemies.find((e) => e.kind === 'boss');
      if (boss && boss.hp > 0) {
        sound.setMusicMood(boss.phase === 2 || this.bossTransition ? 'boss_p2' : 'boss_p1');
        return;
      }
      if (this.bossTransition) {
        sound.setMusicMood('boss_p2');
        return;
      }
    }
    sound.setMusicMood('explore');
  }

  public handleResize(): void {
    const parent = this.canvas.parentElement;
    const rect = parent ? parent.getBoundingClientRect() : this.canvas.getBoundingClientRect();
    const vv = window.visualViewport;
    const w = Math.max(1, Math.round(rect.width || vv?.width || window.innerWidth));
    const h = Math.max(1, Math.round(rect.height || vv?.height || window.innerHeight));
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    // Explicitly lock CSS size to backing buffer aspect ratio so iOS Safari never stretches the canvas
    this.canvas.style.width = `${w}px`;
    this.canvas.style.height = `${h}px`;
    this.canvas.width = Math.max(1, Math.round(w * dpr));
    this.canvas.height = Math.max(1, Math.round(h * dpr));
    this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    this.viewW = w;
    this.viewH = h;
  }

  public applySaveData(data: PlayerSaveData, respawnAtBonfire: boolean): void {
    this.save = {
      ...DEFAULT_SAVE_DATA,
      ...data,
      litBonfires: [...(data.litBonfires ?? [])],
    };
    this.gateOpenAnim = this.save.shortcutUnlocked ? 1 : 0;
    if (respawnAtBonfire) this.respawnPlayerAtBonfire(false);
    this.emitHud();
  }

  public setScreen(screen: GameScreen): void {
    this.screen = screen;
    if (screen !== 'PLAYING') {
      this.input.moveX = 0;
      this.input.shieldHeld = false;
    }
    this.callbacks.onScreenChange(screen);
    this.emitHud();
  }

  public startGame(): void {
    sound.unlock();
    this.setScreen('PLAYING');
    if (this.save.litBonfires.length === 0) {
      this.spawnBanner('ПЕПЕЛЬНЫЙ ГОТИЧЕСКИЙ МОСТ', 'bonfire', 2.4);
    }
  }

  public triggerNgPlusBossReset(): void {
    this.save = { ...this.save, bossDefeated: false };
    this.bossActive = false;
    this.fogSealed = false;
    this.respawnPlayerAtBonfire(false);
    this.callbacks.onSaveRequested(this.cloneSave());
    this.setScreen('PLAYING');
    this.spawnBanner('АРБИТР ВОССТАЁТ ВНОВЬ', 'death', 2.4);
  }

  public resetGameProgress(): void {
    this.save = { ...DEFAULT_SAVE_DATA, litBonfires: [] };
    this.gateOpenAnim = 0;
    this.lowerShortcutUnlocked = false;
    this.lowerGateOpenAnim = 0;
    this.claimedBonusCaches.clear();
    this.gear = {
      unlockedWeapons: ['ashen_sword'],
      equippedWeapon: 'ashen_sword',
      unlockedTalismans: ['ember_ring'],
      equippedTalismans: ['ember_ring'],
    };
    this.gateCutscene = null;
    this.bossTransition = null;
    this.bossDeath = null;
    this.bossPillars = [];
    try {
      window.localStorage.removeItem(LOWER_SHORTCUT_KEY);
      window.localStorage.removeItem(BONUS_CACHES_KEY);
      window.localStorage.removeItem(GEAR_STORAGE_KEY);
    } catch {
      // ignore storage errors
    }
    this.bossActive = false;
    this.fogSealed = false;
    this.hitstopTimer = 0;
    this.shakeTimer = 0;
    this.shakeMag = 0;
    this.kickX = 0;
    this.kickY = 0;
    this.crimsonFlash = 0;
    this.parryFlash = 0;
    this.parryBurstLife = 0;
    this.comboWindow = 0;
    this.nextComboStep = 1;
    this.bufferedAction = null;
    this.bufferTimer = 0;
    this.landPauseTimer = 0;
    this.enemies = createInitialEnemies(true);
    this.projectiles = [];
    this.particles = [];
    this.shockwaves = [];
    this.slashArcs = [];
    this.combatTexts = [];
    this.deadCorpses = [];
    this.critBursts = [];
    this.volcanoErupts = [];
    this.groundDecals = [];
    this.resetDestructibles();
    this.respawnPlayerAtBonfire(true);
    this.callbacks.onSaveRequested(this.cloneSave());
    this.setScreen('PLAYING');
    this.spawnBanner('ПЕПЕЛЬНЫЙ ГОТИЧЕСКИЙ МОСТ', 'bonfire', 2.6);
  }

  public setMoveInput(x: number, y = 0): void {
    this.input.moveX = Math.max(-1, Math.min(1, x));
    this.input.moveY = Math.max(-1, Math.min(1, y));
  }

  private queueAction(act: 'LIGHT' | 'HEAVY' | 'ROLL' | 'PARRY'): void {
    this.bufferedAction = act;
    this.bufferTimer = 0.16;
  }

  public pressJump(): void {
    sound.unlock();
    if (this.screen !== 'PLAYING' || this.action === 'DEAD') return;
    if (this.gateCutscene && this.gateCutscene.timer > 0.45) {
      this.gateCutscene = null;
      return;
    }
    if (this.input.moveY > 0.65 && this.pGrounded) {
      this.dropThroughTimer = 0.25;
      this.pGrounded = false;
      this.py += 4;
      this.pvy = 85;
      return;
    }
    this.input.jumpHeld = true;
    this.jumpBufferTimer = 0.15;
  }

  public releaseJump(): void {
    this.input.jumpHeld = false;
    if (this.pvy < -215) this.pvy *= 0.56;
  }

  public pressLightAttack(): void {
    sound.unlock();
    if (this.screen !== 'PLAYING' || this.action === 'DEAD') return;
    if (!this.tryLightAttack()) this.queueAction('LIGHT');
  }

  private tryLightAttack(): boolean {
    if (this.action === 'ROLL' || this.action === 'HEAL' || this.action === 'RIPOSTE') return false;
    const riposteTarget = this.findRiposteTarget();
    if (riposteTarget && this.pGrounded) {
      this.startRiposte(riposteTarget);
      return true;
    }
    if (this.action === 'LIGHT_1' || this.action === 'LIGHT_2' || this.action === 'LIGHT_3') {
      if (this.actionTimer < this.actionDuration * 0.56) return false;
    } else if (this.action === 'HEAVY' || this.action === 'CAST' || this.action === 'PARRY') {
      return false;
    }
    const wDef = WEAPON_DEFS[this.gear.equippedWeapon];
    if (!this.spendStamina(Math.round(20 * wDef.staminaMul))) return false;

    const step: 1 | 2 | 3 = this.comboWindow > 0 ? this.nextComboStep : 1;
    this.action = step === 1 ? 'LIGHT_1' : step === 2 ? 'LIGHT_2' : 'LIGHT_3';
    this.actionTimer = 0;
    this.actionDuration = (step === 3 ? 0.84 : 0.68) / wDef.speedMul;
    this.actionHitIds.clear();
    this.actionArcSpawned = false;
    this.comboWindow = 1.08;
    this.nextComboStep = step === 1 ? 2 : step === 2 ? 3 : 1;
    if (Math.abs(this.input.moveX) > 0.2) this.pFacing = this.input.moveX > 0 ? 1 : -1;
    this.pvx = this.pFacing * (step === 3 ? 140 : 86);
    return true;
  }

  public pressHeavyAttack(): void {
    sound.unlock();
    if (this.screen !== 'PLAYING' || this.action === 'DEAD') return;
    if (!this.tryHeavyAttack()) this.queueAction('HEAVY');
  }

  private tryHeavyAttack(): boolean {
    if (this.action !== 'IDLE' && this.action !== 'BLOCK') return false;
    const riposteTarget = this.findRiposteTarget();
    if (riposteTarget && this.pGrounded) {
      this.startRiposte(riposteTarget);
      return true;
    }
    const wDef = WEAPON_DEFS[this.gear.equippedWeapon];
    if (!this.spendStamina(Math.round(38 * wDef.staminaMul))) return false;

    this.action = 'HEAVY';
    this.actionTimer = 0;
    this.actionDuration = 1.28 / wDef.speedMul;
    this.actionHitIds.clear();
    this.actionArcSpawned = false;
    if (Math.abs(this.input.moveX) > 0.2) this.pFacing = this.input.moveX > 0 ? 1 : -1;
    this.pvx = this.pFacing * 152;
    return true;
  }

  public pressRoll(): void {
    sound.unlock();
    if (this.screen !== 'PLAYING' || this.action === 'DEAD') return;
    if (!this.tryRoll()) this.queueAction('ROLL');
  }

  private tryRoll(): boolean {
    if (this.action === 'ROLL' || this.action === 'RIPOSTE') return false;
    if (!this.spendStamina(26)) return false;

    this.action = 'ROLL';
    this.actionTimer = 0;
    this.actionDuration = ROLL_DURATION_SEC;
    this.invulnTimer = Math.max(this.invulnTimer, ROLL_IFRAMES_SEC);
    this.rollDir = Math.abs(this.input.moveX) > 0.15 ? (this.input.moveX > 0 ? 1 : -1) : this.pFacing;
    this.pFacing = this.rollDir;
    this.staminaRegenDelay = 0.58;
    sound.playRoll();
    this.spawnDustBurst(this.px, this.py, 10, '#b5ac9d');
    return true;
  }

  public pressShield(): void {
    sound.unlock();
    if (this.screen !== 'PLAYING' || this.action === 'DEAD') return;
    if (this.input.shieldHeld) return;
    this.input.shieldHeld = true;
    this.shieldDownTime = performance.now();
    // Wait briefly to distinguish short tap (parry on release) from hold (raise shield without wasting parry stamina)
    this.shieldTapPending = true;
  }

  private tryParry(): boolean {
    if (this.action !== 'IDLE' || this.staminaExhausted || this.pStamina < 10) return false;
    this.spendStamina(12);
    this.action = 'PARRY';
    this.actionTimer = 0;
    this.actionDuration = 0.44;
    this.parryWindowTimer = PARRY_ACTIVE_SEC;
    sound.playParryRaise();
    this.slashArcs.push({
      x: this.px + this.pFacing * 28,
      y: this.py - 48,
      facing: this.pFacing,
      radius: 42,
      startAngle: -1.08,
      endAngle: 1.08,
      color: '#e0f2fe',
      glowColor: '#60a5fa',
      width: 6,
      life: 0,
      maxLife: 0.28,
      kind: 'parry',
    });
    return true;
  }

  public releaseShield(): void {
    const heldMs = performance.now() - this.shieldDownTime;
    const wasPendingTap = this.shieldTapPending;
    this.input.shieldHeld = false;
    this.shieldTapPending = false;
    if (this.action === 'BLOCK') this.action = 'IDLE';
    if (wasPendingTap && heldMs < PARRY_TAP_MS && this.screen === 'PLAYING' && this.action !== 'DEAD') {
      if (!this.tryParry()) this.queueAction('PARRY');
    }
  }

  public pressEstus(): void {
    sound.unlock();
    if (this.screen !== 'PLAYING' || this.action === 'DEAD') return;
    if (this.action !== 'IDLE' && this.action !== 'BLOCK') return;
    if (this.save.estusCount <= 0) {
      this.spawnText(this.px, this.py - 104, 'Пусто', '#9ca3af', 15);
      return;
    }
    const maxHp = getMaxHp(this.save.vigor);
    if (this.pHp >= maxHp) return;
    this.action = 'HEAL';
    this.actionTimer = 0;
    this.actionDuration = 0.88;
    this.healApplied = false;
    this.pvx *= 0.2;
  }

  public pressSpell(): void {
    sound.unlock();
    if (this.screen !== 'PLAYING' || this.action === 'DEAD') return;
    if (this.action !== 'IDLE' && this.action !== 'BLOCK') return;
    const def = SPELL_DEFS[this.save.attunedSpell];
    if (this.pMana < def.manaCost) {
      this.spawnText(this.px, this.py - 104, 'Нет маны', '#60a5fa', 15);
      return;
    }
    this.action = 'CAST';
    this.actionTimer = 0;
    this.actionDuration = 0.64;
    this.castApplied = false;
    this.pvx *= 0.2;
    sound.playSpellCast();
  }

  public pressInteract(): void {
    sound.unlock();
    if (this.screen !== 'PLAYING' || this.action === 'DEAD') return;
    if (this.gateCutscene && this.gateCutscene.timer > 0.45) {
      this.gateCutscene = null;
      return;
    }
    const prompt = this.getInteractPrompt();
    if (!prompt) return;

    if (prompt.kind === 'BONFIRE_LIGHT' && prompt.targetId) {
      const bfId = prompt.targetId as BonfireId;
      if (!this.save.litBonfires.includes(bfId)) {
        this.save.litBonfires = [...this.save.litBonfires, bfId];
      }
      this.save.bonfireId = bfId;
      this.restAtBonfire(bfId, true);
      sound.playBonfireLit();
      this.spawnBanner('КОСТЁР ЗАЖЖЁН', 'bonfire', 2.7);
      this.spawnShockwave(this.px + 20, this.py - 28, 160, '#fbbf24', 5);
      this.spawnBurst(this.px + 20, this.py - 30, 34, '#fbbf24', true);
      this.callbacks.onSaveRequested(this.cloneSave());
      return;
    }

    if (prompt.kind === 'BONFIRE_REST' && prompt.targetId) {
      const bfId = prompt.targetId as BonfireId;
      this.restAtBonfire(bfId, false);
      this.callbacks.onSaveRequested(this.cloneSave());
      this.setScreen('BONFIRE');
      return;
    }

    if (prompt.kind === 'LOWER_LEVER' && !this.lowerShortcutUnlocked) {
      this.lowerShortcutUnlocked = true;
      try {
        window.localStorage.setItem(LOWER_SHORTCUT_KEY, '1');
      } catch {
        // ignore storage errors
      }
      sound.playLever();
      this.triggerImpact(0.06, 8, 0, -4, 1.02);
      this.spawnBanner('ЗАПАДНЫЕ ВРАТА ОТКРЫТЫ', 'shortcut', 3.0);
      this.spawnShockwave(LOWER_SHORTCUT_GATE_X, GROUND_Y - 70, 175, '#f59e0b', 5);
      this.spawnText(LOWER_SHORTCUT_LEVER_X, LOWER_SHORTCUT_LEVER_Y - 96, 'Западные врата подняты', '#fbbf24', 18);
      this.gateCutscene = {
        targetX: LOWER_SHORTCUT_GATE_X,
        targetY: GROUND_Y - 90,
        timer: 0,
        duration: 2.05,
        isBlue: false,
        bellPlayed: false,
      };
      this.emitHud();
      return;
    }

    if (prompt.kind === 'LEVER' && !this.save.shortcutUnlocked) {
      this.save.shortcutUnlocked = true;
      sound.playLever();
      this.triggerImpact(0.06, 8, 0, -4, 1.02);
      this.spawnBanner('ВРАТА КОЛОКОЛЬНИ ОТКРЫТЫ', 'shortcut', 3.0);
      this.spawnShockwave(SHORTCUT_GATE_X, GROUND_Y - 70, 175, '#60a5fa', 5);
      this.spawnText(SHORTCUT_LEVER_X, SHORTCUT_LEVER_Y - 96, 'Врата Колокольни подняты', '#93c5fd', 18);
      this.gateCutscene = {
        targetX: SHORTCUT_GATE_X,
        targetY: GROUND_Y - 90,
        timer: 0,
        duration: 2.05,
        isBlue: true,
        bellPlayed: false,
      };
      this.callbacks.onSaveRequested(this.cloneSave());
      return;
    }

    if (prompt.kind === 'FOG_GATE') {
      this.px = FOG_GATE_X + 105;
      this.py = GROUND_Y;
      this.pvx = 0;
      if (!this.save.bossDefeated) {
        this.bossActive = true;
        this.fogSealed = true;
        // Clear any lingering outside enemy projectiles so nothing leaks into the arena
        this.projectiles = this.projectiles.filter((p) => p.owner === 'player');
        sound.playBossStagger();
        this.spawnBanner('АРБИТР ПЕПЛА', 'death', 2.2);
        this.triggerImpact(0.03, 5, 0, 0, 1.015);
      }
      this.emitHud();
      return;
    }

    if (prompt.kind === 'BLOODSTAIN') {
      const recovered = this.save.droppedSoulsAmount;
      this.save.souls += recovered;
      this.save.hasDroppedSouls = false;
      this.save.droppedSoulsAmount = 0;
      sound.playEstus();
      this.spawnShockwave(this.px, this.py - 44, 120, '#c084fc', 4);
      this.spawnBurst(this.px, this.py - 42, 30, '#c084fc', true);
      this.spawnText(this.px, this.py - 112, `+${recovered} ДУШ`, '#f3e8ff', 22, 'Возвращено');
      this.callbacks.onSaveRequested(this.cloneSave());
      this.emitHud();
      return;
    }

    if (prompt.kind === 'SOUL_CACHE') {
      if (prompt.targetId) {
        const bonus = BONUS_CACHES.find((c) => c.id === prompt.targetId);
        if (bonus && !this.claimedBonusCaches.has(bonus.id)) {
          this.claimedBonusCaches.add(bonus.id);
          try {
            window.localStorage.setItem(BONUS_CACHES_KEY, JSON.stringify([...this.claimedBonusCaches]));
          } catch {
            // ignore storage errors
          }
          this.save.souls += bonus.souls;
          let extraSub = bonus.label;
          if (bonus.weaponReward) {
            this.unlockWeapon(bonus.weaponReward);
            extraSub = `Оружие: ${WEAPON_DEFS[bonus.weaponReward].name}`;
          }
          if (bonus.talismanReward) {
            this.unlockTalisman(bonus.talismanReward);
            extraSub = `Талисман: ${TALISMAN_DEFS[bonus.talismanReward].name}`;
          }
          sound.playBonfireLit();
          const col = bonus.tint === 'blue' ? '#7dd3fc' : '#fde68a';
          this.spawnShockwave(bonus.x, bonus.y - 18, 108, col, 4);
          this.spawnBurst(bonus.x, bonus.y - 18, 24, col, true);
          this.spawnText(bonus.x, bonus.y - 76, `+${bonus.souls} ДУШ`, col, 20, extraSub);
          this.callbacks.onSaveRequested(this.cloneSave());
          this.emitHud();
        }
        return;
      }
      this.save.soulCacheClaimed = true;
      this.save.souls += 600;
      this.save.estusMax = Math.min(10, this.save.estusMax + 1);
      this.save.estusCount = Math.min(this.save.estusMax, this.save.estusCount + 1);
      this.unlockWeapon('belfry_halberd');
      this.unlockTalisman('iron_talisman');
      sound.playBonfireLit();
      this.spawnShockwave(SOUL_CACHE_POS.x, SOUL_CACHE_POS.y - 12, 120, '#fde68a', 4);
      this.spawnBurst(SOUL_CACHE_POS.x, SOUL_CACHE_POS.y - 12, 28, '#fde68a', true);
      this.spawnText(
        SOUL_CACHE_POS.x,
        SOUL_CACHE_POS.y - 74,
        '+600 ДУШ · +1 Эстус',
        '#fde68a',
        20,
        'Алебарда Колокольни и Талисман Железа',
      );
      this.callbacks.onSaveRequested(this.cloneSave());
      this.emitHud();
    }
  }

  // ---- Bonfire actions ----

  public levelUpStat(stat: 'vigor' | 'endurance' | 'strength' | 'mind'): boolean {
    const cost = getLevelUpCost(this.save.level);
    if (this.save.souls < cost) return false;
    this.save.souls -= cost;
    this.save.level += 1;
    this.save[stat] += 1;
    this.pHp = getMaxHp(this.save.vigor);
    this.pHpGhost = this.pHp;
    this.pStamina = getMaxStamina(this.save.endurance);
    this.pMana = getMaxMana(this.save.mind);
    sound.playEstus();
    this.callbacks.onSaveRequested(this.cloneSave());
    this.emitHud();
    return true;
  }

  public reinforceEstus(): boolean {
    if (this.save.estusLevel >= 5 && this.save.estusMax >= 10) return false;
    const cost = getEstusUpgradeCost(this.save.estusLevel);
    if (this.save.souls < cost) return false;
    this.save.souls -= cost;
    this.save.estusLevel = Math.min(5, this.save.estusLevel + 1);
    this.save.estusMax = Math.min(10, this.save.estusMax + 1);
    this.save.estusCount = this.save.estusMax;
    sound.playBonfireLit();
    this.callbacks.onSaveRequested(this.cloneSave());
    this.emitHud();
    return true;
  }

  public attuneSpell(spell: SpellId): void {
    this.save.attunedSpell = spell;
    sound.playParryRaise();
    this.callbacks.onSaveRequested(this.cloneSave());
    this.emitHud();
  }

  public equipWeapon(weaponId: WeaponId): void {
    if (!this.gear.unlockedWeapons.includes(weaponId)) return;
    this.gear = { ...this.gear, equippedWeapon: weaponId };
    this.saveGear();
    sound.playParryRaise();
    this.emitHud();
  }

  public toggleTalisman(talismanId: TalismanId): void {
    if (!this.gear.unlockedTalismans.includes(talismanId)) return;
    const eq = [...this.gear.equippedTalismans];
    const idx = eq.indexOf(talismanId);
    if (idx >= 0) {
      eq.splice(idx, 1);
    } else {
      if (eq.length >= 2) eq.shift();
      eq.push(talismanId);
    }
    this.gear = { ...this.gear, equippedTalismans: eq };
    this.saveGear();
    sound.playParryRaise();
    this.emitHud();
  }

  private saveGear(): void {
    try {
      window.localStorage.setItem(GEAR_STORAGE_KEY, JSON.stringify(this.gear));
    } catch {
      // ignore storage errors
    }
  }

  private unlockWeapon(id: WeaponId): void {
    if (!this.gear.unlockedWeapons.includes(id)) {
      this.gear = { ...this.gear, unlockedWeapons: [...this.gear.unlockedWeapons, id] };
      this.saveGear();
    }
  }

  private unlockTalisman(id: TalismanId): void {
    if (!this.gear.unlockedTalismans.includes(id)) {
      const nextEq =
        this.gear.equippedTalismans.length < 2
          ? [...this.gear.equippedTalismans, id]
          : this.gear.equippedTalismans;
      this.gear = {
        ...this.gear,
        unlockedTalismans: [...this.gear.unlockedTalismans, id],
        equippedTalismans: nextEq,
      };
      this.saveGear();
    }
  }

  private hasTalisman(id: TalismanId): boolean {
    return this.gear.equippedTalismans.includes(id);
  }

  private getActiveZone(): ZoneId {
    if (this.px >= CRYPT_MIN_X && this.px <= CRYPT_MAX_X && this.py > GROUND_Y + 40) return 'crypt';
    if (this.px >= CELLAR_MIN_X && this.px <= CELLAR_MAX_X && this.py > GROUND_Y + 35) return 'crypt';
    if (this.px >= 5620 || (this.px >= 3320 && this.px < 3960)) return 'cathedral';
    if (this.px >= 3960 && this.px < 5620) return 'tower';
    return 'bridge';
  }

  private resetDestructibles(): void {
    let nextId = 1;
    this.destructibles = STORY_PROPS.filter(
      (sp): sp is typeof sp & { key: 'propBarrels' | 'propCrates' | 'propUrns' } =>
        sp.key === 'propBarrels' || sp.key === 'propCrates' || sp.key === 'propUrns',
    ).map((sp) => ({
      id: nextId++,
      x: sp.x,
      y: sp.y,
      key: sp.key,
      h: sp.h,
      flip: Boolean(sp.flip),
      kind: sp.key === 'propUrns' ? 'urn' : 'wood',
      broken: false,
    }));
  }

  private spawnGroundDecal(x: number, y: number, w: number, kind: 'scorch' | 'crack'): void {
    const floorY = this.findFloorUnder(x, y - 6);
    if (floorY === null || Math.abs(floorY - y) > 48) return;
    this.groundDecals.push({ x, y: floorY, w, kind, life: 0, maxLife: kind === 'scorch' ? 16 : 12 });
    if (this.groundDecals.length > 28) this.groundDecals.shift();
  }

  private findFloorUnder(x: number, y: number): number | null {
    let best: number | null = null;
    for (const plat of PLATFORMS) {
      if (x < plat.x || x > plat.x + plat.w) continue;
      if (plat.y >= y - 4 && (best === null || plat.y < best)) {
        best = plat.y;
      }
    }
    return best;
  }

  private pointHitsSolidGeometry(x: number, y: number): { hit: boolean; isGate: boolean } {
    if (
      !this.lowerShortcutUnlocked &&
      x >= LOWER_SHORTCUT_GATE_X - 24 &&
      x <= LOWER_SHORTCUT_GATE_X + 24 &&
      y >= LOWER_SHORTCUT_GATE_TOP_Y - 8 &&
      y <= GROUND_Y + 4
    ) {
      return { hit: true, isGate: true };
    }
    if (
      !this.save.shortcutUnlocked &&
      x >= SHORTCUT_GATE_X - 24 &&
      x <= SHORTCUT_GATE_X + 24 &&
      y >= SHORTCUT_GATE_TOP_Y - 8 &&
      y <= GROUND_Y + 4
    ) {
      return { hit: true, isGate: true };
    }
    for (const plat of PLATFORMS) {
      if (plat.oneWay) continue;
      if (x >= plat.x && x <= plat.x + plat.w && y >= plat.y && y <= plat.y + plat.h) {
        return { hit: true, isGate: false };
      }
    }
    return { hit: false, isGate: false };
  }

  private hasLineOfSight(x1: number, y1: number, x2: number, y2: number): boolean {
    const dist = Math.hypot(x2 - x1, y2 - y1);
    const steps = Math.max(2, Math.min(28, Math.ceil(dist / 22)));
    for (let i = 1; i < steps; i++) {
      const t = i / steps;
      const sx = x1 + (x2 - x1) * t;
      const sy = y1 + (y2 - y1) * t;
      if (this.pointHitsSolidGeometry(sx, sy).hit) return false;
    }
    return true;
  }

  private breakDestructiblesNear(cx: number, cy: number, radius: number): void {
    for (const d of this.destructibles) {
      if (d.broken) continue;
      if (Math.abs(d.x - cx) <= radius + 24 && Math.abs(d.y - d.h * 0.5 - cy) <= radius + 36) {
        d.broken = true;
        if (d.kind === 'urn') sound.playCeramicBreak();
        else sound.playWoodBreak();
        const colors = d.kind === 'urn' ? ['#b8b0a3', '#8c8376', '#d6cfc2'] : ['#7a5230', '#5c3c22', '#9b6e44'];
        for (let i = 0; i < 12; i++) {
          const ang = -Math.PI * 0.15 - Math.random() * Math.PI * 0.7;
          const spd = 90 + Math.random() * 210;
          this.particles.push({
            x: d.x + (Math.random() - 0.5) * 26,
            y: d.y - 12 - Math.random() * (d.h * 0.65),
            vx: Math.cos(ang) * spd * (Math.random() < 0.5 ? -1 : 1),
            vy: -120 - Math.random() * 190,
            size: 4 + Math.random() * 4.5,
            color: colors[i % colors.length],
            alpha: 1,
            life: 0,
            maxLife: 0.95 + Math.random() * 0.45,
            gravity: 780,
            kind: d.kind === 'urn' ? 'ceramic' : 'wood',
            rot: Math.random() * 6,
            vrot: (Math.random() - 0.5) * 16,
            bounce: 0.42,
          });
        }
        this.spawnDustBurst(d.x, d.y, 5, d.kind === 'urn' ? '#a69e90' : '#786858');
        if (Math.random() < 0.35) {
          const bonus = 8 + Math.floor(Math.random() * 8);
          this.save.souls += bonus;
          this.spawnText(d.x, d.y - d.h - 14, `+${bonus}`, '#e9d5ff', 14);
        }
      }
    }
  }

  public fastTravelTo(bonfireId: BonfireId): void {
    if (!this.save.litBonfires.includes(bonfireId)) return;
    this.restAtBonfire(bonfireId, false);
    this.respawnPlayerAtBonfire(false);
    sound.playBonfireLit();
    this.spawnShockwave(this.px, this.py - 32, 130, '#fbbf24', 4);
    this.callbacks.onSaveRequested(this.cloneSave());
    this.setScreen('PLAYING');
  }

  public respawnAfterDeath(): void {
    this.respawnPlayerAtBonfire(true);
    this.setScreen('PLAYING');
  }

  public getSaveSnapshot(): PlayerSaveData {
    return this.cloneSave();
  }

  private cloneSave(): PlayerSaveData {
    return { ...this.save, litBonfires: [...this.save.litBonfires] };
  }

  private restAtBonfire(bonfireId: BonfireId, justLit: boolean): void {
    this.save.bonfireId = bonfireId;
    const maxHp = getMaxHp(this.save.vigor);
    this.pHp = maxHp;
    this.pHpGhost = maxHp;
    this.pStamina = getMaxStamina(this.save.endurance);
    this.pMana = getMaxMana(this.save.mind);
    this.save.estusCount = this.save.estusMax;
    this.burnBuildup = 0;
    this.burnTimer = 0;
    this.wardActive = false;
    if (!justLit) {
      this.enemies = createInitialEnemies(!this.save.bossDefeated);
      this.projectiles = [];
      this.groundDecals = [];
      this.resetDestructibles();
      this.bossActive = false;
      this.bossTransition = null;
      this.bossDeath = null;
      this.bossPillars = [];
      this.fogSealed = false;
    }
  }

  private respawnPlayerAtBonfire(resetEnemies: boolean): void {
    const bf = BONFIRES.find((b) => b.id === this.save.bonfireId) ?? BONFIRES[0];
    this.px = bf.x - 42;
    this.py = bf.y;
    this.pvx = 0;
    this.pvy = 0;
    this.pFacing = 1;
    this.pGrounded = true;
    const maxHp = getMaxHp(this.save.vigor);
    this.pHp = maxHp;
    this.pHpGhost = maxHp;
    this.pStamina = getMaxStamina(this.save.endurance);
    this.pMana = getMaxMana(this.save.mind);
    this.save.estusCount = this.save.estusMax;
    this.action = 'IDLE';
    this.actionTimer = 0;
    this.invulnTimer = 0.6;
    this.hurtTimer = 0;
    this.burnBuildup = 0;
    this.burnTimer = 0;
    this.wardActive = false;
    this.staminaExhausted = false;
    this.bossActive = false;
    this.bossTransition = null;
    this.bossDeath = null;
    this.bossPillars = [];
    this.fogSealed = false;
    this.projectiles = [];
    this.slashArcs = [];
    this.shockwaves = [];
    this.deadCorpses = [];
    this.critBursts = [];
    this.volcanoErupts = [];
    if (resetEnemies || this.enemies.length === 0) {
      this.enemies = createInitialEnemies(!this.save.bossDefeated);
    }
    this.camX = Math.max(0, this.px - this.viewW * 0.35);
    this.camZoom = 1;
    this.targetZoom = 1;
    this.emitHud();
  }

  private spendStamina(cost: number): boolean {
    if (this.staminaExhausted || this.pStamina < 8) return false;
    this.pStamina = Math.max(0, this.pStamina - cost);
    this.staminaRegenDelay = 0.68;
    if (this.pStamina <= 0) this.staminaExhausted = true;
    return true;
  }

  private triggerImpact(
    hitstop: number,
    shakeMag: number,
    kickX: number,
    kickY: number,
    zoom = 1.0,
  ): void {
    const softHitstop = Math.min(0.095, hitstop);
    const softShake = Math.min(5.5, shakeMag * 0.34);
    this.hitstopTimer = Math.max(this.hitstopTimer, softHitstop);
    this.shakeTimer = Math.max(this.shakeTimer, Math.min(0.24, 0.12 + softHitstop * 0.8));
    this.shakeMag = Math.max(this.shakeMag, softShake);
    this.kickX += kickX * 0.32;
    this.kickY += kickY * 0.32;
    const softZoom = 1 + Math.min(0.02, Math.max(0, zoom - 1) * 0.32);
    if (softZoom > this.targetZoom) this.targetZoom = softZoom;
  }

  private startRiposte(target: EnemyEntity): void {
    this.action = 'RIPOSTE';
    this.actionTimer = 0;
    this.actionDuration = 0.72;
    this.invulnTimer = 0.85;
    this.pFacing = target.x >= this.px ? 1 : -1;
    this.px = target.x - this.pFacing * (target.kind === 'boss' ? 92 : 60);

    const wDef = WEAPON_DEFS[this.gear.equippedWeapon];
    const fangMul = this.hasTalisman('ashen_fang') ? 1.3 : 1.0;
    const critDamage = Math.round(
      getWeaponDamage(this.save.strength) * wDef.dmgMul * fangMul * (target.kind === 'boss' ? 4.4 : 3.9),
    );
    target.hp = Math.max(0, target.hp - critDamage);
    target.poise = 0;
    target.staggerTimer = 0;
    const isBossZero = target.kind === 'boss' && target.hp <= 0;
    target.state = target.hp <= 0 && !isBossZero ? 'DEAD' : isBossZero ? 'IDLE' : 'RECOVER';
    target.stateTimer = 0.72;
    target.flashTimer = 0.34;

    this.triggerImpact(0.175, 16, this.pFacing * 18, -8, 1.065);
    this.parryFlash = 0.6;
    sound.playRiposteCrit();
    this.critBursts.push({
      x: target.x,
      y: target.y - target.h * 0.55,
      life: 0,
      maxLife: 0.52,
      scale: target.kind === 'boss' ? 1.7 : 1.25,
    });

    this.slashArcs.push({
      x: target.x,
      y: target.y - target.h * 0.55,
      facing: this.pFacing,
      radius: target.kind === 'boss' ? 124 : 88,
      startAngle: -1.75,
      endAngle: 1.55,
      color: '#fffbeb',
      glowColor: '#dc2626',
      width: 24,
      life: 0,
      maxLife: 0.46,
      kind: 'riposte',
    });
    this.spawnShockwave(target.x, target.y - target.h * 0.52, target.kind === 'boss' ? 190 : 120, '#fb923c', 7);
    this.spawnBurst(target.x, target.y - target.h * 0.55, 36, '#fbbf24', true);
    this.spawnShards(target.x, target.y - target.h * 0.55, 14, '#fde68a');
    this.spawnText(target.x, target.y - target.h - 14, `${critDamage}`, '#fb923c', 32, 'КРИТ!');

    if (target.hp <= 0) {
      if (target.kind === 'boss') {
        if (target.phase === 1 && !this.bossTransition) {
          this.startBossPhaseTransition(target);
        } else if (target.phase === 2 && !this.bossDeath) {
          this.startBossDeath(target);
        }
      } else {
        this.handleEnemyKilled(target);
      }
    }
  }

  private findRiposteTarget(): EnemyEntity | null {
    for (const e of this.enemies) {
      if (e.state !== 'STAGGERED') continue;
      if (Math.abs(e.x - this.px) <= (e.kind === 'boss' ? 155 : 115) && Math.abs(e.y - this.py) < 88) {
        return e;
      }
    }
    return null;
  }

  private getInteractPrompt(): InteractPrompt | null {
    if (this.screen !== 'PLAYING' || this.action === 'DEAD') return null;

    if (this.save.hasDroppedSouls) {
      if (Math.hypot(this.px - this.save.droppedSoulsX, this.py - this.save.droppedSoulsY) < 80) {
        return { kind: 'BLOODSTAIN', label: `Забрать ${this.save.droppedSoulsAmount} душ` };
      }
    }
    if (!this.save.soulCacheClaimed) {
      if (Math.hypot(this.px - SOUL_CACHE_POS.x, this.py - SOUL_CACHE_POS.y) < 74) {
        return { kind: 'SOUL_CACHE', label: 'Забрать реликвию' };
      }
    }
    for (const bc of BONUS_CACHES) {
      if (!this.claimedBonusCaches.has(bc.id) && Math.hypot(this.px - bc.x, this.py - bc.y) < 74) {
        return { kind: 'SOUL_CACHE', label: `Забрать: ${bc.label}`, targetId: bc.id };
      }
    }
    for (const bf of BONFIRES) {
      if (Math.hypot(this.px - bf.x, this.py - bf.y) < 86) {
        return this.save.litBonfires.includes(bf.id)
          ? { kind: 'BONFIRE_REST', label: 'Отдохнуть у костра', targetId: bf.id }
          : { kind: 'BONFIRE_LIGHT', label: 'Зажечь костёр', targetId: bf.id };
      }
    }
    if (!this.lowerShortcutUnlocked) {
      if (Math.hypot(this.px - LOWER_SHORTCUT_LEVER_X, this.py - LOWER_SHORTCUT_LEVER_Y) < 88) {
        return { kind: 'LOWER_LEVER', label: 'Открыть Западные врата (Рычаг I)' };
      }
    }
    if (!this.save.shortcutUnlocked) {
      if (Math.hypot(this.px - SHORTCUT_LEVER_X, this.py - SHORTCUT_LEVER_Y) < 88) {
        return { kind: 'LEVER', label: 'Открыть Врата Колокольни (Рычаг II)' };
      }
    }
    if (!this.fogSealed && !this.save.bossDefeated) {
      if (
        Math.abs(this.px - FOG_GATE_X) < 110 &&
        Math.abs(this.py - GROUND_Y) < 96 &&
        this.px <= FOG_GATE_X + 12
      ) {
        return { kind: 'FOG_GATE', label: 'Пройти сквозь туман' };
      }
    }
    return null;
  }

  private spawnBanner(text: string, tone: 'death' | 'bonfire' | 'victory' | 'shortcut', dur = 2.8): void {
    this.activeBanner = { text, tone };
    this.bannerTimer = dur;
  }

  private spawnText(x: number, y: number, text: string, color: string, size = 18, subtext?: string): void {
    this.combatTexts.push({
      x: x + (Math.random() - 0.5) * 18,
      y,
      vy: -62,
      text,
      subtext,
      color,
      size,
      life: 0,
      maxLife: subtext ? 1.2 : 0.88,
    });
  }

  private spawnShockwave(x: number, y: number, maxRadius: number, color: string, lineWidth = 4): void {
    this.shockwaves.push({ x, y, radius: 10, maxRadius, color, lineWidth, life: 0, maxLife: 0.34 });
  }

  private spawnBurst(x: number, y: number, count: number, color: string, glow = false): void {
    for (let i = 0; i < count; i++) {
      const ang = Math.random() * Math.PI * 2;
      const spd = 75 + Math.random() * 290;
      this.particles.push({
        x,
        y,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd - 65,
        size: 2 + Math.random() * 4.5,
        color,
        alpha: 1,
        life: 0,
        maxLife: 0.34 + Math.random() * 0.45,
        gravity: glow ? 240 : 540,
        glow,
        kind: 'spark',
      });
    }
  }

  private spawnShards(x: number, y: number, count: number, color: string): void {
    for (let i = 0; i < count; i++) {
      const ang = Math.random() * Math.PI * 2;
      const spd = 110 + Math.random() * 280;
      this.particles.push({
        x,
        y,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd - 120,
        size: 5 + Math.random() * 6,
        color,
        alpha: 1,
        life: 0,
        maxLife: 0.55 + Math.random() * 0.4,
        gravity: 680,
        glow: true,
        kind: 'shard',
        rot: Math.random() * 6,
        vrot: (Math.random() - 0.5) * 18,
      });
    }
  }

  private spawnDustBurst(x: number, y: number, count: number, color: string): void {
    for (let i = 0; i < count; i++) {
      this.particles.push({
        x: x + (Math.random() - 0.5) * 32,
        y: y - 4,
        vx: (Math.random() - 0.5) * 165,
        vy: -28 - Math.random() * 95,
        size: 4 + Math.random() * 6,
        color,
        alpha: 0.58,
        life: 0,
        maxLife: 0.38 + Math.random() * 0.3,
        gravity: 65,
        kind: 'smoke',
      });
    }
  }

  private computeRimLight(x: number, y: number): number {
    let best = 0;
    for (const bf of BONFIRES) {
      if (!this.save.litBonfires.includes(bf.id)) continue;
      best = Math.max(best, 1 - Math.hypot(x - bf.x, y - bf.y) / 340);
    }
    for (const l of LANTERNS) {
      const r = l.style === 'brazier' ? 300 : 210;
      best = Math.max(best, (1 - Math.hypot(x - l.x, y - l.y) / r) * (l.style === 'brazier' ? 1 : 0.7));
    }
    return Math.max(0, Math.min(1, best));
  }

  // ===================== UPDATE LOOP =====================

  private update(dt: number): void {
    this.time += dt;

    for (const em of this.ambientEmbers) {
      em.x += em.vx * dt;
      em.y += em.vy * dt;
      if (em.y < -10 || em.x < -10) {
        em.x = Math.random() * (this.viewW + 200);
        em.y = this.viewH + 10;
      }
    }
    for (const mb of this.mistBands) {
      mb.x -= mb.spd * dt;
      if (mb.x + mb.w < -120) mb.x = WORLD_WIDTH + 100;
    }

    if (this.bannerTimer > 0) {
      this.bannerTimer -= dt;
      if (this.bannerTimer <= 0) this.activeBanner = null;
    }
    this.crimsonFlash = Math.max(0, this.crimsonFlash - dt * 2.1);
    this.parryFlash = Math.max(0, this.parryFlash - dt * 2.6);
    this.parryBurstLife = Math.max(0, this.parryBurstLife - dt * 2.6);
    if (this.shakeTimer > 0) {
      this.shakeTimer = Math.max(0, this.shakeTimer - dt);
      if (this.shakeTimer === 0) this.shakeMag = 0;
    }
    this.kickX *= Math.pow(0.008, dt);
    this.kickY *= Math.pow(0.008, dt);
    if (!this.bossTransition && !this.bossDeath) {
      this.targetZoom += (1 - this.targetZoom) * Math.min(1, dt * 8);
    }
    this.camZoom += (this.targetZoom - this.camZoom) * Math.min(1, dt * 10);
    this.landSquash += (1 - this.landSquash) * Math.min(1, dt * 12);

    const targetGate = this.save.shortcutUnlocked ? 1 : 0;
    this.gateOpenAnim += (targetGate - this.gateOpenAnim) * Math.min(1, dt * 3.0);
    const targetLowerGate = this.lowerShortcutUnlocked ? 1 : 0;
    this.lowerGateOpenAnim += (targetLowerGate - this.lowerGateOpenAnim) * Math.min(1, dt * 3.0);

    // Advance fading hand-drawn corpses & critical starburst VFX
    for (let i = this.deadCorpses.length - 1; i >= 0; i--) {
      this.deadCorpses[i].life += dt;
      if (this.deadCorpses[i].life >= this.deadCorpses[i].maxLife) {
        this.deadCorpses.splice(i, 1);
      }
    }
    for (let i = this.critBursts.length - 1; i >= 0; i--) {
      this.critBursts[i].life += dt;
      if (this.critBursts[i].life >= this.critBursts[i].maxLife) {
        this.critBursts.splice(i, 1);
      }
    }
    for (let i = this.volcanoErupts.length - 1; i >= 0; i--) {
      this.volcanoErupts[i].life += dt;
      if (this.volcanoErupts[i].life >= this.volcanoErupts[i].maxLife) {
        this.volcanoErupts.splice(i, 1);
      }
    }
    for (let i = this.bossPillars.length - 1; i >= 0; i--) {
      this.bossPillars[i].life += dt;
      if (this.bossPillars[i].life >= this.bossPillars[i].maxLife) {
        this.bossPillars.splice(i, 1);
      }
    }
    for (let i = this.groundDecals.length - 1; i >= 0; i--) {
      this.groundDecals[i].life += dt;
      if (this.groundDecals[i].life >= this.groundDecals[i].maxLife) {
        this.groundDecals.splice(i, 1);
      }
    }
    if (this.stoneSparkCooldown > 0) this.stoneSparkCooldown = Math.max(0, this.stoneSparkCooldown - dt);

    this.syncMusicMood();

    if (this.screen === 'BONFIRE' || this.screen === 'INVENTORY' || this.screen === 'TITLE') {
      if (this.screen === 'TITLE') {
        this.camX = 115 + Math.sin(this.time * 0.22) * 52;
        const scale = this.computeViewScale(this.viewW, this.viewH);
        const logicalH = this.viewH / scale;
        const minCamY = -220;
        const maxCamY = Math.max(0, 845 - logicalH);
        const ratio = this.computeVerticalFocusRatio(this.viewH);
        this.camY = Math.max(minCamY, Math.min(maxCamY, (GROUND_Y - 52) - logicalH * ratio));
      }
      this.updateFx(dt);
      return;
    }

    if (this.gateCutscene) {
      this.gateCutscene.timer += dt;
      if (!this.gateCutscene.bellPlayed && this.gateCutscene.timer >= 0.38) {
        this.gateCutscene.bellPlayed = true;
        sound.playGateBell(this.gateCutscene.isBlue);
        const col = this.gateCutscene.isBlue ? '#7dd3fc' : '#fbbf24';
        this.spawnShockwave(this.gateCutscene.targetX, this.gateCutscene.targetY + 10, 210, col, 6);
        this.spawnDustBurst(this.gateCutscene.targetX, GROUND_Y, 16, '#b0a797');
      }
      if (this.gateCutscene.timer >= this.gateCutscene.duration) {
        this.gateCutscene = null;
      }
      this.updateFx(dt);
      this.updateCamera(dt);
      return;
    }

    if (this.bossTransition) {
      const bt = this.bossTransition;
      bt.timer += dt;
      const boss = this.enemies.find((e) => e.id === bt.bossId);
      if (!boss || boss.state === 'DEAD') {
        this.bossTransition = null;
      } else {
        boss.vx = 0;
        boss.animTime += dt;
        boss.flashTimer = Math.max(0, boss.flashTimer - dt);
        boss.parryableWindow = false;
        this.invulnTimer = Math.max(this.invulnTimer, 0.4);

        if (bt.timer < 1.0) {
          bt.stage = 'kneel';
          if (Math.random() < 0.35) {
            this.spawnBurst(boss.x + (Math.random() - 0.5) * 90, boss.y - 24, 2, '#f97316', true);
          }
        } else if (bt.timer < 2.2) {
          bt.stage = 'ignite';
          if (!bt.pillarSpawned) {
            bt.pillarSpawned = true;
            this.bossPillars.push({ x: boss.x, y: GROUND_Y, life: 0, maxLife: 1.55 });
            this.spawnGroundDecal(boss.x, GROUND_Y, 170, 'scorch');
            this.spawnGroundDecal(boss.x, GROUND_Y, 150, 'crack');
            this.spawnShockwave(boss.x, GROUND_Y - 12, 230, '#f97316', 7);
            this.shakeTimer = 0.65;
            this.shakeMag = 10;
            sound.playSpellCast();
          }
          if (!bt.ignited && bt.timer >= 1.45) {
            bt.ignited = true;
            boss.phase = 2;
            boss.name = 'Арбитр Пламени';
            this.spawnBurst(boss.x, boss.y - 110, 48, '#fde047', true);
            this.spawnShockwave(boss.x, boss.y - 98, 280, '#fde047', 8);
            sound.playBossStagger();
          }
        } else if (bt.timer < 3.0) {
          bt.stage = 'roar';
          if (!bt.roared) {
            bt.roared = true;
            this.parryFlash = 0.6;
            this.shakeTimer = 0.5;
            this.shakeMag = 12;
            sound.playGateBell(false);
            this.spawnShockwave(boss.x, boss.y - 92, 340, '#fb923c', 9);
            this.spawnBurst(boss.x, boss.y - 120, 56, '#fb923c', true);
            this.spawnBanner('АРБИТР ПЛАМЕНИ · ФАЗА II', 'bonfire', 2.8);
          }
        } else {
          bt.stage = 'settle';
        }

        if (bt.timer >= 1.45 && bt.timer < 2.95) {
          const fillT = Math.max(0, Math.min(1, (bt.timer - 1.45) / 1.5));
          const eased = 1 - Math.pow(1 - fillT, 2.2);
          boss.hp = boss.maxHp * eased;
          boss.hpGhost = boss.hp;
        } else if (bt.timer >= 2.95) {
          boss.hp = boss.maxHp;
          boss.hpGhost = boss.maxHp;
        }

        if (bt.timer >= bt.duration) {
          boss.hp = boss.maxHp;
          boss.hpGhost = boss.maxHp;
          boss.state = 'CHASE';
          boss.attackCooldown = 0.55;
          boss.poise = 0;
          this.bossTransition = null;
        }
      }
      this.updateFx(dt);
      this.updateCamera(dt);
      this.hudEmitTimer += dt;
      if (this.hudEmitTimer >= 0.05) {
        this.hudEmitTimer = 0;
        this.emitHud();
      }
      return;
    }

    if (this.bossDeath) {
      const bd = this.bossDeath;
      bd.timer += dt;
      const boss = this.enemies.find((e) => e.id === bd.bossId);
      if (!boss) {
        this.bossDeath = null;
      } else {
        boss.vx = 0;
        boss.vy = 0;
        boss.y += (GROUND_Y - boss.y) * Math.min(1, dt * 8);
        boss.hp = 0;
        boss.hpGhost = 0;
        boss.animTime += dt;
        boss.flashTimer = Math.max(0, boss.flashTimer - dt);
        boss.parryableWindow = false;
        this.invulnTimer = Math.max(this.invulnTimer, 0.5);

        if (bd.timer < 1.2) {
          bd.stage = 'kneel';
          if (!bd.bellPlayed && bd.timer >= 0.14) {
            bd.bellPlayed = true;
            sound.playGateBell(false);
          }
          if (Math.random() < 0.25) {
            this.particles.push({
              x: boss.x + (Math.random() - 0.5) * 90,
              y: boss.y - 35 - Math.random() * 65,
              vx: (Math.random() - 0.5) * 18,
              vy: -24 - Math.random() * 34,
              size: 2.2 + Math.random() * 2,
              color: '#fb923c',
              alpha: 0.72,
              life: 0,
              maxLife: 0.75 + Math.random() * 0.4,
              gravity: -18,
              glow: true,
              kind: 'spark',
            });
          }
        } else if (bd.timer < 2.6) {
          bd.stage = 'extinguish';
          if (Math.random() < 0.42) {
            this.particles.push({
              x: boss.x + (Math.random() - 0.5) * 110,
              y: boss.y - 26 - Math.random() * 88,
              vx: (Math.random() - 0.5) * 16,
              vy: -20 - Math.random() * 30,
              size: 4 + Math.random() * 5,
              color: Math.random() < 0.5 ? '#94a3b8' : '#64748b',
              alpha: 0.42,
              life: 0,
              maxLife: 1.0 + Math.random() * 0.6,
              gravity: -20,
              kind: 'smoke',
            });
          }
        } else {
          bd.stage = 'collapse';
          if (!bd.collapsed) {
            bd.collapsed = true;
            this.spawnDustBurst(boss.x, GROUND_Y, 22, '#9e978e');
            this.shakeTimer = 0.28;
            this.shakeMag = 4.2;
          }
          if (!bd.bannerShown) {
            bd.bannerShown = true;
            sound.playVictory();
            this.spawnBanner('АРБИТР ПОВЕРЖЕН', 'victory', 4.2);
          }
          if (Math.random() < 0.14) {
            this.particles.push({
              x: boss.x + (Math.random() - 0.5) * 120,
              y: GROUND_Y - 10 - Math.random() * 24,
              vx: (Math.random() - 0.5) * 12,
              vy: -14 - Math.random() * 18,
              size: 3.5 + Math.random() * 4,
              color: '#7c8796',
              alpha: 0.3,
              life: 0,
              maxLife: 1.1,
              gravity: -16,
              kind: 'smoke',
            });
          }
        }

        if (bd.timer >= bd.duration) {
          this.bossDeath = null;
          this.finishBossVictory(boss);
        }
      }
      this.updateFx(dt);
      this.updateCamera(dt);
      this.hudEmitTimer += dt;
      if (this.hudEmitTimer >= 0.05) {
        this.hudEmitTimer = 0;
        this.emitHud();
      }
      return;
    }

    if (this.hitstopTimer > 0) {
      this.hitstopTimer -= dt;
      this.updateFx(dt * 0.22);
      return;
    }

    if (this.screen === 'PLAYING' || this.screen === 'VICTORY') {
      this.updatePlayer(dt);
      this.updateEnemies(dt);
      this.updateProjectiles(dt);
    }

    this.updateFx(dt);
    this.updateCamera(dt);

    this.hudEmitTimer += dt;
    if (this.hudEmitTimer >= 0.05) {
      this.hudEmitTimer = 0;
      this.emitHud();
    }
  }

  private updatePlayer(dt: number): void {
    const maxHp = getMaxHp(this.save.vigor);
    const maxStamina = getMaxStamina(this.save.endurance);
    const maxMana = getMaxMana(this.save.mind);

    if (this.pHpGhost > this.pHp) {
      this.pHpGhost = Math.max(this.pHp, this.pHpGhost - maxHp * 0.44 * dt);
    } else {
      this.pHpGhost = this.pHp;
    }

    if (this.staminaRegenDelay > 0) {
      this.staminaRegenDelay -= dt;
    } else if (this.action !== 'ROLL') {
      const bellBonus = this.hasTalisman('bell_seal') ? 1.32 : 1.0;
      const rate = (this.action === 'BLOCK' ? 8 : 31 + (this.save.endurance - 10) * 1.2) * bellBonus;
      this.pStamina = Math.min(maxStamina, this.pStamina + rate * dt);
      if (this.staminaExhausted && this.pStamina >= maxStamina * 0.3) this.staminaExhausted = false;
    }

    this.pMana = Math.min(maxMana, this.pMana + 0.9 * dt);

    if (this.burnTimer > 0) {
      this.burnTimer -= dt;
      this.burnTick += dt;
      if (this.burnTick >= 0.55) {
        this.burnTick = 0;
        this.pHp = Math.max(0, this.pHp - 9);
        this.spawnText(this.px, this.py - 92, '9', '#fb923c', 15);
        this.spawnBurst(this.px, this.py - 40, 4, '#f97316', true);
        if (this.pHp <= 0) this.triggerDeath();
      }
    } else if (this.burnBuildup > 0) {
      this.burnBuildup = Math.max(0, this.burnBuildup - 22 * dt);
    }

    if (this.invulnTimer > 0) this.invulnTimer -= dt;
    if (this.hurtTimer > 0) this.hurtTimer -= dt;
    if (this.landPauseTimer > 0) this.landPauseTimer -= dt;
    if (this.comboWindow > 0) this.comboWindow -= dt;
    if (this.parryWindowTimer > 0) this.parryWindowTimer -= dt;
    if (this.dropThroughTimer > 0) this.dropThroughTimer -= dt;
    if (this.jumpBufferTimer > 0) this.jumpBufferTimer -= dt;
    if (this.bufferTimer > 0) {
      this.bufferTimer -= dt;
      if (this.bufferTimer <= 0) this.bufferedAction = null;
    }

    if (this.pGrounded) this.coyoteTimer = 0.11;
    else this.coyoteTimer = Math.max(0, this.coyoteTimer - dt);

    if (this.action === 'DEAD') return;

    // Drain queued Souls input buffer as soon as recovery opens
    if (this.bufferedAction && this.action === 'IDLE') {
      const ba = this.bufferedAction;
      let fired = false;
      if (ba === 'LIGHT') fired = this.tryLightAttack();
      else if (ba === 'HEAVY') fired = this.tryHeavyAttack();
      else if (ba === 'ROLL') fired = this.tryRoll();
      else if (ba === 'PARRY') fired = this.tryParry();
      if (fired) {
        this.bufferedAction = null;
        this.bufferTimer = 0;
      }
    }

    if (this.input.shieldHeld) {
      if (this.shieldTapPending && performance.now() - this.shieldDownTime >= PARRY_TAP_MS) {
        this.shieldTapPending = false;
      }
      if (!this.shieldTapPending && this.action === 'IDLE' && !this.staminaExhausted) {
        this.action = 'BLOCK';
      }
    }

    if (this.action === 'ROLL') {
      this.actionTimer += dt;
      const tRoll = this.actionTimer / this.actionDuration;
      // Heavy viscous roll: solid surge then deliberate armor weight deceleration
      const rollFactor = tRoll < 0.62 ? 1 - tRoll * 0.22 : Math.max(0.18, 0.86 - (tRoll - 0.62) * 1.75);
      this.pvx = this.rollDir * ROLL_SPEED * rollFactor;
      if (Math.random() < 0.4 && this.pGrounded) this.spawnDustBurst(this.px, this.py, 1, '#9f9687');
      this.breakDestructiblesNear(this.px, this.py - 28, 30);
      if (this.actionTimer >= this.actionDuration) this.action = 'IDLE';
    } else if (
      this.action === 'LIGHT_1' ||
      this.action === 'LIGHT_2' ||
      this.action === 'LIGHT_3' ||
      this.action === 'HEAVY'
    ) {
      this.actionTimer += dt;
      this.pvx *= Math.pow(0.035, dt);
      const isHeavy = this.action === 'HEAVY';
      const wDef = WEAPON_DEFS[this.gear.equippedWeapon];
      const progress = this.actionDuration > 0 ? this.actionTimer / this.actionDuration : 0;
      // Synced directly to animator.ts keyframes:
      // LIGHT windup [0..0.32], active swing [0.34..0.64]; HEAVY windup [0..0.42], active cleave [0.44..0.72]
      const arcTrigger = isHeavy ? 0.44 : 0.35;
      const hitStart = isHeavy ? 0.45 : 0.37;
      const hitEnd = isHeavy ? 0.72 : 0.64;
      if (!this.actionArcSpawned && progress >= arcTrigger) {
        this.actionArcSpawned = true;
        const isFinisher = this.action === 'LIGHT_3';
        sound.playSwing(isHeavy || isFinisher, this.gear.equippedWeapon);
        this.slashArcs.push({
          x: this.px + this.pFacing * (isHeavy ? 54 : 46),
          y: this.py - (isHeavy ? 50 : 48),
          facing: this.pFacing,
          radius: (isHeavy ? 78 : isFinisher ? 72 : 60) + wDef.reachAdd * 0.45,
          startAngle: this.action === 'LIGHT_2' ? 1.0 : -1.25,
          endAngle: this.action === 'LIGHT_2' ? -1.05 : 1.0,
          color: isHeavy || isFinisher ? '#fff7dc' : wDef.arcColor,
          glowColor: isHeavy || isFinisher ? '#f59e0b' : wDef.glowColor,
          width: (isHeavy ? 14 : 9) + wDef.widthAdd,
          life: 0,
          maxLife: isHeavy ? 0.26 : 0.19,
          kind: this.gear.equippedWeapon === 'belfry_halberd' && !isHeavy ? 'thrust' : isHeavy ? 'heavy' : 'light',
        });
        this.spawnBurst(
          this.px + this.pFacing * (isHeavy ? 68 : 56),
          this.py - 46,
          isHeavy ? 8 : 4,
          isHeavy ? '#fbbf24' : wDef.arcColor,
          isHeavy,
        );
        // Physical blade contact with sealed gates or stone floor on heavy cleaves!
        const tipX = this.px + this.pFacing * ((isHeavy ? 96 : 74) + wDef.reachAdd * 0.5);
        const wallCheck = this.pointHitsSolidGeometry(tipX, this.py - 42);
        if (wallCheck.hit && this.stoneSparkCooldown <= 0) {
          this.stoneSparkCooldown = 0.22;
          sound.playStoneSpark(wallCheck.isGate);
          this.spawnShards(tipX - this.pFacing * 8, this.py - 42, wallCheck.isGate ? 9 : 6, '#fde68a');
        } else if (isHeavy && this.pGrounded) {
          const groundX = this.px + this.pFacing * (78 + wDef.reachAdd * 0.4);
          this.spawnDustBurst(groundX, this.py, 7, '#a8a092');
          this.spawnShards(groundX, this.py - 4, 5, '#fed7aa');
          this.spawnGroundDecal(groundX, this.py, 58, 'crack');
        }
      }
      if (progress >= hitStart && progress <= hitEnd) {
        const sweepRatio = Math.max(0, Math.min(1, (progress - hitStart) / (hitEnd - hitStart)));
        this.checkPlayerMeleeHits(isHeavy, sweepRatio);
      }
      if (this.actionTimer >= this.actionDuration) this.action = 'IDLE';
    } else if (this.action === 'PARRY') {
      this.actionTimer += dt;
      this.pvx *= Math.pow(0.03, dt);
      if (this.actionTimer >= this.actionDuration) {
        this.action = this.input.shieldHeld && !this.staminaExhausted ? 'BLOCK' : 'IDLE';
      }
    } else if (this.action === 'HEAL') {
      this.actionTimer += dt;
      this.pvx *= Math.pow(0.03, dt);
      if (!this.healApplied && this.actionTimer >= 0.46) {
        this.healApplied = true;
        this.save.estusCount = Math.max(0, this.save.estusCount - 1);
        const amount = getEstusHealAmount(this.save.estusLevel, maxHp);
        this.pHp = Math.min(maxHp, this.pHp + amount);
        sound.playEstus();
        this.spawnShockwave(this.px, this.py - 46, 95, '#fde047', 4);
        this.spawnBurst(this.px, this.py - 46, 26, '#fde047', true);
        this.spawnText(this.px, this.py - 104, `+${amount}`, '#fde047', 21);
      }
      if (this.actionTimer >= this.actionDuration) this.action = 'IDLE';
    } else if (this.action === 'CAST') {
      this.actionTimer += dt;
      this.pvx *= Math.pow(0.035, dt);
      if (!this.castApplied && this.actionTimer >= 0.32) {
        this.castApplied = true;
        this.executeSpell();
      }
      if (this.actionTimer >= this.actionDuration) this.action = 'IDLE';
    } else if (this.action === 'RIPOSTE') {
      this.actionTimer += dt;
      this.pvx = 0;
      if (this.actionTimer >= this.actionDuration) this.action = 'IDLE';
    } else {
      const pauseMult = this.landPauseTimer > 0 ? 0.36 : 1;
      const speedMult = (this.action === 'BLOCK' ? 0.46 : 1) * pauseMult;
      const targetVx = this.input.moveX * BASE_MOVE_SPEED * speedMult;
      const turning = this.input.moveX !== 0 && this.pvx !== 0 && Math.sign(this.input.moveX) !== Math.sign(this.pvx);
      const accel = this.pGrounded ? (turning ? 5.2 : 6.8) : 3.8;
      this.pvx += (targetVx - this.pvx) * Math.min(1, accel * dt);
      if (Math.abs(this.input.moveX) > 0.12 && this.action === 'IDLE') {
        this.pFacing = this.input.moveX > 0 ? 1 : -1;
      }
      if (this.pGrounded && Math.abs(this.pvx) > 48) {
        this.footstepTimer += dt;
        if (this.footstepTimer >= 0.54) {
          this.footstepTimer = 0;
          sound.playFootstep();
        }
      }
    }

    if (
      this.jumpBufferTimer > 0 &&
      this.coyoteTimer > 0 &&
      this.landPauseTimer <= 0 &&
      (this.action === 'IDLE' || this.action === 'BLOCK')
    ) {
      this.pvy = JUMP_VELOCITY;
      this.pGrounded = false;
      this.coyoteTimer = 0;
      this.jumpBufferTimer = 0;
      this.landSquash = 1.1;
      sound.playJump();
      this.spawnDustBurst(this.px, this.py, 7, '#b8b0a0');
    }

    const prevX = this.px;
    const prevY = this.py;
    const prevVy = this.pvy;
    this.wasGrounded = this.pGrounded;
    this.pvy += GRAVITY * dt;
    this.px += this.pvx * dt;
    this.py += this.pvy * dt;

    this.px = Math.max(36, Math.min(WORLD_WIDTH - 48, this.px));
    // Sealed Gate I collision (Amber Sun/Skull Gate — solid tower wall above prevents jumping over!)
    if (!this.lowerShortcutUnlocked && this.py > LOWER_SHORTCUT_GATE_TOP_Y - 10 && this.py <= GROUND_Y + 12) {
      if (this.px > LOWER_SHORTCUT_GATE_X - 28 && this.px < LOWER_SHORTCUT_GATE_X + 26) {
        this.px = this.pvx >= 0 ? LOWER_SHORTCUT_GATE_X - 28 : LOWER_SHORTCUT_GATE_X + 26;
        this.pvx = 0;
      }
    }
    // Sealed Gate II collision (Cerulean Moon/Bell Gate — solid tower wall above prevents jumping over!)
    if (!this.save.shortcutUnlocked && this.py > SHORTCUT_GATE_TOP_Y - 10 && this.py <= GROUND_Y + 12) {
      if (this.px > SHORTCUT_GATE_X - 28 && this.px < SHORTCUT_GATE_X + 26) {
        this.px = this.pvx >= 0 ? SHORTCUT_GATE_X - 28 : SHORTCUT_GATE_X + 26;
        this.pvx = 0;
      }
    }
    if (!this.save.bossDefeated && !this.fogSealed && this.px > FOG_GATE_X - 24) {
      this.px = FOG_GATE_X - 24;
      if (this.pvx > 0) this.pvx = 0;
    }
    if (this.fogSealed) {
      this.px = Math.max(BOSS_ARENA_MIN_X + 26, Math.min(BOSS_ARENA_MAX_X - 26, this.px));
    }

    const halfW = PLAYER_W * 0.36;
    const STEP_UP_HEIGHT = 28;
    let steppedUp = false;

    // 1. Resolve smooth step-ups & solid horizontal walls on all non-one-way stone blocks
    for (const plat of PLATFORMS) {
      if (plat.oneWay) continue;
      if (this.px + halfW <= plat.x || this.px - halfW >= plat.x + plat.w) continue;
      if (this.py <= plat.y + 4 || this.py - PLAYER_H >= plat.y + plat.h) continue;

      if (prevY > plat.y && prevY <= plat.y + STEP_UP_HEIGHT && this.pvy >= -120) {
        // Walk smoothly up stone steps (e.g. 440 -> 416) without ever slipping under the block
        this.py = plat.y;
        this.pvy = 0;
        this.pGrounded = true;
        steppedUp = true;
      } else if (prevY > plat.y + STEP_UP_HEIGHT) {
        if (prevX + halfW <= plat.x + 8) {
          this.px = plat.x - halfW;
          if (this.pvx > 0) this.pvx = 0;
        } else if (prevX - halfW >= plat.x + plat.w - 8) {
          this.px = plat.x + plat.w + halfW;
          if (this.pvx < 0) this.pvx = 0;
        }
      }
    }

    // 2. Resolve top-surface vertical landings (swept segment test prevents high-speed tunneling)
    if (!steppedUp) {
      this.pGrounded = false;
      for (const plat of PLATFORMS) {
        if (this.px + halfW < plat.x || this.px - halfW > plat.x + plat.w) continue;
        if (plat.oneWay && this.dropThroughTimer > 0) continue;
        if (this.pvy >= 0 && prevY <= plat.y + 18 && this.py >= plat.y) {
          this.py = plat.y;
          this.pvy = 0;
          this.pGrounded = true;
          if (!this.wasGrounded && prevVy > 210) {
            const heavy = prevVy > 510;
            this.landSquash = heavy ? 0.76 : 0.88;
            this.spawnDustBurst(this.px, this.py, heavy ? 15 : 7, '#b5ac9d');
            if (heavy) {
              this.landPauseTimer = 0.15;
              this.pvx *= 0.34;
              this.triggerImpact(0.032, 6, 0, 7, 1.0);
              this.spawnShockwave(this.px, this.py - 2, 62, '#cbd5e1', 2.6);
            }
            sound.playLand(heavy);
          }
          break;
        }
      }
    }

    if (this.py > PIT_DEATH_Y) {
      this.applyDamageToPlayer(9999, 0, this.pFacing, false);
    }
  }

  private executeSpell(): void {
    const id = this.save.attunedSpell;
    const def = SPELL_DEFS[id];
    this.pMana = Math.max(0, this.pMana - def.manaCost);
    const spellMul = this.hasTalisman('ember_ring') ? 1.22 : 1.0;
    const mindBonus = (this.save.mind - 10) * 6;

    if (id === 'cinder_bolt') {
      this.projectiles.push({
        id: this.nextProjectileId++,
        owner: 'player',
        kind: 'cinder_bolt',
        x: this.px + this.pFacing * 34,
        y: this.py - 50,
        vx: this.pFacing * 660,
        vy: 0,
        radius: 17,
        damage: Math.round((78 + mindBonus) * spellMul),
        poiseDamage: 24,
        life: 0,
        maxLife: 1.8,
      });
      this.triggerImpact(0.02, 4, -this.pFacing * 6, 0, 1.0);
      this.spawnBurst(this.px + this.pFacing * 32, this.py - 50, 14, '#fb923c', true);
    } else if (id === 'ashen_ward') {
      this.wardActive = true;
      this.pStamina = Math.min(getMaxStamina(this.save.endurance), this.pStamina + 35);
      this.spawnShockwave(this.px, this.py - 48, 86, '#93c5fd', 4);
      this.spawnBurst(this.px, this.py - 48, 22, '#93c5fd', true);
      this.spawnText(this.px, this.py - 104, 'Покров', '#bfdbfe', 17);
    } else if (id === 'ember_wave') {
      this.projectiles.push({
        id: this.nextProjectileId++,
        owner: 'player',
        kind: 'ember_wave',
        x: this.px + this.pFacing * 38,
        y: this.py - 22,
        vx: this.pFacing * 430,
        vy: 0,
        radius: 28,
        damage: Math.round((96 + mindBonus) * spellMul),
        poiseDamage: 50,
        life: 0,
        maxLife: 1.35,
      });
      this.triggerImpact(0.035, 8, -this.pFacing * 10, 0, 1.02);
      this.spawnBurst(this.px + this.pFacing * 36, this.py - 12, 20, '#f97316', true);
    }
  }

  private checkPlayerMeleeHits(heavy: boolean, sweepRatio = 1): void {
    const wDef = WEAPON_DEFS[this.gear.equippedWeapon];
    const maxReach = (heavy ? 122 : 98) + wDef.reachAdd;
    // Hitbox extends organically with the physical arc of the swing
    const reach = maxReach * (0.45 + 0.55 * Math.min(1, sweepRatio * 1.6));
    const fangHeavy = heavy && this.hasTalisman('ashen_fang') ? 1.18 : 1.0;
    const baseDmg = getWeaponDamage(this.save.strength) * wDef.dmgMul * fangHeavy;
    const dmg = Math.round(baseDmg * (heavy ? 1.82 : this.action === 'LIGHT_3' ? 1.34 : 1.0));
    const poiseDmg = Math.round((heavy ? 48 : this.action === 'LIGHT_3' ? 28 : 19) * wDef.poiseMul);

    this.breakDestructiblesNear(this.px + this.pFacing * (reach * 0.58), this.py - 32, reach * 0.52);

    for (const e of this.enemies) {
      if (e.state === 'DEAD' || this.actionHitIds.has(e.id)) continue;
      const dx = (e.x - this.px) * this.pFacing;
      const dy = Math.abs(e.y - this.py);
      if (dx >= -18 && dx <= reach + e.w * 0.42 && dy < e.h + 18) {
        if (!this.hasLineOfSight(this.px, this.py - 46, e.x, e.y - e.h * 0.5)) continue;
        this.actionHitIds.add(e.id);
        this.damageEnemy(e, dmg, poiseDmg, heavy);
      }
    }
  }

  private damageEnemy(e: EnemyEntity, dmg: number, poiseDmg: number, heavy: boolean): void {
    if (e.kind === 'boss' && (this.bossTransition || this.bossDeath)) return;
    const knockDir: 1 | -1 = e.x >= this.px ? 1 : -1;

    // Footman shield guard brace: deflects light hits with metallic sparks; heavy breaks guard!
    if (
      e.kind === 'footman' &&
      e.attackKind === 'guard' &&
      (e.state === 'WINDUP' || e.state === 'RECOVER') &&
      (this.px - e.x) * e.facing > -12
    ) {
      if (!heavy) {
        const reduced = Math.max(4, Math.round(dmg * 0.3));
        e.hp = Math.max(0, e.hp - reduced);
        e.poise = Math.min(e.maxPoise, e.poise + poiseDmg * 0.6);
        e.flashTimer = 0.14;
        e.vx = knockDir * 115;
        e.hurtTimer = 0.1;
        e.hurtDir = knockDir;
        sound.playBlock(false);
        this.triggerImpact(0.045, 5, -knockDir * 6, 0, 1.0);
        this.spawnBurst(e.x - knockDir * 18, e.y - e.h * 0.52, 12, '#e2e8f0', true);
        this.spawnText(e.x, e.y - e.h - 12, `${reduced}`, '#cbd5e1', 16, 'Щит');
        if (e.hp <= 0) this.handleEnemyKilled(e);
        return;
      } else {
        e.poise = Math.min(e.maxPoise, e.poise + poiseDmg * 1.4);
        sound.playBlock(true);
        this.spawnShards(e.x, e.y - e.h * 0.55, 10, '#fde047');
        this.spawnText(e.x, e.y - e.h - 24, 'ПРОБИТ!', '#fde047', 19);
      }
    }

    e.hp = Math.max(0, e.hp - dmg);
    e.flashTimer = 0.18;
    e.poise = Math.min(e.maxPoise, e.poise + poiseDmg);

    // Visceral Souls hit impact & knockback on ALL non-boss enemies
    if (e.kind !== 'boss') {
      e.vx = knockDir * (heavy ? 320 : 195);
      if (heavy && e.grounded) e.vy = -125;
      e.hurtTimer = heavy ? 0.34 : 0.24;
      e.hurtDir = knockDir;
      e.parryableWindow = false;
      this.spawnDustBurst(e.x, e.y, heavy ? 8 : 4, '#a8a29e');
      if (heavy) this.spawnShards(e.x, e.y - e.h * 0.5, 6, '#fde68a');
    }

    this.triggerImpact(
      heavy ? 0.082 : 0.048,
      heavy ? 9.5 : 5,
      knockDir * (heavy ? 11 : 5),
      heavy ? -3 : 0,
      heavy ? 1.024 : 1.005,
    );
    sound.playHit(heavy);
    if (heavy) {
      this.spawnShockwave(e.x, e.y - e.h * 0.52, 92, '#fb923c', 4.5);
      this.critBursts.push({
        x: e.x,
        y: e.y - e.h * 0.55,
        life: 0,
        maxLife: 0.36,
        scale: 0.9,
      });
    }
    this.spawnBurst(e.x, e.y - e.h * 0.55, heavy ? 24 : 13, heavy ? '#fb923c' : '#fde68a', true);
    this.spawnText(e.x, e.y - e.h - 10, `${dmg}`, heavy ? '#fdba74' : '#f5ebd6', heavy ? 23 : 18);

    if (e.hp <= 0) {
      if (e.kind === 'boss') {
        if (e.phase === 1 && !this.bossTransition) {
          this.startBossPhaseTransition(e);
        } else if (e.phase === 2 && !this.bossDeath) {
          this.startBossDeath(e);
        }
        return;
      }
      this.handleEnemyKilled(e);
      return;
    }

    if (e.poise >= e.maxPoise && e.state !== 'STAGGERED') {
      e.state = 'STAGGERED';
      e.staggerTimer = e.kind === 'boss' ? 3.3 : 2.3;
      e.parryableWindow = false;
      e.poise = e.maxPoise;
      sound.playBossStagger();
      this.triggerImpact(0.16, 13, 0, -5, 1.048);
      this.spawnShockwave(e.x, e.y - e.h * 0.5, 165, '#fbbf24', 6);
      this.spawnShards(e.x, e.y - e.h * 0.55, 16, '#fbbf24');
      this.spawnText(e.x, e.y - e.h - 24, 'ОГЛУШЁН!', '#fde047', 23, 'Бей для КРИТА!');
    } else if (e.kind !== 'boss' && e.state !== 'STAGGERED') {
      const midLeapHound = e.kind === 'hound' && e.state === 'ATTACK' && !e.grounded;
      if (!midLeapHound) {
        e.state = 'HURT';
        e.stateTimer = heavy ? 0.38 : 0.26;
      }
    }
  }

  private startBossPhaseTransition(e: EnemyEntity): void {
    e.hp = 0;
    e.hpGhost = 0;
    e.state = 'IDLE';
    e.attackKind = 'phase_roar';
    e.vx = 0;
    e.vy = 0;
    e.parryableWindow = false;
    e.hitPlayerThisSwing = true;
    e.poise = 0;
    e.staggerTimer = 0;
    this.projectiles = [];
    this.bossTransition = {
      bossId: e.id,
      timer: 0,
      duration: 3.5,
      stage: 'kneel',
      pillarSpawned: false,
      ignited: false,
      roared: false,
    };
    sound.playBossStagger();
    this.triggerImpact(0.14, 14, 0, -6, 1.08);
    this.spawnShockwave(e.x, e.y - 88, 200, '#f97316', 7);
    this.spawnBurst(e.x, e.y - 90, 32, '#f97316', true);
  }

  private startBossDeath(e: EnemyEntity): void {
    e.hp = 0;
    e.hpGhost = 0;
    e.state = 'IDLE';
    e.vx = 0;
    e.vy = 0;
    e.parryableWindow = false;
    e.hitPlayerThisSwing = true;
    e.poise = 0;
    e.staggerTimer = 0;
    this.projectiles = [];
    this.bossPillars = [];
    this.bossDeath = {
      bossId: e.id,
      timer: 0,
      duration: 3.8,
      stage: 'kneel',
      bellPlayed: false,
      collapsed: false,
      bannerShown: false,
    };
    this.invulnTimer = Math.max(this.invulnTimer, 1.0);
    this.triggerImpact(0.14, 8, 0, -3, 1.02);
    this.spawnBurst(e.x, e.y - 95, 16, '#fb923c', true);
  }

  private finishBossVictory(e: EnemyEntity): void {
    e.state = 'DEAD';
    e.parryableWindow = false;
    this.save.souls += e.soulsReward;
    this.deadCorpses.push({
      kind: 'boss',
      x: e.x,
      y: GROUND_Y,
      facing: e.facing,
      phase: 2,
      life: 0,
      maxLife: 99999,
    });
    this.spawnText(e.x, GROUND_Y - e.h - 14, `+${e.soulsReward} ДУШ`, '#e9d5ff', 24);
    this.save.bossDefeated = true;
    this.bossActive = false;
    this.fogSealed = false;
    this.unlockTalisman('ashen_fang');
    this.callbacks.onSaveRequested(this.cloneSave());
    this.emitHud();
    this.setScreen('VICTORY');
  }

  private handleEnemyKilled(e: EnemyEntity): void {
    e.state = 'DEAD';
    e.parryableWindow = false;
    this.save.souls += e.soulsReward;
    this.spawnBurst(
      e.x,
      e.y - e.h * 0.5,
      e.kind === 'boss' ? 68 : 24,
      e.kind === 'boss' ? '#f97316' : '#c084fc',
      true,
    );
    this.deadCorpses.push({
      kind: e.kind,
      x: e.x,
      y: e.y,
      facing: e.facing,
      phase: e.phase,
      life: 0,
      maxLife: e.kind === 'boss' ? 3.2 : 1.85,
    });
    this.critBursts.push({
      x: e.x,
      y: e.y - e.h * 0.52,
      life: 0,
      maxLife: 0.52,
      scale: e.kind === 'boss' ? 1.8 : 1.0,
    });
    this.spawnShockwave(e.x, e.y - e.h * 0.5, e.kind === 'boss' ? 240 : 90, e.kind === 'boss' ? '#fb923c' : '#c084fc', 5);
    this.spawnText(e.x, e.y - e.h - 22, `+${e.soulsReward} ДУШ`, '#e9d5ff', e.kind === 'boss' ? 25 : 18);

    if (e.kind === 'boss') {
      this.save.bossDefeated = true;
      this.bossActive = false;
      this.fogSealed = false;
      this.unlockTalisman('ashen_fang');
      sound.playVictory();
      this.spawnBanner('АРБИТР ПОВЕРЖЕН', 'victory', 4.4);
      this.callbacks.onSaveRequested(this.cloneSave());
      setTimeout(() => {
        if (this.save.bossDefeated && this.screen === 'PLAYING') this.setScreen('VICTORY');
      }, 2400);
    }
  }

  private applyDamageToPlayer(
    rawDmg: number,
    burnAdd: number,
    sourceDir: 1 | -1,
    parryable: boolean,
    attacker?: EnemyEntity,
    projectile?: Projectile,
  ): void {
    if (this.action === 'DEAD') return;

    // 1. PARRY!
    if (parryable && this.parryWindowTimer > 0 && rawDmg < 999) {
      this.parryWindowTimer = 0;
      this.parryFlash = 0.65;
      this.parryBurstX = this.px + this.pFacing * 28;
      this.parryBurstY = this.py - 48;
      this.parryBurstLife = 1.0;
      this.invulnTimer = 0.48;
      this.pStamina = Math.min(getMaxStamina(this.save.endurance), this.pStamina + 30);

      this.triggerImpact(0.135, 13, this.pFacing * 14, -4, 1.055);
      sound.playParrySuccess();
      this.spawnShockwave(this.parryBurstX, this.parryBurstY, 135, '#bae6fd', 6);
      this.spawnBurst(this.parryBurstX, this.parryBurstY, 24, '#e0f2fe', true);
      this.spawnText(
        this.px,
        this.py - 110,
        'ПАРИРОВАНИЕ!',
        '#fde047',
        24,
        attacker?.kind === 'boss' ? 'Оглушение босса' : 'Рипост готов',
      );

      if (attacker) {
        if (attacker.kind === 'boss') {
          attacker.poise = Math.min(attacker.maxPoise, attacker.poise + attacker.maxPoise * 0.56);
          attacker.parryableWindow = false;
          if (attacker.poise >= attacker.maxPoise) {
            attacker.state = 'STAGGERED';
            attacker.staggerTimer = 3.3;
            sound.playBossStagger();
            this.spawnShards(attacker.x, attacker.y - 96, 18, '#fbbf24');
            this.spawnText(attacker.x, attacker.y - attacker.h - 28, 'ОГЛУШЁН!', '#fde047', 23);
          } else {
            attacker.state = 'RECOVER';
            attacker.stateTimer = 0.78;
          }
        } else {
          attacker.state = 'STAGGERED';
          attacker.staggerTimer = 2.4;
          attacker.poise = attacker.maxPoise;
          attacker.parryableWindow = false;
          attacker.vx = -sourceDir * 145;
        }
      }

      if (projectile) {
        projectile.owner = 'player';
        projectile.parried = true;
        projectile.vx = -projectile.vx * 1.48;
        projectile.damage = Math.round(projectile.damage * 2.4);
      }
      return;
    }

    if (this.invulnTimer > 0 && rawDmg < 999) return;

    if (this.wardActive && rawDmg < 999) {
      this.wardActive = false;
      sound.playBlock(false);
      this.spawnShockwave(this.px, this.py - 48, 86, '#93c5fd', 4);
      this.spawnBurst(this.px, this.py - 48, 18, '#93c5fd', true);
      this.spawnText(this.px, this.py - 104, 'ПОГЛОЩЕНО', '#bfdbfe', 17);
      this.invulnTimer = 0.3;
      return;
    }

    const facingSource = (attacker ? attacker.x - this.px : projectile ? projectile.x - this.px : 0) * this.pFacing >= -18;
    const ironMul = this.hasTalisman('iron_talisman') ? 0.8 : 1.0;
    const adjRawDmg = rawDmg >= 999 ? rawDmg : Math.max(1, Math.round(rawDmg * ironMul));
    if (this.action === 'BLOCK' && facingSource && adjRawDmg < 999) {
      const bellDisc = this.hasTalisman('bell_seal') ? 0.78 : 1.0;
      const staminaCost = Math.round((18 + adjRawDmg * 0.48) * bellDisc);
      const chip = Math.round(adjRawDmg * (this.hasTalisman('iron_talisman') ? 0.1 : 0.16));
      this.pHp = Math.max(1, this.pHp - chip);
      if (this.pStamina <= staminaCost) {
        this.pStamina = 0;
        this.staminaExhausted = true;
        this.action = 'IDLE';
        this.pvx = -sourceDir * 310;
        this.triggerImpact(0.085, 11, -sourceDir * 15, 0, 1.02);
        sound.playBlock(true);
        this.spawnShards(this.px + this.pFacing * 24, this.py - 48, 12, '#cbd5e1');
        this.spawnText(this.px, this.py - 106, 'ПРОБИТ ЩИТ', '#f87171', 19);
      } else {
        this.pStamina -= staminaCost;
        this.staminaRegenDelay = 0.78;
        this.pvx = -sourceDir * 205;
        this.triggerImpact(0.04, 6.5, -sourceDir * 9, 0, 1.0);
        sound.playBlock(false);
        this.spawnText(this.px, this.py - 104, '- БЛОК', '#cbd5e1', 18);
      }
      this.spawnBurst(this.px + this.pFacing * 24, this.py - 48, 12, '#e2e8f0', false);
      this.invulnTimer = 0.24;
      return;
    }

    // Direct Hit
    this.pHp = Math.max(0, this.pHp - adjRawDmg);
    this.crimsonFlash = 0.6;
    this.hurtTimer = 0.24;
    this.invulnTimer = 0.54;
    this.triggerImpact(0.068, 12, -sourceDir * 14, 4, 1.025);
    this.pvx = -sourceDir * 235;
    sound.playPlayerHurt();
    this.spawnBurst(this.px, this.py - 48, 18, '#ef4444', false);
    this.spawnText(this.px, this.py - 104, adjRawDmg < 999 ? `-${adjRawDmg}` : 'ПАДЕНИЕ', '#fca5a5', 23);

    if (burnAdd > 0 && adjRawDmg < 999) {
      const burnMul = this.hasTalisman('ember_ring') ? 0.65 : 1.0;
      this.burnBuildup = Math.min(100, this.burnBuildup + Math.round(burnAdd * burnMul));
      if (this.burnBuildup >= 100 && this.burnTimer <= 0) {
        this.burnTimer = 4.0;
        this.burnTick = 0;
        this.spawnText(this.px, this.py - 124, 'ОГОНЬ', '#fb923c', 18);
      }
    }

    if (this.pHp <= 0) this.triggerDeath();
  }

  private triggerDeath(): void {
    if (this.action === 'DEAD') return;
    this.action = 'DEAD';
    this.pHp = 0;
    this.save.deaths += 1;

    if (this.save.souls > 0) {
      this.save.hasDroppedSouls = true;
      this.save.droppedSoulsAmount = this.save.souls;
      let dropX = this.py > PIT_DEATH_Y - 20 ? Math.max(120, this.px - 90) : this.px;
      // Never leave dropped souls floating above the chasm
      if (dropX >= 2705 && dropX <= 2815) dropX = 2660;
      const nearestFloor =
        dropX >= CRYPT_MIN_X && dropX <= CRYPT_MAX_X && this.py > GROUND_Y + 45
          ? CRYPT_FLOOR_Y
          : dropX >= CELLAR_MIN_X && dropX <= CELLAR_MAX_X && this.py > GROUND_Y + 40
            ? CELLAR_FLOOR_Y
            : GROUND_Y;
      this.save.droppedSoulsX = dropX;
      this.save.droppedSoulsY = this.py > PIT_DEATH_Y - 20 ? nearestFloor : this.py;
      this.save.souls = 0;
    }

    sound.playDeath();
    this.spawnBanner('ВЫ ПОГИБЛИ', 'death', 3.4);
    this.callbacks.onSaveRequested(this.cloneSave());
    this.setScreen('DEAD');
  }

  // ===================== ENEMY & BOSS AI =====================

  private updateEnemies(dt: number): void {
    for (const e of this.enemies) {
      if (e.state === 'DEAD') continue;
      if (e.hpGhost > e.hp) e.hpGhost = Math.max(e.hp, e.hpGhost - e.maxHp * 0.45 * dt);
      else e.hpGhost = e.hp;

      e.animTime += dt;
      if (e.flashTimer > 0) e.flashTimer -= dt;
      if (e.hurtTimer && e.hurtTimer > 0) e.hurtTimer = Math.max(0, e.hurtTimer - dt);
      if (e.attackCooldown > 0) e.attackCooldown -= dt;

      if (e.state !== 'STAGGERED' && e.poise > 0) {
        e.poise = Math.max(0, e.poise - (e.kind === 'boss' ? 4.2 : 8) * dt);
      }

      if (e.state === 'STAGGERED') {
        e.staggerTimer -= dt;
        e.vx *= Math.pow(0.05, dt);
        if (e.staggerTimer <= 0) {
          e.state = 'CHASE';
          e.poise = 0;
          e.attackCooldown = 0.6;
        }
        this.integrateEnemyPhysics(e, dt);
        continue;
      }

      if (e.state === 'HURT') {
        e.stateTimer -= dt;
        e.vx *= Math.pow(0.08, dt);
        if (e.stateTimer <= 0) e.state = 'CHASE';
        this.integrateEnemyPhysics(e, dt);
        continue;
      }

      if (e.kind === 'boss') this.updateBossAI(e, dt);
      else if (e.kind === 'crossbowman') this.updateCrossbowmanAI(e, dt);
      else if (e.kind === 'hound') this.updateHoundAI(e, dt);
      else this.updateFootmanAI(e, dt);

      this.integrateEnemyPhysics(e, dt);
    }
  }

  private isInBonfireSanctuary(x: number, y: number, yTol = 48, radius = BONFIRE_SAFE_RADIUS): boolean {
    for (const bf of BONFIRES) {
      if (Math.abs(x - bf.x) < radius && Math.abs(y - bf.y) < yTol) return true;
    }
    return false;
  }

  private isTargetSafeFromEnemy(e: EnemyEntity): boolean {
    if (e.kind === 'boss') return false;
    if (this.bossActive || this.px >= FOG_GATE_X - 10) return true;
    return this.isInBonfireSanctuary(this.px, this.py, 48, BONFIRE_SAFE_RADIUS);
  }

  private integrateEnemyPhysics(e: EnemyEntity, dt: number): void {
    const prevX = e.x;
    const prevY = e.y;
    e.vy += GRAVITY * dt;
    e.x += e.vx * dt;
    e.y += e.vy * dt;

    // Sealed Gate I & II physical barrier for enemies
    if (!this.lowerShortcutUnlocked && e.y > LOWER_SHORTCUT_GATE_TOP_Y - 10 && e.y <= GROUND_Y + 12) {
      if (e.x > LOWER_SHORTCUT_GATE_X - 28 && e.x < LOWER_SHORTCUT_GATE_X + 26) {
        e.x = prevX <= LOWER_SHORTCUT_GATE_X ? LOWER_SHORTCUT_GATE_X - 28 : LOWER_SHORTCUT_GATE_X + 26;
        e.vx = 0;
      }
    }
    if (!this.save.shortcutUnlocked && e.y > SHORTCUT_GATE_TOP_Y - 10 && e.y <= GROUND_Y + 12) {
      if (e.x > SHORTCUT_GATE_X - 28 && e.x < SHORTCUT_GATE_X + 26) {
        e.x = prevX <= SHORTCUT_GATE_X ? SHORTCUT_GATE_X - 28 : SHORTCUT_GATE_X + 26;
        e.vx = 0;
      }
    }

    const ENEMY_STEP_UP = 28;
    let steppedUp = false;
    for (const plat of PLATFORMS) {
      if (plat.oneWay) continue;
      if (e.x + 18 <= plat.x || e.x - 18 >= plat.x + plat.w) continue;
      if (e.y <= plat.y + 4 || e.y - e.h >= plat.y + plat.h) continue;
      if (prevY > plat.y && prevY <= plat.y + ENEMY_STEP_UP && e.vy >= -80) {
        e.y = plat.y;
        e.vy = 0;
        e.grounded = true;
        steppedUp = true;
      } else if (prevY > plat.y + ENEMY_STEP_UP) {
        if (prevX + 18 <= plat.x + 8) {
          e.x = plat.x - 18;
          if (e.vx > 0) e.vx = 0;
        } else if (prevX - 18 >= plat.x + plat.w - 8) {
          e.x = plat.x + plat.w + 18;
          if (e.vx < 0) e.vx = 0;
        }
      }
    }

    if (!steppedUp) {
      e.grounded = false;
      for (const plat of PLATFORMS) {
        if (e.x < plat.x + 8 || e.x > plat.x + plat.w - 8) continue;
        if (e.vy >= 0 && prevY <= plat.y + 22 && e.y >= plat.y && e.y <= plat.y + 52) {
          e.y = plat.y;
          e.vy = 0;
          e.grounded = true;
          break;
        }
      }
    }
    if (e.kind === 'boss') {
      e.x = Math.max(BOSS_ARENA_MIN_X + 60, Math.min(BOSS_ARENA_MAX_X - 60, e.x));
    } else {
      // Non-boss enemies can NEVER enter the boss arena past the fog barrier
      const fogLimit = FOG_GATE_X - 42;
      if (e.x > fogLimit) {
        e.x = fogLimit;
        if (e.vx > 0) e.vx = 0;
        if (e.state === 'PATROL') e.facing = -1;
      }

      // Bonfire safe sanctuary barrier: enemies stop strictly outside the glowing circle (same floor only)
      for (const bf of BONFIRES) {
        if (Math.abs(e.y - bf.y) < 48 && Math.abs(e.x - bf.x) < BONFIRE_SAFE_RADIUS) {
          const pushDir = prevX <= bf.x ? -1 : 1;
          e.x = bf.x + pushDir * BONFIRE_SAFE_RADIUS;
          if ((pushDir < 0 && e.vx > 0) || (pushDir > 0 && e.vx < 0)) e.vx = 0;
          if (e.state === 'PATROL') e.facing = pushDir as 1 | -1;
          else if (e.state === 'CHASE') e.state = 'PATROL';
        }
      }

      const homePlat = PLATFORMS.find(
        (p) =>
          Math.abs(p.y - e.spawnY) < 16 &&
          e.spawnX >= p.x &&
          e.spawnX <= p.x + p.w,
      );
      if (homePlat) {
        const minX = homePlat.x + 28;
        const maxX = Math.min(homePlat.x + homePlat.w - 28, fogLimit);
        if (e.x < minX) {
          e.x = minX;
          if (e.vx < 0) e.vx = 0;
        } else if (e.x > maxX) {
          e.x = maxX;
          if (e.vx > 0) e.vx = 0;
        }
      } else {
        e.x = Math.max(e.patrolMinX - 80, Math.min(Math.min(e.patrolMaxX + 80, fogLimit), e.x));
      }
    }
    if (e.y > PIT_DEATH_Y) {
      e.x = e.spawnX;
      e.y = e.spawnY;
      e.vx = 0;
      e.vy = 0;
      e.grounded = true;
    }
  }

  private updateFootmanAI(e: EnemyEntity, dt: number): void {
    const dx = this.px - e.x;
    const dist = Math.abs(dx);
    const sameLevel = Math.abs(this.py - e.y) < 92;
    const targetSafe = this.isTargetSafeFromEnemy(e);
    if (e.state === 'PATROL') {
      e.vx = e.facing * 40;
      if (e.x <= e.patrolMinX) e.facing = 1;
      if (e.x >= e.patrolMaxX) e.facing = -1;
      if (!targetSafe && dist < 360 && sameLevel) e.state = 'CHASE';
    } else if (e.state === 'CHASE') {
      if (targetSafe || dist > 500 || !sameLevel) {
        e.state = 'PATROL';
        return;
      }
      if (Math.abs(dx) > 12) e.facing = dx >= 0 ? 1 : -1;
      if (dist > 106) e.vx = e.facing * 88;
      else {
        e.vx *= Math.pow(0.05, dt);
        if (e.attackCooldown <= 0) {
          const r = Math.random();
          e.hitPlayerThisSwing = false;
          e.parryableWindow = false;
          e.state = 'WINDUP';
          if (r < 0.22 && dist < 135) {
            // Defensive shield guard stance
            e.attackKind = 'guard';
            e.stateTimer = 0.98;
            e.windupDuration = 0.98;
          } else if (r < 0.5) {
            // Delayed overhead cleave (heavy damage, high poise)
            e.attackKind = 'cleave';
            e.stateTimer = 1.16;
            e.windupDuration = 1.16;
          } else if (r < 0.76) {
            // Wide horizontal sweep
            e.attackKind = 'sweep';
            e.stateTimer = 0.82;
            e.windupDuration = 0.82;
          } else {
            // Weighted lunging thrust
            e.attackKind = 'thrust';
            e.stateTimer = 0.72;
            e.windupDuration = 0.72;
          }
        }
      }
    } else if (e.state === 'WINDUP') {
      e.vx *= Math.pow(0.05, dt);
      e.stateTimer -= dt;
      if (e.attackKind === 'guard') {
        e.parryableWindow = false;
        if (Math.abs(dx) > 12) e.facing = dx >= 0 ? 1 : -1;
        if (e.stateTimer <= 0) {
          e.state = 'CHASE';
          e.attackCooldown = 0.45;
        }
        return;
      }
      e.parryableWindow = e.stateTimer < 0.32;
      if (e.stateTimer <= 0) {
        e.state = 'ATTACK';
        e.parryableWindow = true;
        if (e.attackKind === 'cleave') {
          e.stateTimer = 0.34;
          e.vx = e.facing * 160;
          sound.playSwing(true, 'warden_claymore');
          this.slashArcs.push({
            x: e.x + e.facing * 58,
            y: e.y - 54,
            facing: e.facing,
            radius: 68,
            startAngle: -1.6,
            endAngle: 0.9,
            color: '#fde68a',
            glowColor: '#ea580c',
            width: 11,
            life: 0,
            maxLife: 0.25,
            kind: 'heavy',
          });
        } else if (e.attackKind === 'sweep') {
          e.stateTimer = 0.32;
          e.vx = e.facing * 182;
          sound.playSwing(false, 'ashen_sword');
          this.slashArcs.push({
            x: e.x + e.facing * 54,
            y: e.y - 46,
            facing: e.facing,
            radius: 64,
            startAngle: -0.95,
            endAngle: 0.95,
            color: '#e5e7eb',
            glowColor: '#f59e0b',
            width: 9,
            life: 0,
            maxLife: 0.23,
            kind: 'light',
          });
        } else {
          e.stateTimer = 0.3;
          e.vx = e.facing * 215;
          sound.playSwing(false, 'belfry_halberd');
          this.slashArcs.push({
            x: e.x + e.facing * 50,
            y: e.y - 50,
            facing: e.facing,
            radius: 44,
            startAngle: -0.28,
            endAngle: 0.28,
            color: '#e5e7eb',
            glowColor: '#f59e0b',
            width: 7,
            life: 0,
            maxLife: 0.21,
            kind: 'thrust',
          });
        }
      }
    } else if (e.state === 'ATTACK') {
      e.stateTimer -= dt;
      if (!e.hitPlayerThisSwing) {
        const hitDx = (this.px - e.x) * e.facing;
        const reach = e.attackKind === 'cleave' ? 114 : e.attackKind === 'sweep' ? 110 : 98;
        const dmg = e.attackKind === 'cleave' ? 36 : e.attackKind === 'sweep' ? 28 : 24;
        if (
          hitDx > -12 &&
          hitDx < reach &&
          Math.abs(this.py - e.y) < 76 &&
          this.hasLineOfSight(e.x, e.y - e.h * 0.52, this.px, this.py - 44)
        ) {
          e.hitPlayerThisSwing = true;
          this.applyDamageToPlayer(dmg, e.attackKind === 'cleave' ? 12 : 0, -e.facing as 1 | -1, true, e);
        }
      }
      if ((e.state as EnemyState) !== 'ATTACK') return;
      if (e.stateTimer <= 0) {
        e.state = 'RECOVER';
        e.stateTimer = e.attackKind === 'cleave' ? 0.78 : 0.62;
        e.parryableWindow = false;
      }
    } else if (e.state === 'RECOVER') {
      e.vx *= Math.pow(0.08, dt);
      e.stateTimer -= dt;
      if (e.stateTimer <= 0) {
        e.attackCooldown = e.attackKind === 'cleave' ? 1.12 : 0.94;
        e.state = 'CHASE';
      }
    }
  }

  private updateCrossbowmanAI(e: EnemyEntity, dt: number): void {
    const dx = this.px - e.x;
    const dist = Math.abs(dx);
    const targetSafe = this.isTargetSafeFromEnemy(e);
    if (!targetSafe && Math.abs(dx) > 14) e.facing = dx >= 0 ? 1 : -1;
    if (e.state === 'PATROL' || e.state === 'CHASE') {
      e.vx *= Math.pow(0.08, dt);
      if (targetSafe) return;
      const canSeePlayer = this.hasLineOfSight(e.x + e.facing * 22, e.y - 52, this.px, this.py - 46);
      if (dist < 175 && canSeePlayer && e.attackCooldown <= 0 && Math.abs(this.py - e.y) < 78) {
        // Evading leap-back retreat shot when player rushes in!
        e.attackKind = 'retreat_shot';
        e.state = 'ATTACK';
        e.stateTimer = 0.34;
        e.vx = -e.facing * 185;
        e.vy = -245;
        this.projectiles.push({
          id: this.nextProjectileId++,
          owner: 'enemy',
          kind: 'bolt',
          variant: 'retreat',
          x: e.x + e.facing * 26,
          y: e.y - 52,
          vx: e.facing * 375,
          vy: 0,
          radius: 10,
          damage: 24,
          poiseDamage: 0,
          life: 0,
          maxLife: 2.6,
          burn: 22,
        });
        sound.playCrossbow();
        this.spawnBurst(e.x + e.facing * 28, e.y - 52, 8, '#bae6fd', true);
        this.spawnDustBurst(e.x, e.y, 6, '#a8a29e');
        return;
      }
      if (dist < 140 && e.x > e.patrolMinX + 20 && e.x < e.patrolMaxX - 20) e.vx = -e.facing * 72;
      if (dist < 660 && canSeePlayer && Math.abs(this.py - e.y) < 92 && e.attackCooldown <= 0) {
        const useVolley = dist > 230 && Math.random() < 0.42;
        e.attackKind = useVolley ? 'volley' : 'shoot';
        e.state = 'WINDUP';
        e.stateTimer = useVolley ? 1.24 : 0.98;
        e.windupDuration = e.stateTimer;
      }
    } else if (e.state === 'WINDUP') {
      e.vx *= Math.pow(0.04, dt);
      e.stateTimer -= dt;
      if (e.stateTimer <= 0) {
        const speed = e.attackKind === 'volley' ? 360 : 395;
        const yOffsets = e.attackKind === 'volley' ? [-20, 0, 16] : [0];
        const boltVariant = e.attackKind === 'volley' ? 'volley' : 'iron';
        for (const dyOff of yOffsets) {
          this.projectiles.push({
            id: this.nextProjectileId++,
            owner: 'enemy',
            kind: 'bolt',
            variant: boltVariant,
            x: e.x + e.facing * 26,
            y: e.y - 52 + dyOff,
            vx: e.facing * speed,
            vy: 0,
            radius: e.attackKind === 'volley' ? 11 : 10,
            damage: e.attackKind === 'volley' ? 20 : 28,
            poiseDamage: 0,
            life: 0,
            maxLife: 2.8,
            burn: e.attackKind === 'volley' ? 18 : 28,
          });
        }
        sound.playCrossbow();
        // Distinct muzzle flash spark & gunsmoke puff so players immediately read incoming bolts
        this.spawnBurst(
          e.x + e.facing * 28,
          e.y - 52,
          e.attackKind === 'volley' ? 12 : 9,
          e.attackKind === 'volley' ? '#fb923c' : '#fde68a',
          true,
        );
        this.spawnDustBurst(e.x + e.facing * 26, e.y - 52, 3, '#cbd5e1');
        e.state = 'ATTACK';
        e.stateTimer = 0.28;
      }
    } else if (e.state === 'ATTACK') {
      e.stateTimer -= dt;
      if (e.stateTimer <= 0) {
        e.state = 'RECOVER';
        e.stateTimer = e.attackKind === 'volley' ? 0.98 : 0.76;
        e.attackCooldown = e.attackKind === 'volley' ? 2.45 : 2.05;
      }
    } else if (e.state === 'RECOVER') {
      e.stateTimer -= dt;
      if (e.stateTimer <= 0) e.state = 'CHASE';
    }
  }

  private updateHoundAI(e: EnemyEntity, dt: number): void {
    const dx = this.px - e.x;
    const dist = Math.abs(dx);
    const sameLevel = Math.abs(this.py - e.y) < 105;

    if (Math.random() < 0.2) {
      this.particles.push({
        x: e.x + e.facing * 24,
        y: e.y - 34,
        vx: -e.facing * 20,
        vy: -30 - Math.random() * 20,
        size: 3 + Math.random() * 3,
        color: '#f97316',
        alpha: 0.6,
        life: 0,
        maxLife: 0.35,
        gravity: -40,
        kind: 'smoke',
      });
    }

    const targetSafe = this.isTargetSafeFromEnemy(e);
    if (e.state === 'PATROL') {
      e.vx = e.facing * 64;
      if (e.x <= e.patrolMinX) e.facing = 1;
      if (e.x >= e.patrolMaxX) e.facing = -1;
      if (!targetSafe && dist < 430 && sameLevel) e.state = 'CHASE';
    } else if (e.state === 'CHASE') {
      if (targetSafe || dist > 600 || !sameLevel) {
        e.state = 'PATROL';
        return;
      }
      if (Math.abs(dx) > 12) e.facing = dx >= 0 ? 1 : -1;
      if (dist > 190) e.vx = e.facing * 156;
      else if (e.attackCooldown <= 0) {
        const r = Math.random();
        e.hitPlayerThisSwing = false;
        e.comboStep = 0;
        e.state = 'WINDUP';
        if (r < 0.36) {
          // Delayed high-arc pounce leaping over shields
          e.attackKind = 'pounce';
          e.stateTimer = 0.82;
        } else if (r < 0.68 && dist < 130) {
          // Double-snap frenzy bite
          e.attackKind = 'frenzy';
          e.stateTimer = 0.48;
        } else {
          // Classic lunging leap bite
          e.attackKind = 'leap';
          e.stateTimer = 0.56;
        }
        e.windupDuration = e.stateTimer;
        sound.playHoundGrowl();
      } else e.vx = -e.facing * 44;
    } else if (e.state === 'WINDUP') {
      e.vx *= Math.pow(0.05, dt);
      e.stateTimer -= dt;
      e.parryableWindow = e.stateTimer < 0.28;
      if (e.stateTimer <= 0) {
        e.state = 'ATTACK';
        e.parryableWindow = true;
        if (e.attackKind === 'pounce') {
          e.stateTimer = 0.54;
          e.vx = e.facing * 305;
          e.vy = -375;
        } else if (e.attackKind === 'frenzy') {
          e.stateTimer = 0.3;
          e.vx = e.facing * 225;
          e.vy = -115;
        } else {
          e.stateTimer = 0.44;
          e.vx = e.facing * 335;
          e.vy = -280;
        }
        this.spawnBurst(e.x, e.y - 24, 10, '#f97316', true);
      }
    } else if (e.state === 'ATTACK') {
      e.stateTimer -= dt;
      if (!e.hitPlayerThisSwing) {
        if (
          Math.abs(this.px - e.x) < 58 &&
          Math.abs(this.py - e.y) < 66 &&
          this.hasLineOfSight(e.x, e.y - 26, this.px, this.py - 42)
        ) {
          e.hitPlayerThisSwing = true;
          const dmg = e.attackKind === 'pounce' ? 34 : e.attackKind === 'frenzy' ? 20 : 28;
          const burn = e.attackKind === 'frenzy' ? 48 : 34;
          this.applyDamageToPlayer(dmg, burn, -e.facing as 1 | -1, true, e);
        }
      }
      if ((e.state as EnemyState) !== 'ATTACK') return;
      if (e.stateTimer <= 0) {
        if (e.attackKind === 'frenzy' && (e.comboStep ?? 0) === 0) {
          // Second heavy snap!
          e.comboStep = 1;
          e.hitPlayerThisSwing = false;
          if (Math.abs(dx) > 10) e.facing = dx >= 0 ? 1 : -1;
          e.stateTimer = 0.28;
          e.vx = e.facing * 240;
          e.vy = -130;
          sound.playHoundGrowl();
          this.spawnBurst(e.x + e.facing * 22, e.y - 28, 7, '#fb923c', true);
        } else {
          e.state = 'RECOVER';
          e.stateTimer = e.attackKind === 'pounce' ? 0.68 : 0.58;
          e.parryableWindow = false;
        }
      }
    } else if (e.state === 'RECOVER') {
      e.vx *= Math.pow(0.06, dt);
      e.stateTimer -= dt;
      if (e.stateTimer <= 0) {
        e.attackCooldown = 1.08;
        e.state = 'CHASE';
      }
    }
  }

  private updateBossAI(e: EnemyEntity, dt: number): void {
    if (!this.bossActive) {
      e.vx = 0;
      e.facing = -1;
      return;
    }

    const dx = this.px - e.x;
    const dist = Math.abs(dx);
    const speedMult = e.phase === 2 ? 1.24 : 1.0;

    if (Math.random() < (e.phase === 2 ? 0.45 : 0.2)) {
      this.particles.push({
        x: e.x + (Math.random() - 0.5) * 80,
        y: e.y - 20 - Math.random() * 145,
        vx: (Math.random() - 0.5) * 45,
        vy: -55 - Math.random() * 85,
        size: 2.5 + Math.random() * 3.5,
        color: e.phase === 2 ? '#fde047' : '#f97316',
        alpha: 0.9,
        life: 0,
        maxLife: 0.55,
        gravity: -40,
        glow: true,
      });
    }

    if (e.state === 'PATROL' || e.state === 'CHASE' || e.state === 'IDLE') {
      if (Math.abs(dx) > 14) e.facing = dx >= 0 ? 1 : -1;
      if (dist > 165) {
        e.vx = e.facing * 108 * speedMult;
        this.bossStepTimer += dt;
        const stepCadence = e.phase === 2 ? 0.56 : 0.68;
        if (this.bossStepTimer >= stepCadence && e.grounded) {
          this.bossStepTimer = 0;
          sound.playBossStep();
          this.spawnDustBurst(e.x, GROUND_Y, 4, '#9c9284');
        }
      } else {
        e.vx *= Math.pow(0.08, dt);
      }

      if (e.attackCooldown <= 0) {
        const roll = Math.random();
        if (Math.abs(dx) > 6) e.facing = dx >= 0 ? 1 : -1;
        e.hitPlayerThisSwing = false;
        e.leapt = false;
        e.feintStage = 0;
        e.comboStep = 0;

        if (e.phase === 2) {
          // Phase 2: Ferocious heavy Dual Flaming Sword moveset
          if (dist > 310 && roll < 0.42) {
            e.attackKind = 'whirlwind_dash';
            e.state = 'WINDUP';
            e.stateTimer = 0.78;
          } else if (dist > 250 && roll < 0.72) {
            e.attackKind = 'double_jump_slam';
            e.state = 'WINDUP';
            e.stateTimer = 0.6;
          } else if (roll < 0.56) {
            e.attackKind = 'cross_slash';
            e.state = 'WINDUP';
            e.stateTimer = 0.84;
          } else if (roll < 0.8) {
            e.attackKind = 'whirlwind_dash';
            e.state = 'WINDUP';
            e.stateTimer = 0.72;
          } else if (roll < 0.92) {
            e.attackKind = 'double_jump_slam';
            e.state = 'WINDUP';
            e.stateTimer = 0.6;
          } else {
            e.attackKind = 'ember_burst';
            e.state = 'WINDUP';
            e.stateTimer = 0.82;
          }
        } else {
          // Phase 1: Single ember greatsword moveset
          if (dist > 290 && roll < 0.48) {
            e.attackKind = 'jump_slam';
            e.state = 'WINDUP';
            e.stateTimer = 0.72;
          } else if (dist > 200 && roll < 0.72) {
            e.attackKind = 'feint_lunge';
            e.state = 'WINDUP';
            e.stateTimer = 1.24;
            e.feintStage = 1;
          } else if (roll < 0.34) {
            e.attackKind = 'delayed_slam';
            e.state = 'WINDUP';
            e.stateTimer = 1.72;
            e.feintStage = 1;
          } else if (roll < 0.62) {
            e.attackKind = 'heavy_slash';
            e.state = 'WINDUP';
            e.stateTimer = 1.08;
          } else {
            e.attackKind = 'sweep_1';
            e.state = 'WINDUP';
            e.stateTimer = 0.84;
          }
        }
        e.windupDuration = e.stateTimer;
      }
    } else if (e.state === 'WINDUP') {
      e.vx *= Math.pow(0.05, dt);
      e.stateTimer -= dt;

      if (e.attackKind === 'delayed_slam') {
        if (e.stateTimer <= 0.34 && e.feintStage !== 2) {
          e.feintStage = 2;
          e.facing = dx >= 0 ? 1 : -1;
          this.spawnBurst(e.x + e.facing * 26, e.y - 165, 10, '#fef08a', true);
        }
        e.parryableWindow = e.feintStage === 2 && e.stateTimer < 0.24;
      } else if (e.attackKind === 'feint_lunge') {
        if (e.stateTimer <= 0.42 && e.feintStage !== 2) {
          e.feintStage = 2;
          e.facing = dx >= 0 ? 1 : -1;
          this.spawnDustBurst(e.x, e.y, 6, '#9f9687');
        }
        e.parryableWindow = e.feintStage === 2 && e.stateTimer < 0.28;
      } else if (
        (e.attackKind === 'sweep_2' || e.attackKind === 'spin_combo' || e.attackKind === 'double_jump_slam') &&
        e.feintStage === 1
      ) {
        // Telegraphed slow turnaround pause when player rolled behind the boss between combo hits.
        const turnAt = (e.windupDuration ?? 0.7) * 0.48;
        if (e.stateTimer <= turnAt) {
          e.feintStage = 2;
          if (Math.abs(dx) > 8) e.facing = dx >= 0 ? 1 : -1;
          this.spawnDustBurst(e.x, e.y, 8, '#a89f91');
          this.spawnBurst(
            e.x + e.facing * 24,
            e.y - 118,
            7,
            e.phase === 2 ? '#fde047' : '#fb923c',
            true
          );
        }
        e.parryableWindow = false;
      } else {
        e.parryableWindow =
          e.feintStage !== 1 &&
          (e.attackKind === 'heavy_slash' ||
            e.attackKind === 'sweep_1' ||
            e.attackKind === 'sweep_2' ||
            e.attackKind === 'spin_combo' ||
            e.attackKind === 'cross_slash') &&
          e.stateTimer < 0.3;
      }

      if (e.stateTimer <= 0) {
        e.state = 'ATTACK';
        e.feintStage = 0;
        if (e.attackKind === 'cross_slash') {
          e.stateTimer = 0.42;
          e.vx = e.facing * 225;
          e.parryableWindow = true;
          sound.playSwing(true, 'warden_claymore');
          this.spawnShockwave(e.x + e.facing * 72, e.y - 96, 130, '#fde047', 6);
          // Launch horizontal twin-blade fiery X projectile!
          this.projectiles.push({
            id: this.nextProjectileId++,
            owner: 'enemy',
            kind: 'boss_x_wave',
            x: e.x + e.facing * 68,
            y: GROUND_Y - 56,
            vx: e.facing * 390,
            vy: 0,
            radius: 34,
            damage: 42,
            poiseDamage: 0,
            life: 0,
            maxLife: 2.2,
            burn: 38,
          });
        } else if (e.attackKind === 'whirlwind_dash') {
          e.stateTimer = 0.84;
          e.vx = e.facing * 435;
          e.parryableWindow = false;
          sound.playSwing(true, 'warden_claymore');
          this.spawnShockwave(e.x, e.y - 80, 140, '#f97316', 5);
        } else if (e.attackKind === 'double_jump_slam') {
          e.stateTimer = 0.82;
          e.vy = -565;
          e.vx = Math.max(-365, Math.min(365, dx * 1.25));
          if (Math.abs(e.vx) > 10) e.facing = e.vx >= 0 ? 1 : -1;
          e.parryableWindow = false;
          e.leapt = false;
          sound.playJump();
        } else if (e.attackKind === 'delayed_slam') {
          e.stateTimer = 0.4;
          e.vx = e.facing * 185;
          e.parryableWindow = true;
          sound.playSwing(true, 'warden_claymore');
          this.slashArcs.push({
            x: e.x + e.facing * 88,
            y: e.y - 84,
            facing: e.facing,
            radius: 126,
            startAngle: -1.75,
            endAngle: 1.05,
            color: '#fffbeb',
            glowColor: '#f97316',
            width: 20,
            life: 0,
            maxLife: 0.28,
            kind: 'boss',
          });
        } else if (e.attackKind === 'feint_lunge') {
          e.stateTimer = 0.3;
          e.vx = e.facing * 435;
          e.parryableWindow = true;
          sound.playSwing(true);
          this.slashArcs.push({
            x: e.x + e.facing * 84,
            y: e.y - 80,
            facing: e.facing,
            radius: 96,
            startAngle: -0.35,
            endAngle: 0.35,
            color: '#fef08a',
            glowColor: '#ea580c',
            width: 15,
            life: 0,
            maxLife: 0.24,
            kind: 'boss',
          });
        } else if (e.attackKind === 'spin_combo') {
          e.stateTimer = 0.32;
          e.vx = e.facing * 270;
          e.parryableWindow = true;
          sound.playSwing(true);
          this.slashArcs.push({
            x: e.x + e.facing * 78,
            y: e.y - 78,
            facing: e.facing,
            radius: 118,
            startAngle: 1.0,
            endAngle: -1.1,
            color: '#fff7ed',
            glowColor: '#dc2626',
            width: 16,
            life: 0,
            maxLife: 0.25,
            kind: 'boss',
          });
        } else if (e.attackKind === 'heavy_slash') {
          e.stateTimer = 0.3;
          e.vx = e.facing * 235;
          e.parryableWindow = true;
          sound.playSwing(true);
          this.slashArcs.push({
            x: e.x + e.facing * 78,
            y: e.y - 80,
            facing: e.facing,
            radius: 112,
            startAngle: -1.65,
            endAngle: 0.95,
            color: '#fff7ed',
            glowColor: '#f97316',
            width: 18,
            life: 0,
            maxLife: 0.26,
            kind: 'boss',
          });
        } else if (e.attackKind === 'sweep_1' || e.attackKind === 'sweep_2') {
          e.stateTimer = 0.28;
          e.vx = e.facing * 260;
          e.parryableWindow = true;
          sound.playSwing(true);
          this.slashArcs.push({
            x: e.x + e.facing * 74,
            y: e.y - 76,
            facing: e.facing,
            radius: 102,
            startAngle: e.attackKind === 'sweep_2' ? 0.85 : -0.85,
            endAngle: e.attackKind === 'sweep_2' ? -0.85 : 0.85,
            color: '#ffedd5',
            glowColor: '#ea580c',
            width: 14,
            life: 0,
            maxLife: 0.22,
            kind: 'boss',
          });
        } else if (e.attackKind === 'jump_slam') {
          e.stateTimer = 0.72;
          e.vy = -595;
          e.vx = Math.max(-445, Math.min(445, dx * 1.45));
          if (Math.abs(e.vx) > 10) e.facing = e.vx >= 0 ? 1 : -1;
          e.parryableWindow = false;
          sound.playJump();
        } else if (e.attackKind === 'ember_burst') {
          e.stateTimer = 0.35;
          sound.playSpellCast();
          this.triggerImpact(0.06, 12, 0, -5, 1.03);
          this.spawnShockwave(e.x, e.y - 50, 190, '#f97316', 6);
          this.spawnBurst(e.x, e.y - 60, 36, '#fb923c', true);
          for (const dir of [-1, 1] as const) {
            this.projectiles.push({
              id: this.nextProjectileId++,
              owner: 'enemy',
              kind: 'boss_wave',
              x: e.x + dir * 40,
              y: GROUND_Y - 2,
              vx: dir * 410,
              vy: 0,
              radius: 26,
              damage: 36,
              poiseDamage: 0,
              life: 0,
              maxLife: 1.9,
              burn: 42,
            });
          }
        }
      }
    } else if (e.state === 'ATTACK') {
      e.stateTimer -= dt;
      if (e.attackKind === 'whirlwind_dash') {
        e.vx = e.facing * 435;
        if (Math.random() < 0.75) {
          this.spawnBurst(e.x, e.y - 64 + (Math.random() - 0.5) * 60, 3, '#fde047', true);
        }
        if (Math.random() < 0.25) {
          this.spawnGroundDecal(e.x, GROUND_Y, 64, 'scorch');
        }
        if (!e.hitPlayerThisSwing && Math.abs(this.px - e.x) < 118 && Math.abs(this.py - e.y) < 108) {
          e.hitPlayerThisSwing = true;
          this.applyDamageToPlayer(44, 34, this.px >= e.x ? -1 : 1, false, e);
        }
      } else if (e.attackKind === 'jump_slam' || e.attackKind === 'double_jump_slam') {
        const isDouble = e.attackKind === 'double_jump_slam';
        if (!e.leapt && e.grounded && e.stateTimer < 0.62) {
          e.leapt = true;
          this.triggerImpact(0.095, 16, 0, 14, 1.045);
          sound.playBossSlam();
          this.spawnShockwave(e.x, GROUND_Y - 6, isDouble ? 210 : 180, '#f97316', 7);
          this.spawnBurst(e.x, GROUND_Y - 6, isDouble ? 44 : 34, '#fde047', true);
          this.spawnDustBurst(e.x, GROUND_Y, 18, '#a3998b');
          this.spawnGroundDecal(e.x, GROUND_Y, isDouble ? 168 : 136, 'scorch');
          this.spawnGroundDecal(e.x, GROUND_Y, isDouble ? 142 : 118, 'crack');
          this.volcanoErupts.push({ x: e.x, y: GROUND_Y, life: 0, maxLife: 0.56, scale: isDouble ? 1.25 : 1.05 });
          for (const dir of [-1, 1] as const) {
            this.projectiles.push({
              id: this.nextProjectileId++,
              owner: 'enemy',
              kind: 'boss_wave',
              x: e.x + dir * 46,
              y: GROUND_Y - 2,
              vx: dir * (isDouble ? 420 : 360),
              vy: 0,
              radius: 25,
              damage: isDouble ? 36 : 32,
              poiseDamage: 0,
              life: 0,
              maxLife: 1.65,
              burn: 36,
            });
          }
          if (Math.abs(this.px - e.x) < (isDouble ? 132 : 118) && Math.abs(this.py - e.y) < 82) {
            this.applyDamageToPlayer(isDouble ? 48 : 44, 38, this.px >= e.x ? -1 : 1, false, e);
          }
        }
      } else if (e.attackKind !== 'ember_burst' && !e.hitPlayerThisSwing) {
        const hitDx = (this.px - e.x) * e.facing;
        const reach =
          e.attackKind === 'cross_slash'
            ? 190
            : e.attackKind === 'delayed_slam'
              ? 182
              : e.attackKind === 'heavy_slash' || e.attackKind === 'spin_combo'
                ? 168
                : 152;
        if (hitDx > -22 && hitDx < reach && Math.abs(this.py - e.y) < 126) {
          e.hitPlayerThisSwing = true;
          const dmg =
            e.attackKind === 'cross_slash'
              ? 52
              : e.attackKind === 'delayed_slam'
                ? 56
                : e.attackKind === 'heavy_slash'
                  ? 46
                  : e.attackKind === 'spin_combo'
                    ? 38
                    : 34;
          this.applyDamageToPlayer(dmg, 34, -e.facing as 1 | -1, true, e);
        }
      }

      if ((e.state as EnemyState) !== 'ATTACK') return;

      if (e.stateTimer <= 0) {
        e.parryableWindow = false;
        const playerBehind = (this.px - e.x) * e.facing < -12;
        if (e.attackKind === 'double_jump_slam' && (e.comboStep ?? 0) === 0) {
          // Chain into the 2nd meteor slam; pause & telegraph turnaround if player dodged behind.
          e.comboStep = 1;
          e.hitPlayerThisSwing = false;
          e.leapt = false;
          e.state = 'WINDUP';
          if (playerBehind) {
            e.feintStage = 1;
            e.stateTimer = 0.6;
            this.spawnDustBurst(e.x, e.y, 6, '#9f9687');
          } else {
            e.feintStage = 0;
            e.stateTimer = 0.28;
          }
          e.windupDuration = e.stateTimer;
        } else if (e.attackKind === 'sweep_1') {
          e.attackKind = 'sweep_2';
          e.hitPlayerThisSwing = false;
          e.state = 'WINDUP';
          const base = e.phase === 2 ? 0.36 : 0.44;
          if (playerBehind) {
            e.feintStage = 1;
            e.stateTimer = base + (e.phase === 2 ? 0.34 : 0.42);
            this.spawnDustBurst(e.x, e.y, 5, '#9f9687');
          } else {
            e.feintStage = 0;
            e.stateTimer = base;
          }
          e.windupDuration = e.stateTimer;
        } else if (e.attackKind === 'feint_lunge') {
          e.attackKind = 'spin_combo';
          e.hitPlayerThisSwing = false;
          e.state = 'WINDUP';
          const base = e.phase === 2 ? 0.34 : 0.42;
          if (playerBehind) {
            e.feintStage = 1;
            e.stateTimer = base + (e.phase === 2 ? 0.34 : 0.42);
            this.spawnDustBurst(e.x, e.y, 5, '#9f9687');
          } else {
            e.feintStage = 0;
            e.stateTimer = base;
          }
          e.windupDuration = e.stateTimer;
        } else {
          if (e.attackKind === 'heavy_slash' || e.attackKind === 'delayed_slam') {
            this.triggerImpact(0.045, 11, 0, 9, 1.01);
            const impactX = e.x + e.facing * 102;
            this.spawnShockwave(impactX, GROUND_Y - 6, e.attackKind === 'delayed_slam' ? 165 : 110, '#fb923c', 5);
            this.spawnBurst(impactX, GROUND_Y - 6, e.attackKind === 'delayed_slam' ? 30 : 20, '#fb923c', true);
            if (e.attackKind === 'delayed_slam') {
              this.spawnGroundDecal(impactX, GROUND_Y, 124, 'scorch');
              this.spawnGroundDecal(impactX, GROUND_Y, 96, 'crack');
              this.volcanoErupts.push({ x: impactX, y: GROUND_Y, life: 0, maxLife: 0.42, scale: 0.92 });
              for (const dir of [-1, 1] as const) {
                this.projectiles.push({
                  id: this.nextProjectileId++,
                  owner: 'enemy',
                  kind: 'boss_wave',
                  x: impactX + dir * 24,
                  y: GROUND_Y - 2,
                  vx: dir * 320,
                  vy: 0,
                  radius: 24,
                  damage: 28,
                  poiseDamage: 0,
                  life: 0,
                  maxLife: 1.45,
                  burn: 32,
                });
              }
            }
          }
          e.feintStage = 0;
          e.state = 'RECOVER';
          e.stateTimer = e.phase === 2 ? 0.5 : 0.78;
        }
      }
    } else if (e.state === 'RECOVER') {
      e.vx *= Math.pow(0.06, dt);
      e.stateTimer -= dt;
      if (e.stateTimer <= 0) {
        e.attackCooldown = e.phase === 2 ? 0.48 : 0.85;
        e.state = 'CHASE';
      }
    }
  }

  private updateProjectiles(dt: number): void {
    for (let i = this.projectiles.length - 1; i >= 0; i--) {
      const p = this.projectiles[i];
      const prevX = p.x;
      p.life += dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;

      if (p.kind === 'bolt') {
        // Noticeable bright glint + smoke/ember wake so single enemy bolts read immediately!
        if (Math.random() < 0.85) {
          const isVolley = p.variant === 'volley';
          const isRetreat = p.variant === 'retreat';
          this.particles.push({
            x: p.x - Math.sign(p.vx) * 14,
            y: p.y + (Math.random() - 0.5) * 4,
            vx: -p.vx * 0.08,
            vy: (Math.random() - 0.5) * 18,
            size: isVolley ? 2.6 + Math.random() * 2 : 2.1 + Math.random() * 1.6,
            color: isVolley ? '#fb923c' : isRetreat ? '#bae6fd' : '#fde68a',
            alpha: 0.78,
            life: 0,
            maxLife: 0.24,
            gravity: 0,
            glow: true,
          });
        }
      } else if (Math.random() < 0.78) {
        this.particles.push({
          x: p.x + (Math.random() - 0.5) * p.radius,
          y: p.y + (Math.random() - 0.5) * p.radius,
          vx: -p.vx * 0.14,
          vy: -42 - Math.random() * 54,
          size: 2.5 + Math.random() * 3.8,
          color: p.kind === 'cinder_bolt' ? '#fde047' : '#f97316',
          alpha: 0.9,
          life: 0,
          maxLife: 0.3,
          gravity: -20,
          glow: true,
        });
      }

      let remove = p.life >= p.maxLife || p.x < -100 || p.x > WORLD_WIDTH + 100;

      // Ground-hugging fire waves leave subtle scorch trails and stop at open chasm edges!
      if (!remove && (p.kind === 'ember_wave' || p.kind === 'boss_wave')) {
        const floorY = this.findFloorUnder(p.x, p.y - 10);
        if (floorY === null || floorY - p.y > 54) {
          remove = true;
          this.spawnBurst(p.x, p.y, 8, '#f97316', true);
        } else if (Math.random() < 0.12) {
          this.spawnGroundDecal(p.x, floorY, p.kind === 'boss_wave' ? 68 : 44, 'scorch');
          this.spawnDustBurst(p.x, floorY, 1, '#9c9284');
        }
      }

      // Real solid wall, platform & sealed gate collision for ALL projectiles
      if (!remove) {
        const col = this.pointHitsSolidGeometry(p.x, p.y);
        if (col.hit) {
          remove = true;
          if (col.isGate) {
            sound.playStoneSpark(true);
            this.spawnShards(p.x, p.y, 7, '#fde68a');
          } else {
            this.spawnBurst(p.x, p.y, p.kind === 'bolt' ? 5 : 12, p.kind === 'bolt' ? '#d6d3d1' : '#fb923c', p.kind !== 'bolt');
            this.spawnDustBurst(p.x, p.y, 3, '#a8a29e');
          }
        }
      }

      // Player projectiles also smash barrels, crates & funerary urns!
      if (!remove && p.owner === 'player') {
        this.breakDestructiblesNear(p.x, p.y, p.radius + 8);
      }

      // Boss arena fog gate isolation: enemy projectiles can NEVER cross the fog barrier either way
      if (
        !remove &&
        p.owner === 'enemy' &&
        ((prevX < FOG_GATE_X && p.x >= FOG_GATE_X) || (prevX >= FOG_GATE_X && p.x < FOG_GATE_X))
      ) {
        remove = true;
        this.spawnBurst(FOG_GATE_X, p.y, 10, '#cbd5e1', true);
        this.spawnDustBurst(FOG_GATE_X, p.y, 4, '#94a3b8');
      }

      // Bonfire safe sanctuary: enemy projectiles dissolve with warm golden ash on entering (same floor band only)
      if (!remove && p.owner === 'enemy') {
        for (const bf of BONFIRES) {
          if (Math.abs(p.x - bf.x) < BONFIRE_SAFE_RADIUS && p.y >= bf.y - 125 && p.y <= bf.y + 18) {
            remove = true;
            this.spawnBurst(p.x, p.y, 8, '#fbbf24', true);
            this.spawnDustBurst(p.x, p.y, 3, '#d6d3d1');
            break;
          }
        }
      }

      if (!remove && p.owner === 'enemy') {
        const rollingThrough = this.action === 'ROLL' && this.invulnTimer > 0;
        if (
          !rollingThrough &&
          Math.abs(p.x - this.px) < p.radius + PLAYER_W * 0.38 &&
          p.y >= this.py - PLAYER_H + 8 &&
          p.y <= this.py + 8
        ) {
          this.applyDamageToPlayer(p.damage, p.burn ?? 0, p.vx >= 0 ? -1 : 1, p.kind === 'bolt', undefined, p);
          if (!p.parried) remove = true;
        }
      } else if (!remove && p.owner === 'player') {
        for (const e of this.enemies) {
          if (e.state === 'DEAD') continue;
          if (
            Math.abs(p.x - e.x) < p.radius + e.w * 0.48 &&
            p.y >= e.y - e.h &&
            p.y <= e.y + 10
          ) {
            this.damageEnemy(e, p.damage, p.poiseDamage, p.kind !== 'bolt');
            if (p.kind !== 'ember_wave') {
              remove = true;
              break;
            }
          }
        }
      }

      if (remove) this.projectiles.splice(i, 1);
    }
  }

  private updateFx(dt: number): void {
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const pt = this.particles[i];
      pt.life += dt;
      const prevY = pt.y;
      pt.vy += pt.gravity * dt;
      pt.x += pt.vx * dt;
      pt.y += pt.vy * dt;
      if (pt.rot !== undefined && pt.vrot !== undefined) pt.rot += pt.vrot * dt;

      // Realistic floor bounce for physical shards, wood splinters & ceramic urn chips
      if (
        (pt.kind === 'shard' || pt.kind === 'wood' || pt.kind === 'ceramic') &&
        pt.vy > 0
      ) {
        const floorY = this.findFloorUnder(pt.x, prevY - 2);
        if (floorY !== null && prevY <= floorY + 6 && pt.y >= floorY) {
          pt.y = floorY - 1;
          pt.vy = -pt.vy * (pt.bounce ?? 0.34);
          pt.vx *= 0.68;
          if (pt.vrot !== undefined) pt.vrot *= 0.6;
        }
      }

      if (pt.kind === 'smoke') pt.size += 16 * dt;
      pt.alpha = Math.max(0, (pt.kind === 'smoke' ? 0.45 : 1) * (1 - pt.life / pt.maxLife));
      if (pt.life >= pt.maxLife) this.particles.splice(i, 1);
    }

    for (let i = this.shockwaves.length - 1; i >= 0; i--) {
      const sw = this.shockwaves[i];
      sw.life += dt;
      sw.radius = sw.maxRadius * (1 - Math.pow(1 - sw.life / sw.maxLife, 3));
      if (sw.life >= sw.maxLife) this.shockwaves.splice(i, 1);
    }

    for (let i = this.slashArcs.length - 1; i >= 0; i--) {
      this.slashArcs[i].life += dt;
      if (this.slashArcs[i].life >= this.slashArcs[i].maxLife) this.slashArcs.splice(i, 1);
    }

    for (let i = this.combatTexts.length - 1; i >= 0; i--) {
      const ct = this.combatTexts[i];
      ct.life += dt;
      ct.y += ct.vy * dt;
      ct.vy *= Math.pow(0.22, dt);
      if (ct.life >= ct.maxLife) this.combatTexts.splice(i, 1);
    }
  }

  private updateCamera(dt: number): void {
    const scale = this.computeViewScale(this.viewW, this.viewH);
    const logicalW = this.viewW / scale;
    const logicalH = this.viewH / scale;
    const isMobileHeight = this.viewH <= 540;
    let targetX = this.px - logicalW * (isMobileHeight ? 0.44 : 0.42) + this.pFacing * (isMobileHeight ? 42 : 52);
    let focusY = this.bossActive ? GROUND_Y - (isMobileHeight ? 54 : 64) : this.py - (isMobileHeight ? 48 : 56);
    if (this.bossTransition) {
      const boss = this.enemies.find((e) => e.id === this.bossTransition?.bossId);
      if (boss) {
        targetX = Math.max(
          BOSS_ARENA_MIN_X - 40,
          Math.min(BOSS_ARENA_MAX_X - logicalW + 40, boss.x - logicalW * 0.5),
        );
        focusY = boss.y - 96;
        const z = this.bossTransition.stage === 'settle' ? 1.0 : 1.26;
        this.targetZoom += (z - this.targetZoom) * Math.min(1, dt * 4.5);
      }
    } else if (this.bossDeath) {
      const boss = this.enemies.find((e) => e.id === this.bossDeath?.bossId);
      if (boss) {
        targetX = Math.max(
          BOSS_ARENA_MIN_X - 40,
          Math.min(BOSS_ARENA_MAX_X - logicalW + 40, boss.x - logicalW * 0.5),
        );
        focusY = boss.y - 82;
        this.targetZoom += (1.16 - this.targetZoom) * Math.min(1, dt * 3.0);
      }
    } else if (this.gateCutscene) {
      targetX = Math.max(0, Math.min(WORLD_WIDTH - logicalW, this.gateCutscene.targetX - logicalW * 0.5));
      focusY = this.gateCutscene.targetY;
    } else if (this.bossActive) {
      targetX = Math.max(
        BOSS_ARENA_MIN_X - 20,
        Math.min(BOSS_ARENA_MAX_X - logicalW + 20, (this.px + 9780) * 0.5 - logicalW * 0.5),
      );
    } else {
      targetX = Math.max(0, Math.min(WORLD_WIDTH - logicalW, targetX));
    }
    const camLerp = this.bossTransition ? 5.2 : this.bossDeath ? 3.2 : this.gateCutscene ? 4.4 : 6.5;
    this.camX += (targetX - this.camX) * Math.min(1, dt * camLerp);

    // Smooth vertical camera tracking from deep Branch A crypt (y=720) up to Branch B Bell-Tower (y=128)
    const minCamY = -220;
    const maxCamY = Math.max(0, 845 - logicalH);
    const rawTargetY = focusY - logicalH * this.computeVerticalFocusRatio(this.viewH);
    const targetY = Math.max(minCamY, Math.min(maxCamY, rawTargetY));
    this.camY += (targetY - this.camY) * Math.min(1, dt * (this.gateCutscene || this.bossTransition || this.bossDeath ? 4.0 : 5.8));
  }

  private emitHud(): void {
    const boss = this.enemies.find((e) => e.kind === 'boss');
    this.callbacks.onHudUpdate({
      hp: Math.round(this.pHp),
      maxHp: getMaxHp(this.save.vigor),
      hpGhost: Math.round(this.pHpGhost),
      stamina: Math.round(this.pStamina),
      maxStamina: getMaxStamina(this.save.endurance),
      mana: Math.round(this.pMana),
      maxMana: getMaxMana(this.save.mind),
      souls: this.save.souls,
      estusCount: this.save.estusCount,
      estusMax: this.save.estusMax,
      attunedSpell: this.save.attunedSpell,
      wardActive: this.wardActive,
      burnBuildup: Math.round(this.burnBuildup),
      isBurned: this.burnTimer > 0,
      staminaExhausted: this.staminaExhausted,
      shieldState: this.action === 'PARRY' ? 'PARRY' : this.action === 'BLOCK' ? 'BLOCK' : 'IDLE',
      parryReadyHint: this.enemies.some((e) => e.state !== 'DEAD' && e.parryableWindow && Math.abs(e.x - this.px) < 220),
      riposteAvailable: this.findRiposteTarget() !== null,
      interactPrompt: this.getInteractPrompt(),
      activeBanner: this.activeBanner,
      bossActive: Boolean(this.bossActive && boss && boss.state !== 'DEAD'),
      bossName: boss?.phase === 2 ? 'Арбитр Пламени' : (boss?.name ?? 'Арбитр Пепла'),
      bossHp: Math.round(boss?.hp ?? 0),
      bossMaxHp: boss?.maxHp ?? 1250,
      bossHpGhost: Math.round(boss?.hpGhost ?? 0),
      bossStagger: Math.round(boss?.poise ?? 0),
      bossMaxStagger: boss?.maxPoise ?? 150,
      bossStaggered: boss?.state === 'STAGGERED',
      bossPhase: boss?.phase ?? 1,
      bossTransitioning: Boolean(this.bossTransition),
      bossDying: Boolean(this.bossDeath),
      regionName:
        this.px >= FOG_GATE_X - 40
          ? 'Разрушенный собор'
          : this.px >= COURTYARD_END_X
            ? 'Преддверие собора'
            : this.px >= 5620
              ? 'Двор Колокольни'
              : this.px >= 3940 && this.py < 365
                ? 'Башня Колокольни (Ветка II)'
                : this.px >= CELLAR_MIN_X && this.px <= CELLAR_MAX_X && this.py > GROUND_Y + 35
                  ? 'Усыпальница часовни'
                  : this.px >= 3320
                    ? 'Расколотый акведук'
                    : this.px >= CRYPT_MIN_X && this.px <= CRYPT_MAX_X && this.py > GROUND_Y + 40
                      ? 'Подземный склеп (Ветка I)'
                      : 'Западный форпост',
      saveData: this.cloneSave(),
      canFastTravel: this.save.litBonfires.length >= 2,
      activeZone: this.getActiveZone(),
      gear: {
        unlockedWeapons: [...this.gear.unlockedWeapons],
        equippedWeapon: this.gear.equippedWeapon,
        unlockedTalismans: [...this.gear.unlockedTalismans],
        equippedTalismans: [...this.gear.equippedTalismans],
      },
    });
  }

  // ===================== RENDERING =====================

  private render(): void {
    const ctx = this.ctx;
    const w = this.viewW;
    const h = this.viewH;

    ctx.fillStyle = '#0c0d14';
    ctx.fillRect(0, 0, w, h);

    // Crossfade smoothly from exterior Ashlit Bridge vista to ruined Gothic Cathedral interior
    const rawMix = Math.max(0, Math.min(1, (this.camX - 8100) / (9020 - 8100)));
    const cathedralMix = rawMix * rawMix * (3 - 2 * rawMix);

    const camYNorm = Math.max(-0.5, Math.min(0.5, (this.camY - 40) / 380));
    const isWideMobile = w / Math.max(1, h) > 1.85;
    if (this.assets.bg && cathedralMix < 0.995) {
      const bg = this.assets.bg;
      const bgScale = Math.max(h / bg.height, w / bg.width) * (isWideMobile ? 1.12 : 1.28);
      const drawW = bg.width * bgScale;
      const drawH = bg.height * bgScale;
      const maxPan = Math.max(1, drawW - w);
      const panRatio = Math.max(0, Math.min(1, this.camX / Math.max(1, WORLD_WIDTH - 900)));
      const bgY = (h - drawH) * 0.5 - camYNorm * (drawH - h) * 0.5;
      ctx.drawImage(bg, -panRatio * maxPan, bgY, drawW, drawH);
    }

    if (this.assets.cathedralBg && cathedralMix > 0.005) {
      const cbg = this.assets.cathedralBg;
      const cScale = Math.max(h / cbg.height, w / cbg.width) * (isWideMobile ? 1.08 : 1.22);
      const cW = cbg.width * cScale;
      const cH = cbg.height * cScale;
      const cMaxPan = Math.max(1, cW - w);
      const cRatio = Math.max(0, Math.min(1, (this.camX - 8300) / Math.max(1, WORLD_WIDTH - 8300 - w * 0.6)));
      const cY = (h - cH) * 0.5 - camYNorm * (cH - h) * 0.42;
      ctx.save();
      ctx.globalAlpha = cathedralMix;
      ctx.drawImage(cbg, -cRatio * cMaxPan, cY, cW, cH);
      ctx.restore();
    }

    // Zone-specific atmospheric haze & volumetric light shafts
    const activeZone = this.getActiveZone();
    const veil = ctx.createLinearGradient(0, 0, 0, h);
    if (activeZone === 'crypt') {
      veil.addColorStop(0, 'rgba(6,13,15,0.56)');
      veil.addColorStop(0.55, 'rgba(10,20,22,0.40)');
      veil.addColorStop(1, 'rgba(4,9,11,0.84)');
    } else if (activeZone === 'tower') {
      veil.addColorStop(0, 'rgba(7,12,24,0.48)');
      veil.addColorStop(0.55, 'rgba(12,20,38,0.32)');
      veil.addColorStop(1, 'rgba(5,9,18,0.78)');
    } else if (activeZone === 'cathedral') {
      veil.addColorStop(0, 'rgba(16,10,8,0.44)');
      veil.addColorStop(0.55, 'rgba(18,12,14,0.30)');
      veil.addColorStop(1, 'rgba(8,6,9,0.76)');
    } else {
      veil.addColorStop(0, 'rgba(8,9,14,0.46)');
      veil.addColorStop(0.55, 'rgba(12,14,22,0.32)');
      veil.addColorStop(1, 'rgba(6,7,11,0.78)');
    }
    ctx.fillStyle = veil;
    ctx.fillRect(0, 0, w, h);

    // Subtle volumetric light rays tailored to the active zone
    ctx.save();
    for (let i = 0; i < 4; i++) {
      const raySpeed = activeZone === 'tower' ? 0.06 : 0.04;
      const rx = w * (0.24 + i * 0.18) - (this.camX * raySpeed) % 190;
      const slant = activeZone === 'tower' ? 190 : activeZone === 'crypt' ? 70 : 140;
      const rg = ctx.createLinearGradient(rx, 0, rx - slant, h);
      if (activeZone === 'crypt') {
        rg.addColorStop(0, 'rgba(110, 168, 152, 0.07)');
        rg.addColorStop(0.55, 'rgba(72, 118, 112, 0.025)');
      } else if (activeZone === 'tower') {
        rg.addColorStop(0, 'rgba(147, 197, 253, 0.08)');
        rg.addColorStop(0.55, 'rgba(59, 130, 246, 0.028)');
      } else if (activeZone === 'cathedral') {
        rg.addColorStop(0, 'rgba(253, 186, 116, 0.085)');
        rg.addColorStop(0.5, 'rgba(217, 119, 6, 0.032)');
      } else {
        rg.addColorStop(0, 'rgba(251, 191, 98, 0.06)');
        rg.addColorStop(0.5, 'rgba(217, 119, 6, 0.022)');
      }
      rg.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = rg;
      ctx.beginPath();
      ctx.moveTo(rx, 0);
      ctx.lineTo(rx + (activeZone === 'crypt' ? 68 : 96), 0);
      ctx.lineTo(rx - slant - 20, h);
      ctx.lineTo(rx - slant - 130, h);
      ctx.closePath();
      ctx.fill();
    }
    if (activeZone === 'tower') {
      // Cold high-altitude wind streaks
      ctx.strokeStyle = 'rgba(186, 230, 253, 0.09)';
      ctx.lineWidth = 1.1;
      for (let i = 0; i < 6; i++) {
        const wy = ((this.time * 18 + i * 97) % h);
        const wx = w - ((this.time * (260 + i * 32) + i * 210) % (w + 240));
        ctx.beginPath();
        ctx.moveTo(wx, wy);
        ctx.lineTo(wx + 110 + (i % 3) * 35, wy + 12);
        ctx.stroke();
      }
    }
    ctx.restore();

    const baseScale = this.computeViewScale(w, h);
    const scale = baseScale * this.camZoom;
    const shakeAmp = this.shakeTimer > 0 ? this.shakeMag * Math.min(1, this.shakeTimer / 0.16) : 0;
    const shakeX = shakeAmp > 0 ? Math.sin(this.time * 46) * shakeAmp : 0;
    const shakeY = shakeAmp > 0 ? Math.cos(this.time * 38) * shakeAmp * 0.55 : 0;

    ctx.save();
    ctx.translate(w * 0.5, h * 0.5);
    ctx.scale(scale, scale);
    ctx.translate(-w * 0.5 / baseScale, -h * 0.5 / baseScale);
    ctx.translate(
      -this.camX + shakeX + this.kickX,
      -this.camY + shakeY + this.kickY,
    );

    this.renderMidgroundArchitecture(ctx);
    this.renderPlatforms(ctx);
    this.renderGroundDecals(ctx);
    this.renderProps(ctx);
    this.renderBonfires(ctx);
    this.renderBloodstain(ctx);
    this.renderSoulCache(ctx);
    this.renderShortcutGateAndLever(ctx);
    this.renderFogGate(ctx);
    this.renderEnemies(ctx);
    this.renderPlayer(ctx);
    this.renderProjectiles(ctx);
    this.renderSlashArcs(ctx);
    this.renderShockwaves(ctx);
    this.renderParryBurst(ctx);
    this.renderParticles(ctx);
    this.renderGroundMist(ctx);
    this.renderCombatTexts(ctx);

    ctx.restore();

    // Subtle foreground dark parallax silhouettes on far viewport margins for depth
    this.renderForegroundParallax(ctx, w, h, activeZone);

    // Screen-space embers / zone-tinted motes
    for (const em of this.ambientEmbers) {
      if (activeZone === 'crypt') {
        ctx.fillStyle = `rgba(153, 214, 198, ${em.a * 0.45})`;
      } else if (activeZone === 'tower') {
        ctx.fillStyle = `rgba(186, 230, 253, ${em.a * 0.52})`;
      } else {
        ctx.fillStyle = `rgba(251, 180, 92, ${em.a * 0.72})`;
      }
      ctx.beginPath();
      ctx.arc(em.x, em.y, em.r, 0, Math.PI * 2);
      ctx.fill();
    }

    const vig = ctx.createRadialGradient(w * 0.5, h * 0.48, h * 0.3, w * 0.5, h * 0.5, w * 0.8);
    vig.addColorStop(0, 'rgba(0,0,0,0)');
    vig.addColorStop(1, 'rgba(4,5,9,0.66)');
    ctx.fillStyle = vig;
    ctx.fillRect(0, 0, w, h);

    if (this.parryFlash > 0) {
      ctx.fillStyle = `rgba(224, 242, 254, ${this.parryFlash * 0.32})`;
      ctx.fillRect(0, 0, w, h);
    }
    if (this.crimsonFlash > 0) {
      ctx.fillStyle = `rgba(185, 28, 28, ${this.crimsonFlash * 0.36})`;
      ctx.fillRect(0, 0, w, h);
    }
  }

  private renderMidgroundArchitecture(ctx: CanvasRenderingContext2D): void {
    ctx.save();

    // Soft illustrated stained-glass dusk shafts along the cathedral boss arena
    const winProp = this.assets.props.window;
    for (const wx of CATHEDRAL_WINDOWS_XS) {
      const drawH = 315;
      const drawW = winProp ? drawH * (winProp.width / winProp.height) : 138;
      if (winProp && !this.assets.cathedralBg) {
        ctx.save();
        ctx.globalAlpha = 0.92;
        ctx.drawImage(winProp.canvas, wx - drawW / 2, GROUND_Y - drawH - 12, drawW, drawH);
        ctx.restore();
      }
      const shaft = ctx.createLinearGradient(wx, GROUND_Y - drawH * 0.86, wx - 120, GROUND_Y);
      shaft.addColorStop(0, 'rgba(251, 191, 98, 0.13)');
      shaft.addColorStop(0.55, 'rgba(217, 119, 6, 0.06)');
      shaft.addColorStop(1, 'rgba(245, 158, 11, 0)');
      ctx.fillStyle = shaft;
      ctx.beginPath();
      ctx.moveTo(wx - drawW * 0.34, GROUND_Y - drawH * 0.86);
      ctx.lineTo(wx + drawW * 0.34, GROUND_Y - drawH * 0.86);
      ctx.lineTo(wx + drawW * 0.16 - 95, GROUND_Y + 4);
      ctx.lineTo(wx - drawW * 0.45 - 130, GROUND_Y + 4);
      ctx.closePath();
      ctx.fill();
    }

    // Subterranean dark vaulted recess behind the sunken undercroft crypt (CRYPT_MIN_X..CRYPT_MAX_X)
    const cryptW = CRYPT_MAX_X - CRYPT_MIN_X;
    const cryptGrad = ctx.createLinearGradient(0, GROUND_Y - 60, 0, CRYPT_FLOOR_Y + 40);
    cryptGrad.addColorStop(0, 'rgba(6, 7, 11, 0.28)');
    cryptGrad.addColorStop(0.28, 'rgba(8, 9, 14, 0.78)');
    cryptGrad.addColorStop(1, 'rgba(4, 5, 9, 0.94)');
    ctx.fillStyle = cryptGrad;
    ctx.fillRect(CRYPT_MIN_X, GROUND_Y - 50, cryptW, CRYPT_FLOOR_Y - GROUND_Y + 90);

    // Retaining stone side walls & faint gothic background rib pilasters framing the crypt chamber
    ctx.fillStyle = 'rgba(18, 20, 28, 0.9)';
    ctx.fillRect(CRYPT_MIN_X, GROUND_Y - 26, 22, CRYPT_FLOOR_Y - GROUND_Y + 30);
    ctx.fillRect(CRYPT_MAX_X - 22, GROUND_Y - 26, 22, CRYPT_FLOOR_Y - GROUND_Y + 30);
    ctx.strokeStyle = 'rgba(110, 118, 136, 0.14)';
    ctx.lineWidth = 2;
    for (let rx = CRYPT_MIN_X + 140; rx < CRYPT_MAX_X - 80; rx += 220) {
      ctx.beginPath();
      ctx.moveTo(rx, CRYPT_FLOOR_Y);
      ctx.lineTo(rx, GROUND_Y - 12);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(rx, GROUND_Y - 12);
      ctx.quadraticCurveTo(rx + 110, GROUND_Y - 62, rx + 220, GROUND_Y - 12);
      ctx.stroke();
    }

    // Subterranean dark vaulted recess behind the secret Crossroads Chapel Cellar
    const cellarGrad = ctx.createLinearGradient(0, GROUND_Y, 0, CELLAR_FLOOR_Y + 30);
    cellarGrad.addColorStop(0, 'rgba(6, 7, 12, 0.68)');
    cellarGrad.addColorStop(1, 'rgba(4, 5, 10, 0.94)');
    ctx.fillStyle = cellarGrad;
    ctx.fillRect(CELLAR_MIN_X, GROUND_Y - 8, CELLAR_MAX_X - CELLAR_MIN_X, CELLAR_FLOOR_Y - GROUND_Y + 30);

    // Dark vaulted gothic stone backdrop uniting the Bell-Tower Branch B dead-end behind Gate II (x=5620)
    const belfryGrad = ctx.createLinearGradient(0, -140, 0, GROUND_Y);
    belfryGrad.addColorStop(0, 'rgba(8, 13, 24, 0.8)');
    belfryGrad.addColorStop(1, 'rgba(10, 12, 20, 0.24)');
    ctx.fillStyle = belfryGrad;
    ctx.fillRect(5220, -140, 340, GROUND_Y + 140);

    // Gatehouse tower masonry flanking Gate I (x=2060) & Gate II (x=5620)
    const drawTowerFlanks = (gx: number, topY: number, accent: string) => {
      const ghGrad = ctx.createLinearGradient(0, topY, 0, GROUND_Y);
      ghGrad.addColorStop(0, 'rgba(22, 24, 34, 0.94)');
      ghGrad.addColorStop(1, 'rgba(12, 13, 19, 0.97)');
      ctx.fillStyle = ghGrad;
      ctx.fillRect(gx - 58, topY - 180, 116, 180 + (GROUND_Y - topY) * 0.08);
      ctx.strokeStyle = accent;
      ctx.lineWidth = 2;
      ctx.strokeRect(gx - 48, topY - 150, 96, 130);
    };
    drawTowerFlanks(LOWER_SHORTCUT_GATE_X, LOWER_SHORTCUT_GATE_TOP_Y, 'rgba(245, 158, 11, 0.28)');
    drawTowerFlanks(SHORTCUT_GATE_X, SHORTCUT_GATE_TOP_Y, 'rgba(96, 165, 250, 0.3)');

    // Carved gothic buttress pilasters framing major thresholds, gates, chapel & cathedral bays
    const pilasterImg = this.assets.props.buttressPilaster;
    if (pilasterImg) {
      for (const pl of PILASTER_PROPS) {
        const pH = pl.h;
        const pW = Math.max(24, pH * (pilasterImg.width / pilasterImg.height));
        ctx.save();
        ctx.fillStyle = 'rgba(0,0,0,0.46)';
        ctx.beginPath();
        ctx.ellipse(pl.x, pl.baseY + 3, pW * 0.6, 6, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.globalAlpha = pl.zone === 'cathedral' ? 0.88 : 0.92;
        ctx.drawImage(pilasterImg.canvas, pl.x - pW * 0.5, pl.baseY - pH + 6, pW, pH);
        ctx.restore();
      }
    }

    // Hanging antique bronze church bells (iconic vertical sightline landmarks!)
    const bellImg = this.assets.props.bronzeBell;
    if (bellImg) {
      for (const bl of HANGING_BELLS) {
        const bW = bl.w;
        const bH = bW * (bellImg.height / bellImg.width);
        const sway = Math.sin(this.time * 0.72 + bl.x * 0.01) * 0.045;
        ctx.save();
        ctx.strokeStyle = '#1b1f27';
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.moveTo(bl.x, bl.chainTopY);
        ctx.lineTo(bl.x, bl.y + 8);
        ctx.stroke();

        ctx.translate(bl.x, bl.y + 4);
        ctx.rotate(sway);
        ctx.shadowColor = bl.tint === 'blue' ? 'rgba(96, 165, 250, 0.28)' : 'rgba(245, 158, 11, 0.24)';
        ctx.shadowBlur = 18;
        ctx.drawImage(bellImg.canvas, -bW * 0.5, 0, bW, bH);
        ctx.restore();
      }
    }

    // Load-bearing vertical carved stone piers anchoring every arch span flush to its real floor
    const pillar = this.assets.props.pillar;
    const ruinArch = this.assets.props.ruinArch;
    for (const a of ARCH_DECO_PROPS) {
      const pierLeftX = a.x - a.w * 0.44;
      const pierRightX = a.x + a.w * 0.44;
      const pierTopY = a.y + 18;
      const pierH = Math.max(0, a.pierBaseY - pierTopY);
      if (pierH > 8) {
        for (const ppx of [pierLeftX, pierRightX]) {
          ctx.save();
          ctx.fillStyle = 'rgba(0,0,0,0.42)';
          ctx.beginPath();
          ctx.ellipse(ppx, a.pierBaseY + 3, 22, 6, 0, 0, Math.PI * 2);
          ctx.fill();
          if (pillar) {
            const pW = Math.max(26, Math.min(44, pierH * (pillar.width / pillar.height)));
            ctx.globalAlpha = 0.88;
            ctx.drawImage(pillar.canvas, ppx - pW * 0.5, pierTopY, pW, pierH + 4);
          } else {
            ctx.fillStyle = '#1b1d26';
            ctx.fillRect(ppx - 14, pierTopY, 28, pierH + 4);
          }
          ctx.restore();
        }
      }
      if (ruinArch) {
        const drawW = a.w;
        const drawH = drawW * (ruinArch.height / ruinArch.width);
        ctx.save();
        ctx.globalAlpha = 0.94;
        ctx.drawImage(ruinArch.canvas, a.x - drawW * 0.5, a.y - 6, drawW, drawH);
        ctx.restore();
      }
    }

    // Varied gothic stone parapets, broken balustrades, low breaches & spiked wrought-iron fences (never repeating adjacent!)
    const pIntact = this.assets.props.parapetIntact;
    const pBroken = this.assets.props.parapetBroken;
    const pBreach = this.assets.props.parapetBreach;
    const pIron = this.assets.props.parapetIron;
    const pLegacy = this.assets.props.balustrade;
    for (const plat of PLATFORMS) {
      if (plat.oneWay || plat.style === 'crypt' || plat.support === 'wall') continue;
      const pZone = plat.zone ?? (plat.style === 'cathedral' ? 'cathedral' : 'bridge');
      const pool = (
        pZone === 'tower'
          ? [pIron, pBroken, pBreach, pIron, pIntact]
          : pZone === 'cathedral'
            ? plat.style === 'cathedral'
              ? [pIntact, pIron, pIntact, pBroken]
              : [pIntact, pIron, pBroken, pLegacy]
            : [pIntact, pBroken, pBreach, pLegacy, pIntact]
      ).filter((sp): sp is NonNullable<typeof sp> => Boolean(sp));
      if (pool.length === 0) continue;

      const maxH = 56;
      ctx.save();
      ctx.beginPath();
      ctx.rect(plat.x, plat.y - maxH - 8, plat.w, maxH + 14);
      ctx.clip();

      let bx = plat.x;
      let prevSprite: (typeof pool)[number] | null = null;
      let idx = 0;
      while (bx < plat.x + plat.w) {
        const seed = Math.abs(Math.sin((plat.x * 0.017 + idx * 12.9898) * 78.233));
        let choiceIdx = Math.floor(seed * pool.length) % pool.length;
        if (pool.length > 1 && pool[choiceIdx] === prevSprite) {
          choiceIdx = (choiceIdx + 1) % pool.length;
        }
        const sp = pool[choiceIdx];
        prevSprite = sp;

        const isIron = sp === pIron;
        const isBreach = sp === pBreach;
        const segH = isIron ? 50 : isBreach ? 34 : sp === pLegacy ? 46 : 48;
        const segW = Math.max(54, Math.min(138, segH * (sp.width / sp.height)));
        const flip = (idx + Math.floor(plat.x * 0.03)) % 3 === 1;

        ctx.save();
        ctx.globalAlpha = isIron ? 0.9 : 0.94;
        ctx.translate(bx + segW * 0.5, plat.y + 4);
        if (flip) ctx.scale(-1, 1);
        ctx.drawImage(sp.canvas, -segW * 0.5, -segH, segW, segH);
        ctx.restore();

        bx += segW - 6;
        idx++;
      }
      ctx.restore();
    }

    // Hanging dry crypt roots & ivy anchored flush beneath real solid ledges & bridge ceilings
    const hangRoots = this.assets.props.rootsHanging;
    if (hangRoots) {
      for (const hr of HANGING_ROOT_PROPS) {
        const rW = hr.w;
        const rH = rW * (hangRoots.height / hangRoots.width);
        const sway = Math.sin(this.time * 1.15 + hr.x * 0.014) * 0.018;
        ctx.save();
        ctx.translate(hr.x, hr.y - 2);
        ctx.rotate(sway);
        if (hr.flip) ctx.scale(-1, 1);
        ctx.globalAlpha = 0.88;
        ctx.drawImage(hangRoots.canvas, -rW * 0.5, 0, rW, rH);
        ctx.restore();
      }
    }

    // Illustrated fluted gothic stone pillars grounded cleanly on each banner's exact deck (baseY)
    const bannerFrames = this.assets.sprites.bannerFrames;
    for (const bn of BANNER_PROPS) {
      const capY = bn.y - 26;
      const colH = Math.max(24, bn.baseY - capY);
      if (pillar) {
        const colW = colH * (pillar.width / pillar.height);
        ctx.save();
        ctx.fillStyle = 'rgba(0,0,0,0.42)';
        ctx.beginPath();
        ctx.ellipse(bn.x, bn.baseY + 3, colW * 0.56, 6, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.drawImage(pillar.canvas, bn.x - colW / 2, capY, colW, colH + 4);
        ctx.restore();
      }
      // Subtle forged iron crossbar behind banner top
      ctx.fillStyle = '#1d1f26';
      ctx.fillRect(bn.x - 28, bn.y - 5, 56, 4);

      // Hand-drawn fluttering tattered gothic banners (~1.35 FPS, calm solemn breeze)
      if (bannerFrames.length > 0) {
        const phase = Math.floor(this.time * 1.35 + bn.x * 0.013) % bannerFrames.length;
        const bf = bannerFrames[phase];
        const targetH = bn.h + 18;
        const unitScale = targetH / Math.max(40, bf.h);
        drawSpriteFrame(ctx, bf, bn.x, bn.y - 2, {
          facing: 1,
          unitScale,
          alpha: 0.96,
        });
      }
    }

    // Illustrated overhead forged-iron chain brackets with gentle pendulum sway
    const chBracket = this.assets.props.chainBracket;
    if (chBracket) {
      for (const ch of CHAIN_PROPS) {
        const drawH = ch.len + 72;
        const drawW = drawH * (chBracket.width / chBracket.height);
        ctx.save();
        ctx.translate(ch.x, ch.topY);
        ctx.rotate(Math.sin(this.time * 0.9 + ch.x * 0.01) * 0.025);
        ctx.drawImage(chBracket.canvas, -drawW * 0.5, 0, drawW, drawH);
        ctx.restore();
      }
    }

    ctx.restore();
  }

  private renderPlatforms(ctx: CanvasRenderingContext2D): void {
    const corbel = this.assets.props.trimCorbel;
    const grate = this.assets.props.trimGrate;
    const slabIntact = this.assets.props.slabIntact;
    const slabCracked = this.assets.props.slabCracked;
    const slabMossy = this.assets.props.slabMossy;
    const slabMarble = this.assets.props.slabMarble;
    const copingFallback = this.assets.props.trimCoping;

    for (const plat of PLATFORMS) {
      const zone = plat.zone ?? (plat.style === 'crypt' ? 'crypt' : plat.style === 'cathedral' ? 'cathedral' : 'bridge');
      const deck = plat.deck ?? (plat.style === 'cathedral' ? 'marble' : 'stone');
      const pat =
        zone === 'crypt'
          ? this.assets.cryptPattern ?? this.assets.stonePattern
          : zone === 'tower'
            ? this.assets.towerPattern ?? this.assets.stonePattern
            : zone === 'cathedral'
              ? this.assets.cathedralPattern ?? this.assets.stonePattern
              : this.assets.stonePattern;

      // 1. Sculpted volumetric body filled with zone-specific masonry texture
      ctx.save();
      ctx.beginPath();
      ctx.rect(plat.x, plat.y, plat.w, plat.h);
      ctx.clip();

      if (deck === 'grate' && grate) {
        // Riveted wrought-iron grating & oak timber deck tiled seamlessly along drop-through hatches!
        const tileH = Math.max(22, plat.h + 8);
        const tileW = tileH * (grate.width / grate.height);
        for (let gx = plat.x; gx < plat.x + plat.w; gx += tileW - 4) {
          ctx.drawImage(grate.canvas, gx, plat.y - 4, tileW, tileH);
        }
        ctx.fillStyle = 'rgba(8, 10, 16, 0.35)';
        ctx.fillRect(plat.x, plat.y + plat.h - 5, plat.w, 6);
      } else if (deck === 'timber') {
        // Weathered dark oak catwalk planks with riveted iron side straps
        const tGrad = ctx.createLinearGradient(0, plat.y, 0, plat.y + plat.h);
        tGrad.addColorStop(0, '#4a3829');
        tGrad.addColorStop(0.38, '#36281e');
        tGrad.addColorStop(1, '#1c1410');
        ctx.fillStyle = tGrad;
        ctx.fillRect(plat.x, plat.y, plat.w, plat.h);
        // Plank seams & iron rivets
        ctx.fillStyle = 'rgba(12, 8, 6, 0.55)';
        ctx.fillRect(plat.x, plat.y + 8, plat.w, 2);
        ctx.fillRect(plat.x, plat.y + 16, plat.w, 2);
        for (let tx = plat.x + 24; tx < plat.x + plat.w - 10; tx += 36) {
          ctx.fillStyle = 'rgba(16, 12, 10, 0.52)';
          ctx.fillRect(tx, plat.y, 2, plat.h);
          ctx.fillStyle = 'rgba(130, 138, 152, 0.36)';
          ctx.fillRect(tx - 6, plat.y + 4, 3, 3);
        }
        ctx.fillStyle = 'rgba(218, 196, 166, 0.22)';
        ctx.fillRect(plat.x, plat.y, plat.w, 2.5);
      } else {
        if (pat) {
          ctx.fillStyle = pat;
          ctx.fillRect(plat.x, plat.y, plat.w, plat.h);
          const sh = ctx.createLinearGradient(0, plat.y, 0, plat.y + Math.min(plat.h, 210));
          if (zone === 'crypt') {
            sh.addColorStop(0, 'rgba(14, 18, 15, 0.16)');
            sh.addColorStop(0.45, 'rgba(10, 12, 14, 0.46)');
            sh.addColorStop(1, 'rgba(5, 6, 9, 0.9)');
          } else if (zone === 'tower') {
            sh.addColorStop(0, 'rgba(16, 22, 34, 0.16)');
            sh.addColorStop(0.48, 'rgba(10, 13, 22, 0.48)');
            sh.addColorStop(1, 'rgba(6, 7, 13, 0.9)');
          } else if (zone === 'cathedral') {
            sh.addColorStop(0, 'rgba(22, 22, 28, 0.14)');
            sh.addColorStop(0.45, 'rgba(12, 12, 18, 0.44)');
            sh.addColorStop(1, 'rgba(5, 6, 10, 0.9)');
          } else {
            sh.addColorStop(0, 'rgba(18, 18, 24, 0.12)');
            sh.addColorStop(0.5, 'rgba(14, 15, 22, 0.44)');
            sh.addColorStop(1, 'rgba(7, 8, 12, 0.88)');
          }
          ctx.fillStyle = sh;
          ctx.fillRect(plat.x, plat.y, plat.w, plat.h);
        } else {
          ctx.fillStyle = '#383842';
          ctx.fillRect(plat.x, plat.y, plat.w, plat.h);
        }

        // Varied flat orthographic stone deck slabs (intact, chipped, mossy, obsidian marble) — zero repeating 3/4 block pattern!
        if (plat.h >= 22 && plat.w >= 64 && plat.support !== 'wall') {
          const slabPool = (
            zone === 'crypt'
              ? [slabMossy, slabCracked, slabMossy, slabIntact]
              : zone === 'tower'
                ? [slabMarble, slabCracked, slabIntact]
                : zone === 'cathedral'
                  ? [slabMarble, slabIntact, slabMarble, slabCracked]
                  : [slabIntact, slabCracked, slabMossy, slabIntact]
          ).filter((sp): sp is NonNullable<typeof sp> => Boolean(sp));

          if (slabPool.length > 0) {
            const tileH = Math.min(28, Math.max(20, plat.h));
            ctx.save();
            ctx.globalAlpha = zone === 'crypt' ? 0.94 : 0.96;
            let sx = plat.x - 2;
            let prevSlab: (typeof slabPool)[number] | null = null;
            let si = 0;
            while (sx < plat.x + plat.w + 2) {
              const seed = Math.abs(Math.sin((plat.x * 0.023 + si * 9.713 + plat.y * 0.011) * 43.17));
              let pick = Math.floor(seed * slabPool.length) % slabPool.length;
              if (slabPool.length > 1 && slabPool[pick] === prevSlab) {
                pick = (pick + 1) % slabPool.length;
              }
              const sp = slabPool[pick];
              prevSlab = sp;
              const tileW = Math.max(78, Math.min(136, tileH * (sp.width / sp.height) * 0.92));
              const flip = (si + Math.floor(plat.x * 0.05)) % 2 === 1;

              ctx.save();
              ctx.translate(sx + tileW * 0.5, plat.y - 1);
              if (flip) ctx.scale(-1, 1);
              ctx.drawImage(sp.canvas, -tileW * 0.5, 0, tileW, tileH);
              ctx.restore();

              // Subtle recessed vertical mortar seam where slabs meet
              if (sx > plat.x) {
                ctx.fillStyle = 'rgba(8, 9, 14, 0.52)';
                ctx.fillRect(sx - 1, plat.y + 1, 2, tileH - 3);
              }

              sx += tileW - 3;
              si++;
            }
            ctx.restore();
          } else if (copingFallback) {
            const capH = 22;
            const capW = Math.min(118, capH * (copingFallback.width / copingFallback.height));
            ctx.save();
            ctx.globalAlpha = 0.68;
            for (let cx = plat.x - 4; cx < plat.x + plat.w + 4; cx += capW - 10) {
              ctx.drawImage(copingFallback.canvas, cx, plat.y - 2, capW, capH);
            }
            ctx.restore();
          }
        }

        // Zone-specific top highlight rim & chisel joints for razor-clear floor readability
        if (zone === 'cathedral') {
          ctx.fillStyle = 'rgba(220, 218, 232, 0.34)';
          ctx.fillRect(plat.x, plat.y, plat.w, 3);
          ctx.fillStyle = 'rgba(217, 168, 92, 0.2)';
          ctx.fillRect(plat.x, plat.y + 4, plat.w, 1.5);
        } else if (zone === 'tower') {
          ctx.fillStyle = 'rgba(182, 208, 238, 0.3)';
          ctx.fillRect(plat.x, plat.y, plat.w, 3);
          ctx.fillStyle = 'rgba(20, 26, 38, 0.68)';
          ctx.fillRect(plat.x, plat.y + 6, plat.w, 2);
        } else if (zone === 'crypt') {
          ctx.fillStyle = 'rgba(182, 192, 174, 0.24)';
          ctx.fillRect(plat.x, plat.y, plat.w, 2.5);
        } else {
          ctx.fillStyle = 'rgba(232, 218, 192, 0.3)';
          ctx.fillRect(plat.x, plat.y, plat.w, 3);
        }

        ctx.fillStyle = 'rgba(12, 13, 18, 0.48)';
        for (let fx = plat.x + 32; fx < plat.x + plat.w - 16; fx += 48) {
          ctx.fillRect(fx, plat.y, 2, 11);
        }
      }

      // Soft bottom bevel & crisp dark ink outline
      ctx.strokeStyle = '#0d0e14';
      ctx.lineWidth = 2.5;
      ctx.strokeRect(plat.x, plat.y, plat.w, plat.h);

      // Recessed pointed gothic viaduct arches cut into deep bridge & cathedral slabs
      if (!plat.oneWay && plat.h > 100 && plat.support === 'arch') {
        const span = zone === 'cathedral' ? 186 : 162;
        for (let ax = plat.x + span * 0.56; ax < plat.x + plat.w - 64; ax += span) {
          ctx.fillStyle = '#090a10';
          ctx.beginPath();
          ctx.moveTo(ax - 54, plat.y + plat.h);
          ctx.lineTo(ax - 54, plat.y + 118);
          ctx.quadraticCurveTo(ax - 54, plat.y + 64, ax, plat.y + 48);
          ctx.quadraticCurveTo(ax + 54, plat.y + 64, ax + 54, plat.y + 118);
          ctx.lineTo(ax + 54, plat.y + plat.h);
          ctx.closePath();
          ctx.fill();

          // Carved stone archivolt rim
          ctx.strokeStyle = zone === 'cathedral' ? '#3d4252' : zone === 'tower' ? '#2c374b' : '#353844';
          ctx.lineWidth = 7;
          ctx.beginPath();
          ctx.moveTo(ax - 56, plat.y + 122);
          ctx.quadraticCurveTo(ax - 56, plat.y + 60, ax, plat.y + 44);
          ctx.quadraticCurveTo(ax + 56, plat.y + 60, ax + 56, plat.y + 122);
          ctx.stroke();

          // Inner recess highlight line
          ctx.strokeStyle = 'rgba(210, 206, 198, 0.14)';
          ctx.lineWidth = 1.5;
          ctx.beginPath();
          ctx.moveTo(ax - 62, plat.y + 122);
          ctx.quadraticCurveTo(ax - 62, plat.y + 54, ax, plat.y + 38);
          ctx.quadraticCurveTo(ax + 62, plat.y + 54, ax + 62, plat.y + 122);
          ctx.stroke();
        }
      }
      ctx.restore();

      // 2. Sculpted gothic stone corbel brackets beneath elevated one-way ledges & balconies
      if (plat.oneWay && plat.support !== 'none') {
        const inset = Math.min(28, plat.w * 0.16);
        const cPositions =
          plat.w >= 260
            ? [plat.x + inset, plat.x + plat.w * 0.5, plat.x + plat.w - inset]
            : [plat.x + inset, plat.x + plat.w - inset];
        for (let i = 0; i < cPositions.length; i++) {
          const cx = cPositions[i];
          const flip = i === cPositions.length - 1 ? -1 : 1;
          ctx.save();
          if (corbel) {
            const ch = deck === 'grate' ? 28 : 34;
            const cw = ch * (corbel.width / corbel.height);
            ctx.translate(cx, plat.y + plat.h - 2);
            ctx.scale(flip, 1);
            ctx.globalAlpha = 0.92;
            ctx.drawImage(corbel.canvas, -cw * 0.5, 0, cw, ch);
          } else {
            ctx.fillStyle = '#292d38';
            ctx.strokeStyle = '#0e0f14';
            ctx.lineWidth = 1.8;
            ctx.beginPath();
            ctx.moveTo(cx - 10, plat.y + plat.h);
            ctx.lineTo(cx + 10, plat.y + plat.h);
            ctx.lineTo(cx, plat.y + plat.h + 18);
            ctx.closePath();
            ctx.fill();
            ctx.stroke();
          }
          ctx.restore();
        }
      }
    }

    // Broken jagged stone lips & abyssal fog haze at bridge chasms so gaps read clearly
    for (const gap of PIT_GAPS) {
      ctx.save();
      const chasmGrad = ctx.createLinearGradient(0, GROUND_Y, 0, GROUND_Y + 260);
      chasmGrad.addColorStop(0, 'rgba(6, 7, 11, 0.25)');
      chasmGrad.addColorStop(0.55, 'rgba(18, 22, 32, 0.72)');
      chasmGrad.addColorStop(1, 'rgba(6, 7, 11, 0.96)');
      ctx.fillStyle = chasmGrad;
      ctx.fillRect(gap.x0, GROUND_Y, gap.x1 - gap.x0, 280);

      // Left jagged edge chunks
      ctx.fillStyle = '#2e313c';
      ctx.strokeStyle = '#0d0e13';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(gap.x0 - 4, GROUND_Y);
      ctx.lineTo(gap.x0 + 14, GROUND_Y + 6);
      ctx.lineTo(gap.x0 + 6, GROUND_Y + 22);
      ctx.lineTo(gap.x0 + 18, GROUND_Y + 38);
      ctx.lineTo(gap.x0 + 4, GROUND_Y + 62);
      ctx.lineTo(gap.x0 - 4, GROUND_Y + 72);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Right jagged edge chunks
      ctx.beginPath();
      ctx.moveTo(gap.x1 + 4, GROUND_Y);
      ctx.lineTo(gap.x1 - 16, GROUND_Y + 8);
      ctx.lineTo(gap.x1 - 7, GROUND_Y + 26);
      ctx.lineTo(gap.x1 - 17, GROUND_Y + 42);
      ctx.lineTo(gap.x1 - 5, GROUND_Y + 66);
      ctx.lineTo(gap.x1 + 4, GROUND_Y + 76);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    }

    // Organic hand-drawn crumbled staircases & fallen pillar rubble breaking flat lines
    const stairProp = this.assets.props.ruinStair;
    if (stairProp) {
      for (const st of STAIR_DECO_PROPS) {
        const drawH = st.h;
        const drawW = drawH * (stairProp.width / stairProp.height);
        ctx.save();
        ctx.translate(st.x, st.y);
        if (st.flip) ctx.scale(-1, 1);
        ctx.drawImage(stairProp.canvas, -drawW * 0.45, -drawH + 12, drawW, drawH);
        ctx.restore();
      }
    }

    const rubbleRuin = this.assets.props.ruinRubble;
    const rubbleShards = this.assets.props.rubbleShards;
    const rubbleColumn = this.assets.props.rubbleColumn;
    for (const rb of RUBBLE_DECO_PROPS) {
      const sprite =
        rb.variant === 'shards'
          ? rubbleShards ?? rubbleRuin
          : rb.variant === 'column'
            ? rubbleColumn ?? rubbleRuin
            : rubbleRuin;
      if (!sprite) continue;
      const drawW = rb.w;
      const drawH = drawW * (sprite.height / sprite.width);
      ctx.save();
      ctx.fillStyle = 'rgba(0,0,0,0.44)';
      ctx.beginPath();
      ctx.ellipse(rb.x, rb.y + 3, drawW * 0.46, 6, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.translate(rb.x, rb.y);
      if (rb.flip) ctx.scale(-1, 1);
      ctx.drawImage(sprite.canvas, -drawW * 0.5, -drawH + 8, drawW, drawH);
      ctx.restore();
    }
  }

  private renderProps(ctx: CanvasRenderingContext2D): void {
    const plinth = this.assets.props.trimPlinth;
    const drawPlinth = (x: number, groundY: number, h: number, wMul = 1.0) => {
      if (h <= 0) return;
      ctx.save();
      ctx.fillStyle = 'rgba(0,0,0,0.54)';
      ctx.beginPath();
      ctx.ellipse(x, groundY + 3, h * 0.72 * wMul, 7, 0, 0, Math.PI * 2);
      ctx.fill();
      if (plinth) {
        const w = h * (plinth.width / plinth.height) * wMul;
        ctx.drawImage(plinth.canvas, x - w * 0.5, groundY - h + 4, w, h);
      } else {
        const w = h * 1.15 * wMul;
        ctx.fillStyle = '#2e313c';
        ctx.strokeStyle = '#0d0e13';
        ctx.lineWidth = 2;
        ctx.fillRect(x - w * 0.5, groundY - h + 2, w, h);
        ctx.strokeRect(x - w * 0.5, groundY - h + 2, w, h);
      }
      ctx.restore();
    };

    // Wall-mounted wrought-iron torch sconces strictly bolted onto vertical walls & piers!
    const sconceImg = this.assets.props.wallSconce;
    for (const sc of WALL_SCONCE_PROPS) {
      const flicker = 0.9 + Math.sin(this.time * 7.2 + sc.x * 0.05) * 0.1;
      const isBlue = sc.tint === 'blue';
      ctx.save();
      ctx.translate(sc.x, sc.y);
      ctx.scale(sc.facing, 1);
      if (sconceImg) {
        const sh = 66;
        const sw = sh * (sconceImg.width / sconceImg.height);
        if (isBlue) ctx.filter = 'hue-rotate(175deg) saturate(1.15)';
        ctx.drawImage(sconceImg.canvas, -6, -sh * 0.55, sw, sh);
        ctx.filter = 'none';
      }
      const gx = 18;
      const gy = -18;
      const rg = ctx.createRadialGradient(gx, gy, 3, gx, gy, 88 * flicker);
      rg.addColorStop(0, isBlue ? 'rgba(125, 211, 252, 0.4)' : 'rgba(251, 184, 78, 0.36)');
      rg.addColorStop(0.55, isBlue ? 'rgba(56, 189, 248, 0.14)' : 'rgba(245, 158, 11, 0.12)');
      rg.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = rg;
      ctx.beginPath();
      ctx.arc(gx, gy, 88 * flicker, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    // Subtle cool cerulean shimmer rising through the Chapel Cellar iron grate (x=3690..3850)
    const hatchPulse = 0.76 + Math.sin(this.time * 2.2) * 0.24;
    ctx.save();
    const hg = ctx.createLinearGradient(3770, GROUND_Y + 12, 3770, GROUND_Y - 82);
    hg.addColorStop(0, `rgba(125, 211, 252, ${0.26 * hatchPulse})`);
    hg.addColorStop(0.55, `rgba(56, 189, 248, ${0.09 * hatchPulse})`);
    hg.addColorStop(1, 'rgba(56, 189, 248, 0)');
    ctx.fillStyle = hg;
    ctx.beginPath();
    ctx.moveTo(3698, GROUND_Y + 6);
    ctx.lineTo(3842, GROUND_Y + 6);
    ctx.lineTo(3862, GROUND_Y - 80);
    ctx.lineTo(3678, GROUND_Y - 80);
    ctx.closePath();
    ctx.fill();
    // Rising faint dust motes from the cellar shaft
    for (let i = 0; i < 6; i++) {
      const phase = (this.time * 0.42 + i * 0.17) % 1;
      const mx = 3710 + i * 24 + Math.sin(this.time * 1.9 + i * 2.1) * 7;
      const my = GROUND_Y + 2 - phase * 68;
      ctx.fillStyle = `rgba(186, 230, 253, ${(1 - phase) * 0.42 * hatchPulse})`;
      ctx.beginPath();
      ctx.arc(mx, my, 1.4 + (i % 2) * 0.8, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();

    // Curated environmental storytelling props — skip destructibles (drawn dynamically below)
    for (const sp of STORY_PROPS) {
      if (sp.key === 'propBarrels' || sp.key === 'propCrates' || sp.key === 'propUrns') continue;
      const sprite = this.assets.props[sp.key];
      if (!sprite) continue;
      const pH = sp.plinthH ?? 0;
      if (pH > 0) drawPlinth(sp.x, sp.y, pH, 1.24);
      const baseY = pH > 0 ? sp.y - pH + 7 : sp.y;
      const drawH = sp.h;
      const drawW = drawH * (sprite.width / sprite.height);

      ctx.save();
      ctx.globalAlpha = sp.alpha ?? 0.94;
      // Grounded ambient occlusion contact shadow flush on supporting stone
      const shadowRy = sp.key === 'rootsCorner' ? 5 : 6.5;
      ctx.fillStyle = 'rgba(0,0,0,0.5)';
      ctx.beginPath();
      ctx.ellipse(sp.x, baseY + 2.5, Math.max(16, drawW * 0.44), shadowRy, 0, 0, Math.PI * 2);
      ctx.fill();

      ctx.translate(sp.x, baseY);
      if (sp.flip) ctx.scale(-1, 1);
      ctx.drawImage(sprite.canvas, -drawW * 0.5, -drawH + 5, drawW, drawH);
      ctx.restore();
    }

    // Dynamic destructible barrels, crates & urns (hide cleanly once broken)
    for (const d of this.destructibles) {
      if (d.broken) continue;
      const sprite = this.assets.props[d.key];
      if (!sprite) continue;
      const drawH = d.h;
      const drawW = drawH * (sprite.width / sprite.height);
      ctx.save();
      ctx.globalAlpha = 0.96;
      ctx.fillStyle = 'rgba(0,0,0,0.52)';
      ctx.beginPath();
      ctx.ellipse(d.x, d.y + 2.5, Math.max(14, drawW * 0.42), 5.5, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.translate(d.x, d.y);
      if (d.flip) ctx.scale(-1, 1);
      ctx.drawImage(sprite.canvas, -drawW * 0.5, -drawH + 5, drawW, drawH);
      ctx.restore();
    }

    // Stone Sarcophagi strictly inside crypt, cellar & cathedral nave bays with grounded contact shadows
    const sarc = this.assets.props.sarcophagus;
    if (sarc) {
      for (const s of SARCOPHAGUS_PROPS) {
        const w = 112;
        const h = w * (sarc.height / sarc.width);
        ctx.save();
        ctx.fillStyle = 'rgba(0,0,0,0.58)';
        ctx.beginPath();
        ctx.ellipse(s.x, s.y + 4, w * 0.52, 8.5, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
        ctx.drawImage(sarc.canvas, s.x - w / 2, s.y - h + 6, w, h);
      }
    }

    // Gargoyle Statues firmly seated on carved stone plinth pedestals flanking thresholds & chasms
    const garg = this.assets.props.gargoyle;
    if (garg) {
      for (const g of GARGOYLE_PROPS) {
        const pH = g.plinthH ?? 32;
        drawPlinth(g.x, g.y, pH, 1.38);
        const topY = g.y - pH + 8;
        const h = 108;
        const w = h * (garg.width / garg.height);
        ctx.save();
        ctx.fillStyle = 'rgba(0,0,0,0.44)';
        ctx.beginPath();
        ctx.ellipse(g.x, topY + 2, w * 0.34, 5, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.translate(g.x, topY);
        ctx.scale(g.facing, 1);
        ctx.drawImage(garg.canvas, -w / 2, -h + 4, w, h);
        ctx.restore();
      }
    }

    // Gothic Wrought-Iron Streetlamps & Standing Temple Braziers grounded on carved stone plinths
    const streetLamp = this.assets.props.streetLamp;
    const brazier = this.assets.props.brazier;
    const litFrames = this.assets.sprites.bonfireLit;
    for (const l of LANTERNS) {
      const flicker = 0.92 + Math.sin(this.time * 6.5 + l.x) * 0.08;
      const pH = l.plinthH ?? 0;
      if (pH > 0) drawPlinth(l.x, l.y, pH, l.style === 'brazier' ? 1.5 : 1.15);
      const baseY = pH > 0 ? l.y - pH + 7 : l.y;

      ctx.save();
      ctx.translate(l.x, baseY);
      if (l.style === 'lamp') {
        const dir: 1 | -1 = l.armDir ?? 1;
        ctx.fillStyle = 'rgba(0,0,0,0.48)';
        ctx.beginPath();
        ctx.ellipse(0, 3, 22, 5, 0, 0, Math.PI * 2);
        ctx.fill();

        const lampH = 180;
        const lampW = streetLamp ? lampH * (streetLamp.width / streetLamp.height) : 78;
        if (streetLamp) {
          ctx.save();
          ctx.scale(dir, 1);
          ctx.drawImage(streetLamp.canvas, -lampW * 0.36, -lampH + 6, lampW, lampH);
          ctx.restore();
        }
        const isBlue = l.tint === 'blue';
        const gx = dir * lampW * 0.24;
        const gy = -lampH * 0.8;
        const lg = ctx.createRadialGradient(gx, gy, 5, gx, gy, 134 * flicker);
        lg.addColorStop(0, isBlue ? 'rgba(125, 211, 252, 0.42)' : 'rgba(251, 184, 78, 0.38)');
        lg.addColorStop(0.5, isBlue ? 'rgba(56, 189, 248, 0.16)' : 'rgba(245, 158, 11, 0.14)');
        lg.addColorStop(1, isBlue ? 'rgba(56, 189, 248, 0)' : 'rgba(251, 146, 60, 0)');
        ctx.fillStyle = lg;
        ctx.beginPath();
        ctx.arc(gx, gy, 134 * flicker, 0, Math.PI * 2);
        ctx.fill();
      } else {
        const isBlue = l.tint === 'blue';
        ctx.fillStyle = 'rgba(0,0,0,0.5)';
        ctx.beginPath();
        ctx.ellipse(0, 3, 28, 6, 0, 0, Math.PI * 2);
        ctx.fill();

        const brH = 72;
        const brW = brazier ? brH * (brazier.width / brazier.height) : 62;
        if (brazier) {
          ctx.drawImage(brazier.canvas, -brW / 2, -brH + 6, brW, brH);
        }

        if (litFrames.length > 0) {
          const bf = litFrames[Math.floor(this.time * 5.2 + l.x * 0.02) % litFrames.length];
          const srcW = bf.w;
          const srcH = bf.h * 0.68;
          ctx.save();
          ctx.globalAlpha = 0.94;
          ctx.shadowColor = isBlue ? '#38bdf8' : '#f97316';
          ctx.shadowBlur = 14;
          if (isBlue) ctx.filter = 'hue-rotate(175deg) saturate(1.15)';
          ctx.drawImage(bf.canvas, 0, 0, srcW, srcH, -28, -110, 56, 62);
          ctx.restore();
        }

        const bg = ctx.createRadialGradient(0, -76, 8, 0, -76, 152 * flicker);
        bg.addColorStop(0, isBlue ? 'rgba(125, 211, 252, 0.4)' : 'rgba(249, 115, 22, 0.36)');
        bg.addColorStop(0.55, isBlue ? 'rgba(56, 189, 248, 0.16)' : 'rgba(217, 119, 6, 0.14)');
        bg.addColorStop(1, isBlue ? 'rgba(56, 189, 248, 0)' : 'rgba(249, 115, 22, 0)');
        ctx.fillStyle = bg;
        ctx.beginPath();
        ctx.arc(0, -76, 152 * flicker, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }
  }

  private renderBonfires(ctx: CanvasRenderingContext2D): void {
    const bfImg = this.assets.props.bonfire;
    const litFrames = this.assets.sprites.bonfireLit;
    for (const bf of BONFIRES) {
      const lit = this.save.litBonfires.includes(bf.id);
      ctx.save();
      ctx.translate(bf.x, bf.y);

      // Soft breathing sanctuary halo showing the safe perimeter around each bonfire
      const safePulse = 0.88 + Math.sin(this.time * 2.4 + bf.x * 0.01) * 0.12;
      const safeGrad = ctx.createRadialGradient(0, 2, 16, 0, 2, BONFIRE_SAFE_RADIUS);
      safeGrad.addColorStop(0, lit ? `rgba(251, 191, 36, ${0.14 * safePulse})` : 'rgba(214, 211, 209, 0.07)');
      safeGrad.addColorStop(0.86, lit ? `rgba(245, 158, 11, ${0.08 * safePulse})` : 'rgba(168, 162, 158, 0.04)');
      safeGrad.addColorStop(1, 'rgba(245, 158, 11, 0)');
      ctx.fillStyle = safeGrad;
      ctx.beginPath();
      ctx.ellipse(0, 2, BONFIRE_SAFE_RADIUS, 18, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = lit ? `rgba(251, 191, 36, ${0.32 * safePulse})` : 'rgba(214, 211, 209, 0.16)';
      ctx.lineWidth = 1.6;
      ctx.setLineDash([8, 6]);
      ctx.beginPath();
      ctx.ellipse(0, 2, BONFIRE_SAFE_RADIUS, 16, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);

      // Ground contact shadow & charred ash ring beneath bonfire
      ctx.fillStyle = 'rgba(0, 0, 0, 0.56)';
      ctx.beginPath();
      ctx.ellipse(0, 4, 46, 10, 0, 0, Math.PI * 2);
      ctx.fill();

      if (lit && litFrames.length > 0) {
        const f = 0.92 + Math.sin(this.time * 8 + bf.x) * 0.08;
        const glow = ctx.createRadialGradient(0, -48, 8, 0, -48, 205 * f);
        glow.addColorStop(0, 'rgba(251, 146, 60, 0.56)');
        glow.addColorStop(0.5, 'rgba(217, 119, 6, 0.22)');
        glow.addColorStop(1, 'rgba(217, 119, 6, 0)');
        ctx.fillStyle = glow;
        ctx.beginPath();
        ctx.arc(0, -48, 205 * f, 0, Math.PI * 2);
        ctx.fill();

        // Calm, hypnotic 6-frame hand-drawn roaring bonfire (~5.2 FPS)
        const frame = litFrames[Math.floor(this.time * 5.2 + bf.x * 0.02) % litFrames.length];
        const targetH = 128;
        const unitScale = targetH / Math.max(40, frame.h);
        drawSpriteFrame(ctx, frame, 0, 8, {
          facing: 1,
          unitScale,
          glowColor: 'rgba(249, 115, 22, 0.55)',
          glowBlur: 12,
        });
      } else if (bfImg) {
        const bh = 98;
        const bw = bh * (bfImg.width / bfImg.height);
        ctx.drawImage(bfImg.canvas, -bw / 2, -bh + 8, bw, bh);
      } else {
        ctx.fillStyle = '#47434b';
        ctx.beginPath();
        ctx.ellipse(0, -2, 34, 9, 0, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }
  }

  private renderBloodstain(ctx: CanvasRenderingContext2D): void {
    if (!this.save.hasDroppedSouls) return;
    const bs = this.assets.sprites.bloodstain;
    const pulse = 0.94 + Math.sin(this.time * 3.1) * 0.06;
    const bob = Math.sin(this.time * 2.1) * 3.5;
    ctx.save();
    ctx.translate(this.save.droppedSoulsX, this.save.droppedSoulsY);
    const g = ctx.createRadialGradient(0, -44 + bob, 6, 0, -44 + bob, 76 * pulse);
    g.addColorStop(0, 'rgba(192, 132, 252, 0.85)');
    g.addColorStop(0.5, 'rgba(251, 191, 36, 0.32)');
    g.addColorStop(1, 'rgba(168, 85, 247, 0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(0, -44 + bob, 76 * pulse, 0, Math.PI * 2);
    ctx.fill();
    if (bs) {
      const targetH = 92;
      const unitScale = targetH / Math.max(40, bs.h);
      drawSpriteFrame(ctx, bs, 0, 4 + bob, {
        facing: 1,
        unitScale,
        scaleY: pulse,
        glowColor: 'rgba(216, 180, 254, 0.8)',
        glowBlur: 12,
      });
    }
    ctx.restore();
  }

  private renderSoulCache(ctx: CanvasRenderingContext2D): void {
    const altar = this.assets.props.altarPlinth;
    const relic = this.assets.props.soulRelic;

    const drawRelicAt = (x: number, y: number, claimed: boolean, tint: 'amber' | 'blue', sizeH: number) => {
      // Always keep the carved reliquary altar pedestal anchored in the architecture!
      ctx.save();
      ctx.translate(x, y);
      ctx.fillStyle = 'rgba(0,0,0,0.52)';
      ctx.beginPath();
      ctx.ellipse(0, 3, 28, 6.5, 0, 0, Math.PI * 2);
      ctx.fill();
      if (altar) {
        const aH = 44;
        const aW = aH * (altar.width / altar.height);
        ctx.drawImage(altar.canvas, -aW * 0.5, -aH + 4, aW, aH);
      }
      if (!claimed) {
        const bob = Math.sin(this.time * 2.3 + x * 0.01) * 3.5;
        const pulse = 0.92 + Math.sin(this.time * 3.6 + x * 0.02) * 0.08;
        const g = ctx.createRadialGradient(0, -64 + bob, 4, 0, -64 + bob, 58 * pulse);
        if (tint === 'blue') {
          g.addColorStop(0, 'rgba(186, 230, 253, 0.85)');
          g.addColorStop(0.45, 'rgba(56, 189, 248, 0.34)');
          g.addColorStop(1, 'rgba(56, 189, 248, 0)');
        } else {
          g.addColorStop(0, 'rgba(254, 240, 138, 0.82)');
          g.addColorStop(0.45, 'rgba(251, 191, 36, 0.32)');
          g.addColorStop(1, 'rgba(245, 158, 11, 0)');
        }
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.arc(0, -64 + bob, 58 * pulse, 0, Math.PI * 2);
        ctx.fill();

        if (relic) {
          const w = sizeH * (relic.width / relic.height);
          if (tint === 'blue') ctx.filter = 'hue-rotate(155deg) saturate(1.1)';
          ctx.drawImage(relic.canvas, -w / 2, -40 - sizeH + bob, w, sizeH);
          ctx.filter = 'none';
        } else {
          const bs = this.assets.sprites.bloodstain;
          if (bs) {
            drawSpriteFrame(ctx, bs, 0, -34 + bob, {
              facing: 1,
              unitScale: 46 / Math.max(30, bs.h),
              alpha: 0.92,
              glowColor: tint === 'blue' ? '#7dd3fc' : '#fde047',
              glowBlur: 12,
            });
          }
        }
      }
      ctx.restore();
    };

    drawRelicAt(SOUL_CACHE_POS.x, SOUL_CACHE_POS.y, this.save.soulCacheClaimed, 'amber', 60);
    for (const bc of BONUS_CACHES) {
      drawRelicAt(bc.x, bc.y, this.claimedBonusCaches.has(bc.id), bc.tint, 50);
    }
  }

  private renderShortcutGateAndLever(ctx: CanvasRenderingContext2D): void {
    const arch = this.assets.props.shortcutArch;
    const leverSprite = this.assets.sprites.leverBase;
    const gateAmber = this.assets.props.gateAmber;
    const gateBlue = this.assets.props.gateBlue;

    const drawSealedGate = (
      gx: number,
      baseY: number,
      topY: number,
      openAnim: number,
      gateImg: typeof gateAmber,
      glowColor: string,
    ) => {
      const gateH = baseY - topY + 12;
      const openOffset = openAnim * (gateH * 0.9);
      ctx.save();
      ctx.beginPath();
      ctx.rect(gx - 110, topY - 12, 220, baseY - topY + 20);
      ctx.clip();

      if (gateImg) {
        const drawW = Math.min(138, gateH * (gateImg.width / gateImg.height) * 0.9);
        if (openAnim < 0.85) {
          ctx.shadowColor = glowColor;
          ctx.shadowBlur = 14 * (1 - openAnim);
        }
        ctx.drawImage(gateImg.canvas, gx - drawW * 0.5, topY - 4 - openOffset, drawW, gateH);
      } else {
        ctx.fillStyle = '#252834';
        ctx.fillRect(gx - 24, topY - openOffset, 48, gateH);
      }
      ctx.restore();

      // Ground contact shadow & stone gate sill
      ctx.save();
      ctx.fillStyle = 'rgba(0,0,0,0.48)';
      ctx.fillRect(gx - 56, baseY - 2, 112, 8);
      if (arch) {
        const archH = 262;
        const archW = archH * (arch.width / arch.height);
        ctx.drawImage(arch.canvas, gx - archW * 0.5, baseY - archH + 10, archW, archH);
      }
      ctx.restore();
    };

    const drawLever = (lx: number, ly: number, unlocked: boolean, color: string) => {
      const plinth = this.assets.props.trimPlinth;
      ctx.save();
      ctx.translate(lx, ly);
      ctx.fillStyle = 'rgba(0,0,0,0.52)';
      ctx.beginPath();
      ctx.ellipse(0, 3, 28, 6, 0, 0, Math.PI * 2);
      ctx.fill();
      if (plinth) {
        const pH = 22;
        const pW = pH * (plinth.width / plinth.height) * 1.4;
        ctx.drawImage(plinth.canvas, -pW * 0.5, -pH + 4, pW, pH);
      }
      if (leverSprite) {
        const targetH = 72;
        const unitScale = targetH / Math.max(30, leverSprite.h);
        drawSpriteFrame(ctx, leverSprite, 0, -14, {
          facing: unlocked ? -1 : 1,
          unitScale,
          glowColor: unlocked ? color : 'rgba(255,255,255,0.22)',
          glowBlur: unlocked ? 16 : 8,
        });
      }
      ctx.restore();
    };

    // Gate I (Amber Sun/Skull) on Main Path @ x=2060 + Lever I inside dead-end Branch A crypt
    drawSealedGate(LOWER_SHORTCUT_GATE_X, GROUND_Y, LOWER_SHORTCUT_GATE_TOP_Y, this.lowerGateOpenAnim, gateAmber, '#f59e0b');
    drawLever(LOWER_SHORTCUT_LEVER_X, LOWER_SHORTCUT_LEVER_Y, this.lowerShortcutUnlocked, '#fbbf24');

    // Gate II (Cerulean Bell/Moon) on Main Path @ x=5620 + Lever II inside dead-end Branch B Bell-Tower
    drawSealedGate(SHORTCUT_GATE_X, GROUND_Y, SHORTCUT_GATE_TOP_Y, this.gateOpenAnim, gateBlue, '#60a5fa');
    drawLever(SHORTCUT_LEVER_X, SHORTCUT_LEVER_Y, this.save.shortcutUnlocked, '#60a5fa');
  }

  private renderFogGate(ctx: CanvasRenderingContext2D): void {
    const h = 296;
    const isActiveFog = !(this.save.bossDefeated && !this.fogSealed);
    const portalImg = isActiveFog ? this.assets.props.fogPortal : this.assets.props.fogArch;
    ctx.save();
    ctx.translate(FOG_GATE_X, GROUND_Y);

    ctx.fillStyle = 'rgba(0,0,0,0.5)';
    ctx.beginPath();
    ctx.ellipse(0, 4, 86, 9, 0, 0, Math.PI * 2);
    ctx.fill();

    if (portalImg) {
      const w = h * (portalImg.width / portalImg.height);
      ctx.drawImage(portalImg.canvas, -w / 2, -h + 8, w, h);
      if (isActiveFog) {
        // Subtle animated translucent fog shimmer over the painted doorway barrier
        const pulse = 0.22 + Math.sin(this.time * 2.1) * 0.08;
        ctx.save();
        ctx.globalAlpha = pulse;
        const grad = ctx.createRadialGradient(0, -h * 0.42, 12, 0, -h * 0.42, w * 0.42);
        grad.addColorStop(0, 'rgba(241, 245, 249, 0.85)');
        grad.addColorStop(0.65, 'rgba(148, 163, 184, 0.35)');
        grad.addColorStop(1, 'rgba(148, 163, 184, 0)');
        ctx.fillStyle = grad;
        ctx.fillRect(-w * 0.32, -h * 0.82, w * 0.64, h * 0.8);
        ctx.restore();
      }
    } else if (isActiveFog) {
      const grad = ctx.createLinearGradient(0, -h, 0, 0);
      grad.addColorStop(0, 'rgba(203, 213, 225, 0.14)');
      grad.addColorStop(0.5, 'rgba(226, 232, 240, 0.5)');
      grad.addColorStop(1, 'rgba(148, 163, 184, 0.68)');
      ctx.fillStyle = grad;
      ctx.fillRect(-26, -h, 52, h);
    }
    ctx.restore();
  }

  private renderPlayer(ctx: CanvasRenderingContext2D): void {
    const jitter = this.hurtTimer > 0 && this.hitstopTimer > 0 ? (Math.random() - 0.5) * 6 : 0;
    drawPlayerSprite(ctx, this.assets.sprites, {
      x: this.px + jitter,
      y: this.py,
      facing: this.pFacing,
      time: this.time,
      vx: this.pvx,
      vy: this.pvy,
      grounded: this.pGrounded,
      action: this.action,
      actionProgress: this.actionDuration > 0 ? Math.min(1, this.actionTimer / this.actionDuration) : 0,
      hurt: this.hurtTimer > 0,
      invulnBlink: this.invulnTimer > 0 && this.action !== 'ROLL' && Math.floor(this.time * 18) % 2 === 0,
      scaleY: this.landSquash,
      rimLight: this.computeRimLight(this.px, this.py),
      groundY: this.findFloorUnder(this.px, this.py - 4),
    });

    if (this.wardActive) {
      const sigil = this.assets.sprites.fxWardSigil;
      if (sigil) {
        const size = 122 + Math.sin(this.time * 4.5) * 6;
        drawSpriteFrame(ctx, sigil, this.px, this.py - 50, {
          facing: 1,
          unitScale: size / Math.max(40, sigil.w),
          alpha: 0.72 + Math.sin(this.time * 5) * 0.14,
          rotation: this.time * 0.55,
          glowColor: '#fde68a',
          glowBlur: 12,
        });
      } else {
        ctx.save();
        ctx.strokeStyle = 'rgba(147, 197, 253, 0.82)';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.arc(this.px, this.py - 48, 50 + Math.sin(this.time * 6) * 3, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      }
    }
  }

  private renderEnemies(ctx: CanvasRenderingContext2D): void {
    const sp = this.assets.sprites;
    // Render brief fading hand-drawn corpse silhouettes first
    for (const c of this.deadCorpses) {
      const alpha = c.kind === 'boss' ? 1 : Math.max(0, 1 - c.life / c.maxLife);
      ctx.save();
      ctx.globalAlpha = alpha;
      if (c.kind === 'boss') {
        drawBossSprite(ctx, sp, {
          x: c.x,
          y: c.y,
          facing: c.facing,
          time: c.life,
          vx: 0,
          state: 'DEAD',
          stateTimer: 0,
          attackKind: '',
          phase: c.phase,
          flash: false,
          groundY: this.findFloorUnder(c.x, c.y - 4),
        });
      } else if (c.kind === 'footman') {
        drawFootmanSprite(ctx, sp, c.x, c.y, c.facing, c.life, 0, 'DEAD', false, 'thrust', 0, -1, this.findFloorUnder(c.x, c.y - 4));
      } else if (c.kind === 'crossbowman') {
        drawCrossbowmanSprite(ctx, sp, c.x, c.y, c.facing, c.life, 0, 'DEAD', false, 'shoot', 0, -1, this.findFloorUnder(c.x, c.y - 4));
      } else {
        drawHoundSprite(ctx, sp, c.x, c.y, c.facing, c.life, 0, 'DEAD', false, 'leap', 0, -1, this.findFloorUnder(c.x, c.y - 4));
      }
      ctx.restore();
    }

    for (const e of this.enemies) {
      if (e.state === 'DEAD') continue;
      const floorY = this.findFloorUnder(e.x, e.y - 4);

      if (e.kind === 'boss') {
        const transStage =
          this.bossTransition && this.bossTransition.bossId === e.id
            ? this.bossTransition.stage
            : undefined;
        let deathStage: 'kneel' | 'extinguish' | 'collapse' | undefined;
        let deathProgress: number | undefined;
        if (this.bossDeath && this.bossDeath.bossId === e.id) {
          const bd = this.bossDeath;
          deathStage = bd.stage;
          if (bd.stage === 'kneel') deathProgress = Math.min(1, bd.timer / 1.2);
          else if (bd.stage === 'extinguish') deathProgress = Math.min(1, (bd.timer - 1.2) / 1.4);
          else deathProgress = Math.min(1, (bd.timer - 2.6) / 1.2);
        }
        drawBossSprite(ctx, sp, {
          x: e.x,
          y: e.y,
          facing: e.facing,
          time: e.animTime,
          vx: e.vx,
          state: e.state,
          stateTimer: e.stateTimer,
          windupDuration: e.windupDuration,
          attackKind: e.attackKind,
          feintStage: e.feintStage,
          phase: e.phase,
          flash: e.flashTimer > 0,
          groundY: floorY,
          transitionStage: transStage,
          deathStage,
          deathProgress,
        });
      } else if (e.kind === 'footman') {
        drawFootmanSprite(
          ctx,
          sp,
          e.x,
          e.y,
          e.facing,
          e.animTime,
          e.vx,
          e.state,
          e.flashTimer > 0,
          e.attackKind,
          e.hurtTimer ?? 0,
          e.hurtDir ?? -1,
          floorY,
        );
      } else if (e.kind === 'crossbowman') {
        drawCrossbowmanSprite(
          ctx,
          sp,
          e.x,
          e.y,
          e.facing,
          e.animTime,
          e.vx,
          e.state,
          e.flashTimer > 0,
          e.attackKind,
          e.hurtTimer ?? 0,
          e.hurtDir ?? -1,
          floorY,
        );
      } else {
        drawHoundSprite(
          ctx,
          sp,
          e.x,
          e.y,
          e.facing,
          e.animTime,
          e.vx,
          e.state,
          e.flashTimer > 0,
          e.attackKind,
          e.hurtTimer ?? 0,
          e.hurtDir ?? -1,
          floorY,
        );
      }

      if (e.parryableWindow) {
        ctx.save();
        ctx.translate(e.x + e.facing * (e.kind === 'boss' ? 58 : 36), e.y - e.h * 0.65);
        const s = 14 + Math.sin(this.time * 42) * 4;
        ctx.fillStyle = '#fef08a';
        ctx.shadowColor = '#f59e0b';
        ctx.shadowBlur = 14;
        ctx.beginPath();
        for (let i = 0; i < 8; i++) {
          const r = i % 2 === 0 ? s * 1.85 : s * 0.34;
          const a = (i * Math.PI) / 4;
          if (i === 0) ctx.moveTo(Math.cos(a) * r, Math.sin(a) * r);
          else ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r);
        }
        ctx.closePath();
        ctx.fill();
        ctx.restore();
      }

      if (e.state === 'STAGGERED') {
        ctx.save();
        ctx.translate(e.x, e.y - e.h - 24);
        ctx.fillStyle = '#fbbf24';
        ctx.strokeStyle = '#7c2d12';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(0, -11);
        ctx.lineTo(11, 0);
        ctx.lineTo(0, 11);
        ctx.lineTo(-11, 0);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        ctx.restore();
      }

      if (e.kind !== 'boss' && (e.hp < e.maxHp || e.poise > 0)) {
        const bw = 58;
        const bx = e.x - bw / 2;
        const by = e.y - e.h - 14;
        ctx.fillStyle = 'rgba(0,0,0,0.78)';
        ctx.fillRect(bx - 1, by - 1, bw + 2, 7);
        ctx.fillStyle = '#fbbf24';
        ctx.fillRect(bx, by, bw * (e.hpGhost / e.maxHp), 5);
        ctx.fillStyle = '#b91c1c';
        ctx.fillRect(bx, by, bw * (e.hp / e.maxHp), 5);
      }
    }
  }

  private renderProjectiles(ctx: CanvasRenderingContext2D): void {
    const sp = this.assets.sprites;
    for (const p of this.projectiles) {
      const ang = Math.atan2(p.vy, p.vx);
      ctx.save();
      ctx.translate(p.x, p.y);
      if (p.kind === 'bolt') {
        // High-visibility horizontal crossbow bolts with tapered tracer streak & bright tip glint
        const variant = p.variant ?? 'iron';
        const frame =
          variant === 'volley'
            ? sp.projBoltVolley ?? sp.projBoltIron ?? sp.projBolt
            : variant === 'retreat'
              ? sp.projBoltRetreat ?? sp.projBoltIron ?? sp.projBolt
              : sp.projBoltIron ?? sp.projBolt;
        const trailLen = variant === 'volley' ? 68 : variant === 'retreat' ? 54 : 62;
        const coreColor = variant === 'volley' ? '#fb923c' : variant === 'retreat' ? '#bae6fd' : '#fde68a';
        const glowRgba =
          variant === 'volley'
            ? 'rgba(251, 146, 60, 0.72)'
            : variant === 'retreat'
              ? 'rgba(186, 230, 253, 0.65)'
              : 'rgba(253, 230, 138, 0.68)';

        ctx.rotate(ang);
        // Tapered translucent velocity streak behind the bolt for instant readability
        const grad = ctx.createLinearGradient(-trailLen, 0, 16, 0);
        grad.addColorStop(0, 'rgba(255,255,255,0)');
        grad.addColorStop(0.65, glowRgba);
        grad.addColorStop(1, '#ffffff');
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.moveTo(-trailLen, 0);
        ctx.lineTo(12, -3.5);
        ctx.lineTo(16, 0);
        ctx.lineTo(12, 3.5);
        ctx.closePath();
        ctx.fill();

        if (frame) {
          const targetW = variant === 'volley' ? 44 : variant === 'retreat' ? 40 : 46;
          const unitScale = targetW / Math.max(16, frame.w);
          drawSpriteFrame(ctx, frame, 0, 0, {
            facing: 1,
            unitScale,
            glowColor: coreColor,
            glowBlur: variant === 'volley' ? 15 : 13,
          });
        } else {
          ctx.fillStyle = '#f8fafc';
          ctx.fillRect(-18, -2.5, 36, 5);
        }

        // Crisp bright arrowhead glint marks the exact hitbox front for clean parries
        ctx.fillStyle = '#ffffff';
        ctx.shadowColor = coreColor;
        ctx.shadowBlur = 12;
        ctx.beginPath();
        ctx.arc(16, 0, 2.8, 0, Math.PI * 2);
        ctx.fill();
        ctx.shadowBlur = 0;
      } else if (p.kind === 'cinder_bolt' && sp.projCinderBolt) {
        // Strictly horizontal molten spell lance matched to Knight arm/sword scale (~60px)
        const targetW = 60;
        const unitScale = targetW / Math.max(24, sp.projCinderBolt.w);
        ctx.rotate(ang);
        drawSpriteFrame(ctx, sp.projCinderBolt, 0, 0, {
          facing: 1,
          unitScale,
          glowColor: '#fde047',
          glowBlur: 14,
        });
      } else if (p.kind === 'ember_wave' && sp.projEmberWave) {
        // Waist-high rolling horizontal flame wave crest grounded on the stone deck (~68px tall)
        const dir: 1 | -1 = p.vx >= 0 ? 1 : -1;
        const targetH = Math.max(66, p.radius * 2.4);
        const unitScale = targetH / Math.max(36, sp.projEmberWave.h);
        drawSpriteFrame(ctx, sp.projEmberWave, 0, 24, {
          facing: dir,
          unitScale,
          glowColor: '#f97316',
          glowBlur: 16,
        });
      } else if (p.kind === 'boss_wave' && sp.projBossWave) {
        // Ground-hugging flat-bottomed volcanic surge strictly flush on GROUND_Y
        const dir: 1 | -1 = p.vx >= 0 ? 1 : -1;
        const targetH = Math.max(82, p.radius * 3.4);
        const unitScale = targetH / Math.max(36, sp.projBossWave.h);
        drawSpriteFrame(ctx, sp.projBossWave, 0, GROUND_Y - p.y + 4, {
          facing: dir,
          unitScale,
          glowColor: '#fb923c',
          glowBlur: 18,
        });
      } else if (p.kind === 'boss_x_wave' && sp.projBossXWave) {
        // Blazing horizontal twin-sword X-slash projectile facing strictly along velocity
        const dir: 1 | -1 = p.vx >= 0 ? 1 : -1;
        const targetW = 112;
        const unitScale = targetW / Math.max(36, sp.projBossXWave.w);
        drawSpriteFrame(ctx, sp.projBossXWave, 0, 0, {
          facing: dir,
          unitScale,
          glowColor: '#fde047',
          glowBlur: 20,
        });
      } else {
        ctx.rotate(ang);
        ctx.fillStyle = '#fef08a';
        ctx.beginPath();
        ctx.arc(0, 0, Math.max(6, p.radius * 0.5), 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }
  }

  private renderSlashArcs(ctx: CanvasRenderingContext2D): void {
    const sp = this.assets.sprites;
    const lightArc = sp.vfxLightSlash;
    const heavyArc = sp.vfxHeavySlash;
    for (const s of this.slashArcs) {
      const t = s.life / s.maxLife;
      // Painted icy-blue parry crescent deflection sprite
      if (s.kind === 'parry') {
        if (sp.fxParryCrescent) {
          const size = s.radius * 1.95 * (0.9 + t * 0.25);
          // Mirror horizontally so the shield deflection wave curves OUTWARD in front of the player!
          drawSpriteFrame(ctx, sp.fxParryCrescent, s.x, s.y, {
            facing: -s.facing as 1 | -1,
            unitScale: size / Math.max(24, sp.fxParryCrescent.h),
            alpha: Math.max(0, (1 - t) * 0.94),
            glowColor: '#7dd3fc',
            glowBlur: 14,
          });
        }
        continue;
      }

      // Painted piercing steel thrust streak sprite
      if (s.kind === 'thrust' && sp.fxSpearThrust) {
        const size = s.radius * 2.15 * (0.92 + t * 0.2);
        drawSpriteFrame(ctx, sp.fxSpearThrust, s.x + s.facing * (s.radius * 0.4), s.y, {
          facing: s.facing,
          unitScale: size / Math.max(24, sp.fxSpearThrust.w),
          alpha: Math.max(0, (1 - t) * 0.9),
          glowColor: '#e2e8f0',
          glowBlur: 8,
        });
        continue;
      }

      const isPlayerSwing = s.kind === 'light' || s.kind === 'heavy';
      const isFlame = s.kind === 'heavy' || s.kind === 'boss' || s.kind === 'riposte';
      const arcFrame = isFlame ? heavyArc : lightArc;
      if (arcFrame) {
        const size = s.radius * 1.85 * (0.94 + t * 0.16);
        const unitScale = size / Math.max(40, arcFrame.w);
        const peakAlpha = isPlayerSwing
          ? s.kind === 'heavy'
            ? 0.34
            : 0.24
          : s.kind === 'boss'
            ? 0.38
            : 0.78;
        drawSpriteFrame(ctx, arcFrame, s.x + s.facing * (s.radius * 0.24), s.y, {
          facing: s.facing,
          unitScale,
          alpha: Math.max(0, (1 - t) * peakAlpha),
          rotation: (s.startAngle + s.endAngle) * 0.12,
          glowColor: s.glowColor,
          glowBlur: isPlayerSwing || s.kind === 'boss' ? 6 : 12,
        });
      }
    }
  }

  private renderShockwaves(ctx: CanvasRenderingContext2D): void {
    const crest = this.assets.sprites.fxShockwaveCrest;
    for (const sw of this.shockwaves) {
      const t = sw.life / sw.maxLife;
      const alpha = Math.max(0, 1 - t);
      if (crest && sw.maxRadius >= 90) {
        const size = sw.maxRadius * 1.45 * (0.65 + t * 0.5);
        drawSpriteFrame(ctx, crest, sw.x, sw.y + 12, {
          facing: 1,
          unitScale: size / Math.max(40, crest.w),
          alpha: alpha * 0.9,
          glowColor: sw.color,
          glowBlur: 12,
        });
      } else {
        ctx.save();
        ctx.globalAlpha = alpha;
        ctx.strokeStyle = sw.color;
        ctx.lineWidth = sw.lineWidth * alpha;
        ctx.beginPath();
        ctx.arc(sw.x, sw.y, sw.radius, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      }
    }
  }

  private renderParryBurst(ctx: CanvasRenderingContext2D): void {
    const pBurst = this.assets.sprites.vfxParryBurst;
    if (this.parryBurstLife > 0) {
      if (pBurst) {
        const size = 195 * (1.28 - this.parryBurstLife * 0.35);
        drawSpriteFrame(ctx, pBurst, this.parryBurstX, this.parryBurstY, {
          facing: 1,
          unitScale: size / Math.max(40, pBurst.w),
          alpha: this.parryBurstLife,
          rotation: (1 - this.parryBurstLife) * 0.45,
          glowColor: '#bae6fd',
          glowBlur: 16,
        });
      } else {
        ctx.save();
        ctx.translate(this.parryBurstX, this.parryBurstY);
        ctx.globalAlpha = this.parryBurstLife;
        for (let i = 0; i < 12; i++) {
          const ang = (i * Math.PI * 2) / 12 + 0.15;
          const len = (i % 2 === 0 ? 110 : 62) * (1.3 - this.parryBurstLife * 0.4);
          ctx.strokeStyle = i % 2 === 0 ? '#f0f9ff' : '#93c5fd';
          ctx.lineWidth = i % 2 === 0 ? 3.5 : 2;
          ctx.beginPath();
          ctx.moveTo(0, 0);
          ctx.lineTo(Math.cos(ang) * len, Math.sin(ang) * len);
          ctx.stroke();
        }
        ctx.restore();
      }
    }

    // Towering golden flame pillars during Phase 1->2 awakening transition
    const pillar = this.assets.sprites.fxBossPillar;
    if (pillar) {
      for (const bp of this.bossPillars) {
        const t = bp.life / bp.maxLife;
        const grow = t < 0.2 ? t / 0.2 : 1;
        const alpha = t > 0.65 ? Math.max(0, 1 - (t - 0.65) / 0.35) : 1;
        const targetH = 420 * (0.6 + grow * 0.55);
        drawSpriteFrame(ctx, pillar, bp.x, bp.y + 8, {
          facing: 1,
          unitScale: targetH / Math.max(60, pillar.h),
          alpha: alpha * 0.94,
          glowColor: '#fde047',
          glowBlur: 28,
        });
      }
    }

    // Hand-drawn volcanic magma fissures / eruptions anchored flush to slam impact points
    const fissure = this.assets.sprites.fxLavaFissure ?? this.assets.sprites.fxVolcanoErupt;
    if (fissure) {
      for (const ve of this.volcanoErupts) {
        const t = ve.life / ve.maxLife;
        const rise = t < 0.22 ? t / 0.22 : 1;
        const alpha = t > 0.6 ? Math.max(0, 1 - (t - 0.6) / 0.4) : 1;
        const targetH = 152 * ve.scale * (0.6 + rise * 0.5);
        drawSpriteFrame(ctx, fissure, ve.x, ve.y + 6, {
          facing: 1,
          unitScale: targetH / Math.max(40, fissure.h),
          alpha: alpha * 0.95,
          glowColor: '#f97316',
          glowBlur: 20,
        });
      }
    }

    // Hand-drawn golden critical starbursts
    const cBurst = this.assets.sprites.vfxCritBurst;
    if (cBurst) {
      for (const cb of this.critBursts) {
        const t = cb.life / cb.maxLife;
        const size = 148 * cb.scale * (0.7 + t * 0.65);
        drawSpriteFrame(ctx, cBurst, cb.x, cb.y, {
          facing: 1,
          unitScale: size / Math.max(40, cBurst.w),
          alpha: Math.max(0, 1 - t),
          rotation: t * 0.4,
          glowColor: '#fbbf24',
          glowBlur: 18,
        });
      }
    }
  }

  private renderParticles(ctx: CanvasRenderingContext2D): void {
    const smokeFrame = this.assets.sprites.vfxSmoke;
    const sparkFrame = this.assets.sprites.vfxSparks;
    for (let i = 0; i < this.particles.length; i++) {
      const pt = this.particles[i];
      if (pt.kind === 'smoke' && smokeFrame) {
        const size = pt.size * 5.2;
        drawSpriteFrame(ctx, smokeFrame, pt.x, pt.y, {
          facing: i % 2 === 0 ? 1 : -1,
          unitScale: size / Math.max(20, smokeFrame.w),
          alpha: pt.alpha * 0.72,
          rotation: pt.rot ?? 0,
        });
        continue;
      }
      if (pt.kind === 'shard' && sparkFrame && i % 3 === 0) {
        const size = pt.size * 4.4;
        drawSpriteFrame(ctx, sparkFrame, pt.x, pt.y, {
          facing: 1,
          unitScale: size / Math.max(20, sparkFrame.w),
          alpha: pt.alpha,
          rotation: pt.rot ?? 0,
          glowColor: pt.color,
          glowBlur: 8,
        });
        continue;
      }
      ctx.save();
      ctx.globalAlpha = pt.alpha;
      if (pt.glow) {
        ctx.shadowColor = pt.color;
        ctx.shadowBlur = 10;
      }
      ctx.fillStyle = pt.color;
      if (pt.kind === 'shard') {
        ctx.translate(pt.x, pt.y);
        ctx.rotate(pt.rot ?? 0);
        ctx.beginPath();
        ctx.moveTo(0, -pt.size);
        ctx.lineTo(pt.size * 0.65, 0);
        ctx.lineTo(0, pt.size);
        ctx.lineTo(-pt.size * 0.65, 0);
        ctx.closePath();
        ctx.fill();
      } else if (pt.kind === 'wood') {
        ctx.translate(pt.x, pt.y);
        ctx.rotate(pt.rot ?? 0);
        const len = pt.size * 2.4;
        const thk = Math.max(2, pt.size * 0.62);
        ctx.fillRect(-len * 0.5, -thk * 0.5, len, thk);
        ctx.strokeStyle = 'rgba(20, 12, 8, 0.72)';
        ctx.lineWidth = 0.8;
        ctx.strokeRect(-len * 0.5, -thk * 0.5, len, thk);
      } else if (pt.kind === 'ceramic') {
        ctx.translate(pt.x, pt.y);
        ctx.rotate(pt.rot ?? 0);
        ctx.beginPath();
        ctx.moveTo(-pt.size * 0.8, -pt.size * 0.4);
        ctx.lineTo(pt.size * 0.9, -pt.size * 0.55);
        ctx.lineTo(pt.size * 0.5, pt.size * 0.85);
        ctx.lineTo(-pt.size * 0.75, pt.size * 0.35);
        ctx.closePath();
        ctx.fill();
        ctx.strokeStyle = 'rgba(30, 32, 42, 0.55)';
        ctx.lineWidth = 0.8;
        ctx.stroke();
      } else {
        ctx.beginPath();
        ctx.arc(pt.x, pt.y, pt.size, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }
  }

  private renderGroundMist(ctx: CanvasRenderingContext2D): void {
    ctx.save();
    for (const mb of this.mistBands) {
      const g = ctx.createRadialGradient(
        mb.x + mb.w * 0.5,
        mb.y + mb.h * 0.5,
        10,
        mb.x + mb.w * 0.5,
        mb.y + mb.h * 0.5,
        mb.w * 0.5,
      );
      g.addColorStop(0, `rgba(178, 186, 204, ${mb.a})`);
      g.addColorStop(1, 'rgba(178, 186, 204, 0)');
      ctx.fillStyle = g;
      ctx.fillRect(mb.x, mb.y, mb.w, mb.h);
    }
    ctx.restore();
  }

  private renderCombatTexts(ctx: CanvasRenderingContext2D): void {
    ctx.save();
    ctx.textAlign = 'center';
    for (const ct of this.combatTexts) {
      const alpha = Math.max(0, 1 - Math.pow(ct.life / ct.maxLife, 1.5));
      ctx.globalAlpha = alpha;
      ctx.font = `700 ${ct.size}px 'Cormorant SC', 'Cinzel', 'Cormorant Garamond', Georgia, serif`;
      ctx.strokeStyle = 'rgba(0, 0, 0, 0.92)';
      ctx.lineWidth = 4.5;
      ctx.strokeText(ct.text, ct.x, ct.y);
      ctx.fillStyle = ct.color;
      ctx.fillText(ct.text, ct.x, ct.y);
      if (ct.subtext) {
        ctx.font = `600 ${Math.round(ct.size * 0.6)}px Plus Jakarta Sans, sans-serif`;
        ctx.strokeText(ct.subtext, ct.x, ct.y + ct.size * 0.72);
        ctx.fillStyle = '#fde68a';
        ctx.fillText(ct.subtext, ct.x, ct.y + ct.size * 0.72);
      }
    }
    ctx.restore();
  }

  private renderGroundDecals(ctx: CanvasRenderingContext2D): void {
    if (this.groundDecals.length === 0) return;
    ctx.save();
    for (const d of this.groundDecals) {
      const fade = Math.max(0, 1 - Math.pow(d.life / d.maxLife, 1.8));
      ctx.save();
      ctx.translate(d.x, d.y + 1.5);
      if (d.kind === 'scorch') {
        const g = ctx.createRadialGradient(0, 0, 2, 0, 0, d.w * 0.55);
        g.addColorStop(0, `rgba(12, 8, 6, ${0.72 * fade})`);
        g.addColorStop(0.55, `rgba(42, 22, 12, ${0.42 * fade})`);
        g.addColorStop(1, 'rgba(12, 8, 6, 0)');
        ctx.fillStyle = g;
        ctx.scale(1, 0.22);
        ctx.beginPath();
        ctx.arc(0, 0, d.w * 0.55, 0, Math.PI * 2);
        ctx.fill();
      } else {
        // Jagged impact crack marks radiating flush on the deck stone
        ctx.strokeStyle = `rgba(10, 10, 14, ${0.76 * fade})`;
        ctx.lineWidth = 1.9;
        ctx.lineCap = 'round';
        const hw = d.w * 0.48;
        ctx.beginPath();
        ctx.moveTo(-hw, 1);
        ctx.lineTo(-hw * 0.45, -2.5);
        ctx.lineTo(0, 2);
        ctx.lineTo(hw * 0.4, -2);
        ctx.lineTo(hw, 1.5);
        ctx.moveTo(-hw * 0.25, -1);
        ctx.lineTo(-hw * 0.12, 5.5);
        ctx.moveTo(hw * 0.22, 0.5);
        ctx.lineTo(hw * 0.35, 6);
        ctx.stroke();
        ctx.strokeStyle = `rgba(255, 220, 175, ${0.14 * fade})`;
        ctx.lineWidth = 0.8;
        ctx.stroke();
      }
      ctx.restore();
    }
    ctx.restore();
  }

  private renderForegroundParallax(
    ctx: CanvasRenderingContext2D,
    w: number,
    h: number,
    zone: ZoneId,
  ): void {
    // Keep boss combat center completely unobstructed; only softly frame outer vertical edges
    const fgColor =
      zone === 'crypt'
        ? 'rgba(4, 10, 12, 0.72)'
        : zone === 'tower'
          ? 'rgba(5, 8, 18, 0.68)'
          : 'rgba(6, 6, 10, 0.68)';

    const spacing = zone === 'cathedral' ? 1180 : 940;
    const parallaxOffset = ((this.camX * 1.22) % spacing + spacing) % spacing;

    ctx.save();
    ctx.fillStyle = fgColor;

    // Distant passing dark foreground silhouettes strictly confined to top & bottom extreme edges
    for (let x = -parallaxOffset - 80; x < w + spacing; x += spacing) {
      // Top corner hanging stone arch rib / chain tip
      ctx.beginPath();
      ctx.moveTo(x - 36, 0);
      ctx.lineTo(x + 36, 0);
      ctx.lineTo(x + 14, h * 0.085);
      ctx.lineTo(x - 14, h * 0.085);
      ctx.closePath();
      ctx.fill();

      // Subtle hanging dark chain line on upper margin (crypt & tower flavor)
      if (zone === 'crypt' || zone === 'tower') {
        ctx.fillRect(x + spacing * 0.45 - 2, 0, 4, h * 0.14);
        ctx.beginPath();
        ctx.arc(x + spacing * 0.45, h * 0.14, 5, 0, Math.PI * 2);
        ctx.fill();
      }

      // Low foreground stone coping / grass tuft silhouette strictly below feet level
      ctx.beginPath();
      ctx.moveTo(x - 90, h);
      ctx.lineTo(x - 52, h - h * 0.068);
      ctx.lineTo(x + 18, h - h * 0.052);
      ctx.lineTo(x + 76, h - h * 0.072);
      ctx.lineTo(x + 115, h);
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();
  }
}
