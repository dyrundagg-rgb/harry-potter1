export class TriwizardAudio {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private noiseBuffer: AudioBuffer | null = null;

  // Continuous wind loop
  private windSource: AudioBufferSourceNode | null = null;
  private windFilter: BiquadFilterNode | null = null;
  private windGain: GainNode | null = null;

  // Ceremonial music scheduler
  private musicTimer: number | null = null;
  private musicStep = 0;
  private isEnraged = false;
  private isPlayingState = false;
  private muted = false;

  public init(): void {
    if (this.ctx) {
      if (this.ctx.state === 'suspended') {
        void this.ctx.resume();
      }
      return;
    }
    const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;

    this.ctx = new AudioCtx();
    this.masterGain = this.ctx.createGain();
    this.masterGain.gain.value = this.muted ? 0 : 0.65;
    this.masterGain.connect(this.ctx.destination);

    // Pre-generate 2-second white noise buffer
    const sampleRate = this.ctx.sampleRate;
    const len = sampleRate * 2;
    this.noiseBuffer = this.ctx.createBuffer(1, len, sampleRate);
    const data = this.noiseBuffer.getChannelData(0);
    for (let i = 0; i < len; i++) {
      data[i] = Math.random() * 2 - 1;
    }

    this.setupWindLoop();
    this.startMusicLoop();
  }

  private setupWindLoop(): void {
    if (!this.ctx || !this.masterGain || !this.noiseBuffer) return;

    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    src.loop = true;

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = 340;
    filter.Q.value = 1.4;

    const gain = this.ctx.createGain();
    gain.gain.value = 0.0;

    src.connect(filter);
    filter.connect(gain);
    gain.connect(this.masterGain);
    src.start();

    this.windSource = src;
    this.windFilter = filter;
    this.windGain = gain;
  }

  public setMuted(muted: boolean): void {
    this.muted = muted;
    if (this.masterGain && this.ctx) {
      this.masterGain.gain.setTargetAtTime(muted ? 0 : 0.65, this.ctx.currentTime, 0.08);
    }
  }

  public isMuted(): boolean {
    return this.muted;
  }

  public setPlayingState(playing: boolean, enraged: boolean): void {
    this.isPlayingState = playing;
    this.isEnraged = enraged;
    if (!playing && this.windGain && this.ctx) {
      this.windGain.gain.setTargetAtTime(0.015, this.ctx.currentTime, 0.2);
    }
  }

  public updateWind(speedRatio: number, boosting: boolean): void {
    if (!this.ctx || !this.windGain || !this.windFilter) return;
    if (!this.isPlayingState) return;
    const t = this.ctx.currentTime;
    const targetGain = Math.min(0.28, 0.025 + speedRatio * 0.14 + (boosting ? 0.1 : 0));
    const targetFreq = 260 + speedRatio * 750 + (boosting ? 420 : 0);
    this.windGain.gain.setTargetAtTime(targetGain, t, 0.08);
    this.windFilter.frequency.setTargetAtTime(targetFreq, t, 0.08);
  }

  private startMusicLoop(): void {
    if (this.musicTimer !== null) return;
    // Ceremonial Triwizard brass/harp progression (D minor heroic / Dorian)
    const chords = [
      [146.83, 220.0, 293.66, 349.23], // Dm
      [130.81, 196.0, 261.63, 329.63], // C
      [116.54, 174.61, 233.08, 293.66], // Bb
      [130.81, 196.0, 261.63, 392.0], // Csus/G
    ];
    const melody = [
      587.33, 659.25, 698.46, 587.33, 523.25, 587.33, 440.0, 523.25,
      587.33, 698.46, 783.99, 880.0, 783.99, 698.46, 659.25, 523.25,
    ];

    const stepTick = () => {
      if (this.ctx && this.masterGain && !this.muted && this.ctx.state === 'running') {
        const now = this.ctx.currentTime;
        const barIdx = Math.floor(this.musicStep / 4) % chords.length;
        const chord = chords[barIdx];

        // On beat 0 of bar: warm brass/string pad chord
        if (this.musicStep % 4 === 0) {
          chord.forEach((freq, idx) => {
            if (!this.ctx || !this.masterGain) return;
            const osc = this.ctx.createOscillator();
            const gain = this.ctx.createGain();
            const filter = this.ctx.createBiquadFilter();
            osc.type = idx === 0 ? 'sawtooth' : 'triangle';
            osc.frequency.setValueAtTime(freq * (this.isEnraged ? 1 : 1), now);
            filter.type = 'lowpass';
            filter.frequency.setValueAtTime(this.isEnraged ? 900 : 620, now);

            const vol = this.isPlayingState ? (idx === 0 ? 0.055 : 0.032) : 0.025;
            const dur = this.isEnraged ? 1.1 : 1.7;
            gain.gain.setValueAtTime(0.0001, now);
            gain.gain.linearRampToValueAtTime(vol, now + 0.14);
            gain.gain.exponentialRampToValueAtTime(0.0001, now + dur);

            osc.connect(filter);
            filter.connect(gain);
            gain.connect(this.masterGain);
            osc.start(now);
            osc.stop(now + dur + 0.05);
          });
        }

        // Rhythmic timpani pulse when playing (faster when enraged!)
        if (this.isPlayingState && (this.isEnraged || this.musicStep % 2 === 0)) {
          const drumOsc = this.ctx.createOscillator();
          const drumGain = this.ctx.createGain();
          drumOsc.type = 'sine';
          drumOsc.frequency.setValueAtTime(this.isEnraged ? 96 : 82, now);
          drumOsc.frequency.exponentialRampToValueAtTime(36, now + 0.16);
          drumGain.gain.setValueAtTime(this.isEnraged ? 0.11 : 0.065, now);
          drumGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.2);
          drumOsc.connect(drumGain);
          drumGain.connect(this.masterGain);
          drumOsc.start(now);
          drumOsc.stop(now + 0.22);
        }

        // Ceremonial harp/bell motif
        const noteFreq = melody[this.musicStep % melody.length];
        const bellOsc = this.ctx.createOscillator();
        const bellGain = this.ctx.createGain();
        bellOsc.type = 'triangle';
        bellOsc.frequency.setValueAtTime(noteFreq, now);
        bellGain.gain.setValueAtTime(0.0001, now);
        bellGain.gain.linearRampToValueAtTime(this.isPlayingState ? 0.035 : 0.022, now + 0.02);
        bellGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.45);
        bellOsc.connect(bellGain);
        bellGain.connect(this.masterGain);
        bellOsc.start(now);
        bellOsc.stop(now + 0.48);

        this.musicStep++;
      }

      const intervalMs = this.isEnraged ? 280 : 420;
      this.musicTimer = window.setTimeout(stepTick, intervalMs);
    };

    this.musicTimer = window.setTimeout(stepTick, 350);
  }

  public playWingFlap(proximity = 1): void {
    if (!this.ctx || !this.masterGain || !this.noiseBuffer || this.muted) return;
    const now = this.ctx.currentTime;
    const vol = Math.max(0.03, Math.min(0.28, 0.26 * proximity));

    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(240, now);
    filter.frequency.exponentialRampToValueAtTime(85, now + 0.34);

    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(vol, now + 0.06);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.38);

    src.connect(filter);
    filter.connect(gain);
    gain.connect(this.masterGain);
    src.start(now);
    src.stop(now + 0.4);
  }

  public playDragonRoar(enraged = false): void {
    if (!this.ctx || !this.masterGain || !this.noiseBuffer || this.muted) return;
    const now = this.ctx.currentTime;
    const dur = enraged ? 1.45 : 1.15;

    // Deep guttural oscillator
    const osc = this.ctx.createOscillator();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(enraged ? 128 : 98, now);
    osc.frequency.exponentialRampToValueAtTime(52, now + dur);

    // Growl vibrato
    const lfo = this.ctx.createOscillator();
    const lfoGain = this.ctx.createGain();
    lfo.frequency.value = 26;
    lfoGain.gain.value = 18;
    lfo.connect(lfoGain);
    lfoGain.connect(osc.frequency);

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(enraged ? 440 : 320, now);
    filter.frequency.exponentialRampToValueAtTime(160, now + dur);
    filter.Q.value = 2.2;

    const oscGain = this.ctx.createGain();
    oscGain.gain.setValueAtTime(0.001, now);
    oscGain.gain.linearRampToValueAtTime(0.24, now + 0.12);
    oscGain.gain.exponentialRampToValueAtTime(0.0001, now + dur);

    osc.connect(filter);
    filter.connect(oscGain);
    oscGain.connect(this.masterGain);

    // Breath roar noise layer
    const nSrc = this.ctx.createBufferSource();
    nSrc.buffer = this.noiseBuffer;
    const nFilter = this.ctx.createBiquadFilter();
    nFilter.type = 'bandpass';
    nFilter.frequency.setValueAtTime(620, now);
    nFilter.frequency.exponentialRampToValueAtTime(220, now + dur);
    const nGain = this.ctx.createGain();
    nGain.gain.setValueAtTime(0.001, now);
    nGain.gain.linearRampToValueAtTime(0.2, now + 0.1);
    nGain.gain.exponentialRampToValueAtTime(0.0001, now + dur);

    nSrc.connect(nFilter);
    nFilter.connect(nGain);
    nGain.connect(this.masterGain);

    lfo.start(now);
    osc.start(now);
    nSrc.start(now);
    lfo.stop(now + dur + 0.05);
    osc.stop(now + dur + 0.05);
    nSrc.stop(now + dur + 0.05);
  }

  public playFireBreath(): void {
    if (!this.ctx || !this.masterGain || !this.noiseBuffer || this.muted) return;
    const now = this.ctx.currentTime;

    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(1250, now);
    filter.frequency.exponentialRampToValueAtTime(340, now + 0.65);
    filter.Q.value = 0.9;

    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(0.28, now + 0.06);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.68);

    src.connect(filter);
    filter.connect(gain);
    gain.connect(this.masterGain);
    src.start(now);
    src.stop(now + 0.72);
  }

  public playCrowdReaction(kind: 'cheer' | 'gasp' | 'applause' | 'victory'): void {
    if (!this.ctx || !this.masterGain || !this.noiseBuffer || this.muted) return;
    const now = this.ctx.currentTime;
    const dur = kind === 'victory' ? 2.4 : kind === 'cheer' ? 1.5 : 0.95;

    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    if (kind === 'gasp') {
      filter.frequency.setValueAtTime(950, now);
      filter.frequency.exponentialRampToValueAtTime(480, now + dur);
    } else {
      filter.frequency.setValueAtTime(720, now);
      filter.frequency.linearRampToValueAtTime(1280, now + dur * 0.45);
      filter.frequency.linearRampToValueAtTime(840, now + dur);
    }
    filter.Q.value = 1.6;

    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(kind === 'victory' ? 0.24 : 0.16, now + 0.18);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + dur);

    src.connect(filter);
    filter.connect(gain);
    gain.connect(this.masterGain);
    src.start(now);
    src.stop(now + dur + 0.05);
  }

  public playEggGrab(): void {
    if (!this.ctx || !this.masterGain || this.muted) return;
    const now = this.ctx.currentTime;
    const notes = [587.33, 739.99, 880.0, 1174.66];
    notes.forEach((f, i) => {
      if (!this.ctx || !this.masterGain) return;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(f, now + i * 0.07);
      gain.gain.setValueAtTime(0.001, now + i * 0.07);
      gain.gain.linearRampToValueAtTime(0.16, now + i * 0.07 + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + i * 0.07 + 0.7);
      osc.connect(gain);
      gain.connect(this.masterGain);
      osc.start(now + i * 0.07);
      osc.stop(now + i * 0.07 + 0.75);
    });
  }

  public playHit(): void {
    if (!this.ctx || !this.masterGain || !this.noiseBuffer || this.muted) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(140, now);
    osc.frequency.exponentialRampToValueAtTime(34, now + 0.28);
    g.gain.setValueAtTime(0.35, now);
    g.gain.exponentialRampToValueAtTime(0.0001, now + 0.3);
    osc.connect(g);
    g.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.32);
  }

  public playStadiumCelebration(): void {
    if (!this.ctx || !this.masterGain || !this.noiseBuffer || this.muted) return;
    const now = this.ctx.currentTime;
    const dur = 4.2;

    // Layer 1: Massive roaring crowd swell across the colosseum
    const roarSrc = this.ctx.createBufferSource();
    roarSrc.buffer = this.noiseBuffer;
    roarSrc.loop = true;

    const roarFilter = this.ctx.createBiquadFilter();
    roarFilter.type = 'bandpass';
    roarFilter.frequency.setValueAtTime(520, now);
    roarFilter.frequency.linearRampToValueAtTime(1180, now + 0.9);
    roarFilter.frequency.linearRampToValueAtTime(920, now + 2.8);
    roarFilter.frequency.linearRampToValueAtTime(560, now + dur);
    roarFilter.Q.value = 1.1;

    const roarGain = this.ctx.createGain();
    roarGain.gain.setValueAtTime(0.001, now);
    roarGain.gain.linearRampToValueAtTime(0.34, now + 0.35);
    roarGain.gain.setValueAtTime(0.32, now + 2.6);
    roarGain.gain.exponentialRampToValueAtTime(0.0001, now + dur);

    roarSrc.connect(roarFilter);
    roarFilter.connect(roarGain);
    roarGain.connect(this.masterGain);
    roarSrc.start(now);
    roarSrc.stop(now + dur + 0.05);

    // Layer 2: High-energy cheering & shouting peaks
    const shoutSrc = this.ctx.createBufferSource();
    shoutSrc.buffer = this.noiseBuffer;
    shoutSrc.loop = true;

    const shoutFilter = this.ctx.createBiquadFilter();
    shoutFilter.type = 'bandpass';
    shoutFilter.frequency.setValueAtTime(1650, now);
    shoutFilter.frequency.linearRampToValueAtTime(2200, now + 1.4);
    shoutFilter.Q.value = 1.8;

    const shoutGain = this.ctx.createGain();
    shoutGain.gain.setValueAtTime(0.001, now);
    shoutGain.gain.linearRampToValueAtTime(0.18, now + 0.45);
    shoutGain.gain.exponentialRampToValueAtTime(0.0001, now + 3.6);

    shoutSrc.connect(shoutFilter);
    shoutFilter.connect(shoutGain);
    shoutGain.connect(this.masterGain);
    shoutSrc.start(now);
    shoutSrc.stop(now + 3.7);
  }

  public playVictoryFanfare(): void {
    if (!this.ctx || !this.masterGain || this.muted) return;
    const now = this.ctx.currentTime;
    const fanfare = [
      { f: 440, t: 0, d: 0.25 },
      { f: 587.33, t: 0.18, d: 0.25 },
      { f: 659.25, t: 0.36, d: 0.25 },
      { f: 880, t: 0.56, d: 0.9 },
    ];
    fanfare.forEach(({ f, t, d }) => {
      if (!this.ctx || !this.masterGain) return;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(f, now + t);
      gain.gain.setValueAtTime(0.001, now + t);
      gain.gain.linearRampToValueAtTime(0.18, now + t + 0.04);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + t + d);
      osc.connect(gain);
      gain.connect(this.masterGain);
      osc.start(now + t);
      osc.stop(now + t + d + 0.05);
    });
    this.playCrowdReaction('victory');
  }

  public playDefeatSting(): void {
    if (!this.ctx || !this.masterGain || this.muted) return;
    const now = this.ctx.currentTime;
    [293.66, 261.63, 220.0, 146.83].forEach((f, i) => {
      if (!this.ctx || !this.masterGain) return;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'sawtooth';
      const filter = this.ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.value = 500;
      osc.frequency.setValueAtTime(f, now + i * 0.22);
      gain.gain.setValueAtTime(0.12, now + i * 0.22);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + i * 0.22 + 0.55);
      osc.connect(filter);
      filter.connect(gain);
      gain.connect(this.masterGain);
      osc.start(now + i * 0.22);
      osc.stop(now + i * 0.22 + 0.6);
    });
  }

  public playBagRustle(): void {
    if (!this.ctx || !this.masterGain || !this.noiseBuffer || this.muted) return;
    const now = this.ctx.currentTime;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(920, now);
    filter.frequency.linearRampToValueAtTime(1450, now + 0.35);
    filter.frequency.linearRampToValueAtTime(680, now + 0.8);
    filter.Q.value = 1.8;

    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(0.14, now + 0.14);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.85);

    src.connect(filter);
    filter.connect(gain);
    gain.connect(this.masterGain);
    src.start(now);
    src.stop(now + 0.9);
  }

  public playMiniDragonScreech(): void {
    if (!this.ctx || !this.masterGain || !this.noiseBuffer || this.muted) return;
    const now = this.ctx.currentTime;

    const osc = this.ctx.createOscillator();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(520, now);
    osc.frequency.exponentialRampToValueAtTime(840, now + 0.14);
    osc.frequency.exponentialRampToValueAtTime(340, now + 0.65);

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(1400, now);
    filter.Q.value = 2.4;

    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(0.16, now + 0.05);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.7);

    osc.connect(filter);
    filter.connect(gain);
    gain.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.72);

    // Tiny flame hiss
    const nSrc = this.ctx.createBufferSource();
    nSrc.buffer = this.noiseBuffer;
    const nFilter = this.ctx.createBiquadFilter();
    nFilter.type = 'highpass';
    nFilter.frequency.value = 1600;
    const nGain = this.ctx.createGain();
    nGain.gain.setValueAtTime(0.001, now + 0.08);
    nGain.gain.linearRampToValueAtTime(0.12, now + 0.16);
    nGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.55);
    nSrc.connect(nFilter);
    nFilter.connect(nGain);
    nGain.connect(this.masterGain);
    nSrc.start(now + 0.08);
    nSrc.stop(now + 0.6);
  }

  public dispose(): void {
    if (this.musicTimer !== null) {
      clearTimeout(this.musicTimer);
      this.musicTimer = null;
    }
    try {
      this.windSource?.stop();
    } catch {
      // ignore
    }
    if (this.ctx) {
      void this.ctx.close();
      this.ctx = null;
    }
  }
}
