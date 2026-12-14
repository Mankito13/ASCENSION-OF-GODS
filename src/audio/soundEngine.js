// Procedural Web Audio API Sound Engine (SFX + Upbeat Mythic Synth Music Loop)

export class SoundEngine {
  constructor(initialSettings = {}) {
    this.ctx = null;
    this.masterGain = null;
    this.sfxGain = null;
    this.musicGain = null;

    this.sfxVolume = initialSettings.sfxVolume ?? 0.8;
    this.musicVolume = initialSettings.musicVolume ?? 0.45;
    this.muted = initialSettings.muted ?? false;

    this.musicTimer = null;
    this.musicStep = 0;
    this.musicMode = 'sanctuary'; // 'sanctuary' | 'combat' | 'boss'
    this.noiseBuffer = null;
  }

  ensureContext() {
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) return false;
      this.ctx = new AudioCtx();

      this.masterGain = this.ctx.createGain();
      this.sfxGain = this.ctx.createGain();
      this.musicGain = this.ctx.createGain();

      this.sfxGain.connect(this.masterGain);
      this.musicGain.connect(this.masterGain);
      this.masterGain.connect(this.ctx.destination);

      this._createNoiseBuffer();
      this._applyVolumes();
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return true;
  }

  _createNoiseBuffer() {
    const sampleRate = this.ctx.sampleRate;
    const length = sampleRate * 1.0;
    const buffer = this.ctx.createBuffer(1, length, sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < length; i++) {
      data[i] = Math.random() * 2 - 1;
    }
    this.noiseBuffer = buffer;
  }

  _applyVolumes() {
    if (!this.masterGain) return;
    const now = this.ctx.currentTime;
    this.masterGain.gain.setTargetAtTime(this.muted ? 0 : 1, now, 0.02);
    this.sfxGain.gain.setTargetAtTime(this.sfxVolume, now, 0.02);
    this.musicGain.gain.setTargetAtTime(this.musicVolume * 0.42, now, 0.05);
  }

  setSfxVolume(v) {
    this.sfxVolume = Math.max(0, Math.min(1, v));
    this._applyVolumes();
  }

  setMusicVolume(v) {
    this.musicVolume = Math.max(0, Math.min(1, v));
    this._applyVolumes();
  }

  setMuted(m) {
    this.muted = Boolean(m);
    this._applyVolumes();
  }

  toggleMute() {
    this.setMuted(!this.muted);
    return this.muted;
  }

  // ==================== PROCEDURAL SFX ====================
  _playTone(freq, endFreq, duration, type = 'triangle', gainPeak = 0.25, delay = 0, target = null) {
    if (!this.ensureContext() || this.muted) return;
    const now = this.ctx.currentTime + delay;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(Math.max(20, freq), now);
    if (endFreq !== freq) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(20, endFreq), now + duration);
    }
    g.gain.setValueAtTime(0.001, now);
    g.gain.linearRampToValueAtTime(gainPeak, now + 0.01);
    g.gain.exponentialRampToValueAtTime(0.0008, now + duration);
    osc.connect(g);
    g.connect(target || this.sfxGain);
    osc.start(now);
    osc.stop(now + duration + 0.02);
  }

  _playNoise(duration, filterFreq = 1200, filterType = 'bandpass', gainPeak = 0.25, delay = 0) {
    if (!this.ensureContext() || this.muted || !this.noiseBuffer) return;
    const now = this.ctx.currentTime + delay;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;

    const filter = this.ctx.createBiquadFilter();
    filter.type = filterType;
    filter.frequency.setValueAtTime(filterFreq, now);
    filter.frequency.exponentialRampToValueAtTime(Math.max(80, filterFreq * 0.25), now + duration);

    const g = this.ctx.createGain();
    g.gain.setValueAtTime(gainPeak, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + duration);

    src.connect(filter);
    filter.connect(g);
    g.connect(this.sfxGain);
    src.start(now);
    src.stop(now + duration + 0.02);
  }

  playMelee(heavy = false) {
    this._playNoise(heavy ? 0.19 : 0.11, heavy ? 520 : 1400, 'bandpass', heavy ? 0.34 : 0.22);
    this._playTone(heavy ? 180 : 340, heavy ? 55 : 140, heavy ? 0.18 : 0.1, 'sawtooth', heavy ? 0.22 : 0.14);
  }

  playBow() {
    this._playTone(760, 260, 0.11, 'triangle', 0.22);
    this._playNoise(0.06, 2600, 'highpass', 0.12);
  }

  playSpore() {
    this._playTone(320, 620, 0.12, 'sine', 0.2);
    this._playTone(480, 740, 0.08, 'triangle', 0.12, 0.03);
  }

  playBombLaunch() {
    this._playTone(210, 460, 0.15, 'sine', 0.24);
    this._playNoise(0.1, 600, 'lowpass', 0.2);
  }

  playExplosion(big = false) {
    this._playNoise(big ? 0.55 : 0.32, big ? 420 : 680, 'lowpass', big ? 0.55 : 0.38);
    this._playTone(big ? 130 : 170, 28, big ? 0.52 : 0.28, 'sawtooth', big ? 0.35 : 0.26);
  }

  playBeam() {
    this._playTone(980, 320, 0.32, 'sawtooth', 0.24);
    this._playTone(1480, 660, 0.26, 'sine', 0.18);
    this._playNoise(0.24, 2400, 'bandpass', 0.18);
  }

  playGunshot(kind = 'pistol') {
    if (kind === 'smg') {
      this._playNoise(0.055, 2200, 'bandpass', 0.19);
      this._playTone(460, 145, 0.05, 'square', 0.12);
    } else if (kind === 'rifle') {
      this._playNoise(0.095, 1600, 'bandpass', 0.28);
      this._playTone(390, 92, 0.09, 'sawtooth', 0.20);
    } else if (kind === 'sniper') {
      this._playNoise(0.18, 2600, 'highpass', 0.34);
      this._playNoise(0.24, 720, 'lowpass', 0.32);
      this._playTone(860, 140, 0.19, 'sawtooth', 0.26);
      this._playTone(1320, 520, 0.14, 'triangle', 0.16, 0.03);
    } else if (kind === 'shotgun') {
      this._playNoise(0.22, 920, 'lowpass', 0.44);
      this._playNoise(0.14, 1900, 'bandpass', 0.28);
      this._playTone(195, 42, 0.20, 'sawtooth', 0.32);
    } else if (kind === 'rocket') {
      this._playNoise(0.26, 850, 'bandpass', 0.32);
      this._playTone(230, 580, 0.22, 'sawtooth', 0.22);
      this._playTone(160, 75, 0.14, 'sine', 0.24);
    } else if (kind === 'laser') {
      this._playTone(1520, 440, 0.16, 'sine', 0.22);
      this._playTone(2120, 780, 0.12, 'triangle', 0.16);
      this._playNoise(0.08, 3400, 'highpass', 0.11);
    } else if (kind === 'railgun') {
      this._playTone(165, 34, 0.36, 'sawtooth', 0.34);
      this._playTone(1880, 290, 0.30, 'sawtooth', 0.24);
      this._playTone(2600, 920, 0.20, 'triangle', 0.18, 0.02);
      this._playNoise(0.28, 2200, 'bandpass', 0.30);
    } else {
      // Crisp tactical pistol crack
      this._playNoise(0.08, 1950, 'bandpass', 0.25);
      this._playTone(540, 125, 0.08, 'triangle', 0.20);
    }
  }

  playFreeze() {
    this._playTone(1480, 2240, 0.14, 'triangle', 0.20);
    this._playTone(960, 1680, 0.18, 'sine', 0.16, 0.03);
    this._playNoise(0.14, 3400, 'highpass', 0.18);
  }

  playPoison() {
    this._playTone(280, 460, 0.16, 'sine', 0.18);
    this._playTone(410, 240, 0.20, 'triangle', 0.14, 0.05);
    this._playNoise(0.18, 900, 'bandpass', 0.16);
  }

  playRoot() {
    this._playTone(720, 220, 0.16, 'sawtooth', 0.22);
    this._playTone(1180, 420, 0.14, 'square', 0.15, 0.02);
    this._playNoise(0.14, 2400, 'bandpass', 0.20);
  }

  playHit() {
    this._playTone(240, 95, 0.07, 'square', 0.14);
  }

  playCrit() {
    this._playTone(620, 1180, 0.13, 'triangle', 0.28);
    this._playTone(930, 1560, 0.15, 'sine', 0.22, 0.03);
    this._playNoise(0.08, 3200, 'highpass', 0.16);
  }

  playCrateBreak() {
    this._playNoise(0.16, 950, 'bandpass', 0.26);
    this._playTone(190, 70, 0.12, 'square', 0.16);
  }

  playManaPickup() {
    this._playTone(720, 1080, 0.09, 'sine', 0.16);
  }

  playHeal() {
    this._playTone(523, 659, 0.14, 'sine', 0.22, 0);
    this._playTone(659, 784, 0.16, 'sine', 0.22, 0.08);
    this._playTone(784, 1046, 0.2, 'triangle', 0.2, 0.16);
  }

  playAbilityCast() {
    this._playTone(330, 880, 0.22, 'sawtooth', 0.22);
    this._playTone(440, 1174, 0.28, 'triangle', 0.24, 0.05);
    this._playNoise(0.18, 1800, 'bandpass', 0.2);
  }

  playAbilityReady() {
    this._playTone(659, 880, 0.12, 'sine', 0.16, 0);
    this._playTone(880, 1318, 0.18, 'triangle', 0.18, 0.09);
  }

  playChestOpen() {
    const notes = [523, 659, 784, 1046];
    notes.forEach((f, i) => this._playTone(f, f * 1.01, 0.18, 'triangle', 0.24, i * 0.07));
  }

  playWeaponSwap() {
    this._playTone(360, 540, 0.07, 'triangle', 0.18);
    this._playTone(540, 420, 0.06, 'sine', 0.12, 0.05);
  }

  playShieldDamage() {
    this._playTone(520, 190, 0.16, 'sawtooth', 0.26);
    this._playNoise(0.12, 2200, 'highpass', 0.2);
  }

  playShieldRegen() {
    this._playTone(440, 740, 0.16, 'sine', 0.16);
  }

  playShieldBreak() {
    this._playNoise(0.24, 3400, 'highpass', 0.36);
    this._playTone(880, 180, 0.22, 'sawtooth', 0.28);
    this._playTone(1240, 320, 0.16, 'triangle', 0.22, 0.04);
  }

  playComboTick(streak = 3) {
    const pitch = Math.min(1320, 460 + Math.min(10, streak) * 68);
    this._playTone(pitch, pitch * 1.18, 0.09, 'triangle', 0.15);
  }

  playLifeDamage() {
    this._playTone(170, 58, 0.26, 'sawtooth', 0.36);
    this._playNoise(0.18, 520, 'lowpass', 0.3);
  }

  playBossDefeat() {
    this.playExplosion(true);
    const fanfare = [392, 523, 659, 784, 1046];
    fanfare.forEach((f, i) => this._playTone(f, f, 0.28, 'triangle', 0.26, 0.15 + i * 0.1));
  }

  playVictory() {
    const chord = [523, 659, 784, 1046, 1318];
    chord.forEach((f, i) => this._playTone(f, f * 1.005, 0.45, 'triangle', 0.24, i * 0.1));
  }

  playDefeat() {
    const notes = [392, 349, 311, 261];
    notes.forEach((f, i) => this._playTone(f, f * 0.96, 0.35, 'sawtooth', 0.2, i * 0.16));
  }

  playUiClick() {
    this._playTone(600, 780, 0.05, 'sine', 0.14);
  }

  playUpgrade() {
    const notes = [440, 554, 659, 880];
    notes.forEach((f, i) => this._playTone(f, f * 1.02, 0.16, 'triangle', 0.22, i * 0.06));
  }

  playTrapWarning() {
    this._playTone(520, 740, 0.08, 'triangle', 0.13);
  }

  playSpikeSnap() {
    this._playNoise(0.11, 2400, 'highpass', 0.24);
    this._playTone(420, 140, 0.1, 'sawtooth', 0.18);
  }

  playZap() {
    this._playTone(1320, 260, 0.24, 'sawtooth', 0.26);
    this._playNoise(0.22, 3200, 'bandpass', 0.28);
  }

  playThunderStrike(isBig = false) {
    this._playTone(isBig ? 1580 : 1240, 210, isBig ? 0.22 : 0.16, 'sawtooth', isBig ? 0.28 : 0.22);
    this._playNoise(isBig ? 0.34 : 0.22, isBig ? 2400 : 2800, 'bandpass', isBig ? 0.34 : 0.26);
    this._playTone(isBig ? 128 : 145, 42, isBig ? 0.38 : 0.24, 'triangle', isBig ? 0.34 : 0.24, 0.03);
  }

  playSawHit() {
    this._playNoise(0.14, 1800, 'bandpass', 0.28);
    this._playTone(280, 110, 0.13, 'sawtooth', 0.22);
  }

  // Heavy metallic blacksmith anvil ring + seismic thud for the Supreme Forger
  playAnvilStrike() {
    this._playTone(1380, 1220, 0.42, 'triangle', 0.30);
    this._playTone(2140, 1980, 0.34, 'sine', 0.24, 0.01);
    this._playTone(790, 680, 0.36, 'square', 0.16, 0.015);
    this._playTone(135, 36, 0.34, 'sawtooth', 0.38);
    this._playNoise(0.24, 2600, 'bandpass', 0.34);
  }

  // Divine sky lightning bolt + golden ascension chord for Forger evolutions & Prayer Statue
  playDivineForgeBolt(isAscension = false) {
    this.playThunderStrike(true);
    const chord = isAscension ? [523, 659, 784, 1046, 1318, 1568] : [440, 554, 659, 880, 1108];
    chord.forEach((f, i) => {
      this._playTone(f, f * 1.01, isAscension ? 0.56 : 0.40, 'triangle', 0.22, 0.08 + i * 0.065);
    });
  }

  // ==================== ENERGETIC MYTHIC SYNTH LOOP ====================
  setMusicMode(mode) {
    this.musicMode = mode;
  }

  startMusic() {
    if (!this.ensureContext()) return;
    if (this.musicTimer) return;
    this.musicStep = 0;

    // 136 BPM eighth-note sequencer
    const stepMs = 220;
    const melodies = {
      sanctuary: [293.66, 0, 349.23, 440, 523.25, 0, 440, 349.23, 329.63, 0, 392, 493.88, 440, 0, 349.23, 329.63],
      combat: [293.66, 349.23, 440, 349.23, 523.25, 440, 392, 440, 293.66, 329.63, 392, 440, 587.33, 523.25, 440, 392],
      boss: [220, 261.63, 329.63, 261.63, 349.23, 329.63, 293.66, 261.63, 220, 329.63, 440, 415.3, 392, 349.23, 329.63, 293.66],
    };
    const basses = {
      sanctuary: [146.83, 146.83, 174.61, 174.61, 130.81, 130.81, 110.0, 110.0],
      combat: [146.83, 146.83, 116.54, 116.54, 130.81, 130.81, 110.0, 130.81],
      boss: [110.0, 110.0, 116.54, 110.0, 130.81, 116.54, 110.0, 98.0],
    };

    this.musicTimer = window.setInterval(() => {
      if (!this.ctx || this.ctx.state !== 'running' || this.muted || this.musicVolume <= 0.01) return;
      const mode = this.musicMode;
      const mel = melodies[mode] || melodies.combat;
      const bass = basses[mode] || basses.combat;

      const idx = this.musicStep % mel.length;
      const note = mel[idx];
      if (note > 0) {
        const wave = mode === 'boss' ? 'sawtooth' : 'triangle';
        this._playTone(note, note, 0.17, wave, mode === 'sanctuary' ? 0.14 : 0.18, 0, this.musicGain);
      }
      if (this.musicStep % 2 === 0) {
        const bNote = bass[(this.musicStep / 2) % bass.length];
        this._playTone(bNote, bNote * 0.99, 0.34, 'sine', 0.28, 0, this.musicGain);
      }
      if (mode !== 'sanctuary' && this.musicStep % 2 === 1) {
        // Subtle crisp hi-hat pulse
        this._playNoise(0.035, 6500, 'highpass', 0.045 * this.musicVolume, 0);
      }
      this.musicStep = (this.musicStep + 1) % 64;
    }, stepMs);
  }

  stopMusic() {
    if (this.musicTimer) {
      clearInterval(this.musicTimer);
      this.musicTimer = null;
    }
  }

  /**
   * Cleanly suspends WebAudio when the mobile browser/app is backgrounded or interrupted
   * (prevents battery drain and audio stutter on resume).
   */
  suspendForBackground() {
    this._bgSuspended = true;
    if (this.ctx && this.ctx.state === 'running') {
      this.ctx.suspend().catch(() => {});
    }
  }

  /**
   * Minimalist DYLTEC Games 2.2s studio intro cue:
   * Subtle warm sub-bass ambient pulse followed by a soft digital/metallic high-frequency chime.
   * Sounds like a silent technological power-on, never a loud explosion.
   */
  playBrandIntroCue() {
    if (this.muted || this.sfxVolume <= 0.01) return false;
    try {
      this.ensureContext();
      if (!this.ctx || this.ctx.state !== 'running') return false;

      const t0 = this.ctx.currentTime + 0.02;

      // 1) Soft Sub-Bass ambient breath / power-on (56 Hz -> 44 Hz)
      const subOsc = this.ctx.createOscillator();
      const subFilter = this.ctx.createBiquadFilter();
      const subGain = this.ctx.createGain();
      subOsc.type = 'sine';
      subOsc.frequency.setValueAtTime(56, t0);
      subOsc.frequency.exponentialRampToValueAtTime(44, t0 + 1.05);
      subFilter.type = 'lowpass';
      subFilter.frequency.setValueAtTime(160, t0);

      subGain.gain.setValueAtTime(0.0001, t0);
      subGain.gain.linearRampToValueAtTime(0.22, t0 + 0.09);
      subGain.gain.exponentialRampToValueAtTime(0.0001, t0 + 1.15);

      subOsc.connect(subFilter);
      subFilter.connect(subGain);
      subGain.connect(this.sfxGain);
      subOsc.start(t0);
      subOsc.stop(t0 + 1.18);

      // Subtle warm harmonic body under-pad (112 Hz)
      const padOsc = this.ctx.createOscillator();
      const padGain = this.ctx.createGain();
      padOsc.type = 'triangle';
      padOsc.frequency.setValueAtTime(112, t0 + 0.03);
      padOsc.frequency.exponentialRampToValueAtTime(88, t0 + 0.9);
      padGain.gain.setValueAtTime(0.0001, t0 + 0.03);
      padGain.gain.linearRampToValueAtTime(0.045, t0 + 0.14);
      padGain.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.96);
      padOsc.connect(padGain);
      padGain.connect(subFilter);
      padOsc.start(t0 + 0.03);
      padOsc.stop(t0 + 1.0);

      // 2) Delicate crystalline/metallic digital chime (t + 0.46s -> fades smoothly in ~1.05s)
      const cStart = t0 + 0.46;
      const partials = [
        { f: 1318.51, g: 0.058, d: 1.05 }, // E6
        { f: 1975.53, g: 0.036, d: 0.92 }, // B6
        { f: 2637.02, g: 0.022, d: 0.72 }, // E7 shimmer
      ];
      for (const p of partials) {
        const osc = this.ctx.createOscillator();
        const g = this.ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(p.f, cStart);
        osc.frequency.exponentialRampToValueAtTime(p.f * 0.997, cStart + p.d);
        g.gain.setValueAtTime(0.0001, cStart);
        g.gain.linearRampToValueAtTime(p.g, cStart + 0.018);
        g.gain.exponentialRampToValueAtTime(0.0001, cStart + p.d);
        osc.connect(g);
        g.connect(this.sfxGain);
        osc.start(cStart);
        osc.stop(cStart + p.d + 0.04);
      }

      // Micro-synthetic precision click accent at wordmark settle (t + 0.56s)
      const clickOsc = this.ctx.createOscillator();
      const clickGain = this.ctx.createGain();
      clickOsc.type = 'sine';
      clickOsc.frequency.setValueAtTime(3200, cStart + 0.10);
      clickOsc.frequency.exponentialRampToValueAtTime(1600, cStart + 0.16);
      clickGain.gain.setValueAtTime(0.0001, cStart + 0.10);
      clickGain.gain.linearRampToValueAtTime(0.024, cStart + 0.108);
      clickGain.gain.exponentialRampToValueAtTime(0.0001, cStart + 0.17);
      clickOsc.connect(clickGain);
      clickGain.connect(this.sfxGain);
      clickOsc.start(cStart + 0.10);
      clickOsc.stop(cStart + 0.18);

      return true;
    } catch {
      return false;
    }
  }

  /**
   * Resumes WebAudio when the player returns to the foreground (unless muted).
   */
  resumeFromBackground() {
    this._bgSuspended = false;
    if (this.ctx && this.ctx.state === 'suspended' && !this.muted) {
      this.ctx.resume().catch(() => {});
    }
  }
}

