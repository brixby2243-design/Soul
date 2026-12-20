/**
 * Realistic Dark Souls-inspired Foley Web Audio API engine.
 * - NO continuous bonfire hiss or crackling loop.
 * - Layered physical-style noise bursts + inharmonic modal steel resonators
 *   for authentic metal-on-armor strikes, stone greave steps, taut crossbow
 *   twang, heavy iron gate chains, glass Estus cork/draught, and solemn
 *   bronze cathedral bell tolls — zero cartoonish synth beeps.
 */

class SoundEngine {
  private ctx: AudioContext | null = null;
  private noiseBuffer: AudioBuffer | null = null;
  private pinkBuffer: AudioBuffer | null = null;
  private reverbSend: GainNode | null = null;
  private windGain: GainNode | null = null;
  private masterGain: GainNode | null = null;
  private muted = false;
  private ambienceStarted = false;

  public isMuted(): boolean {
    return this.muted;
  }

  public setMuted(m: boolean): void {
    this.muted = m;
    if (!this.ctx) return;
    if (this.masterGain) {
      this.masterGain.gain.setTargetAtTime(m ? 0 : 0.92, this.ctx.currentTime, 0.05);
    }
    if (this.windGain) {
      this.windGain.gain.setTargetAtTime(m ? 0 : 0.036, this.ctx.currentTime, 0.15);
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
      this.masterGain.gain.value = this.muted ? 0 : 0.92;
      // Subtle soft compressor keeps heavy metallic transients crisp without clipping
      const comp = this.ctx.createDynamicsCompressor();
      comp.threshold.value = -10;
      comp.knee.value = 14;
      comp.ratio.value = 4.5;
      comp.attack.value = 0.004;
      comp.release.value = 0.18;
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
  }

  private createNoiseBuffers(): void {
    if (!this.ctx) return;
    const sr = this.ctx.sampleRate;
    const len = sr * 2.5;

    // White noise for crisp metallic transients and blade edges
    const white = this.ctx.createBuffer(1, len, sr);
    const wd = white.getChannelData(0);
    for (let i = 0; i < len; i++) {
      wd[i] = Math.random() * 2 - 1;
    }
    this.noiseBuffer = white;

    // Pink-ish noise for heavy air movement, stone grit, cloth, and leather thuds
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
      pd[i] = (b0 + b1 + b2 + b3 + b4 + b5 + b6 + w * 0.5362) * 0.068;
      b6 = w * 0.115926;
    }
    this.pinkBuffer = pink;
  }

  /** Cold stone cathedral impulse response for grounded spatial decay */
  private createCathedralReverb(): void {
    if (!this.ctx || !this.masterGain) return;
    const sr = this.ctx.sampleRate;
    const duration = 1.9;
    const len = Math.floor(sr * duration);
    const ir = this.ctx.createBuffer(2, len, sr);
    for (let ch = 0; ch < 2; ch++) {
      const d = ir.getChannelData(ch);
      let lp = 0;
      for (let i = 0; i < len; i++) {
        const t = i / len;
        // Early discrete reflections + dark stone tail
        const env = Math.pow(1 - t, 3.1) * 0.5;
        const raw = (Math.random() * 2 - 1) * env;
        lp = lp * 0.68 + raw * 0.32;
        d[i] = lp;
      }
    }
    const convolver = this.ctx.createConvolver();
    convolver.buffer = ir;

    const send = this.ctx.createGain();
    send.gain.value = 0.36;

    const hpf = this.ctx.createBiquadFilter();
    hpf.type = 'highpass';
    hpf.frequency.value = 180;

    const wet = this.ctx.createGain();
    wet.gain.value = 0.44;

    send.connect(hpf);
    hpf.connect(convolver);
    convolver.connect(wet);
    wet.connect(this.masterGain);

    this.reverbSend = send;
  }

  private route(node: AudioNode, reverbAmount = 0.28): void {
    if (!this.ctx || !this.masterGain) return;
    node.connect(this.masterGain);
    if (this.reverbSend && reverbAmount > 0) {
      const s = this.ctx.createGain();
      s.gain.value = reverbAmount;
      node.connect(s);
      s.connect(this.reverbSend);
    }
  }

  /** Filtered noise burst helper for realistic Foley transients & bodies */
  private noiseBurst(opts: {
    pink?: boolean;
    freq: number;
    freqEnd?: number;
    type: BiquadFilterType;
    q?: number;
    gain: number;
    attack?: number;
    dur: number;
    delay?: number;
    reverb?: number;
  }): void {
    if (!this.ctx) return;
    const buf = opts.pink ? this.pinkBuffer : this.noiseBuffer;
    if (!buf) return;
    const t = this.ctx.currentTime + (opts.delay ?? 0);
    const src = this.ctx.createBufferSource();
    src.buffer = buf;

    const filt = this.ctx.createBiquadFilter();
    filt.type = opts.type;
    filt.frequency.setValueAtTime(opts.freq, t);
    if (opts.freqEnd !== undefined) {
      filt.frequency.exponentialRampToValueAtTime(Math.max(20, opts.freqEnd), t + opts.dur);
    }
    if (opts.q !== undefined) filt.Q.value = opts.q;

    const g = this.ctx.createGain();
    const atk = opts.attack ?? 0.002;
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(opts.gain, t + atk);
    g.gain.exponentialRampToValueAtTime(0.0001, t + opts.dur);

    src.connect(filt);
    filt.connect(g);
    this.route(g, opts.reverb ?? 0.24);

    const offset = Math.random() * Math.max(0.1, buf.duration - opts.dur - 0.1);
    src.start(t, offset, opts.dur + 0.04);
  }

  /** Inharmonic steel/iron modal resonator (excites narrow resonant filters with noise impulse) */
  private metalClang(opts: {
    baseFreq: number;
    ratios: number[];
    gain: number;
    dur: number;
    delay?: number;
    brightness?: number;
    reverb?: number;
  }): void {
    if (!this.ctx || !this.noiseBuffer) return;
    const t = this.ctx.currentTime + (opts.delay ?? 0);
    // Sharp white-noise strike exciter (~6ms) — produces realistic forged steel shimmer
    const exc = this.ctx.createBufferSource();
    exc.buffer = this.noiseBuffer;
    const excEnv = this.ctx.createGain();
    excEnv.gain.setValueAtTime(1.0, t);
    excEnv.gain.exponentialRampToValueAtTime(0.001, t + 0.012);
    exc.connect(excEnv);

    const bright = opts.brightness ?? 1;
    opts.ratios.forEach((ratio, i) => {
      if (!this.ctx) return;
      const f = opts.baseFreq * ratio * (0.985 + Math.random() * 0.03);
      if (f > 9500) return;
      const bp = this.ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.setValueAtTime(f, t);
      bp.Q.value = (18 + i * 9) * bright;

      const mg = this.ctx.createGain();
      const modeDur = opts.dur / (1 + i * 0.28);
      const amp = (opts.gain * 6.5) / (1 + i * 0.55);
      mg.gain.setValueAtTime(amp, t);
      mg.gain.exponentialRampToValueAtTime(0.0001, t + modeDur);

      excEnv.connect(bp);
      bp.connect(mg);
      this.route(mg, opts.reverb ?? 0.52);

      // Add a tiny damped FM/sine shimmer for thick plate resonance on low/mid partials
      if (i < 4) {
        const osc = this.ctx.createOscillator();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(f, t);
        osc.frequency.exponentialRampToValueAtTime(f * 0.992, t + modeDur);
        const og = this.ctx.createGain();
        og.gain.setValueAtTime((opts.gain * 0.34) / (1 + i * 0.7), t);
        og.gain.exponentialRampToValueAtTime(0.0001, t + modeDur * 0.92);
        osc.connect(og);
        this.route(og, opts.reverb ?? 0.52);
        osc.start(t);
        osc.stop(t + modeDur + 0.04);
      }
    });

    exc.start(t, Math.random() * 1.2, 0.02);
  }

  /** Heavy damped low-frequency thump for stone/flesh/armor mass */
  private bodyThump(startF: number, endF: number, gain: number, dur: number, delay = 0, reverb = 0.28): void {
    if (!this.ctx) return;
    const t = this.ctx.currentTime + delay;
    const osc = this.ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(startF, t);
    osc.frequency.exponentialRampToValueAtTime(Math.max(22, endF), t + dur);
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.001, t);
    g.gain.linearRampToValueAtTime(gain, t + 0.003);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    osc.connect(g);
    this.route(g, reverb);
    osc.start(t);
    osc.stop(t + dur + 0.02);
  }

  private startAmbience(): void {
    if (!this.ctx || !this.pinkBuffer || !this.masterGain) return;
    this.ambienceStarted = true;

    // Quiet, cold high-bridge wind only (NO bonfire sound!)
    const windSrc = this.ctx.createBufferSource();
    windSrc.buffer = this.pinkBuffer;
    windSrc.loop = true;

    const windFilter = this.ctx.createBiquadFilter();
    windFilter.type = 'bandpass';
    windFilter.frequency.value = 195;
    windFilter.Q.value = 1.4;

    const windLfo = this.ctx.createOscillator();
    const lfoGain = this.ctx.createGain();
    windLfo.frequency.value = 0.11;
    lfoGain.gain.value = 75;
    windLfo.connect(lfoGain);
    lfoGain.connect(windFilter.frequency);
    windLfo.start();

    const wg = this.ctx.createGain();
    wg.gain.value = this.muted ? 0 : 0.036;
    windSrc.connect(windFilter);
    windFilter.connect(wg);
    wg.connect(this.masterGain);
    windSrc.start();
    this.windGain = wg;
  }

  /** Kept as a no-op since bonfire audio is disabled by user preference */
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

  public playFootstep(): void {
    if (!this.ctx || this.muted) return;
    const p = 0.9 + Math.random() * 0.2;
    // Armored boot heel hitting stone flagstone
    this.bodyThump(105 * p, 48, 0.055, 0.055, 0, 0.16);
    this.noiseBurst({
      pink: true,
      type: 'bandpass',
      freq: 520 * p,
      q: 0.9,
      gain: 0.085,
      dur: 0.075,
      reverb: 0.2,
    });
    // Subtle chainmail/plate shift
    this.noiseBurst({
      type: 'highpass',
      freq: 3600 * p,
      gain: 0.016,
      dur: 0.045,
      delay: 0.012,
      reverb: 0.15,
    });
  }

  public playLand(heavy = false): void {
    if (!this.ctx || this.muted) return;
    this.bodyThump(heavy ? 115 : 130, 32, heavy ? 0.28 : 0.14, heavy ? 0.22 : 0.11, 0, heavy ? 0.42 : 0.22);
    this.noiseBurst({
      pink: true,
      type: 'lowpass',
      freq: heavy ? 780 : 620,
      gain: heavy ? 0.26 : 0.13,
      dur: heavy ? 0.19 : 0.09,
      reverb: 0.3,
    });
    // Armor plate rattle on landing
    if (heavy) {
      this.metalClang({
        baseFreq: 980,
        ratios: [1.0, 1.48, 2.31],
        gain: 0.042,
        dur: 0.16,
        delay: 0.015,
        reverb: 0.34,
      });
      this.vibrate(20);
    }
  }

  public playJump(): void {
    if (!this.ctx || this.muted) return;
    // Cloth cloak & leather armor push-off (no synth whistle)
    this.noiseBurst({
      pink: true,
      type: 'bandpass',
      freq: 420,
      freqEnd: 240,
      q: 0.85,
      gain: 0.11,
      attack: 0.012,
      dur: 0.14,
      reverb: 0.18,
    });
    this.noiseBurst({
      type: 'highpass',
      freq: 2900,
      gain: 0.02,
      dur: 0.07,
      reverb: 0.12,
    });
  }

  public playRoll(): void {
    if (!this.ctx || this.muted) return;
    // Heavy leather tumble across stone + soft chainmail rustle
    this.noiseBurst({
      pink: true,
      type: 'bandpass',
      freq: 480,
      freqEnd: 190,
      q: 0.72,
      gain: 0.18,
      attack: 0.025,
      dur: 0.32,
      reverb: 0.24,
    });
    this.bodyThump(92, 42, 0.09, 0.12, 0.08, 0.18);
    this.noiseBurst({
      type: 'bandpass',
      freq: 3400,
      q: 1.4,
      gain: 0.026,
      dur: 0.18,
      delay: 0.05,
      reverb: 0.18,
    });
  }

  public playSwing(heavy = false): void {
    if (!this.ctx || this.muted) return;
    // Steel blade shearing through cold air + subtle hilt/armor snap
    this.noiseBurst({
      pink: true,
      type: 'bandpass',
      freq: heavy ? 720 : 1280,
      freqEnd: heavy ? 135 : 290,
      q: heavy ? 1.15 : 1.5,
      gain: heavy ? 0.32 : 0.2,
      attack: heavy ? 0.035 : 0.014,
      dur: heavy ? 0.36 : 0.19,
      reverb: heavy ? 0.42 : 0.22,
    });
    // Keen edge whistle layered lightly
    this.noiseBurst({
      type: 'bandpass',
      freq: heavy ? 1450 : 2650,
      freqEnd: heavy ? 320 : 720,
      q: 2.2,
      gain: heavy ? 0.06 : 0.055,
      attack: heavy ? 0.028 : 0.012,
      dur: heavy ? 0.28 : 0.14,
      reverb: 0.28,
    });
    if (heavy) {
      this.noiseBurst({
        type: 'lowpass',
        freq: 240,
        gain: 0.2,
        attack: 0.025,
        dur: 0.34,
        reverb: 0.35,
      });
    }
  }

  public playHit(heavy = false): void {
    if (!this.ctx || this.muted) return;
    // 1. Sharp razor impact transient
    this.noiseBurst({
      type: 'highpass',
      freq: heavy ? 1400 : 1900,
      gain: heavy ? 0.28 : 0.18,
      attack: 0.001,
      dur: heavy ? 0.055 : 0.038,
      reverb: 0.26,
    });
    // 2. Heavy physical mass / flesh & plate thump
    this.bodyThump(heavy ? 138 : 165, 30, heavy ? 0.42 : 0.28, heavy ? 0.2 : 0.12, 0, heavy ? 0.38 : 0.24);
    this.noiseBurst({
      pink: true,
      type: 'lowpass',
      freq: heavy ? 960 : 1200,
      gain: heavy ? 0.28 : 0.17,
      attack: 0.002,
      dur: heavy ? 0.14 : 0.085,
      reverb: 0.3,
    });
    // 3. Authentic forged steel biting into iron armor
    this.metalClang({
      baseFreq: heavy ? 420 : 620,
      ratios: [1.0, 1.47, 2.09, 2.76, 3.81],
      gain: heavy ? 0.16 : 0.105,
      dur: heavy ? 0.34 : 0.22,
      brightness: heavy ? 0.9 : 1.15,
      reverb: heavy ? 0.56 : 0.42,
    });
    this.vibrate(heavy ? 36 : 18);
  }

  public playPlayerHurt(): void {
    if (!this.ctx || this.muted) return;
    // Dull iron cuirass dent + breathless low impact
    this.bodyThump(118, 28, 0.46, 0.24, 0, 0.4);
    this.metalClang({
      baseFreq: 340,
      ratios: [1.0, 1.41, 2.13, 2.89],
      gain: 0.13,
      dur: 0.28,
      brightness: 0.78,
      reverb: 0.46,
    });
    this.noiseBurst({
      pink: true,
      type: 'bandpass',
      freq: 520,
      freqEnd: 160,
      q: 0.7,
      gain: 0.28,
      dur: 0.18,
      reverb: 0.32,
    });
    this.vibrate(68);
  }

  public playBlock(guardBreak = false): void {
    if (!this.ctx || this.muted) return;
    // Heavy flat steel-on-iron shield clang
    this.noiseBurst({
      type: 'bandpass',
      freq: guardBreak ? 1600 : 2100,
      q: 0.9,
      gain: guardBreak ? 0.34 : 0.24,
      attack: 0.001,
      dur: guardBreak ? 0.12 : 0.055,
      reverb: 0.4,
    });
    this.bodyThump(guardBreak ? 128 : 175, 34, guardBreak ? 0.4 : 0.22, guardBreak ? 0.26 : 0.12, 0, 0.38);
    this.metalClang({
      baseFreq: guardBreak ? 310 : 540,
      ratios: guardBreak ? [1.0, 1.33, 1.79, 2.42, 3.18, 4.11] : [1.0, 1.51, 2.28, 3.14],
      gain: guardBreak ? 0.2 : 0.14,
      dur: guardBreak ? 0.52 : 0.26,
      brightness: guardBreak ? 0.85 : 1.1,
      reverb: guardBreak ? 0.72 : 0.52,
    });
    this.vibrate(guardBreak ? [48, 28, 72] : 24);
  }

  /** Dark, echoing forged-steel deflection bell (Dark Souls parry) */
  public playParrySuccess(): void {
    if (!this.ctx || this.muted) return;
    // Sharp sword-against-shield clash transient
    this.noiseBurst({
      type: 'highpass',
      freq: 2200,
      gain: 0.36,
      attack: 0.001,
      dur: 0.08,
      reverb: 0.65,
    });
    // Heavy resonant sub boom
    this.bodyThump(135, 32, 0.42, 0.42, 0, 0.58);
    // Deep ringing iron shield & blade harmonic resonance
    this.metalClang({
      baseFreq: 392,
      ratios: [1.0, 1.89, 2.94, 4.18, 5.42],
      gain: 0.26,
      dur: 1.05,
      brightness: 1.25,
      reverb: 0.86,
    });
    this.metalClang({
      baseFreq: 742,
      ratios: [1.0, 1.61, 2.47],
      gain: 0.12,
      dur: 0.78,
      delay: 0.014,
      brightness: 1.4,
      reverb: 0.88,
    });
    this.vibrate([38, 20, 72]);
  }

  public playParryRaise(): void {
    if (!this.ctx || this.muted) return;
    // Crisp metallic buckler draw / armor shift (zero synth beep)
    this.noiseBurst({
      type: 'bandpass',
      freq: 2800,
      freqEnd: 4100,
      q: 1.8,
      gain: 0.08,
      attack: 0.006,
      dur: 0.075,
      reverb: 0.24,
    });
    this.metalClang({
      baseFreq: 1320,
      ratios: [1.0, 1.42],
      gain: 0.04,
      dur: 0.11,
      reverb: 0.25,
    });
  }

  public playRiposteCrit(): void {
    if (!this.ctx || this.muted) return;
    // Brutal plunge + rending steel scrape + deep cathedral impact
    this.bodyThump(120, 24, 0.54, 0.56, 0, 0.65);
    this.noiseBurst({
      pink: true,
      type: 'lowpass',
      freq: 1450,
      freqEnd: 180,
      gain: 0.36,
      attack: 0.002,
      dur: 0.32,
      reverb: 0.5,
    });
    this.metalClang({
      baseFreq: 318,
      ratios: [1.0, 1.46, 2.02, 2.71, 3.63],
      gain: 0.25,
      dur: 0.88,
      reverb: 0.78,
    });
    // Blade grind echo
    this.metalClang({
      baseFreq: 860,
      ratios: [1.0, 1.38, 2.15],
      gain: 0.12,
      dur: 0.48,
      delay: 0.085,
      brightness: 1.3,
      reverb: 0.72,
    });
    this.vibrate([56, 24, 96]);
  }

  public playBossStagger(): void {
    if (!this.ctx || this.muted) return;
    // Collapsing iron plate avalanche
    this.bodyThump(92, 22, 0.52, 0.78, 0, 0.8);
    this.noiseBurst({
      pink: true,
      type: 'lowpass',
      freq: 620,
      freqEnd: 95,
      gain: 0.34,
      dur: 0.68,
      reverb: 0.75,
    });
    this.metalClang({
      baseFreq: 215,
      ratios: [1.0, 1.38, 1.94, 2.66, 3.41],
      gain: 0.22,
      dur: 0.95,
      brightness: 0.8,
      reverb: 0.85,
    });
    this.vibrate([45, 25, 45, 25, 92]);
  }

  public playEstus(): void {
    if (!this.ctx || this.muted) return;
    // Soft glass bottle draught + restrained warm crystalline ember shimmer
    this.noiseBurst({
      pink: true,
      type: 'bandpass',
      freq: 980,
      freqEnd: 460,
      q: 1.2,
      gain: 0.1,
      attack: 0.03,
      dur: 0.28,
      reverb: 0.34,
    });
    this.metalClang({
      baseFreq: 1180,
      ratios: [1.0, 1.5, 2.02],
      gain: 0.06,
      dur: 0.68,
      delay: 0.06,
      brightness: 1.5,
      reverb: 0.68,
    });
  }

  public playSpellCast(): void {
    if (!this.ctx || this.muted) return;
    // Deep rushing ember ignition & wind vortex (no sci-fi sawtooth laser)
    this.noiseBurst({
      pink: true,
      type: 'bandpass',
      freq: 260,
      freqEnd: 1180,
      q: 0.85,
      gain: 0.28,
      attack: 0.055,
      dur: 0.38,
      reverb: 0.56,
    });
    this.noiseBurst({
      type: 'lowpass',
      freq: 480,
      freqEnd: 140,
      gain: 0.22,
      attack: 0.04,
      dur: 0.42,
      reverb: 0.48,
    });
    this.bodyThump(108, 42, 0.18, 0.26, 0.04, 0.45);
  }

  public playCrossbow(): void {
    if (!this.ctx || this.muted) return;
    // Crisp wooden stock knock + taut iron bowstring snap + bolt whistle
    this.bodyThump(220, 82, 0.22, 0.07, 0, 0.28);
    this.noiseBurst({
      type: 'bandpass',
      freq: 1850,
      freqEnd: 620,
      q: 1.4,
      gain: 0.24,
      attack: 0.001,
      dur: 0.085,
      reverb: 0.35,
    });
    this.metalClang({
      baseFreq: 520,
      ratios: [1.0, 2.02],
      gain: 0.055,
      dur: 0.13,
      delay: 0.004,
      reverb: 0.3,
    });
  }

  /** Solemn muffled ignition whoosh + single dark cathedral bronze bell toll */
  public playBonfireLit(): void {
    if (!this.ctx || this.muted) return;
    this.noiseBurst({
      pink: true,
      type: 'lowpass',
      freq: 920,
      freqEnd: 220,
      gain: 0.24,
      attack: 0.04,
      dur: 0.72,
      reverb: 0.65,
    });
    this.metalClang({
      baseFreq: 196,
      ratios: [0.5, 1.0, 1.19, 1.5, 2.0, 2.76],
      gain: 0.17,
      dur: 2.2,
      brightness: 1.15,
      reverb: 0.9,
    });
    this.vibrate([32, 22, 58]);
  }

  /** Heavy rusty iron ratchet, chain clanks & stone portcullis grind */
  public playLever(): void {
    if (!this.ctx || this.muted) return;
    this.noiseBurst({
      pink: true,
      type: 'lowpass',
      freq: 360,
      freqEnd: 140,
      gain: 0.26,
      attack: 0.08,
      dur: 0.92,
      reverb: 0.62,
    });
    [0, 0.14, 0.29, 0.45, 0.62].forEach((delay, i) => {
      this.metalClang({
        baseFreq: 210 + (i % 2) * 58,
        ratios: [1.0, 1.54, 2.38],
        gain: 0.11,
        dur: 0.24,
        delay,
        brightness: 0.85,
        reverb: 0.56,
      });
    });
    this.bodyThump(86, 26, 0.34, 0.32, 0.72, 0.72);
    this.vibrate([45, 30, 58]);
  }

  /** Deep mournful dark cathedral gong toll */
  public playDeath(): void {
    if (!this.ctx || this.muted) return;
    this.bodyThump(72, 24, 0.42, 2.2, 0, 0.88);
    this.metalClang({
      baseFreq: 130.81,
      ratios: [0.5, 1.0, 1.18, 1.49, 2.02, 2.58],
      gain: 0.2,
      dur: 3.1,
      brightness: 0.85,
      reverb: 0.94,
    });
    this.noiseBurst({
      pink: true,
      type: 'lowpass',
      freq: 320,
      freqEnd: 80,
      gain: 0.18,
      attack: 0.15,
      dur: 2.2,
      reverb: 0.8,
    });
    this.vibrate([120, 60, 180]);
  }

  /** Solemn iron cathedral bell ringing victory over the bridge */
  public playVictory(): void {
    if (!this.ctx || this.muted) return;
    this.metalClang({
      baseFreq: 164.81,
      ratios: [0.5, 1.0, 1.2, 1.5, 2.0, 2.75, 3.32],
      gain: 0.22,
      dur: 3.4,
      brightness: 1.25,
      reverb: 0.95,
    });
    this.metalClang({
      baseFreq: 246.94,
      ratios: [1.0, 1.5, 2.0, 2.74],
      gain: 0.1,
      dur: 2.6,
      delay: 0.68,
      brightness: 1.2,
      reverb: 0.92,
    });
    this.vibrate([45, 28, 45, 28, 110]);
  }
}

export const sound = new SoundEngine();
