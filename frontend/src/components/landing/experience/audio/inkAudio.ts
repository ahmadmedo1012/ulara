/**
 * Generative Web Audio Engine — Original synthesis, zero external audio files.
 * Muted by default; unlocked ONLY by explicit opt-in in Act 0 or header toggle.
 * Tuning: Maqam Rast (D4, E-half-flat -50c, F#4, G4, A4, B-half-flat -50c, C5, D5).
 */
export class InkAudioEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private filter: BiquadFilterNode | null = null;
  private reverb: ConvolverNode | null = null;
  /** §5.4: the analyser that feeds the header's four equalizer columns */
  private analyser: AnalyserNode | null = null;
  private levelBuf: Uint8Array<ArrayBuffer> | null = null;
  private droneOsc1: OscillatorNode | null = null;
  private droneOsc2: OscillatorNode | null = null;
  private enabled = false;
  private disposed = false;

  // Maqam Rast frequencies from D4 (293.66 Hz) with quarter-tone E-half-flat (-50c) and B-half-flat (-50c)
  private static readonly RAST_HZ = [
    293.66, // D4 (Tonic)
    320.24, // E half-flat (-50 cents)
    369.99, // F#4
    392.00, // G4
    440.00, // A4
    479.82, // B half-flat (-50 cents)
    523.25, // C5
    587.33, // D5
  ] as const;

  isEnabled(): boolean {
    return this.enabled;
  }

  enable(): boolean {
    if (this.disposed || typeof window === 'undefined') return false;
    const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return false;

    if (!this.ctx) {
      this.ctx = new AudioCtx();
      const compressor = this.ctx.createDynamicsCompressor();
      compressor.threshold.value = -14;
      compressor.ratio.value = 6;

      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.value = 0.0001;

      this.filter = this.ctx.createBiquadFilter();
      this.filter.type = 'lowpass';
      this.filter.frequency.value = 950;
      this.filter.Q.value = 1.1;

      this.reverb = this.buildImpulseReverb(this.ctx, 1.8);
      const wet = this.ctx.createGain();
      wet.gain.value = 0.28;

      this.filter.connect(this.masterGain);
      this.filter.connect(this.reverb);
      this.reverb.connect(wet);
      wet.connect(this.masterGain);
      this.masterGain.connect(compressor);
      compressor.connect(this.ctx.destination);
      this.analyser = this.ctx.createAnalyser();
      this.analyser.fftSize = 64;
      this.levelBuf = new Uint8Array(this.analyser.fftSize);
      compressor.connect(this.analyser);

      this.startDrone();
    }

    if (this.ctx.state === 'suspended') {
      void this.ctx.resume();
    }
    const now = this.ctx.currentTime;
    this.masterGain?.gain.cancelScheduledValues(now);
    this.masterGain?.gain.linearRampToValueAtTime(0.32, now + 0.35);
    this.enabled = true;
    try {
      localStorage.setItem('ulara-exp-audio', 'on');
    } catch { /* ignore */ }
    return true;
  }

  disable(): void {
    this.enabled = false;
    this.analyser?.disconnect();
    this.analyser = null;
    this.levelBuf = null;
    if (this.ctx && this.masterGain) {
      const now = this.ctx.currentTime;
      this.masterGain.gain.cancelScheduledValues(now);
      this.masterGain.gain.linearRampToValueAtTime(0.0001, now + 0.18);
    }
    try {
      localStorage.setItem('ulara-exp-audio', 'off');
    } catch { /* ignore */ }
  }

  toggle(): boolean {
    if (this.enabled) {
      this.disable();
      return false;
    }
    return this.enable();
  }

  /** RMS of the live output, 0..1 — the header equalizer's source. */
  level(): number {
    if (!this.enabled || !this.analyser || !this.levelBuf) return 0;
    this.analyser.getByteTimeDomainData(this.levelBuf);
    let sum = 0;
    for (const sample of this.levelBuf) {
      const v = (sample - 128) / 128;
      sum += v * v;
    }
    return Math.min(1, Math.sqrt(sum / this.levelBuf.length) * 3);
  }

  /** Modulate filter cutoff by ink stroke velocity (0..1) */
  modulateStroke(velocity01: number): void {
    if (!this.enabled || !this.ctx || !this.filter) return;
    const freq = 700 + Math.min(1, Math.max(0, velocity01)) * 2200;
    this.filter.frequency.setTargetAtTime(freq, this.ctx.currentTime, 0.06);
  }

  /** Oud-like pluck when a station is sealed or plate opened */
  playStationPluck(stationIndex: number): void {
    if (!this.enabled || !this.ctx || !this.filter) return;
    const ctx = this.ctx;
    const now = ctx.currentTime;
    const hz = InkAudioEngine.RAST_HZ[stationIndex % InkAudioEngine.RAST_HZ.length]!;

    const osc = ctx.createOscillator();
    const body = ctx.createBiquadFilter();
    const gain = ctx.createGain();

    osc.type = 'triangle';
    osc.frequency.setValueAtTime(hz, now);

    body.type = 'bandpass';
    body.frequency.setValueAtTime(hz * 1.8, now);
    body.Q.value = 2.2;

    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(0.22, now + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.0008, now + 0.75);

    osc.connect(body);
    body.connect(gain);
    gain.connect(this.filter);

    osc.start(now);
    osc.stop(now + 0.8);
  }

  /** Soft Ney breath + Daf pulse on act transition */
  playActTransition(act: number): void {
    if (!this.enabled || !this.ctx || !this.filter) return;
    const ctx = this.ctx;
    const now = ctx.currentTime;
    const hz = InkAudioEngine.RAST_HZ[(act * 2) % InkAudioEngine.RAST_HZ.length]!;

    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(hz * 0.5, now);

    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(0.14, now + 0.16);
    gain.gain.exponentialRampToValueAtTime(0.0008, now + 1.1);

    osc.connect(gain);
    gain.connect(this.filter);
    osc.start(now);
    osc.stop(now + 1.15);
  }

  private startDrone(): void {
    if (!this.ctx || !this.filter) return;
    const now = this.ctx.currentTime;
    const g = this.ctx.createGain();
    g.gain.value = 0.08;

    this.droneOsc1 = this.ctx.createOscillator();
    this.droneOsc1.type = 'sine';
    this.droneOsc1.frequency.setValueAtTime(146.83, now); // D3

    this.droneOsc2 = this.ctx.createOscillator();
    this.droneOsc2.type = 'triangle';
    this.droneOsc2.frequency.setValueAtTime(147.25, now); // gentle detune

    this.droneOsc1.connect(g);
    this.droneOsc2.connect(g);
    g.connect(this.filter);

    this.droneOsc1.start(now);
    this.droneOsc2.start(now);
  }

  private buildImpulseReverb(ctx: AudioContext, seconds: number): ConvolverNode {
    const length = Math.floor(ctx.sampleRate * seconds);
    const impulse = ctx.createBuffer(2, length, ctx.sampleRate);
    for (let ch = 0; ch < 2; ch++) {
      const data = impulse.getChannelData(ch);
      for (let i = 0; i < length; i++) {
        data[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / length, 2.6);
      }
    }
    const conv = ctx.createConvolver();
    conv.buffer = impulse;
    return conv;
  }

  dispose(): void {
    this.disposed = true;
    try {
      this.droneOsc1?.stop();
      this.droneOsc2?.stop();
      void this.ctx?.close();
    } catch { /* ignore */ }
    this.ctx = null;
  }
}
