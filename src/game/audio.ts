/**
 * Procedural Web Audio API synthesizer + Mobile Vibration API haptics.
 * No external audio files required; unlocks gracefully on first user gesture.
 */

class SoundEngine {
  private ctx: AudioContext | null = null;
  private noiseBuffer: AudioBuffer | null = null;
  private muted = false;
  private bonfireGain: GainNode | null = null;
  private bonfireStarted = false;

  public isMuted(): boolean {
    return this.muted;
  }

  public setMuted(m: boolean): void {
    this.muted = m;
    if (this.bonfireGain && this.ctx) {
      this.bonfireGain.gain.setTargetAtTime(m ? 0 : 0.04, this.ctx.currentTime, 0.1);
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
      this.createNoiseBuffer();
    }
    if (this.ctx.state === 'suspended') {
      void this.ctx.resume();
    }
    if (!this.bonfireStarted && this.ctx) {
      this.startBonfireAmbience();
    }
  }

  private createNoiseBuffer(): void {
    if (!this.ctx) return;
    const sampleRate = this.ctx.sampleRate;
    const length = sampleRate * 2;
    const buffer = this.ctx.createBuffer(1, length, sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < length; i++) {
      data[i] = Math.random() * 2 - 1;
    }
    this.noiseBuffer = buffer;
  }

  private startBonfireAmbience(): void {
    if (!this.ctx || !this.noiseBuffer) return;
    this.bonfireStarted = true;
    const source = this.ctx.createBufferSource();
    source.buffer = this.noiseBuffer;
    source.loop = true;

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = 1100;
    filter.Q.value = 0.7;

    const gain = this.ctx.createGain();
    gain.gain.value = 0;

    source.connect(filter);
    filter.connect(gain);
    gain.connect(this.ctx.destination);
    source.start();
    this.bonfireGain = gain;
  }

  public updateBonfireProximity(intensity: number): void {
    if (!this.ctx || !this.bonfireGain) return;
    const target = this.muted ? 0 : Math.max(0, Math.min(1, intensity)) * 0.085;
    this.bonfireGain.gain.setTargetAtTime(target, this.ctx.currentTime, 0.15);
    if (!this.muted && intensity > 0.25 && Math.random() < 0.06 * intensity) {
      this.playEmberPop(intensity);
    }
  }

  private playEmberPop(intensity: number): void {
    if (!this.ctx || this.muted) return;
    const t = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(1600 + Math.random() * 1400, t);
    osc.frequency.exponentialRampToValueAtTime(280, t + 0.035);
    g.gain.setValueAtTime(0.028 * intensity, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.038);
    osc.connect(g);
    g.connect(this.ctx.destination);
    osc.start(t);
    osc.stop(t + 0.04);
  }

  public vibrate(pattern: number | number[]): void {
    try {
      if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
        navigator.vibrate(pattern);
      }
    } catch {
      // Ignored on unsupported browsers
    }
  }

  public playFootstep(): void {
    if (!this.ctx || !this.noiseBuffer || this.muted) return;
    const t = this.ctx.currentTime;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(340 + Math.random() * 120, t);

    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.045, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.065);

    src.connect(filter);
    filter.connect(g);
    g.connect(this.ctx.destination);
    src.start(t, Math.random() * 1.2, 0.07);
  }

  public playJump(): void {
    if (!this.ctx || !this.noiseBuffer || this.muted) return;
    const t = this.ctx.currentTime;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(260, t);
    filter.frequency.exponentialRampToValueAtTime(520, t + 0.11);
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.08, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.12);
    src.connect(filter);
    filter.connect(g);
    g.connect(this.ctx.destination);
    src.start(t, 0, 0.13);
  }

  public playRoll(): void {
    if (!this.ctx || !this.noiseBuffer || this.muted) return;
    const t = this.ctx.currentTime;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(580, t);
    filter.frequency.exponentialRampToValueAtTime(220, t + 0.24);
    filter.Q.value = 0.8;
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.14, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.26);
    src.connect(filter);
    filter.connect(g);
    g.connect(this.ctx.destination);
    src.start(t, 0.2, 0.28);
  }

  public playSwing(heavy = false): void {
    if (!this.ctx || !this.noiseBuffer || this.muted) return;
    const t = this.ctx.currentTime;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(heavy ? 760 : 1250, t);
    filter.frequency.exponentialRampToValueAtTime(heavy ? 180 : 340, t + (heavy ? 0.26 : 0.14));
    filter.Q.value = heavy ? 1.2 : 1.0;

    const g = this.ctx.createGain();
    g.gain.setValueAtTime(heavy ? 0.22 : 0.14, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + (heavy ? 0.28 : 0.15));

    src.connect(filter);
    filter.connect(g);
    g.connect(this.ctx.destination);
    src.start(t, Math.random(), heavy ? 0.3 : 0.16);

    if (heavy) {
      const osc = this.ctx.createOscillator();
      const og = this.ctx.createGain();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(140, t);
      osc.frequency.exponentialRampToValueAtTime(48, t + 0.22);
      og.gain.setValueAtTime(0.08, t);
      og.gain.exponentialRampToValueAtTime(0.001, t + 0.24);
      osc.connect(og);
      og.connect(this.ctx.destination);
      osc.start(t);
      osc.stop(t + 0.25);
    }
  }

  public playHit(heavy = false): void {
    if (!this.ctx || this.muted) return;
    const t = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(heavy ? 150 : 210, t);
    osc.frequency.exponentialRampToValueAtTime(38, t + (heavy ? 0.18 : 0.11));
    g.gain.setValueAtTime(heavy ? 0.34 : 0.22, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + (heavy ? 0.2 : 0.12));
    osc.connect(g);
    g.connect(this.ctx.destination);
    osc.start(t);
    osc.stop(t + 0.22);

    if (this.noiseBuffer) {
      const src = this.ctx.createBufferSource();
      src.buffer = this.noiseBuffer;
      const filter = this.ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.value = heavy ? 1200 : 1800;
      const ng = this.ctx.createGain();
      ng.gain.setValueAtTime(heavy ? 0.18 : 0.12, t);
      ng.gain.exponentialRampToValueAtTime(0.001, t + 0.08);
      src.connect(filter);
      filter.connect(ng);
      ng.connect(this.ctx.destination);
      src.start(t, 0, 0.09);
    }
    this.vibrate(heavy ? 45 : 22);
  }

  public playPlayerHurt(): void {
    this.playHit(true);
    this.vibrate(85);
  }

  public playBlock(guardBreak = false): void {
    if (!this.ctx || this.muted) return;
    const t = this.ctx.currentTime;
    const freqs = guardBreak ? [160, 290, 410] : [280, 520];
    for (const f of freqs) {
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = 'square';
      osc.frequency.setValueAtTime(f, t);
      osc.frequency.exponentialRampToValueAtTime(f * 0.55, t + (guardBreak ? 0.28 : 0.11));
      g.gain.setValueAtTime(guardBreak ? 0.12 : 0.09, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + (guardBreak ? 0.3 : 0.13));
      const filter = this.ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.value = 1100;
      osc.connect(filter);
      filter.connect(g);
      g.connect(this.ctx.destination);
      osc.start(t);
      osc.stop(t + 0.32);
    }
    this.vibrate(guardBreak ? [60, 40, 80] : 28);
  }

  /** Iconic crisp metallic Dark Souls parry bell ring */
  public playParrySuccess(): void {
    if (!this.ctx || this.muted) return;
    const t = this.ctx.currentTime;
    const partials = [
      { f: 520, amp: 0.22, dur: 0.65 },
      { f: 1180, amp: 0.18, dur: 0.58 },
      { f: 1840, amp: 0.14, dur: 0.45 },
      { f: 2640, amp: 0.09, dur: 0.35 },
    ];
    for (const p of partials) {
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(p.f, t);
      osc.frequency.exponentialRampToValueAtTime(p.f * 0.96, t + p.dur);
      g.gain.setValueAtTime(p.amp, t);
      g.gain.exponentialRampToValueAtTime(0.0005, t + p.dur);
      osc.connect(g);
      g.connect(this.ctx.destination);
      osc.start(t);
      osc.stop(t + p.dur + 0.02);
    }
    // Deep punch underneath
    const sub = this.ctx.createOscillator();
    const sg = this.ctx.createGain();
    sub.type = 'triangle';
    sub.frequency.setValueAtTime(140, t);
    sub.frequency.exponentialRampToValueAtTime(42, t + 0.28);
    sg.gain.setValueAtTime(0.32, t);
    sg.gain.exponentialRampToValueAtTime(0.001, t + 0.3);
    sub.connect(sg);
    sg.connect(this.ctx.destination);
    sub.start(t);
    sub.stop(t + 0.32);

    this.vibrate([40, 25, 85]);
  }

  public playParryRaise(): void {
    if (!this.ctx || this.muted) return;
    const t = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(420, t);
    osc.frequency.exponentialRampToValueAtTime(860, t + 0.08);
    g.gain.setValueAtTime(0.07, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.09);
    osc.connect(g);
    g.connect(this.ctx.destination);
    osc.start(t);
    osc.stop(t + 0.1);
  }

  public playRiposteCrit(): void {
    if (!this.ctx || this.muted) return;
    const t = this.ctx.currentTime;
    // Deep dramatic boom
    const sub = this.ctx.createOscillator();
    const sg = this.ctx.createGain();
    sub.type = 'sawtooth';
    sub.frequency.setValueAtTime(110, t);
    sub.frequency.exponentialRampToValueAtTime(28, t + 0.55);
    const lpf = this.ctx.createBiquadFilter();
    lpf.type = 'lowpass';
    lpf.frequency.value = 320;
    sg.gain.setValueAtTime(0.36, t);
    sg.gain.exponentialRampToValueAtTime(0.001, t + 0.58);
    sub.connect(lpf);
    lpf.connect(sg);
    sg.connect(this.ctx.destination);
    sub.start(t);
    sub.stop(t + 0.6);

    // Golden chime resonance
    [660, 990, 1320].forEach((f, idx) => {
      if (!this.ctx) return;
      const o = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      o.type = 'triangle';
      o.frequency.setValueAtTime(f, t + idx * 0.025);
      g.gain.setValueAtTime(0.12, t + idx * 0.025);
      g.gain.exponentialRampToValueAtTime(0.0005, t + 0.55);
      o.connect(g);
      g.connect(this.ctx.destination);
      o.start(t + idx * 0.025);
      o.stop(t + 0.58);
    });
    this.vibrate([65, 25, 110]);
  }

  public playBossStagger(): void {
    if (!this.ctx || this.muted) return;
    const t = this.ctx.currentTime;
    [95, 190, 380, 740].forEach((f, i) => {
      if (!this.ctx) return;
      const o = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      o.type = i === 0 ? 'sawtooth' : 'triangle';
      o.frequency.setValueAtTime(f, t);
      o.frequency.exponentialRampToValueAtTime(f * 0.45, t + 0.65);
      g.gain.setValueAtTime(i === 0 ? 0.24 : 0.1, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.68);
      o.connect(g);
      g.connect(this.ctx.destination);
      o.start(t);
      o.stop(t + 0.7);
    });
    this.vibrate([55, 30, 55, 30, 95]);
  }

  public playEstus(): void {
    if (!this.ctx || this.muted) return;
    const t = this.ctx.currentTime;
    const notes = [440, 554.37, 659.25, 880];
    notes.forEach((f, i) => {
      if (!this.ctx) return;
      const o = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      o.type = 'sine';
      const st = t + i * 0.055;
      o.frequency.setValueAtTime(f, st);
      g.gain.setValueAtTime(0.11, st);
      g.gain.exponentialRampToValueAtTime(0.0005, st + 0.42);
      o.connect(g);
      g.connect(this.ctx.destination);
      o.start(st);
      o.stop(st + 0.45);
    });
  }

  public playSpellCast(): void {
    if (!this.ctx || this.muted) return;
    const t = this.ctx.currentTime;
    const o = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    o.type = 'sawtooth';
    o.frequency.setValueAtTime(240, t);
    o.frequency.exponentialRampToValueAtTime(780, t + 0.22);
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(600, t);
    filter.frequency.exponentialRampToValueAtTime(1800, t + 0.22);
    g.gain.setValueAtTime(0.14, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.28);
    o.connect(filter);
    filter.connect(g);
    g.connect(this.ctx.destination);
    o.start(t);
    o.stop(t + 0.3);
  }

  public playCrossbow(): void {
    if (!this.ctx || this.muted) return;
    const t = this.ctx.currentTime;
    const o = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    o.type = 'triangle';
    o.frequency.setValueAtTime(540, t);
    o.frequency.exponentialRampToValueAtTime(120, t + 0.11);
    g.gain.setValueAtTime(0.18, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.13);
    o.connect(g);
    g.connect(this.ctx.destination);
    o.start(t);
    o.stop(t + 0.14);
  }

  public playBonfireLit(): void {
    if (!this.ctx || this.muted) return;
    const t = this.ctx.currentTime;
    const chord = [196, 293.66, 392, 493.88, 587.33];
    chord.forEach((f, i) => {
      if (!this.ctx) return;
      const o = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      o.type = 'triangle';
      const st = t + i * 0.04;
      o.frequency.setValueAtTime(f, st);
      g.gain.setValueAtTime(0.09, st);
      g.gain.exponentialRampToValueAtTime(0.0005, st + 1.5);
      o.connect(g);
      g.connect(this.ctx.destination);
      o.start(st);
      o.stop(st + 1.55);
    });
    this.vibrate([40, 30, 70]);
  }

  public playLever(): void {
    if (!this.ctx || this.muted) return;
    const t = this.ctx.currentTime;
    [130, 175, 95].forEach((f, i) => {
      if (!this.ctx) return;
      const o = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      o.type = 'square';
      const st = t + i * 0.14;
      o.frequency.setValueAtTime(f, st);
      o.frequency.exponentialRampToValueAtTime(f * 0.6, st + 0.12);
      const lpf = this.ctx.createBiquadFilter();
      lpf.type = 'lowpass';
      lpf.frequency.value = 500;
      g.gain.setValueAtTime(0.16, st);
      g.gain.exponentialRampToValueAtTime(0.001, st + 0.18);
      o.connect(lpf);
      lpf.connect(g);
      g.connect(this.ctx.destination);
      o.start(st);
      o.stop(st + 0.2);
    });
    this.vibrate([60, 40, 60]);
  }

  public playDeath(): void {
    if (!this.ctx || this.muted) return;
    const t = this.ctx.currentTime;
    const freqs = [65.41, 98.0, 155.56, 196.0];
    freqs.forEach((f) => {
      if (!this.ctx) return;
      const o = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      o.type = 'sawtooth';
      o.frequency.setValueAtTime(f, t);
      o.frequency.exponentialRampToValueAtTime(f * 0.94, t + 2.4);
      const lpf = this.ctx.createBiquadFilter();
      lpf.type = 'lowpass';
      lpf.frequency.setValueAtTime(420, t);
      lpf.frequency.exponentialRampToValueAtTime(140, t + 2.4);
      g.gain.setValueAtTime(0.09, t);
      g.gain.exponentialRampToValueAtTime(0.0005, t + 2.6);
      o.connect(lpf);
      lpf.connect(g);
      g.connect(this.ctx.destination);
      o.start(t);
      o.stop(t + 2.7);
    });
    this.vibrate([150, 70, 220]);
  }

  public playVictory(): void {
    if (!this.ctx || this.muted) return;
    const t = this.ctx.currentTime;
    const chord = [130.81, 196, 261.63, 329.63, 392, 523.25];
    chord.forEach((f, i) => {
      if (!this.ctx) return;
      const o = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      o.type = 'triangle';
      const st = t + i * 0.08;
      o.frequency.setValueAtTime(f, st);
      g.gain.setValueAtTime(0.11, st);
      g.gain.exponentialRampToValueAtTime(0.0005, st + 2.2);
      o.connect(g);
      g.connect(this.ctx.destination);
      o.start(st);
      o.stop(st + 2.3);
    });
    this.vibrate([50, 30, 50, 30, 120]);
  }
}

export const sound = new SoundEngine();
