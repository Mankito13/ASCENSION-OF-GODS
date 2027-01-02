// Procedural Web Audio API Sound Engine (SFX + 21-Track Adaptive Biome & Epic Boss Soundtrack)
import { midiToFreq, resolveMusicTrack } from './musicTracks.js';

export class SoundEngine {
  constructor(initialSettings = {}) {
    this.ctx = null;
    this.masterGain = null;
    this.sfxGain = null;
    this.musicGain = null;
    this.musicDryBus = null;
    this.musicDelaySend = null;
    this.musicDelay = null;
    this.musicDelayFeedback = null;
    this.musicToneFilter = null;
    this.musicCompressor = null;

    this.sfxVolume = initialSettings.sfxVolume ?? 0.8;
    this.musicVolume = initialSettings.musicVolume ?? 0.45;
    this.muted = initialSettings.muted ?? false;

    this.musicTimer = null;
    this.musicStep = 0;
    this.musicNextNoteTime = 0;
    this.musicMode = 'sanctuary'; // 'sanctuary' | 'explore' | 'combat' | 'boss'
    this.musicBiomeId = 'olympus';
    this.musicBossId = null;
    this.musicBossPhase = 1;
    this.musicPausedDuck = false;
    this.currentTrack = resolveMusicTrack('sanctuary', 'olympus', null);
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

      // Master musical bus: Dry + Warm Musical Echo -> DynamicsCompressor -> ToneFilter (pause ducking) -> musicGain
      this.musicDryBus = this.ctx.createGain();
      this.musicDelaySend = this.ctx.createGain();
      this.musicDelay = this.ctx.createDelay(1.0);
      this.musicDelay.delayTime.value = 0.26;
      const delayFilter = this.ctx.createBiquadFilter();
      delayFilter.type = 'lowpass';
      delayFilter.frequency.value = 2500;
      this.musicDelayFeedback = this.ctx.createGain();
      this.musicDelayFeedback.gain.value = 0.27;
      const delayWetGain = this.ctx.createGain();
      delayWetGain.gain.value = 0.34;

      this.musicCompressor = this.ctx.createDynamicsCompressor();
      this.musicCompressor.threshold.value = -14;
      this.musicCompressor.knee.value = 18;
      this.musicCompressor.ratio.value = 4;
      this.musicCompressor.attack.value = 0.008;
      this.musicCompressor.release.value = 0.16;

      this.musicToneFilter = this.ctx.createBiquadFilter();
      this.musicToneFilter.type = 'lowpass';
      this.musicToneFilter.frequency.value = 11800;
      this.musicToneFilter.Q.value = 0.7;

      // Wire music chain
      this.musicDryBus.connect(this.musicCompressor);
      this.musicDelaySend.connect(this.musicDelay);
      this.musicDelay.connect(delayFilter);
      delayFilter.connect(this.musicDelayFeedback);
      this.musicDelayFeedback.connect(this.musicDelay);
      delayFilter.connect(delayWetGain);
      delayWetGain.connect(this.musicCompressor);

      this.musicCompressor.connect(this.musicToneFilter);
      this.musicToneFilter.connect(this.musicGain);

      this.sfxGain.connect(this.masterGain);
      this.musicGain.connect(this.masterGain);
      this.masterGain.connect(this.ctx.destination);

      this._createNoiseBuffer();
      this._applyVolumes();
      this._syncTrackBusParams();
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
    const duckMult = this.musicPausedDuck ? 0.52 : 1.0;
    this.musicGain.gain.setTargetAtTime(this.musicVolume * 0.48 * duckMult, now, 0.06);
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

  /**
   * Aurelius "Heraldo del Crepúsculo" (A3) Weapon SFX:
   * Warm solar-cannon punch + molten metallic overtone + crackling twilight ember tail.
   */
  playTwilightShot(ascended = false) {
    const pitch = ascended ? 1.10 : 1.0;
    this._playTone(172 * pitch, 58, 0.16, 'square', 0.20);
    this._playTone(248 * pitch, 82, 0.14, 'sawtooth', 0.16);
    this._playTone(520 * pitch, 310, 0.11, 'triangle', 0.17, 0.012);
    this._playNoise(0.13, 1650, 'bandpass', 0.21, 0.008);
    if (ascended) {
      this._playTone(784, 520, 0.09, 'sine', 0.11, 0.02);
    }
  }

  /**
   * Aurelius "Heraldo del Crepúsculo" (A3 · BP Lv.1) Furia del Crepúsculo Activation SFX:
   * Deep eclipse shockwave + sweeping twilight wing flame surge + resonant E-eclipse chord & golden chime!
   */
  playTwilightFury(ascended = false) {
    // Sub-eclipse shockwave boom & winged twilight flame rush
    this._playTone(150, 38, 0.48, 'sawtooth', 0.30);
    this._playTone(82.4, 36, 0.50, 'sine', 0.24);
    this._playNoise(0.40, 1020, 'bandpass', 0.32);
    this._playNoise(0.32, 2350, 'highpass', 0.18, 0.04);
    // Twilight crescent sweep chime
    this._playTone(987.8, 659.3, 0.22, 'triangle', 0.15, 0.02);
    // Resonant E3-B3-E4-F#4 eclipse fifth+ninth chord (+ B4-E5 shimmer when Ascended)
    const root = 164.8;
    this._playTone(root, root * 1.01, 0.54, 'triangle', 0.24, 0.02);
    this._playTone(root * 1.5, root * 1.505, 0.50, 'triangle', 0.20, 0.06);
    this._playTone(root * 2.0, root * 2.01, 0.46, 'sine', 0.18, 0.11);
    this._playTone(root * 2.25, root * 2.26, 0.42, 'sine', 0.14, 0.16);
    if (ascended) {
      this._playTone(root * 3.0, root * 3.02, 0.44, 'sine', 0.16, 0.20);
      this._playTone(root * 4.0, root * 4.02, 0.40, 'triangle', 0.12, 0.25);
    }
  }

  /**
   * Aurelius "Emperador del Eclipse Imperial" (P3 Prestige) Weapon SFX:
   * Crisp high-energy imperial rail-blade discharge + crystalline golden sonic-ring chime.
   */
  playImperialRailShot(ascended = false) {
    const pitch = ascended ? 1.08 : 1.0;
    // Dry punchy electromagnetic rail snap
    this._playTone(340 * pitch, 88, 0.14, 'sawtooth', 0.21);
    this._playTone(192 * pitch, 56, 0.15, 'square', 0.15);
    this._playNoise(0.09, 2850, 'highpass', 0.22);
    // Crystalline golden sonic-ring chime
    this._playTone(1175 * pitch, 780, 0.12, 'triangle', 0.16, 0.014);
    this._playTone(1568 * pitch, 1175, 0.10, 'sine', 0.12, 0.025);
    if (ascended) {
      this._playTone(2093, 1568, 0.11, 'sine', 0.10, 0.032);
    }
  }

  /**
   * Aurelius "Emperador del Eclipse Imperial" (P3 Prestige) Furia del Trono Imperial SFX:
   * Rapid metallic shimmer of 8 levitating sword-blades deploying + solemn F# Imperial Throne chord + scarlet shockwave.
   */
  playImperialFury(ascended = false) {
    // Deep scarlet imperial throne shockwave boom
    this._playTone(124, 36, 0.46, 'sawtooth', 0.28);
    this._playNoise(0.32, 1150, 'bandpass', 0.28);
    // Cascading metallic chime of the 8 floating Imperial Blades fanning open
    const bladeNotes = [880, 1046.5, 1174.7, 1396.9, 1568.0, 1760.0];
    for (let i = 0; i < bladeNotes.length; i++) {
      this._playTone(bladeNotes[i], bladeNotes[i] * 1.04, 0.11, 'triangle', 0.11, 0.018 * i);
    }
    // Solemn resonant F#3 Imperial Throne royal chord (F#3 - C#4 - F#4 - A#4)
    const root = 185.0;
    this._playTone(root, root * 1.005, 0.52, 'triangle', 0.22, 0.03);
    this._playTone(root * 1.5, root * 1.505, 0.48, 'triangle', 0.18, 0.08);
    this._playTone(root * 2.0, root * 2.008, 0.44, 'sine', 0.16, 0.13);
    if (ascended) {
      this._playTone(root * 2.52, root * 2.53, 0.40, 'sine', 0.14, 0.18);
      this._playTone(root * 3.0, root * 3.01, 0.36, 'sine', 0.12, 0.22);
    }
  }

  /**
   * Aurelius "Soberano de Porcelana y Rubí" (P1 Prestige Lv.30) Weapon SFX:
   * Crisp porcelain-crystal diamond lance chime + warm golden sword-blaster impulse.
   */
  playPorcelainRubyShot(ascended = false) {
    const pitch = ascended ? 1.07 : 1.0;
    // Crisp golden blaster snap
    this._playTone(280 * pitch, 92, 0.13, 'triangle', 0.22);
    this._playNoise(0.08, 3100, 'highpass', 0.18);
    // Crystalline porcelain-ruby glass harmonic chime
    this._playTone(1318.5 * pitch, 987.8, 0.14, 'sine', 0.18, 0.008);
    this._playTone(1975.5 * pitch, 1480.0, 0.12, 'triangle', 0.14, 0.018);
    if (ascended) {
      this._playTone(2637.0, 1975.5, 0.13, 'sine', 0.12, 0.024);
    }
  }

  /**
   * Aurelius "Soberano de Porcelana y Rubí" (P1 Prestige Lv.30 · CROWN JEWEL) Furia de la Corona Carmesí SFX:
   * Monumental timpani sovereign impact + twin crossed ruby-steel sword cleaves + 7-note crystalline porcelain
   * glass-harp cascade + grand imperial D-major royal brass fanfare chord & heavenly crown-bell shimmer tail!
   */
  playPorcelainRubyFury(ascended = false) {
    // 1) Monumental Imperial Timpani & Crimson Pillar Sub-Impact
    this._playTone(146.83, 42, 0.56, 'sawtooth', 0.30);
    this._playTone(73.42, 34, 0.62, 'sine', 0.28);
    this._playNoise(0.38, 1380, 'bandpass', 0.30);
    // 2) Twin Crossed Sovereign Sword-Lance Metallic Cleave Shimmer
    this._playNoise(0.22, 3800, 'highpass', 0.22, 0.02);
    this._playTone(1760.0, 880.0, 0.18, 'triangle', 0.15, 0.02);
    this._playTone(2349.3, 1174.7, 0.20, 'triangle', 0.14, 0.06);
    // 3) Cascading 7-Note Crystalline Porcelain & 10-Ruby-Wing Arpeggio (D5 -> A6!)
    const crystalNotes = [587.33, 739.99, 880.0, 1174.7, 1480.0, 1760.0, 2349.3];
    for (let i = 0; i < crystalNotes.length; i++) {
      this._playTone(crystalNotes[i], crystalNotes[i] * 1.015, 0.22, 'sine', 0.12, 0.024 * i);
    }
    // 4) Triumphant Imperial D-Major Royal Fanfare Chord (D3 - A3 - D4 - F#4 - A4 - D5)
    const root = 146.83;
    this._playTone(root, root * 1.003, 0.68, 'sawtooth', 0.16, 0.04);
    this._playTone(root, root * 1.004, 0.68, 'triangle', 0.24, 0.04);
    this._playTone(root * 1.5, root * 1.504, 0.64, 'triangle', 0.20, 0.08);
    this._playTone(root * 2.0, root * 2.005, 0.60, 'triangle', 0.18, 0.12);
    this._playTone(root * 2.52, root * 2.53, 0.56, 'sine', 0.16, 0.16);
    this._playTone(root * 3.0, root * 3.01, 0.52, 'sine', 0.15, 0.20);
    if (ascended) {
      // Heavenly Porcelain Crown-Bell Overtones for Ascended Prestige!
      this._playTone(root * 4.0, root * 4.01, 0.52, 'sine', 0.14, 0.24);
      this._playTone(root * 6.0, root * 6.02, 0.46, 'sine', 0.11, 0.30);
      this._playTone(root * 8.0, root * 8.02, 0.40, 'sine', 0.08, 0.36);
    }
  }

  /**
   * Seleneira "Sacerdotisa de la Luna Negra" (Concept S1) Crossbow SFX:
   * Resonant astral railbow string release + crystalline crescent lunar chime + soft starlight whistle.
   */
  playBlackMoonBolt(ascended = false) {
    const pitch = ascended ? 1.09 : 1.0;
    // Taut astral railbow string twang (580 -> 240 Hz triangle matching Lote 2 SFX studio!)
    this._playTone(580 * pitch, 240, 0.15, 'triangle', 0.24);
    this._playNoise(0.09, 2800, 'bandpass', 0.16);
    // Luminous crystalline crescent chime (1175 -> 1504 Hz sine!)
    this._playTone(1175 * pitch, 1504 * pitch, 0.12, 'sine', 0.16, 0.008);
    if (ascended) {
      this._playTone(1760, 2349, 0.13, 'sine', 0.11, 0.018);
    }
  }

  /**
   * Seleneira "Sacerdotisa de la Luna Negra" (Concept S1) Haz de la Luna Negra (Black Moon Beam) SFX:
   * Ethereal lunar choir chord + sweeping piercing astral laser resonance + deep eclipse sub-pulse.
   */
  playBlackMoonBeam(ascended = false) {
    // Deep gravitational Black Moon sub-drop + crystalline railbow discharge crack
    this._playTone(96, 36, 0.64, 'sawtooth', 0.28, 0.0);
    this._playTone(720, 210, 0.16, 'triangle', 0.22, 0.0);
    this._playNoise(0.52, 1850, 'bandpass', 0.28);
    // Ethereal Black Moon choir chord (A3=220Hz root, E4, A4, E5) with resonant sustain
    const r = 220;
    this._playTone(r * 0.85, r * 1.15, 0.34, 'sawtooth', 0.19, 0.0);
    this._playTone(r * 1.15, r * 0.94, 0.72, 'triangle', 0.17, 0.14);
    this._playTone(r * 1.5, r * 1.72, 0.68, 'triangle', 0.16, 0.04);
    this._playTone(r * 2.0, r * 2.28, 0.64, 'sine', 0.15, 0.07);
    this._playTone(r * 3.0, r * 3.16, 0.58, 'sine', 0.13, 0.11);
    // Shimmering crystalline 7-phase lunar astrolabe bell cascade
    const shimmer = ascended ? [1046.5, 1318.5, 1568.0, 1760.0, 2093.0, 2637.0] : [1046.5, 1318.5, 1760.0, 2093.0];
    for (let i = 0; i < shimmer.length; i++) {
      this._playTone(shimmer[i], shimmer[i] * 1.04, 0.26, 'sine', ascended ? 0.10 : 0.08, 0.028 * i);
    }
  }

  /**
   * Nyxario "Asesino de la Corona Umbría" (Concept N1) Twilight Twin Daggers / Shadow Kunai SFX:
   * Razor double-blade shadow slash + crisp magenta-gold umbra whistle (matches Lote 2 SFX studio N1!).
   */
  playUmbralKunai(ascended = false) {
    const pitch = ascended ? 1.10 : 1.0;
    // Razor double-blade shadow slice (480 -> 140 Hz sawtooth!)
    this._playTone(480 * pitch, 140, 0.14, 'sawtooth', 0.18);
    this._playNoise(0.085, 3100, 'bandpass', 0.17);
    // Crystalline rose-gold shadow whistle chime (920 -> 1178 Hz sine!)
    this._playTone(920 * pitch, 1178 * pitch, 0.11, 'sine', 0.14, 0.008);
    if (ascended) {
      // Twin-dagger rapid second micro-slash harmonic
      this._playTone(620, 210, 0.10, 'triangle', 0.11, 0.028);
    }
  }

  /**
   * Nyxario "Asesino de la Corona Umbría" (Concept N1) Reflejo de la Corona Umbría (Clone Summon) SFX:
   * Ethereal shadow-split burst with duplicated spectral mirror-chime echo (G3 = 196 Hz root!).
   */
  playUmbralCloneSummon(ascended = false) {
    const r = 196;
    // Deep shadow-eclipse rift sub-drop + airy dark-veil tear
    this._playTone(124, 48, 0.36, 'sawtooth', 0.24, 0.0);
    this._playNoise(0.32, 1950, 'bandpass', 0.25);
    // Duplicated twin-clone mirror chime + razor crescent slash metallic glint!
    this._playTone(r * 2.2, r * 0.9, 0.34, 'triangle', 0.22, 0.0);
    this._playTone(r * 2.2 * 1.12, r * 0.95, 0.36, 'triangle', 0.20, 0.10);
    this._playTone(r * 3.0, r * 3.65, 0.26, 'sine', 0.14, 0.04);
    this._playTone(1318.5, 880, 0.18, 'sine', 0.10, 0.02);
    if (ascended) {
      // Luminous twin rose-gold corona shimmer chord
      this._playTone(784, 1175, 0.30, 'sine', 0.14, 0.11);
      this._playTone(1046.5, 1568, 0.28, 'sine', 0.11, 0.16);
      this._playTone(1568, 2093, 0.24, 'sine', 0.08, 0.20);
    }
  }

  /**
   * Vulkanox "Titán de la Corona Solar" (V1 + V3) Corona Mortar Launch SFX:
   * Deep volcanic-basalt cannon thump + resonant golden-corona ring overtone (matches Lote 3 V1 studio!).
   */
  playSolarCoronaMortarLaunch(isMega = false) {
    const fStart = isMega ? 210 : 185;
    const fEnd = isMega ? 42 : 52;
    this._playTone(fStart, fEnd, isMega ? 0.28 : 0.22, 'sawtooth', isMega ? 0.28 : 0.22);
    this._playNoise(isMega ? 0.18 : 0.12, isMega ? 520 : 680, 'lowpass', isMega ? 0.24 : 0.18);
    // Floating golden Solar Corona ring chime!
    this._playTone(520, isMega ? 754 : 635, isMega ? 0.19 : 0.14, 'sine', isMega ? 0.15 : 0.11, 0.01);
    if (isMega) {
      this._playTone(260, 440, 0.24, 'triangle', 0.14, 0.03);
    }
  }

  /**
   * Vulkanox "Titán de la Corona Solar" (V1 + V3) Solar Meteor & Megabomb Detonation SFX:
   * Heavy sub-bass volcanic shockwave + crystalline astral-gold eclipse corona reverberation!
   */
  playSolarCoronaExplosion(isMega = false) {
    const r = 92;
    this._playNoise(isMega ? 0.62 : 0.34, isMega ? 380 : 620, 'lowpass', isMega ? 0.56 : 0.38);
    this._playTone(isMega ? r * 1.45 : r * 1.8, isMega ? 26 : 42, isMega ? 0.56 : 0.30, 'sawtooth', isMega ? 0.36 : 0.25);
    // Radiant golden-violet eclipse resonance overtone
    this._playTone(isMega ? 580 : 480, isMega ? 240 : 210, isMega ? 0.36 : 0.24, 'triangle', isMega ? 0.16 : 0.10, 0.015);
    if (isMega) {
      this._playTone(784, 392, 0.34, 'sine', 0.11, 0.04);
    }
  }

  /**
   * Petalia "Hada Estelar del Eclipse" (L3) Starlight Eclipse Bow Draw SFX:
   * Shimmering velvet harp-string pull + golden crystal star-chime when full charge locks in!
   */
  playEclipseStarBowDraw(fullReady = false) {
    if (fullReady) {
      this._playTone(880, 1318.5, 0.15, 'sine', 0.14);
      this._playTone(1318.5, 1760, 0.18, 'triangle', 0.10, 0.025);
      this._playTone(2093, 2637, 0.12, 'sine', 0.06, 0.05);
    } else {
      this._playTone(293.66, 440, 0.16, 'triangle', 0.11);
      this._playTone(587.33, 659.25, 0.12, 'sine', 0.07, 0.03);
    }
  }

  /**
   * Petalia "Hada Estelar del Eclipse" (L3) Starlight Eclipse Bow Release SFX:
   * Crisp celestial harp-string snap + sparkling starlight chime cascade (richer eclipse chord when charged!).
   */
  playEclipseStarBowRelease(charged = false) {
    this._playNoise(charged ? 0.11 : 0.07, charged ? 2800 : 2100, 'bandpass', charged ? 0.18 : 0.12);
    this._playTone(charged ? 587.33 : 493.88, charged ? 220 : 246.94, charged ? 0.16 : 0.11, 'triangle', charged ? 0.20 : 0.14);
    // Sparkling lunar-amethyst starlight harmonics
    this._playTone(charged ? 1174.66 : 987.77, charged ? 1760 : 1318.5, charged ? 0.20 : 0.13, 'sine', charged ? 0.14 : 0.09, 0.012);
    if (charged) {
      this._playTone(1479.98, 2217.46, 0.22, 'sine', 0.11, 0.035);
      this._playTone(880, 1174.66, 0.18, 'triangle', 0.09, 0.02);
    }
  }

  /**
   * Petalia "Hada Estelar del Eclipse" (L3) "Prado del Eclipse Estelar" Ability Bloom SFX:
   * Dreamy resonant lunar-eclipse bell + ascending celestial starlight harp arpeggio + moth-wing shimmer!
   */
  playEclipseMeadowBloom(ascended = false) {
    // Soft gossamer lunar-moth wing wind shimmer
    this._playNoise(0.32, 2600, 'bandpass', 0.18);
    // Deep warm twilight temple chime fundamental (A3 -> A4)
    this._playTone(220, 440, 0.42, 'triangle', 0.16, 0.0);
    // Shimmering ascending celestial starlight harp arpeggio (A4 -> C#5 -> E5 -> A5 -> B5)
    const notes = ascended ? [440, 554.37, 659.25, 880, 1108.73, 1318.51] : [440, 554.37, 659.25, 880];
    notes.forEach((f, idx) => {
      this._playTone(f, f * 1.008, 0.34, 'sine', 0.12 - idx * 0.012, idx * 0.048);
    });
    if (ascended) {
      // Radiant golden eclipse overtone bell shimmer
      this._playTone(1760, 2217.46, 0.38, 'sine', 0.08, 0.16);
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

  playBowDraw(fullReady = false) {
    if (fullReady) {
      // Crisp crystalline glint when bow hits full charged tension!
      this._playTone(880, 1320, 0.11, 'sine', 0.16);
      this._playTone(1320, 1760, 0.14, 'triangle', 0.13, 0.03);
    } else {
      // Subtle taut bowstring creak on draw start
      this._playTone(190, 310, 0.14, 'triangle', 0.12);
      this._playNoise(0.08, 1200, 'bandpass', 0.08);
    }
  }

  playBowRelease(charged = false) {
    if (charged) {
      // Resonant twang + whistling piercing arrow whoosh!
      this._playTone(540, 195, 0.16, 'triangle', 0.26);
      this._playTone(1120, 620, 0.14, 'sine', 0.18, 0.02);
      this._playNoise(0.16, 2800, 'highpass', 0.22);
    } else {
      // Agile quick-tap bow twang
      this._playTone(460, 220, 0.10, 'triangle', 0.19);
      this._playNoise(0.09, 2200, 'highpass', 0.14);
    }
  }

  playElectricDischarge() {
    this._playTone(1680, 310, 0.26, 'sawtooth', 0.28);
    this._playTone(940, 180, 0.22, 'square', 0.16, 0.02);
    this._playNoise(0.24, 3600, 'bandpass', 0.30);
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

  // Dimensional vortex suction sweep when entering a portal
  playPortalEnter(variant = 'default') {
    if (!this.ensureContext() || this.muted) return;
    const isVictory = variant === 'victory';
    const isTower = variant === 'tower';
    const isTier4 = variant === 'tier4';
    const isBloom = variant === 'bloom_tier4';

    const baseStart = isTower ? 130 : isBloom ? 260 : isTier4 ? 175 : isVictory ? 240 : 195;
    const baseEnd = isTower ? 580 : isBloom ? 1046 : isTier4 ? 860 : isVictory ? 1046 : 760;

    // Ascending ethereal vortex sweep
    this._playTone(baseStart, baseEnd, 0.44, 'triangle', 0.22, 0);
    this._playTone(baseStart * 1.5, baseEnd * 1.48, 0.40, 'sine', 0.16, 0.04);
    this._playNoise(0.42, isTower ? 900 : 1850, 'bandpass', 0.22, 0);

    if (isVictory || isBloom) {
      const notes = isBloom ? [349.23, 440, 523.25, 659.25, 783.99] : [523.25, 659.25, 783.99, 1046.5];
      notes.forEach((f, i) => {
        this._playTone(f, f * 1.01, 0.36, 'sine', 0.15, 0.05 + i * 0.06);
      });
    } else if (isTier4) {
      this._playTone(311.13, 932.33, 0.38, 'sawtooth', 0.11, 0.05);
    }
  }

  // Crystalline dimensional arrival burst + heroic landing thud when emerging from a portal
  playPortalExit(variant = 'default') {
    if (!this.ensureContext() || this.muted) return;
    const isTower = variant === 'tower';
    const isTier4 = variant === 'tier4';
    const isBloom = variant === 'bloom_tier4';
    const isVictory = variant === 'victory';

    // Deep arrival shockwave thud + shimmering chime chord
    this._playTone(isTower ? 145 : 170, 44, 0.28, 'sine', 0.28, 0);
    this._playNoise(0.24, isTier4 ? 2600 : 2100, 'bandpass', 0.20, 0);

    const chime = isVictory
      ? [587.33, 739.99, 880, 1174.66]
      : isBloom
      ? [349.23, 440, 659.25, 880]
      : isTier4
      ? [392, 554.37, 739.99, 1108.73]
      : isTower
      ? [329.63, 493.88, 659.25, 987.77]
      : [440, 659.25, 880, 1318.51];
    chime.forEach((f, i) => {
      this._playTone(f, f * 1.005, 0.34, i === 0 ? 'triangle' : 'sine', 0.14, 0.03 + i * 0.045);
    });
  }

  // ==================== 21-TRACK ADAPTIVE BIOME & EPIC BOSS SOUNDTRACK ====================
  setBiome(biomeId) {
    if (!biomeId) return;
    const changed = this.musicBiomeId !== biomeId;
    this.musicBiomeId = biomeId;
    if (changed && this.musicMode !== 'sanctuary') {
      this._switchTrack(this.musicMode, biomeId, this.musicMode === 'boss' ? this.musicBossId : null);
    }
  }

  setBossPhase(phase = 1) {
    const p = Math.max(1, Math.min(3, Math.floor(Number(phase) || 1)));
    this.musicBossPhase = p;
  }

  setMusicPausedDuck(paused = false) {
    this.musicPausedDuck = Boolean(paused);
    if (!this.ctx || !this.musicToneFilter) return;
    const now = this.ctx.currentTime;
    this.musicToneFilter.frequency.setTargetAtTime(this.musicPausedDuck ? 1150 : 11800, now, 0.09);
    this._applyVolumes();
  }

  setMusicMode(mode, options = {}) {
    const nextMode = mode || 'sanctuary';
    const nextBiome = options.biomeId || this.musicBiomeId || 'olympus';
    const nextBossId = nextMode === 'boss' ? (options.bossId ?? this.musicBossId) : null;
    if (nextMode === 'boss') {
      this.musicBossPhase = Math.max(1, Math.min(3, Math.floor(options.bossPhase ?? 1)));
    } else {
      this.musicBossPhase = 1;
    }

    const prevMode = this.musicMode;
    const prevBiome = this.musicBiomeId;
    const prevBoss = this.musicBossId;

    this.musicMode = nextMode;
    this.musicBiomeId = nextBiome;
    this.musicBossId = nextBossId;

    // Seamless layer crossfade when moving between 'explore' <-> 'combat' inside the SAME biome!
    const sameBiomeAdaptive =
      prevBiome === nextBiome &&
      ((prevMode === 'explore' && nextMode === 'combat') ||
        (prevMode === 'combat' && nextMode === 'explore'));

    if (sameBiomeAdaptive && this.currentTrack) {
      this.currentTrack = { ...this.currentTrack, mode: nextMode };
      return;
    }

    if (prevMode !== nextMode || prevBiome !== nextBiome || prevBoss !== nextBossId) {
      this._switchTrack(nextMode, nextBiome, nextBossId);
    }
  }

  _switchTrack(mode, biomeId, bossId) {
    this.currentTrack = resolveMusicTrack(mode, biomeId, bossId);
    this.musicStep = 0;
    if (this.ctx) {
      this.musicNextNoteTime = this.ctx.currentTime + 0.06;
      this._syncTrackBusParams();
      // Subtle volume dip & bloom on track transitions to avoid abrupt cuts
      if (this.musicGain && !this.muted && this.musicVolume > 0.01) {
        const now = this.ctx.currentTime;
        const target = this.musicVolume * 0.48 * (this.musicPausedDuck ? 0.52 : 1.0);
        this.musicGain.gain.cancelScheduledValues(now);
        this.musicGain.gain.setTargetAtTime(target * 0.32, now, 0.04);
        this.musicGain.gain.setTargetAtTime(target, now + 0.09, 0.12);
      }
    }
  }

  _syncTrackBusParams() {
    if (!this.ctx || !this.musicDelay || !this.musicDelaySend) return;
    const track = this.currentTrack;
    const now = this.ctx.currentTime;
    const effBpm = this._getEffectiveBpm(track);
    // Sync dotted-eighth or eighth delay cleanly to the track's tempo!
    const delaySec = Math.max(0.14, Math.min(0.45, (60 / effBpm) * 0.75));
    this.musicDelay.delayTime.setTargetAtTime(delaySec, now, 0.08);
    this.musicDelaySend.gain.setTargetAtTime(track?.delayMix ?? 0.28, now, 0.08);
  }

  _getEffectiveBpm(track = this.currentTrack) {
    const base = track?.bpm || 120;
    if (this.musicMode === 'boss') {
      const phaseBoost = this.musicBossPhase >= 3 ? 1.10 : this.musicBossPhase === 2 ? 1.05 : 1.0;
      return Math.round(base * phaseBoost);
    }
    if (this.musicMode === 'explore') {
      return Math.round(base * 0.94);
    }
    return base;
  }

  getCurrentTrackInfo() {
    const tr = this.currentTrack || resolveMusicTrack(this.musicMode, this.musicBiomeId, this.musicBossId);
    return {
      id: tr.id,
      title: tr.title,
      mode: this.musicMode,
      biomeId: this.musicBiomeId,
      bossId: this.musicBossId,
      bossPhase: this.musicBossPhase,
      bpm: tr.bpm,
      effectiveBpm: this._getEffectiveBpm(tr),
    };
  }

  startMusic() {
    if (!this.ensureContext()) return;
    if (this.musicTimer) return;
    this.currentTrack = resolveMusicTrack(this.musicMode, this.musicBiomeId, this.musicBossId);
    this._syncTrackBusParams();
    this.musicStep = 0;
    this.musicNextNoteTime = this.ctx.currentTime + 0.06;

    // Precision look-ahead scheduler (25ms tick scheduling 120ms ahead on AudioContext hardware clock)
    const LOOKAHEAD_SEC = 0.12;
    this.musicTimer = window.setInterval(() => {
      if (!this.ctx || this.ctx.state !== 'running') return;
      if (this.muted || this.musicVolume <= 0.01) {
        this.musicNextNoteTime = this.ctx.currentTime + 0.05;
        return;
      }

      const now = this.ctx.currentTime;
      // Recover gracefully after tab sleep or mobile background resume (never burst missed notes!)
      if (this.musicNextNoteTime < now - 0.15) {
        this.musicNextNoteTime = now + 0.04;
      }

      while (this.musicNextNoteTime < now + LOOKAHEAD_SEC) {
        this._scheduleMusicStep(this.musicStep, this.musicNextNoteTime);
        const tr = this.currentTrack;
        const stepSec = 60 / this._getEffectiveBpm(tr) / 2; // 8th-note step duration
        const swing = tr?.swing || 0;
        const swingDelta = this.musicStep % 2 === 0 ? stepSec * swing : -stepSec * swing;
        this.musicNextNoteTime += Math.max(0.06, stepSec + swingDelta);
        this.musicStep = (this.musicStep + 1) % 64;
      }
    }, 25);
  }

  _scheduleMusicStep(step, time) {
    const tr = this.currentTrack;
    if (!tr || !this.musicDryBus) return;

    const mode = this.musicMode;
    const isExplore = mode === 'explore';
    const isSanctuary = mode === 'sanctuary';
    const isBoss = mode === 'boss';
    const bossPhase = isBoss ? this.musicBossPhase : 1;
    const stepSec = 60 / this._getEffectiveBpm(tr) / 2;
    const transpose = tr.transpose || 0;
    const inst = tr.instruments;

    const idx32 = step % 32;
    const idx16 = step % 16;

    // 1) HARMONIC PAD CHORD (every 8 steps = 1 bar)
    if (step % 8 === 0 && tr.chords?.length) {
      const chord = tr.chords[Math.floor((step % 32) / 8) % tr.chords.length];
      if (chord && chord.length) {
        const padGain = isBoss ? 0.085 : isExplore || isSanctuary ? 0.105 : 0.075;
        this._playMusicPad(inst.pad, chord, transpose, time, stepSec * 8.1, padGain);
      }
    }

    // 2) LEAD MELODY
    const melMidi = tr.melody?.[idx32] || 0;
    if (melMidi > 0) {
      const freq = midiToFreq(melMidi + transpose);
      const leadGain = isSanctuary ? 0.16 : isExplore ? 0.15 : isBoss ? 0.21 : 0.18;
      // Check if next step is rest to let note ring naturally!
      const nextRest = (tr.melody?.[(idx32 + 1) % 32] || 0) === 0;
      const dur = stepSec * (nextRest ? 1.85 : 0.92);
      this._playMusicVoice(inst.lead, freq, time, dur, leadGain, true);

      // Boss Phase III climax: subtle heroic octave shimmer on accented beats!
      if (isBoss && bossPhase >= 3 && idx16 % 4 === 0) {
        this._playMusicVoice(inst.arp, freq * 2, time, stepSec * 0.75, 0.065, true);
      }
    }

    // 3) COUNTER-MELODY / ARPEGGIO (active in Combat, Boss, and softly on alternating notes in Sanctuary/Explore)
    const arpMidi = tr.counter?.[idx32] || 0;
    if (arpMidi > 0) {
      const playArp = isBoss || mode === 'combat' || ((isExplore || isSanctuary) && idx32 % 2 === 0);
      if (playArp) {
        const arpFreq = midiToFreq(arpMidi + transpose);
        const arpGain = isBoss ? (bossPhase >= 2 ? 0.115 : 0.095) : mode === 'combat' ? 0.085 : 0.055;
        this._playMusicVoice(inst.arp, arpFreq, time, stepSec * 0.82, arpGain, true);
      }
    }

    // 4) THEMATIC BASSLINE
    const bassMidi = tr.bass?.[idx32] || 0;
    if (bassMidi > 0) {
      const skipInCalm = (isExplore || isSanctuary) && idx32 % 2 === 1;
      if (!skipInCalm) {
        const bassFreq = midiToFreq(bassMidi + transpose);
        const bassGain = isBoss ? 0.26 : mode === 'combat' ? 0.23 : 0.17;
        const bassDur = stepSec * (isExplore || isSanctuary ? 1.9 : 1.15);
        this._playMusicBass(inst.bass, bassFreq, time, bassDur, bassGain);
      }
    }

    // 5) THEMATIC PERCUSSION KIT (full in Combat & Boss; gentle pulse only in Explore/Sanctuary)
    const d = tr.drums;
    if (d) {
      if (isSanctuary || isExplore) {
        // Gentle atmospheric accent only (no heavy battle drums while exploring safe rooms!)
        const acc = d.accent?.[idx16] || 0;
        if (acc > 0 && idx16 % 4 === 2) {
          this._playMusicDrum(inst.drums, 'accent', time, 0.38 * acc);
        }
        if (isExplore && (d.kick?.[idx16] || 0) > 1.1 && idx16 === 0) {
          this._playMusicDrum(inst.drums, 'kick', time, 0.35);
        }
      } else {
        const kVel = d.kick?.[idx16] || 0;
        const sVel = d.snare?.[idx16] || 0;
        const hVel = d.hat?.[idx16] || 0;
        const aVel = d.accent?.[idx16] || 0;
        const intensity = isBoss ? (bossPhase >= 3 ? 1.18 : bossPhase === 2 ? 1.08 : 1.0) : 0.86;

        if (kVel > 0) this._playMusicDrum(inst.drums, 'kick', time, kVel * intensity);
        if (sVel > 0) this._playMusicDrum(inst.drums, 'snare', time, sVel * intensity);
        if (hVel > 0) this._playMusicDrum(inst.drums, 'hat', time, hVel * intensity);
        if (aVel > 0) this._playMusicDrum(inst.drums, 'accent', time, aVel * intensity);

        // Boss Phase II/III driving 16th-note double-kick / snare roll fills at end of 2-bar phrase!
        if (isBoss && bossPhase >= 2 && idx32 >= 28) {
          this._playMusicDrum(inst.drums, 'snare', time + stepSec * 0.5, 0.55 * intensity);
        } else if (isBoss && bossPhase >= 3 && idx16 % 2 === 0) {
          this._playMusicDrum(inst.drums, 'hat', time + stepSec * 0.5, 0.65);
        }
      }
    }
  }

  _connectToMusicBus(node, sendEcho = false) {
    node.connect(this.musicDryBus);
    if (sendEcho && this.musicDelaySend) {
      node.connect(this.musicDelaySend);
    }
  }

  // ==================== THEMATIC INSTRUMENT SYNTHESIS ====================
  _playMusicVoice(kind, freq, t, dur, gainPeak, sendEcho = true) {
    if (!freq || freq < 20) return;
    const ctx = this.ctx;
    const g = ctx.createGain();
    this._connectToMusicBus(g, sendEcho);

    // 1) FM Crystalline Bell / Celesta (Bóreas, Sanctuary, Crucible)
    if (kind === 'celesta' || kind === 'iceBell') {
      const car = ctx.createOscillator();
      const mod = ctx.createOscillator();
      const modGain = ctx.createGain();
      car.type = 'sine';
      mod.type = 'sine';
      car.frequency.setValueAtTime(freq, t);
      mod.frequency.setValueAtTime(freq * (kind === 'iceBell' ? 2.756 : 2.0), t);
      modGain.gain.setValueAtTime(freq * (kind === 'iceBell' ? 0.65 : 0.32), t);
      modGain.gain.exponentialRampToValueAtTime(0.01, t + Math.min(dur, 0.28));

      g.gain.setValueAtTime(0.0008, t);
      g.gain.linearRampToValueAtTime(gainPeak, t + 0.007);
      g.gain.exponentialRampToValueAtTime(0.0008, t + dur + 0.14);

      mod.connect(modGain);
      modGain.connect(car.frequency);
      car.connect(g);
      car.start(t);
      mod.start(t);
      car.stop(t + dur + 0.18);
      mod.stop(t + dur + 0.18);
      return;
    }

    // 2) Plucked Cultural Strings: Lyre, Egyptian Oud, Japanese Koto, Underwater Harp
    if (kind === 'lyre' || kind === 'oud' || kind === 'koto' || kind === 'aquaHarp' || kind === 'kalimba') {
      const osc = ctx.createOscillator();
      const overtone = ctx.createOscillator();
      const ovGain = ctx.createGain();
      const filt = ctx.createBiquadFilter();

      if (kind === 'oud') {
        osc.type = 'sawtooth';
        overtone.type = 'triangle';
        overtone.frequency.setValueAtTime(freq * 2, t);
        ovGain.gain.setValueAtTime(0.24, t);
        filt.type = 'lowpass';
        filt.Q.value = 2.6;
        filt.frequency.setValueAtTime(2800, t);
        filt.frequency.exponentialRampToValueAtTime(680, t + Math.min(dur, 0.22));
      } else if (kind === 'koto') {
        osc.type = 'sawtooth';
        overtone.type = 'sine';
        osc.frequency.setValueAtTime(freq * 1.018, t);
        osc.frequency.exponentialRampToValueAtTime(freq, t + 0.025);
        overtone.frequency.setValueAtTime(freq * 3, t);
        ovGain.gain.setValueAtTime(0.18, t);
        filt.type = 'lowpass';
        filt.Q.value = 1.9;
        filt.frequency.setValueAtTime(4200, t);
        filt.frequency.exponentialRampToValueAtTime(720, t + Math.min(dur, 0.20));
      } else if (kind === 'aquaHarp') {
        osc.type = 'triangle';
        overtone.type = 'sine';
        overtone.frequency.setValueAtTime(freq * 2, t);
        ovGain.gain.setValueAtTime(0.28, t);
        filt.type = 'lowpass';
        filt.Q.value = 3.8;
        filt.frequency.setValueAtTime(2300, t);
        filt.frequency.exponentialRampToValueAtTime(520, t + dur + 0.1);
      } else if (kind === 'kalimba') {
        osc.type = 'sine';
        overtone.type = 'triangle';
        overtone.frequency.setValueAtTime(freq * 2.95, t);
        ovGain.gain.setValueAtTime(0.32, t);
        ovGain.gain.exponentialRampToValueAtTime(0.001, t + 0.04);
        filt.type = 'lowpass';
        filt.frequency.setValueAtTime(3200, t);
      } else {
        // Golden Olympic Lyre
        osc.type = 'triangle';
        overtone.type = 'sine';
        overtone.frequency.setValueAtTime(freq * 2, t);
        ovGain.gain.setValueAtTime(0.22, t);
        filt.type = 'lowpass';
        filt.frequency.setValueAtTime(3400, t);
        filt.frequency.exponentialRampToValueAtTime(1100, t + dur + 0.08);
      }

      if (kind !== 'koto') osc.frequency.setValueAtTime(freq, t);
      g.gain.setValueAtTime(0.0008, t);
      g.gain.linearRampToValueAtTime(gainPeak, t + 0.008);
      g.gain.exponentialRampToValueAtTime(0.0008, t + dur + 0.09);

      osc.connect(filt);
      overtone.connect(ovGain);
      ovGain.connect(filt);
      filt.connect(g);
      osc.start(t);
      overtone.start(t);
      osc.stop(t + dur + 0.13);
      overtone.stop(t + dur + 0.13);
      return;
    }

    // 3) Winds: Elven Flute, Shakuhachi, War Flute, Taiko War Flute
    if (kind === 'flute' || kind === 'shakuhachi' || kind === 'warFlute' || kind === 'taikoFlute') {
      const osc = ctx.createOscillator();
      const vib = ctx.createOscillator();
      const vibG = ctx.createGain();
      const filt = ctx.createBiquadFilter();

      osc.type = kind === 'warFlute' || kind === 'taikoFlute' ? 'sawtooth' : 'triangle';
      osc.frequency.setValueAtTime(kind === 'shakuhachi' ? freq * 0.975 : freq, t);
      if (kind === 'shakuhachi') {
        osc.frequency.exponentialRampToValueAtTime(freq, t + 0.045);
      }
      vib.frequency.setValueAtTime(kind === 'taikoFlute' ? 6.4 : 5.2, t);
      vibG.gain.setValueAtTime(freq * 0.009, t);
      vib.connect(vibG);
      vibG.connect(osc.frequency);

      filt.type = 'lowpass';
      filt.frequency.setValueAtTime(kind === 'warFlute' || kind === 'taikoFlute' ? 3200 : 2100, t);
      filt.Q.value = kind === 'shakuhachi' ? 2.2 : 1.1;

      g.gain.setValueAtTime(0.0008, t);
      g.gain.linearRampToValueAtTime(gainPeak, t + (kind === 'shakuhachi' ? 0.032 : 0.018));
      g.gain.setTargetAtTime(gainPeak * 0.72, t + 0.05, 0.06);
      g.gain.exponentialRampToValueAtTime(0.0008, t + dur + 0.06);

      osc.connect(filt);
      filt.connect(g);
      osc.start(t);
      vib.start(t);
      osc.stop(t + dur + 0.1);
      vib.stop(t + dur + 0.1);
      return;
    }

    // 4) Gothic Pipe Organ (Necropolis Biome & Boss)
    if (kind === 'organ' || kind === 'gothicOrganLead') {
      const o1 = ctx.createOscillator();
      const o2 = ctx.createOscillator();
      const o3 = ctx.createOscillator();
      const g2 = ctx.createGain();
      const g3 = ctx.createGain();
      const filt = ctx.createBiquadFilter();

      o1.type = kind === 'gothicOrganLead' ? 'sawtooth' : 'square';
      o2.type = 'triangle';
      o3.type = 'sine';
      o1.frequency.setValueAtTime(freq, t);
      o2.frequency.setValueAtTime(freq * 2, t);
      o3.frequency.setValueAtTime(freq * 0.5, t);
      g2.gain.value = 0.35;
      g3.gain.value = 0.30;

      filt.type = 'lowpass';
      filt.frequency.setValueAtTime(kind === 'gothicOrganLead' ? 3400 : 1900, t);

      g.gain.setValueAtTime(0.0008, t);
      g.gain.linearRampToValueAtTime(gainPeak * 0.78, t + 0.014);
      g.gain.setValueAtTime(gainPeak * 0.72, t + Math.max(0.02, dur * 0.78));
      g.gain.exponentialRampToValueAtTime(0.0008, t + dur + 0.05);

      o1.connect(filt);
      o2.connect(g2);
      g2.connect(filt);
      o3.connect(g3);
      g3.connect(filt);
      filt.connect(g);
      o1.start(t);
      o2.start(t);
      o3.start(t);
      o1.stop(t + dur + 0.08);
      o2.stop(t + dur + 0.08);
      o3.stop(t + dur + 0.08);
      return;
    }

    // 5) Epic Battle Brass, Volcanic Metal, Cyberpunk Darksynth & Prismatic Boss Lead (detuned dual-osc + filter sweep!)
    const o1 = ctx.createOscillator();
    const o2 = ctx.createOscillator();
    const filt = ctx.createBiquadFilter();

    const isMetal = kind === 'forgeMetal' || kind === 'anvilBrass' || kind === 'forgeSynth';
    const isCyber = kind === 'cyberLead' || kind === 'darkSynthLead' || kind === 'cyberArp';
    const isPrism = kind === 'prismSynth' || kind === 'prismBossLead';
    const isDeepHorn = kind === 'leviathanBrass' || kind === 'pharaohBrass';

    o1.type = 'sawtooth';
    o2.type = isMetal || isCyber ? 'square' : isPrism ? 'triangle' : 'sawtooth';
    o1.frequency.setValueAtTime(freq, t);
    o2.frequency.setValueAtTime(isMetal ? freq * 0.5 : isPrism ? freq * 1.006 : freq * 1.0045, t);
    o1.detune.setValueAtTime(isCyber ? -9 : -6, t);
    o2.detune.setValueAtTime(isCyber ? 9 : 6, t);

    filt.type = 'lowpass';
    filt.Q.value = isCyber ? 3.2 : isMetal ? 2.8 : isDeepHorn ? 1.8 : 1.5;
    const startCut = isDeepHorn ? 420 : isMetal ? 650 : 750;
    const peakCut = isCyber ? 4600 : isPrism ? 5200 : isMetal ? 3200 : isDeepHorn ? 2600 : 3600;
    filt.frequency.setValueAtTime(startCut, t);
    filt.frequency.exponentialRampToValueAtTime(peakCut, t + 0.036);
    filt.frequency.exponentialRampToValueAtTime(Math.max(480, peakCut * 0.42), t + dur + 0.05);

    g.gain.setValueAtTime(0.0008, t);
    g.gain.linearRampToValueAtTime(gainPeak * 0.72, t + 0.015);
    g.gain.setTargetAtTime(gainPeak * 0.56, t + 0.05, 0.05);
    g.gain.exponentialRampToValueAtTime(0.0008, t + dur + 0.07);

    o1.connect(filt);
    o2.connect(filt);
    filt.connect(g);
    o1.start(t);
    o2.start(t);
    o1.stop(t + dur + 0.11);
    o2.stop(t + dur + 0.11);
  }

  _playMusicBass(kind, freq, t, dur, gainPeak) {
    if (!freq || freq < 20) return;
    const ctx = this.ctx;
    const osc = ctx.createOscillator();
    const sub = ctx.createOscillator();
    const filt = ctx.createBiquadFilter();
    const g = ctx.createGain();
    const subG = ctx.createGain();

    const isAcid = kind === 'acidBass' || kind === 'industrialSaw' || kind === 'alchemicalPulse';
    const isGallop = kind === 'gallopBass' || kind === 'taikoBass';

    osc.type = isAcid || isGallop ? 'sawtooth' : kind === 'pipePedal' ? 'triangle' : 'sine';
    sub.type = 'sine';
    osc.frequency.setValueAtTime(kind === 'taikoBass' ? freq * 1.28 : freq, t);
    if (kind === 'taikoBass') {
      osc.frequency.exponentialRampToValueAtTime(freq, t + 0.04);
    }
    sub.frequency.setValueAtTime(freq * 0.5, t);
    subG.gain.value = 0.42;

    filt.type = 'lowpass';
    filt.Q.value = isAcid ? 3.8 : 1.2;
    filt.frequency.setValueAtTime(isAcid ? 1350 : isGallop ? 720 : 480, t);
    filt.frequency.exponentialRampToValueAtTime(isAcid ? 210 : 180, t + Math.min(dur, 0.24));

    g.gain.setValueAtTime(0.001, t);
    g.gain.linearRampToValueAtTime(gainPeak, t + 0.01);
    g.gain.exponentialRampToValueAtTime(0.0008, t + dur + 0.04);

    osc.connect(filt);
    sub.connect(subG);
    subG.connect(filt);
    filt.connect(g);
    this._connectToMusicBus(g, false);

    osc.start(t);
    sub.start(t);
    osc.stop(t + dur + 0.07);
    sub.stop(t + dur + 0.07);
  }

  _playMusicPad(kind, chordMidi, transpose, t, dur, gainPeak) {
    const ctx = this.ctx;
    const filt = ctx.createBiquadFilter();
    const g = ctx.createGain();
    filt.type = 'lowpass';
    const cutoff =
      kind === 'icePad' || kind === 'prismChoir'
        ? 1650
        : kind === 'neonPad'
        ? 1400
        : kind === 'gothicChoir' || kind === 'forgeDrone'
        ? 950
        : 1150;
    filt.frequency.setValueAtTime(cutoff, t);
    filt.Q.value = kind === 'oceanPad' ? 2.4 : 0.8;

    g.gain.setValueAtTime(0.0008, t);
    g.gain.linearRampToValueAtTime(gainPeak, t + Math.min(0.28, dur * 0.22));
    g.gain.setValueAtTime(gainPeak * 0.86, t + Math.max(0.3, dur * 0.72));
    g.gain.exponentialRampToValueAtTime(0.0008, t + dur);

    filt.connect(g);
    this._connectToMusicBus(g, true);

    const wave =
      kind === 'neonPad' || kind === 'forgeDrone' || kind === 'gothicChoir'
        ? 'sawtooth'
        : 'triangle';
    const voiceCount = Math.min(3, chordMidi.length);
    for (let i = 0; i < voiceCount; i++) {
      const freq = midiToFreq(chordMidi[i] + transpose);
      if (!freq) continue;
      const osc = ctx.createOscillator();
      osc.type = wave;
      osc.frequency.setValueAtTime(freq, t);
      osc.detune.setValueAtTime((i - 1) * 5, t);
      osc.connect(filt);
      osc.start(t);
      osc.stop(t + dur + 0.05);
    }
  }

  // ==================== THEMATIC PERCUSSION KITS ====================
  _playMusicDrum(kit, kind, t, velocity = 1.0) {
    const ctx = this.ctx;
    const vel = Math.min(1.4, velocity);

    if (kind === 'kick') {
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      const isTaiko = kit.startsWith('taiko');
      const isDarbuka = kit.startsWith('darbuka');
      const isAbyss = kit.startsWith('abyss');
      osc.type = isTaiko ? 'triangle' : 'sine';
      const startF = isDarbuka ? 175 : isTaiko ? 128 : isAbyss ? 110 : 155;
      const endF = isDarbuka ? 72 : isTaiko ? 46 : isAbyss ? 36 : 42;
      const dur = isTaiko ? 0.24 : isAbyss ? 0.26 : 0.15;

      osc.frequency.setValueAtTime(startF, t);
      osc.frequency.exponentialRampToValueAtTime(endF, t + dur * 0.85);
      g.gain.setValueAtTime(0.28 * vel, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + dur);

      osc.connect(g);
      this._connectToMusicBus(g, isTaiko || isAbyss);
      osc.start(t);
      osc.stop(t + dur + 0.03);
      return;
    }

    if (kind === 'snare') {
      if (!this.noiseBuffer) return;
      const isDarbuka = kit.startsWith('darbuka');
      const isTaiko = kit.startsWith('taiko');
      const isForest = kit.startsWith('forest');

      const src = ctx.createBufferSource();
      src.buffer = this.noiseBuffer;
      const filt = ctx.createBiquadFilter();
      const g = ctx.createGain();
      filt.type = 'bandpass';
      filt.frequency.setValueAtTime(isDarbuka ? 2400 : isTaiko ? 1650 : isForest ? 1200 : 1850, t);
      filt.Q.value = isDarbuka || isForest ? 3.0 : 1.2;
      const dur = isDarbuka || isForest ? 0.075 : 0.13;

      g.gain.setValueAtTime(0.16 * vel, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + dur);
      src.connect(filt);
      filt.connect(g);
      this._connectToMusicBus(g, false);
      src.start(t);
      src.stop(t + dur + 0.02);

      // Drum body tone
      const body = ctx.createOscillator();
      const bg = ctx.createGain();
      body.type = 'triangle';
      body.frequency.setValueAtTime(isDarbuka ? 420 : isForest ? 540 : 215, t);
      body.frequency.exponentialRampToValueAtTime(isDarbuka ? 240 : 110, t + 0.07);
      bg.gain.setValueAtTime(0.12 * vel, t);
      bg.gain.exponentialRampToValueAtTime(0.001, t + 0.08);
      body.connect(bg);
      this._connectToMusicBus(bg, false);
      body.start(t);
      body.stop(t + 0.09);
      return;
    }

    if (kind === 'hat') {
      if (!this.noiseBuffer) return;
      const src = ctx.createBufferSource();
      src.buffer = this.noiseBuffer;
      const filt = ctx.createBiquadFilter();
      const g = ctx.createGain();
      filt.type = 'highpass';
      filt.frequency.setValueAtTime(kit.startsWith('glacier') ? 8200 : kit.startsWith('forest') ? 4800 : 6800, t);
      g.gain.setValueAtTime(0.065 * vel, t);
      g.gain.exponentialRampToValueAtTime(0.0008, t + 0.042);
      src.connect(filt);
      filt.connect(g);
      this._connectToMusicBus(g, false);
      src.start(t);
      src.stop(t + 0.05);
      return;
    }

    // SIGNATURE BIOME ACCENT PERCUSSION
    if (kind === 'accent') {
      if (kit.startsWith('anvil')) {
        // Metallic Obsidian Forge Anvil Clang!
        [1180, 1890, 2680].forEach((f, i) => {
          const osc = ctx.createOscillator();
          const g = ctx.createGain();
          osc.type = i === 0 ? 'square' : 'triangle';
          osc.frequency.setValueAtTime(f, t);
          osc.frequency.exponentialRampToValueAtTime(f * 0.94, t + 0.24);
          g.gain.setValueAtTime((0.085 / (i + 1)) * vel, t);
          g.gain.exponentialRampToValueAtTime(0.0008, t + 0.26);
          osc.connect(g);
          this._connectToMusicBus(g, true);
          osc.start(t);
          osc.stop(t + 0.28);
        });
      } else if (kit.startsWith('taiko')) {
        // Japanese Wooden Taiko Rim / Temple Clapper ("Ka!")
        const osc = ctx.createOscillator();
        const g = ctx.createGain();
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(920, t);
        osc.frequency.exponentialRampToValueAtTime(480, t + 0.06);
        g.gain.setValueAtTime(0.14 * vel, t);
        g.gain.exponentialRampToValueAtTime(0.0008, t + 0.075);
        osc.connect(g);
        this._connectToMusicBus(g, true);
        osc.start(t);
        osc.stop(t + 0.09);
      } else if (kit.startsWith('abyss')) {
        // Atlantean Underwater Sonar Ping
        const osc = ctx.createOscillator();
        const g = ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(1174, t);
        g.gain.setValueAtTime(0.075 * vel, t);
        g.gain.exponentialRampToValueAtTime(0.0008, t + 0.32);
        osc.connect(g);
        this._connectToMusicBus(g, true);
        osc.start(t);
        osc.stop(t + 0.35);
      } else if (kit.startsWith('gothic') || kit.startsWith('glacier') || kit.startsWith('crucible')) {
        // Haunted Bell / Ice Chime / Alchemical Bell
        const base = kit.startsWith('gothic') ? 523.25 : kit.startsWith('glacier') ? 1568 : 1046.5;
        const osc = ctx.createOscillator();
        const g = ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(base, t);
        g.gain.setValueAtTime(0.08 * vel, t);
        g.gain.exponentialRampToValueAtTime(0.0008, t + 0.36);
        osc.connect(g);
        this._connectToMusicBus(g, true);
        osc.start(t);
        osc.stop(t + 0.39);
      } else {
        // Crisp Metallic Shimmer / Cymbal / Rim
        const osc = ctx.createOscillator();
        const g = ctx.createGain();
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(kit.startsWith('synthwave') ? 740 : 1240, t);
        osc.frequency.exponentialRampToValueAtTime(kit.startsWith('synthwave') ? 220 : 680, t + 0.07);
        g.gain.setValueAtTime(0.09 * vel, t);
        g.gain.exponentialRampToValueAtTime(0.0008, t + 0.085);
        osc.connect(g);
        this._connectToMusicBus(g, false);
        osc.start(t);
        osc.stop(t + 0.1);
      }
    }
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
      this.ctx
        .resume()
        .then(() => {
          if (this.ctx) this.musicNextNoteTime = this.ctx.currentTime + 0.06;
        })
        .catch(() => {});
    }
  }

  /**
   * Quelonio Q1 ("Fortaleza del Eclipse Solar"): crystalline obsidian-gold astrolabe gong & shield wave.
   */
  playPetEclipseAegis(isUltimate = false) {
    if (this.muted || this.sfxVolume <= 0.01) return;
    try {
      this.ensureContext();
      if (!this.ctx || this.ctx.state !== 'running') return;
      const t0 = this.ctx.currentTime;
      const dur = isUltimate ? 0.85 : 0.42;
      const freqs = isUltimate ? [196, 392, 587.33, 880, 1174.66] : [293.66, 587.33, 880];
      freqs.forEach((f, idx) => {
        const osc = this.ctx.createOscillator();
        const g = this.ctx.createGain();
        osc.type = idx === 0 ? 'triangle' : 'sine';
        osc.frequency.setValueAtTime(f, t0 + idx * 0.025);
        osc.frequency.exponentialRampToValueAtTime(f * 0.96, t0 + dur);
        g.gain.setValueAtTime(0.0001, t0 + idx * 0.025);
        g.gain.linearRampToValueAtTime((isUltimate ? 0.14 : 0.09) / (1 + idx * 0.45), t0 + idx * 0.025 + 0.02);
        g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
        osc.connect(g);
        g.connect(this.sfxGain);
        osc.start(t0 + idx * 0.025);
        osc.stop(t0 + dur + 0.04);
      });
    } catch {
      // Ignore audio errors
    }
  }

  /**
   * Cerberito C1 ("Cachorro del Eclipse Crepuscular"): resonant spectral twilight howl + golden eclipse chime.
   */
  playPetTwilightHowl(isUltimate = false) {
    if (this.muted || this.sfxVolume <= 0.01) return;
    try {
      this.ensureContext();
      if (!this.ctx || this.ctx.state !== 'running') return;
      const t0 = this.ctx.currentTime;
      const dur = isUltimate ? 0.78 : 0.34;
      const osc = this.ctx.createOscillator();
      const filter = this.ctx.createBiquadFilter();
      const g = this.ctx.createGain();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(isUltimate ? 310 : 420, t0);
      osc.frequency.exponentialRampToValueAtTime(isUltimate ? 620 : 540, t0 + dur * 0.42);
      osc.frequency.exponentialRampToValueAtTime(isUltimate ? 240 : 280, t0 + dur);
      filter.type = 'bandpass';
      filter.frequency.setValueAtTime(980, t0);
      filter.Q.setValueAtTime(2.6, t0);
      g.gain.setValueAtTime(0.0001, t0);
      g.gain.linearRampToValueAtTime(isUltimate ? 0.15 : 0.09, t0 + 0.04);
      g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
      osc.connect(filter);
      filter.connect(g);
      g.connect(this.sfxGain);
      osc.start(t0);
      osc.stop(t0 + dur + 0.04);

      if (isUltimate) {
        [659.25, 987.77, 1318.5].forEach((f, i) => {
          const chime = this.ctx.createOscillator();
          const cg = this.ctx.createGain();
          chime.type = 'sine';
          chime.frequency.setValueAtTime(f, t0 + 0.05 + i * 0.04);
          cg.gain.setValueAtTime(0.0001, t0 + 0.05 + i * 0.04);
          cg.gain.linearRampToValueAtTime(0.065, t0 + 0.07 + i * 0.04);
          cg.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.72);
          chime.connect(cg);
          cg.connect(this.sfxGain);
          chime.start(t0 + 0.05 + i * 0.04);
          chime.stop(t0 + 0.76);
        });
      }
    } catch {
      // Ignore audio errors
    }
  }

  /**
   * Cerberito C2 ("Sabueso de Porcelana y Rubí"): crystalline imperial porcelain chord + ruby diamond burst.
   */
  playPetRubyHowl(isUltimate = false) {
    if (this.muted || this.sfxVolume <= 0.01) return;
    try {
      this.ensureContext();
      if (!this.ctx || this.ctx.state !== 'running') return;
      const t0 = this.ctx.currentTime;
      const dur = isUltimate ? 0.90 : 0.36;
      const chord = isUltimate ? [523.25, 659.25, 783.99, 1046.5, 1567.98] : [587.33, 880, 1174.66];
      chord.forEach((f, idx) => {
        const osc = this.ctx.createOscillator();
        const g = this.ctx.createGain();
        osc.type = idx % 2 === 0 ? 'triangle' : 'sine';
        osc.frequency.setValueAtTime(f, t0 + idx * 0.022);
        osc.frequency.exponentialRampToValueAtTime(f * 1.015, t0 + dur * 0.35);
        osc.frequency.exponentialRampToValueAtTime(f * 0.99, t0 + dur);
        g.gain.setValueAtTime(0.0001, t0 + idx * 0.022);
        g.gain.linearRampToValueAtTime((isUltimate ? 0.11 : 0.075) / (1 + idx * 0.32), t0 + idx * 0.022 + 0.015);
        g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
        osc.connect(g);
        g.connect(this.sfxGain);
        osc.start(t0 + idx * 0.022);
        osc.stop(t0 + dur + 0.04);
      });
    } catch {
      // Ignore audio errors
    }
  }
}

