class RetroSoundEngine {
  private ctx: AudioContext | null = null;
  public muted: boolean = false;

  private ensureCtx(): AudioContext | null {
    if (this.muted) return null;
    if (typeof window === 'undefined') return null;
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (AudioCtx) {
        this.ctx = new AudioCtx();
      }
    }
    if (this.ctx && this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  private tone(freq: number, duration: number, type: OscillatorType = 'square', volume = 0.08, slideTo?: number, delay = 0) {
    const ctx = this.ensureCtx();
    if (!ctx) return;

    const now = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    if (slideTo) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), now + duration);
    }

    gain.gain.setValueAtTime(volume, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + duration);

    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + duration);
  }

  public playSwing() {
    this.tone(360, 0.09, 'triangle', 0.08, 120);
  }

  public playCast() {
    this.tone(520, 0.14, 'sine', 0.07, 880);
    this.tone(760, 0.12, 'triangle', 0.04, 420, 0.04);
  }

  public playHit(crit = false) {
    if (crit) {
      this.tone(180, 0.14, 'sawtooth', 0.11, 65);
      this.tone(620, 0.1, 'square', 0.06, 980, 0.02);
    } else {
      this.tone(160, 0.09, 'square', 0.08, 70);
    }
  }

  public playHurt() {
    this.tone(140, 0.16, 'sawtooth', 0.1, 55);
  }

  public playHeal() {
    this.tone(523.25, 0.1, 'sine', 0.07);
    this.tone(659.25, 0.1, 'sine', 0.07, undefined, 0.08);
    this.tone(783.99, 0.16, 'sine', 0.08, undefined, 0.16);
  }

  public playCoin() {
    this.tone(987.77, 0.06, 'square', 0.05);
    this.tone(1318.51, 0.14, 'square', 0.06, undefined, 0.06);
  }

  public playCraft() {
    this.tone(330, 0.06, 'triangle', 0.08);
    this.tone(440, 0.06, 'triangle', 0.08, undefined, 0.1);
    this.tone(660, 0.18, 'square', 0.07, undefined, 0.2);
  }

  public playLevelUp() {
    const notes = [440, 554.37, 659.25, 880];
    notes.forEach((n, idx) => {
      this.tone(n, 0.16, 'square', 0.06, undefined, idx * 0.09);
    });
  }

  public playAscend() {
    const notes = [523.25, 659.25, 783.99, 1046.5, 1318.5];
    notes.forEach((n, idx) => {
      this.tone(n, 0.22, 'triangle', 0.08, undefined, idx * 0.1);
    });
  }

  public playMarriage() {
    const notes = [523.25, 659.25, 783.99, 659.25, 1046.5];
    notes.forEach((n, idx) => {
      this.tone(n, 0.25, 'sine', 0.08, undefined, idx * 0.14);
    });
  }

  public playStep() {
    this.tone(95, 0.035, 'triangle', 0.025, 60);
  }
}

export const soundEngine = new RetroSoundEngine();
