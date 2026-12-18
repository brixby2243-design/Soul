import { sound } from './audio';
import { loadGameAssets, type GameAssets, type SpriteKey } from './sprites';
import {
  BONFIRES,
  DEFAULT_SAVE_DATA,
  SPELL_DEFS,
  type BonfireId,
  type CombatText,
  type EnemyEntity,
  type EnemyState,
  type GameScreen,
  type HudSnapshot,
  type InputState,
  type InteractPrompt,
  type Particle,
  type PlayerSaveData,
  type Projectile,
  type SlashArc,
  type SpellId,
} from './types';
import {
  BOSS_ARENA_MAX_X,
  BOSS_ARENA_MIN_X,
  createInitialEnemies,
  FOG_GATE_X,
  GARGOYLE_XS,
  GROUND_Y,
  LANTERNS,
  PIT_DEATH_Y,
  PLATFORMS,
  SHORTCUT_GATE_TOP_Y,
  SHORTCUT_GATE_X,
  SHORTCUT_LEVER_X,
  SHORTCUT_LEVER_Y,
  SOUL_CACHE_POS,
  WORLD_WIDTH,
} from './world';

const GRAVITY = 1520;
const PLAYER_W = 48;
const PLAYER_H = 88;
const PARRY_TAP_MS = 225;
const PARRY_ACTIVE_SEC = 0.28;
const ROLL_DURATION_SEC = 0.42;
const ROLL_IFRAMES_SEC = 0.32;
const ROLL_SPEED = 490;
const BASE_MOVE_SPEED = 278;
const JUMP_VELOCITY = -635;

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
  private assets: GameAssets = { bg: null, sprites: {}, ready: false };

  private rafId = 0;
  private lastTs = 0;
  private hudEmitTimer = 0;
  private time = 0;
  private running = false;

  // Game screen state
  private screen: GameScreen = 'TITLE';

  // Camera & juice
  private camX = 0;
  private camY = 0;
  private shakeTimer = 0;
  private shakeMag = 0;
  private hitstopTimer = 0;
  private bannerTimer = 0;
  private activeBanner: HudSnapshot['activeBanner'] = null;
  private crimsonFlash = 0;
  private parryFlash = 0;
  private gateOpenAnim = 0; // 0 closed, 1 open

  // Save data
  private save: PlayerSaveData = { ...DEFAULT_SAVE_DATA, litBonfires: [] };

  // Input
  private input: InputState = { moveX: 0, moveY: 0, jumpHeld: false, shieldHeld: false };
  private shieldDownTime = 0;
  private shieldActiveHold = false;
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

  // Player combat action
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

  // World entities
  private enemies: EnemyEntity[] = [];
  private projectiles: Projectile[] = [];
  private particles: Particle[] = [];
  private ambientEmbers: { x: number; y: number; vx: number; vy: number; r: number; a: number }[] = [];
  private slashArcs: SlashArc[] = [];
  private combatTexts: CombatText[] = [];
  private nextProjectileId = 1;

  // Boss fight state
  private bossActive = false;
  private fogSealed = false;
  private bossStaggerBannerShown = false;

  // Viewport logical size
  private viewW = 960;
  private viewH = 540;

  constructor(canvas: HTMLCanvasElement, callbacks: EngineCallbacks) {
    this.canvas = canvas;
    const context = canvas.getContext('2d');
    if (!context) {
      throw new Error('Could not acquire 2D rendering context');
    }
    this.ctx = context;
    this.callbacks = callbacks;

    for (let i = 0; i < 42; i++) {
      this.ambientEmbers.push({
        x: Math.random() * 1400,
        y: Math.random() * 720,
        vx: -18 - Math.random() * 26,
        vy: -12 - Math.random() * 24,
        r: 1 + Math.random() * 2.2,
        a: 0.25 + Math.random() * 0.55,
      });
    }

    this.applySaveData(this.save, true);
    void loadGameAssets().then((loaded) => {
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
      const rawDt = (ts - this.lastTs) / 1000;
      this.lastTs = ts;
      const dt = Math.min(0.05, Math.max(0.001, rawDt));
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

  public handleResize(): void {
    const parent = this.canvas.parentElement;
    const w = parent ? parent.clientWidth : window.innerWidth;
    const h = parent ? parent.clientHeight : window.innerHeight;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    this.canvas.width = Math.max(1, Math.round(w * dpr));
    this.canvas.height = Math.max(1, Math.round(h * dpr));
    this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    // Keep consistent vertical world framing (~580px world height visible) regardless of screen aspect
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
    if (respawnAtBonfire) {
      this.respawnPlayerAtBonfire(false);
    }
    this.emitHud();
  }

  public setScreen(screen: GameScreen): void {
    this.screen = screen;
    if (screen !== 'PLAYING') {
      this.input.moveX = 0;
      this.input.shieldHeld = false;
      this.shieldActiveHold = false;
    }
    this.callbacks.onScreenChange(screen);
    this.emitHud();
  }

  public startGame(): void {
    sound.unlock();
    this.setScreen('PLAYING');
    if (this.save.litBonfires.length === 0) {
      this.spawnBanner('ASHLIT GOTHIC BRIDGE', 'bonfire', 2.4);
    }
  }

  public triggerNgPlusBossReset(): void {
    this.save = {
      ...this.save,
      bossDefeated: false,
    };
    this.bossActive = false;
    this.fogSealed = false;
    this.respawnPlayerAtBonfire(false);
    this.callbacks.onSaveRequested(this.cloneSave());
    this.setScreen('PLAYING');
    this.spawnBanner('THE ARBITER RISES AGAIN', 'death', 2.4);
  }

  public setMoveInput(x: number, y = 0): void {
    this.input.moveX = Math.max(-1, Math.min(1, x));
    this.input.moveY = Math.max(-1, Math.min(1, y));
  }

  public pressJump(): void {
    sound.unlock();
    if (this.screen !== 'PLAYING' || this.action === 'DEAD') return;
    if (this.input.moveY > 0.65 && this.pGrounded) {
      this.dropThroughTimer = 0.25;
      this.pGrounded = false;
      this.py += 4;
      this.pvy = 80;
      return;
    }
    this.input.jumpHeld = true;
    this.jumpBufferTimer = 0.13;
  }

  public releaseJump(): void {
    this.input.jumpHeld = false;
    if (this.pvy < -210) {
      this.pvy *= 0.58;
    }
  }

  public pressLightAttack(): void {
    sound.unlock();
    if (this.screen !== 'PLAYING' || this.action === 'DEAD') return;
    if (this.action === 'ROLL' || this.action === 'HEAL' || this.action === 'RIPOSTE') return;

    // Check for Riposte / Critical Strike opportunity on nearby staggered enemy!
    const riposteTarget = this.findRiposteTarget();
    if (riposteTarget && this.pGrounded) {
      this.startRiposte(riposteTarget);
      return;
    }

    if (this.action === 'LIGHT_1' || this.action === 'LIGHT_2' || this.action === 'LIGHT_3') {
      if (this.actionTimer > this.actionDuration * 0.45) {
        // Queue smoothly into next combo step
        if (this.pStamina < 12) return;
      } else {
        return;
      }
    } else if (this.action === 'HEAVY' || this.action === 'CAST' || this.action === 'PARRY') {
      return;
    }

    if (!this.spendStamina(16)) return;

    const step: 1 | 2 | 3 = this.comboWindow > 0 ? this.nextComboStep : 1;
    this.action = step === 1 ? 'LIGHT_1' : step === 2 ? 'LIGHT_2' : 'LIGHT_3';
    this.actionTimer = 0;
    this.actionDuration = step === 3 ? 0.42 : 0.31;
    this.actionHitIds.clear();
    this.comboWindow = 0.58;
    this.nextComboStep = step === 1 ? 2 : step === 2 ? 3 : 1;
    if (Math.abs(this.input.moveX) > 0.2) {
      this.pFacing = this.input.moveX > 0 ? 1 : -1;
    }
    this.pvx = this.pFacing * (step === 3 ? 165 : 105);
    sound.playSwing(step === 3);

    this.slashArcs.push({
      x: this.px + this.pFacing * 28,
      y: this.py - 46,
      facing: this.pFacing,
      radius: step === 3 ? 76 : 64,
      startAngle: step === 2 ? 1.05 : -1.25,
      endAngle: step === 2 ? -1.15 : 1.05,
      color: step === 3 ? '#fff5dc' : '#dce6f2',
      glowColor: step === 3 ? '#f59e0b' : '#93c5fd',
      width: step === 3 ? 14 : 10,
      life: 0,
      maxLife: 0.21,
    });
  }

  public pressHeavyAttack(): void {
    sound.unlock();
    if (this.screen !== 'PLAYING' || this.action === 'DEAD') return;
    if (this.action !== 'IDLE' && this.action !== 'BLOCK') return;

    const riposteTarget = this.findRiposteTarget();
    if (riposteTarget && this.pGrounded) {
      this.startRiposte(riposteTarget);
      return;
    }

    if (!this.spendStamina(32)) return;
    this.action = 'HEAVY';
    this.actionTimer = 0;
    this.actionDuration = 0.56;
    this.actionHitIds.clear();
    if (Math.abs(this.input.moveX) > 0.2) {
      this.pFacing = this.input.moveX > 0 ? 1 : -1;
    }
    this.pvx = this.pFacing * 195;
    sound.playSwing(true);

    this.slashArcs.push({
      x: this.px + this.pFacing * 32,
      y: this.py - 48,
      facing: this.pFacing,
      radius: 86,
      startAngle: -1.5,
      endAngle: 1.25,
      color: '#fff1cc',
      glowColor: '#f97316',
      width: 18,
      life: 0,
      maxLife: 0.34,
    });
  }

  public pressRoll(): void {
    sound.unlock();
    if (this.screen !== 'PLAYING' || this.action === 'DEAD') return;
    if (this.action === 'ROLL' || this.action === 'RIPOSTE') return;
    if (!this.spendStamina(22)) return;

    this.action = 'ROLL';
    this.actionTimer = 0;
    this.actionDuration = ROLL_DURATION_SEC;
    this.invulnTimer = Math.max(this.invulnTimer, ROLL_IFRAMES_SEC);
    this.rollDir = Math.abs(this.input.moveX) > 0.15 ? (this.input.moveX > 0 ? 1 : -1) : this.pFacing;
    this.pFacing = this.rollDir;
    this.shieldActiveHold = false;
    sound.playRoll();
    this.spawnDustBurst(this.px, this.py, 7, '#a89f91');
  }

  /**
   * Dual-purpose Shield button:
   * - Short tap (< 225ms) = PARRY (silver flash window for staggering & riposte!)
   * - Hold (>= 225ms) = BLOCK (absorbs hits at stamina cost -> "- BLOCKED")
   */
  public pressShield(): void {
    sound.unlock();
    if (this.screen !== 'PLAYING' || this.action === 'DEAD') return;
    if (this.input.shieldHeld) return;
    this.input.shieldHeld = true;
    this.shieldDownTime = performance.now();
    this.shieldActiveHold = false;

    // Trigger instant parry attempt on press so timing feels ultra-responsive on mobile!
    if (this.action === 'IDLE' && !this.staminaExhausted && this.pStamina >= 10) {
      this.spendStamina(12);
      this.action = 'PARRY';
      this.actionTimer = 0;
      this.actionDuration = 0.34;
      this.parryWindowTimer = PARRY_ACTIVE_SEC;
      sound.playParryRaise();
      this.slashArcs.push({
        x: this.px + this.pFacing * 24,
        y: this.py - 48,
        facing: this.pFacing,
        radius: 52,
        startAngle: -1.15,
        endAngle: 1.15,
        color: '#e0f2fe',
        glowColor: '#60a5fa',
        width: 9,
        life: 0,
        maxLife: 0.22,
      });
    }
  }

  public releaseShield(): void {
    this.input.shieldHeld = false;
    const heldMs = performance.now() - this.shieldDownTime;
    this.shieldActiveHold = false;
    if (this.action === 'BLOCK') {
      this.action = 'IDLE';
    }
    // If it was a crisp tap, keep parry window finishing naturally
    if (heldMs < PARRY_TAP_MS && this.action === 'PARRY') {
      return;
    }
  }

  public pressEstus(): void {
    sound.unlock();
    if (this.screen !== 'PLAYING' || this.action === 'DEAD') return;
    if (this.action !== 'IDLE' && this.action !== 'BLOCK') return;
    if (this.save.estusCount <= 0) {
      this.spawnText(this.px, this.py - 102, 'Empty', '#9ca3af', 14);
      return;
    }
    const maxHp = getMaxHp(this.save.vigor);
    if (this.pHp >= maxHp) return;

    this.action = 'HEAL';
    this.actionTimer = 0;
    this.actionDuration = 0.56;
    this.healApplied = false;
    this.pvx *= 0.25;
  }

  public pressSpell(): void {
    sound.unlock();
    if (this.screen !== 'PLAYING' || this.action === 'DEAD') return;
    if (this.action !== 'IDLE' && this.action !== 'BLOCK') return;
    const def = SPELL_DEFS[this.save.attunedSpell];
    if (this.pMana < def.manaCost) {
      this.spawnText(this.px, this.py - 102, 'No Mana', '#60a5fa', 14);
      return;
    }
    this.action = 'CAST';
    this.actionTimer = 0;
    this.actionDuration = 0.4;
    this.castApplied = false;
    this.pvx *= 0.3;
    sound.playSpellCast();
  }

  public pressInteract(): void {
    sound.unlock();
    if (this.screen !== 'PLAYING' || this.action === 'DEAD') return;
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
      this.spawnBanner('BONFIRE LIT', 'bonfire', 2.6);
      this.spawnBurst(this.px, this.py - 30, 26, '#fbbf24', true);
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

    if (prompt.kind === 'LEVER') {
      if (!this.save.shortcutUnlocked) {
        this.save.shortcutUnlocked = true;
        sound.playLever();
        this.triggerShake(0.35, 8);
        this.spawnBanner('SHORTCUT OPENED', 'shortcut', 2.4);
        this.spawnText(SHORTCUT_GATE_X, SHORTCUT_GATE_TOP_Y, 'Gate Raised', '#fbbf24', 18);
        this.callbacks.onSaveRequested(this.cloneSave());
      }
      return;
    }

    if (prompt.kind === 'FOG_GATE') {
      this.px = FOG_GATE_X + 95;
      this.py = GROUND_Y;
      this.pvx = 0;
      if (!this.save.bossDefeated) {
        this.bossActive = true;
        this.fogSealed = true;
        this.bossStaggerBannerShown = false;
        sound.playBossStagger();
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
      this.spawnBurst(this.px, this.py - 40, 24, '#c084fc', true);
      this.spawnText(this.px, this.py - 110, `+${recovered} SOULS`, '#e9d5ff', 22, 'Recovered');
      this.callbacks.onSaveRequested(this.cloneSave());
      this.emitHud();
      return;
    }

    if (prompt.kind === 'SOUL_CACHE') {
      this.save.soulCacheClaimed = true;
      this.save.souls += 600;
      this.save.estusMax = Math.min(10, this.save.estusMax + 1);
      this.save.estusCount = Math.min(this.save.estusMax, this.save.estusCount + 1);
      sound.playBonfireLit();
      this.spawnBurst(SOUL_CACHE_POS.x, SOUL_CACHE_POS.y - 12, 22, '#fde68a', true);
      this.spawnText(SOUL_CACHE_POS.x, SOUL_CACHE_POS.y - 68, '+600 SOULS', '#fde68a', 20, '+1 Estus Flask');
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

  public fastTravelTo(bonfireId: BonfireId): void {
    if (!this.save.litBonfires.includes(bonfireId)) return;
    this.restAtBonfire(bonfireId, false);
    this.respawnPlayerAtBonfire(false);
    sound.playBonfireLit();
    this.spawnBurst(this.px, this.py - 32, 24, '#fbbf24', true);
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
    return {
      ...this.save,
      litBonfires: [...this.save.litBonfires],
    };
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
      this.bossActive = false;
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
    this.fogSealed = false;
    this.projectiles = [];
    this.slashArcs = [];
    if (resetEnemies || this.enemies.length === 0) {
      this.enemies = createInitialEnemies(!this.save.bossDefeated);
    }
    this.camX = Math.max(0, this.px - this.viewW * 0.35);
    this.emitHud();
  }

  private spendStamina(cost: number): boolean {
    if (this.staminaExhausted || this.pStamina < 8) return false;
    this.pStamina = Math.max(0, this.pStamina - cost);
    this.staminaRegenDelay = 0.48;
    if (this.pStamina <= 0) {
      this.staminaExhausted = true;
    }
    return true;
  }

  private startRiposte(target: EnemyEntity): void {
    this.action = 'RIPOSTE';
    this.actionTimer = 0;
    this.actionDuration = 0.52;
    this.invulnTimer = 0.65;
    this.pFacing = target.x >= this.px ? 1 : -1;
    this.px = target.x - this.pFacing * (target.kind === 'boss' ? 88 : 58);

    const critDamage = Math.round(getWeaponDamage(this.save.strength) * (target.kind === 'boss' ? 4.3 : 3.8));
    target.hp = Math.max(0, target.hp - critDamage);
    target.poise = 0;
    target.staggerTimer = 0;
    target.state = target.hp <= 0 ? 'DEAD' : 'RECOVER';
    target.stateTimer = 0.65;
    target.flashTimer = 0.28;

    this.hitstopTimer = 0.14;
    this.triggerShake(0.32, 12);
    this.parryFlash = 0.45;
    sound.playRiposteCrit();

    this.slashArcs.push({
      x: target.x,
      y: target.y - target.h * 0.55,
      facing: this.pFacing,
      radius: target.kind === 'boss' ? 110 : 80,
      startAngle: -1.7,
      endAngle: 1.5,
      color: '#fffbeb',
      glowColor: '#dc2626',
      width: 22,
      life: 0,
      maxLife: 0.36,
    });
    this.spawnBurst(target.x, target.y - target.h * 0.55, 28, '#fbbf24', true);
    this.spawnText(target.x, target.y - target.h - 14, `${critDamage}`, '#fb923c', 30, 'CRIT!');

    if (target.hp <= 0) {
      this.handleEnemyKilled(target);
    }
  }

  private findRiposteTarget(): EnemyEntity | null {
    for (const e of this.enemies) {
      if (e.state !== 'STAGGERED') continue;
      const dist = Math.abs(e.x - this.px);
      const dy = Math.abs(e.y - this.py);
      const reach = e.kind === 'boss' ? 148 : 112;
      if (dist <= reach && dy < 85) {
        return e;
      }
    }
    return null;
  }

  private getInteractPrompt(): InteractPrompt | null {
    if (this.screen !== 'PLAYING' || this.action === 'DEAD') return null;

    if (this.save.hasDroppedSouls) {
      const dist = Math.hypot(this.px - this.save.droppedSoulsX, this.py - this.save.droppedSoulsY);
      if (dist < 78) {
        return {
          kind: 'BLOODSTAIN',
          label: `Retrieve ${this.save.droppedSoulsAmount} Souls`,
        };
      }
    }

    if (!this.save.soulCacheClaimed) {
      const dist = Math.hypot(this.px - SOUL_CACHE_POS.x, this.py - SOUL_CACHE_POS.y);
      if (dist < 72) {
        return { kind: 'SOUL_CACHE', label: 'Claim Ash Relic' };
      }
    }

    for (const bf of BONFIRES) {
      const dist = Math.hypot(this.px - bf.x, this.py - bf.y);
      if (dist < 84) {
        if (!this.save.litBonfires.includes(bf.id)) {
          return { kind: 'BONFIRE_LIGHT', label: 'Light Bonfire', targetId: bf.id };
        }
        return { kind: 'BONFIRE_REST', label: 'Rest at Bonfire', targetId: bf.id };
      }
    }

    if (!this.save.shortcutUnlocked) {
      const dist = Math.hypot(this.px - SHORTCUT_LEVER_X, this.py - SHORTCUT_LEVER_Y);
      if (dist < 76) {
        return { kind: 'LEVER', label: 'Pull Gate Lever' };
      }
    }

    if (!this.fogSealed && !this.save.bossDefeated) {
      const dist = Math.abs(this.px - FOG_GATE_X);
      if (dist < 78 && Math.abs(this.py - GROUND_Y) < 90 && this.px <= FOG_GATE_X + 20) {
        return { kind: 'FOG_GATE', label: 'Traverse the Mist' };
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
      x: x + (Math.random() - 0.5) * 20,
      y,
      vy: -56,
      text,
      subtext,
      color,
      size,
      life: 0,
      maxLife: subtext ? 1.15 : 0.85,
    });
  }

  private spawnBurst(x: number, y: number, count: number, color: string, glow = false): void {
    for (let i = 0; i < count; i++) {
      const ang = Math.random() * Math.PI * 2;
      const spd = 65 + Math.random() * 260;
      this.particles.push({
        x,
        y,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd - 60,
        size: 2 + Math.random() * 4.5,
        color,
        alpha: 1,
        life: 0,
        maxLife: 0.35 + Math.random() * 0.45,
        gravity: glow ? 260 : 520,
        glow,
      });
    }
  }

  private spawnDustBurst(x: number, y: number, count: number, color: string): void {
    for (let i = 0; i < count; i++) {
      this.particles.push({
        x: x + (Math.random() - 0.5) * 26,
        y: y - 4,
        vx: (Math.random() - 0.5) * 140,
        vy: -30 - Math.random() * 90,
        size: 3 + Math.random() * 5,
        color,
        alpha: 0.65,
        life: 0,
        maxLife: 0.35 + Math.random() * 0.28,
        gravity: 90,
      });
    }
  }

  private triggerShake(duration: number, mag: number): void {
    this.shakeTimer = Math.max(this.shakeTimer, duration);
    this.shakeMag = Math.max(this.shakeMag, mag);
  }

  // ===================== UPDATE LOOP =====================

  private update(dt: number): void {
    this.time += dt;

    // Ambient embers always drift
    for (const em of this.ambientEmbers) {
      em.x += em.vx * dt;
      em.y += em.vy * dt;
      if (em.y < -10 || em.x < -10) {
        em.x = Math.random() * (this.viewW + 200);
        em.y = this.viewH + 10;
      }
    }

    if (this.bannerTimer > 0) {
      this.bannerTimer -= dt;
      if (this.bannerTimer <= 0) {
        this.activeBanner = null;
      }
    }
    this.crimsonFlash = Math.max(0, this.crimsonFlash - dt * 2.2);
    this.parryFlash = Math.max(0, this.parryFlash - dt * 2.8);
    if (this.shakeTimer > 0) {
      this.shakeTimer = Math.max(0, this.shakeTimer - dt);
    }

    // Animate shortcut gate smoothly
    const targetGate = this.save.shortcutUnlocked ? 1 : 0;
    this.gateOpenAnim += (targetGate - this.gateOpenAnim) * Math.min(1, dt * 3.5);

    // Pause simulation when inside menus
    if (this.screen === 'BONFIRE' || this.screen === 'INVENTORY' || this.screen === 'TITLE') {
      // Gently pan camera behind bonfire on title screen
      if (this.screen === 'TITLE') {
        this.camX = 110 + Math.sin(this.time * 0.25) * 45;
      }
      this.updateFx(dt);
      return;
    }

    // Hitstop freeze frame for juicy parry/hit impact
    if (this.hitstopTimer > 0) {
      this.hitstopTimer -= dt;
      this.updateFx(dt * 0.25);
      return;
    }

    if (this.screen === 'PLAYING' || this.screen === 'VICTORY') {
      this.updatePlayer(dt);
      this.updateEnemies(dt);
      this.updateProjectiles(dt);
    }

    this.updateFx(dt);
    this.updateCamera(dt);

    // Update bonfire ambient audio proximity
    let nearestBf = 9999;
    for (const bf of BONFIRES) {
      if (!this.save.litBonfires.includes(bf.id)) continue;
      nearestBf = Math.min(nearestBf, Math.hypot(this.px - bf.x, this.py - bf.y));
    }
    sound.updateBonfireProximity(Math.max(0, 1 - nearestBf / 520));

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

    // Ghost HP bar trails smoothly
    if (this.pHpGhost > this.pHp) {
      this.pHpGhost = Math.max(this.pHp, this.pHpGhost - maxHp * 0.42 * dt);
    } else {
      this.pHpGhost = this.pHp;
    }

    // Stamina regen
    if (this.staminaRegenDelay > 0) {
      this.staminaRegenDelay -= dt;
    } else if (this.action !== 'ROLL') {
      const rate = this.action === 'BLOCK' ? 14 : 44 + (this.save.endurance - 10) * 1.4;
      this.pStamina = Math.min(maxStamina, this.pStamina + rate * dt);
      if (this.staminaExhausted && this.pStamina >= maxStamina * 0.25) {
        this.staminaExhausted = false;
      }
    }

    // Gentle passive mana recovery
    this.pMana = Math.min(maxMana, this.pMana + 2.2 * dt);

    // Status burn DoT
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
    if (this.comboWindow > 0) this.comboWindow -= dt;
    if (this.parryWindowTimer > 0) this.parryWindowTimer -= dt;
    if (this.dropThroughTimer > 0) this.dropThroughTimer -= dt;
    if (this.jumpBufferTimer > 0) this.jumpBufferTimer -= dt;
    if (this.pGrounded) {
      this.coyoteTimer = 0.11;
    } else {
      this.coyoteTimer = Math.max(0, this.coyoteTimer - dt);
    }

    if (this.action === 'DEAD') return;

    // Transition from parry tap to hold block if still holding Shield button
    if (this.input.shieldHeld && this.action === 'IDLE') {
      const heldMs = performance.now() - this.shieldDownTime;
      if (heldMs >= PARRY_TAP_MS && !this.staminaExhausted) {
        this.action = 'BLOCK';
        this.shieldActiveHold = true;
      }
    }

    // Update current action
    if (this.action === 'ROLL') {
      this.actionTimer += dt;
      this.pvx = this.rollDir * ROLL_SPEED * (1 - (this.actionTimer / this.actionDuration) * 0.35);
      if (Math.random() < 0.35 && this.pGrounded) {
        this.spawnDustBurst(this.px, this.py, 1, '#9ca3af');
      }
      if (this.actionTimer >= this.actionDuration) {
        this.action = 'IDLE';
      }
    } else if (
      this.action === 'LIGHT_1' ||
      this.action === 'LIGHT_2' ||
      this.action === 'LIGHT_3' ||
      this.action === 'HEAVY'
    ) {
      this.actionTimer += dt;
      this.pvx *= Math.pow(0.08, dt);
      const isHeavy = this.action === 'HEAVY';
      const activeStart = isHeavy ? 0.18 : 0.06;
      const activeEnd = isHeavy ? 0.36 : 0.21;
      if (this.actionTimer >= activeStart && this.actionTimer <= activeEnd) {
        this.checkPlayerMeleeHits(isHeavy);
      }
      if (this.actionTimer >= this.actionDuration) {
        this.action = 'IDLE';
      }
    } else if (this.action === 'PARRY') {
      this.actionTimer += dt;
      this.pvx *= Math.pow(0.04, dt);
      if (this.actionTimer >= this.actionDuration) {
        if (this.input.shieldHeld && !this.staminaExhausted) {
          this.action = 'BLOCK';
          this.shieldActiveHold = true;
        } else {
          this.action = 'IDLE';
        }
      }
    } else if (this.action === 'HEAL') {
      this.actionTimer += dt;
      this.pvx *= Math.pow(0.04, dt);
      if (!this.healApplied && this.actionTimer >= 0.22) {
        this.healApplied = true;
        this.save.estusCount = Math.max(0, this.save.estusCount - 1);
        const amount = getEstusHealAmount(this.save.estusLevel, maxHp);
        this.pHp = Math.min(maxHp, this.pHp + amount);
        sound.playEstus();
        this.spawnBurst(this.px, this.py - 46, 20, '#fde047', true);
        this.spawnText(this.px, this.py - 102, `+${amount}`, '#fde047', 20);
      }
      if (this.actionTimer >= this.actionDuration) {
        this.action = 'IDLE';
      }
    } else if (this.action === 'CAST') {
      this.actionTimer += dt;
      this.pvx *= Math.pow(0.05, dt);
      if (!this.castApplied && this.actionTimer >= 0.18) {
        this.castApplied = true;
        this.executeSpell();
      }
      if (this.actionTimer >= this.actionDuration) {
        this.action = 'IDLE';
      }
    } else if (this.action === 'RIPOSTE') {
      this.actionTimer += dt;
      this.pvx = 0;
      if (this.actionTimer >= this.actionDuration) {
        this.action = 'IDLE';
      }
    } else {
      // IDLE or BLOCK horizontal control
      const speedMult = this.action === 'BLOCK' ? 0.52 : 1;
      const targetVx = this.input.moveX * BASE_MOVE_SPEED * speedMult;
      const accel = this.pGrounded ? 18 : 10;
      this.pvx += (targetVx - this.pvx) * Math.min(1, accel * dt);

      if (Math.abs(this.input.moveX) > 0.12 && this.action === 'IDLE') {
        this.pFacing = this.input.moveX > 0 ? 1 : -1;
      }

      if (this.pGrounded && Math.abs(this.pvx) > 70) {
        this.footstepTimer += dt;
        if (this.footstepTimer >= 0.3) {
          this.footstepTimer = 0;
          sound.playFootstep();
        }
      }
    }

    // Jump execution with coyote time + buffering
    if (
      this.jumpBufferTimer > 0 &&
      this.coyoteTimer > 0 &&
      (this.action === 'IDLE' || this.action === 'BLOCK')
    ) {
      this.pvy = JUMP_VELOCITY;
      this.pGrounded = false;
      this.coyoteTimer = 0;
      this.jumpBufferTimer = 0;
      sound.playJump();
      this.spawnDustBurst(this.px, this.py, 5, '#b8b0a0');
    }

    // Gravity + platform integration
    const prevY = this.py;
    this.pvy += GRAVITY * dt;
    this.px += this.pvx * dt;
    this.py += this.pvy * dt;

    // World horizontal bounds & locked gates
    this.px = Math.max(36, Math.min(WORLD_WIDTH - 48, this.px));
    if (!this.save.shortcutUnlocked && this.py > SHORTCUT_GATE_TOP_Y + 35) {
      if (this.px > SHORTCUT_GATE_X - 24 && this.px < SHORTCUT_GATE_X + 18) {
        this.px = this.pvx >= 0 ? SHORTCUT_GATE_X - 24 : SHORTCUT_GATE_X + 18;
        this.pvx = 0;
      }
    }
    if (this.fogSealed) {
      this.px = Math.max(BOSS_ARENA_MIN_X + 26, Math.min(BOSS_ARENA_MAX_X - 26, this.px));
    }

    // Platform collision
    this.pGrounded = false;
    for (const plat of PLATFORMS) {
      if (this.px + PLAYER_W * 0.38 < plat.x || this.px - PLAYER_W * 0.38 > plat.x + plat.w) {
        continue;
      }
      if (plat.oneWay && this.dropThroughTimer > 0) continue;
      if (this.pvy >= 0 && prevY <= plat.y + 12 && this.py >= plat.y) {
        this.py = plat.y;
        this.pvy = 0;
        this.pGrounded = true;
        break;
      }
    }

    // Pit fall damage & rescue back to nearest safe ground
    if (this.py > PIT_DEATH_Y) {
      this.applyDamageToPlayer(9999, 0, this.pFacing, false);
    }
  }

  private executeSpell(): void {
    const id = this.save.attunedSpell;
    const def = SPELL_DEFS[id];
    this.pMana = Math.max(0, this.pMana - def.manaCost);
    const mindBonus = (this.save.mind - 10) * 6;

    if (id === 'cinder_bolt') {
      this.projectiles.push({
        id: this.nextProjectileId++,
        owner: 'player',
        kind: 'cinder_bolt',
        x: this.px + this.pFacing * 34,
        y: this.py - 50,
        vx: this.pFacing * 640,
        vy: 0,
        radius: 16,
        damage: 78 + mindBonus,
        poiseDamage: 24,
        life: 0,
        maxLife: 1.8,
      });
      this.spawnBurst(this.px + this.pFacing * 32, this.py - 50, 12, '#fb923c', true);
    } else if (id === 'ashen_ward') {
      this.wardActive = true;
      this.pStamina = Math.min(getMaxStamina(this.save.endurance), this.pStamina + 35);
      this.spawnBurst(this.px, this.py - 48, 18, '#93c5fd', true);
      this.spawnText(this.px, this.py - 102, 'Ashen Ward', '#bfdbfe', 17);
    } else if (id === 'ember_wave') {
      this.projectiles.push({
        id: this.nextProjectileId++,
        owner: 'player',
        kind: 'ember_wave',
        x: this.px + this.pFacing * 36,
        y: this.py - 18,
        vx: this.pFacing * 420,
        vy: 0,
        radius: 28,
        damage: 96 + mindBonus,
        poiseDamage: 48,
        life: 0,
        maxLife: 1.35,
      });
      this.triggerShake(0.18, 6);
      this.spawnBurst(this.px + this.pFacing * 36, this.py - 12, 16, '#f97316', true);
    }
  }

  private checkPlayerMeleeHits(heavy: boolean): void {
    const reach = heavy ? 116 : 94;
    const baseDmg = getWeaponDamage(this.save.strength);
    const dmg = Math.round(
      baseDmg * (heavy ? 1.8 : this.action === 'LIGHT_3' ? 1.32 : 1.0),
    );
    const poiseDmg = heavy ? 46 : this.action === 'LIGHT_3' ? 28 : 18;

    for (const e of this.enemies) {
      if (e.state === 'DEAD' || this.actionHitIds.has(e.id)) continue;
      const dx = (e.x - this.px) * this.pFacing;
      const dy = Math.abs(e.y - this.py);
      if (dx >= -26 && dx <= reach + e.w * 0.42 && dy < e.h + 18) {
        this.actionHitIds.add(e.id);
        this.damageEnemy(e, dmg, poiseDmg, heavy);
      }
    }
  }

  private damageEnemy(e: EnemyEntity, dmg: number, poiseDmg: number, heavy: boolean): void {
    e.hp = Math.max(0, e.hp - dmg);
    e.flashTimer = 0.16;
    e.poise = Math.min(e.maxPoise, e.poise + poiseDmg);

    const knockDir: 1 | -1 = e.x >= this.px ? 1 : -1;
    if (e.kind !== 'boss') {
      e.vx = knockDir * (heavy ? 240 : 120);
    }

    this.hitstopTimer = heavy ? 0.065 : 0.035;
    this.triggerShake(heavy ? 0.18 : 0.1, heavy ? 7 : 4);
    sound.playHit(heavy);
    this.spawnBurst(e.x, e.y - e.h * 0.55, heavy ? 16 : 9, heavy ? '#fb923c' : '#fde68a', true);
    this.spawnText(e.x, e.y - e.h - 10, `${dmg}`, heavy ? '#fdba74' : '#f5ebd6', heavy ? 22 : 18);

    if (e.hp <= 0) {
      this.handleEnemyKilled(e);
      return;
    }

    // Phase 2 transition for The Cinder Arbiter
    if (e.kind === 'boss' && e.phase === 1 && e.hp <= e.maxHp * 0.5) {
      e.phase = 2;
      sound.playBossStagger();
      this.triggerShake(0.4, 12);
      this.spawnBurst(e.x, e.y - 90, 34, '#f97316', true);
      this.spawnText(e.x, e.y - e.h - 24, 'KINDLED', '#fb923c', 22, 'Phase II');
    }

    // Check Stagger / Poise break!
    if (e.poise >= e.maxPoise && e.state !== 'STAGGERED') {
      e.state = 'STAGGERED';
      e.staggerTimer = e.kind === 'boss' ? 3.2 : 2.3;
      e.parryableWindow = false;
      e.poise = e.maxPoise;
      sound.playBossStagger();
      this.triggerShake(0.28, 10);
      this.spawnBurst(e.x, e.y - e.h * 0.5, 22, '#fbbf24', true);
      this.spawnText(e.x, e.y - e.h - 24, 'STAGGERED!', '#fde047', 22, 'Attack for CRIT!');
    } else if (e.kind !== 'boss' && e.state !== 'STAGGERED' && e.state !== 'WINDUP') {
      e.state = 'HURT';
      e.stateTimer = 0.22;
    }
  }

  private handleEnemyKilled(e: EnemyEntity): void {
    e.state = 'DEAD';
    e.parryableWindow = false;
    this.save.souls += e.soulsReward;
    this.spawnBurst(e.x, e.y - e.h * 0.5, e.kind === 'boss' ? 60 : 20, e.kind === 'boss' ? '#f97316' : '#c084fc', true);
    this.spawnText(e.x, e.y - e.h - 22, `+${e.soulsReward} SOULS`, '#e9d5ff', e.kind === 'boss' ? 24 : 18);

    if (e.kind === 'boss') {
      this.save.bossDefeated = true;
      this.bossActive = false;
      this.fogSealed = false;
      sound.playVictory();
      this.spawnBanner('ARBITER VANQUISHED', 'victory', 4.2);
      this.callbacks.onSaveRequested(this.cloneSave());
      setTimeout(() => {
        if (this.save.bossDefeated && this.screen === 'PLAYING') {
          this.setScreen('VICTORY');
        }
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

    // 1. Check active PARRY window!
    if (parryable && this.parryWindowTimer > 0 && rawDmg < 999) {
      this.parryWindowTimer = 0;
      this.parryFlash = 0.55;
      this.hitstopTimer = 0.12;
      this.triggerShake(0.24, 9);
      this.invulnTimer = 0.45;
      this.pStamina = Math.min(getMaxStamina(this.save.endurance), this.pStamina + 28);
      sound.playParrySuccess();
      this.spawnBurst(this.px + this.pFacing * 28, this.py - 48, 24, '#e0f2fe', true);
      this.spawnText(this.px, this.py - 108, 'PARRY!', '#fde047', 24, attacker?.kind === 'boss' ? 'Boss Stagger' : 'Riposte Ready');

      if (attacker) {
        if (attacker.kind === 'boss') {
          attacker.poise = Math.min(attacker.maxPoise, attacker.poise + attacker.maxPoise * 0.55);
          attacker.parryableWindow = false;
          if (attacker.poise >= attacker.maxPoise) {
            attacker.state = 'STAGGERED';
            attacker.staggerTimer = 3.2;
            sound.playBossStagger();
            this.spawnText(attacker.x, attacker.y - attacker.h - 28, 'STAGGERED!', '#fde047', 22);
          } else {
            attacker.state = 'RECOVER';
            attacker.stateTimer = 0.72;
          }
        } else {
          attacker.state = 'STAGGERED';
          attacker.staggerTimer = 2.4;
          attacker.poise = attacker.maxPoise;
          attacker.parryableWindow = false;
          attacker.vx = -sourceDir * 120;
        }
      }

      if (projectile) {
        projectile.owner = 'player';
        projectile.parried = true;
        projectile.vx = -projectile.vx * 1.45;
        projectile.damage = Math.round(projectile.damage * 2.4);
      }
      return;
    }

    // 2. Dodge roll i-frames
    if (this.invulnTimer > 0 && rawDmg < 999) {
      return;
    }

    // 3. Ashen Ward spell shield
    if (this.wardActive && rawDmg < 999) {
      this.wardActive = false;
      sound.playBlock(false);
      this.spawnBurst(this.px, this.py - 48, 16, '#93c5fd', true);
      this.spawnText(this.px, this.py - 104, 'WARDED', '#bfdbfe', 17);
      this.invulnTimer = 0.28;
      return;
    }

    // 4. Held Shield BLOCK (absorbs 85% physical, drains stamina)
    const facingSource = (attacker ? attacker.x - this.px : projectile ? projectile.x - this.px : 0) * this.pFacing >= -18;
    if (this.action === 'BLOCK' && facingSource && rawDmg < 999) {
      const staminaCost = Math.round(14 + rawDmg * 0.42);
      const chip = Math.round(rawDmg * 0.15);
      this.pHp = Math.max(1, this.pHp - chip);
      if (this.pStamina <= staminaCost) {
        this.pStamina = 0;
        this.staminaExhausted = true;
        this.action = 'IDLE';
        this.pvx = -sourceDir * 240;
        sound.playBlock(true);
        this.spawnText(this.px, this.py - 106, 'GUARD BROKEN', '#f87171', 18);
      } else {
        this.pStamina -= staminaCost;
        this.staminaRegenDelay = 0.65;
        this.pvx = -sourceDir * 130;
        sound.playBlock(false);
        this.spawnText(this.px, this.py - 104, '- BLOCKED', '#cbd5e1', 17);
      }
      this.spawnBurst(this.px + this.pFacing * 24, this.py - 48, 10, '#e2e8f0', false);
      this.invulnTimer = 0.22;
      return;
    }

    // 5. Direct Hit!
    this.pHp = Math.max(0, this.pHp - rawDmg);
    this.crimsonFlash = 0.55;
    this.hurtTimer = 0.22;
    this.invulnTimer = 0.52;
    this.triggerShake(0.22, 10);
    this.pvx = -sourceDir * 210;
    sound.playPlayerHurt();
    this.spawnBurst(this.px, this.py - 48, 14, '#ef4444', false);
    this.spawnText(this.px, this.py - 102, rawDmg < 999 ? `-${rawDmg}` : 'FALLEN', '#fca5a5', 22);

    if (burnAdd > 0 && rawDmg < 999) {
      this.burnBuildup = Math.min(100, this.burnBuildup + burnAdd);
      if (this.burnBuildup >= 100 && this.burnTimer <= 0) {
        this.burnTimer = 4.0;
        this.burnTick = 0;
        this.spawnText(this.px, this.py - 122, 'BURNED', '#fb923c', 18);
      }
    }

    if (this.pHp <= 0) {
      this.triggerDeath();
    }
  }

  private triggerDeath(): void {
    if (this.action === 'DEAD') return;
    this.action = 'DEAD';
    this.pHp = 0;
    this.save.deaths += 1;

    // Classic Dark Souls bloodstain: drop all held Souls at death spot (replaces previous stain)
    if (this.save.souls > 0) {
      this.save.hasDroppedSouls = true;
      this.save.droppedSoulsAmount = this.save.souls;
      // Keep stain reachable even if player fell into an abyss pit
      this.save.droppedSoulsX = this.py > PIT_DEATH_Y - 20 ? Math.max(120, this.px - 90) : this.px;
      this.save.droppedSoulsY = this.py > PIT_DEATH_Y - 20 ? GROUND_Y : this.py;
      this.save.souls = 0;
    }

    sound.playDeath();
    this.spawnBanner('YOU DIED', 'death', 3.4);
    this.callbacks.onSaveRequested(this.cloneSave());
    this.setScreen('DEAD');
  }

  // ===================== ENEMY & BOSS AI =====================

  private updateEnemies(dt: number): void {
    for (const e of this.enemies) {
      if (e.state === 'DEAD') continue;

      if (e.hpGhost > e.hp) {
        e.hpGhost = Math.max(e.hp, e.hpGhost - e.maxHp * 0.45 * dt);
      } else {
        e.hpGhost = e.hp;
      }

      e.animTime += dt;
      if (e.flashTimer > 0) e.flashTimer -= dt;
      if (e.attackCooldown > 0) e.attackCooldown -= dt;

      // Decay poise slowly if idle/chasing
      if (e.state !== 'STAGGERED' && e.poise > 0) {
        e.poise = Math.max(0, e.poise - (e.kind === 'boss' ? 4.5 : 8) * dt);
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

      if (e.kind === 'boss') {
        this.updateBossAI(e, dt);
      } else if (e.kind === 'crossbowman') {
        this.updateCrossbowmanAI(e, dt);
      } else if (e.kind === 'hound') {
        this.updateHoundAI(e, dt);
      } else {
        this.updateFootmanAI(e, dt);
      }

      this.integrateEnemyPhysics(e, dt);
    }
  }

  private integrateEnemyPhysics(e: EnemyEntity, dt: number): void {
    e.vy += GRAVITY * dt;
    e.x += e.vx * dt;
    e.y += e.vy * dt;

    // Platform floor lock
    e.grounded = false;
    for (const plat of PLATFORMS) {
      if (e.x < plat.x + 8 || e.x > plat.x + plat.w - 8) continue;
      if (e.vy >= 0 && e.y >= plat.y && e.y <= plat.y + 42) {
        e.y = plat.y;
        e.vy = 0;
        e.grounded = true;
        break;
      }
    }
    if (e.kind === 'boss') {
      e.x = Math.max(BOSS_ARENA_MIN_X + 60, Math.min(BOSS_ARENA_MAX_X - 60, e.x));
    } else if (e.x < e.patrolMinX - 180) {
      e.x = e.patrolMinX - 180;
    } else if (e.x > e.patrolMaxX + 180) {
      e.x = e.patrolMaxX + 180;
    }
  }

  private updateFootmanAI(e: EnemyEntity, dt: number): void {
    const dx = this.px - e.x;
    const dist = Math.abs(dx);
    const sameLevel = Math.abs(this.py - e.y) < 88;

    if (e.state === 'PATROL') {
      e.vx = e.facing * 52;
      if (e.x <= e.patrolMinX) e.facing = 1;
      if (e.x >= e.patrolMaxX) e.facing = -1;
      if (dist < 320 && sameLevel) e.state = 'CHASE';
    } else if (e.state === 'CHASE') {
      if (dist > 460 || !sameLevel) {
        e.state = 'PATROL';
        return;
      }
      e.facing = dx >= 0 ? 1 : -1;
      if (dist > 96) {
        e.vx = e.facing * 112;
      } else {
        e.vx *= Math.pow(0.05, dt);
        if (e.attackCooldown <= 0) {
          e.state = 'WINDUP';
          e.stateTimer = 0.56;
          e.attackKind = 'thrust';
          e.hitPlayerThisSwing = false;
          e.parryableWindow = false;
        }
      }
    } else if (e.state === 'WINDUP') {
      e.vx *= Math.pow(0.05, dt);
      e.stateTimer -= dt;
      e.parryableWindow = e.stateTimer < 0.28;
      if (e.stateTimer <= 0) {
        e.state = 'ATTACK';
        e.stateTimer = 0.22;
        e.vx = e.facing * 260;
        e.parryableWindow = true;
        sound.playSwing(false);
        this.slashArcs.push({
          x: e.x + e.facing * 42,
          y: e.y - 52,
          facing: e.facing,
          radius: 48,
          startAngle: -0.35,
          endAngle: 0.35,
          color: '#e5e7eb',
          glowColor: '#f59e0b',
          width: 8,
          life: 0,
          maxLife: 0.18,
        });
      }
    } else if (e.state === 'ATTACK') {
      e.stateTimer -= dt;
      if (!e.hitPlayerThisSwing) {
        const hitDx = (this.px - e.x) * e.facing;
        if (hitDx > -10 && hitDx < 96 && Math.abs(this.py - e.y) < 70) {
          e.hitPlayerThisSwing = true;
          this.applyDamageToPlayer(24, 0, -e.facing as 1 | -1, true, e);
        }
      }
      if (e.stateTimer <= 0) {
        e.state = 'RECOVER';
        e.stateTimer = 0.52;
        e.parryableWindow = false;
      }
    } else if (e.state === 'RECOVER') {
      e.vx *= Math.pow(0.08, dt);
      e.stateTimer -= dt;
      if (e.stateTimer <= 0) {
        e.attackCooldown = 0.9;
        e.state = 'CHASE';
      }
    }
  }

  private updateCrossbowmanAI(e: EnemyEntity, dt: number): void {
    const dx = this.px - e.x;
    const dist = Math.abs(dx);
    e.facing = dx >= 0 ? 1 : -1;

    if (e.state === 'PATROL' || e.state === 'CHASE') {
      e.vx *= Math.pow(0.08, dt);
      if (dist < 140 && e.x > e.patrolMinX + 20 && e.x < e.patrolMaxX - 20) {
        e.vx = -e.facing * 95;
      }
      if (dist < 620 && Math.abs(this.py - e.y) < 220 && e.attackCooldown <= 0) {
        e.state = 'WINDUP';
        e.stateTimer = 0.85;
      }
    } else if (e.state === 'WINDUP') {
      e.vx *= Math.pow(0.04, dt);
      e.stateTimer -= dt;
      if (e.stateTimer <= 0) {
        // Fire amber ember bolt aimed gently toward player
        const ang = Math.atan2(this.py - 46 - (e.y - 54), this.px - e.x);
        const speed = 470;
        this.projectiles.push({
          id: this.nextProjectileId++,
          owner: 'enemy',
          kind: 'bolt',
          x: e.x + e.facing * 32,
          y: e.y - 54,
          vx: Math.cos(ang) * speed,
          vy: Math.sin(ang) * speed * 0.45,
          radius: 10,
          damage: 26,
          poiseDamage: 0,
          life: 0,
          maxLife: 2.2,
          burn: 25,
        });
        sound.playCrossbow();
        e.state = 'RECOVER';
        e.stateTimer = 0.5;
        e.attackCooldown = 1.95;
      }
    } else if (e.state === 'RECOVER') {
      e.stateTimer -= dt;
      if (e.stateTimer <= 0) e.state = 'CHASE';
    }
  }

  private updateHoundAI(e: EnemyEntity, dt: number): void {
    const dx = this.px - e.x;
    const dist = Math.abs(dx);
    const sameLevel = Math.abs(this.py - e.y) < 95;

    if (e.state === 'PATROL') {
      e.vx = e.facing * 85;
      if (e.x <= e.patrolMinX) e.facing = 1;
      if (e.x >= e.patrolMaxX) e.facing = -1;
      if (dist < 420 && sameLevel) e.state = 'CHASE';
    } else if (e.state === 'CHASE') {
      if (dist > 580 || !sameLevel) {
        e.state = 'PATROL';
        return;
      }
      e.facing = dx >= 0 ? 1 : -1;
      if (dist > 175) {
        e.vx = e.facing * 205;
      } else if (e.attackCooldown <= 0) {
        e.state = 'WINDUP';
        e.stateTimer = 0.42;
        e.hitPlayerThisSwing = false;
      } else {
        e.vx = -e.facing * 60;
      }
    } else if (e.state === 'WINDUP') {
      e.vx *= Math.pow(0.05, dt);
      e.stateTimer -= dt;
      e.parryableWindow = e.stateTimer < 0.24;
      if (e.stateTimer <= 0) {
        e.state = 'ATTACK';
        e.stateTimer = 0.36;
        e.vx = e.facing * 430;
        e.vy = -290;
        e.parryableWindow = true;
        this.spawnBurst(e.x, e.y - 24, 8, '#f97316', true);
      }
    } else if (e.state === 'ATTACK') {
      e.stateTimer -= dt;
      if (!e.hitPlayerThisSwing) {
        const hitDist = Math.abs(this.px - e.x);
        if (hitDist < 54 && Math.abs(this.py - e.y) < 62) {
          e.hitPlayerThisSwing = true;
          this.applyDamageToPlayer(28, 38, -e.facing as 1 | -1, true, e);
        }
      }
      if (e.stateTimer <= 0) {
        e.state = 'RECOVER';
        e.stateTimer = 0.5;
        e.parryableWindow = false;
      }
    } else if (e.state === 'RECOVER') {
      e.vx *= Math.pow(0.06, dt);
      e.stateTimer -= dt;
      if (e.stateTimer <= 0) {
        e.attackCooldown = 1.05;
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

    if (e.phase === 2 && Math.random() < 0.35) {
      this.particles.push({
        x: e.x + (Math.random() - 0.5) * 70,
        y: e.y - 20 - Math.random() * 140,
        vx: (Math.random() - 0.5) * 40,
        vy: -50 - Math.random() * 80,
        size: 2.5 + Math.random() * 3,
        color: '#f97316',
        alpha: 0.9,
        life: 0,
        maxLife: 0.55,
        gravity: -40,
        glow: true,
      });
    }

    if (e.state === 'PATROL' || e.state === 'CHASE' || e.state === 'IDLE') {
      e.facing = dx >= 0 ? 1 : -1;
      if (dist > 155) {
        e.vx = e.facing * 145 * speedMult;
      } else {
        e.vx *= Math.pow(0.08, dt);
      }

      if (e.attackCooldown <= 0) {
        const roll = Math.random();
        e.hitPlayerThisSwing = false;
        e.leapt = false;
        if (dist > 280 && roll < 0.55) {
          e.attackKind = 'jump_slam';
          e.state = 'WINDUP';
          e.stateTimer = 0.52;
        } else if (e.phase === 2 && roll > 0.72) {
          e.attackKind = 'ember_burst';
          e.state = 'WINDUP';
          e.stateTimer = 0.68;
        } else if (roll < 0.5) {
          e.attackKind = 'heavy_slash';
          e.state = 'WINDUP';
          e.stateTimer = e.phase === 2 ? 0.68 : 0.82;
        } else {
          e.attackKind = 'sweep_1';
          e.state = 'WINDUP';
          e.stateTimer = e.phase === 2 ? 0.5 : 0.62;
        }
      }
    } else if (e.state === 'WINDUP') {
      e.vx *= Math.pow(0.05, dt);
      e.stateTimer -= dt;
      e.parryableWindow =
        (e.attackKind === 'heavy_slash' || e.attackKind === 'sweep_1' || e.attackKind === 'sweep_2') &&
        e.stateTimer < 0.32;

      if (e.stateTimer <= 0) {
        e.state = 'ATTACK';
        if (e.attackKind === 'heavy_slash') {
          e.stateTimer = 0.3;
          e.vx = e.facing * 220;
          e.parryableWindow = true;
          sound.playSwing(true);
          this.slashArcs.push({
            x: e.x + e.facing * 68,
            y: e.y - 84,
            facing: e.facing,
            radius: 132,
            startAngle: -1.75,
            endAngle: 1.05,
            color: '#fff7ed',
            glowColor: '#f97316',
            width: 24,
            life: 0,
            maxLife: 0.34,
          });
        } else if (e.attackKind === 'sweep_1' || e.attackKind === 'sweep_2') {
          e.stateTimer = 0.25;
          e.vx = e.facing * 260;
          e.parryableWindow = true;
          sound.playSwing(true);
          this.slashArcs.push({
            x: e.x + e.facing * 62,
            y: e.y - 78,
            facing: e.facing,
            radius: 118,
            startAngle: e.attackKind === 'sweep_2' ? 0.9 : -0.9,
            endAngle: e.attackKind === 'sweep_2' ? -0.9 : 0.9,
            color: '#ffedd5',
            glowColor: '#ea580c',
            width: 18,
            life: 0,
            maxLife: 0.28,
          });
        } else if (e.attackKind === 'jump_slam') {
          e.stateTimer = 0.72;
          e.vy = -590;
          e.vx = Math.max(-440, Math.min(440, dx * 1.45));
          e.parryableWindow = false;
          sound.playJump();
        } else if (e.attackKind === 'ember_burst') {
          e.stateTimer = 0.35;
          sound.playSpellCast();
          this.triggerShake(0.32, 10);
          this.spawnBurst(e.x, e.y - 60, 32, '#fb923c', true);
          for (const dir of [-1, 1] as const) {
            this.projectiles.push({
              id: this.nextProjectileId++,
              owner: 'enemy',
              kind: 'boss_wave',
              x: e.x + dir * 40,
              y: GROUND_Y - 22,
              vx: dir * 390,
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

      if (e.attackKind === 'jump_slam') {
        if (!e.leapt && e.grounded && e.stateTimer < 0.55) {
          e.leapt = true;
          this.triggerShake(0.34, 12);
          sound.playHit(true);
          this.spawnBurst(e.x, GROUND_Y - 6, 26, '#f97316', true);
          // Ground shockwave
          for (const dir of [-1, 1] as const) {
            this.projectiles.push({
              id: this.nextProjectileId++,
              owner: 'enemy',
              kind: 'boss_wave',
              x: e.x + dir * 46,
              y: GROUND_Y - 20,
              vx: dir * 350,
              vy: 0,
              radius: 24,
              damage: 32,
              poiseDamage: 0,
              life: 0,
              maxLife: 1.6,
              burn: 34,
            });
          }
          if (Math.abs(this.px - e.x) < 115 && Math.abs(this.py - e.y) < 76) {
            this.applyDamageToPlayer(44, 38, this.px >= e.x ? -1 : 1, false, e);
          }
        }
      } else if (e.attackKind !== 'ember_burst' && !e.hitPlayerThisSwing) {
        const hitDx = (this.px - e.x) * e.facing;
        const reach = e.attackKind === 'heavy_slash' ? 168 : 148;
        if (hitDx > -18 && hitDx < reach && Math.abs(this.py - e.y) < 120) {
          e.hitPlayerThisSwing = true;
          const dmg = e.attackKind === 'heavy_slash' ? 46 : 32;
          this.applyDamageToPlayer(dmg, 30, -e.facing as 1 | -1, true, e);
        }
      }

      if ((e.state as EnemyState) !== 'ATTACK') {
        return;
      }

      if (e.stateTimer <= 0) {
        e.parryableWindow = false;
        if (e.attackKind === 'sweep_1') {
          // Chain into sweep 2 combo!
          e.attackKind = 'sweep_2';
          e.hitPlayerThisSwing = false;
          e.state = 'WINDUP';
          e.stateTimer = e.phase === 2 ? 0.36 : 0.44;
        } else {
          if (e.attackKind === 'heavy_slash') {
            this.triggerShake(0.22, 8);
            this.spawnBurst(e.x + e.facing * 98, GROUND_Y - 6, 18, '#fb923c', true);
          }
          e.state = 'RECOVER';
          e.stateTimer = e.phase === 2 ? 0.56 : 0.78;
        }
      }
    } else if (e.state === 'RECOVER') {
      e.vx *= Math.pow(0.06, dt);
      e.stateTimer -= dt;
      if (e.stateTimer <= 0) {
        e.attackCooldown = e.phase === 2 ? 0.52 : 0.85;
        e.state = 'CHASE';
      }
    }
  }

  private updateProjectiles(dt: number): void {
    for (let i = this.projectiles.length - 1; i >= 0; i--) {
      const p = this.projectiles[i];
      p.life += dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;

      if (p.kind === 'cinder_bolt' || p.kind === 'ember_wave' || p.kind === 'boss_wave') {
        if (Math.random() < 0.7) {
          this.particles.push({
            x: p.x + (Math.random() - 0.5) * p.radius,
            y: p.y + (Math.random() - 0.5) * p.radius,
            vx: -p.vx * 0.15,
            vy: -40 - Math.random() * 50,
            size: 2.5 + Math.random() * 3.5,
            color: p.kind === 'cinder_bolt' ? '#fde047' : '#f97316',
            alpha: 0.9,
            life: 0,
            maxLife: 0.28,
            gravity: -20,
            glow: true,
          });
        }
      }

      let remove = p.life >= p.maxLife || p.x < -100 || p.x > WORLD_WIDTH + 100;

      if (!remove && p.owner === 'enemy') {
        const hitX = Math.abs(p.x - this.px) < p.radius + PLAYER_W * 0.38;
        const hitY = p.y >= this.py - PLAYER_H + 8 && p.y <= this.py + 8;
        if (hitX && hitY) {
          const canParry = p.kind === 'bolt';
          this.applyDamageToPlayer(
            p.damage,
            p.burn ?? 0,
            p.vx >= 0 ? -1 : 1,
            canParry,
            undefined,
            p,
          );
          if (!p.parried) remove = true;
        }
      } else if (!remove && p.owner === 'player') {
        for (const e of this.enemies) {
          if (e.state === 'DEAD') continue;
          const hitX = Math.abs(p.x - e.x) < p.radius + e.w * 0.48;
          const hitY = p.y >= e.y - e.h && p.y <= e.y + 10;
          if (hitX && hitY) {
            this.damageEnemy(e, p.damage, p.poiseDamage, p.kind !== 'bolt');
            if (p.kind !== 'ember_wave') {
              remove = true;
              break;
            }
          }
        }
      }

      if (remove) {
        this.projectiles.splice(i, 1);
      }
    }
  }

  private updateFx(dt: number): void {
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const pt = this.particles[i];
      pt.life += dt;
      pt.vy += pt.gravity * dt;
      pt.x += pt.vx * dt;
      pt.y += pt.vy * dt;
      pt.alpha = Math.max(0, 1 - pt.life / pt.maxLife);
      if (pt.life >= pt.maxLife) this.particles.splice(i, 1);
    }

    for (let i = this.slashArcs.length - 1; i >= 0; i--) {
      this.slashArcs[i].life += dt;
      if (this.slashArcs[i].life >= this.slashArcs[i].maxLife) this.slashArcs.splice(i, 1);
    }

    for (let i = this.combatTexts.length - 1; i >= 0; i--) {
      const ct = this.combatTexts[i];
      ct.life += dt;
      ct.y += ct.vy * dt;
      ct.vy *= Math.pow(0.25, dt);
      if (ct.life >= ct.maxLife) this.combatTexts.splice(i, 1);
    }
  }

  private updateCamera(dt: number): void {
    const scale = Math.max(0.75, Math.min(1.4, this.viewH / 580));
    const logicalW = this.viewW / scale;
    let targetX = this.px - logicalW * 0.42 + this.pFacing * 48;
    if (this.bossActive) {
      targetX = Math.max(
        BOSS_ARENA_MIN_X - 20,
        Math.min(BOSS_ARENA_MAX_X - logicalW + 20, (this.px + 3920) * 0.5 - logicalW * 0.5),
      );
    } else {
      targetX = Math.max(0, Math.min(WORLD_WIDTH - logicalW, targetX));
    }
    this.camX += (targetX - this.camX) * Math.min(1, dt * 6.5);
    this.camY = 0;
  }

  private emitHud(): void {
    const boss = this.enemies.find((e) => e.kind === 'boss');
    const regionName =
      this.px >= FOG_GATE_X - 60 ? 'Ruined Cathedral Approach' : 'Ashlit Gothic Bridge';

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
      shieldState:
        this.action === 'PARRY' ? 'PARRY' : this.action === 'BLOCK' ? 'BLOCK' : 'IDLE',
      parryReadyHint: this.enemies.some((e) => e.state !== 'DEAD' && e.parryableWindow && Math.abs(e.x - this.px) < 220),
      riposteAvailable: this.findRiposteTarget() !== null,
      interactPrompt: this.getInteractPrompt(),
      activeBanner: this.activeBanner,
      bossActive: Boolean(this.bossActive && boss && boss.state !== 'DEAD'),
      bossName: boss?.name ?? 'The Cinder Arbiter',
      bossHp: Math.round(boss?.hp ?? 0),
      bossMaxHp: boss?.maxHp ?? 1150,
      bossHpGhost: Math.round(boss?.hpGhost ?? 0),
      bossStagger: Math.round(boss?.poise ?? 0),
      bossMaxStagger: boss?.maxPoise ?? 145,
      bossStaggered: boss?.state === 'STAGGERED',
      bossPhase: boss?.phase ?? 1,
      regionName,
      saveData: this.cloneSave(),
      canFastTravel: this.save.litBonfires.length >= 2,
    });
  }

  // ===================== RENDERING =====================

  private render(): void {
    const ctx = this.ctx;
    const w = this.viewW;
    const h = this.viewH;

    // 1. Sky & Gothic Eclipse Parallax Background
    ctx.fillStyle = '#0d0e14';
    ctx.fillRect(0, 0, w, h);

    if (this.assets.bg) {
      const bg = this.assets.bg;
      const bgScale = Math.max(h / bg.height, w / bg.width) * 1.16;
      const drawW = bg.width * bgScale;
      const drawH = bg.height * bgScale;
      const maxPan = Math.max(1, drawW - w);
      const panRatio = Math.max(0, Math.min(1, this.camX / Math.max(1, WORLD_WIDTH - 900)));
      const bx = -panRatio * maxPan;
      const by = (h - drawH) * 0.36;
      ctx.drawImage(bg, bx, by, drawW, drawH);

      // Atmospheric depth veil so foreground sprites pop sharply
      const veil = ctx.createLinearGradient(0, 0, 0, h);
      veil.addColorStop(0, 'rgba(12, 13, 20, 0.32)');
      veil.addColorStop(0.55, 'rgba(18, 20, 29, 0.14)');
      veil.addColorStop(1, 'rgba(10, 11, 16, 0.68)');
      ctx.fillStyle = veil;
      ctx.fillRect(0, 0, w, h);
    }

    // Apply world transform scaled smoothly to viewport height
    const scale = Math.max(0.75, Math.min(1.4, h / 580));
    const shakeX = this.shakeTimer > 0 ? (Math.random() - 0.5) * this.shakeMag * 2 : 0;
    const shakeY = this.shakeTimer > 0 ? (Math.random() - 0.5) * this.shakeMag * 2 : 0;

    ctx.save();
    ctx.scale(scale, scale);
    ctx.translate(-this.camX + shakeX, -this.camY + shakeY + (h / scale - 580) * 0.6);

    this.renderMidgroundArchitecture(ctx);
    this.renderPlatforms(ctx);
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
    this.renderParticles(ctx);
    this.renderCombatTexts(ctx);

    ctx.restore();

    // Screen-space drifting ash embers
    for (const em of this.ambientEmbers) {
      ctx.fillStyle = `rgba(251, 180, 92, ${em.a * 0.7})`;
      ctx.beginPath();
      ctx.arc(em.x, em.y, em.r, 0, Math.PI * 2);
      ctx.fill();
    }

    // Vignette framing for Hollow Knight / Souls mood
    const vig = ctx.createRadialGradient(w * 0.5, h * 0.48, h * 0.32, w * 0.5, h * 0.5, w * 0.78);
    vig.addColorStop(0, 'rgba(0,0,0,0)');
    vig.addColorStop(1, 'rgba(5,6,10,0.62)');
    ctx.fillStyle = vig;
    ctx.fillRect(0, 0, w, h);

    if (this.parryFlash > 0) {
      ctx.fillStyle = `rgba(224, 242, 254, ${this.parryFlash * 0.28})`;
      ctx.fillRect(0, 0, w, h);
    }
    if (this.crimsonFlash > 0) {
      ctx.fillStyle = `rgba(185, 28, 28, ${this.crimsonFlash * 0.34})`;
      ctx.fillRect(0, 0, w, h);
    }
  }

  private renderMidgroundArchitecture(ctx: CanvasRenderingContext2D): void {
    // Gothic stone balustrade behind the bridge walkway
    ctx.save();
    for (const plat of PLATFORMS) {
      if (plat.oneWay) continue;
      const railY = plat.y - 36;
      ctx.fillStyle = '#252831';
      ctx.strokeStyle = '#0e1015';
      ctx.lineWidth = 2;
      // Top rail bar
      ctx.fillRect(plat.x, railY, plat.w, 8);
      ctx.strokeRect(plat.x, railY, plat.w, 8);
      // Baluster posts
      for (let x = plat.x + 18; x < plat.x + plat.w - 18; x += 36) {
        ctx.fillStyle = '#2e313c';
        ctx.fillRect(x, railY + 8, 9, 28);
        ctx.strokeRect(x, railY + 8, 9, 28);
      }
      // Periodic stone pillars
      for (let x = plat.x; x < plat.x + plat.w; x += 280) {
        ctx.fillStyle = '#363a47';
        ctx.fillRect(x - 10, railY - 10, 22, 46);
        ctx.strokeRect(x - 10, railY - 10, 22, 46);
      }
    }

    // Ruined Cathedral grand stained-glass arches in Boss Arena
    const archYs = GROUND_Y;
    for (let x = 3390; x <= 4450; x += 210) {
      ctx.fillStyle = 'rgba(20, 22, 30, 0.72)';
      ctx.strokeStyle = '#121319';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(x - 64, archYs);
      ctx.lineTo(x - 64, archYs - 210);
      ctx.quadraticCurveTo(x, archYs - 320, x + 64, archYs - 210);
      ctx.lineTo(x + 64, archYs);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Subtle stained-glass dusk glow
      const sg = ctx.createLinearGradient(x, archYs - 290, x, archYs - 60);
      sg.addColorStop(0, 'rgba(217, 119, 6, 0.24)');
      sg.addColorStop(0.5, 'rgba(59, 130, 246, 0.14)');
      sg.addColorStop(1, 'rgba(15, 23, 42, 0.04)');
      ctx.fillStyle = sg;
      ctx.beginPath();
      ctx.moveTo(x - 42, archYs - 40);
      ctx.lineTo(x - 42, archYs - 195);
      ctx.quadraticCurveTo(x, archYs - 275, x + 42, archYs - 195);
      ctx.lineTo(x + 42, archYs - 40);
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();
  }

  private renderPlatforms(ctx: CanvasRenderingContext2D): void {
    for (const plat of PLATFORMS) {
      // Base carved stone slab
      const grad = ctx.createLinearGradient(0, plat.y, 0, plat.y + Math.min(plat.h, 80));
      grad.addColorStop(0, plat.style === 'cathedral' ? '#4a4a54' : '#535157');
      grad.addColorStop(0.28, '#36363e');
      grad.addColorStop(1, '#181920');
      ctx.fillStyle = grad;
      ctx.fillRect(plat.x, plat.y, plat.w, plat.h);

      // Top flagstones & warm amber bounce edge
      ctx.strokeStyle = '#121318';
      ctx.lineWidth = 2;
      for (let x = plat.x; x < plat.x + plat.w; x += 48) {
        const bw = Math.min(48, plat.x + plat.w - x);
        ctx.fillStyle = (Math.floor(x / 48) % 2 === 0) ? '#636066' : '#57545b';
        ctx.fillRect(x, plat.y, bw, 13);
        ctx.strokeRect(x, plat.y, bw, 13);
      }

      // Crisp top highlight rim so playable surfaces are instantly readable
      ctx.fillStyle = 'rgba(235, 220, 192, 0.22)';
      ctx.fillRect(plat.x, plat.y, plat.w, 2);

      // Carved stone viaduct arches under main bridge slabs
      if (!plat.oneWay && plat.h > 100) {
        ctx.fillStyle = '#0e0f16';
        for (let ax = plat.x + 88; ax < plat.x + plat.w - 60; ax += 160) {
          ctx.beginPath();
          ctx.arc(ax, plat.y + 110, 56, Math.PI, 0, false);
          ctx.lineTo(ax + 56, plat.y + plat.h);
          ctx.lineTo(ax - 56, plat.y + plat.h);
          ctx.closePath();
          ctx.fill();
          ctx.strokeStyle = '#292b34';
          ctx.lineWidth = 5;
          ctx.beginPath();
          ctx.arc(ax, plat.y + 110, 58, Math.PI, 0, false);
          ctx.stroke();
        }
      }
    }
  }

  private renderProps(ctx: CanvasRenderingContext2D): void {
    // Gargoyle statues
    for (const gx of GARGOYLE_XS) {
      ctx.save();
      ctx.translate(gx, GROUND_Y);
      ctx.fillStyle = '#333640';
      ctx.strokeStyle = '#0e0f14';
      ctx.lineWidth = 2;
      // Plinth
      ctx.fillRect(-16, -24, 32, 24);
      ctx.strokeRect(-16, -24, 32, 24);
      // Crouched stone silhouette + folded wings
      ctx.beginPath();
      ctx.moveTo(-12, -24);
      ctx.lineTo(-22, -62);
      ctx.lineTo(-6, -54);
      ctx.lineTo(0, -68);
      ctx.lineTo(10, -54);
      ctx.lineTo(22, -60);
      ctx.lineTo(12, -24);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    }

    // Iron lanterns & roaring cathedral braziers
    for (const l of LANTERNS) {
      const flicker = 0.88 + Math.sin(this.time * 9 + l.x) * 0.12;
      ctx.save();
      ctx.translate(l.x, l.y);
      if (l.style === 'lamp') {
        ctx.fillStyle = '#1f2229';
        ctx.fillRect(-3, -110, 6, 110);
        ctx.fillRect(-3, -110, 18, 4);
        // Glowing lantern housing
        ctx.fillStyle = `rgba(251, 191, 36, ${0.95 * flicker})`;
        ctx.fillRect(10, -96, 10, 14);
        const lg = ctx.createRadialGradient(15, -89, 2, 15, -89, 86 * flicker);
        lg.addColorStop(0, 'rgba(251, 178, 72, 0.36)');
        lg.addColorStop(1, 'rgba(251, 146, 60, 0)');
        ctx.fillStyle = lg;
        ctx.beginPath();
        ctx.arc(15, -89, 86 * flicker, 0, Math.PI * 2);
        ctx.fill();
      } else {
        // Boss arena standing iron brazier
        ctx.fillStyle = '#20222a';
        ctx.fillRect(-16, -24, 32, 24);
        ctx.beginPath();
        ctx.moveTo(-24, -44);
        ctx.lineTo(24, -44);
        ctx.lineTo(14, -24);
        ctx.lineTo(-14, -24);
        ctx.closePath();
        ctx.fill();
        // Animated flame tongues
        const fh = 32 * flicker;
        ctx.fillStyle = '#ea580c';
        ctx.beginPath();
        ctx.moveTo(-16, -44);
        ctx.quadraticCurveTo(0, -44 - fh * 1.4, 16, -44);
        ctx.fill();
        ctx.fillStyle = '#fde047';
        ctx.beginPath();
        ctx.moveTo(-9, -44);
        ctx.quadraticCurveTo(0, -44 - fh * 0.9, 9, -44);
        ctx.fill();
        const bg = ctx.createRadialGradient(0, -60, 6, 0, -60, 130 * flicker);
        bg.addColorStop(0, 'rgba(249, 115, 22, 0.35)');
        bg.addColorStop(1, 'rgba(249, 115, 22, 0)');
        ctx.fillStyle = bg;
        ctx.beginPath();
        ctx.arc(0, -60, 130 * flicker, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }
  }

  private renderBonfires(ctx: CanvasRenderingContext2D): void {
    for (const bf of BONFIRES) {
      const lit = this.save.litBonfires.includes(bf.id);
      ctx.save();
      ctx.translate(bf.x, bf.y);

      // Mound of ash & charred bones
      ctx.fillStyle = '#47434b';
      ctx.beginPath();
      ctx.ellipse(0, -2, 34, 9, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#181920';
      ctx.lineWidth = 2;
      ctx.stroke();

      // Coiled sword plunged in ash
      ctx.save();
      ctx.rotate(0.14);
      ctx.fillStyle = '#9ca3af';
      ctx.fillRect(-3, -64, 6, 56);
      ctx.fillStyle = '#4b5563';
      ctx.fillRect(-13, -52, 26, 5);
      ctx.beginPath();
      ctx.arc(0, -67, 5, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();

      if (lit) {
        const f = 0.9 + Math.sin(this.time * 11 + bf.x) * 0.14;
        const glow = ctx.createRadialGradient(0, -34, 8, 0, -34, 150 * f);
        glow.addColorStop(0, 'rgba(251, 146, 60, 0.5)');
        glow.addColorStop(0.5, 'rgba(217, 119, 6, 0.18)');
        glow.addColorStop(1, 'rgba(217, 119, 6, 0)');
        ctx.fillStyle = glow;
        ctx.beginPath();
        ctx.arc(0, -34, 150 * f, 0, Math.PI * 2);
        ctx.fill();

        // Flame layers
        ctx.fillStyle = '#dc2626';
        ctx.beginPath();
        ctx.moveTo(-22, -4);
        ctx.quadraticCurveTo(0, -78 * f, 22, -4);
        ctx.fill();
        ctx.fillStyle = '#f97316';
        ctx.beginPath();
        ctx.moveTo(-16, -4);
        ctx.quadraticCurveTo(Math.sin(this.time * 15) * 4, -64 * f, 16, -4);
        ctx.fill();
        ctx.fillStyle = '#fef08a';
        ctx.beginPath();
        ctx.moveTo(-9, -4);
        ctx.quadraticCurveTo(0, -40 * f, 9, -4);
        ctx.fill();
      }
      ctx.restore();
    }
  }

  private renderBloodstain(ctx: CanvasRenderingContext2D): void {
    if (!this.save.hasDroppedSouls) return;
    const x = this.save.droppedSoulsX;
    const y = this.save.droppedSoulsY;
    const bob = Math.sin(this.time * 4) * 5;
    ctx.save();
    ctx.translate(x, y - 34 + bob);
    const g = ctx.createRadialGradient(0, 0, 4, 0, 0, 46);
    g.addColorStop(0, 'rgba(192, 132, 252, 0.85)');
    g.addColorStop(0.5, 'rgba(251, 191, 36, 0.35)');
    g.addColorStop(1, 'rgba(168, 85, 247, 0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(0, 0, 46, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#f3e8ff';
    ctx.beginPath();
    ctx.moveTo(0, -18);
    ctx.quadraticCurveTo(13, 0, 0, 14);
    ctx.quadraticCurveTo(-13, 0, 0, -18);
    ctx.fill();
    ctx.restore();
  }

  private renderSoulCache(ctx: CanvasRenderingContext2D): void {
    if (this.save.soulCacheClaimed) return;
    const bob = Math.sin(this.time * 3.5) * 4;
    ctx.save();
    ctx.translate(SOUL_CACHE_POS.x, SOUL_CACHE_POS.y - 24 + bob);
    const g = ctx.createRadialGradient(0, 0, 2, 0, 0, 34);
    g.addColorStop(0, 'rgba(253, 224, 71, 0.85)');
    g.addColorStop(1, 'rgba(251, 191, 36, 0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(0, 0, 34, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#fef9c3';
    ctx.beginPath();
    ctx.arc(0, 0, 6, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  private renderShortcutGateAndLever(ctx: CanvasRenderingContext2D): void {
    // Iron Portcullis Gate
    const openOffset = this.gateOpenAnim * 124;
    const gateBottom = GROUND_Y - openOffset;
    const gateTop = SHORTCUT_GATE_TOP_Y - openOffset;
    ctx.save();
    ctx.fillStyle = '#2c2f3a';
    ctx.strokeStyle = '#0e0f14';
    ctx.lineWidth = 2;
    // Heavy arch stone surround
    ctx.fillRect(SHORTCUT_GATE_X - 18, SHORTCUT_GATE_TOP_Y - 22, 36, 24);
    ctx.strokeRect(SHORTCUT_GATE_X - 18, SHORTCUT_GATE_TOP_Y - 22, 36, 24);
    // Vertical iron bars
    for (let bx = -10; bx <= 10; bx += 10) {
      ctx.fillStyle = '#4b505d';
      ctx.fillRect(SHORTCUT_GATE_X + bx - 2.5, gateTop, 5, Math.max(0, gateBottom - gateTop));
      ctx.strokeRect(SHORTCUT_GATE_X + bx - 2.5, gateTop, 5, Math.max(0, gateBottom - gateTop));
    }
    // Crossbars
    if (gateBottom - gateTop > 40) {
      ctx.fillRect(SHORTCUT_GATE_X - 14, gateBottom - 36, 28, 6);
      ctx.fillRect(SHORTCUT_GATE_X - 14, gateTop + 26, 28, 6);
    }

    // Iron Lever on upper parapet
    ctx.translate(SHORTCUT_LEVER_X, SHORTCUT_LEVER_Y);
    ctx.fillStyle = '#333642';
    ctx.fillRect(-14, -10, 28, 10);
    ctx.save();
    ctx.translate(0, -10);
    ctx.rotate(this.save.shortcutUnlocked ? 0.65 : -0.65);
    ctx.fillStyle = '#9ca3af';
    ctx.fillRect(-2.5, -34, 5, 34);
    ctx.fillStyle = this.save.shortcutUnlocked ? '#fbbf24' : '#cbd5e1';
    ctx.beginPath();
    ctx.arc(0, -34, 5, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
    ctx.restore();
  }

  private renderFogGate(ctx: CanvasRenderingContext2D): void {
    if (this.save.bossDefeated && !this.fogSealed) return;
    ctx.save();
    ctx.translate(FOG_GATE_X, GROUND_Y);
    const w = 36;
    const h = 230;
    const grad = ctx.createLinearGradient(0, -h, 0, 0);
    grad.addColorStop(0, 'rgba(203, 213, 225, 0.08)');
    grad.addColorStop(0.4, 'rgba(226, 232, 240, 0.42)');
    grad.addColorStop(1, 'rgba(148, 163, 184, 0.6)');
    ctx.fillStyle = grad;
    ctx.fillRect(-w / 2, -h, w, h);

    // Swirling mist wisps
    for (let i = 0; i < 6; i++) {
      const sy = -((this.time * 42 + i * 38) % h);
      const sx = Math.sin(this.time * 2.5 + i) * 10;
      ctx.fillStyle = 'rgba(241, 245, 249, 0.25)';
      ctx.beginPath();
      ctx.ellipse(sx, sy, 16, 22, 0, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  private drawSprite(
    ctx: CanvasRenderingContext2D,
    key: SpriteKey,
    x: number,
    y: number,
    targetHeight: number,
    facing: 1 | -1,
    opts?: {
      tilt?: number;
      scaleX?: number;
      scaleY?: number;
      alpha?: number;
      flash?: boolean;
      spin?: number;
      bobY?: number;
    },
  ): void {
    const sp = this.assets.sprites[key];
    ctx.save();
    ctx.translate(x, y + (opts?.bobY ?? 0));
    ctx.globalAlpha = opts?.alpha ?? 1;

    // Ground contact shadow
    ctx.fillStyle = 'rgba(0, 0, 0, 0.44)';
    ctx.beginPath();
    ctx.ellipse(0, -2, targetHeight * 0.3, 6, 0, 0, Math.PI * 2);
    ctx.fill();

    if (sp) {
      const ratio = sp.width / sp.height;
      const drawH = targetHeight;
      const drawW = drawH * ratio;
      const flip = facing === sp.nativeFacing ? 1 : -1;

      if (opts?.spin) {
        ctx.translate(0, -drawH * 0.42);
        ctx.rotate(opts.spin);
        ctx.translate(0, drawH * 0.42);
      } else if (opts?.tilt) {
        ctx.rotate(opts.tilt);
      }

      ctx.scale(flip * (opts?.scaleX ?? 1), opts?.scaleY ?? 1);
      if (opts?.flash) {
        ctx.filter = 'brightness(2.2) contrast(1.1)';
      }
      ctx.drawImage(sp.canvas, -drawW / 2, -drawH, drawW, drawH);
      ctx.filter = 'none';
    } else {
      // Crisp fallback silhouette while sprites decode
      ctx.fillStyle = key === 'boss' ? '#5c2614' : '#64748b';
      ctx.fillRect(-20, -targetHeight, 40, targetHeight);
    }

    ctx.restore();
  }

  private renderPlayer(ctx: CanvasRenderingContext2D): void {
    if (this.action === 'DEAD') {
      this.drawSprite(ctx, 'knight', this.px, this.py, 94, this.pFacing, {
        tilt: this.pFacing * 1.45,
        bobY: 16,
        alpha: 0.72,
      });
      return;
    }

    const moving = Math.abs(this.pvx) > 35 && this.pGrounded;
    const runBob = moving ? Math.abs(Math.sin(this.time * 13)) * -5 : Math.sin(this.time * 2.8) * -2;
    let tilt = moving ? this.pFacing * 0.08 : 0;
    let spin = 0;
    let scaleX = 1;
    let scaleY = 1;

    if (this.action === 'ROLL') {
      const progress = this.actionTimer / this.actionDuration;
      spin = progress * Math.PI * 2 * this.rollDir;
      scaleY = 0.88;
      scaleX = 0.94;
    } else if (this.action === 'LIGHT_1' || this.action === 'LIGHT_2' || this.action === 'LIGHT_3') {
      tilt = this.pFacing * 0.16;
    } else if (this.action === 'HEAVY' || this.action === 'RIPOSTE') {
      tilt = this.pFacing * 0.22;
      scaleX = 1.06;
    } else if (this.action === 'BLOCK') {
      tilt = -this.pFacing * 0.05;
      scaleY = 0.94;
    } else if (!this.pGrounded) {
      tilt = this.pFacing * 0.09;
    }

    const blink = this.invulnTimer > 0 && this.action !== 'ROLL' && Math.floor(this.time * 18) % 2 === 0;

    this.drawSprite(ctx, 'knight', this.px, this.py, 102, this.pFacing, {
      tilt,
      spin,
      scaleX,
      scaleY,
      bobY: runBob,
      alpha: blink ? 0.58 : this.action === 'ROLL' ? 0.88 : 1,
      flash: this.hurtTimer > 0,
    });

    // Ashen Ward active halo
    if (this.wardActive) {
      ctx.save();
      ctx.strokeStyle = 'rgba(147, 197, 253, 0.78)';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(this.px, this.py - 48, 48 + Math.sin(this.time * 6) * 3, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    // Active Shield Block glow
    if (this.action === 'BLOCK') {
      ctx.save();
      ctx.strokeStyle = 'rgba(203, 213, 225, 0.75)';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.arc(this.px + this.pFacing * 20, this.py - 48, 30, this.pFacing > 0 ? -0.9 : Math.PI - 0.9, this.pFacing > 0 ? 0.9 : Math.PI + 0.9);
      ctx.stroke();
      ctx.restore();
    }
  }

  private renderEnemies(ctx: CanvasRenderingContext2D): void {
    for (const e of this.enemies) {
      if (e.state === 'DEAD') continue;

      const bob =
        e.state === 'PATROL' || e.state === 'CHASE'
          ? Math.abs(Math.sin(e.animTime * (e.kind === 'hound' ? 12 : 6.5))) * -4
          : Math.sin(e.animTime * 2.5) * -2;

      let tilt = 0;
      let scaleY = 1;
      if (e.state === 'WINDUP') {
        tilt = -e.facing * 0.14;
      } else if (e.state === 'ATTACK') {
        tilt = e.facing * 0.18;
      } else if (e.state === 'STAGGERED') {
        tilt = -e.facing * 0.16;
        scaleY = 0.84;
      }

      const spriteKey: SpriteKey =
        e.kind === 'boss'
          ? 'boss'
          : e.kind === 'footman'
            ? 'footman'
            : e.kind === 'crossbowman'
              ? 'crossbowman'
              : 'hound';

      const drawH =
        e.kind === 'boss' ? 204 : e.kind === 'hound' ? 76 : e.kind === 'crossbowman' ? 104 : 112;

      this.drawSprite(ctx, spriteKey, e.x, e.y, drawH, e.facing, {
        tilt,
        scaleY,
        bobY: bob,
        flash: e.flashTimer > 0,
      });

      // Parryable telegraph glint star right before impact!
      if (e.parryableWindow) {
        ctx.save();
        ctx.translate(e.x + e.facing * (e.kind === 'boss' ? 56 : 36), e.y - e.h * 0.65);
        const s = 12 + Math.sin(this.time * 40) * 4;
        ctx.fillStyle = '#fef08a';
        ctx.beginPath();
        for (let i = 0; i < 8; i++) {
          const r = i % 2 === 0 ? s * 1.7 : s * 0.35;
          const a = (i * Math.PI) / 4;
          if (i === 0) ctx.moveTo(Math.cos(a) * r, Math.sin(a) * r);
          else ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r);
        }
        ctx.closePath();
        ctx.fill();
        ctx.restore();
      }

      // Staggered Riposte indicator diamond above enemy
      if (e.state === 'STAGGERED') {
        ctx.save();
        ctx.translate(e.x, e.y - e.h - 24);
        ctx.fillStyle = '#fbbf24';
        ctx.strokeStyle = '#7c2d12';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(0, -10);
        ctx.lineTo(10, 0);
        ctx.lineTo(0, 10);
        ctx.lineTo(-10, 0);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        ctx.restore();
      }

      // Crisp floating health bar for non-boss enemies once engaged
      if (e.kind !== 'boss' && (e.hp < e.maxHp || e.poise > 0)) {
        const bw = 56;
        const bx = e.x - bw / 2;
        const by = e.y - e.h - 14;
        ctx.fillStyle = 'rgba(0,0,0,0.75)';
        ctx.fillRect(bx - 1, by - 1, bw + 2, 7);
        ctx.fillStyle = '#fbbf24';
        ctx.fillRect(bx, by, bw * (e.hpGhost / e.maxHp), 5);
        ctx.fillStyle = '#b91c1c';
        ctx.fillRect(bx, by, bw * (e.hp / e.maxHp), 5);
      }
    }
  }

  private renderProjectiles(ctx: CanvasRenderingContext2D): void {
    for (const p of this.projectiles) {
      ctx.save();
      ctx.translate(p.x, p.y);
      const ang = Math.atan2(p.vy, p.vx);
      ctx.rotate(ang);
      if (p.kind === 'bolt') {
        ctx.fillStyle = '#fef08a';
        ctx.fillRect(-16, -2, 32, 4);
        ctx.fillStyle = '#f97316';
        ctx.beginPath();
        ctx.arc(14, 0, 6, 0, Math.PI * 2);
        ctx.fill();
      } else if (p.kind === 'cinder_bolt') {
        const g = ctx.createRadialGradient(0, 0, 2, 0, 0, 26);
        g.addColorStop(0, '#fef9c3');
        g.addColorStop(0.5, '#f97316');
        g.addColorStop(1, 'rgba(249,115,22,0)');
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.arc(0, 0, 26, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#fffbeb';
        ctx.beginPath();
        ctx.moveTo(22, 0);
        ctx.lineTo(-18, -7);
        ctx.lineTo(-12, 0);
        ctx.lineTo(-18, 7);
        ctx.closePath();
        ctx.fill();
      } else {
        // Ember wave / Boss flame wave
        const g = ctx.createRadialGradient(0, 0, 4, 0, 0, p.radius * 1.4);
        g.addColorStop(0, '#fef08a');
        g.addColorStop(0.45, '#f97316');
        g.addColorStop(1, 'rgba(185, 28, 28, 0)');
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.ellipse(0, -10, p.radius, p.radius * 1.35, 0, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }
  }

  private renderSlashArcs(ctx: CanvasRenderingContext2D): void {
    for (const s of this.slashArcs) {
      const t = s.life / s.maxLife;
      const alpha = Math.max(0, 1 - t);
      ctx.save();
      ctx.translate(s.x, s.y);
      ctx.scale(s.facing, 1);
      ctx.globalAlpha = alpha;
      ctx.lineCap = 'round';
      // Outer glow
      ctx.strokeStyle = s.glowColor;
      ctx.lineWidth = s.width * (1.5 - t * 0.5);
      ctx.beginPath();
      ctx.arc(0, 0, s.radius, s.startAngle, s.endAngle, s.endAngle < s.startAngle);
      ctx.stroke();
      // Crisp core crescent
      ctx.strokeStyle = s.color;
      ctx.lineWidth = s.width * 0.5 * (1 - t * 0.3);
      ctx.beginPath();
      ctx.arc(0, 0, s.radius, s.startAngle, s.endAngle, s.endAngle < s.startAngle);
      ctx.stroke();
      ctx.restore();
    }
  }

  private renderParticles(ctx: CanvasRenderingContext2D): void {
    for (const pt of this.particles) {
      ctx.save();
      ctx.globalAlpha = pt.alpha;
      if (pt.glow) {
        ctx.shadowColor = pt.color;
        ctx.shadowBlur = 10;
      }
      ctx.fillStyle = pt.color;
      ctx.beginPath();
      ctx.arc(pt.x, pt.y, pt.size, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
  }

  private renderCombatTexts(ctx: CanvasRenderingContext2D): void {
    ctx.save();
    ctx.textAlign = 'center';
    for (const ct of this.combatTexts) {
      const alpha = Math.max(0, 1 - Math.pow(ct.life / ct.maxLife, 1.5));
      ctx.globalAlpha = alpha;
      ctx.font = `700 ${ct.size}px Cinzel, Georgia, serif`;
      ctx.strokeStyle = 'rgba(0, 0, 0, 0.9)';
      ctx.lineWidth = 4;
      ctx.strokeText(ct.text, ct.x, ct.y);
      ctx.fillStyle = ct.color;
      ctx.fillText(ct.text, ct.x, ct.y);
      if (ct.subtext) {
        ctx.font = `600 ${Math.round(ct.size * 0.62)}px Plus Jakarta Sans, sans-serif`;
        ctx.strokeText(ct.subtext, ct.x, ct.y + ct.size * 0.72);
        ctx.fillStyle = '#fde68a';
        ctx.fillText(ct.subtext, ct.x, ct.y + ct.size * 0.72);
      }
    }
    ctx.restore();
  }
}
