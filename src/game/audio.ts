/**
 * High-realism physical Foley Web Audio engine for «Пепельный мост».
 * - Dry, tactile close-mic Foley for footsteps, armor, swings, wood, ceramic,
 *   crossbow strings, and impacts (NO muddy wash or cartoon synth beeps).
 * - Spacious damped cathedral convolution reserved for bronze bells, parries,
 *   boss slams, and solemn death/victory tolls.
 * - Quiet cold high-bridge wind only (zero bonfire hiss/crackling loop).
 */

import type { WeaponId } from './types';
import { CathedralMusicEngine, type MusicMood } from './music';

export type { MusicMood };

class SoundEngine {
  private ctx: AudioContext | null = null;
  private noiseBuffer: AudioBuffer | null = null;
  private pinkBuffer: AudioBuffer | null = null;
  private brownBuffer: AudioBuffer | null = null;
  private reverbSend: GainNode | null = null;
  private windGain: GainNode | null = null;
  private masterGain: GainNode | null = null;
  private music = new CathedralMusicEngine();
  private muted = false;
  private ambienceStarted = false;
  private stepParity = 0;

  public getMusicVolume(): number {
    return this.music.getVolume();
  }

  public setMusicVolume(v: number): void {
    this.music.setVolume(v);
  }

  public setMusicMood(mood: MusicMood): void {
    this.music.setMood(mood);
  }

  public isMuted(): boolean {
    return this.muted;
  }

  public setMuted(m: boolean): void {
    this.muted = m;
    if (!this.ctx) return;
    if (this.masterGain) {
      this.masterGain.gain.setTargetAtTime(m ? 0 : 0.94, this.ctx.currentTime, 0.04);
    }
    if (this.windGain) {
      this.windGain.gain.setTargetAtTime(m ? 0 : 0.026, this.ctx.currentTime, 0.15);
    }
  }

  public toggleMute(): boolean {
    this.setMuted(!this.muted);
    return this.muted;
  }

  public unlock(): void {
    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return;
      this.ctx = new AudioCtx();
      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.value = this.muted ? 0 : 0.94;

      // Gentle master glue limiter prevents clipping during heavy boss clashes
      const comp = this.ctx.createDynamicsCompressor();
      comp.threshold.value = -11;
      comp.knee.value = 12;
      comp.ratio.value = 5;
      comp.attack.value = 0.003;
      comp.release.value = 0.15;

      this.masterGain.connect(comp);
      comp.connect(this.ctx.destination);

      this.createNoiseBuffers();
      this.createCathedralReverb();
    }
    if (this.ctx.state === 'suspended') {
      void this.ctx.resume();
    }
    if (!this.ambienceStarted && this.ctx) {
      this.startAmbience();
    }
    if (this.ctx && this.masterGain) {
      this.music.start({ ctx: this.ctx, master: this.masterGain, reverb: this.reverbSend });
    }
  }

  private createNoiseBuffers(): void {
    if (!this.ctx) return;
    const sr = this.ctx.sampleRate;
    const len = sr * 3;

    // White noise: razor edges, steel grit, ceramic sparks
    const white = this.ctx.createBuffer(1, len, sr);
    const wd = white.getChannelData(0);
    for (let i = 0; i < len; i++) {
      wd[i] = Math.random() * 2 - 1;
    }
    this.noiseBuffer = white;

    // Pink noise: cloth, leather, stone grit, air shear, oak splinters
    const pink = this.ctx.createBuffer(1, len, sr);
    const pd = pink.getChannelData(0);
    let b0 = 0, b1 = 0, b2 = 0, b3 = 0, b4 = 0, b5 = 0, b6 = 0;
    for (let i = 0; i < len; i++) {
      const w = Math.random() * 2 - 1;
      b0 = 0.99886 * b0 + w * 0.0555179;
      b1 = 0.99332 * b1 + w * 0.0750759;
      b2 = 0.96900 * b2 + w * 0.1538520;
      b3 = 0.86650 * b3 + w * 0.3104856;
      b4 = 0.55000 * b4 + w * 0.5329522;
      b5 = -0.7616 * b5 - w * 0.0168980;
      pd[i] = (b0 + b1 + b2 + b3 + b4 + b5 + b6 + w * 0.5362) * 0.072;
      b6 = w * 0.115926;
    }
    this.pinkBuffer = pink;

    // Brown noise: heavy stone rumble, deep fire body, subterranean gate drag
    const brown = this.ctx.createBuffer(1, len, sr);
    const brd = brown.getChannelData(0);
    let last = 0;
    for (let i = 0; i < len; i++) {
      const w = Math.random() * 2 - 1;
      last = (last + 0.024 * w) / 1.024;
      brd[i] = last * 3.1;
    }
    this.brownBuffer = brown;
  }

  /** Realistic stone hall impulse response with discrete early reflections and dark tail */
  private createCathedralReverb(): void {
    if (!this.ctx || !this.masterGain) return;
    const sr = this.ctx.sampleRate;
    const duration = 1.65;
    const len = Math.floor(sr * duration);
    const ir = this.ctx.createBuffer(2, len, sr);

    const earlyMs = [14, 29, 47, 73, 108, 152];
    for (let ch = 0; ch < 2; ch++) {
      const d = ir.getChannelData(ch);
      let lp = 0;
      for (let i = 0; i < len; i++) {
        const t = i / len;
        const env = Math.pow(1 - t, 3.4) * 0.42;
        const raw = (Math.random() * 2 - 1) * env;
        const damp = 0.62 + t * 0.28; // progressively warmer/darker stone tail
        lp = lp * damp + raw * (1 - damp);
        d[i] = lp;
      }
      // Subtle early stone-wall slaps
      for (let e = 0; e < earlyMs.length; e++) {
        const idx = Math.floor(((earlyMs[e] + ch * 5) / 1000) * sr);
        if (idx < len) d[idx] += (0.28 - e * 0.036) * (ch === 0 ? 1 : -1);
      }
    }

    const convolver = this.ctx.createConvolver();
    convolver.buffer = ir;

    const send = this.ctx.createGain();
    send.gain.value = 0.34;

    const hpf = this.ctx.createBiquadFilter();
    hpf.type = 'highpass';
    hpf.frequency.value = 210;

    const lpf = this.ctx.createBiquadFilter();
    lpf.type = 'lowpass';
    lpf.frequency.value = 4400;

    const wet = this.ctx.createGain();
    wet.gain.value = 0.42;

    send.connect(hpf);
    hpf.connect(lpf);
    lpf.connect(convolver);
    convolver.connect(wet);
    wet.connect(this.masterGain);

    this.reverbSend = send;
  }

  private route(node: AudioNode, reverbAmount = 0.16): void {
    if (!this.ctx || !this.masterGain) return;
    node.connect(this.masterGain);
    if (this.reverbSend && reverbAmount > 0) {
      const s = this.ctx.createGain();
      s.gain.value = reverbAmount;
      node.connect(s);
      s.connect(this.reverbSend);
    }
  }

  private noise(opts: {
    source?: 'white' | 'pink' | 'brown';
    type: BiquadFilterType;
    freq: number;
    freqPeak?: number;
    freqEnd?: number;
    q?: number;
    gain: number;
    attack?: number;
    dur: number;
    delay?: number;
    reverb?: number;
  }): void {
    if (!this.ctx) return;
    const buf =
      opts.source === 'brown'
        ? this.brownBuffer
        : opts.source === 'pink'
          ? this.pinkBuffer
          : this.noiseBuffer;
    if (!buf) return;

    const t = this.ctx.currentTime + (opts.delay ?? 0);
    const src = this.ctx.createBufferSource();
    src.buffer = buf;

    const filt = this.ctx.createBiquadFilter();
    filt.type = opts.type;
    filt.frequency.setValueAtTime(Math.max(25, opts.freq), t);
    if (opts.freqPeak !== undefined) {
      filt.frequency.exponentialRampToValueAtTime(
        Math.max(25, opts.freqPeak),
        t + opts.dur * 0.42,
      );
      if (opts.freqEnd !== undefined) {
        filt.frequency.exponentialRampToValueAtTime(Math.max(25, opts.freqEnd), t + opts.dur);
      }
    } else if (opts.freqEnd !== undefined) {
      filt.frequency.exponentialRampToValueAtTime(Math.max(25, opts.freqEnd), t + opts.dur);
    }
    if (opts.q !== undefined) filt.Q.value = opts.q;

    const g = this.ctx.createGain();
    const atk = Math.max(0.001, opts.attack ?? 0.002);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(opts.gain, t + atk);
    g.gain.exponentialRampToValueAtTime(0.0001, t + Math.max(atk + 0.005, opts.dur));

    src.connect(filt);
    filt.connect(g);
    this.route(g, opts.reverb ?? 0.14);

    const offset = Math.random() * Math.max(0.1, buf.duration - opts.dur - 0.15);
    src.start(t, offset, opts.dur + 0.05);
  }

  private tone(opts: {
    type?: OscillatorType;
    freq: number;
    freqEnd?: number;
    gain: number;
    attack?: number;
    dur: number;
    delay?: number;
    reverb?: number;
  }): void {
    if (!this.ctx) return;
    const t = this.ctx.currentTime + (opts.delay ?? 0);
    const osc = this.ctx.createOscillator();
    osc.type = opts.type ?? 'sine';
    osc.frequency.setValueAtTime(Math.max(20, opts.freq), t);
    if (opts.freqEnd !== undefined) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(20, opts.freqEnd), t + opts.dur);
    }
    const g = this.ctx.createGain();
    const atk = Math.max(0.001, opts.attack ?? 0.002);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(opts.gain, t + atk);
    g.gain.exponentialRampToValueAtTime(0.0001, t + Math.max(atk + 0.004, opts.dur));
    osc.connect(g);
    this.route(g, opts.reverb ?? 0.16);
    osc.start(t);
    osc.stop(t + opts.dur + 0.04);
  }

  /** Modal steel/iron plate or cast-bronze bell resonator */
  private modalRing(opts: {
    baseFreq: number;
    partials: Array<{ r: number; a: number; d: number }>;
    gain: number;
    delay?: number;
    reverb?: number;
    strikeClick?: number;
    q?: number;
  }): void {
    if (!this.ctx) return;
    const t = this.ctx.currentTime + (opts.delay ?? 0);
    if (opts.strikeClick && opts.strikeClick > 0 && this.noiseBuffer) {
      this.noise({
        source: 'white',
        type: 'bandpass',
        freq: Math.min(6000, opts.baseFreq * 3.1),
        q: 1.2,
        gain: opts.strikeClick,
        attack: 0.001,
        dur: 0.018,
        delay: opts.delay ?? 0,
        reverb: (opts.reverb ?? 0.35) * 0.6,
      });
    }
    for (const p of opts.partials) {
      const f = opts.baseFreq * p.r * (0.994 + Math.random() * 0.012);
      if (f > 9000 || f < 24) continue;
      this.tone({
        type: 'sine',
        freq: f,
        freqEnd: f * 0.996,
        gain: opts.gain * p.a,
        attack: 0.002,
        dur: p.d,
        delay: opts.delay ?? 0,
        reverb: opts.reverb ?? 0.36,
      });
    }
  }

  private bodyThump(startF: number, endF: number, gain: number, dur: number, delay = 0, reverb = 0.18): void {
    this.tone({ type: 'sine', freq: startF, freqEnd: endF, gain, attack: 0.002, dur, delay, reverb });
  }

  /** Sharp dry ceramic/bone tap using narrow-band impulse only (zero metallic ring) */
  private ceramicTap(freq: number, gain: number, delay = 0, dur = 0.048): void {
    this.noise({
      source: 'white',
      type: 'bandpass',
      freq,
      freqEnd: freq * 0.92,
      q: 8.5,
      gain,
      attack: 0.001,
      dur,
      delay,
      reverb: 0.24,
    });
  }

  private startAmbience(): void {
    if (!this.ctx || !this.pinkBuffer || !this.masterGain) return;
    this.ambienceStarted = true;

    const windSrc = this.ctx.createBufferSource();
    windSrc.buffer = this.pinkBuffer;
    windSrc.loop = true;

    const windFilter = this.ctx.createBiquadFilter();
    windFilter.type = 'bandpass';
    windFilter.frequency.value = 175;
    windFilter.Q.value = 1.6;

    const windLfo = this.ctx.createOscillator();
    const lfoGain = this.ctx.createGain();
    windLfo.frequency.value = 0.09;
    lfoGain.gain.value = 60;
    windLfo.connect(lfoGain);
    lfoGain.connect(windFilter.frequency);
    windLfo.start();

    const wg = this.ctx.createGain();
    wg.gain.value = this.muted ? 0 : 0.026;
    windSrc.connect(windFilter);
    windFilter.connect(wg);
    wg.connect(this.masterGain);
    windSrc.start();
    this.windGain = wg;
  }

  public updateBonfireProximity(_intensity: number): void {
    // Intentionally silent
  }

  public vibrate(pattern: number | number[]): void {
    try {
      if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
        navigator.vibrate(pattern);
      }
    } catch {
      // Unsupported
    }
  }

  /** Alternating iron-shod greaves striking cold stone flagstones */
  public playFootstep(): void {
    if (!this.ctx || this.muted) return;
    this.stepParity = 1 - this.stepParity;
    const side = this.stepParity === 0 ? 0.94 : 1.07;
    // Heavy heel tap on solid stone
    this.bodyThump(92 * side, 40, 0.085, 0.068, 0, 0.14);
    // Dry grit & sole scrape
    this.noise({
      source: 'pink',
      type: 'bandpass',
      freq: 640 * side,
      freqEnd: 320,
      q: 1.0,
      gain: 0.11,
      attack: 0.002,
      dur: 0.065,
      reverb: 0.15,
    });
    // Tiny gravel crunch
    this.noise({
      source: 'white',
      type: 'highpass',
      freq: 2800 * side,
      gain: 0.022,
      attack: 0.003,
      dur: 0.036,
      delay: 0.008,
      reverb: 0.1,
    });
    // Subtle plate-armor joint tick
    this.noise({
      source: 'white',
      type: 'bandpass',
      freq: 4100 * side,
      q: 4.5,
      gain: 0.014,
      dur: 0.032,
      delay: 0.02,
      reverb: 0.1,
    });
  }

  /** Heavy boss iron sabaton footstep echoing across cathedral slabs */
  public playBossStep(): void {
    if (!this.ctx || this.muted) return;
    this.bodyThump(68, 26, 0.24, 0.22, 0, 0.42);
    this.noise({
      source: 'brown',
      type: 'lowpass',
      freq: 260,
      freqEnd: 70,
      gain: 0.22,
      attack: 0.004,
      dur: 0.2,
      reverb: 0.35,
    });
    this.noise({
      source: 'white',
      type: 'bandpass',
      freq: 1850,
      q: 2.2,
      gain: 0.035,
      dur: 0.09,
      delay: 0.018,
      reverb: 0.28,
    });
  }

  public playLand(heavy = false): void {
    if (!this.ctx || this.muted) return;
    // Double boot stomp on stone
    this.bodyThump(heavy ? 102 : 112, 28, heavy ? 0.34 : 0.16, heavy ? 0.24 : 0.12, 0, heavy ? 0.34 : 0.18);
    this.noise({
      source: 'pink',
      type: 'lowpass',
      freq: heavy ? 720 : 540,
      freqEnd: 140,
      gain: heavy ? 0.28 : 0.14,
      attack: 0.002,
      dur: heavy ? 0.18 : 0.095,
      reverb: heavy ? 0.26 : 0.15,
    });
    if (heavy) {
      // Secondary settling boot & plate-armor rattle
      this.noise({
        source: 'pink',
        type: 'bandpass',
        freq: 1200,
        q: 1.5,
        gain: 0.075,
        dur: 0.085,
        delay: 0.03,
        reverb: 0.2,
      });
      this.modalRing({
        baseFreq: 690,
        partials: [
          { r: 1.0, a: 0.45, d: 0.12 },
          { r: 1.53, a: 0.3, d: 0.09 },
        ],
        gain: 0.055,
        delay: 0.024,
        reverb: 0.24,
      });
      this.vibrate(22);
    }
  }

  public playJump(): void {
    if (!this.ctx || this.muted) return;
    // Grounded leather push-off + heavy cloak snap
    this.bodyThump(96, 48, 0.095, 0.085, 0, 0.12);
    this.noise({
      source: 'pink',
      type: 'bandpass',
      freq: 360,
      freqPeak: 620,
      freqEnd: 240,
      q: 0.9,
      gain: 0.13,
      attack: 0.015,
      dur: 0.16,
      reverb: 0.14,
    });
    this.noise({
      source: 'white',
      type: 'highpass',
      freq: 2600,
      gain: 0.018,
      dur: 0.06,
      reverb: 0.1,
    });
  }

  public playRoll(): void {
    if (!this.ctx || this.muted) return;
    // Heavy leather & wool cloak tumble across cold stone
    this.noise({
      source: 'pink',
      type: 'bandpass',
      freq: 260,
      freqPeak: 580,
      freqEnd: 170,
      q: 0.85,
      gain: 0.21,
      attack: 0.035,
      dur: 0.42,
      reverb: 0.18,
    });
    // Shoulder hit & knee recovery thuds
    this.bodyThump(86, 36, 0.13, 0.12, 0.09, 0.14);
    this.bodyThump(94, 42, 0.09, 0.09, 0.34, 0.12);
    // Muted chainmail slide
    this.noise({
      source: 'white',
      type: 'bandpass',
      freq: 3150,
      q: 2.0,
      gain: 0.025,
      attack: 0.04,
      dur: 0.26,
      delay: 0.06,
      reverb: 0.12,
    });
  }

  /** Realistic Doppler air-shearing swoosh scaled to weapon weight */
  public playSwing(heavy = false, weaponId?: WeaponId): void {
    if (!this.ctx || this.muted) return;
    const isClaymore = weaponId === 'warden_claymore';
    const isHalberd = weaponId === 'belfry_halberd';
    const weight = heavy ? 1.38 : isClaymore ? 1.24 : isHalberd ? 1.12 : 1.0;
    const dur = Math.min(0.48, 0.22 * weight);
    const startF = isClaymore ? 260 : isHalberd ? 460 : 380;
    const peakF = heavy ? 680 : isClaymore ? 840 : isHalberd ? 1280 : 1120;
    const endF = heavy ? 120 : 195;

    // Dense air body cut by heavy steel
    this.noise({
      source: 'pink',
      type: 'bandpass',
      freq: startF,
      freqPeak: peakF,
      freqEnd: endF,
      q: heavy ? 1.1 : 1.45,
      gain: heavy ? 0.36 : 0.24,
      attack: dur * 0.28,
      dur,
      reverb: heavy ? 0.28 : 0.16,
    });
    // Crisp honed edge hiss
    this.noise({
      source: 'white',
      type: 'bandpass',
      freq: peakF * 1.6,
      freqEnd: peakF * 0.45,
      q: 2.6,
      gain: heavy ? 0.065 : 0.055,
      attack: dur * 0.22,
      dur: dur * 0.78,
      delay: dur * 0.08,
      reverb: 0.16,
    });
    if (heavy || isClaymore) {
      this.noise({
        source: 'brown',
        type: 'lowpass',
        freq: 220,
        freqEnd: 80,
        gain: 0.2,
        attack: dur * 0.3,
        dur: dur * 0.9,
        reverb: 0.22,
      });
    }
  }

  /** Dry, heavy blade-on-flesh-and-iron impact (punchy presence, zero muddy wash) */
  public playHit(heavy = false): void {
    if (!this.ctx || this.muted) return;
    // Dense kinetic body thump
    this.bodyThump(heavy ? 128 : 158, 28, heavy ? 0.46 : 0.3, heavy ? 0.22 : 0.13, 0, heavy ? 0.26 : 0.16);
    // Wet leather / impact slap
    this.noise({
      source: 'pink',
      type: 'lowpass',
      freq: heavy ? 1100 : 1450,
      freqEnd: 220,
      gain: heavy ? 0.3 : 0.2,
      attack: 0.001,
      dur: heavy ? 0.14 : 0.085,
      reverb: 0.16,
    });
    // Razor steel bite transient
    this.noise({
      source: 'white',
      type: 'bandpass',
      freq: heavy ? 2250 : 2850,
      q: 1.2,
      gain: heavy ? 0.22 : 0.16,
      attack: 0.001,
      dur: heavy ? 0.055 : 0.036,
      reverb: 0.2,
    });
    // Tight tempered-iron armor ping
    this.modalRing({
      baseFreq: heavy ? 390 : 560,
      partials: [
        { r: 1.0, a: 0.52, d: heavy ? 0.26 : 0.16 },
        { r: 1.49, a: 0.36, d: heavy ? 0.2 : 0.12 },
        { r: 2.31, a: 0.2, d: heavy ? 0.14 : 0.08 },
      ],
      gain: heavy ? 0.16 : 0.1,
      reverb: heavy ? 0.36 : 0.24,
    });
    this.vibrate(heavy ? 38 : 20);
  }

  /** Colossal flaming greatsword crash onto stone flagstones */
  public playBossSlam(): void {
    if (!this.ctx || this.muted) return;
    this.bodyThump(86, 22, 0.56, 0.52, 0, 0.62);
    this.noise({
      source: 'brown',
      type: 'lowpass',
      freq: 420,
      freqEnd: 70,
      gain: 0.42,
      attack: 0.003,
      dur: 0.46,
      reverb: 0.52,
    });
    // Cracking flagstones & rock scatter
    this.noise({
      source: 'pink',
      type: 'bandpass',
      freq: 1450,
      freqEnd: 380,
      q: 1.1,
      gain: 0.24,
      attack: 0.002,
      dur: 0.28,
      delay: 0.02,
      reverb: 0.38,
    });
    [0.05, 0.11, 0.18].forEach((d, idx) => {
      this.ceramicTap(1150 + idx * 380, 0.07 - idx * 0.015, d, 0.055);
    });
    // Low molten iron ring
    this.modalRing({
      baseFreq: 196,
      partials: [
        { r: 1.0, a: 0.6, d: 0.62 },
        { r: 1.44, a: 0.38, d: 0.48 },
        { r: 2.18, a: 0.22, d: 0.32 },
      ],
      gain: 0.16,
      reverb: 0.56,
    });
    this.vibrate([48, 22, 65]);
  }

  /** Raspy guttural cinder-hound growl & jaw snap */
  public playHoundGrowl(): void {
    if (!this.ctx || this.muted) return;
    // Guttural low sawtooth rumble modulated by rough pink noise breath
    this.tone({
      type: 'sawtooth',
      freq: 92,
      freqEnd: 64,
      gain: 0.06,
      attack: 0.03,
      dur: 0.24,
      reverb: 0.18,
    });
    this.noise({
      source: 'pink',
      type: 'bandpass',
      freq: 420,
      freqPeak: 780,
      freqEnd: 290,
      q: 2.4,
      gain: 0.18,
      attack: 0.02,
      dur: 0.26,
      reverb: 0.2,
    });
  }

  public playPlayerHurt(): void {
    if (!this.ctx || this.muted) return;
    // Heavy dull dent into player iron cuirass
    this.bodyThump(112, 26, 0.48, 0.26, 0, 0.28);
    this.noise({
      source: 'pink',
      type: 'bandpass',
      freq: 480,
      freqEnd: 150,
      q: 0.85,
      gain: 0.28,
      attack: 0.002,
      dur: 0.18,
      reverb: 0.22,
    });
    this.modalRing({
      baseFreq: 298,
      partials: [
        { r: 1.0, a: 0.55, d: 0.24 },
        { r: 1.42, a: 0.35, d: 0.18 },
        { r: 2.24, a: 0.18, d: 0.11 },
      ],
      gain: 0.14,
      reverb: 0.32,
      strikeClick: 0.18,
    });
    this.vibrate(68);
  }

  public playBlock(guardBreak = false): void {
    if (!this.ctx || this.muted) return;
    this.bodyThump(guardBreak ? 118 : 162, 32, guardBreak ? 0.42 : 0.24, guardBreak ? 0.28 : 0.12, 0, 0.28);
    this.modalRing({
      baseFreq: guardBreak ? 285 : 495,
      partials: guardBreak
        ? [
            { r: 1.0, a: 0.72, d: 0.56 },
            { r: 1.38, a: 0.52, d: 0.44 },
            { r: 2.09, a: 0.35, d: 0.3 },
            { r: 3.12, a: 0.18, d: 0.2 },
          ]
        : [
            { r: 1.0, a: 0.65, d: 0.24 },
            { r: 1.56, a: 0.4, d: 0.16 },
            { r: 2.41, a: 0.24, d: 0.11 },
          ],
      gain: guardBreak ? 0.2 : 0.15,
      reverb: guardBreak ? 0.58 : 0.34,
      strikeClick: guardBreak ? 0.3 : 0.22,
    });
    this.vibrate(guardBreak ? [48, 28, 72] : 24);
  }

  /** Authentic Dark Souls iron-shield deflection ring */
  public playParrySuccess(): void {
    if (!this.ctx || this.muted) return;
    // Razor steel scrape clash
    this.noise({
      source: 'white',
      type: 'highpass',
      freq: 2400,
      gain: 0.34,
      attack: 0.001,
      dur: 0.075,
      reverb: 0.5,
    });
    // Heavy shield chest punch
    this.bodyThump(130, 32, 0.44, 0.38, 0, 0.45);
    // Clean ringing tempered-steel harmonic overtones
    this.modalRing({
      baseFreq: 386,
      partials: [
        { r: 1.0, a: 0.85, d: 0.95 },
        { r: 1.88, a: 0.55, d: 0.74 },
        { r: 2.92, a: 0.36, d: 0.52 },
        { r: 4.14, a: 0.2, d: 0.34 },
      ],
      gain: 0.24,
      reverb: 0.72,
      strikeClick: 0.26,
    });
    this.vibrate([38, 20, 72]);
  }

  public playParryRaise(): void {
    if (!this.ctx || this.muted) return;
    // Tight leather grip shift + buckler edge brush
    this.noise({
      source: 'pink',
      type: 'bandpass',
      freq: 1800,
      freqEnd: 2900,
      q: 1.8,
      gain: 0.09,
      attack: 0.008,
      dur: 0.075,
      reverb: 0.14,
    });
    this.modalRing({
      baseFreq: 1180,
      partials: [
        { r: 1.0, a: 0.42, d: 0.09 },
        { r: 1.48, a: 0.24, d: 0.06 },
      ],
      gain: 0.045,
      reverb: 0.18,
    });
  }

  public playRiposteCrit(): void {
    if (!this.ctx || this.muted) return;
    this.bodyThump(116, 22, 0.56, 0.58, 0, 0.58);
    this.noise({
      source: 'pink',
      type: 'lowpass',
      freq: 1550,
      freqEnd: 160,
      gain: 0.38,
      attack: 0.002,
      dur: 0.34,
      reverb: 0.42,
    });
    this.modalRing({
      baseFreq: 310,
      partials: [
        { r: 1.0, a: 0.8, d: 0.82 },
        { r: 1.47, a: 0.52, d: 0.64 },
        { r: 2.04, a: 0.35, d: 0.48 },
        { r: 2.98, a: 0.2, d: 0.32 },
      ],
      gain: 0.24,
      reverb: 0.66,
      strikeClick: 0.32,
    });
    // Secondary steel extraction scrape
    this.noise({
      source: 'white',
      type: 'bandpass',
      freq: 2600,
      freqEnd: 1100,
      q: 2.8,
      gain: 0.14,
      attack: 0.015,
      dur: 0.24,
      delay: 0.11,
      reverb: 0.46,
    });
    this.vibrate([56, 24, 96]);
  }

  public playBossStagger(): void {
    if (!this.ctx || this.muted) return;
    this.bodyThump(86, 20, 0.54, 0.72, 0, 0.68);
    this.noise({
      source: 'brown',
      type: 'lowpass',
      freq: 520,
      freqEnd: 85,
      gain: 0.36,
      dur: 0.62,
      reverb: 0.62,
    });
    this.modalRing({
      baseFreq: 210,
      partials: [
        { r: 1.0, a: 0.75, d: 0.88 },
        { r: 1.38, a: 0.5, d: 0.68 },
        { r: 1.98, a: 0.32, d: 0.5 },
        { r: 2.82, a: 0.18, d: 0.35 },
      ],
      gain: 0.21,
      reverb: 0.72,
      strikeClick: 0.24,
    });
    this.vibrate([45, 25, 45, 25, 92]);
  }

  /** Realistic wooden cork pop -> liquid draught -> restrained golden shimmer */
  public playEstus(): void {
    if (!this.ctx || this.muted) return;
    // Tiny cork pop
    this.bodyThump(340, 620, 0.08, 0.04, 0, 0.12);
    // Soft liquid swallows
    [0.08, 0.21, 0.34].forEach((d, i) => {
      this.noise({
        source: 'pink',
        type: 'bandpass',
        freq: 620 - i * 45,
        freqEnd: 340,
        q: 2.8,
        gain: 0.11,
        attack: 0.02,
        dur: 0.11,
        delay: d,
        reverb: 0.18,
      });
    });
    // Subtle warm glass chime
    this.modalRing({
      baseFreq: 1046,
      partials: [
        { r: 1.0, a: 0.48, d: 0.55 },
        { r: 1.5, a: 0.26, d: 0.42 },
      ],
      gain: 0.055,
      delay: 0.14,
      reverb: 0.48,
    });
  }

  /** Deep rushing air intake -> crackling coal ignition (no sci-fi laser) */
  public playSpellCast(): void {
    if (!this.ctx || this.muted) return;
    this.noise({
      source: 'pink',
      type: 'bandpass',
      freq: 220,
      freqPeak: 1120,
      freqEnd: 320,
      q: 0.9,
      gain: 0.28,
      attack: 0.06,
      dur: 0.4,
      reverb: 0.38,
    });
    this.noise({
      source: 'brown',
      type: 'lowpass',
      freq: 360,
      freqEnd: 95,
      gain: 0.24,
      attack: 0.04,
      dur: 0.46,
      reverb: 0.32,
    });
    // Micro ember pops
    [0.05, 0.11, 0.19].forEach((d, i) => {
      this.ceramicTap(1950 + i * 520, 0.05, d, 0.024);
    });
    this.bodyThump(104, 38, 0.18, 0.24, 0.04, 0.32);
  }

  /** Authentic crossbow trigger sear -> braided bowstring twang -> whistling bolt zip */
  public playCrossbow(): void {
    if (!this.ctx || this.muted) return;
    // 1. Crisp wooden latch / trigger click
    this.noise({
      source: 'white',
      type: 'bandpass',
      freq: 2200,
      q: 2.2,
      gain: 0.16,
      attack: 0.001,
      dur: 0.022,
      reverb: 0.12,
    });
    // 2. Hard oak stock knock
    this.bodyThump(195, 76, 0.22, 0.075, 0.005, 0.18);
    // 3. Taut plucked braided string twang (pitch-dropping harmonics)
    this.tone({
      type: 'triangle',
      freq: 178,
      freqEnd: 138,
      gain: 0.15,
      attack: 0.002,
      dur: 0.17,
      delay: 0.006,
      reverb: 0.24,
    });
    this.tone({
      type: 'sine',
      freq: 356,
      freqEnd: 274,
      gain: 0.075,
      attack: 0.002,
      dur: 0.13,
      delay: 0.006,
      reverb: 0.2,
    });
    // 4. Dry whipping bolt air zip
    this.noise({
      source: 'pink',
      type: 'bandpass',
      freq: 2450,
      freqEnd: 740,
      q: 1.6,
      gain: 0.22,
      attack: 0.008,
      dur: 0.13,
      delay: 0.012,
      reverb: 0.22,
    });
  }

  /** Solemn muffled ignition + cast-bronze cathedral bell */
  public playBonfireLit(): void {
    if (!this.ctx || this.muted) return;
    this.noise({
      source: 'pink',
      type: 'lowpass',
      freq: 820,
      freqEnd: 180,
      gain: 0.24,
      attack: 0.04,
      dur: 0.68,
      reverb: 0.48,
    });
    this.modalRing({
      baseFreq: 196,
      partials: [
        { r: 0.5, a: 0.45, d: 2.3 },
        { r: 1.0, a: 0.85, d: 2.1 },
        { r: 1.183, a: 0.62, d: 1.85 },
        { r: 1.506, a: 0.45, d: 1.5 },
        { r: 2.0, a: 0.32, d: 1.1 },
      ],
      gain: 0.16,
      reverb: 0.82,
      strikeClick: 0.14,
    });
    this.vibrate([32, 22, 58]);
  }

  /** Heavy iron ratchet clicks, dragging chains & stone portcullis drop */
  public playLever(): void {
    if (!this.ctx || this.muted) return;
    this.noise({
      source: 'brown',
      type: 'lowpass',
      freq: 310,
      freqEnd: 110,
      gain: 0.28,
      attack: 0.09,
      dur: 0.94,
      reverb: 0.45,
    });
    [0, 0.16, 0.33, 0.5, 0.68].forEach((delay, i) => {
      this.modalRing({
        baseFreq: 215 + (i % 2) * 48,
        partials: [
          { r: 1.0, a: 0.6, d: 0.18 },
          { r: 1.58, a: 0.36, d: 0.12 },
        ],
        gain: 0.11,
        delay,
        reverb: 0.36,
        strikeClick: 0.14,
      });
    });
    this.bodyThump(78, 24, 0.34, 0.34, 0.78, 0.58);
    this.vibrate([45, 30, 58]);
  }

  /** Deep mournful cast-bronze death toll */
  public playDeath(): void {
    if (!this.ctx || this.muted) return;
    this.bodyThump(68, 22, 0.42, 2.1, 0, 0.76);
    this.modalRing({
      baseFreq: 130.81,
      partials: [
        { r: 0.5, a: 0.55, d: 3.1 },
        { r: 1.0, a: 0.9, d: 2.8 },
        { r: 1.183, a: 0.64, d: 2.4 },
        { r: 1.506, a: 0.46, d: 1.9 },
        { r: 2.0, a: 0.3, d: 1.4 },
      ],
      gain: 0.19,
      reverb: 0.88,
      strikeClick: 0.12,
    });
    this.noise({
      source: 'brown',
      type: 'lowpass',
      freq: 260,
      freqEnd: 65,
      gain: 0.18,
      attack: 0.16,
      dur: 2.1,
      reverb: 0.68,
    });
    this.vibrate([120, 60, 180]);
  }

  /** Solemn iron cathedral bell ringing victory */
  public playVictory(): void {
    if (!this.ctx || this.muted) return;
    this.modalRing({
      baseFreq: 164.81,
      partials: [
        { r: 0.5, a: 0.52, d: 3.3 },
        { r: 1.0, a: 0.92, d: 3.0 },
        { r: 1.183, a: 0.65, d: 2.5 },
        { r: 1.506, a: 0.48, d: 2.0 },
        { r: 2.0, a: 0.32, d: 1.5 },
        { r: 2.756, a: 0.18, d: 1.05 },
      ],
      gain: 0.2,
      reverb: 0.88,
      strikeClick: 0.16,
    });
    this.modalRing({
      baseFreq: 246.94,
      partials: [
        { r: 1.0, a: 0.68, d: 2.4 },
        { r: 1.506, a: 0.42, d: 1.8 },
        { r: 2.0, a: 0.28, d: 1.3 },
      ],
      gain: 0.1,
      delay: 0.72,
      reverb: 0.86,
      strikeClick: 0.1,
    });
    this.vibrate([45, 28, 45, 28, 110]);
  }

  /** Dry splintering oak barrel / crate smash */
  public playWoodBreak(): void {
    if (!this.ctx || this.muted) return;
    this.bodyThump(126, 48, 0.26, 0.13, 0, 0.18);
    // Dry splinter snap burst
    this.noise({
      source: 'pink',
      type: 'bandpass',
      freq: 820,
      freqEnd: 290,
      q: 1.3,
      gain: 0.32,
      attack: 0.001,
      dur: 0.16,
      reverb: 0.22,
    });
    // Staggered hollow plank cracks & bouncing wood shards
    [0.025, 0.075, 0.13, 0.19].forEach((delay, idx) => {
      this.noise({
        source: 'pink',
        type: 'bandpass',
        freq: 1180 + idx * 290,
        q: 2.8,
        gain: 0.15 - idx * 0.026,
        attack: 0.001,
        dur: 0.055,
        delay,
        reverb: 0.16,
      });
    });
  }

  /** Crisp hollow funerary urn terracotta shatter (no metallic gong!) */
  public playCeramicBreak(): void {
    if (!this.ctx || this.muted) return;
    this.noise({
      source: 'white',
      type: 'highpass',
      freq: 2250,
      gain: 0.24,
      attack: 0.001,
      dur: 0.065,
      reverb: 0.26,
    });
    // Realistic bouncing terracotta shards
    [0, 0.032, 0.068, 0.11, 0.165, 0.23].forEach((delay, idx) => {
      const f = 1950 + ((idx * 537) % 1900);
      this.ceramicTap(f, 0.12 - idx * 0.015, delay, 0.042);
    });
  }

  /** Steel sword scraping stone slabs or striking sealed iron gate */
  public playStoneSpark(metalGate = false): void {
    if (!this.ctx || this.muted) return;
    this.noise({
      source: 'white',
      type: 'highpass',
      freq: metalGate ? 1900 : 2500,
      gain: metalGate ? 0.22 : 0.15,
      attack: 0.001,
      dur: metalGate ? 0.08 : 0.045,
      reverb: metalGate ? 0.34 : 0.18,
    });
    if (metalGate) {
      this.modalRing({
        baseFreq: 318,
        partials: [
          { r: 1.0, a: 0.65, d: 0.42 },
          { r: 1.48, a: 0.42, d: 0.3 },
          { r: 2.19, a: 0.24, d: 0.18 },
        ],
        gain: 0.14,
        reverb: 0.52,
      });
    } else {
      this.ceramicTap(1480, 0.09, 0.004, 0.045);
      this.ceramicTap(2140, 0.06, 0.03, 0.038);
    }
  }

  /** Deep distant bronze bell echoing when a labyrinth lever lifts Gate I or Gate II */
  public playGateBell(isCerulean = false): void {
    if (!this.ctx || this.muted) return;
    const base = isCerulean ? 220 : 164.81;
    this.bodyThump(base * 0.5, 30, 0.34, 1.35, 0.06, 0.78);
    this.modalRing({
      baseFreq: base,
      partials: [
        { r: 0.5, a: 0.48, d: 2.9 },
        { r: 1.0, a: 0.88, d: 2.7 },
        { r: 1.183, a: 0.6, d: 2.25 },
        { r: 1.506, a: 0.44, d: 1.85 },
        { r: 2.0, a: 0.28, d: 1.35 },
      ],
      gain: 0.19,
      delay: 0.08,
      reverb: 0.88,
      strikeClick: 0.14,
    });
    this.vibrate([38, 22, 65]);
  }
}

export const sound = new SoundEngine();
