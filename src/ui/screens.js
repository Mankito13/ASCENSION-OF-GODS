// Screen & Modal UI Controller: Title, Sanctuary (God Selection + Lv1-5 + Lv5 Forge),
// Chest Weapon Comparison Modal, Pause Menu, and Victory/Defeat Run Summary.

import { GODS_DATA, GOD_IDS, getGodStatsAtLevel } from '../data/gods.js';
import { getStarterWeapon } from '../data/weapons.js';
import { GAME_STATES, RARITY_INFO, UPGRADE_COSTS } from '../core/constants.js';

export class ScreenManager {
  constructor(game) {
    this.game = game;

    this.screenTitle = document.getElementById('screen-title');
    this.screenSanctuary = document.getElementById('screen-sanctuary');
    this.modalChest = document.getElementById('modal-chest');
    this.modalPause = document.getElementById('modal-pause');
    this.modalEndgame = document.getElementById('modal-endgame');

    this.activeWeaponSource = null; // { sourceType: 'chest' | 'ground', ref, weapon }
    this._bindEvents();
  }

  _bindEvents() {
    // Interactive drag-to-rotate for Sanctuary 3D God Showcase
    const stageEl = document.getElementById('sanctuary-stage');
    let draggingStage = false;
    let lastStageX = 0;
    stageEl.addEventListener('pointerdown', (e) => {
      if (e.target.closest('button')) return;
      draggingStage = true;
      lastStageX = e.clientX;
    });
    window.addEventListener('pointermove', (e) => {
      if (!draggingStage) return;
      const dx = e.clientX - lastStageX;
      lastStageX = e.clientX;
      this.game.sanctuary.addDragRotation(dx);
    });
    window.addEventListener('pointerup', () => {
      draggingStage = false;
    });

    // Title Screen
    document.getElementById('btn-play-title').addEventListener('click', () => {
      this.game.sound.ensureContext();
      this.game.sound.startMusic();
      this.game.sound.playUiClick();
      this.game.enterSanctuary();
    });

    document.getElementById('btn-title-mute').addEventListener('click', () => {
      this.game.toggleMute();
    });

    // Sanctuary Header & Launch
    document.getElementById('btn-sanctuary-back').addEventListener('click', () => {
      this.game.sound.playUiClick();
      this.game.enterTitle();
    });

    document.getElementById('btn-sanctuary-mute').addEventListener('click', () => {
      this.game.toggleMute();
    });

    document.getElementById('btn-start-run').addEventListener('click', () => {
      this.game.sound.ensureContext();
      this.game.sound.startMusic();
      this.game.sound.playUpgrade();
      this.game.startNewRun();
    });

    // Difficulty toggles (Sanctuary + Pause)
    document.querySelectorAll('.diff-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        this.game.sound.playUiClick();
        this.game.setDifficulty(btn.dataset.diff);
      });
    });

    // Upgrade God (Lv1 -> Lv5)
    document.getElementById('btn-upgrade-god').addEventListener('click', () => {
      const godId = this.game.save.data.selectedGod;
      if (this.game.save.upgradeGod(godId)) {
        this.game.sound.playUpgrade();
        this.renderSanctuary();
      }
    });

    // Forge Lv5 Starter Weapon
    document.getElementById('btn-upgrade-weapon').addEventListener('click', () => {
      const godId = this.game.save.data.selectedGod;
      if (this.game.save.forgeWeapon(godId)) {
        this.game.sound.playChestOpen();
        this.renderSanctuary();
        this.game.sanctuary.setGod(godId, true);
      }
    });

    // Chest / Ground Weapon Modal
    document.getElementById('btn-chest-equip-empty').addEventListener('click', () => {
      this._confirmWeaponEquip(true);
    });
    document.getElementById('btn-chest-swap').addEventListener('click', () => {
      this._confirmWeaponEquip(false);
    });
    document.getElementById('btn-chest-leave').addEventListener('click', () => {
      this.closeChestModal();
    });

    // Pause Modal
    document.getElementById('btn-pause-resume').addEventListener('click', () => {
      this.game.togglePause();
    });
    document.getElementById('btn-pause-restart').addEventListener('click', () => {
      this.game.sound.playUiClick();
      this.game.startNewRun();
    });
    document.getElementById('btn-pause-sanctuary').addEventListener('click', () => {
      this.game.sound.playUiClick();
      this.game.enterSanctuary();
    });

    const sfxSlider = document.getElementById('pause-sfx-vol');
    const musicSlider = document.getElementById('pause-music-vol');
    sfxSlider.addEventListener('input', () => {
      const v = Number(sfxSlider.value) / 100;
      document.getElementById('pause-sfx-val').textContent = `${sfxSlider.value}%`;
      this.game.sound.setSfxVolume(v);
      this.game.save.updateSettings({ sfxVolume: v });
    });
    musicSlider.addEventListener('input', () => {
      const v = Number(musicSlider.value) / 100;
      document.getElementById('pause-music-val').textContent = `${musicSlider.value}%`;
      this.game.sound.setMusicVolume(v);
      this.game.save.updateSettings({ musicVolume: v });
    });

    // Endgame Modal
    document.getElementById('btn-endgame-retry').addEventListener('click', () => {
      this.game.sound.playUiClick();
      this.game.startNewRun();
    });
    document.getElementById('btn-endgame-sanctuary').addEventListener('click', () => {
      this.game.sound.playUiClick();
      this.game.enterSanctuary();
    });
  }

  syncState(state) {
    this.screenTitle.classList.toggle('active', state === GAME_STATES.TITLE);
    this.screenSanctuary.classList.toggle('active', state === GAME_STATES.SANCTUARY);
    this.modalChest.classList.toggle('hidden', state !== GAME_STATES.CHEST_MODAL);
    this.modalPause.classList.toggle('hidden', state !== GAME_STATES.PAUSED);
    this.modalEndgame.classList.toggle('hidden', state !== GAME_STATES.VICTORY && state !== GAME_STATES.DEFEAT);

    const showHud = state === GAME_STATES.PLAYING || state === GAME_STATES.CHEST_MODAL || state === GAME_STATES.PAUSED;
    this.game.hud.setVisible(showHud);

    if (state === GAME_STATES.SANCTUARY) {
      this.renderSanctuary();
    } else if (state === GAME_STATES.PAUSED) {
      this.syncPauseSettings();
    }
  }

  syncMuteUI(muted) {
    const icon = muted ? '🔇' : '🔊';
    document.getElementById('btn-title-mute').textContent = `${icon} Audio: ${muted ? 'OFF' : 'ON'}`;
    document.getElementById('btn-sanctuary-mute').textContent = icon;
    document.getElementById('btn-hud-mute').textContent = icon;
  }

  syncDifficultyUI(diff) {
    document.querySelectorAll('.diff-btn').forEach((btn) => {
      btn.classList.toggle('active', btn.dataset.diff === diff);
    });
  }

  syncPauseSettings() {
    const s = this.game.save.data.settings;
    const sfxPct = Math.round(s.sfxVolume * 100);
    const musPct = Math.round(s.musicVolume * 100);
    document.getElementById('pause-sfx-vol').value = sfxPct;
    document.getElementById('pause-sfx-val').textContent = `${sfxPct}%`;
    document.getElementById('pause-music-vol').value = musPct;
    document.getElementById('pause-music-val').textContent = `${musPct}%`;
    this.syncDifficultyUI(this.game.save.data.difficulty);
  }

  // ==================== SANCTUARY RENDERER ====================
  renderSanctuary() {
    const save = this.game.save;
    const selectedId = save.data.selectedGod;
    document.getElementById('sanctuary-essence').textContent = `${save.data.essence}`;
    this.syncDifficultyUI(save.data.difficulty);

    // Build 5 God roster buttons
    const rosterEl = document.getElementById('god-roster-list');
    rosterEl.innerHTML = '';
    for (const id of GOD_IDS) {
      const god = GODS_DATA[id];
      const prog = save.getGodProgress(id);
      const btn = document.createElement('button');
      btn.className = `god-card-btn ${id === selectedId ? 'selected' : ''}`;
      btn.innerHTML = `
        <div class="god-swatch" style="background:${god.accentColor}">${god.icon}</div>
        <div class="god-card-info">
          <div class="god-card-name">
            <span>${god.name}</span>
            <span class="god-card-lv">Nv.${prog.level}${prog.weaponUpgraded ? ' ★' : ''}</span>
          </div>
          <div class="god-card-role">${god.role}</div>
        </div>
      `;
      btn.addEventListener('click', () => {
        this.game.sound.playUiClick();
        save.setSelectedGod(id);
        this.game.sanctuary.setGod(id, prog.weaponUpgraded);
        this.renderSanctuary();
      });
      rosterEl.appendChild(btn);
    }

    // Selected God details
    const prog = save.getGodProgress(selectedId);
    const cfg = getGodStatsAtLevel(selectedId, prog.level);
    const st = cfg.stats;
    const starterW = getStarterWeapon(selectedId, prog.weaponUpgraded);

    document.getElementById('stage-god-name').textContent = cfg.name;
    document.getElementById('stage-god-role').textContent = cfg.role;
    document.getElementById('stage-god-level').textContent = `${prog.level} / 5`;

    // Balanced stat comparison bars
    const statsEl = document.getElementById('inspector-stats');
    const statRows = [
      { label: 'Vida (Hits)', val: `${st.hp}`, pct: (st.hp / 10) * 100, color: '#ff4d6d' },
      { label: 'Escudo', val: `${st.shield}`, pct: (st.shield / 9) * 100, color: '#4cc9f0' },
      { label: 'Maná Máx.', val: `${st.mana}`, pct: (st.mana / 280) * 100, color: '#9d6bff' },
      { label: 'Velocidad', val: `${st.speed.toFixed(1)}`, pct: (st.speed / 10) * 100, color: '#42f59b' },
      { label: 'Crítico', val: `${Math.round((starterW.critChance + st.critBonus) * 100)}%`, pct: ((starterW.critChance + st.critBonus) / 0.65) * 100, color: '#ffd15c' },
    ];
    statsEl.innerHTML = statRows
      .map(
        (r) => `
      <div class="stat-row">
        <span class="stat-row-label">${r.label}</span>
        <div class="stat-bar-track"><div class="stat-bar-fill" style="width:${Math.min(100, r.pct)}%;background:${r.color}"></div></div>
        <span class="stat-row-val">${r.val}</span>
      </div>
    `
      )
      .join('');

    // Progression Milestones (Lv 1-5)
    document.getElementById('prog-tier-tag').textContent = prog.weaponUpgraded
      ? 'Nv.5 + Arma Forjada ★'
      : prog.level >= 4
      ? `Nv.${prog.level} · Habilidad Mejorada`
      : `Nivel ${prog.level}`;

    const milestonesEl = document.getElementById('prog-milestones');
    const labels = ['Nv.1 Base', 'Nv.2 Stats', 'Nv.3 Stats', 'Nv.4 Hab+', 'Nv.5 Máx'];
    milestonesEl.innerHTML = labels
      .map((lbl, idx) => {
        const reached = prog.level >= idx + 1;
        const special = idx >= 3 ? 'special' : '';
        return `<div class="milestone-pip ${special} ${reached ? 'reached' : ''}">${lbl}</div>`;
      })
      .join('');

    // Upgrade God Button
    const btnUp = document.getElementById('btn-upgrade-god');
    const nextCost = save.getNextLevelCost(selectedId);
    if (nextCost === null) {
      btnUp.disabled = true;
      document.getElementById('upgrade-god-text').textContent = 'Nivel Máximo Alcanzado (Nv.5)';
      document.getElementById('upgrade-god-cost').textContent = 'MÁX';
    } else {
      btnUp.disabled = !save.canUpgradeGod(selectedId);
      const nextLv = prog.level + 1;
      const hint = nextLv === 4 ? ' (¡Mejora Habilidad!)' : nextLv === 5 ? ' (Desbloquea Forja)' : '';
      document.getElementById('upgrade-god-text').textContent = `Subir a Nivel ${nextLv}${hint}`;
      document.getElementById('upgrade-god-cost').textContent = `◈ ${nextCost}`;
    }

    // Level 5 Additional Weapon Forge Button
    const btnForge = document.getElementById('btn-upgrade-weapon');
    if (prog.weaponUpgraded) {
      btnForge.disabled = true;
      document.getElementById('upgrade-weapon-text').textContent = '★ Arma Divina Forjada';
      document.getElementById('upgrade-weapon-cost').textContent = 'ACTIVA';
    } else if (prog.level < 5) {
      btnForge.disabled = true;
      document.getElementById('upgrade-weapon-text').textContent = 'Forjar Arma Inicial (Requiere Nv.5)';
      document.getElementById('upgrade-weapon-cost').textContent = `◈ ${UPGRADE_COSTS.WEAPON_FORGE}`;
    } else {
      btnForge.disabled = !save.canForgeWeapon(selectedId);
      document.getElementById('upgrade-weapon-text').textContent = '★ Pago Extra: Forjar Arma Nv.5';
      document.getElementById('upgrade-weapon-cost').textContent = `◈ ${UPGRADE_COSTS.WEAPON_FORGE}`;
    }

    // Kit Descriptions
    document.getElementById('kit-weapon-name').textContent = starterW.name;
    document.getElementById('kit-weapon-desc').textContent = starterW.specialEffect;
    document.getElementById('kit-weapon-lv5').textContent = prog.weaponUpgraded
      ? '✓ Mejora de Nivel 5 activa en el arma.'
      : cfg.weaponLv5Desc;

    document.getElementById('kit-ability-name').textContent = `${cfg.ability.name} (${cfg.ability.manaCost} ✦ · ${st.abilityCd.toFixed(1)}s)`;
    document.getElementById('kit-ability-desc').textContent = cfg.ability.desc;
    document.getElementById('kit-ability-lv4').textContent = prog.level >= 4
      ? `✓ ${cfg.ability.lv4Desc}`
      : cfg.ability.lv4Desc;

    document.getElementById('kit-passive-name').textContent = cfg.passive.name;
    document.getElementById('kit-passive-desc').textContent = cfg.passive.desc;
  }

  // ==================== CHEST & GROUND WEAPON INSPECTION & COMPARISON ====================
  openChestWeaponModal(chest, weapon) {
    this.openWeaponModal({
      sourceType: 'chest',
      ref: chest,
      weapon,
      isBossChest: Boolean(chest.isBossChest),
    });
  }

  openGroundWeaponModal(groundWeapon) {
    this.openWeaponModal({
      sourceType: 'ground',
      ref: groundWeapon,
      weapon: groundWeapon.weapon,
      isBossChest: false,
    });
  }

  openWeaponModal(source) {
    this.activeWeaponSource = source;
    const found = source.weapon;
    const player = this.game.player;
    const current = player.getActiveWeapon();
    const hasEmptySlot = !player.weapons[1];

    document.getElementById('chest-modal-eyebrow').textContent =
      source.sourceType === 'ground'
        ? '✦ ARMA EN EL SUELO ✦'
        : source.isBossChest
        ? '✦ COFRE DE JEFE · ARMA GARANTIZADA ✦'
        : '✦ COFRE DEL PANTEÓN ✦';
    document.getElementById('chest-modal-title').textContent =
      source.sourceType === 'ground' ? 'INSPECCIONAR ARMA' : 'ARMA DIVINA ENCONTRADA';

    const fRarity = RARITY_INFO[found.rarity] || RARITY_INFO.common;
    const cRarity = RARITY_INFO[current.rarity] || RARITY_INFO.starter;

    document.getElementById('chest-found-name').textContent = found.name;
    const fPill = document.getElementById('chest-found-rarity');
    fPill.textContent = fRarity.label;
    fPill.className = `rarity-pill rarity-${found.rarity}`;
    document.getElementById('chest-found-effect').textContent = found.specialEffect;

    document.getElementById('chest-curr-name').textContent = current.name;
    const cPill = document.getElementById('chest-curr-rarity');
    cPill.textContent = cRarity.label;
    cPill.className = `rarity-pill rarity-${current.rarity}`;
    document.getElementById('chest-curr-effect').textContent = current.specialEffect;
    document.getElementById('chest-current-badge').textContent = `EN MANO (RANURA ${player.activeSlot + 1})`;

    const critBonus = player.godConfig.stats.critBonus;
    const fmtDelta = (val, ref, invert = false) => {
      const diff = val - ref;
      if (Math.abs(diff) < 0.01) return '';
      const good = invert ? diff < 0 : diff > 0;
      const arrow = diff > 0 ? '▲' : '▼';
      return ` <span class="${good ? 'delta-up' : 'delta-down'}">${arrow}</span>`;
    };

    document.getElementById('chest-found-stats').innerHTML = `
      <div class="wstat-row"><span>Daño</span><strong>${found.damage}${fmtDelta(found.damage, current.damage)}</strong></div>
      <div class="wstat-row"><span>Cadencia</span><strong>${found.fireRate.toFixed(2)}/s${fmtDelta(found.fireRate, current.fireRate)}</strong></div>
      <div class="wstat-row"><span>Coste Maná</span><strong>${found.manaCost === 0 ? '0 (Gratis)' : `${found.manaCost} ✦`}${fmtDelta(found.manaCost, current.manaCost, true)}</strong></div>
      <div class="wstat-row"><span>Prob. Crítico</span><strong>${Math.round((found.critChance + critBonus) * 100)}%${fmtDelta(found.critChance, current.critChance)}</strong></div>
      <div class="wstat-row"><span>Alcance</span><strong>${found.range.toFixed(1)}m</strong></div>
    `;

    document.getElementById('chest-curr-stats').innerHTML = `
      <div class="wstat-row"><span>Daño</span><strong>${current.damage}</strong></div>
      <div class="wstat-row"><span>Cadencia</span><strong>${current.fireRate.toFixed(2)}/s</strong></div>
      <div class="wstat-row"><span>Coste Maná</span><strong>${current.manaCost === 0 ? '0 (Gratis)' : `${current.manaCost} ✦`}</strong></div>
      <div class="wstat-row"><span>Prob. Crítico</span><strong>${Math.round((current.critChance + critBonus) * 100)}%</strong></div>
      <div class="wstat-row"><span>Alcance</span><strong>${current.range.toFixed(1)}m</strong></div>
    `;

    const btnEmpty = document.getElementById('btn-chest-equip-empty');
    btnEmpty.classList.toggle('hidden', !hasEmptySlot);

    this.game.setState(GAME_STATES.CHEST_MODAL);
  }

  _confirmWeaponEquip(intoEmptySlot) {
    if (!this.activeWeaponSource) return;
    const { sourceType, ref, weapon } = this.activeWeaponSource;
    const player = this.game.player;
    const willReplaceHeld = !(intoEmptySlot && !player.weapons[1]);
    const discardedWeapon = willReplaceHeld ? { ...player.getActiveWeapon() } : null;

    player.equipWeapon(weapon, intoEmptySlot);

    if (sourceType === 'ground') {
      this.game.dungeon.removeGroundWeapon(ref);
    }

    // Drop the replaced/discarded weapon onto the floor so it stays usable!
    if (discardedWeapon) {
      const dropX = sourceType === 'ground' ? ref.x : player.x;
      const dropZ = sourceType === 'ground' ? ref.z : player.z;
      this.game.dungeon.spawnGroundWeapon(discardedWeapon, dropX, dropZ);
      this.game.spawnFloatingText(dropX, 1.8, dropZ, `${discardedWeapon.name} en el suelo`, 'info');
    }

    this.game.sound.playWeaponSwap();
    this.activeWeaponSource = null;
    this.game.setState(GAME_STATES.PLAYING);
  }

  closeChestModal() {
    // If declining a weapon that just came out of an already-opened chest, leave it on the floor!
    if (this.activeWeaponSource && this.activeWeaponSource.sourceType === 'chest') {
      const { weapon } = this.activeWeaponSource;
      const p = this.game.player;
      this.game.dungeon.spawnGroundWeapon(weapon, p.x, p.z);
      this.game.spawnFloatingText(p.x, 1.8, p.z, `${weapon.name} en el suelo`, 'info');
    }
    this.activeWeaponSource = null;
    this.game.setState(GAME_STATES.PLAYING);
  }

  // ==================== VICTORY / DEFEAT SUMMARY ====================
  showEndgame({ victory, godName, biomeReached, roomsCleared, enemiesSlain, bossesDefeated, durationSec, essenceEarned }) {
    const badge = document.getElementById('endgame-badge');
    badge.textContent = victory ? 'VICTORIA DIVINA' : 'DERROTA EN LA INCURSIÓN';
    badge.className = `endgame-badge ${victory ? 'victory' : 'defeat'}`;

    document.getElementById('endgame-title').textContent = victory
      ? `¡${godName} HA ASCENDIDO!`
      : `${godName} HA CAÍDO`;
    document.getElementById('endgame-subtitle').textContent = victory
      ? 'Has purgado los 3 Reinos Míticos y vencido a todos los Titanes.'
      : `Alcanzaste ${biomeReached}. Usa tu Esencia Divina en el Santuario para ascender.`;

    const mins = Math.floor(durationSec / 60);
    const secs = Math.floor(durationSec % 60).toString().padStart(2, '0');

    document.getElementById('endgame-stats').innerHTML = `
      <div class="end-stat"><span>Salas Completadas</span><strong>${roomsCleared}</strong></div>
      <div class="end-stat"><span>Enemigos Derrotados</span><strong>${enemiesSlain}</strong></div>
      <div class="end-stat"><span>Jefes Vencidos</span><strong>${bossesDefeated} / 3</strong></div>
      <div class="end-stat"><span>Tiempo</span><strong>${mins}:${secs}</strong></div>
    `;
    document.getElementById('endgame-essence').textContent = `+${Math.floor(essenceEarned)} ◈`;

    this.game.setState(victory ? GAME_STATES.VICTORY : GAME_STATES.DEFEAT);
  }
}
