import { AudioSettings, DistrictId, StealthState, WeatherType } from '../types';
import { DISTRICT_MAP } from '../../data/worldData';

/**
 * Adaptive procedural Web Audio API sound engine with independent volume buses
 * for Music, Effects, Ambient, and Dialogue cues. Zero external audio files.
 */
export class AdaptiveAudioEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private musicGain: GainNode | null = null;
  private sfxGain: GainNode | null = null;
  private ambientGain: GainNode | null = null;
  private dialogueGain: GainNode | null = null;

  private droneOscA: OscillatorNode | null = null;
  private droneOscB: OscillatorNode | null = null;
  private droneFilter: BiquadFilterNode | null = null;

  private rainGain: GainNode | null = null;
  private vehicleOsc: OscillatorNode | null = null;
  private vehicleGain: GainNode | null = null;

  private settings: AudioSettings;
  private isUnlocked = false;
  private musicTimer = 0;
  private currentStealth: StealthState = 'hidden';
  private currentDistrict: DistrictId = 'central';
  private chordStep = 0;

  constructor(initial: AudioSettings) {
    this.settings = { ...initial };
  }

  public unlock() {
    if (this.isUnlocked) {
      if (this.ctx && this.ctx.state === 'suspended') {
        void this.ctx.resume();
      }
      return;
    }
    try {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return;
      this.ctx = new AudioCtx();

      this.masterGain = this.ctx.createGain();
      this.masterGain.connect(this.ctx.destination);

      this.musicGain = this.ctx.createGain();
      this.sfxGain = this.ctx.createGain();
      this.ambientGain = this.ctx.createGain();
      this.dialogueGain = this.ctx.createGain();

      this.musicGain.connect(this.masterGain);
      this.sfxGain.connect(this.masterGain);
      this.ambientGain.connect(this.masterGain);
      this.dialogueGain.connect(this.masterGain);

      this.setupContinuousBeds();
      this.applySettings(this.settings);
      this.isUnlocked = true;
    } catch {
      // Headless or blocked audio context — fail silently
    }
  }

  private setupContinuousBeds() {
    if (!this.ctx || !this.ambientGain || !this.sfxGain) return;

    // Regional ambient harmonic drone
    this.droneFilter = this.ctx.createBiquadFilter();
    this.droneFilter.type = 'lowpass';
    this.droneFilter.frequency.value = 260;

    const droneMix = this.ctx.createGain();
    droneMix.gain.value = 0.14;
    this.droneFilter.connect(droneMix);
    droneMix.connect(this.ambientGain);

    this.droneOscA = this.ctx.createOscillator();
    this.droneOscA.type = 'sine';
    this.droneOscA.frequency.value = 55;
    this.droneOscA.connect(this.droneFilter);
    this.droneOscA.start();

    this.droneOscB = this.ctx.createOscillator();
    this.droneOscB.type = 'triangle';
    this.droneOscB.frequency.value = 110.2;
    this.droneOscB.connect(this.droneFilter);
    this.droneOscB.start();

    // Procedural rain noise buffer
    const bufLen = this.ctx.sampleRate * 2;
    const noiseBuf = this.ctx.createBuffer(1, bufLen, this.ctx.sampleRate);
    const data = noiseBuf.getChannelData(0);
    for (let i = 0; i < bufLen; i++) {
      data[i] = (Math.random() * 2 - 1) * 0.5;
    }
    const noiseSrc = this.ctx.createBufferSource();
    noiseSrc.buffer = noiseBuf;
    noiseSrc.loop = true;

    const rainFilter = this.ctx.createBiquadFilter();
    rainFilter.type = 'bandpass';
    rainFilter.frequency.value = 1400;
    rainFilter.Q.value = 0.8;

    this.rainGain = this.ctx.createGain();
    this.rainGain.gain.value = 0;
    noiseSrc.connect(rainFilter);
    rainFilter.connect(this.rainGain);
    this.rainGain.connect(this.ambientGain);
    noiseSrc.start();

    // Electric vehicle motor hum
    this.vehicleOsc = this.ctx.createOscillator();
    this.vehicleOsc.type = 'sawtooth';
    this.vehicleOsc.frequency.value = 72;
    const vFilter = this.ctx.createBiquadFilter();
    vFilter.type = 'lowpass';
    vFilter.frequency.value = 220;
    this.vehicleGain = this.ctx.createGain();
    this.vehicleGain.gain.value = 0;
    this.vehicleOsc.connect(vFilter);
    vFilter.connect(this.vehicleGain);
    this.vehicleGain.connect(this.sfxGain);
    this.vehicleOsc.start();
  }

  public applySettings(next: AudioSettings) {
    this.settings = { ...next };
    if (!this.ctx || !this.masterGain) return;
    const now = this.ctx.currentTime;
    this.masterGain.gain.setTargetAtTime(next.masterMuted ? 0 : 1, now, 0.05);
    this.musicGain?.gain.setTargetAtTime(next.music * 0.35, now, 0.06);
    this.sfxGain?.gain.setTargetAtTime(next.effects * 0.65, now, 0.04);
    this.ambientGain?.gain.setTargetAtTime(next.ambient * 0.5, now, 0.08);
    this.dialogueGain?.gain.setTargetAtTime(next.dialogue * 0.5, now, 0.05);
  }

  public setPaused(paused: boolean) {
    if (!this.ctx || !this.masterGain) return;
    const now = this.ctx.currentTime;
    this.masterGain.gain.setTargetAtTime(
      paused || this.settings.masterMuted ? 0 : 1,
      now,
      0.08
    );
  }

  public updateAdaptive(
    dt: number,
    district: DistrictId,
    weather: WeatherType,
    stealth: StealthState,
    vehicleSpeedAbs: number
  ) {
    if (!this.isUnlocked || !this.ctx || this.settings.masterMuted) return;
    const now = this.ctx.currentTime;

    if (district !== this.currentDistrict) {
      this.currentDistrict = district;
      const baseHz = DISTRICT_MAP[district]?.ambientTone ?? 110;
      this.droneOscA?.frequency.setTargetAtTime(baseHz * 0.5, now, 0.9);
      this.droneOscB?.frequency.setTargetAtTime(baseHz, now, 0.9);
    }

    this.currentStealth = stealth;
    const targetCutoff = stealth === 'detected' ? 680 : stealth === 'caution' ? 420 : 240;
    this.droneFilter?.frequency.setTargetAtTime(targetCutoff, now, 0.25);

    const targetRain = weather === 'eclipse_storm' ? 0.28 : weather === 'rain' ? 0.17 : 0;
    this.rainGain?.gain.setTargetAtTime(targetRain, now, 0.6);

    if (this.vehicleGain && this.vehicleOsc) {
      if (vehicleSpeedAbs > 0.2) {
        this.vehicleGain.gain.setTargetAtTime(Math.min(0.18, 0.04 + vehicleSpeedAbs * 0.005), now, 0.06);
        this.vehicleOsc.frequency.setTargetAtTime(64 + vehicleSpeedAbs * 5.2, now, 0.06);
      } else {
        this.vehicleGain.gain.setTargetAtTime(0, now, 0.08);
      }
    }

    // Generative non-repetitive ambient synth motif
    this.musicTimer -= dt;
    if (this.musicTimer <= 0) {
      this.playAdaptiveNote();
      this.musicTimer = this.currentStealth === 'detected' ? 0.55 : this.currentStealth === 'caution' ? 1.15 : 2.35;
    }
  }

  private playAdaptiveNote() {
    if (!this.ctx || !this.musicGain) return;
    // D-minor / Aeolian sci-fi mystery intervals
    const calmScale = [146.83, 174.61, 220.0, 261.63, 293.66, 329.63, 349.23];
    const tenseScale = [146.83, 155.56, 207.65, 220.0, 293.66];
    const scale = this.currentStealth === 'detected' ? tenseScale : calmScale;
    const note = scale[(this.chordStep * 3 + (this.chordStep % 2)) % scale.length];
    this.chordStep++;

    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const env = this.ctx.createGain();
    osc.type = this.currentStealth === 'detected' ? 'sawtooth' : 'sine';
    osc.frequency.setValueAtTime(note, now);

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = this.currentStealth === 'detected' ? 900 : 520;

    const dur = this.currentStealth === 'detected' ? 0.45 : 2.1;
    env.gain.setValueAtTime(0.001, now);
    env.gain.linearRampToValueAtTime(0.16, now + 0.08);
    env.gain.exponentialRampToValueAtTime(0.001, now + dur);

    osc.connect(filter);
    filter.connect(env);
    env.connect(this.musicGain);
    osc.start(now);
    osc.stop(now + dur + 0.05);
  }

  public playFootstep(sprinting: boolean) {
    if (!this.ctx || !this.sfxGain) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    const pitchJitter = 0.92 + Math.random() * 0.16;
    osc.type = 'triangle';
    osc.frequency.setValueAtTime((sprinting ? 135 : 105) * pitchJitter, now);
    osc.frequency.exponentialRampToValueAtTime(42, now + 0.065);
    gain.gain.setValueAtTime(sprinting ? 0.16 : 0.09, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.07);
    osc.connect(gain);
    gain.connect(this.sfxGain);
    osc.start(now);
    osc.stop(now + 0.08);
  }

  public playJump(isLand = false) {
    if (!this.ctx || !this.sfxGain) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'sine';
    if (isLand) {
      osc.frequency.setValueAtTime(110, now);
      osc.frequency.exponentialRampToValueAtTime(38, now + 0.12);
    } else {
      osc.frequency.setValueAtTime(140, now);
      osc.frequency.exponentialRampToValueAtTime(280, now + 0.11);
    }
    gain.gain.setValueAtTime(0.18, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.13);
    osc.connect(gain);
    gain.connect(this.sfxGain);
    osc.start(now);
    osc.stop(now + 0.14);
  }

  public playPulseDisruptor() {
    if (!this.ctx || !this.sfxGain) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(520, now);
    osc.frequency.exponentialRampToValueAtTime(75, now + 0.34);
    gain.gain.setValueAtTime(0.32, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.36);
    osc.connect(gain);
    gain.connect(this.sfxGain);
    osc.start(now);
    osc.stop(now + 0.38);
  }

  public playEnemyTelegraph() {
    if (!this.ctx || !this.sfxGain) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'square';
    osc.frequency.setValueAtTime(340, now);
    osc.frequency.linearRampToValueAtTime(720, now + 0.25);
    gain.gain.setValueAtTime(0.14, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.28);
    osc.connect(gain);
    gain.connect(this.sfxGain);
    osc.start(now);
    osc.stop(now + 0.3);
  }

  public playDamageHit() {
    if (!this.ctx || !this.sfxGain) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(160, now);
    osc.frequency.exponentialRampToValueAtTime(45, now + 0.22);
    gain.gain.setValueAtTime(0.35, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.24);
    osc.connect(gain);
    gain.connect(this.sfxGain);
    osc.start(now);
    osc.stop(now + 0.26);
  }

  public playDiscoveryChime(isMajor = false) {
    if (!this.ctx || !this.dialogueGain) return;
    const now = this.ctx.currentTime;
    const notes = isMajor ? [440, 554.37, 659.25, 880] : [440, 659.25];
    notes.forEach((hz, idx) => {
      if (!this.ctx || !this.dialogueGain) return;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'sine';
      const t = now + idx * 0.08;
      osc.frequency.setValueAtTime(hz, t);
      gain.gain.setValueAtTime(0.001, t);
      gain.gain.linearRampToValueAtTime(0.18, t + 0.03);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.45);
      osc.connect(gain);
      gain.connect(this.dialogueGain);
      osc.start(t);
      osc.stop(t + 0.5);
    });
  }

  public playUiClick() {
    if (!this.ctx || !this.sfxGain) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(760, now);
    osc.frequency.exponentialRampToValueAtTime(480, now + 0.04);
    gain.gain.setValueAtTime(0.08, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.045);
    osc.connect(gain);
    gain.connect(this.sfxGain);
    osc.start(now);
    osc.stop(now + 0.05);
  }

  public dispose() {
    try {
      this.droneOscA?.stop();
      this.droneOscB?.stop();
      this.vehicleOsc?.stop();
      void this.ctx?.close();
    } catch {
      // ignore
    }
    this.ctx = null;
    this.isUnlocked = false;
  }
}
