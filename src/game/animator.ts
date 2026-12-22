/**
 * Hand-drawn frame-by-frame sprite clip player for Ashlit Bridge.
 * Tuned to deliberate, weighty Dark Souls / Hollow Knight animation tempos
 * with non-uniform keyframe holds, uniform idle-height scaling across poses,
 * grounded foot anchoring, and clean silhouette hit-flashes.
 */

import type { SpriteBank, SpriteFrame } from './sprites';
import type { EnemyState } from './types';

export interface DrawFrameOpts {
  facing: 1 | -1;
  scaleY?: number;
  scaleX?: number;
  alpha?: number;
  rotation?: number;
  flash?: boolean;
  shadowW?: number;
  shadowY?: number;
  shadowAlpha?: number;
  glowColor?: string;
  glowBlur?: number;
  filter?: string;
  /** Uniform pixel scale multiplier derived from character's idle reference height */
  unitScale: number;
}

function computeFloorShadow(
  baseW: number,
  y: number,
  groundY?: number | null,
): { shadowW: number; shadowY: number; shadowAlpha: number } {
  if (groundY === null) return { shadowW: 0, shadowY: y, shadowAlpha: 0 };
  const targetY = groundY !== undefined ? groundY : y;
  const dist = Math.max(0, targetY - y);
  const scale = Math.max(0.28, 1 - dist / 260);
  return {
    shadowW: baseW * scale,
    shadowY: targetY,
    shadowAlpha: Math.max(0.12, 0.5 * scale),
  };
}

export function drawSpriteFrame(
  ctx: CanvasRenderingContext2D,
  frame: SpriteFrame | undefined | null,
  x: number,
  y: number,
  opts: DrawFrameOpts,
): void {
  if (!frame) return;

  if (opts.shadowW && opts.shadowW > 0) {
    ctx.save();
    ctx.fillStyle = `rgba(0, 0, 0, ${(opts.shadowAlpha ?? 0.48).toFixed(2)})`;
    ctx.beginPath();
    ctx.ellipse(x, (opts.shadowY ?? y) + 2, opts.shadowW, opts.shadowW * 0.18, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  const dw = frame.w * opts.unitScale;
  const dh = frame.h * opts.unitScale;

  ctx.save();
  ctx.translate(x, y);
  if (opts.rotation) ctx.rotate(opts.rotation);
  const sx = (opts.scaleX ?? 1) * opts.facing;
  const sy = opts.scaleY ?? 1;
  ctx.scale(sx, sy);

  if (opts.alpha !== undefined) ctx.globalAlpha = Math.max(0, Math.min(1, opts.alpha));
  if (opts.filter) ctx.filter = opts.filter;
  if (opts.glowColor && opts.glowBlur) {
    ctx.shadowColor = opts.glowColor;
    ctx.shadowBlur = opts.glowBlur;
  }

  const drawX = -dw * frame.anchorX;
  const drawY = -dh * frame.anchorY;
  ctx.drawImage(frame.canvas, drawX, drawY, dw, dh);

  if (opts.flash && frame.flashCanvas) {
    ctx.globalAlpha = (opts.alpha ?? 1) * 0.36;
    ctx.drawImage(frame.flashCanvas, drawX, drawY, dw, dh);
  }

  if (opts.filter) ctx.filter = 'none';
  ctx.restore();
}

function pickWeighted(
  frames: SpriteFrame[],
  progress: number,
  weights?: number[],
): SpriteFrame | undefined {
  if (frames.length === 0) return undefined;
  if (frames.length === 1) return frames[0];
  const t = Math.max(0, Math.min(0.9999, progress));
  if (!weights || weights.length !== frames.length) {
    return frames[Math.floor(t * frames.length)];
  }
  const total = weights.reduce((a, b) => a + b, 0);
  let acc = 0;
  const target = t * total;
  for (let i = 0; i < weights.length; i++) {
    acc += weights[i];
    if (target < acc) return frames[i];
  }
  return frames[frames.length - 1];
}

export interface PlayerAnimState {
  x: number;
  y: number;
  facing: 1 | -1;
  time: number;
  vx: number;
  vy: number;
  grounded: boolean;
  action:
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
    | 'DEAD';
  actionProgress: number;
  hurt: boolean;
  invulnBlink: boolean;
  scaleY: number;
  rimLight: number;
  groundY?: number | null;
}

export function drawPlayerSprite(
  ctx: CanvasRenderingContext2D,
  sprites: SpriteBank,
  p: PlayerAnimState,
): void {
  const desiredIdleH = 104;
  const unitScale = desiredIdleH / Math.max(40, sprites.knightRefH);
  let frame: SpriteFrame | undefined;
  let glowColor: string | undefined;
  let glowBlur = 0;

  if (p.action === 'DEAD') {
    frame = sprites.knightDead[0] ?? sprites.knightHurt[0];
  } else if (p.hurt && p.action !== 'ROLL') {
    frame = sprites.knightHurt[0] ?? sprites.knightIdle[0];
  } else if (p.action === 'ROLL') {
    // Deliberate readable 6-frame roll cycle
    frame = pickWeighted(sprites.knightRoll, p.actionProgress, [0.13, 0.16, 0.21, 0.21, 0.15, 0.14]);
  } else if (p.action === 'LIGHT_1' || p.action === 'LIGHT_3') {
    // Clear windup hold -> crisp slash -> solid follow-through
    frame = pickWeighted(sprites.knightLight1, p.actionProgress, [0.32, 0.34, 0.34]);
    if (p.actionProgress > 0.28 && p.actionProgress < 0.65) {
      glowColor = 'rgba(226, 232, 240, 0.55)';
      glowBlur = 8;
    }
  } else if (p.action === 'LIGHT_2') {
    frame = pickWeighted(sprites.knightLight2, p.actionProgress, [0.32, 0.34, 0.34]);
  } else if (p.action === 'HEAVY') {
    // Monumental 6-frame fiery cleave
    frame = pickWeighted(sprites.knightHeavy, p.actionProgress, [0.18, 0.24, 0.16, 0.18, 0.12, 0.12]);
    if (p.actionProgress > 0.2 && p.actionProgress < 0.84) {
      glowColor = 'rgba(249, 115, 22, 0.6)';
      glowBlur = 14;
    }
  } else if (p.action === 'RIPOSTE') {
    frame = sprites.knightRiposte[0] ?? sprites.knightLight1[1];
    glowColor = '#fbbf24';
    glowBlur = 15;
  } else if (p.action === 'PARRY') {
    frame = sprites.knightParry[0] ?? sprites.knightBlock[0];
    glowColor = '#7dd3fc';
    glowBlur = 14;
  } else if (p.action === 'BLOCK') {
    frame = sprites.knightBlock[0] ?? sprites.knightIdle[0];
  } else if (p.action === 'HEAL') {
    frame = sprites.knightHeal[0] ?? sprites.knightIdle[0];
    glowColor = '#f59e0b';
    glowBlur = 13;
  } else if (p.action === 'CAST') {
    frame = p.actionProgress < 0.38 ? sprites.knightLight2[0] : sprites.knightRiposte[0];
    glowColor = '#38bdf8';
    glowBlur = 12;
  } else if (!p.grounded) {
    if (p.vy < -120) {
      frame = sprites.knightJumpUp[0] ?? sprites.knightIdle[0];
    } else if (p.vy < 140) {
      frame = sprites.knightJumpUp[1] ?? sprites.knightJumpUp[0];
    } else {
      frame = sprites.knightFall[0] ?? sprites.knightJumpUp[0];
    }
  } else if (p.scaleY < 0.91 && sprites.knightLand[0]) {
    frame = sprites.knightLand[0];
  } else if (Math.abs(p.vx) > 22 && sprites.knightRun.length > 0) {
    // Weighty plate-armor stride (~6.8 FPS)
    const idx = Math.floor(p.time * 6.8) % sprites.knightRun.length;
    frame = sprites.knightRun[idx];
  } else if (sprites.knightIdle.length > 0) {
    // Calm stoic breathing (~1.35 FPS)
    const idx = Math.floor(p.time * 1.35) % sprites.knightIdle.length;
    frame = sprites.knightIdle[idx];
  }

  if (!glowColor && p.rimLight > 0.25) {
    glowColor = `rgba(251, 146, 60, ${(p.rimLight * 0.42).toFixed(2)})`;
    glowBlur = 10;
  }

  const squashX = p.scaleY < 1 ? 1 + (1 - p.scaleY) * 0.36 : 1;
  const sh = computeFloorShadow(31, p.y, p.groundY);
  drawSpriteFrame(ctx, frame, p.x, p.y, {
    facing: p.facing,
    unitScale,
    scaleX: squashX,
    scaleY: p.scaleY,
    alpha: p.invulnBlink ? 0.52 : 1,
    flash: p.hurt,
    shadowW: sh.shadowW,
    shadowY: sh.shadowY,
    shadowAlpha: sh.shadowAlpha,
    glowColor,
    glowBlur,
  });
}

export interface BossAnimState {
  x: number;
  y: number;
  facing: 1 | -1;
  time: number;
  vx: number;
  state: EnemyState;
  stateTimer: number;
  windupDuration?: number;
  attackKind: string;
  feintStage?: 0 | 1 | 2;
  phase: 1 | 2;
  flash: boolean;
  groundY?: number | null;
  transitionStage?: 'kneel' | 'ignite' | 'roar' | 'settle';
  deathStage?: 'kneel' | 'extinguish' | 'collapse';
  deathProgress?: number;
}

export function drawBossSprite(
  ctx: CanvasRenderingContext2D,
  sprites: SpriteBank,
  b: BossAnimState,
): void {
  const isP2 = b.phase === 2 && sprites.bossP2Idle.length > 0;
  const desiredIdleH = isP2 ? 206 : 196;
  const refH = isP2 ? sprites.bossP2RefH : sprites.bossRefH;
  const unitScale = desiredIdleH / Math.max(50, refH);
  let frame: SpriteFrame | undefined;
  let glowColor: string | undefined = isP2 ? 'rgba(249, 115, 22, 0.72)' : 'rgba(234, 88, 12, 0.34)';
  let glowBlur = isP2 ? 20 : 10;
  let filter: string | undefined;
  let offsetX = 0;

  if (b.deathStage === 'kneel') {
    const p = Math.max(0, Math.min(1, b.deathProgress ?? 0));
    frame = isP2 ? sprites.bossP2Stagger[0] ?? sprites.bossP2Idle[0] : sprites.bossStagger[0] ?? sprites.bossIdle[0];
    glowColor = `rgba(249, 115, 22, ${(0.62 - p * 0.32).toFixed(2)})`;
    glowBlur = Math.round(18 - p * 8);
    filter = `grayscale(${(p * 0.22).toFixed(2)}) brightness(${(1 - p * 0.1).toFixed(2)})`;
  } else if (b.deathStage === 'extinguish') {
    const p = Math.max(0, Math.min(1, b.deathProgress ?? 0));
    frame = isP2 ? sprites.bossP2Stagger[0] ?? sprites.bossP2Idle[0] : sprites.bossStagger[0] ?? sprites.bossIdle[0];
    glowBlur = Math.max(0, Math.round(10 * (1 - p)));
    glowColor = p < 0.75 ? `rgba(234, 88, 12, ${(0.3 * (1 - p)).toFixed(2)})` : undefined;
    filter = `grayscale(${(0.22 + p * 0.66).toFixed(2)}) brightness(${(0.9 - p * 0.28).toFixed(2)}) contrast(${(1 - p * 0.06).toFixed(2)})`;
  } else if (b.deathStage === 'collapse') {
    frame = isP2
      ? sprites.bossP2Dead[0] ?? sprites.bossP2Stagger[0]
      : sprites.bossDead[0] ?? sprites.bossStagger[0];
    glowColor = undefined;
    glowBlur = 0;
    filter = 'grayscale(0.88) brightness(0.60) contrast(0.94)';
  } else if (b.transitionStage === 'kneel') {
    frame = sprites.bossRoar[0] ?? sprites.bossStagger[0] ?? sprites.bossIdle[0];
    offsetX = Math.sin(b.time * 42) * 1.8;
    glowColor = '#f97316';
    glowBlur = 22;
  } else if (b.transitionStage === 'ignite') {
    frame = isP2 ? sprites.bossP2Roar[0] ?? sprites.bossP2Idle[0] : sprites.bossRoar[0];
    offsetX = Math.sin(b.time * 50) * 2.4;
    glowColor = '#fef08a';
    glowBlur = 32;
  } else if (b.transitionStage === 'roar' || b.transitionStage === 'settle') {
    frame = isP2 ? sprites.bossP2Roar[0] ?? sprites.bossP2Idle[0] : sprites.bossRoar[0];
    glowColor = '#fbbf24';
    glowBlur = 28;
  } else if (b.state === 'DEAD') {
    frame = isP2
      ? sprites.bossP2Dead[0] ?? sprites.bossP2Stagger[0]
      : sprites.bossDead[0] ?? sprites.bossStagger[0];
    glowColor = undefined;
    glowBlur = 0;
    filter = 'grayscale(0.88) brightness(0.60) contrast(0.94)';
  } else if (b.state === 'STAGGERED') {
    frame = isP2
      ? sprites.bossP2Stagger[0] ?? sprites.bossP2Idle[0]
      : sprites.bossStagger[0] ?? sprites.bossIdle[0];
    glowColor = '#fbbf24';
    glowBlur = 16;
  } else if (isP2) {
    // Phase 2: Dual Flaming Sword Arbiter animations
    if (b.state === 'WINDUP') {
      if (b.attackKind === 'cross_slash') {
        frame = sprites.bossP2CrossWindup[0] ?? sprites.bossP2Idle[0];
        offsetX = -b.facing * 4 + Math.sin(b.time * 38) * 1.5;
        glowColor = '#fef08a';
        glowBlur = 26;
      } else if (b.attackKind === 'whirlwind_dash') {
        frame = sprites.bossP2WhirlWindup[0] ?? sprites.bossP2Idle[0];
        offsetX = -b.facing * 5;
        glowColor = '#fb923c';
        glowBlur = 24;
      } else if (b.attackKind === 'double_jump_slam' || b.attackKind === 'jump_slam') {
        frame = sprites.bossP2JumpLaunch[0] ?? sprites.bossP2CrossWindup[0];
        glowColor = '#fb923c';
        glowBlur = 24;
      } else if (b.attackKind === 'ember_burst') {
        frame = sprites.bossP2Roar[0] ?? sprites.bossP2Idle[0];
        glowColor = '#fef08a';
        glowBlur = 30;
      } else {
        frame = sprites.bossP2CrossWindup[0] ?? sprites.bossP2Idle[0];
      }
    } else if (b.state === 'ATTACK') {
      if (b.attackKind === 'cross_slash') {
        frame = sprites.bossP2CrossSlash[0] ?? sprites.bossP2CrossWindup[0];
        glowColor = '#fef08a';
        glowBlur = 28;
      } else if (b.attackKind === 'whirlwind_dash') {
        frame = sprites.bossP2WhirlDash[0] ?? sprites.bossP2CrossSlash[0];
        glowColor = '#f97316';
        glowBlur = 28;
      } else if (b.attackKind === 'double_jump_slam' || b.attackKind === 'jump_slam') {
        frame =
          b.stateTimer > 0.28
            ? sprites.bossP2JumpDive[0] ?? sprites.bossP2JumpLaunch[0]
            : sprites.bossP2JumpImpact[0] ?? sprites.bossP2CrossSlash[0];
        glowColor = '#fb923c';
        glowBlur = 28;
      } else if (b.attackKind === 'ember_burst') {
        frame = sprites.bossP2Roar[0] ?? sprites.bossP2Idle[0];
        glowColor = '#fef08a';
        glowBlur = 32;
      } else {
        frame = sprites.bossP2CrossSlash[0] ?? sprites.bossP2Recover[0];
        glowColor = '#fb923c';
        glowBlur = 24;
      }
    } else if (b.state === 'RECOVER') {
      frame = sprites.bossP2Recover[0] ?? sprites.bossP2Idle[0];
    } else if (Math.abs(b.vx) > 16 && sprites.bossP2Walk.length > 0) {
      const idx = Math.floor(b.time * 4.8) % sprites.bossP2Walk.length;
      frame = sprites.bossP2Walk[idx];
    } else {
      const idx = Math.floor(b.time * 1.6) % sprites.bossP2Idle.length;
      frame = sprites.bossP2Idle[idx];
    }
  } else {
    // Phase 1: Redrawn single ember greatsword Arbiter
    if (b.state === 'WINDUP') {
      const dur = Math.max(0.2, b.windupDuration ?? 0.8);
      const prog = Math.max(0, Math.min(1, 1 - b.stateTimer / dur));
      if (b.attackKind === 'delayed_slam') {
        if (b.feintStage === 2) {
          frame = sprites.bossHeavySlash[1] ?? sprites.bossHeavySlash[0];
          offsetX = Math.sin(b.time * 46) * 2.5;
          glowColor = '#fef08a';
          glowBlur = 22;
        } else {
          frame = sprites.bossHeavySlash[0] ?? sprites.bossIdle[0];
          if (prog > 0.35) offsetX = Math.sin(b.time * 30) * 1.3;
        }
      } else if (b.attackKind === 'feint_lunge' || b.attackKind === 'jump_slam') {
        frame = sprites.bossDashWindup[0] ?? sprites.bossHeavySlash[0];
      } else if (b.attackKind === 'spin_combo' || b.attackKind === 'sweep_1' || b.attackKind === 'sweep_2') {
        frame = sprites.bossSpinCombo[0] ?? sprites.bossHeavySlash[0];
      } else {
        frame = sprites.bossHeavySlash[0] ?? sprites.bossIdle[0];
      }
    } else if (b.state === 'ATTACK') {
      if (b.attackKind === 'delayed_slam' || b.attackKind === 'heavy_slash') {
        frame =
          b.stateTimer > 0.16
            ? sprites.bossHeavySlash[1] ?? sprites.bossHeavySlash[0]
            : sprites.bossHeavySlash[2] ?? sprites.bossHeavySlash[1];
        glowColor = '#fb923c';
        glowBlur = 22;
      } else if (b.attackKind === 'jump_slam') {
        frame =
          b.stateTimer > 0.25
            ? sprites.bossLunge[0] ?? sprites.bossHeavySlash[1]
            : sprites.bossHeavySlash[2] ?? sprites.bossHeavySlash[1];
        glowColor = '#fb923c';
        glowBlur = 22;
      } else if (b.attackKind === 'sweep_2') {
        frame = sprites.bossUppercut[0] ?? sprites.bossSpinCombo[1];
      } else if (b.attackKind === 'spin_combo' || b.attackKind === 'sweep_1' || b.attackKind === 'feint_lunge') {
        frame = sprites.bossSpinCombo[1] ?? sprites.bossHeavySlash[2];
        glowColor = '#fb923c';
        glowBlur = 20;
      } else {
        frame = sprites.bossHeavySlash[2] ?? sprites.bossHeavySlash[1];
      }
    } else if (b.state === 'RECOVER') {
      frame = sprites.bossUppercut[0] ?? sprites.bossHeavySlash[2] ?? sprites.bossIdle[0];
    } else if (Math.abs(b.vx) > 16 && sprites.bossWalk.length > 0) {
      const idx = Math.floor(b.time * 4.2) % sprites.bossWalk.length;
      frame = sprites.bossWalk[idx];
    } else if (sprites.bossIdle.length > 0) {
      const idx = Math.floor(b.time * 1.4) % sprites.bossIdle.length;
      frame = sprites.bossIdle[idx];
    }
  }

  const sh = computeFloorShadow(isP2 ? 66 : 58, b.y, b.groundY);
  drawSpriteFrame(ctx, frame, b.x + offsetX, b.y, {
    facing: b.facing,
    unitScale,
    flash: b.flash,
    shadowW: sh.shadowW,
    shadowY: sh.shadowY,
    shadowAlpha: sh.shadowAlpha,
    glowColor,
    glowBlur,
    filter,
  });
}

export function drawFootmanSprite(
  ctx: CanvasRenderingContext2D,
  sprites: SpriteBank,
  x: number,
  y: number,
  facing: 1 | -1,
  animTime: number,
  vx: number,
  state: EnemyState,
  flash: boolean,
  attackKind = 'thrust',
  hurtTimer = 0,
  hurtDir: 1 | -1 = -1,
  groundY?: number | null,
): void {
  const desiredIdleH = 104;
  const unitScale = desiredIdleH / Math.max(40, sprites.footmanRefH);
  let frame: SpriteFrame | undefined;
  let rot = 0;

  if (state === 'DEAD') {
    frame = sprites.footmanDead[0] ?? sprites.footmanFall[0];
  } else if (state === 'HURT' || hurtTimer > 0) {
    const hIdx = hurtTimer > 0.16 ? 1 : hurtTimer > 0.08 ? 2 : 0;
    frame = sprites.footmanHurt[hIdx] ?? sprites.footmanStagger[0] ?? sprites.footmanIdle[0];
    rot = hurtDir * Math.min(0.22, hurtTimer * 0.9);
  } else if (state === 'STAGGERED') {
    frame = sprites.footmanHurt[3] ?? sprites.footmanStagger[0] ?? sprites.footmanIdle[0];
  } else if (attackKind === 'guard' && (state === 'WINDUP' || state === 'RECOVER')) {
    frame = sprites.footmanGuard[0] ?? sprites.footmanIdle[0];
  } else if (state === 'WINDUP') {
    if (attackKind === 'cleave' && sprites.footmanCleave.length >= 2) {
      frame = sprites.footmanCleave[0];
    } else if (attackKind === 'sweep' && sprites.footmanCleave[1]) {
      frame = sprites.footmanCleave[1];
    } else {
      frame = sprites.footmanWindup[0] ?? sprites.footmanIdle[0];
    }
  } else if (state === 'ATTACK') {
    if (attackKind === 'cleave' && sprites.footmanCleave[2]) {
      frame = sprites.footmanCleave[2];
    } else if (attackKind === 'sweep' && sprites.footmanSweep[0]) {
      frame = sprites.footmanSweep[0];
    } else {
      frame = sprites.footmanThrust[Math.floor(animTime * 8) % Math.max(1, sprites.footmanThrust.length)] ?? sprites.footmanWindup[0];
    }
  } else if (state === 'RECOVER') {
    frame = sprites.footmanRecover[Math.floor(animTime * 3) % Math.max(1, sprites.footmanRecover.length)] ?? sprites.footmanIdle[0];
  } else if (Math.abs(vx) > 12 && sprites.footmanWalk.length > 0) {
    // Rich 6-frame undead plate-march cycle
    frame = sprites.footmanWalk[Math.floor(animTime * 5.2) % sprites.footmanWalk.length];
  } else {
    frame = sprites.footmanIdle[Math.floor(animTime * 1.1) % Math.max(1, sprites.footmanIdle.length)];
  }

  const sh = computeFloorShadow(26, y, groundY);
  drawSpriteFrame(ctx, frame, x, y, {
    facing,
    unitScale,
    rotation: rot,
    flash,
    shadowW: sh.shadowW,
    shadowY: sh.shadowY,
    shadowAlpha: sh.shadowAlpha,
  });
}

export function drawCrossbowmanSprite(
  ctx: CanvasRenderingContext2D,
  sprites: SpriteBank,
  x: number,
  y: number,
  facing: 1 | -1,
  animTime: number,
  vx: number,
  state: EnemyState,
  flash: boolean,
  attackKind = 'shoot',
  hurtTimer = 0,
  hurtDir: 1 | -1 = -1,
  groundY?: number | null,
): void {
  const desiredIdleH = 102;
  const unitScale = desiredIdleH / Math.max(40, sprites.xbowRefH);
  let frame: SpriteFrame | undefined;
  let glowColor: string | undefined;
  let glowBlur = 0;
  let rot = 0;

  if (state === 'DEAD') {
    frame = sprites.xbowDead[0] ?? sprites.xbowFall[0];
  } else if (state === 'HURT' || hurtTimer > 0) {
    frame = (hurtTimer > 0.14 ? sprites.xbowHurt[0] : sprites.xbowHurt[1]) ?? sprites.xbowStagger[0] ?? sprites.xbowIdle[0];
    rot = hurtDir * Math.min(0.2, hurtTimer * 0.85);
  } else if (state === 'STAGGERED') {
    frame = sprites.xbowStagger[0] ?? sprites.xbowHurt[1] ?? sprites.xbowIdle[0];
  } else if (state === 'WINDUP') {
    if (attackKind === 'volley' && sprites.xbowVolley[0]) {
      frame = sprites.xbowVolley[0];
    } else {
      frame = sprites.xbowAim[0] ?? sprites.xbowIdle[0];
    }
    glowColor = attackKind === 'volley' ? 'rgba(251, 191, 36, 0.58)' : 'rgba(249, 115, 22, 0.48)';
    glowBlur = 10;
  } else if (state === 'ATTACK') {
    if (attackKind === 'retreat_shot' && sprites.xbowRetreatShot[0]) {
      frame = sprites.xbowRetreatShot[0];
    } else if (attackKind === 'volley' && sprites.xbowVolley[1]) {
      frame = sprites.xbowVolley[1];
    } else {
      frame = sprites.xbowFire[0] ?? sprites.xbowAim[0];
    }
    glowColor = '#fb923c';
    glowBlur = 14;
  } else if (state === 'RECOVER') {
    frame = sprites.xbowReload[Math.floor(animTime * 2.4) % Math.max(1, sprites.xbowReload.length)] ?? sprites.xbowRecoil[0] ?? sprites.xbowIdle[0];
  } else if (Math.abs(vx) > 14 && sprites.xbowRetreat.length > 0) {
    frame = sprites.xbowRetreat[Math.floor(animTime * 5.2) % sprites.xbowRetreat.length];
  } else {
    frame = sprites.xbowIdle[0];
  }

  const sh = computeFloorShadow(25, y, groundY);
  drawSpriteFrame(ctx, frame, x, y, {
    facing,
    unitScale,
    rotation: rot,
    flash,
    shadowW: sh.shadowW,
    shadowY: sh.shadowY,
    shadowAlpha: sh.shadowAlpha,
    glowColor,
    glowBlur,
  });
}

export function drawHoundSprite(
  ctx: CanvasRenderingContext2D,
  sprites: SpriteBank,
  x: number,
  y: number,
  facing: 1 | -1,
  animTime: number,
  vx: number,
  state: EnemyState,
  flash: boolean,
  attackKind = 'leap',
  hurtTimer = 0,
  hurtDir: 1 | -1 = -1,
  groundY?: number | null,
): void {
  const desiredIdleH = 68;
  const unitScale = desiredIdleH / Math.max(30, sprites.houndRefH);
  let frame: SpriteFrame | undefined;
  let glowColor: string | undefined = 'rgba(249, 115, 22, 0.28)';
  let glowBlur = 8;
  let rot = 0;

  if (state === 'DEAD') {
    frame = sprites.houndDead[0];
  } else if (state === 'HURT' || hurtTimer > 0) {
    frame = sprites.houndHurt[0] ?? sprites.houndStagger[0] ?? sprites.houndIdle[0];
    rot = hurtDir * Math.min(0.28, hurtTimer * 1.1);
  } else if (state === 'STAGGERED') {
    frame = sprites.houndStagger[0] ?? sprites.houndHurt[0] ?? sprites.houndIdle[0];
  } else if (state === 'WINDUP') {
    frame = sprites.houndCrouch[Math.floor(animTime * 4) % Math.max(1, sprites.houndCrouch.length)] ?? sprites.houndIdle[0];
  } else if (state === 'ATTACK') {
    frame =
      attackKind === 'frenzy' && sprites.houndBite[0]
        ? sprites.houndBite[0]
        : (sprites.houndLeap[0] ?? sprites.houndRun[1]);
    glowColor = '#f97316';
    glowBlur = 13;
  } else if (state === 'RECOVER') {
    frame = sprites.houndLand[0] ?? sprites.houndIdle[0];
  } else if (Math.abs(vx) > 120 && sprites.houndRun.length > 0) {
    frame = sprites.houndRun[Math.floor(animTime * 7.6) % sprites.houndRun.length];
  } else if (Math.abs(vx) > 18 && sprites.houndWalk.length > 0) {
    frame = sprites.houndWalk[Math.floor(animTime * 4.4) % sprites.houndWalk.length];
  } else {
    frame = sprites.houndIdle[0];
  }

  const sh = computeFloorShadow(28, y, groundY);
  drawSpriteFrame(ctx, frame, x, y, {
    facing,
    unitScale,
    rotation: rot,
    flash,
    shadowW: sh.shadowW,
    shadowY: sh.shadowY,
    shadowAlpha: sh.shadowAlpha,
    glowColor,
    glowBlur,
  });
}
