/**
 * Original procedural winter-royal ambient music engine (Web Audio API).
 * Zero external audio files, zero third-party samples, 100% original synthesis.
 */

class RoyalAmbientAudio {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private padOscs: OscillatorNode[] = [];
  private melodyTimer: number | null = null;
  private step = 0;
  private playing = false;

  // Soft D-major/Lydian-inspired winter music box frequencies (original sequence)
  private readonly sequence = [
    587.33, 0, 659.25, 739.99, 0, 880.0, 739.99, 0,
    659.25, 0, 587.33, 554.37, 0, 440.0, 587.33, 0,
    739.99, 0, 880.0, 987.77, 0, 880.0, 739.99, 0,
    659.25, 587.33, 0, 493.88, 0, 587.33, 0, 0,
  ];

  // Warm low velvet chord roots (D3, A2, B2, G2)
  private readonly padRoots = [146.83, 110.0, 123.47, 98.0];

  isPlaying(): boolean {
    return this.playing;
  }

  start(): void {
    if (this.playing) return;
    const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;

    if (!this.ctx) {
      this.ctx = new AudioCtx();
    }
    if (this.ctx.state === 'suspended') {
      void this.ctx.resume();
    }

    const now = this.ctx.currentTime;
    const master = this.ctx.createGain();
    master.gain.setValueAtTime(0.0001, now);
    master.gain.exponentialRampToValueAtTime(0.22, now + 1.4);

    // Gentle low-pass warmth so bells never sound harsh
    const warmth = this.ctx.createBiquadFilter();
    warmth.type = 'lowpass';
    warmth.frequency.setValueAtTime(1650, now);

    warmth.connect(master);
    master.connect(this.ctx.destination);
    this.masterGain = master;

    // Subtle royal velvet pad (two detuned soft sine/triangle voices)
    this.padOscs = [];
    for (const [freq, type, gainVal] of [
      [146.83, 'sine', 0.14],
      [220.0, 'sine', 0.08],
      [293.66, 'triangle', 0.035],
    ] as const) {
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(freq, now);
      g.gain.setValueAtTime(gainVal, now);
      osc.connect(g);
      g.connect(warmth);
      osc.start(now);
      this.padOscs.push(osc);
    }

    // Soft music-box chime scheduler
    this.step = 0;
    this.melodyTimer = window.setInterval(() => {
      if (!this.ctx || !this.playing) return;
      const t = this.ctx.currentTime;
      const freq = this.sequence[this.step % this.sequence.length];

      // Slowly shift the warm bass pad every 8 notes
      if (this.step % 8 === 0 && this.padOscs[0]) {
        const root = this.padRoots[Math.floor(this.step / 8) % this.padRoots.length];
        this.padOscs[0].frequency.exponentialRampToValueAtTime(root, t + 1.8);
        this.padOscs[1]?.frequency.exponentialRampToValueAtTime(root * 1.5, t + 1.8);
      }

      if (freq > 0) {
        const osc = this.ctx.createOscillator();
        const overtone = this.ctx.createOscillator();
        const env = this.ctx.createGain();

        osc.type = 'sine';
        osc.frequency.setValueAtTime(freq, t);
        overtone.type = 'triangle';
        overtone.frequency.setValueAtTime(freq * 2, t);

        const overGain = this.ctx.createGain();
        overGain.gain.setValueAtTime(0.08, t);

        env.gain.setValueAtTime(0.0001, t);
        env.gain.exponentialRampToValueAtTime(0.11, t + 0.04);
        env.gain.exponentialRampToValueAtTime(0.0001, t + 2.1);

        osc.connect(env);
        overtone.connect(overGain);
        overGain.connect(env);
        env.connect(warmth);

        osc.start(t);
        overtone.start(t);
        osc.stop(t + 2.2);
        overtone.stop(t + 2.2);
      }

      this.step += 1;
    }, 640);

    this.playing = true;
  }

  stop(): void {
    if (!this.playing) return;
    this.playing = false;

    if (this.melodyTimer !== null) {
      window.clearInterval(this.melodyTimer);
      this.melodyTimer = null;
    }

    if (this.ctx && this.masterGain) {
      const now = this.ctx.currentTime;
      const gain = this.masterGain;
      gain.gain.cancelScheduledValues(now);
      gain.gain.setValueAtTime(Math.max(gain.gain.value, 0.0001), now);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.45);
      const oscs = [...this.padOscs];
      this.padOscs = [];
      window.setTimeout(() => {
        for (const o of oscs) {
          try {
            o.stop();
          } catch {
            // Already stopped
          }
        }
        gain.disconnect();
      }, 500);
    }
  }

  toggle(): boolean {
    if (this.playing) {
      this.stop();
      return false;
    }
    this.start();
    return true;
  }
}

export const royalAudio = new RoyalAmbientAudio();
