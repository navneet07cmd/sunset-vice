import type { WeaponId } from '../types';

export const RADIO_STATIONS = [
  'SUNSET FM 104.5',
  'NEON DRIVE 98.1',
  'RADIO OFF',
] as const;

export class SoundEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private engineOsc: OscillatorNode | null = null;
  private engineGain: GainNode | null = null;
  private sirenOsc: OscillatorNode | null = null;
  private sirenGain: GainNode | null = null;
  private screechGain: GainNode | null = null;
  private rainGain: GainNode | null = null;
  private noiseBuffer: AudioBuffer | null = null;

  public muted = false;
  public radioStationIndex = 0;
  private radioStepTimer = 0;
  private radioNoteIndex = 0;
  private sirenPhase = 0;

  public unlock(): void {
    if (this.ctx) {
      if (this.ctx.state === 'suspended') {
        void this.ctx.resume();
      }
      return;
    }
    const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;

    try {
      this.ctx = new AudioCtx();
      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.value = this.muted ? 0 : 0.42;
      this.masterGain.connect(this.ctx.destination);

      // Shared white noise buffer for gunshots, drift screech, collisions
      const sampleRate = this.ctx.sampleRate;
      const length = sampleRate * 1.5;
      this.noiseBuffer = this.ctx.createBuffer(1, length, sampleRate);
      const data = this.noiseBuffer.getChannelData(0);
      for (let i = 0; i < length; i++) {
        data[i] = Math.random() * 2 - 1;
      }

      // Continuous engine synth loop (silent until driving)
      this.engineOsc = this.ctx.createOscillator();
      this.engineOsc.type = 'sawtooth';
      this.engineOsc.frequency.value = 55;
      const engineFilter = this.ctx.createBiquadFilter();
      engineFilter.type = 'lowpass';
      engineFilter.frequency.value = 260;
      this.engineGain = this.ctx.createGain();
      this.engineGain.gain.value = 0;
      this.engineOsc.connect(engineFilter);
      engineFilter.connect(this.engineGain);
      this.engineGain.connect(this.masterGain);
      this.engineOsc.start();

      // Continuous police siren oscillator (silent when wanted == 0)
      this.sirenOsc = this.ctx.createOscillator();
      this.sirenOsc.type = 'triangle';
      this.sirenOsc.frequency.value = 640;
      this.sirenGain = this.ctx.createGain();
      this.sirenGain.gain.value = 0;
      this.sirenOsc.connect(this.sirenGain);
      this.sirenGain.connect(this.masterGain);
      this.sirenOsc.start();

      // Continuous tire screech noise loop (silent until drifting)
      const screechSrc = this.ctx.createBufferSource();
      screechSrc.buffer = this.noiseBuffer;
      screechSrc.loop = true;
      const screechFilter = this.ctx.createBiquadFilter();
      screechFilter.type = 'bandpass';
      screechFilter.frequency.value = 1450;
      screechFilter.Q.value = 8;
      this.screechGain = this.ctx.createGain();
      this.screechGain.gain.value = 0;
      screechSrc.connect(screechFilter);
      screechFilter.connect(this.screechGain);
      this.screechGain.connect(this.masterGain);
      screechSrc.start();

      // Continuous soft monsoon rain ambience loop
      const rainSrc = this.ctx.createBufferSource();
      rainSrc.buffer = this.noiseBuffer;
      rainSrc.loop = true;
      const rainFilter = this.ctx.createBiquadFilter();
      rainFilter.type = 'lowpass';
      rainFilter.frequency.value = 1800;
      const rainHp = this.ctx.createBiquadFilter();
      rainHp.type = 'highpass';
      rainHp.frequency.value = 320;
      this.rainGain = this.ctx.createGain();
      this.rainGain.gain.value = 0;
      rainSrc.connect(rainFilter);
      rainFilter.connect(rainHp);
      rainHp.connect(this.rainGain);
      this.rainGain.connect(this.masterGain);
      rainSrc.start();
    } catch {
      this.ctx = null;
    }
  }

  public setMuted(muted: boolean): void {
    this.muted = muted;
    if (this.masterGain && this.ctx) {
      this.masterGain.gain.setTargetAtTime(muted ? 0 : 0.42, this.ctx.currentTime, 0.03);
    }
  }

  public silenceLoops(): void {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    this.engineGain?.gain.setTargetAtTime(0, t, 0.05);
    this.sirenGain?.gain.setTargetAtTime(0, t, 0.05);
    this.screechGain?.gain.setTargetAtTime(0, t, 0.05);
    this.rainGain?.gain.setTargetAtTime(0, t, 0.08);
  }

  public cycleRadioStation(): string {
    this.radioStationIndex = (this.radioStationIndex + 1) % RADIO_STATIONS.length;
    this.playTone(520, 0.05, 'sine', 0.14);
    return RADIO_STATIONS[this.radioStationIndex];
  }

  public getRadioStationName(): string {
    return RADIO_STATIONS[this.radioStationIndex];
  }

  public updateContinuous(
    dt: number,
    isDriving: boolean,
    vehicleSpeed: number,
    isDrifting: boolean,
    wantedStars: number,
    isPlaying: boolean,
    rainIntensity = 0,
  ): void {
    if (!this.ctx || !isPlaying) {
      this.silenceLoops();
      return;
    }
    const t = this.ctx.currentTime;

    // Engine rev pitch & gain
    if (this.engineOsc && this.engineGain) {
      const targetGain = isDriving ? 0.11 + Math.min(0.11, Math.abs(vehicleSpeed) * 0.004) : 0;
      const targetFreq = 48 + Math.min(135, Math.abs(vehicleSpeed) * 4.4);
      this.engineGain.gain.setTargetAtTime(targetGain, t, 0.06);
      this.engineOsc.frequency.setTargetAtTime(targetFreq, t, 0.06);
    }

    // Drift tire screech
    if (this.screechGain) {
      const screechLevel = isDriving && isDrifting ? 0.14 : 0;
      this.screechGain.gain.setTargetAtTime(screechLevel, t, 0.04);
    }

    // Dynamic Monsoon Rain ambience
    if (this.rainGain) {
      const targetRain = Math.max(0, Math.min(1, rainIntensity)) * 0.16;
      this.rainGain.gain.setTargetAtTime(targetRain, t, 0.25);
    }

    // Police wail/yelp siren
    if (this.sirenOsc && this.sirenGain) {
      if (wantedStars > 0) {
        this.sirenPhase += dt * (wantedStars >= 3 ? 3.8 : 2.1);
        const freq = 620 + Math.sin(this.sirenPhase) * 240;
        this.sirenOsc.frequency.setTargetAtTime(freq, t, 0.03);
        this.sirenGain.gain.setTargetAtTime(0.045 + wantedStars * 0.006, t, 0.08);
      } else {
        this.sirenGain.gain.setTargetAtTime(0, t, 0.1);
      }
    }

    // Procedural In-Car Synthwave Radio Groove
    if (isDriving && this.radioStationIndex < 2 && !this.muted) {
      this.radioStepTimer += dt;
      const stepDur = this.radioStationIndex === 0 ? 0.24 : 0.18;
      if (this.radioStepTimer >= stepDur) {
        this.radioStepTimer -= stepDur;
        const notes =
          this.radioStationIndex === 0
            ? [146.83, 220.0, 293.66, 261.63, 174.61, 220.0, 329.63, 293.66] // Sunset FM warm D-minor synth
            : [130.81, 196.0, 246.94, 261.63, 164.81, 196.0, 329.63, 246.94]; // Neon Drive C-maj7 arpeggio
        const freq = notes[this.radioNoteIndex % notes.length];
        this.radioNoteIndex++;
        this.playSynthNote(freq, stepDur * 0.85, this.radioStationIndex === 0 ? 'triangle' : 'sawtooth', 0.055);
      }
    }
  }

  public playGunshot(weapon: WeaponId): void {
    if (!this.ctx || !this.masterGain || !this.noiseBuffer) return;
    const t = this.ctx.currentTime;
    const pitchJitter = 0.92 + Math.random() * 0.16;

    // Noise burst crack
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = (weapon === 'smg' ? 1400 : weapon === 'carbine' ? 920 : 1150) * pitchJitter;
    filter.Q.value = 1.2;

    const gain = this.ctx.createGain();
    const dur = weapon === 'smg' ? 0.08 : weapon === 'carbine' ? 0.16 : 0.12;
    const peak = weapon === 'carbine' ? 0.55 : weapon === 'sidearm' ? 0.44 : 0.36;
    gain.gain.setValueAtTime(peak, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + dur);

    src.connect(filter);
    filter.connect(gain);
    gain.connect(this.masterGain);
    src.start(t);
    src.stop(t + dur + 0.02);

    // Low punch oscillator
    const osc = this.ctx.createOscillator();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime((weapon === 'carbine' ? 165 : 135) * pitchJitter, t);
    osc.frequency.exponentialRampToValueAtTime(36, t + 0.09);
    const oGain = this.ctx.createGain();
    oGain.gain.setValueAtTime(peak * 0.7, t);
    oGain.gain.exponentialRampToValueAtTime(0.001, t + 0.1);
    osc.connect(oGain);
    oGain.connect(this.masterGain);
    osc.start(t);
    osc.stop(t + 0.11);
  }

  public playReload(): void {
    this.playTone(340, 0.06, 'square', 0.14);
    window.setTimeout(() => this.playTone(540, 0.07, 'square', 0.16), 140);
  }

  public playHitMarker(isKill: boolean): void {
    this.playTone(isKill ? 980 : 720, isKill ? 0.1 : 0.045, 'triangle', isKill ? 0.24 : 0.16);
  }

  public playPunchSwing(): void {
    if (!this.ctx || !this.masterGain || !this.noiseBuffer) return;
    const t = this.ctx.currentTime;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const bp = this.ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.setValueAtTime(620, t);
    bp.frequency.exponentialRampToValueAtTime(220, t + 0.12);
    bp.Q.value = 1.6;
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.001, t);
    g.gain.linearRampToValueAtTime(0.18, t + 0.025);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.13);
    src.connect(bp);
    bp.connect(g);
    g.connect(this.masterGain);
    src.start(t);
    src.stop(t + 0.14);
  }

  public playPunchHit(heavy = false): void {
    if (!this.ctx || !this.masterGain || !this.noiseBuffer) return;
    const t = this.ctx.currentTime;
    // Low body thud
    const osc = this.ctx.createOscillator();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(heavy ? 125 : 155, t);
    osc.frequency.exponentialRampToValueAtTime(38, t + (heavy ? 0.14 : 0.09));
    const og = this.ctx.createGain();
    og.gain.setValueAtTime(heavy ? 0.52 : 0.36, t);
    og.gain.exponentialRampToValueAtTime(0.001, t + (heavy ? 0.16 : 0.11));
    osc.connect(og);
    og.connect(this.masterGain);
    osc.start(t);
    osc.stop(t + 0.18);

    // Crisp slap transient
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const lp = this.ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.value = heavy ? 1200 : 900;
    const ng = this.ctx.createGain();
    ng.gain.setValueAtTime(heavy ? 0.34 : 0.22, t);
    ng.gain.exponentialRampToValueAtTime(0.001, t + 0.075);
    src.connect(lp);
    lp.connect(ng);
    ng.connect(this.masterGain);
    src.start(t);
    src.stop(t + 0.085);
  }

  public playCarDoor(): void {
    this.playTone(125, 0.09, 'sawtooth', 0.24);
  }

  public playCollision(intensity: number): void {
    if (!this.ctx || !this.masterGain || !this.noiseBuffer) return;
    const t = this.ctx.currentTime;
    const vol = Math.min(0.5, 0.12 + intensity * 0.025);
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const lp = this.ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.value = 420;
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(vol, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.22);
    src.connect(lp);
    lp.connect(g);
    g.connect(this.masterGain);
    src.start(t);
    src.stop(t + 0.24);
  }

  public playJump(): void {
    if (!this.ctx || !this.masterGain) return;
    const t = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(190, t);
    osc.frequency.exponentialRampToValueAtTime(380, t + 0.11);
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.14, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.12);
    osc.connect(g);
    g.connect(this.masterGain);
    osc.start(t);
    osc.stop(t + 0.13);
  }

  public playDispatchChirp(): void {
    this.playTone(1180, 0.06, 'sine', 0.16);
    window.setTimeout(() => this.playTone(880, 0.09, 'sine', 0.16), 90);
  }

  public playTelegraphCue(): void {
    this.playTone(620, 0.08, 'sine', 0.11);
  }

  public playPlayerHurt(): void {
    this.playTone(95, 0.14, 'sawtooth', 0.28);
  }

  private playTone(freq: number, dur: number, type: OscillatorType, vol: number): void {
    if (!this.ctx || !this.masterGain) return;
    const t = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    osc.type = type;
    osc.frequency.setValueAtTime(freq * (0.94 + Math.random() * 0.12), t);
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(vol, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    osc.connect(g);
    g.connect(this.masterGain);
    osc.start(t);
    osc.stop(t + dur + 0.02);
  }

  private playSynthNote(freq: number, dur: number, type: OscillatorType, vol: number): void {
    if (!this.ctx || !this.masterGain) return;
    const t = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t);
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(950, t);
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.001, t);
    g.gain.linearRampToValueAtTime(vol, t + 0.02);
    g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    osc.connect(filter);
    filter.connect(g);
    g.connect(this.masterGain);
    osc.start(t);
    osc.stop(t + dur + 0.03);
  }

  public dispose(): void {
    this.silenceLoops();
    if (this.ctx) {
      void this.ctx.close();
      this.ctx = null;
    }
  }
}
