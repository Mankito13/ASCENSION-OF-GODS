// In-Game HUD Controller: Hit Segments (HP & Shield), Mana, 2 Weapon Slots,
// Divine Ability Timer/Mana, Boss Bar, Minimap, Prompts & Floating Damage Numbers.

import * as THREE from 'three';
import { RARITY_INFO, ROOM_TYPES, RUN_MODES } from '../core/constants.js';
import { WEAPON_TYPE_INFO } from '../data/weapons.js';
import { WEAPON_SKINS_DATA, SKINS_DATA } from '../data/skins.js';
import { GODS_DATA } from '../data/gods.js';
import { getBiome } from '../world/biomes.js';
import {
  t,
  isEnglish,
  getLanguage,
  locBiome,
  locBoss,
  locWeapon,
  locRarity,
  locWeaponType,
  locBlessing,
  locPet,
  locTorment,
  locGod,
} from '../i18n/i18n.js';

const locText = (obj, field) =>
  !obj ? '' : isEnglish() ? obj[`${field}En`] || obj[field] || '' : obj[field] || '';

export class HUDManager {
  constructor(game) {
    this.game = game;
    this.overlay = document.getElementById('hud-overlay');
    this.floatingLayer = document.getElementById('floating-layer');

    // Cache DOM refs
    this.elAvatar = document.getElementById('hud-god-avatar');
    this.elGodName = document.getElementById('hud-god-name');
    this.elGodLv = document.getElementById('hud-god-lv');
    this.elGold = document.getElementById('hud-run-gold');
    this.elDiffBadge = document.getElementById('hud-diff-badge');

    this.elHpTrack = document.getElementById('hud-hp-track');
    this.elHpSegs = document.getElementById('hud-hp-segments');
    this.elHpText = document.getElementById('hud-hp-text');
    this.elShSegs = document.getElementById('hud-shield-segments');
    this.elShText = document.getElementById('hud-shield-text');
    this.elManaFill = document.getElementById('hud-mana-fill');
    this.elManaText = document.getElementById('hud-mana-text');
    this.elPetChip = document.getElementById('hud-pet-chip');
    this.elStatusStrip = document.getElementById('hud-status-strip');
    this.elBlessingsStrip = document.getElementById('hud-blessings-strip');

    this.elBiomeName = document.getElementById('hud-biome-name');
    this.elRoomLabel = document.getElementById('hud-room-label');
    this.elRoomStatus = document.getElementById('hud-room-status');
    this.elTormentPill = document.getElementById('hud-torment-pill');
    this.elComboBadge = document.getElementById('hud-combo-badge');

    this.elBossBar = document.getElementById('hud-boss-bar');
    this.elBossName = document.getElementById('hud-boss-name');
    this.elBossPhase = document.getElementById('hud-boss-phase');
    this.elBossFill = document.getElementById('hud-boss-fill');

    this.elWeaponSlots = [
      document.getElementById('hud-weapon-0'),
      document.getElementById('hud-weapon-1'),
    ];
    this.elWeaponMasks = [
      document.getElementById('hud-w0-cd-mask'),
      document.getElementById('hud-w1-cd-mask'),
    ];
    this.elWeaponNames = [
      document.getElementById('hud-w0-name'),
      document.getElementById('hud-w1-name'),
    ];
    this.elWeaponRarities = [
      document.getElementById('hud-w0-rarity'),
      document.getElementById('hud-w1-rarity'),
    ];
    this.elWeaponManas = [
      document.getElementById('hud-w0-mana'),
      document.getElementById('hud-w1-mana'),
    ];
    this.elAbilityBtn = document.getElementById('hud-ability-btn');
    this.elAbilityMask = document.getElementById('hud-ability-cd-mask');
    this.elAbilityIcon = document.getElementById('hud-ability-icon');
    this.elAbilityName = document.getElementById('hud-ability-name');
    this.elAbilityState = document.getElementById('hud-ability-state');

    this.elInteract = document.getElementById('hud-interact-prompt');
    this.elInteractText = document.getElementById('hud-interact-text');
    this.elAnnouncement = document.getElementById('hud-announcement');
    this._ensureWeaponPreviewDom();

    this.minimapFrame = document.getElementById('hud-minimap-frame');
    this.minimapExpandBtn = document.getElementById('btn-minimap-expand');
    this.minimapCanvas = document.getElementById('minimap-canvas');
    this.minimapCtx = this.minimapCanvas.getContext('2d');
    this.tacticalMapModal = document.getElementById('modal-tactical-map');
    this.tacticalMapCanvas = document.getElementById('tactical-map-canvas');
    this.tacticalMapSubtitle = document.getElementById('tactical-map-subtitle');
    this.tacticalMapOpen = false;

    this.elVignette = document.getElementById('fx-damage-vignette');
    this.elShieldBreak = document.getElementById('fx-shield-break');
    this.elLowHp = document.getElementById('fx-low-hp');
    this.elAbilityFlash = document.getElementById('fx-ability-flash');

    this._lastMaxHp = -1;
    this._lastMaxShield = -1;
    this._lastHpVal = -1;
    this._lastShieldVal = -1;
    this._lastPetSig = '__init__';
    this._lastStatusSig = '__init__';
    this._lastBlessingSig = '__init__';
    this._lastWeaponPreviewSig = '';
    this._lastMinimapSig = '';
    this._lastTacticalMapSig = '';
    this._hudCache = Object.create(null);
    this._minimapRedrawCount = 0;
    this._announcementTimer = 0;
    this._vignetteTimer = 0;
    this._shieldBreakTimer = 0;
    this._abilityFlashTimer = 0;

    // Pooled floating DOM numbers (GPU-composited via translate3d — zero layout reflow per frame!)
    this.floatPool = [];
    this.activeFloats = [];
    this.maxActiveFloats = 24;
    this._projVec = new THREE.Vector3();

    this._bindClicks();
  }

  _setText(key, el, val) {
    if (!el || this._hudCache[key] === val) return;
    this._hudCache[key] = val;
    el.textContent = val;
  }

  _setClass(key, el, cls) {
    if (!el || this._hudCache[key] === cls) return;
    this._hudCache[key] = cls;
    el.className = cls;
  }

  _setToggle(key, el, cls, flag) {
    const b = Boolean(flag);
    if (!el || this._hudCache[key] === b) return;
    this._hudCache[key] = b;
    el.classList.toggle(cls, b);
  }

  _setStyle(key, el, prop, val) {
    if (!el || this._hudCache[key] === val) return;
    this._hudCache[key] = val;
    el.style[prop] = val;
  }

  invalidateMinimap() {
    this._lastMinimapSig = '';
    this._lastTacticalMapSig = '';
  }

  refreshLocalizedUI() {
    this._lastPetSig = '__init__';
    this._lastStatusSig = '__init__';
    this._lastBlessingSig = '__init__';
    this._lastWeaponPreviewSig = '';
    this._hudCache = Object.create(null);
    this.invalidateMinimap();
    if (this.game.player?.blessings) {
      this._syncBlessings(this.game.player.blessings, true);
    }
    this._syncPetChip();
  }

  setMaxFloatingTexts(limit = 24) {
    this.maxActiveFloats = Math.max(8, Math.min(36, Math.round(limit)));
  }

  _bindClicks() {
    this.elWeaponSlots[0].addEventListener('click', () => {
      if (this.game.player.swapWeapon(0)) this.game.sound.playWeaponSwap();
    });
    this.elWeaponSlots[1].addEventListener('click', () => {
      if (this.game.player.swapWeapon(1)) this.game.sound.playWeaponSwap();
    });
    document.getElementById('btn-hud-swap').addEventListener('click', () => {
      if (this.game.player.swapWeapon()) this.game.sound.playWeaponSwap();
    });
    this.elAbilityBtn.addEventListener('click', () => {
      this.game.input.abilityPressed = true;
    });
    document.getElementById('btn-hud-pause').addEventListener('click', () => {
      this.closeTacticalMap();
      this.game.togglePause();
    });
    document.getElementById('btn-hud-mute').addEventListener('click', () => {
      this.game.toggleMute();
    });
    const openMap = (e) => {
      e?.stopPropagation?.();
      e?.currentTarget?.blur?.();
      if (
        !this.game.floorMap ||
        this.game.state !== 'PLAYING' ||
        this.game.portalTransition ||
        this.game.settingsOverlayOpen ||
        this.game.storeOverlayOpen ||
        this.game.accountOverlayOpen ||
        this.game.battlePassOverlayOpen
      ) {
        return;
      }
      this.game.sound.playUiClick();
      this.openTacticalMap();
    };
    this.minimapFrame?.addEventListener('click', openMap);
    this.minimapExpandBtn?.addEventListener('click', openMap);
    document.getElementById('btn-tactical-map-close')?.addEventListener('click', () => {
      this.game.sound.playUiClick();
      this.closeTacticalMap();
    });
    this.tacticalMapModal?.addEventListener('click', (e) => {
      if (e.target === this.tacticalMapModal) {
        this.game.sound.playUiClick();
        this.closeTacticalMap();
      }
    });
    window.addEventListener('keydown', (e) => {
      if (this.tacticalMapOpen && (e.code === 'Escape' || e.key === 'Escape')) {
        e.preventDefault();
        e.stopPropagation();
        this.game.sound.playUiClick();
        this.closeTacticalMap();
        if (this.game.input) this.game.input.pausePressed = false;
      }
    }, true);
    if (this.elInteract) {
      this.elInteract.addEventListener('click', () => {
        if (!this.elInteract.classList.contains('hidden')) {
          this.game.input.interactPressed = true;
        }
      });
    }
  }

  openTacticalMap() {
    if (!this.tacticalMapModal || !this.game.floorMap || this.game.state !== 'PLAYING') return;
    this.tacticalMapOpen = true;
    this.tacticalMapModal.classList.remove('hidden');
    if (this.tacticalMapSubtitle) {
      const bName = this.elBiomeName?.textContent?.trim() || '';
      const rLbl = this.elRoomLabel?.textContent?.trim() || '';
      this.tacticalMapSubtitle.textContent = bName && rLbl ? `${bName} · ${rLbl}` : bName || rLbl;
    }
    this._lastTacticalMapSig = '';
    this._renderMapToCanvas(this.tacticalMapCanvas, this.game.floorMap, true);
  }

  closeTacticalMap() {
    this.tacticalMapOpen = false;
    this.tacticalMapModal?.classList.add('hidden');
  }

  setVisible(vis) {
    this.overlay.classList.toggle('active', vis);
    this._hudCache = Object.create(null);
    this.invalidateMinimap();
    if (!vis) {
      this.closeTacticalMap();
      this.clearFloatingTexts();
      this.elInteract.classList.add('hidden');
      this.elAnnouncement.classList.add('hidden');
      this.elAnnouncement.classList.remove('shifted');
      if (this.elWeaponPreview) this.elWeaponPreview.classList.add('hidden');
      if (this.elStatusStrip) this.elStatusStrip.classList.add('hidden');
      this._lastStatusSig = '__init__';
      this._lastWeaponPreviewSig = '';
      this.elComboBadge.classList.add('hidden');
      this.elLowHp.classList.remove('active');
      this.elShieldBreak.style.opacity = '0';
    }
  }

  triggerDamageVignette() {
    this._vignetteTimer = 0.28;
    this.elVignette.style.opacity = '1';
  }

  triggerShieldBreakFlash() {
    this._shieldBreakTimer = 0.34;
    this.elShieldBreak.style.opacity = '1';
  }

  triggerAbilityFlash() {
    this._abilityFlashTimer = 0.24;
    this.elAbilityFlash.style.opacity = '1';
  }

  pulseComboBadge(streak) {
    this.elComboBadge.textContent = t('hud.streak', { n: streak });
    this.elComboBadge.classList.remove('hidden', 'pop');
    // Force reflow for crisp punch animation
    void this.elComboBadge.offsetWidth;
    this.elComboBadge.classList.add('pop');
  }

  showAnnouncement(text, duration = 2.0) {
    this.elAnnouncement.textContent = text;
    this.elAnnouncement.classList.remove('hidden');
    this._announcementTimer = duration;
  }

  hideAnnouncement() {
    this._announcementTimer = 0;
    if (this.elAnnouncement) this.elAnnouncement.classList.add('hidden');
  }

  spawnFloatingText(worldX, worldY, worldZ, text, kind = 'dmg') {
    // Enforce adaptive mobile cap by recycling the oldest non-crit popup first
    if (this.activeFloats.length >= this.maxActiveFloats) {
      let recycleIdx = this.activeFloats.findIndex((item) => item.kind !== 'crit');
      if (recycleIdx === -1) recycleIdx = 0;
      const old = this.activeFloats.splice(recycleIdx, 1)[0];
      if (old) {
        old.el.style.display = 'none';
        this.floatPool.push(old.el);
      }
    }

    let el = this.floatPool.pop();
    if (!el) {
      el = document.createElement('div');
      this.floatingLayer.appendChild(el);
    }
    el.className = `float-num ${kind}`;
    el.textContent = text;
    el.style.opacity = '1';
    el.style.display = 'block';

    const maxLife = kind === 'crit' ? 0.98 : 0.74;
    this.activeFloats.push({
      el,
      kind,
      x: worldX + (Math.random() - 0.5) * 0.65,
      y: worldY,
      z: worldZ + (Math.random() - 0.5) * 0.25,
      vy: kind === 'crit' ? 2.55 : 1.75,
      life: maxLife,
      maxLife,
    });
  }

  clearFloatingTexts() {
    for (const f of this.activeFloats) {
      f.el.style.display = 'none';
      this.floatPool.push(f.el);
    }
    this.activeFloats.length = 0;
  }

  showInteractPrompt(label) {
    if (!this.elInteract) return;
    if (label) {
      this._setText('interactTxt', this.elInteractText, label);
      this._setToggle('interactHide', this.elInteract, 'hidden', false);
    } else {
      this._setToggle('interactHide', this.elInteract, 'hidden', true);
    }
  }

  hideInteractPrompt() {
    if (!this.elInteract) return;
    this._setToggle('interactHide', this.elInteract, 'hidden', true);
  }

  updateFloatingTexts(dt, camera = null) {
    // FX & announcement fade timers (works both during combat and cinematic chambers)
    if (this._vignetteTimer > 0) {
      this._vignetteTimer -= dt;
      if (this._vignetteTimer <= 0 && this.elVignette) this.elVignette.style.opacity = '0';
    }
    if (this._shieldBreakTimer > 0) {
      this._shieldBreakTimer -= dt;
      if (this._shieldBreakTimer <= 0 && this.elShieldBreak) this.elShieldBreak.style.opacity = '0';
    }
    if (this._abilityFlashTimer > 0) {
      this._abilityFlashTimer -= dt;
      if (this._abilityFlashTimer <= 0 && this.elAbilityFlash) this.elAbilityFlash.style.opacity = '0';
    }
    if (this._announcementTimer > 0) {
      this._announcementTimer -= dt;
      if (this._announcementTimer <= 0 && this.elAnnouncement) this.elAnnouncement.classList.add('hidden');
    }

    // Floating text projection (GPU-composited transform: translate3d — zero layout reflow!)
    const cam = camera || this.game.camera;
    if (this.activeFloats.length > 0 && cam) {
      const w = window.innerWidth;
      const h = window.innerHeight;
      for (let i = this.activeFloats.length - 1; i >= 0; i--) {
        const f = this.activeFloats[i];
        f.life -= dt;
        f.y += f.vy * dt;
        if (f.life <= 0) {
          f.el.style.display = 'none';
          this.floatPool.push(f.el);
          this.activeFloats.splice(i, 1);
          continue;
        }
        this._projVec.set(f.x, f.y, f.z).project(cam);
        const sx = ((this._projVec.x * 0.5 + 0.5) * w) | 0;
        const sy = ((-this._projVec.y * 0.5 + 0.5) * h) | 0;
        const age = f.maxLife - f.life;
        const pop = age < 0.14 ? 0.65 + (age / 0.14) * 0.35 : 1;
        f.el.style.transform = `translate3d(${sx}px, ${sy}px, 0) translate(-50%, -50%) scale(${pop.toFixed(2)})`;
        f.el.style.opacity = `${Math.min(1, (f.life / f.maxLife) * 1.6).toFixed(2)}`;
      }
    }
  }

  update(
    dt,
    player,
    dungeon,
    enemies,
    boss,
    interactLabel,
    diffLabel,
    runGold = 0,
    roomWave = 0,
    roomTotalWaves = 1,
    previewWeaponInfo = null
  ) {
    this.updateFloatingTexts(dt, this.game.camera);

    // Low HP danger pulse (unmistakable warning when Shield is depleted & HP <= 2, or HP === 1)
    const lowDanger = player.alive && (player.hp <= 1 || (player.hp <= 2 && player.shield === 0));
    this._setToggle('lowDanger', this.elLowHp, 'active', lowDanger);
    this._setToggle('lowDangerTrack', this.elHpTrack, 'low-danger', lowDanger);

    // Rapid Kill Streak Combo Badge
    const en = isEnglish();
    const showCombo = this.game.comboCount >= 3 && this.game.comboTimer > 0;
    this._setToggle('comboHidden', this.elComboBadge, 'hidden', !showCombo);
    if (showCombo) {
      this._setText('comboText', this.elComboBadge, t('hud.streak', { n: this.game.comboCount }));
    }

    if (!player.godConfig) return;

    // Header info (dirty-checked — 0 DOM writes when unchanged!)
    const locG = locGod(player.godId) || player.godConfig;
    this._setText('avatarIcon', this.elAvatar, player.godConfig.icon);
    this._setStyle('avatarBg', this.elAvatar, 'background', player.godConfig.accentColor);
    this._setText('godName', this.elGodName, player.godConfig.name);
    const isTrial = Boolean(
      this.game.activeRunIsTrial ||
        (this.game.lobbyPhase === 'roaming' &&
          this.game.lobbyTrialGodId &&
          player.godId === this.game.lobbyTrialGodId &&
          !this.game.save.isGodUnlocked(player.godId))
    );
    const lvText = t('common.lvShort', { lv: player.level });
    const godLvStr = isTrial
      ? en
        ? '🎟️ TRIAL'
        : '🎟️ PRUEBA'
      : player.ascended
      ? `${lvText} 👑`
      : lvText;
    this._setText('godLv', this.elGodLv, godLvStr);
    this._setToggle('godLvAsc', this.elGodLv, 'ascended', !isTrial && Boolean(player.ascended));
    this._setToggle('godLvTrial', this.elGodLv, 'trial', isTrial);
    if (this.elGold) this._setText('runGold', this.elGold, `${runGold}`);
    const diffStr =
      diffLabel === 'DIFÍCIL' || diffLabel === 'Difícil'
        ? t('common.hardUpper')
        : diffLabel === 'NORMAL' || diffLabel === 'Normal'
        ? t('common.normalUpper')
        : diffLabel;
    this._setText('diffBadge', this.elDiffBadge, diffStr);

    // HP & Shield discrete hit segments
    this._syncSegments(this.elHpSegs, player.hp, player.maxHp, '_lastMaxHp', '_lastHpVal');
    this._setText('hpText', this.elHpText, `${player.hp}/${player.maxHp}`);
    this._syncSegments(this.elShSegs, player.shield, player.maxShield, '_lastMaxShield', '_lastShieldVal');
    this._setText('shText', this.elShText, `${player.shield}/${player.maxShield}`);

    // Mana bar (quantized to 0.5% to avoid subpixel style churn while regenerating)
    const manaPct = Math.max(0, Math.min(100, Math.round(((player.mana / player.maxMana) * 100) * 2) / 2));
    this._setStyle('manaWidth', this.elManaFill, 'width', `${manaPct}%`);
    this._setText('manaText', this.elManaText, `${Math.floor(player.mana)}`);

    // Companion Pet Status Chip, Elemental Status Chips & Run Blessings strip
    this._syncPetChip();
    this._syncStatuses(player);
    this._syncBlessings(player.blessings || []);

    // Biome & Level / Tower Floor / Tutorial Room + Torment Pill
    if (this.game.runMode === RUN_MODES.TUTORIAL) {
      this._setText('biomeName', this.elBiomeName, '🎓 TUTORIAL');
      const stepNum = Math.min(8, (dungeon?.roomNode?.distFromStart || 0) + 1);
      this._setText('roomLabel', this.elRoomLabel, en ? `Room ${stepNum}/8` : `Sala ${stepNum}/8`);
    } else {
      const biome = locBiome(getBiome(this.game.biomeIndex));
      this._setText('biomeName', this.elBiomeName, biome.shortName);
      if (this.game.runMode === RUN_MODES.TOWER) {
        const cyc = this.game.towerCycle > 0 ? ` C${this.game.towerCycle + 1}` : '';
        this._setText('roomLabel', this.elRoomLabel, `🗼 ${en ? 'F' : 'P'}${this.game.towerFloor}${cyc}`);
      } else {
        this._setText('roomLabel', this.elRoomLabel, `${this.game.biomeIndex + 1}-${this.game.levelIndex + 1}`);
      }
    }

    if (this.game.tormentLevel > 0) {
      const tDef = locTorment(this.game.getTormentConfig());
      this._setText('tormentText', this.elTormentPill, `🔥 T-${tDef.roman}`);
      const tTitle = `${tDef.name}: ${tDef.shortDesc}`;
      if (this._hudCache.tormentTitle !== tTitle) {
        this._hudCache.tormentTitle = tTitle;
        this.elTormentPill.title = tTitle;
      }
      this._setToggle('tormentHidden', this.elTormentPill, 'hidden', false);
    } else {
      this._setToggle('tormentHidden', this.elTormentPill, 'hidden', true);
    }

    const rType = dungeon.roomNode?.type;
    let remaining = boss && boss.alive ? 1 : 0;
    for (let i = 0; i < enemies.length; i++) {
      if (enemies[i].alive) remaining++;
    }
    let roomStatusText = '';
    let roomStatusCleared = false;
    if (rType === ROOM_TYPES.CHALLENGE && !dungeon.cleared) {
      const wNum = Math.max(1, roomWave || 1);
      const wTot = Math.max(2, roomTotalWaves || 2);
      roomStatusText = en
        ? `🔒 ⚔ Challenge ${wNum}/${wTot} (${remaining})`
        : `🔒 ⚔ Desafío ${wNum}/${wTot} (${remaining})`;
    } else if (rType === ROOM_TYPES.ELITE_TRAP && !dungeon.cleared) {
      const wNum = Math.max(1, roomWave || 1);
      const wTot = Math.max(1, roomTotalWaves || 1);
      roomStatusText =
        wTot > 1
          ? en
            ? `🔒 ♛ Elites ${wNum}/${wTot} (${remaining})`
            : `🔒 ♛ Élites ${wNum}/${wTot} (${remaining})`
          : en
          ? `🔒 ♛ Elites (${remaining})`
          : `🔒 ♛ Élites (${remaining})`;
    } else if (!dungeon.cleared && !dungeon.isBossRoom && roomTotalWaves > 1) {
      const wNum = Math.max(1, roomWave || 1);
      roomStatusText = en
        ? `🔒 ⚔ W${wNum}/${roomTotalWaves} (${remaining})`
        : `🔒 ⚔ Ol.${wNum}/${roomTotalWaves} (${remaining})`;
    } else if (remaining > 0) {
      roomStatusText = dungeon.isBossRoom ? (en ? '⚠ BOSS' : '⚠ JEFE') : `🔒 ⚔ ${remaining}`;
    } else if ((dungeon.tier4Portal && dungeon.tier4Portal.active) || (dungeon.bloomTier4Portal && dungeon.bloomTier4Portal.active)) {
      const pCount =
        (dungeon.portal?.active ? 1 : 0) +
        (dungeon.tier4Portal?.active ? 1 : 0) +
        (dungeon.bloomTier4Portal?.active ? 1 : 0);
      roomStatusText = en ? `✨ ${pCount} Portals` : `✨ ${pCount} Portales`;
      roomStatusCleared = true;
    } else if (dungeon.portal && dungeon.portal.active) {
      roomStatusText = '✦ Portal';
      roomStatusCleared = true;
    } else {
      roomStatusText =
        rType === ROOM_TYPES.TREASURE
          ? en
            ? '★ Treasure'
            : '★ Tesoro'
          : rType === ROOM_TYPES.SHOP
          ? en
            ? '★ Merchant'
            : '★ Mercader'
          : rType === ROOM_TYPES.ALTAR
          ? '♦ Altar'
          : rType === ROOM_TYPES.CHALLENGE
          ? en
            ? '✓ Challenge'
            : '✓ Desafío'
          : rType === ROOM_TYPES.ELITE_TRAP
          ? en
            ? '✓ Elites'
            : '✓ Élites'
          : rType === ROOM_TYPES.MANA_ROOM
          ? en
            ? '✦ Mana'
            : '✦ Maná'
          : rType === ROOM_TYPES.GOLD_ROOM
          ? en
            ? '🪙 Gold'
            : '🪙 Oro'
          : t('hud.roomClear');
      roomStatusCleared = true;
    }
    this._setText('roomStatusText', this.elRoomStatus, roomStatusText);
    this._setToggle('roomStatusCleared', this.elRoomStatus, 'cleared', roomStatusCleared);

    // Boss HP Bar (with live Divine Armor % & Phase Shield glow)
    if (boss && boss.alive) {
      this._setToggle('bossHidden', this.elBossBar, 'hidden', false);
      this._setText('bossName', this.elBossName, locBoss(boss.def.name));
      const phaseNum = boss.phase === 1 ? 'I' : boss.phase === 2 ? 'II' : 'III';
      const roman = t('hud.phase', { roman: phaseNum });
      const resistPct = Math.round((boss.getEffectiveDamageResist ? boss.getEffectiveDamageResist() : 0) * 100);
      const hasPhaseShield = (boss.phaseArmorTimer || 0) > 0;
      const baseTag = boss.def.isMiniboss
        ? `${en ? 'MINIBOSS' : 'MINIJEFE'} · ${roman}`
        : boss.def.isTier4FinalBoss
        ? `TIER 4 · ${roman}`
        : roman;
      const hpStr = `${Math.ceil(boss.hp)}/${boss.maxHp}`;
      const armorTag = hasPhaseShield
        ? `🛡️ ${resistPct}% ${en ? 'SHIELD' : 'ESCUDO'}`
        : resistPct > 0
        ? `🛡️ ${resistPct}%`
        : '';
      this._setText('bossPhase', this.elBossPhase, armorTag ? `${baseTag} · ${armorTag} · ${hpStr}` : `${baseTag} · ${hpStr}`);
      this._setToggle('bossShield', this.elBossBar, 'phase-shield', hasPhaseShield);
      const bossPct = Math.max(0, Math.round(((boss.hp / boss.maxHp) * 100) * 4) / 4);
      this._setStyle('bossFillW', this.elBossFill, 'width', `${bossPct}%`);
    } else {
      this._setToggle('bossShield', this.elBossBar, 'phase-shield', false);
      this._setToggle('bossHidden', this.elBossBar, 'hidden', true);
    }

    // 2 Weapon Slots (cached refs + dirty-checked DOM updates)
    for (let i = 0; i < 2; i++) {
      const slotEl = this.elWeaponSlots[i];
      const maskEl = this.elWeaponMasks[i];
      const elName = this.elWeaponNames[i];
      const elRarity = this.elWeaponRarities[i];
      const elMana = this.elWeaponManas[i];
      const weapon = player.weapons[i];
      const cd = player.slotCooldowns ? player.slotCooldowns[i] || 0 : 0;
      const maxCd = player.slotMaxCooldowns ? player.slotMaxCooldowns[i] || 0 : 0;
      const ratio = player.getSlotCooldownRatio ? player.getSlotCooldownRatio(i) : 0;
      const notEnoughMana = Boolean(weapon && weapon.manaCost > 0 && player.mana < weapon.manaCost);
      const isChargingBow = Boolean(weapon && weapon.type === 'bow' && player.activeSlot === i && player.bowCharging);

      this._setToggle(`w${i}_act`, slotEl, 'active', player.activeSlot === i);
      this._setToggle(`w${i}_emp`, slotEl, 'empty', !weapon);
      this._setToggle(`w${i}_cd`, slotEl, 'on-cooldown', Boolean(weapon && cd > 0.04));
      this._setToggle(`w${i}_nm`, slotEl, 'no-mana', notEnoughMana);

      if (maskEl) {
        const maskVal = weapon && ratio > 0.01 ? `scaleY(${ratio.toFixed(2)})` : 'scaleY(0)';
        this._setStyle(`w${i}_mask`, maskEl, 'transform', maskVal);
      }

      if (weapon) {
        const locW = locWeapon(weapon);
        this._setText(`w${i}_name`, elName, locW.name);
        const rInfo = RARITY_INFO[weapon.rarity] || RARITY_INFO.common;
        this._setStyle(`w${i}_rar`, elRarity, 'background', rInfo.color);
        let manaTxt = '';
        let manaCls = 'mana-chip';
        if (isChargingBow) {
          const pct = Math.min(100, Math.round((player.bowCharge || 0) * 100));
          const full = (player.bowCharge || 0) >= 0.72;
          manaTxt = full ? `🏹 ${pct}% ★` : `🏹 ${pct}%`;
          manaCls = full ? 'mana-chip free' : 'mana-chip cooling';
        } else if (cd > 0.05 && maxCd >= 0.4) {
          const costPart = notEnoughMana
            ? en
              ? '👊 Punch'
              : '👊 Golpe'
            : weapon.manaCost === 0
            ? t('common.free')
            : `${weapon.manaCost} ✦`;
          manaTxt = `${costPart} · ⏳ ${cd.toFixed(1)}s`;
          manaCls = notEnoughMana ? 'mana-chip nomana' : 'mana-chip cooling';
        } else if (notEnoughMana) {
          manaTxt = en ? 'No Mana · 👊 Punch' : 'Sin Maná · 👊 Golpe';
          manaCls = 'mana-chip nomana';
        } else if (weapon.manaCost === 0) {
          manaTxt = t('common.free');
          manaCls = 'mana-chip free';
        } else {
          manaTxt = `${weapon.manaCost} ✦`;
          manaCls = 'mana-chip';
        }
        this._setText(`w${i}_mtxt`, elMana, manaTxt);
        this._setClass(`w${i}_mcls`, elMana, manaCls);
      } else {
        this._setText(`w${i}_name`, elName, t('common.empty'));
        this._setStyle(`w${i}_rar`, elRarity, 'background', 'rgba(255,255,255,0.14)');
        this._setText(`w${i}_mtxt`, elMana, '—');
        this._setClass(`w${i}_mcls`, elMana, 'mana-chip');
      }
    }

    // Divine Ability Indicator (Ready / Cooldown Seconds / Mana Cost)
    const ab = locG.ability || player.godConfig.ability;
    let abIcon = player.godConfig.ability.icon;
    let abName = ab.name;
    let extraSuffix = '';
    let isDualIcon = false;
    if (player.godId === 'nyxario') {
      const cloneCount = this.game.combat.getActiveCloneCount();
      if (cloneCount > 0) extraSuffix = ` · 👥×${cloneCount}`;
    } else if (player.godId === 'alchemion') {
      const elMap = en
        ? {
            fire: { icon: '🔥', label: 'Fire' },
            ice: { icon: '❄️', label: 'Ice' },
            poison: { icon: '☠️', label: 'Poison' },
            thunder: { icon: '⚡', label: 'Thunder' },
          }
        : {
            fire: { icon: '🔥', label: 'Fuego' },
            ice: { icon: '❄️', label: 'Hielo' },
            poison: { icon: '☠️', label: 'Veneno' },
            thunder: { icon: '⚡', label: 'Trueno' },
          };
      const m1 = elMap[player.alchemionNextRune] || elMap.fire;
      if ((player.godConfig?.stats?.runeCount || 1) >= 2) {
        const m2 = elMap[player.alchemionNextRune2] || elMap.ice;
        abIcon = `${m1.icon}${m2.icon}`;
        abName = `${m1.label} + ${m2.label}`;
        isDualIcon = true;
      } else {
        abIcon = m1.icon;
        abName = en ? `Rune: ${m1.label}` : `Runa: ${m1.label}`;
      }
      const runeCount = this.game.combat.getActiveAlchemionRuneCount ? this.game.combat.getActiveAlchemionRuneCount() : 0;
      if (runeCount > 0) extraSuffix = ` · ⚗️×${runeCount}`;
    } else if (player.godId === 'hefaestion') {
      const turretCount = this.game.combat.getActiveTurretCount ? this.game.combat.getActiveTurretCount() : 0;
      const maxTurrets = player.godConfig?.stats?.turretCount || 1;
      if (turretCount > 0) extraSuffix = ` · ⚙️×${turretCount}/${maxTurrets}`;
    } else if (player.godId === 'aurelius') {
      if (player.dualWieldTimer > 0) extraSuffix = ` · ⚔️×2 ${player.dualWieldTimer.toFixed(1)}s`;
    }

    this._setToggle('abDual', this.elAbilityIcon, 'dual-icon', isDualIcon);
    this._setText('abIcon', this.elAbilityIcon, abIcon);
    this._setText('abName', this.elAbilityName, abName);
    const onCd = player.abilityCooldown > 0;
    const enoughMana = player.mana >= player.godConfig.ability.manaCost;

    const isAimingAbility = Boolean((player.alchemionAimHolding || player.hefaestionAimHolding || player.petaliaAimHolding) && !onCd && enoughMana);
    this._setToggle('abReady', this.elAbilityBtn, 'ready', !onCd && enoughMana);
    this._setToggle('abAim', this.elAbilityBtn, 'aiming', isAimingAbility);
    this._setToggle('abCd', this.elAbilityBtn, 'cooldown', onCd);
    this._setToggle('abNm', this.elAbilityBtn, 'nomana', !onCd && !enoughMana);

    const manaCost = player.godConfig.ability.manaCost;
    if (onCd) {
      const ratio = player.abilityCooldown / player.abilityMaxCooldown;
      this._setStyle('abMask', this.elAbilityMask, 'transform', `scaleY(${Math.max(0, Math.min(1, ratio)).toFixed(2)})`);
      this._setText('abState', this.elAbilityState, `${player.abilityCooldown.toFixed(1)}s${extraSuffix}`);
    } else if (!enoughMana) {
      this._setStyle('abMask', this.elAbilityMask, 'transform', 'scaleY(0)');
      this._setText('abState', this.elAbilityState, `${t('hud.abilityNoMana', { mana: manaCost })}${extraSuffix}`);
    } else if (isAimingAbility) {
      this._setStyle('abMask', this.elAbilityMask, 'transform', 'scaleY(0)');
      this._setText('abState', this.elAbilityState, en ? '🎯 AIMING' : '🎯 APUNTANDO');
    } else {
      this._setStyle('abMask', this.elAbilityMask, 'transform', 'scaleY(0)');
      this._setText('abState', this.elAbilityState, `${t('hud.abilityReady', { mana: manaCost })}${extraSuffix}`);
    }

    // Interact prompt + Compact non-blocking bottom Weapon Summary Card
    if (interactLabel) {
      this._setText('interactTxt', this.elInteractText, interactLabel);
      this._setToggle('interactHide', this.elInteract, 'hidden', false);
    } else {
      this._setToggle('interactHide', this.elInteract, 'hidden', true);
    }
    this._syncWeaponPreview(previewWeaponInfo, player);

    // Draw Fog-of-War Multi-Room Floor Minimap (dirty-checked — 0 Canvas redraws when floor state unchanged!)
    this._drawMinimap(this.game.floorMap);
  }

  _ensureWeaponPreviewDom() {
    let card = document.getElementById('hud-weapon-preview');
    if (!card && this.overlay) {
      card = document.createElement('div');
      card.id = 'hud-weapon-preview';
      card.className = 'weapon-preview-card hidden';
      card.setAttribute('aria-live', 'polite');
      card.innerHTML = `
        <span id="hud-wp-rarity-bar" class="wp-rarity-bar"></span>
        <div class="wp-body">
          <div class="wp-top-row">
            <strong id="hud-wp-name" class="wp-name"></strong>
            <span id="hud-wp-rarity" class="rarity-pill rarity-common"></span>
            <span id="hud-wp-type" class="wp-type-pill"></span>
            <span id="hud-wp-context" class="wp-context-chip"></span>
          </div>
          <div id="hud-wp-stats" class="wp-stats-row"></div>
          <p id="hud-wp-effect" class="wp-effect-line"></p>
        </div>
      `;
      if (this.elInteract && this.elInteract.parentNode === this.overlay) {
        this.overlay.insertBefore(card, this.elInteract);
      } else {
        this.overlay.appendChild(card);
      }
    } else if (card && !document.getElementById('hud-wp-type')) {
      const rarityEl = card.querySelector('#hud-wp-rarity');
      if (rarityEl) {
        const typeEl = document.createElement('span');
        typeEl.id = 'hud-wp-type';
        typeEl.className = 'wp-type-pill';
        rarityEl.insertAdjacentElement('afterend', typeEl);
      }
    }
    this.elWeaponPreview = card;
    this.elWpRarityBar = document.getElementById('hud-wp-rarity-bar');
    this.elWpName = document.getElementById('hud-wp-name');
    this.elWpRarity = document.getElementById('hud-wp-rarity');
    this.elWpType = document.getElementById('hud-wp-type');
    this.elWpContext = document.getElementById('hud-wp-context');
    this.elWpStats = document.getElementById('hud-wp-stats');
    this.elWpEffect = document.getElementById('hud-wp-effect');
  }

  _syncWeaponPreview(previewInfo, player) {
    if (!this.elWeaponPreview) this._ensureWeaponPreviewDom();
    if (!this.elWeaponPreview) return;
    const rawW = previewInfo?.weapon || null;
    if (!rawW) {
      if (this._lastWeaponPreviewSig !== '') {
        this._lastWeaponPreviewSig = '';
        this.elWeaponPreview.classList.add('hidden');
        this.elAnnouncement.classList.remove('shifted');
      }
      return;
    }

    const lang = getLanguage();
    const en = isEnglish();
    const w = locWeapon(rawW);
    const activeWSkinId = this.game?.save?.getEquippedWeaponSkinId?.(rawW.id) || rawW.weaponSkinId || null;
    const wsDef = activeWSkinId ? WEAPON_SKINS_DATA[activeWSkinId] : null;
    const skDef = wsDef?.skinId ? SKINS_DATA[wsDef.skinId] : null;
    const wsName = wsDef ? locText(wsDef, 'name') : '';
    const wsGodName = skDef ? (GODS_DATA[skDef.godId]?.name || skDef.godId || '').toUpperCase() : '';
    const heldRaw = player.getActiveWeapon();
    const held = heldRaw ? locWeapon(heldRaw) : null;
    const emptySlot = !player.weapons[0] ? 0 : !player.weapons[1] ? 1 : -1;
    const critBonus = player.getCritBonus ? player.getCritBonus() : player.godConfig?.stats?.critBonus || 0;
    const source = previewInfo.source || 'ground';
    const cost = previewInfo.cost || 0;
    const canBuy = Boolean(previewInfo.canBuy);

    const sig = `${lang}|${w.id}|${activeWSkinId || ''}|${w.type}|${w.rarity}|${w.damage}|${w.fireRate}|${w.manaCost}|${source}|${cost}|${canBuy}|${emptySlot}|${player.activeSlot}|${held?.id || ''}|${critBonus.toFixed(3)}`;
    if (sig === this._lastWeaponPreviewSig) return;
    this._lastWeaponPreviewSig = sig;

    const rInfo = locRarity(w.rarity || 'common');
    const tInfo = locWeaponType(w.type);
    if (skDef?.themeColors?.accent) {
      this.elWpRarityBar.style.background = `linear-gradient(90deg, ${skDef.themeColors.accent}, ${skDef.themeColors.secondary || rInfo.color})`;
    } else {
      this.elWpRarityBar.style.background = rInfo.color;
    }
    this.elWpName.textContent = wsName ? `✦ ${wsName}` : w.name;
    this.elWpRarity.textContent = wsGodName ? `${rInfo.label} · ${wsGodName}` : rInfo.label;
    this.elWpRarity.className = `rarity-pill rarity-${w.rarity}`;
    if (this.elWpType) {
      this.elWpType.textContent = `${tInfo.icon} ${tInfo.label}`;
      this.elWpType.classList.toggle('firearm', tInfo.category === 'firearm');
    }

    if (source === 'shop') {
      this.elWpContext.textContent = canBuy
        ? en
          ? `🪙 ${cost} · Merchant`
          : `🪙 ${cost} · Mercader`
        : en
        ? `Need 🪙 ${cost}`
        : `Falta 🪙 ${cost}`;
      this.elWpContext.className = `wp-context-chip ${canBuy ? 'swap' : 'shop-no'}`;
    } else if (source === 'lobby_shop') {
      this.elWpContext.textContent = canBuy
        ? en
          ? `◈ ${cost} · Merchant`
          : `◈ ${cost} · Mercader`
        : en
        ? `Need ◈ ${cost}`
        : `Falta ◈ ${cost}`;
      this.elWpContext.className = `wp-context-chip ${canBuy ? 'swap' : 'shop-no'}`;
    } else if (emptySlot !== -1) {
      this.elWpContext.textContent = en ? `+ Free Hand ${emptySlot + 1}` : `+ Mano ${emptySlot + 1} libre`;
      this.elWpContext.className = 'wp-context-chip free';
    } else {
      this.elWpContext.textContent = `⇄ vs. ${held ? held.name : en ? 'In hand' : 'En mano'}`;
      this.elWpContext.className = 'wp-context-chip swap';
    }

    const fmtDelta = (val, ref, invert = false) => {
      if (!held || held.id === w.id || ref === undefined || ref === null) return '';
      const diff = val - ref;
      if (Math.abs(diff) < 0.01) return '';
      const good = invert ? diff < 0 : diff > 0;
      const arrow = diff > 0 ? '▲' : '▼';
      return ` <span class="${good ? 'delta-up' : 'delta-down'}">${arrow}</span>`;
    };

    const wPellets = w.pellets && w.pellets > 1 ? w.pellets : 1;
    const hPellets = held && held.pellets && held.pellets > 1 ? held.pellets : 1;
    const wDmgTotal = w.damage * wPellets;
    const hDmgTotal = held ? held.damage * hPellets : wDmgTotal;
    const dmgLabel = wPellets > 1 ? `${w.damage}×${wPellets}` : `${w.damage}`;
    const manaLabel = w.manaCost === 0 ? '0' : `${w.manaCost}`;
    const delayLabel = (1 / Math.max(0.1, w.fireRate)).toFixed(2);
    const critPct = Math.round(((w.critChance || 0) + critBonus) * 100);

    const getKbMeters = (wp) => {
      if (!wp) return 0;
      if (wp.blastKnockback > 0) return wp.blastKnockback;
      if (wp.type === 'railgun' && wp.knockback > 0) return wp.knockback;
      if ((wp.type === 'melee_cone' || wp.type === 'melee_fan') && wp.knockback > 0) return +(wp.knockback * 0.18).toFixed(1);
      if (wp.knockback > 0) return +(wp.knockback * 0.12).toFixed(1);
      return 0;
    };
    const wKb = getKbMeters(w);
    const hKb = held ? getKbMeters(held) : wKb;
    const kbChip =
      wKb > 0
        ? `<span class="wp-stat-chip"><span class="wp-stat-k">${t('hud.statKnockback')}</span> ${wKb.toFixed(1)}m${fmtDelta(wKb, hKb)}</span>`
        : '';

    this.elWpStats.innerHTML = `
      <span class="wp-stat-chip"><span class="wp-stat-k">${t('hud.statDmg')}</span> ${dmgLabel}${fmtDelta(wDmgTotal, hDmgTotal)}</span>
      <span class="wp-stat-chip"><span class="wp-stat-k">${en ? '⚡ Rate' : '⚡ Cad.'}</span> ${w.fireRate.toFixed(2)}/s (${delayLabel}s)${fmtDelta(w.fireRate, held?.fireRate)}</span>
      <span class="wp-stat-chip"><span class="wp-stat-k">${t('hud.statMana')}</span> ${manaLabel}${fmtDelta(w.manaCost, held?.manaCost, true)}</span>
      <span class="wp-stat-chip"><span class="wp-stat-k">${en ? '🎯 Crit' : '🎯 Crít.'}</span> ${critPct}%${fmtDelta(w.critChance || 0, held?.critChance || 0)}</span>
      ${kbChip}
    `;

    const baseEff = w.specialEffect || '';
    const skinEffPrefix = skDef
      ? en
        ? `🎨 ${locText(skDef, 'name')} (${wsGodName}) · Base: ${w.name}`
        : `🎨 ${locText(skDef, 'name')} (${wsGodName}) · Base: ${w.name}`
      : '';
    const eff = skinEffPrefix ? (baseEff ? `${skinEffPrefix} — ${baseEff}` : skinEffPrefix) : baseEff;
    this.elWpEffect.textContent = eff;
    this.elWpEffect.classList.toggle('hidden', !eff);

    this.elWeaponPreview.classList.remove('hidden');
    this.elAnnouncement.classList.add('shifted');
  }

  _syncSegments(container, current, max, cacheKey, curKey) {
    const maxChanged = this[cacheKey] !== max;
    if (!maxChanged && curKey && this[curKey] === current) return;
    if (maxChanged) {
      this[cacheKey] = max;
      container.innerHTML = '';
      for (let i = 0; i < max; i++) {
        const seg = document.createElement('div');
        seg.className = 'hit-seg';
        container.appendChild(seg);
      }
    }
    if (curKey) this[curKey] = current;
    const children = container.children;
    for (let i = 0; i < children.length; i++) {
      children[i].classList.toggle('filled', i < current);
    }
  }

  _syncStatuses(player) {
    if (!this.elStatusStrip) return;
    const en = isEnglish();
    const chips = [];

    if ((player.burnTimer || 0) > 0) {
      chips.push({
        cls: 'status-burn',
        label: `${en ? '🔥 Burned' : '🔥 Quemado'} ${player.burnTimer.toFixed(1)}s`,
        title: en ? 'Burn: -1 hit every 1.5s (Shield → Health)' : 'Quemadura: -1 golpe cada 1.5s (Escudo → Vida)',
      });
    }
    if ((player.freezeTimer || 0) > 0) {
      chips.push({
        cls: 'status-freeze',
        label: `${en ? '🧊 FROZEN' : '🧊 CONGELADO'} ${player.freezeTimer.toFixed(1)}s`,
        title: en ? 'Frozen: unable to move or attack while still taking damage' : 'Congelado: no puedes moverte ni atacar, pero sigues recibiendo daño',
      });
    } else if ((player.frostStacks || 0) > 0) {
      chips.push({
        cls: 'status-frost',
        label: `${en ? '❄️ Frost' : '❄️ Escarcha'} ${player.frostStacks}/3`,
        title: en ? 'Frost: slowed (3 hits freeze you)' : 'Escarcha: ralentizado (3 impactos te congelan)',
      });
    }
    if ((player.poisonTimer || 0) > 0) {
      chips.push({
        cls: 'status-poison',
        label: `${en ? '☠️ Poison' : '☠️ Veneno'} ${player.poisonTimer.toFixed(1)}s · ${en ? 'Friendly Fire' : 'Fuego Amigo'}`,
        title: en ? 'Poison: drains Shield every 1.8s and your attacks can hit allies/clones' : 'Envenenamiento: drena Escudo cada 1.8s y tus ataques pueden dañar aliados/clones',
      });
    }
    if ((player.rootTimer || 0) > 0) {
      chips.push({
        cls: 'status-root',
        label: `${en ? '⚡ ROOTED' : '⚡ ROOTEADO'} ${player.rootTimer.toFixed(1)}s`,
        title: en ? 'Rooted: movement locked, but you can still aim and fire' : 'Rooteado: movimiento bloqueado, pero aún puedes apuntar y disparar',
      });
    } else if ((player.shockStacks || 0) > 0) {
      chips.push({
        cls: 'status-shock',
        label: `${en ? '⚡ Charge' : '⚡ Carga'} ${player.shockStacks}/4`,
        title: en ? 'Electric Charge: 4 hits root you in place' : 'Carga Eléctrica: 4 impactos te rootean en el sitio',
      });
    }

    const sig = chips.map((c) => `${c.cls}:${c.label}`).join('|');
    if (sig === this._lastStatusSig) return;
    this._lastStatusSig = sig;

    if (chips.length === 0) {
      this.elStatusStrip.classList.add('hidden');
      this.elStatusStrip.innerHTML = '';
      return;
    }

    this.elStatusStrip.classList.remove('hidden');
    this.elStatusStrip.innerHTML = chips
      .map((c) => `<span class="hud-status-chip ${c.cls}" title="${c.title}">${c.label}</span>`)
      .join('');
  }

  _syncBlessings(blessings, force = false) {
    const phoenixUsed = Boolean(this.game.player?.phoenixUsed);
    const lang = getLanguage();
    const en = isEnglish();
    const sig = `${lang}|${blessings.map((b) => `${b.id}:${b.id === 'phoenix_aegis' && phoenixUsed ? 'u' : 'a'}`).join(',')}`;
    if (!force && sig === this._lastBlessingSig) return;
    this._lastBlessingSig = sig;

    if (blessings.length === 0) {
      this.elBlessingsStrip.classList.add('hidden');
      this.elBlessingsStrip.innerHTML = '';
      return;
    }

    this.elBlessingsStrip.classList.remove('hidden');
    this.elBlessingsStrip.innerHTML = blessings
      .map((rawB) => {
        const b = locBlessing(rawB);
        const isUsed = b.id === 'phoenix_aegis' && phoenixUsed;
        const usedTag = en ? 'Used' : 'Usado';
        const tip = isUsed ? `${b.name} (${usedTag}) — ${b.desc}` : `${b.name} — ${b.desc}`;
        return `
      <div class="hud-blessing-chip rarity-chip-${b.rarity}${isUsed ? ' used' : ''}" title="${tip}">
        <span class="hud-blessing-dot" style="background:${b.accentColor}"></span>
        <span class="hud-blessing-icon">${b.icon}</span>
      </div>
    `;
      })
      .join('');
  }

  _computeMinimapSignature(floorMap, canvas) {
    if (!floorMap || !floorMap.rooms || floorMap.rooms.size === 0) return 'empty';
    let parts = `${floorMap.currentKey || ''}|${floorMap.rooms.size}|${canvas ? canvas.clientWidth : 0}x${canvas ? canvas.clientHeight : 0}|`;
    floorMap.rooms.forEach((r, k) => {
      if (r.revealed) {
        parts += `${k}:${r.visited ? 1 : 0}${r.cleared ? 1 : 0};`;
      }
    });
    return parts;
  }

  _drawMinimap(floorMap) {
    const miniSig = this._computeMinimapSignature(floorMap, this.minimapCanvas);
    if (miniSig !== this._lastMinimapSig) {
      this._lastMinimapSig = miniSig;
      this._minimapRedrawCount++;
      this._renderMapToCanvas(this.minimapCanvas, floorMap, false);
    }
    if (this.tacticalMapOpen && this.tacticalMapCanvas) {
      const tacSig = this._computeMinimapSignature(floorMap, this.tacticalMapCanvas);
      if (tacSig !== this._lastTacticalMapSig) {
        this._lastTacticalMapSig = tacSig;
        this._renderMapToCanvas(this.tacticalMapCanvas, floorMap, true);
      }
    }
  }

  _renderMapToCanvas(canvas, floorMap, expanded = false) {
    if (!canvas) return;
    const ctx = canvas._ctx2d || (canvas._ctx2d = canvas.getContext('2d'));
    if (!ctx) return;

    const dpr = Math.min(2.0, Math.max(1.5, window.devicePixelRatio || 1));
    const maxExpW = Math.max(280, Math.min(604, Math.round(window.innerWidth * 0.86)));
    const maxExpH = Math.max(170, Math.min(300, Math.round(window.innerHeight * 0.52)));
    const cssW = expanded
      ? Math.min(maxExpW, Math.max(280, Math.round(canvas.parentElement?.clientWidth || maxExpW)))
      : Math.min(124, Math.max(88, Math.round(canvas.clientWidth || 118)));
    const cssH = expanded
      ? Math.min(maxExpH, Math.max(170, Math.round(canvas.clientHeight || maxExpH)))
      : Math.min(96, Math.max(66, Math.round(canvas.clientHeight || 90)));

    const targetW = Math.round(cssW * dpr);
    const targetH = Math.round(cssH * dpr);
    if (canvas.width !== targetW || canvas.height !== targetH) {
      canvas.width = targetW;
      canvas.height = targetH;
    }

    ctx.save();
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    const cw = cssW;
    const ch = cssH;

    ctx.clearRect(0, 0, cw, ch);
    ctx.fillStyle = expanded ? '#0f2329' : '#142f34';
    ctx.fillRect(0, 0, cw, ch);

    if (!floorMap || floorMap.rooms.size === 0) {
      ctx.restore();
      return;
    }

    const rooms = floorMap.getAllRooms().filter((r) => r.revealed);
    if (rooms.length === 0) {
      ctx.restore();
      return;
    }

    // Center camera smoothly around all revealed rooms
    let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity;
    for (const r of rooms) {
      if (r.gx < minX) minX = r.gx;
      if (r.gx > maxX) maxX = r.gx;
      if (r.gy < minY) minY = r.gy;
      if (r.gy > maxY) maxY = r.gy;
    }

    const spanX = Math.max(1, maxX - minX + 1);
    const spanY = Math.max(1, maxY - minY + 1);
    const pad = expanded ? 38 : 14;
    const maxStep = expanded ? 64 : 21;
    const cellStep = Math.min(maxStep, Math.floor(Math.min((cw - pad) / spanX, (ch - pad) / spanY)));
    const boxSize = expanded
      ? Math.max(24, Math.min(46, cellStep - 14))
      : Math.max(10, cellStep - 5);
    const radius = expanded ? 7 : 2.5;

    const midGx = (minX + maxX) / 2;
    const midGy = (minY + maxY) / 2;
    const toScreen = (gx, gy) => ({
      x: cw / 2 + (gx - midGx) * cellStep,
      y: ch / 2 + (gy - midGy) * cellStep,
    });

    const roundRectPath = (x, y, w, h, rad) => {
      const r = Math.min(rad, w / 2, h / 2);
      ctx.beginPath();
      ctx.moveTo(x + r, y);
      ctx.arcTo(x + w, y, x + w, y + h, r);
      ctx.arcTo(x + w, y + h, x, y + h, r);
      ctx.arcTo(x, y + h, x, y, r);
      ctx.arcTo(x, y, x + w, y, r);
      ctx.closePath();
    };

    // Subtle tactical grid in expanded mode
    if (expanded) {
      ctx.strokeStyle = 'rgba(130, 218, 200, 0.08)';
      ctx.lineWidth = 1;
      for (let gx = 24; gx < cw; gx += 28) {
        ctx.beginPath();
        ctx.moveTo(gx, 0);
        ctx.lineTo(gx, ch);
        ctx.stroke();
      }
      for (let gy = 24; gy < ch; gy += 28) {
        ctx.beginPath();
        ctx.moveTo(0, gy);
        ctx.lineTo(cw, gy);
        ctx.stroke();
      }
    }

    // 1) Draw Corridors between revealed rooms
    ctx.strokeStyle = expanded ? 'rgba(148, 232, 214, 0.58)' : 'rgba(130, 218, 200, 0.5)';
    ctx.lineWidth = expanded ? 4.5 : 2.2;
    ctx.lineCap = 'round';
    for (const r of rooms) {
      const pA = toScreen(r.gx, r.gy);
      for (const nKey of Object.values(r.doors)) {
        if (!nKey) continue;
        const nb = floorMap.rooms.get(nKey);
        if (!nb || !nb.revealed) continue;
        if (r.key > nb.key) continue;
        const pB = toScreen(nb.gx, nb.gy);
        ctx.beginPath();
        ctx.moveTo(pA.x, pA.y);
        ctx.lineTo(pB.x, pB.y);
        ctx.stroke();
      }
    }

    // 2) Draw Room Nodes
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = `bold ${Math.max(expanded ? 14 : 8, Math.floor(boxSize * (expanded ? 0.54 : 0.65)))}px sans-serif`;

    for (const r of rooms) {
      const pt = toScreen(r.gx, r.gy);
      const isCurrent = r.key === floorMap.currentKey;
      const half = boxSize / 2;

      if (!r.visited) {
        ctx.fillStyle = '#1f444a';
        ctx.strokeStyle = 'rgba(180, 232, 222, 0.52)';
        ctx.lineWidth = expanded ? 1.8 : 1.2;
        roundRectPath(pt.x - half, pt.y - half, boxSize, boxSize, radius);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = '#a9dcd2';
        ctx.fillText('?', pt.x, pt.y + 0.5);
        continue;
      }

      let fill = '#2b585f';
      let icon = '';
      let iconCol = '#f6e7c1';

      if (r.type === ROOM_TYPES.START) {
        fill = '#2c7a62';
      } else if (r.type === ROOM_TYPES.TREASURE) {
        fill = '#9a6e24';
        icon = '★';
        iconCol = '#f6e7c1';
      } else if (r.type === ROOM_TYPES.SHOP) {
        fill = '#1f7466';
        icon = '$';
        iconCol = '#ffd15c';
      } else if (r.type === ROOM_TYPES.ALTAR) {
        fill = '#732450';
        icon = '♦';
        iconCol = '#ff8da8';
      } else if (r.type === ROOM_TYPES.CHALLENGE) {
        fill = '#8f1d32';
        icon = '⚔';
        iconCol = '#ffd166';
      } else if (r.type === ROOM_TYPES.ELITE_TRAP) {
        fill = '#8c4710';
        icon = '♛';
        iconCol = '#ffe066';
      } else if (r.type === ROOM_TYPES.MANA_ROOM) {
        fill = '#583296';
        icon = '✦';
        iconCol = '#dac2ff';
      } else if (r.type === ROOM_TYPES.GOLD_ROOM) {
        fill = '#8a5e14';
        icon = '◉';
        iconCol = '#ffe066';
      } else if (r.type === ROOM_TYPES.PORTAL) {
        fill = '#1e7884';
        icon = '◎';
        iconCol = '#63e6be';
      } else if (r.type === ROOM_TYPES.BOSS) {
        fill = '#9c2d3b';
        icon = '☠';
        iconCol = '#ffd6dc';
      }

      ctx.fillStyle = fill;
      roundRectPath(pt.x - half, pt.y - half, boxSize, boxSize, radius);
      ctx.fill();

      ctx.strokeStyle = isCurrent ? '#fff7dc' : r.cleared ? 'rgba(246, 231, 193, 0.56)' : '#ff5a5f';
      ctx.lineWidth = isCurrent ? (expanded ? 3.2 : 2.2) : (expanded ? 1.8 : 1.2);
      ctx.stroke();

      if (isCurrent) {
        ctx.fillStyle = '#63e6be';
        ctx.beginPath();
        ctx.arc(pt.x, pt.y, Math.max(expanded ? 6 : 2.6, boxSize * 0.24), 0, Math.PI * 2);
        ctx.fill();
        if (expanded) {
          ctx.strokeStyle = '#ffffff';
          ctx.lineWidth = 2;
          ctx.stroke();
        }
      } else if (icon) {
        ctx.fillStyle = iconCol;
        ctx.fillText(icon, pt.x, pt.y + 0.5);
      } else if (expanded && r.cleared) {
        ctx.fillStyle = 'rgba(134, 239, 172, 0.85)';
        ctx.fillText('✓', pt.x, pt.y + 0.5);
      }
    }
    ctx.restore();
  }

  _syncPetChip() {
    if (!this.elPetChip) return;
    const pet = this.game.pet;
    const inRun = this.game.state !== 'LOBBY' && this.game.state !== 'LOBBY_MODAL';
    if (!pet || !pet.isActive() || !inRun) {
      if (this._lastPetSig !== 'hidden') {
        this._lastPetSig = 'hidden';
        this.elPetChip.classList.add('hidden');
      }
      return;
    }

    const lang = getLanguage();
    const en = isEnglish();
    const sig = `${lang}_${pet.petId}_${pet.hp}_${pet.maxHp}_${pet.resting ? 1 : 0}_${pet.treeAwakened ? 1 : 0}`;
    if (sig === this._lastPetSig) return;
    this._lastPetSig = sig;

    const def = locPet(pet.petId) || pet.def;
    this.elPetChip.classList.remove('hidden');
    this.elPetChip.classList.toggle('resting', pet.resting);
    if (pet.resting) {
      this.elPetChip.innerHTML = `
        <span>${def.restIcon} ${def.name}</span>
        <span class="hud-pet-rest-tag">${en ? 'Resting · Next room' : 'Descansando · Próx. sala'}</span>
      `;
    } else {
      const hearts = '♥'.repeat(Math.max(0, pet.hp)) + '♡'.repeat(Math.max(0, pet.maxHp - pet.hp));
      this.elPetChip.innerHTML = `
        <span>${def.icon} ${def.name}${pet.treeAwakened ? ' 🌳' : ''}</span>
        <span class="hud-pet-hp">${hearts}</span>
      `;
    }
  }
}
