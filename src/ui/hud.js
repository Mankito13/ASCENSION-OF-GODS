// In-Game HUD Controller: Hit Segments (HP & Shield), Mana, 2 Weapon Slots,
// Divine Ability Timer/Mana, Boss Bar, Minimap, Prompts & Floating Damage Numbers.

import * as THREE from 'three';
import { RARITY_INFO, ROOM_TYPES, RUN_MODES } from '../core/constants.js';
import { WEAPON_TYPE_INFO } from '../data/weapons.js';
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
    this._lastPetSig = '__init__';
    this._lastStatusSig = '__init__';
    this._lastBlessingSig = '__init__';
    this._lastWeaponPreviewSig = '';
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

  refreshLocalizedUI() {
    this._lastPetSig = '__init__';
    this._lastStatusSig = '__init__';
    this._lastBlessingSig = '__init__';
    this._lastWeaponPreviewSig = '';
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
      if (!this.game.floorMap || this.game.state !== 'PLAYING') return;
      this.game.sound.playUiClick();
      this.openTacticalMap();
    };
    this.minimapFrame?.addEventListener('click', openMap);
    this.minimapExpandBtn?.addEventListener('click', openMap);
    this.minimapFrame?.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        openMap(e);
      }
    });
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
    if (this.elInteract) {
      this.elInteract.addEventListener('click', () => {
        if (!this.elInteract.classList.contains('hidden')) {
          this.game.input.interactPressed = true;
        }
      });
    }
  }

  openTacticalMap() {
    if (!this.tacticalMapModal || !this.game.floorMap) return;
    this.tacticalMapOpen = true;
    this.tacticalMapModal.classList.remove('hidden');
    if (this.tacticalMapSubtitle) {
      const bName = document.getElementById('hud-biome-name')?.textContent?.trim() || '';
      const rLbl = document.getElementById('hud-room-label')?.textContent?.trim() || '';
      this.tacticalMapSubtitle.textContent = bName && rLbl ? `${bName} · ${rLbl}` : bName || rLbl;
    }
    this._renderMapToCanvas(this.tacticalMapCanvas, this.game.floorMap, true);
  }

  closeTacticalMap() {
    if (!this.tacticalMapOpen) return;
    this.tacticalMapOpen = false;
    this.tacticalMapModal?.classList.add('hidden');
  }

  setVisible(vis) {
    this.overlay.classList.toggle('active', vis);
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
    // FX fade timers
    if (this._vignetteTimer > 0) {
      this._vignetteTimer -= dt;
      if (this._vignetteTimer <= 0) this.elVignette.style.opacity = '0';
    }
    if (this._shieldBreakTimer > 0) {
      this._shieldBreakTimer -= dt;
      if (this._shieldBreakTimer <= 0) this.elShieldBreak.style.opacity = '0';
    }
    if (this._abilityFlashTimer > 0) {
      this._abilityFlashTimer -= dt;
      if (this._abilityFlashTimer <= 0) this.elAbilityFlash.style.opacity = '0';
    }
    if (this._announcementTimer > 0) {
      this._announcementTimer -= dt;
      if (this._announcementTimer <= 0) this.elAnnouncement.classList.add('hidden');
    }

    // Low HP danger pulse (unmistakable warning when Shield is depleted & HP <= 2, or HP === 1)
    const lowDanger = player.alive && (player.hp <= 1 || (player.hp <= 2 && player.shield === 0));
    this.elLowHp.classList.toggle('active', lowDanger);
    this.elHpTrack.classList.toggle('low-danger', lowDanger);

    // Rapid Kill Streak Combo Badge
    const en = isEnglish();
    if (this.game.comboCount >= 3 && this.game.comboTimer > 0) {
      this.elComboBadge.classList.remove('hidden');
      this.elComboBadge.textContent = t('hud.streak', { n: this.game.comboCount });
    } else {
      this.elComboBadge.classList.add('hidden');
    }

    // Floating text projection (GPU-composited transform: translate3d — zero layout reflow!)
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
      this._projVec.set(f.x, f.y, f.z).project(this.game.camera);
      const sx = ((this._projVec.x * 0.5 + 0.5) * w) | 0;
      const sy = ((-this._projVec.y * 0.5 + 0.5) * h) | 0;
      const age = f.maxLife - f.life;
      const pop = age < 0.14 ? 0.65 + (age / 0.14) * 0.35 : 1;
      f.el.style.transform = `translate3d(${sx}px, ${sy}px, 0) translate(-50%, -50%) scale(${pop.toFixed(2)})`;
      f.el.style.opacity = `${Math.min(1, (f.life / f.maxLife) * 1.6).toFixed(2)}`;
    }

    if (!player.godConfig) return;

    // Header info
    const locG = locGod(player.godId) || player.godConfig;
    this.elAvatar.textContent = player.godConfig.icon;
    this.elAvatar.style.background = player.godConfig.accentColor;
    this.elGodName.textContent = player.godConfig.name;
    const isTrial = Boolean(
      this.game.activeRunIsTrial ||
        (this.game.lobbyPhase === 'roaming' &&
          this.game.lobbyTrialGodId &&
          player.godId === this.game.lobbyTrialGodId &&
          !this.game.save.isGodUnlocked(player.godId))
    );
    const lvText = t('common.lvShort', { lv: player.level });
    this.elGodLv.textContent = isTrial
      ? isEnglish()
        ? '🎟️ TRIAL'
        : '🎟️ PRUEBA'
      : player.ascended
      ? `${lvText} 👑`
      : lvText;
    this.elGodLv.classList.toggle('ascended', !isTrial && Boolean(player.ascended));
    this.elGodLv.classList.toggle('trial', isTrial);
    if (this.elGold) this.elGold.textContent = `${runGold}`;
    this.elDiffBadge.textContent =
      diffLabel === 'DIFÍCIL' || diffLabel === 'Difícil'
        ? t('common.hardUpper')
        : diffLabel === 'NORMAL' || diffLabel === 'Normal'
        ? t('common.normalUpper')
        : diffLabel;

    // HP & Shield discrete hit segments
    this._syncSegments(this.elHpSegs, player.hp, player.maxHp, '_lastMaxHp');
    this.elHpText.textContent = `${player.hp}/${player.maxHp}`;
    this._syncSegments(this.elShSegs, player.shield, player.maxShield, '_lastMaxShield');
    this.elShText.textContent = `${player.shield}/${player.maxShield}`;

    // Mana bar
    const manaPct = Math.max(0, Math.min(100, (player.mana / player.maxMana) * 100));
    this.elManaFill.style.width = `${manaPct}%`;
    this.elManaText.textContent = `${Math.floor(player.mana)}`;

    // Companion Pet Status Chip, Elemental Status Chips & Run Blessings strip
    this._syncPetChip();
    this._syncStatuses(player);
    this._syncBlessings(player.blessings || []);

    // Biome & Level / Tower Floor / Tutorial Room + Torment Pill
    if (this.game.runMode === RUN_MODES.TUTORIAL) {
      this.elBiomeName.textContent = en ? '🎓 TUTORIAL' : '🎓 TUTORIAL';
      const stepNum = Math.min(8, (dungeon?.roomNode?.distFromStart || 0) + 1);
      this.elRoomLabel.textContent = en ? `Room ${stepNum}/8` : `Sala ${stepNum}/8`;
    } else {
      const biome = locBiome(getBiome(this.game.biomeIndex));
      this.elBiomeName.textContent = biome.shortName;
      if (this.game.runMode === RUN_MODES.TOWER) {
        const cyc = this.game.towerCycle > 0 ? ` C${this.game.towerCycle + 1}` : '';
        this.elRoomLabel.textContent = `🗼 ${en ? 'F' : 'P'}${this.game.towerFloor}${cyc}`;
      } else {
        this.elRoomLabel.textContent = `${this.game.biomeIndex + 1}-${this.game.levelIndex + 1}`;
      }
    }

    if (this.game.tormentLevel > 0) {
      const tDef = locTorment(this.game.getTormentConfig());
      this.elTormentPill.textContent = `🔥 T-${tDef.roman}`;
      this.elTormentPill.title = `${tDef.name}: ${tDef.shortDesc}`;
      this.elTormentPill.classList.remove('hidden');
    } else {
      this.elTormentPill.classList.add('hidden');
    }

    const rType = dungeon.roomNode?.type;
    const remaining = enemies.filter((e) => e.alive).length + (boss && boss.alive ? 1 : 0);
    if (rType === ROOM_TYPES.CHALLENGE && !dungeon.cleared) {
      const wNum = Math.max(1, roomWave || 1);
      const wTot = Math.max(2, roomTotalWaves || 2);
      this.elRoomStatus.textContent = en
        ? `🔒 ⚔ Challenge ${wNum}/${wTot} (${remaining})`
        : `🔒 ⚔ Desafío ${wNum}/${wTot} (${remaining})`;
      this.elRoomStatus.classList.remove('cleared');
    } else if (rType === ROOM_TYPES.ELITE_TRAP && !dungeon.cleared) {
      const wNum = Math.max(1, roomWave || 1);
      const wTot = Math.max(1, roomTotalWaves || 1);
      this.elRoomStatus.textContent =
        wTot > 1
          ? en
            ? `🔒 ♛ Elites ${wNum}/${wTot} (${remaining})`
            : `🔒 ♛ Élites ${wNum}/${wTot} (${remaining})`
          : en
          ? `🔒 ♛ Elites (${remaining})`
          : `🔒 ♛ Élites (${remaining})`;
      this.elRoomStatus.classList.remove('cleared');
    } else if (!dungeon.cleared && !dungeon.isBossRoom && roomTotalWaves > 1) {
      const wNum = Math.max(1, roomWave || 1);
      this.elRoomStatus.textContent = en
        ? `🔒 ⚔ W${wNum}/${roomTotalWaves} (${remaining})`
        : `🔒 ⚔ Ol.${wNum}/${roomTotalWaves} (${remaining})`;
      this.elRoomStatus.classList.remove('cleared');
    } else if (remaining > 0) {
      this.elRoomStatus.textContent = dungeon.isBossRoom ? (en ? '⚠ BOSS' : '⚠ JEFE') : `🔒 ⚔ ${remaining}`;
      this.elRoomStatus.classList.remove('cleared');
    } else if ((dungeon.tier4Portal && dungeon.tier4Portal.active) || (dungeon.bloomTier4Portal && dungeon.bloomTier4Portal.active)) {
      const pCount =
        (dungeon.portal?.active ? 1 : 0) +
        (dungeon.tier4Portal?.active ? 1 : 0) +
        (dungeon.bloomTier4Portal?.active ? 1 : 0);
      this.elRoomStatus.textContent = en ? `✨ ${pCount} Portals` : `✨ ${pCount} Portales`;
      this.elRoomStatus.classList.add('cleared');
    } else if (dungeon.portal && dungeon.portal.active) {
      this.elRoomStatus.textContent = '✦ Portal';
      this.elRoomStatus.classList.add('cleared');
    } else {
      this.elRoomStatus.textContent =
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
      this.elRoomStatus.classList.add('cleared');
    }

    // Boss HP Bar (with live Divine Armor % & Phase Shield glow)
    if (boss && boss.alive) {
      this.elBossBar.classList.remove('hidden');
      this.elBossName.textContent = locBoss(boss.def.name);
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
      this.elBossPhase.textContent = armorTag ? `${baseTag} · ${armorTag} · ${hpStr}` : `${baseTag} · ${hpStr}`;
      this.elBossBar.classList.toggle('phase-shield', hasPhaseShield);
      this.elBossFill.style.width = `${Math.max(0, (boss.hp / boss.maxHp) * 100)}%`;
    } else {
      this.elBossBar.classList.remove('phase-shield');
      this.elBossBar.classList.add('hidden');
    }

    // 2 Weapon Slots (with live per-slot cooldown sweep, live bow draw meter & 0-mana emergency melee indicator)
    for (let i = 0; i < 2; i++) {
      const slotEl = this.elWeaponSlots[i];
      const maskEl = this.elWeaponMasks[i];
      const weapon = player.weapons[i];
      const cd = player.slotCooldowns ? player.slotCooldowns[i] || 0 : 0;
      const maxCd = player.slotMaxCooldowns ? player.slotMaxCooldowns[i] || 0 : 0;
      const ratio = player.getSlotCooldownRatio ? player.getSlotCooldownRatio(i) : 0;
      const notEnoughMana = Boolean(weapon && weapon.manaCost > 0 && player.mana < weapon.manaCost);
      const isChargingBow = Boolean(weapon && weapon.type === 'bow' && player.activeSlot === i && player.bowCharging);

      slotEl.classList.toggle('active', player.activeSlot === i);
      slotEl.classList.toggle('empty', !weapon);
      slotEl.classList.toggle('on-cooldown', Boolean(weapon && cd > 0.04));
      slotEl.classList.toggle('no-mana', notEnoughMana);

      if (maskEl) {
        maskEl.style.transform = weapon && ratio > 0.01 ? `scaleY(${ratio.toFixed(3)})` : 'scaleY(0)';
      }

      const elName = document.getElementById(`hud-w${i}-name`);
      const elRarity = document.getElementById(`hud-w${i}-rarity`);
      const elMana = document.getElementById(`hud-w${i}-mana`);

      if (weapon) {
        const locW = locWeapon(weapon);
        elName.textContent = locW.name;
        const rInfo = RARITY_INFO[weapon.rarity] || RARITY_INFO.common;
        elRarity.style.background = rInfo.color;
        if (isChargingBow) {
          const pct = Math.min(100, Math.round((player.bowCharge || 0) * 100));
          const full = (player.bowCharge || 0) >= 0.72;
          elMana.textContent = full ? `🏹 ${pct}% ★` : `🏹 ${pct}%`;
          elMana.className = full ? 'mana-chip free' : 'mana-chip cooling';
        } else if (cd > 0.05 && maxCd >= 0.4) {
          const costPart = notEnoughMana
            ? en
              ? '👊 Punch'
              : '👊 Golpe'
            : weapon.manaCost === 0
            ? t('common.free')
            : `${weapon.manaCost} ✦`;
          elMana.textContent = `${costPart} · ⏳ ${cd.toFixed(1)}s`;
          elMana.className = notEnoughMana ? 'mana-chip nomana' : 'mana-chip cooling';
        } else if (notEnoughMana) {
          elMana.textContent = en ? 'No Mana · 👊 Punch' : 'Sin Maná · 👊 Golpe';
          elMana.className = 'mana-chip nomana';
        } else if (weapon.manaCost === 0) {
          elMana.textContent = t('common.free');
          elMana.className = 'mana-chip free';
        } else {
          elMana.textContent = `${weapon.manaCost} ✦`;
          elMana.className = 'mana-chip';
        }
      } else {
        elName.textContent = t('common.empty');
        elRarity.style.background = 'rgba(255,255,255,0.14)';
        elMana.textContent = '—';
        elMana.className = 'mana-chip';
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

    this.elAbilityIcon.classList.toggle('dual-icon', isDualIcon);
    this.elAbilityIcon.textContent = abIcon;
    this.elAbilityName.textContent = abName;
    const onCd = player.abilityCooldown > 0;
    const enoughMana = player.mana >= player.godConfig.ability.manaCost;

    const isAimingAbility = Boolean((player.alchemionAimHolding || player.hefaestionAimHolding || player.petaliaAimHolding) && !onCd && enoughMana);
    this.elAbilityBtn.classList.toggle('ready', !onCd && enoughMana);
    this.elAbilityBtn.classList.toggle('aiming', isAimingAbility);
    this.elAbilityBtn.classList.toggle('cooldown', onCd);
    this.elAbilityBtn.classList.toggle('nomana', !onCd && !enoughMana);

    const manaCost = player.godConfig.ability.manaCost;
    if (onCd) {
      const ratio = player.abilityCooldown / player.abilityMaxCooldown;
      this.elAbilityMask.style.transform = `scaleY(${Math.max(0, Math.min(1, ratio))})`;
      this.elAbilityState.textContent = `${player.abilityCooldown.toFixed(1)}s${extraSuffix}`;
    } else if (!enoughMana) {
      this.elAbilityMask.style.transform = 'scaleY(0)';
      this.elAbilityState.textContent = `${t('hud.abilityNoMana', { mana: manaCost })}${extraSuffix}`;
    } else if (isAimingAbility) {
      this.elAbilityMask.style.transform = 'scaleY(0)';
      this.elAbilityState.textContent = en ? '🎯 AIMING' : '🎯 APUNTANDO';
    } else {
      this.elAbilityMask.style.transform = 'scaleY(0)';
      this.elAbilityState.textContent = `${t('hud.abilityReady', { mana: manaCost })}${extraSuffix}`;
    }

    // Interact prompt + Compact non-blocking bottom Weapon Summary Card
    if (interactLabel) {
      this.elInteractText.textContent = interactLabel;
      this.elInteract.classList.remove('hidden');
    } else {
      this.elInteract.classList.add('hidden');
    }
    this._syncWeaponPreview(previewWeaponInfo, player);

    // Draw Fog-of-War Multi-Room Floor Minimap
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
    const heldRaw = player.getActiveWeapon();
    const held = heldRaw ? locWeapon(heldRaw) : null;
    const emptySlot = !player.weapons[0] ? 0 : !player.weapons[1] ? 1 : -1;
    const critBonus = player.getCritBonus ? player.getCritBonus() : player.godConfig?.stats?.critBonus || 0;
    const source = previewInfo.source || 'ground';
    const cost = previewInfo.cost || 0;
    const canBuy = Boolean(previewInfo.canBuy);

    const sig = `${lang}|${w.id}|${w.type}|${w.rarity}|${w.damage}|${w.fireRate}|${w.manaCost}|${source}|${cost}|${canBuy}|${emptySlot}|${player.activeSlot}|${held?.id || ''}|${critBonus.toFixed(3)}`;
    if (sig === this._lastWeaponPreviewSig) return;
    this._lastWeaponPreviewSig = sig;

    const rInfo = locRarity(w.rarity || 'common');
    const tInfo = locWeaponType(w.type);
    this.elWpRarityBar.style.background = rInfo.color;
    this.elWpName.textContent = w.name;
    this.elWpRarity.textContent = rInfo.label;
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

    const eff = w.specialEffect || '';
    this.elWpEffect.textContent = eff;
    this.elWpEffect.classList.toggle('hidden', !eff);

    this.elWeaponPreview.classList.remove('hidden');
    this.elAnnouncement.classList.add('shifted');
  }

  _syncSegments(container, current, max, cacheKey) {
    if (this[cacheKey] !== max) {
      this[cacheKey] = max;
      container.innerHTML = '';
      for (let i = 0; i < max; i++) {
        const seg = document.createElement('div');
        seg.className = 'hit-seg';
        container.appendChild(seg);
      }
    }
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

  _drawMinimap(floorMap) {
    this._renderMapToCanvas(this.minimapCanvas, floorMap, false);
    if (this.tacticalMapOpen && this.tacticalMapCanvas) {
      this._renderMapToCanvas(this.tacticalMapCanvas, floorMap, true);
    }
  }

  _renderMapToCanvas(canvas, floorMap, expanded = false) {
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const dpr = Math.min(2.5, Math.max(1.5, window.devicePixelRatio || 1));
    const cssW = expanded
      ? Math.max(280, Math.round(canvas.clientWidth || 560))
      : Math.max(96, Math.round(canvas.clientWidth || 118));
    const cssH = expanded
      ? Math.max(170, Math.round(canvas.clientHeight || 260))
      : Math.max(70, Math.round(canvas.clientHeight || 90));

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
