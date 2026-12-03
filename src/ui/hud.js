// In-Game HUD Controller: Hit Segments (HP & Shield), Mana, 2 Weapon Slots,
// Divine Ability Timer/Mana, Boss Bar, Minimap, Prompts & Floating Damage Numbers.

import * as THREE from 'three';
import { RARITY_INFO, ROOMS_PER_BIOME, TILE_TYPES } from '../core/constants.js';
import { getBiome } from '../world/biomes.js';

export class HUDManager {
  constructor(game) {
    this.game = game;
    this.overlay = document.getElementById('hud-overlay');
    this.floatingLayer = document.getElementById('floating-layer');

    // Cache DOM refs
    this.elAvatar = document.getElementById('hud-god-avatar');
    this.elGodName = document.getElementById('hud-god-name');
    this.elGodLv = document.getElementById('hud-god-lv');
    this.elEssence = document.getElementById('hud-run-essence');
    this.elDiffBadge = document.getElementById('hud-diff-badge');

    this.elHpSegs = document.getElementById('hud-hp-segments');
    this.elHpText = document.getElementById('hud-hp-text');
    this.elShSegs = document.getElementById('hud-shield-segments');
    this.elShText = document.getElementById('hud-shield-text');
    this.elManaFill = document.getElementById('hud-mana-fill');
    this.elManaText = document.getElementById('hud-mana-text');

    this.elBiomeName = document.getElementById('hud-biome-name');
    this.elRoomLabel = document.getElementById('hud-room-label');
    this.elRoomStatus = document.getElementById('hud-room-status');

    this.elBossBar = document.getElementById('hud-boss-bar');
    this.elBossName = document.getElementById('hud-boss-name');
    this.elBossPhase = document.getElementById('hud-boss-phase');
    this.elBossFill = document.getElementById('hud-boss-fill');

    this.elWeaponSlots = [
      document.getElementById('hud-weapon-0'),
      document.getElementById('hud-weapon-1'),
    ];
    this.elAbilityBtn = document.getElementById('hud-ability-btn');
    this.elAbilityMask = document.getElementById('hud-ability-cd-mask');
    this.elAbilityIcon = document.getElementById('hud-ability-icon');
    this.elAbilityName = document.getElementById('hud-ability-name');
    this.elAbilityState = document.getElementById('hud-ability-state');

    this.elInteract = document.getElementById('hud-interact-prompt');
    this.elInteractText = document.getElementById('hud-interact-text');
    this.elAnnouncement = document.getElementById('hud-announcement');

    this.minimapCanvas = document.getElementById('minimap-canvas');
    this.minimapCtx = this.minimapCanvas.getContext('2d');

    this.elVignette = document.getElementById('fx-damage-vignette');
    this.elAbilityFlash = document.getElementById('fx-ability-flash');

    this._lastMaxHp = -1;
    this._lastMaxShield = -1;
    this._announcementTimer = 0;
    this._vignetteTimer = 0;
    this._abilityFlashTimer = 0;

    // Pooled floating DOM numbers
    this.floatPool = [];
    this.activeFloats = [];
    this._projVec = new THREE.Vector3();

    this._bindClicks();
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
      this.game.togglePause();
    });
    document.getElementById('btn-hud-mute').addEventListener('click', () => {
      this.game.toggleMute();
    });
  }

  setVisible(vis) {
    this.overlay.classList.toggle('active', vis);
    if (!vis) {
      this.clearFloatingTexts();
      this.elInteract.classList.add('hidden');
      this.elAnnouncement.classList.add('hidden');
    }
  }

  triggerDamageVignette() {
    this._vignetteTimer = 0.28;
    this.elVignette.style.opacity = '1';
  }

  triggerAbilityFlash() {
    this._abilityFlashTimer = 0.24;
    this.elAbilityFlash.style.opacity = '1';
  }

  showAnnouncement(text, duration = 2.0) {
    this.elAnnouncement.textContent = text;
    this.elAnnouncement.classList.remove('hidden');
    this._announcementTimer = duration;
  }

  spawnFloatingText(worldX, worldY, worldZ, text, kind = 'dmg') {
    let el = this.floatPool.pop();
    if (!el) {
      el = document.createElement('div');
      this.floatingLayer.appendChild(el);
    }
    el.className = `float-num ${kind}`;
    el.textContent = text;
    el.style.opacity = '1';
    el.style.display = 'block';

    this.activeFloats.push({
      el,
      x: worldX + (Math.random() - 0.5) * 0.45,
      y: worldY,
      z: worldZ,
      vy: kind === 'crit' ? 2.4 : 1.7,
      life: kind === 'crit' ? 0.95 : 0.72,
      maxLife: kind === 'crit' ? 0.95 : 0.72,
    });
  }

  clearFloatingTexts() {
    for (const f of this.activeFloats) {
      f.el.style.display = 'none';
      this.floatPool.push(f.el);
    }
    this.activeFloats.length = 0;
  }

  update(dt, player, dungeon, enemies, boss, interactLabel, runEssence, diffLabel) {
    // FX fade timers
    if (this._vignetteTimer > 0) {
      this._vignetteTimer -= dt;
      if (this._vignetteTimer <= 0) this.elVignette.style.opacity = '0';
    }
    if (this._abilityFlashTimer > 0) {
      this._abilityFlashTimer -= dt;
      if (this._abilityFlashTimer <= 0) this.elAbilityFlash.style.opacity = '0';
    }
    if (this._announcementTimer > 0) {
      this._announcementTimer -= dt;
      if (this._announcementTimer <= 0) this.elAnnouncement.classList.add('hidden');
    }

    // Floating text projection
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
      const sx = (this._projVec.x * 0.5 + 0.5) * w;
      const sy = (-this._projVec.y * 0.5 + 0.5) * h;
      f.el.style.left = `${sx}px`;
      f.el.style.top = `${sy}px`;
      f.el.style.opacity = `${Math.min(1, (f.life / f.maxLife) * 1.6)}`;
    }

    if (!player.godConfig) return;

    // Header info
    this.elAvatar.textContent = player.godConfig.icon;
    this.elAvatar.style.background = player.godConfig.accentColor;
    this.elGodName.textContent = player.godConfig.name;
    this.elGodLv.textContent = `Nv.${player.level}`;
    this.elEssence.textContent = `${runEssence}`;
    this.elDiffBadge.textContent = diffLabel;

    // HP & Shield discrete hit segments
    this._syncSegments(this.elHpSegs, player.hp, player.maxHp, '_lastMaxHp');
    this.elHpText.textContent = `${player.hp}/${player.maxHp}`;
    this._syncSegments(this.elShSegs, player.shield, player.maxShield, '_lastMaxShield');
    this.elShText.textContent = `${player.shield}/${player.maxShield}`;

    // Mana bar
    const manaPct = Math.max(0, Math.min(100, (player.mana / player.maxMana) * 100));
    this.elManaFill.style.width = `${manaPct}%`;
    this.elManaText.textContent = `${Math.floor(player.mana)}`;

    // Biome & Room (compact single pill)
    const biome = getBiome(this.game.biomeIndex);
    this.elBiomeName.textContent = biome.shortName;
    this.elRoomLabel.textContent = dungeon.isBossRoom
      ? 'JEFE'
      : `${this.game.roomIndex + 1}/${ROOMS_PER_BIOME}`;

    const remaining = enemies.filter((e) => e.alive).length + (boss && boss.alive ? 1 : 0);
    if (remaining > 0) {
      this.elRoomStatus.textContent = dungeon.isBossRoom ? '⚠ TITÁN' : `⚔ ${remaining}`;
      this.elRoomStatus.classList.remove('cleared');
    } else {
      this.elRoomStatus.textContent = '✦ Portal';
      this.elRoomStatus.classList.add('cleared');
    }

    // Boss HP Bar
    if (boss && boss.alive) {
      this.elBossBar.classList.remove('hidden');
      this.elBossName.textContent = boss.def.name;
      this.elBossPhase.textContent = boss.phase === 1 ? 'FASE I' : boss.phase === 2 ? 'FASE II' : 'FASE III';
      this.elBossFill.style.width = `${Math.max(0, (boss.hp / boss.maxHp) * 100)}%`;
    } else {
      this.elBossBar.classList.add('hidden');
    }

    // 2 Weapon Slots (clean minimal readout)
    for (let i = 0; i < 2; i++) {
      const slotEl = this.elWeaponSlots[i];
      const weapon = player.weapons[i];
      slotEl.classList.toggle('active', player.activeSlot === i);
      slotEl.classList.toggle('empty', !weapon);

      const elName = document.getElementById(`hud-w${i}-name`);
      const elRarity = document.getElementById(`hud-w${i}-rarity`);
      const elMana = document.getElementById(`hud-w${i}-mana`);

      if (weapon) {
        elName.textContent = weapon.name;
        const rInfo = RARITY_INFO[weapon.rarity] || RARITY_INFO.common;
        elRarity.style.background = rInfo.color;
        if (weapon.manaCost === 0) {
          elMana.textContent = 'Gratis';
          elMana.classList.add('free');
        } else {
          elMana.textContent = `${weapon.manaCost} ✦`;
          elMana.classList.remove('free');
        }
      } else {
        elName.textContent = 'Vacía';
        elRarity.style.background = 'rgba(255,255,255,0.14)';
        elMana.textContent = '—';
        elMana.classList.remove('free');
      }
    }

    // Divine Ability Indicator (Ready / Cooldown Seconds / Mana Cost)
    const ab = player.godConfig.ability;
    this.elAbilityIcon.textContent = ab.icon;
    this.elAbilityName.textContent = ab.name;
    const onCd = player.abilityCooldown > 0;
    const enoughMana = player.mana >= ab.manaCost;

    this.elAbilityBtn.classList.toggle('ready', !onCd && enoughMana);
    this.elAbilityBtn.classList.toggle('cooldown', onCd);
    this.elAbilityBtn.classList.toggle('nomana', !onCd && !enoughMana);

    if (onCd) {
      const ratio = player.abilityCooldown / player.abilityMaxCooldown;
      this.elAbilityMask.style.transform = `scaleY(${Math.max(0, Math.min(1, ratio))})`;
      this.elAbilityState.textContent = `${player.abilityCooldown.toFixed(1)}s`;
    } else if (!enoughMana) {
      this.elAbilityMask.style.transform = 'scaleY(0)';
      this.elAbilityState.textContent = `Sin Maná (${ab.manaCost}✦)`;
    } else {
      this.elAbilityMask.style.transform = 'scaleY(0)';
      this.elAbilityState.textContent = `LISTA · ${ab.manaCost} ✦`;
    }

    // Interact prompt
    if (interactLabel) {
      this.elInteractText.textContent = interactLabel;
      this.elInteract.classList.remove('hidden');
    } else {
      this.elInteract.classList.add('hidden');
    }

    // Draw Minimap
    this._drawMinimap(player, dungeon, enemies, boss);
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

  _drawMinimap(player, dungeon, enemies, boss) {
    const ctx = this.minimapCtx;
    const cw = this.minimapCanvas.width;
    const ch = this.minimapCanvas.height;
    ctx.clearRect(0, 0, cw, ch);

    ctx.fillStyle = '#0c1020';
    ctx.fillRect(0, 0, cw, ch);

    if (!dungeon.grid || dungeon.grid.length === 0) return;
    const cellW = cw / dungeon.cols;
    const cellH = ch / dungeon.rows;

    for (let r = 0; r < dungeon.rows; r++) {
      for (let c = 0; c < dungeon.cols; c++) {
        const t = dungeon.grid[r][c];
        if (t === TILE_TYPES.WALL) ctx.fillStyle = '#475273';
        else if (t === TILE_TYPES.WATER) ctx.fillStyle = '#1b6ca8';
        else if (t === TILE_TYPES.BUSH) ctx.fillStyle = '#2d8a5b';
        else ctx.fillStyle = '#1d243b';
        ctx.fillRect(c * cellW, r * cellH, cellW + 0.5, cellH + 0.5);
      }
    }

    const halfW = (dungeon.cols * 2.0) / 2;
    const halfH = (dungeon.rows * 2.0) / 2;
    const toMap = (wx, wz) => ({
      x: ((wx + halfW) / (halfW * 2)) * cw,
      y: ((wz + halfH) / (halfH * 2)) * ch,
    });

    // Chests
    ctx.fillStyle = '#ffd15c';
    for (const chst of dungeon.chests) {
      if (chst.unlocked && !chst.opened) {
        const pt = toMap(chst.x, chst.z);
        ctx.fillRect(pt.x - 2.5, pt.y - 2.5, 5, 5);
      }
    }

    // Dropped ground weapons (usable)
    for (const gw of dungeon.groundWeapons || []) {
      const pt = toMap(gw.x, gw.z);
      const rInfo = RARITY_INFO[gw.weapon.rarity] || RARITY_INFO.common;
      ctx.fillStyle = rInfo.color;
      ctx.beginPath();
      ctx.moveTo(pt.x, pt.y - 3.5);
      ctx.lineTo(pt.x + 3.5, pt.y);
      ctx.lineTo(pt.x, pt.y + 3.5);
      ctx.lineTo(pt.x - 3.5, pt.y);
      ctx.closePath();
      ctx.fill();
    }

    // Portal
    if (dungeon.portal && dungeon.portal.active) {
      const pt = toMap(dungeon.portal.x, dungeon.portal.z);
      ctx.fillStyle = '#4ae3ff';
      ctx.beginPath();
      ctx.arc(pt.x, pt.y, 4, 0, Math.PI * 2);
      ctx.fill();
    }

    // Enemies
    ctx.fillStyle = '#ff4d6d';
    for (const e of enemies) {
      if (!e.alive) continue;
      const pt = toMap(e.x, e.z);
      ctx.beginPath();
      ctx.arc(pt.x, pt.y, e.def.isElite ? 3 : 2.2, 0, Math.PI * 2);
      ctx.fill();
    }

    // Boss
    if (boss && boss.alive) {
      const pt = toMap(boss.x, boss.z);
      ctx.fillStyle = '#ff9f1c';
      ctx.beginPath();
      ctx.arc(pt.x, pt.y, 5, 0, Math.PI * 2);
      ctx.fill();
    }

    // Player
    const pPt = toMap(player.x, player.z);
    ctx.fillStyle = '#42f59b';
    ctx.beginPath();
    ctx.arc(pPt.x, pPt.y, 3.4, 0, Math.PI * 2);
    ctx.fill();
  }
}
