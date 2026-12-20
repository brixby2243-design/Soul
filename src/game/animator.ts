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
  glowColor?: string;
  glowBlur?: number;
  /** Uniform pixel scale multiplier derived from character's idle reference height */
  unitScale: number;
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
    ctx.fillStyle = 'rgba(0, 0, 0, 0.48)';
    ctx.beginPath();
    ctx.ellipse(x, y + 2, opts.shadowW, opts.shadowW * 0.18, 0, 0, Math.PI * 2);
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
  drawSpriteFrame(ctx, frame, p.x, p.y, {
    facing: p.facing,
    unitScale,
    scaleX: squashX,
    scaleY: p.scaleY,
    alpha: p.invulnBlink ? 0.52 : 1,
    flash: p.hurt,
    shadowW: p.grounded ? 31 : 18,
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
}

export function drawBossSprite(
  ctx: CanvasRenderingContext2D,
  sprites: SpriteBank,
  b: BossAnimState,
): void {
  const desiredIdleH = 194;
  const unitScale = desiredIdleH / Math.max(50, sprites.bossRefH);
  let frame: SpriteFrame | undefined;
  let glowColor = b.phase === 2 ? 'rgba(249, 115, 22, 0.68)' : 'rgba(234, 88, 12, 0.34)';
  let glowBlur = b.phase === 2 ? 18 : 10;
  let offsetX = 0;

  if (b.state === 'DEAD') {
    frame = sprites.bossDead[0] ?? sprites.bossStagger[0];
  } else if (b.state === 'STAGGERED') {
    frame = sprites.bossStagger[0] ?? sprites.bossIdle[0];
    glowColor = '#fbbf24';
    glowBlur = 16;
  } else if (b.state === 'WINDUP') {
    const dur = Math.max(0.2, b.windupDuration ?? 0.8);
    const prog = Math.max(0, Math.min(1, 1 - b.stateTimer / dur));
    if (b.attackKind === 'delayed_slam' && sprites.bossDelayedSlam.length >= 6) {
      // Feint/Delayed slam: lift -> LONG trembling hold overhead -> fake dip twitch!
      if (b.feintStage === 2) {
        frame = sprites.bossDelayedSlam[3]; // subtle fake dip right before snap drop!
        offsetX = Math.sin(b.time * 48) * 2.5;
        glowColor = '#fef08a';
        glowBlur = 22;
      } else if (prog > 0.3) {
        frame = sprites.bossDelayedSlam[2]; // trembling high overhead hold
        offsetX = Math.sin(b.time * 32) * 1.4;
      } else {
        frame = sprites.bossDelayedSlam[1];
      }
    } else if (b.attackKind === 'feint_lunge' && sprites.bossSpinCombo.length >= 4) {
      frame = b.feintStage === 1 ? sprites.bossSpinCombo[0] : sprites.bossDashWindup[0] ?? sprites.bossSpinCombo[0];
      if (b.feintStage === 1) offsetX = -b.facing * 4;
    } else if (b.attackKind === 'spin_combo' && sprites.bossSpinCombo.length >= 4) {
      frame = sprites.bossSpinCombo[0];
    } else if (b.attackKind === 'jump_slam') {
      frame = sprites.bossDashWindup[0] ?? sprites.bossHeavySlash[0];
    } else if (b.attackKind === 'ember_burst') {
      frame = sprites.bossRoar[Math.floor(b.time * 5) % Math.max(1, sprites.bossRoar.length)] ?? sprites.bossIdle[0];
      glowColor = '#f97316';
      glowBlur = 24;
    } else if (b.attackKind === 'heavy_slash') {
      frame = prog < 0.48 ? sprites.bossHeavySlash[0] : sprites.bossHeavySlash[1];
    } else {
      frame = sprites.bossHeavySlash[0] ?? sprites.bossWalk[0];
    }
  } else if (b.state === 'ATTACK') {
    if (b.attackKind === 'delayed_slam' && sprites.bossDelayedSlam.length >= 6) {
      frame = b.stateTimer > 0.16 ? sprites.bossDelayedSlam[4] : sprites.bossDelayedSlam[5];
      glowColor = '#fb923c';
      glowBlur = 24;
    } else if (b.attackKind === 'feint_lunge' && sprites.bossSpinCombo.length >= 4) {
      frame = b.stateTimer > 0.16 ? sprites.bossSpinCombo[1] : sprites.bossSpinCombo[2];
      glowColor = '#fb923c';
      glowBlur = 20;
    } else if (b.attackKind === 'spin_combo' && sprites.bossSpinCombo.length >= 4) {
      frame = b.stateTimer > 0.16 ? sprites.bossSpinCombo[2] : sprites.bossSpinCombo[3];
      glowColor = '#fdba74';
      glowBlur = 22;
    } else if (b.attackKind === 'jump_slam') {
      frame = b.stateTimer > 0.25 ? sprites.bossLunge[0] : (sprites.bossDelayedSlam[5] ?? sprites.bossHeavySlash[3]);
      glowColor = '#fb923c';
      glowBlur = 22;
    } else if (b.attackKind === 'ember_burst') {
      frame = sprites.bossRoar[sprites.bossRoar.length - 1] ?? sprites.bossUppercut[0];
      glowColor = '#fef08a';
      glowBlur = 24;
    } else if (b.attackKind === 'sweep_2') {
      frame = sprites.bossUppercut[0] ?? sprites.bossHeavySlash[2];
    } else {
      frame = b.stateTimer > 0.18 ? sprites.bossHeavySlash[2] : sprites.bossHeavySlash[3];
      glowColor = '#fb923c';
      glowBlur = 20;
    }
  } else if (b.state === 'RECOVER') {
    if (b.attackKind === 'delayed_slam' && sprites.bossDelayedSlam[5]) {
      frame = sprites.bossDelayedSlam[5];
    } else {
      frame = sprites.bossHeavySlash[4] ?? sprites.bossHeavySlash[3] ?? sprites.bossIdle[0];
    }
  } else if (Math.abs(b.vx) > 16 && sprites.bossWalk.length > 0) {
    // Slow, monumental heavy plate stalk using expanded multi-frame stride cycle
    const idx = Math.floor(b.time * 4.2) % sprites.bossWalk.length;
    frame = sprites.bossWalk[idx];
  } else if (sprites.bossIdle.length > 0) {
    const idx = Math.floor(b.time * 1.35) % sprites.bossIdle.length;
    frame = sprites.bossIdle[idx];
  }

  drawSpriteFrame(ctx, frame, b.x + offsetX, b.y, {
    facing: b.facing,
    unitScale,
    flash: b.flash,
    shadowW: 58,
    glowColor,
    glowBlur,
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

  drawSpriteFrame(ctx, frame, x, y, {
    facing,
    unitScale,
    rotation: rot,
    flash,
    shadowW: 26,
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

  drawSpriteFrame(ctx, frame, x, y, {
    facing,
    unitScale,
    rotation: rot,
    flash,
    shadowW: 25,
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

  drawSpriteFrame(ctx, frame, x, y, {
    facing,
    unitScale,
    rotation: rot,
    flash,
    shadowW: 28,
    glowColor,
    glowBlur,
  });
}
