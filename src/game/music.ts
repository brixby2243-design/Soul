/**
 * Atmospheric gothic cathedral soundtrack engine for «Пепельный мост».
 * Pure Web Audio synthesis routed through the shared cathedral reverb & limiter:
 * - 'explore': solemn D-minor / Phrygian pipe organ pedal, bowed string pads,
 *   ethereal formant choir hum, sparse mournful harp/organ motif & distant bell.
 * - 'boss_p1': tense 78 BPM orchestral pulse — muffled timpani, cello ostinato,
 *   ominous pipe-organ fifths & soaring minor string line.
 * - 'boss_p2': fierce 100 BPM harmonic-minor climax for the dual-blade phase —
 *   driving double timpani, urgent low strings, choir fifths & brassy swells.
 * - 'silent': graceful release into silence for death/victory moments.
 */

export type MusicMood = 'explore' | 'boss_p1' | 'boss_p2' | 'silent';

export interface MusicOutputNodes {
  ctx: AudioContext;
  master: GainNode;
  reverb: GainNode | null;
}

const MIDI_TO_HZ = (midi: number): number => 440 * Math.pow(2, (midi - 69) / 12);

// Chord progressions in MIDI (bass + inner voicings)
const EXPLORE_CHORDS: number[][] = [
  [38, 50, 53, 57, 64], // Dm9
  [34, 46, 53, 58, 62], // Bbmaj7
  [31, 43, 50, 55, 58], // Gm7
  [33, 45, 50, 55, 60], // A7sus4 / Am7
  [38, 50, 53, 57, 62], // Dm
  [39, 51, 55, 58, 62], // Ebmaj7 (Phrygian shadow)
  [33, 45, 52, 57, 61], // A (solemn cadence)
  [38, 50, 57, 62, 65], // Dm open
];

const EXPLORE_MOTIF: Array<number | null> = [
  69, null, 65, 64, null, 62, null, null,
  67, null, 65, null, 62, 60, null, null,
  69, null, 72, 70, null, 69, 65, null,
  64, null, null, 62, null, null, null, null,
];

const BOSS_P1_CHORDS: number[][] = [
  [38, 45, 50, 53, 57], // Dm
  [34, 46, 50, 53, 58], // Bb
  [31, 43, 46, 50, 55], // Gm
  [33, 45, 49, 52, 57], // A (harmonic pull)
];

const BOSS_P2_CHORDS: number[][] = [
  [38, 45, 50, 57, 65], // Dm high power
  [36, 48, 52, 55, 64], // C / Em tension
  [34, 46, 50, 57, 62], // Bbmaj7 dramatic
  [33, 45, 49, 55, 61], // A7 fierce leading tone
];

const BOSS_P1_BASS = [38, 38, 41, 38, 34, 34, 38, 34, 31, 31, 34, 31, 33, 33, 37, 33];
const BOSS_P2_BASS = [
  38, 38, 50, 38, 41, 38, 49, 38,
  36, 36, 48, 36, 39, 36, 48, 36,
  34, 34, 46, 34, 38, 34, 46, 34,
  33, 33, 45, 33, 37, 33, 49, 45,
];

const BOSS_HIGH_MELODY: Array<number | null> = [
  74, null, 72, 70, 69, null, 65, null,
  67, null, 69, 70, 72, null, 69, null,
  74, null, 77, 76, 74, null, 70, null,
  69, null, 68, 69, 73, null, null, null,
];

const STORAGE_KEY = 'ashlit_music_vol';

export class CathedralMusicEngine {
  private ctx: AudioContext | null = null;
  private musicBus: GainNode | null = null;
  private dryBus: GainNode | null = null;
  private reverbBus: GainNode | null = null;
  private noiseBuffer: AudioBuffer | null = null;

  private started = false;
  private mood: MusicMood = 'explore';
  private volume = 0.62;
  private timerId: number | null = null;

  private chordIdx = 0;
  private stepIdx = 0;
  private nextBarTime = 0;
  private nextBeatTime = 0;
  private bellCountdown = 2;

  constructor() {
    try {
      const saved = window.localStorage.getItem(STORAGE_KEY);
      if (saved !== null) {
        const parsed = parseFloat(saved);
        if (!Number.isNaN(parsed)) this.volume = Math.max(0, Math.min(1, parsed));
      }
    } catch {
      // ignore storage restrictions
    }
  }

  public getVolume(): number {
    return this.volume;
  }

  public setVolume(v: number): void {
    this.volume = Math.max(0, Math.min(1, v));
    try {
      window.localStorage.setItem(STORAGE_KEY, this.volume.toFixed(2));
    } catch {
      // ignore
    }
    if (this.ctx && this.musicBus) {
      this.musicBus.gain.setTargetAtTime(this.targetBusGain(), this.ctx.currentTime, 0.08);
    }
  }

  private targetBusGain(): number {
    // Keep music balanced beneath dry combat Foley (0 -> 0, 1 -> ~0.36)
    const scaled = this.volume * this.volume * 0.42;
    if (this.mood === 'silent') return 0;
    if (this.mood === 'boss_p2') return scaled * 1.18;
    if (this.mood === 'boss_p1') return scaled * 1.02;
    return scaled * 0.88;
  }

  public setMood(next: MusicMood): void {
    if (this.mood === next) return;
    this.mood = next;
    this.chordIdx = 0;
    this.stepIdx = 0;
    if (this.ctx && this.musicBus) {
      const tc = next === 'silent' ? 0.55 : next === 'boss_p2' ? 0.38 : 0.65;
      this.musicBus.gain.setTargetAtTime(this.targetBusGain(), this.ctx.currentTime, tc);
      // Kick off the new theme promptly on the next measure boundary
      const now = this.ctx.currentTime;
      if (next !== 'silent') {
        this.nextBarTime = Math.min(this.nextBarTime, now + 0.12);
        this.nextBeatTime = Math.min(this.nextBeatTime, now + 0.08);
        if (next === 'boss_p2') {
          this.triggerCathedralBell(MIDI_TO_HZ(38), now + 0.05, 0.22);
        } else if (next === 'boss_p1') {
          this.triggerTimpani(MIDI_TO_HZ(38), now + 0.04, 0.36);
        }
      }
    }
  }

  public start(output: MusicOutputNodes): void {
    if (this.started) {
      if (this.ctx && this.musicBus) {
        this.musicBus.gain.setTargetAtTime(this.targetBusGain(), this.ctx.currentTime, 0.35);
      }
      return;
    }
    this.ctx = output.ctx;

    this.musicBus = this.ctx.createGain();
    this.musicBus.gain.value = 0.0001;

    // Gentle high-shelf warm darkening so music wraps around effects instead of fighting them
    const warmFilter = this.ctx.createBiquadFilter();
    warmFilter.type = 'lowpass';
    warmFilter.frequency.value = 3400;
    warmFilter.Q.value = 0.55;

    this.dryBus = this.ctx.createGain();
    this.dryBus.gain.value = 0.56;

    this.reverbBus = this.ctx.createGain();
    this.reverbBus.gain.value = output.reverb ? 0.62 : 0;

    this.dryBus.connect(warmFilter);
    warmFilter.connect(this.musicBus);
    if (output.reverb) {
      this.reverbBus.connect(output.reverb);
    }
    this.musicBus.connect(output.master);

    // Soft filtered noise buffer for choir breath / bow rosin / timpani mallet
    const sr = this.ctx.sampleRate;
    const len = sr * 2;
    const buf = this.ctx.createBuffer(1, len, sr);
    const d = buf.getChannelData(0);
    let lp = 0;
    for (let i = 0; i < len; i++) {
      const w = Math.random() * 2 - 1;
      lp = lp * 0.96 + w * 0.04;
      d[i] = lp * 4.2;
    }
    this.noiseBuffer = buf;

    const now = this.ctx.currentTime;
    this.nextBarTime = now + 0.12;
    this.nextBeatTime = now + 0.12;
    this.started = true;

    this.musicBus.gain.setTargetAtTime(this.targetBusGain(), now, 1.1);

    this.timerId = window.setInterval(() => this.scheduleTick(), 150);
    this.scheduleTick();
  }

  public stop(): void {
    if (this.timerId !== null) {
      clearInterval(this.timerId);
      this.timerId = null;
    }
    this.started = false;
  }

  private scheduleTick(): void {
    if (!this.ctx || !this.musicBus || !this.dryBus || !this.reverbBus) return;
    if (this.ctx.state !== 'running' || this.mood === 'silent' || this.volume <= 0.001) {
      // Keep clocks close to now so resuming never fires a burst of overdue notes
      const now = this.ctx.currentTime;
      if (this.nextBarTime < now) this.nextBarTime = now + 0.2;
      if (this.nextBeatTime < now) this.nextBeatTime = now + 0.2;
      return;
    }

    const now = this.ctx.currentTime;
    const lookahead = 0.48;

    if (this.mood === 'explore') {
      while (this.nextBarTime < now + lookahead) {
        const chord = EXPLORE_CHORDS[this.chordIdx % EXPLORE_CHORDS.length];
        const barDur = 6.4;
        this.playOrganPad(chord, this.nextBarTime, barDur + 1.2, 0.11);
        this.playStringPad(chord.slice(1), this.nextBarTime, barDur + 1.6, 0.085, 1.4);
        this.playChoirHum(chord[0] + 12, this.nextBarTime + 0.2, barDur + 1.1, 0.052);
        this.playChoirHum(chord[2] + 12, this.nextBarTime + 0.5, barDur + 0.8, 0.032);

        // Occasional distant cathedral bell on cadence changes
        this.bellCountdown--;
        if (this.bellCountdown <= 0) {
          this.bellCountdown = 3 + (this.chordIdx % 2);
          this.triggerCathedralBell(MIDI_TO_HZ(chord[0] + 12), this.nextBarTime + 0.15, 0.14);
        }

        this.chordIdx = (this.chordIdx + 1) % EXPLORE_CHORDS.length;
        this.nextBarTime += barDur;
      }

      while (this.nextBeatTime < now + lookahead) {
        const note = EXPLORE_MOTIF[this.stepIdx % EXPLORE_MOTIF.length];
        if (note !== null) {
          this.playHarpOrPipeNote(MIDI_TO_HZ(note), this.nextBeatTime, 2.8, 0.068);
        }
        this.stepIdx = (this.stepIdx + 1) % EXPLORE_MOTIF.length;
        this.nextBeatTime += 1.6;
      }
    } else {
      const isP2 = this.mood === 'boss_p2';
      const beatDur = isP2 ? 0.6 : 0.77; // 100 BPM vs 78 BPM
      const barDur = beatDur * 4;
      const chords = isP2 ? BOSS_P2_CHORDS : BOSS_P1_CHORDS;

      while (this.nextBarTime < now + lookahead) {
        const chord = chords[this.chordIdx % chords.length];
        this.playOrganPad(chord.slice(0, 4), this.nextBarTime, barDur + 0.55, isP2 ? 0.16 : 0.13);
        this.playStringPad(chord.slice(1), this.nextBarTime, barDur + 0.75, isP2 ? 0.12 : 0.095, 0.45);
        this.playChoirHum(chord[0] + 12, this.nextBarTime, barDur + 0.5, isP2 ? 0.075 : 0.052);
        if (isP2) {
          this.playChoirHum(chord[0] + 19, this.nextBarTime + 0.08, barDur + 0.45, 0.048); // ominous fifth
        }
        this.chordIdx = (this.chordIdx + 1) % chords.length;
        this.nextBarTime += barDur;
      }

      while (this.nextBeatTime < now + lookahead) {
        const beatInBar = this.stepIdx % 4;
        const bassSeq = isP2 ? BOSS_P2_BASS : BOSS_P1_BASS;
        const bassNote = bassSeq[this.stepIdx % bassSeq.length];

        // Driving cello ostinato
        this.playCelloOstinato(MIDI_TO_HZ(bassNote), this.nextBeatTime, beatDur * 0.92, isP2 ? 0.15 : 0.11);
        if (isP2 && (beatInBar === 1 || beatInBar === 3)) {
          this.playCelloOstinato(MIDI_TO_HZ(bassNote + 12), this.nextBeatTime + beatDur * 0.5, beatDur * 0.44, 0.072);
        }

        // Orchestral timpani heartbeat
        if (beatInBar === 0) {
          this.triggerTimpani(MIDI_TO_HZ(38), this.nextBeatTime, isP2 ? 0.42 : 0.3);
        } else if (beatInBar === 2) {
          this.triggerTimpani(MIDI_TO_HZ(isP2 ? 45 : 33), this.nextBeatTime, isP2 ? 0.28 : 0.19);
        } else if (isP2 && beatInBar === 3) {
          this.triggerTimpani(MIDI_TO_HZ(38), this.nextBeatTime + beatDur * 0.5, 0.2);
        }

        // Soaring minor melody in Phase 2 (and sparse dramatic peaks in Phase 1)
        const mNote = BOSS_HIGH_MELODY[this.stepIdx % BOSS_HIGH_MELODY.length];
        if (mNote !== null && (isP2 || beatInBar === 0)) {
          this.playHarpOrPipeNote(MIDI_TO_HZ(mNote), this.nextBeatTime, beatDur * 2.1, isP2 ? 0.088 : 0.056);
        }

        this.stepIdx++;
        this.nextBeatTime += beatDur;
      }
    }
  }

  /** Warm pipe-organ chord with gentle detuned harmonics */
  private playOrganPad(midiNotes: number[], start: number, dur: number, amp: number): void {
    if (!this.ctx || !this.dryBus || !this.reverbBus) return;
    const ctx = this.ctx;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, start);
    g.gain.linearRampToValueAtTime(amp, start + Math.min(1.4, dur * 0.26));
    g.gain.setValueAtTime(amp * 0.86, start + dur * 0.65);
    g.gain.exponentialRampToValueAtTime(0.0001, start + dur);

    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.setValueAtTime(520, start);
    lp.frequency.linearRampToValueAtTime(this.mood === 'boss_p2' ? 1150 : 780, start + dur * 0.45);
    lp.frequency.linearRampToValueAtTime(460, start + dur);

    g.connect(lp);
    lp.connect(this.dryBus);
    lp.connect(this.reverbBus);

    for (let i = 0; i < midiNotes.length; i++) {
      const hz = MIDI_TO_HZ(midiNotes[i]);
      const osc = ctx.createOscillator();
      osc.type = i === 0 ? 'triangle' : 'sawtooth';
      osc.frequency.value = hz;
      osc.detune.value = (i % 2 === 0 ? -4 : 4) + (i - 2) * 1.2;
      const vg = ctx.createGain();
      vg.gain.value = i === 0 ? 0.55 : 0.16;
      osc.connect(vg);
      vg.connect(g);
      osc.start(start);
      osc.stop(start + dur + 0.08);
    }
  }

  /** Lush bowed cathedral string section swell */
  private playStringPad(midiNotes: number[], start: number, dur: number, amp: number, attack: number): void {
    if (!this.ctx || !this.dryBus || !this.reverbBus) return;
    const ctx = this.ctx;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, start);
    g.gain.linearRampToValueAtTime(amp, start + Math.min(attack, dur * 0.35));
    g.gain.exponentialRampToValueAtTime(0.0001, start + dur);

    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.value = this.mood === 'boss_p2' ? 1850 : 1280;
    lp.Q.value = 0.8;

    g.connect(lp);
    lp.connect(this.dryBus);
    lp.connect(this.reverbBus);

    for (const midi of midiNotes) {
      const hz = MIDI_TO_HZ(midi);
      for (const detune of [-7.5, 7.5]) {
        const osc = ctx.createOscillator();
        osc.type = 'sawtooth';
        osc.frequency.value = hz;
        osc.detune.value = detune;
        const vg = ctx.createGain();
        vg.gain.value = 0.14;
        osc.connect(vg);
        vg.connect(g);
        osc.start(start);
        osc.stop(start + dur + 0.08);
      }
    }
  }

  /** Subtle formant-filtered gothic choir vowel hum ("Ah" / "Oo") */
  private playChoirHum(midi: number, start: number, dur: number, amp: number): void {
    if (!this.ctx || !this.reverbBus) return;
    const ctx = this.ctx;
    const hz = MIDI_TO_HZ(midi);

    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, start);
    g.gain.linearRampToValueAtTime(amp, start + Math.min(1.6, dur * 0.3));
    g.gain.exponentialRampToValueAtTime(0.0001, start + dur);

    const f1 = ctx.createBiquadFilter();
    f1.type = 'bandpass';
    f1.frequency.value = 540;
    f1.Q.value = 3.2;

    const f2 = ctx.createBiquadFilter();
    f2.type = 'bandpass';
    f2.frequency.value = 1040;
    f2.Q.value = 4.5;

    const out = ctx.createGain();
    out.gain.value = 0.9;
    f1.connect(out);
    f2.connect(out);
    out.connect(g);
    g.connect(this.reverbBus);

    for (const det of [-6, 6]) {
      const osc = ctx.createOscillator();
      osc.type = 'sawtooth';
      osc.frequency.value = hz;
      osc.detune.value = det;
      osc.connect(f1);
      osc.connect(f2);
      osc.start(start);
      osc.stop(start + dur + 0.1);
    }

    // Gentle breath air
    if (this.noiseBuffer) {
      const air = ctx.createBufferSource();
      air.buffer = this.noiseBuffer;
      air.loop = true;
      const ag = ctx.createGain();
      ag.gain.value = 0.12;
      air.connect(ag);
      ag.connect(f2);
      air.start(start);
      air.stop(start + dur + 0.1);
    }
  }

  /** Bowed low cello pulse for boss combat momentum */
  private playCelloOstinato(hz: number, start: number, dur: number, amp: number): void {
    if (!this.ctx || !this.dryBus || !this.reverbBus) return;
    const ctx = this.ctx;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, start);
    g.gain.linearRampToValueAtTime(amp, start + 0.032);
    g.gain.exponentialRampToValueAtTime(0.0001, start + dur);

    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.setValueAtTime(920, start);
    lp.frequency.exponentialRampToValueAtTime(320, start + dur);

    g.connect(lp);
    lp.connect(this.dryBus);
    lp.connect(this.reverbBus);

    const o1 = ctx.createOscillator();
    o1.type = 'sawtooth';
    o1.frequency.value = hz;
    o1.detune.value = -4;

    const o2 = ctx.createOscillator();
    o2.type = 'triangle';
    o2.frequency.value = hz * 0.5;

    o1.connect(g);
    o2.connect(g);
    o1.start(start);
    o2.start(start);
    o1.stop(start + dur + 0.05);
    o2.stop(start + dur + 0.05);
  }

  /** Melancholic plucked gothic harp / pipe chime motif */
  private playHarpOrPipeNote(hz: number, start: number, dur: number, amp: number): void {
    if (!this.ctx || !this.dryBus || !this.reverbBus) return;
    const ctx = this.ctx;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, start);
    g.gain.linearRampToValueAtTime(amp, start + 0.02);
    g.gain.exponentialRampToValueAtTime(0.0001, start + dur);

    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.setValueAtTime(2200, start);
    lp.frequency.exponentialRampToValueAtTime(580, start + dur);

    g.connect(lp);
    lp.connect(this.dryBus);
    lp.connect(this.reverbBus);

    const o1 = ctx.createOscillator();
    o1.type = 'triangle';
    o1.frequency.value = hz;
    const o2 = ctx.createOscillator();
    o2.type = 'sine';
    o2.frequency.value = hz * 2;
    const g2 = ctx.createGain();
    g2.gain.value = 0.22;

    o1.connect(g);
    o2.connect(g2);
    g2.connect(g);
    o1.start(start);
    o2.start(start);
    o1.stop(start + dur + 0.05);
    o2.stop(start + dur + 0.05);
  }

  /** Deep muffled orchestral timpani strike */
  private triggerTimpani(hz: number, start: number, amp: number): void {
    if (!this.ctx || !this.dryBus || !this.reverbBus) return;
    const ctx = this.ctx;
    const osc = ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(hz * 1.42, start);
    osc.frequency.exponentialRampToValueAtTime(hz, start + 0.09);

    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, start);
    g.gain.linearRampToValueAtTime(amp, start + 0.012);
    g.gain.exponentialRampToValueAtTime(0.0001, start + 0.56);

    osc.connect(g);
    g.connect(this.dryBus);
    g.connect(this.reverbBus);
    osc.start(start);
    osc.stop(start + 0.6);

    if (this.noiseBuffer) {
      const m = ctx.createBufferSource();
      m.buffer = this.noiseBuffer;
      const bp = ctx.createBiquadFilter();
      bp.type = 'lowpass';
      bp.frequency.value = 340;
      const mg = ctx.createGain();
      mg.gain.setValueAtTime(amp * 0.45, start);
      mg.gain.exponentialRampToValueAtTime(0.0001, start + 0.08);
      m.connect(bp);
      bp.connect(mg);
      mg.connect(this.dryBus);
      m.start(start);
      m.stop(start + 0.1);
    }
  }

  /** Distant soft bronze church bell partial toll */
  private triggerCathedralBell(baseHz: number, start: number, amp: number): void {
    if (!this.ctx || !this.reverbBus) return;
    const ctx = this.ctx;
    const partials: Array<[number, number, number]> = [
      [0.5, 0.5, 5.2],
      [1.0, 0.85, 4.4],
      [1.183, 0.42, 3.6], // minor third hum
      [1.506, 0.25, 2.8],
      [2.0, 0.2, 2.2],
    ];
    for (const [ratio, w, decay] of partials) {
      const osc = ctx.createOscillator();
      osc.type = 'sine';
      osc.frequency.value = baseHz * ratio;
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.0001, start);
      g.gain.linearRampToValueAtTime(amp * w, start + 0.015);
      g.gain.exponentialRampToValueAtTime(0.0001, start + decay);
      osc.connect(g);
      g.connect(this.reverbBus);
      osc.start(start);
      osc.stop(start + decay + 0.1);
    }
  }
}
