// Screen & Modal UI Controller: Title, Sanctuary (God Selection + Lv1-5 + Lv5 Forge),
// Chest Weapon Comparison Modal, Pause Menu, and Victory/Defeat Run Summary.

import { GODS_DATA, GOD_IDS, getGodStatsAtLevel } from '../data/gods.js';
import { getStarterWeapon } from '../data/weapons.js';
import { GAME_STATES, RARITY_INFO, UPGRADE_COSTS, RUN_MODES, TORMENT_LEVELS } from '../core/constants.js';

export class ScreenManager {
  constructor(game) {
    this.game = game;

    this.screenTitle = document.getElementById('screen-title');
    this.screenSanctuary = document.getElementById('screen-sanctuary');
    this.modalChest = document.getElementById('modal-chest');
    this.modalBlessing = document.getElementById('modal-blessing');
    this.modalAltar = document.getElementById('modal-altar');
    this.modalPause = document.getElementById('modal-pause');
    this.modalEndgame = document.getElementById('modal-endgame');

    this.activeWeaponSource = null; // { sourceType: 'chest' | 'ground' | 'shop' | 'altar', ref, weapon }
    this.activeBlessingChoices = [];
    this.activeBlessingCallback = null;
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

    // Endgame Mode Switcher (Campaign vs Infinite Tower) & Torment Level (I–V)
    document.getElementById('mode-campaign').addEventListener('click', () => {
      this.game.sound.playUiClick();
      this.game.setRunMode(RUN_MODES.CAMPAIGN);
    });
    document.getElementById('mode-tower').addEventListener('click', () => {
      if (!this.game.save.hasAnyAscendedGod()) {
        this.game.sound.playTrapWarning();
        return;
      }
      this.game.sound.playUiClick();
      this.game.setRunMode(RUN_MODES.TOWER);
    });
    document.getElementById('btn-torment-dec').addEventListener('click', () => {
      const cur = this.game.save.data.tormentLevel || 0;
      if (cur > 0) {
        this.game.sound.playUiClick();
        this.game.setTormentLevel(cur - 1);
      }
    });
    document.getElementById('btn-torment-inc').addEventListener('click', () => {
      const cur = this.game.save.data.tormentLevel || 0;
      if (cur < TORMENT_LEVELS.length - 1) {
        this.game.sound.playUpgrade();
        this.game.setTormentLevel(cur + 1);
      }
    });

    document.getElementById('btn-start-run').addEventListener('click', () => {
      if (!this.game.save.isGodUnlocked(this.game.save.data.selectedGod)) {
        this.game.sound.playTrapWarning();
        return;
      }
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
        const prog = this.game.save.getGodProgress(godId);
        this.game.sound.playUpgrade();
        if (godId === 'alchemion' && prog.level === 4) {
          this.game.sanctuary.setGod(godId, prog.weaponUpgraded, prog.ascended, prog.level);
        }
        this.renderSanctuary();
      }
    });

    // Forge Lv5 Starter Weapon
    document.getElementById('btn-upgrade-weapon').addEventListener('click', () => {
      const godId = this.game.save.data.selectedGod;
      if (this.game.save.forgeWeapon(godId)) {
        const prog = this.game.save.getGodProgress(godId);
        this.game.sound.playChestOpen();
        this.game.sanctuary.setGod(godId, true, prog.ascended, prog.level);
        this.renderSanctuary();
      }
    });

    // Supreme God Ascension (Unlocked strictly after forging Lv.5 Weapon)
    document.getElementById('btn-ascend-god').addEventListener('click', () => {
      const godId = this.game.save.data.selectedGod;
      if (this.game.save.ascendGod(godId)) {
        const prog = this.game.save.getGodProgress(godId);
        this.game.sound.playVictory();
        this.game.sanctuary.setGod(godId, true, true, prog.level);
        this.renderSanctuary();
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

    // Risk Altar Modal (Altar de Riesgo — Pacto de Sangre Permanente)
    document.getElementById('btn-altar-blood').addEventListener('click', () => {
      this.game.executeAltarBloodPact();
    });
    document.getElementById('btn-altar-leave').addEventListener('click', () => {
      this.game.sound.playUiClick();
      this.closeAltarModal();
    });

    // Keyboard 1 / 2 / 3 shortcuts while Blessing Modal is open
    window.addEventListener('keydown', (e) => {
      if (this.game.state !== GAME_STATES.BLESSING_MODAL) return;
      if (e.key === '1' || e.key === '2' || e.key === '3') {
        const idx = Number(e.key) - 1;
        if (this.activeBlessingChoices[idx]) {
          this._selectBlessingIndex(idx);
        }
      }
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
    this.modalBlessing.classList.toggle('hidden', state !== GAME_STATES.BLESSING_MODAL);
    this.modalAltar.classList.toggle('hidden', state !== GAME_STATES.ALTAR_MODAL);
    this.modalPause.classList.toggle('hidden', state !== GAME_STATES.PAUSED);
    this.modalEndgame.classList.toggle('hidden', state !== GAME_STATES.VICTORY && state !== GAME_STATES.DEFEAT);

    const showHud =
      state === GAME_STATES.PLAYING ||
      state === GAME_STATES.CHEST_MODAL ||
      state === GAME_STATES.BLESSING_MODAL ||
      state === GAME_STATES.ALTAR_MODAL ||
      state === GAME_STATES.PAUSED;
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

    // Endgame Mode Switcher & Torment I–V (Unlocked upon Ascending at least 1 God!)
    const endgameUnlocked = save.hasAnyAscendedGod();
    const activeMode = endgameUnlocked ? (save.data.runMode || RUN_MODES.CAMPAIGN) : RUN_MODES.CAMPAIGN;
    const tormentLv = endgameUnlocked ? (save.data.tormentLevel || 0) : 0;
    const tDef = TORMENT_LEVELS[tormentLv] || TORMENT_LEVELS[0];

    const btnCamp = document.getElementById('mode-campaign');
    const btnTower = document.getElementById('mode-tower');
    btnCamp.classList.toggle('active', activeMode === RUN_MODES.CAMPAIGN);
    btnTower.classList.toggle('active', activeMode === RUN_MODES.TOWER);
    btnTower.classList.toggle('locked', !endgameUnlocked);
    btnTower.textContent = endgameUnlocked ? '🗼 Torre Infinita' : '🔒 Torre Infinita';
    btnTower.title = endgameUnlocked
      ? `Torre Infinita · Récord: Piso ${save.data.stats.bestTowerFloor || 0}`
      : 'Se desbloquea al Ascender un Dios (Forma Suprema 👑)';

    const tormentWrap = document.getElementById('torment-wrap');
    tormentWrap.classList.toggle('hidden', !endgameUnlocked);
    tormentWrap.classList.toggle('active-torment', tormentLv > 0);
    document.getElementById('torment-display').textContent = tormentLv > 0 ? `🔥 T-${tDef.roman}` : '🔥 T-0';
    tormentWrap.title = `${tDef.name}: ${tDef.shortDesc}`;
    document.getElementById('btn-torment-dec').disabled = tormentLv <= 0;
    document.getElementById('btn-torment-inc').disabled = tormentLv >= TORMENT_LEVELS.length - 1;

    // Meta pill above Launch CTA (shows Tier 4 Crucible status, Torment mutator & Tower record cleanly)
    const metaEl = document.getElementById('sanctuary-endgame-meta');
    const tier4Unlocked = save.isTier4Unlocked();
    const metaParts = [];
    if (tier4Unlocked) {
      metaParts.push('⚗️ Bioma Tier 4 Activo');
    }
    if (endgameUnlocked && activeMode === RUN_MODES.TOWER) {
      metaParts.push(`🗼 Récord: Piso ${save.data.stats.bestTowerFloor || 0}`);
    }
    if (endgameUnlocked && tormentLv > 0) {
      metaParts.push(`🔥 Tormento ${tDef.roman} · ${tDef.name} (${tDef.shortDesc})`);
    }
    if (metaParts.length > 0) {
      metaEl.textContent = metaParts.join(' · ');
      metaEl.classList.remove('hidden');
    } else {
      metaEl.classList.add('hidden');
    }

    const isSelectedUnlocked = save.isGodUnlocked(selectedId);

    // Dynamic Launch CTA text & locked state
    const launchBtn = document.getElementById('btn-start-run');
    const launchLabel = document.getElementById('btn-start-run-label');
    const tSuffix = tormentLv > 0 ? ` · T-${tDef.roman}` : '';
    if (!isSelectedUnlocked) {
      launchBtn.disabled = true;
      launchBtn.classList.add('locked-cta');
      launchLabel.textContent = '🔒 VENCE EL CRISOL (TIER 4)';
    } else {
      launchBtn.disabled = false;
      launchBtn.classList.remove('locked-cta');
      launchLabel.textContent =
        activeMode === RUN_MODES.TOWER ? `🗼 ASCENDER TORRE${tSuffix}` : `⚔ INICIAR INCURSIÓN${tSuffix}`;
    }

    // Build God compact horizontal pill tabs (colored dot + uppercase name + lock/Lv chip)
    const rosterEl = document.getElementById('god-roster-list');
    rosterEl.innerHTML = '';
    for (const id of GOD_IDS) {
      const god = GODS_DATA[id];
      const prog = save.getGodProgress(id);
      const unlocked = save.isGodUnlocked(id);
      const btn = document.createElement('button');
      btn.className = `god-tab-btn ${id === selectedId ? 'selected' : ''} ${unlocked ? '' : 'locked-god'}`;
      btn.setAttribute('role', 'tab');
      btn.setAttribute('aria-selected', id === selectedId ? 'true' : 'false');
      const badgeMark = prog.ascended ? '👑' : prog.weaponUpgraded ? '★' : '';
      btn.innerHTML = `
        <span class="god-tab-dot" style="background:${god.accentColor}"></span>
        <span class="god-tab-name">${unlocked ? god.name : `🔒 ${god.name}`}</span>
        ${unlocked && (prog.level > 1 || prog.weaponUpgraded || prog.ascended) ? `<span class="god-tab-lv">N${prog.level}${badgeMark}</span>` : ''}
      `;
      btn.addEventListener('click', () => {
        this.game.sound.playUiClick();
        save.setSelectedGod(id);
        this.game.sanctuary.setGod(id, prog.weaponUpgraded, prog.ascended, prog.level);
        this.renderSanctuary();
      });
      rosterEl.appendChild(btn);
    }

    // Selected God details
    const prog = save.getGodProgress(selectedId);
    const cfg = getGodStatsAtLevel(selectedId, prog.level, prog.ascended);
    const st = cfg.stats;
    const starterW = getStarterWeapon(selectedId, prog.weaponUpgraded);

    document.getElementById('stage-god-name').textContent = isSelectedUnlocked ? cfg.name : `🔒 ${cfg.name}`;
    document.getElementById('stage-god-role').textContent = isSelectedUnlocked
      ? cfg.role
      : `${cfg.role} · Bloqueado (Bioma Tier 4)`;
    const lvEl = document.getElementById('stage-god-level');
    lvEl.textContent = !isSelectedUnlocked ? '🔒' : prog.ascended ? '5 👑' : `${prog.level} / 5`;
    lvEl.parentElement.classList.toggle('ascended', isSelectedUnlocked && prog.ascended);

    // Crisp horizontal stat bars (Mint base -> Radiant Gold when Ascended!)
    const statsEl = document.getElementById('inspector-stats');
    const statRows = [
      { label: 'Vida', val: `${st.hp} hits`, pct: (st.hp / 11) * 100 },
      { label: 'Escudo', val: `${st.shield} hits`, pct: (st.shield / 10) * 100 },
      { label: 'Maná', val: `${st.mana}`, pct: (st.mana / 335) * 100 },
      { label: 'Velocidad', val: `${st.speed.toFixed(1)} m/s`, pct: (st.speed / 10.5) * 100 },
      { label: 'Crítico', val: `${Math.round((starterW.critChance + st.critBonus) * 100)}%`, pct: ((starterW.critChance + st.critBonus) / 0.72) * 100 },
    ];
    const barCls = prog.ascended ? 'stat-bar-fill ascended' : 'stat-bar-fill';
    statsEl.innerHTML = statRows
      .map(
        (r) => `
      <div class="stat-row">
        <span class="stat-row-label">${r.label}</span>
        <div class="stat-bar-track"><div class="${barCls}" style="width:${Math.min(100, r.pct)}%"></div></div>
        <span class="stat-row-val">${r.val}</span>
      </div>
    `
      )
      .join('');

    // Progression Strip vs Secret God Lock Checklist
    const lockPanel = document.getElementById('god-lock-panel');
    const lockList = document.getElementById('god-lock-checklist');
    const milestonesEl = document.getElementById('prog-milestones');
    const progActionsEl = document.querySelector('.prog-actions');
    const btnUp = document.getElementById('btn-upgrade-god');
    const btnForge = document.getElementById('btn-upgrade-weapon');
    const btnAsc = document.getElementById('btn-ascend-god');
    const ascText = document.getElementById('ascend-god-text');
    const ascCost = document.getElementById('ascend-god-cost');
    const ascDesc = document.getElementById('ascend-god-desc');
    const ascTitle = cfg.ascension?.title || 'Forma Suprema';

    if (!isSelectedUnlocked) {
      document.getElementById('prog-tier-tag').textContent = '🔒 Bloqueado';
      milestonesEl.classList.add('hidden');
      if (progActionsEl) progActionsEl.classList.add('hidden');
      btnUp.disabled = true;
      btnForge.disabled = true;
      btnAsc.classList.add('hidden');
      btnAsc.disabled = true;
      ascDesc.classList.add('hidden');

      if (lockPanel && lockList) {
        const pr = save.data.progression || {};
        const steps = [
          { done: Boolean(pr.normalCleared), label: 'Completa la Incursión en modo Normal (3-3)' },
          { done: Boolean(pr.hardCleared), label: 'Completa la Incursión en modo Difícil (3-3)' },
          {
            done: Boolean(pr.tier4Cleared),
            label: tier4Unlocked
              ? 'Cruza la Grieta del Crisol tras 3-3 y vence a Prisma-Alchemos (4-3)'
              : 'Desbloquea el portal Tier 4 y vence a Prisma-Alchemos (4-3)',
          },
        ];
        lockList.innerHTML = steps
          .map(
            (s) =>
              `<li class="lock-req-item ${s.done ? 'done' : ''}"><span class="lock-req-icon">${s.done ? '✓' : '○'}</span><span>${s.label}</span></li>`
          )
          .join('');
        lockPanel.classList.remove('hidden');
      }
    } else {
      milestonesEl.classList.remove('hidden');
      if (progActionsEl) progActionsEl.classList.remove('hidden');
      if (lockPanel) lockPanel.classList.add('hidden');

      // Progression Milestones (Lv 1-5 + Supreme Form)
      document.getElementById('prog-tier-tag').textContent = prog.ascended
        ? `👑 ${cfg.ascension.title}`
        : prog.weaponUpgraded
        ? 'Nv.5 + Arma Forjada ★'
        : prog.level >= 4
        ? `Nv.${prog.level} · Habilidad Mejorada`
        : `Nivel ${prog.level}`;

      const pips = [
        { lbl: 'Nv.1', reached: prog.level >= 1, cls: '' },
        { lbl: 'Nv.2', reached: prog.level >= 2, cls: '' },
        { lbl: 'Nv.3', reached: prog.level >= 3, cls: '' },
        { lbl: 'Nv.4+', reached: prog.level >= 4, cls: 'special' },
        { lbl: 'Nv.5', reached: prog.level >= 5, cls: 'special' },
        { lbl: '👑 Sup.', reached: prog.ascended, cls: 'supreme' },
      ];
      milestonesEl.innerHTML = pips
        .map((p) => `<div class="milestone-pip ${p.cls} ${p.reached ? 'reached' : ''}">${p.lbl}</div>`)
        .join('');

      // Upgrade God Button
      const nextCost = save.getNextLevelCost(selectedId);
      if (nextCost === null) {
        btnUp.disabled = true;
        document.getElementById('upgrade-god-text').textContent = 'Nivel Máximo';
        document.getElementById('upgrade-god-cost').textContent = 'MÁX';
      } else {
        btnUp.disabled = !save.canUpgradeGod(selectedId);
        const nextLv = prog.level + 1;
        const hint = nextLv === 4 ? ' (Hab+)' : nextLv === 5 ? ' (Forja)' : '';
        document.getElementById('upgrade-god-text').textContent = `Subir Nv.${nextLv}${hint}`;
        document.getElementById('upgrade-god-cost').textContent = `◈ ${nextCost}`;
      }

      // Level 5 Additional Weapon Forge Button
      if (prog.weaponUpgraded) {
        btnForge.disabled = true;
        document.getElementById('upgrade-weapon-text').textContent = '★ Arma Forjada';
        document.getElementById('upgrade-weapon-cost').textContent = 'ACTIVA';
      } else if (prog.level < 5) {
        btnForge.disabled = true;
        document.getElementById('upgrade-weapon-text').textContent = 'Forjar Nv.5';
        document.getElementById('upgrade-weapon-cost').textContent = `◈ ${UPGRADE_COSTS.WEAPON_FORGE}`;
      } else {
        btnForge.disabled = !save.canForgeWeapon(selectedId);
        document.getElementById('upgrade-weapon-text').textContent = '★ Forjar Arma';
        document.getElementById('upgrade-weapon-cost').textContent = `◈ ${UPGRADE_COSTS.WEAPON_FORGE}`;
      }

      // Supreme God Ascension Button (Strictly requires Lv.5 Forged Weapon!)
      if (prog.level < 5) {
        btnAsc.classList.add('hidden');
        ascDesc.classList.add('hidden');
      } else if (!prog.weaponUpgraded) {
        btnAsc.classList.remove('hidden', 'ascended-active');
        btnAsc.classList.add('locked');
        btnAsc.disabled = true;
        ascText.textContent = '🔒 Forma Suprema (Requiere Arma Nv.5)';
        ascCost.textContent = `◈ ${UPGRADE_COSTS.GOD_ASCENSION}`;
        ascDesc.classList.remove('hidden');
        ascDesc.textContent = 'Forja el Arma Nv.5 para desbloquear la Forma Suprema del dios, sus estadísticas extra y efectos mejorados.';
      } else if (!prog.ascended) {
        btnAsc.classList.remove('hidden', 'locked', 'ascended-active');
        btnAsc.disabled = !save.canAscendGod(selectedId);
        ascText.textContent = `✦ Ascender: ${ascTitle}`;
        ascCost.textContent = `◈ ${UPGRADE_COSTS.GOD_ASCENSION}`;
        ascDesc.classList.remove('hidden');
        ascDesc.textContent = cfg.ascension.desc;
      } else {
        btnAsc.classList.remove('hidden', 'locked');
        btnAsc.classList.add('ascended-active');
        btnAsc.disabled = true;
        ascText.textContent = `👑 Suprema: ${ascTitle}`;
        ascCost.textContent = 'ACTIVA';
        ascDesc.classList.remove('hidden');
        ascDesc.textContent = `✓ ${cfg.ascension.desc}`;
      }
    }

    // Kit Descriptions
    const wDelay = (1 / Math.max(0.1, starterW.fireRate)).toFixed(2);
    const wManaLabel = starterW.manaCost === 0 ? 'Gratis' : `${starterW.manaCost} ✦`;
    document.getElementById('kit-weapon-name').textContent = `${starterW.name} (${wManaLabel} · ${wDelay}s)`;
    document.getElementById('kit-weapon-desc').textContent = starterW.specialEffect;
    document.getElementById('kit-weapon-lv5').textContent = prog.ascended
      ? `👑 Arma Forjada Nv.5 (${starterW.manaCost} ✦ · ${wDelay}s) + aspecto supremo dorado.`
      : prog.weaponUpgraded
      ? `✓ Mejora Nv.5 activa (${starterW.manaCost} ✦ · ${wDelay}s). A 0 maná: golpe 👊 gratis.`
      : cfg.weaponLv5Desc;

    document.getElementById('kit-ability-name').textContent = `${cfg.ability.name} (${cfg.ability.manaCost} ✦ · ${st.abilityCd.toFixed(1)}s)`;
    document.getElementById('kit-ability-desc').textContent = cfg.ability.desc;
    document.getElementById('kit-ability-lv4').textContent = prog.ascended
      ? cfg.ascension?.abilitySummary || `👑 Habilidad Suprema potenciada (+daño/área y aspecto divino).`
      : prog.level >= 4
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
        : source.sourceType === 'shop'
        ? '✦ MERCADER DEL OLIMPO ✦'
        : source.sourceType === 'altar'
        ? '♦ OFRENDA DEL ALTAR DE RIESGO ♦'
        : source.sourceType === 'challenge'
        ? '⚔ DESAFÍO DE SANGRE ⚔'
        : source.isBossChest
        ? '✦ COFRE DE JEFE · ARMA GARANTIZADA ✦'
        : '✦ COFRE DEL PANTEÓN ✦';
    document.getElementById('chest-modal-title').textContent =
      source.sourceType === 'ground'
        ? 'INSPECCIONAR ARMA'
        : source.sourceType === 'shop'
        ? 'ARMA ADQUIRIDA'
        : source.sourceType === 'altar'
        ? 'RECOMPENSA DEL ALTAR'
        : source.sourceType === 'challenge'
        ? 'BOTÍN DE LA ARENA'
        : 'ARMA DIVINA ENCONTRADA';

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

    const critBonus = player.getCritBonus ? player.getCritBonus() : player.godConfig.stats.critBonus;
    const fmtDelta = (val, ref, invert = false) => {
      const diff = val - ref;
      if (Math.abs(diff) < 0.01) return '';
      const good = invert ? diff < 0 : diff > 0;
      const arrow = diff > 0 ? '▲' : '▼';
      return ` <span class="${good ? 'delta-up' : 'delta-down'}">${arrow}</span>`;
    };

    const fDelay = (1 / Math.max(0.1, found.fireRate)).toFixed(2);
    const cDelay = (1 / Math.max(0.1, current.fireRate)).toFixed(2);
    const fPellets = found.pellets && found.pellets > 1 ? found.pellets : 1;
    const cPellets = current.pellets && current.pellets > 1 ? current.pellets : 1;
    const fDmgLabel = fPellets > 1 ? `${found.damage}×${fPellets}` : `${found.damage}`;
    const cDmgLabel = cPellets > 1 ? `${current.damage}×${cPellets}` : `${current.damage}`;

    document.getElementById('chest-found-stats').innerHTML = `
      <div class="wstat-row"><span>Daño</span><strong>${fDmgLabel}${fmtDelta(found.damage * fPellets, current.damage * cPellets)}</strong></div>
      <div class="wstat-row"><span>Cadencia</span><strong>${found.fireRate.toFixed(2)}/s (${fDelay}s)${fmtDelta(found.fireRate, current.fireRate)}</strong></div>
      <div class="wstat-row"><span>Coste Maná</span><strong>${found.manaCost === 0 ? '0 (Gratis)' : `${found.manaCost} ✦`}${fmtDelta(found.manaCost, current.manaCost, true)}</strong></div>
      <div class="wstat-row"><span>Prob. Crítico</span><strong>${Math.round((found.critChance + critBonus) * 100)}%${fmtDelta(found.critChance, current.critChance)}</strong></div>
      <div class="wstat-row"><span>Alcance</span><strong>${found.range.toFixed(1)}m</strong></div>
    `;

    document.getElementById('chest-curr-stats').innerHTML = `
      <div class="wstat-row"><span>Daño</span><strong>${cDmgLabel}</strong></div>
      <div class="wstat-row"><span>Cadencia</span><strong>${current.fireRate.toFixed(2)}/s (${cDelay}s)</strong></div>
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
    // If declining a weapon that came from a chest, merchant purchase, Blood Challenge, or Risk Altar, leave it on the floor!
    if (this.activeWeaponSource && this.activeWeaponSource.sourceType !== 'ground') {
      const { weapon } = this.activeWeaponSource;
      const p = this.game.player;
      this.game.dungeon.spawnGroundWeapon(weapon, p.x, p.z);
      this.game.spawnFloatingText(p.x, 1.8, p.z, `${weapon.name} en el suelo`, 'info');
    }
    this.activeWeaponSource = null;
    this.game.setState(GAME_STATES.PLAYING);
  }

  // ==================== DIVINE BLESSING SELECTION (1 OF 3) ====================
  openBlessingModal(title, choices, onClaimed = null) {
    this.activeBlessingChoices = choices || [];
    this.activeBlessingCallback = onClaimed || null;

    document.getElementById('blessing-modal-eyebrow').textContent = `✦ ${title} ✦`;
    const grid = document.getElementById('blessing-choices-grid');
    grid.innerHTML = '';

    this.activeBlessingChoices.forEach((b, idx) => {
      const rInfo = RARITY_INFO[b.rarity] || RARITY_INFO.common;
      const card = document.createElement('button');
      card.className = `blessing-card rarity-border-${b.rarity}`;
      card.dataset.blessingId = b.id;
      card.innerHTML = `
        <div class="blessing-card-top">
          <span class="blessing-key-badge">${idx + 1}</span>
          <span class="rarity-pill rarity-${b.rarity}">${rInfo.label}</span>
        </div>
        <div class="blessing-icon-badge" style="background:${b.accentColor}">${b.icon}</div>
        <h3 class="blessing-card-name">${b.name}</h3>
        <div class="blessing-card-short">${b.shortDesc}</div>
        <p class="blessing-card-desc">${b.desc}</p>
        <span class="blessing-pick-cta">ELEGIR</span>
      `;
      card.addEventListener('click', () => this._selectBlessingIndex(idx));
      grid.appendChild(card);
    });

    this.game.setState(GAME_STATES.BLESSING_MODAL);
  }

  _selectBlessingIndex(idx) {
    const def = this.activeBlessingChoices[idx];
    if (!def) return;
    const cb = this.activeBlessingCallback;
    this.activeBlessingChoices = [];
    this.activeBlessingCallback = null;
    this.game.claimBlessing(def, cb);
  }

  // ==================== RISK ALTAR MODAL (ALTAR DE RIESGO — PACTO PERMANENTE) ====================
  openAltarModal() {
    const canBlood = this.game.player.maxHp > 1;
    const btnBlood = document.getElementById('btn-altar-blood');
    const warnEl = document.getElementById('altar-blood-warn');
    btnBlood.disabled = !canBlood;
    warnEl.classList.toggle('hidden', canBlood);
    this.game.setState(GAME_STATES.ALTAR_MODAL);
  }

  closeAltarModal() {
    this.game.setState(GAME_STATES.PLAYING);
  }

  // ==================== VICTORY / DEFEAT SUMMARY ====================
  showEndgame({
    victory,
    tier4Victory = false,
    enteredTier4 = false,
    newlyUnlockedTier4 = false,
    newlyUnlockedAlchemion = false,
    runMode = RUN_MODES.CAMPAIGN,
    towerFloor = 1,
    newTowerRecord = false,
    tormentLevel = 0,
    blessingsCount = 0,
    godName,
    biomeReached,
    roomsCleared,
    enemiesSlain,
    bossesDefeated,
    durationSec,
    essenceEarned,
    essenceBreakdown = null,
  }) {
    const isTower = runMode === RUN_MODES.TOWER;
    const tDef = TORMENT_LEVELS[tormentLevel] || TORMENT_LEVELS[0];
    const tTag = tormentLevel > 0 ? ` · TORMENTO ${tDef.roman}` : '';

    const badge = document.getElementById('endgame-badge');
    if (isTower) {
      badge.textContent = newTowerRecord
        ? `🗼 NUEVO RÉCORD · PISO ${towerFloor}${tTag}`
        : `🗼 TORRE INFINITA · PISO ${towerFloor}${tTag}`;
      badge.className = `endgame-badge ${newTowerRecord ? 'victory' : 'defeat'}`;
    } else if (tier4Victory) {
      badge.textContent = `👑 VICTORIA SUPREMA DEL CRISOL${tTag}`;
      badge.className = 'endgame-badge victory tier4-supreme';
    } else {
      badge.textContent = victory
        ? `VICTORIA DIVINA${tTag}`
        : enteredTier4
        ? `DERROTA EN EL CRISOL TIER 4${tTag}`
        : `DERROTA EN LA INCURSIÓN${tTag}`;
      badge.className = `endgame-badge ${victory ? 'victory' : 'defeat'}`;
    }

    document.getElementById('endgame-title').textContent = isTower
      ? `${godName} ALCANZÓ EL PISO ${towerFloor}`
      : tier4Victory
      ? `¡${godName} DOMINÓ EL CRISOL FRACTURADO!`
      : victory
      ? `¡${godName} HA ASCENDIDO!`
      : `${godName} HA CAÍDO`;

    document.getElementById('endgame-subtitle').textContent = isTower
      ? `Tu récord en la Torre Infinita es el Piso ${this.game.save.data.stats.bestTowerFloor || towerFloor}.`
      : tier4Victory
      ? 'Sobreviviste a las 4 Runas Inestables, a los Minijefes y derrotaste a Prisma-Alchemos.'
      : victory
      ? 'Has purgado los 3 Reinos Míticos y vencido a todos los Titanes.'
      : enteredTier4
      ? `Arriesgaste tu victoria en ${biomeReached}. Conservas toda tu Esencia acumulada para el Santuario.`
      : `Alcanzaste ${biomeReached}. Usa tu Esencia Divina en el Santuario para ascender.`;

    const unlockBanner = document.getElementById('endgame-unlock-banner');
    if (unlockBanner) {
      const unlockMsgs = [];
      if (newlyUnlockedAlchemion) {
        unlockMsgs.push('⚗️ <strong>¡NUEVO DIOS DESBLOQUEADO: ALCHEMION!</strong> — Ya puedes seleccionarlo y mejorarlo en el Santuario.');
      }
      if (newlyUnlockedTier4) {
        unlockMsgs.push('🌀 <strong>¡BIOMA SECRETO TIER 4 DESBLOQUEADO!</strong> — La Grieta del Crisol se abre tras 3-3 y en la Torre Infinita.');
      }
      if (unlockMsgs.length > 0) {
        unlockBanner.innerHTML = unlockMsgs.join('<br />');
        unlockBanner.classList.remove('hidden');
      } else {
        unlockBanner.innerHTML = '';
        unlockBanner.classList.add('hidden');
      }
    }

    const mins = Math.floor(durationSec / 60);
    const secs = Math.floor(durationSec % 60).toString().padStart(2, '0');
    const bossLabel = isTower ? `${bossesDefeated}` : enteredTier4 ? `${bossesDefeated} / 6` : `${bossesDefeated} / 3`;

    document.getElementById('endgame-stats').innerHTML = `
      <div class="end-stat"><span>${isTower ? 'Piso Alcanzado' : 'Salas Completadas'}</span><strong>${isTower ? `Piso ${towerFloor}` : roomsCleared}</strong></div>
      <div class="end-stat"><span>Enemigos Derrotados</span><strong>${enemiesSlain}</strong></div>
      <div class="end-stat"><span>Jefes Vencidos</span><strong>${bossLabel}</strong></div>
      <div class="end-stat"><span>Bendiciones · Tiempo</span><strong>✦${blessingsCount} · ${mins}:${secs}</strong></div>
    `;

    const breakdownEl = document.getElementById('endgame-essence-breakdown');
    if (breakdownEl && essenceBreakdown) {
      const b = essenceBreakdown;
      const rows = [
        { label: `Enemigos derrotados (${b.enemiesSlain} × 2)`, val: `+${b.enemiesPts} ◈` },
        { label: `Salas de combate / portal (${b.combatRoomsCleared} × 12)`, val: `+${b.combatPts} ◈` },
      ];
      if (b.challengeRoomsCleared > 0) {
        rows.push({
          label: `Desafíos de Sangre (${b.challengeRoomsCleared} × 28)`,
          val: `+${b.challengePts} ◈`,
        });
      }
      if (b.eliteRoomsCleared > 0) {
        rows.push({
          label: `Cámaras de Élites (${b.eliteRoomsCleared} × 24)`,
          val: `+${b.elitePts} ◈`,
        });
      }
      if (b.bossesDefeated > 0) {
        rows.push({
          label: `Jefes y Minijefes (${b.bossesDefeated} × 75)`,
          val: `+${b.bossPts} ◈`,
        });
      }
      if (b.modeBonusPts > 0 && b.modeBonusLabel) {
        rows.push({
          label: b.modeBonusLabel,
          val: `+${b.modeBonusPts} ◈`,
        });
      }
      if (b.tier4BonusPts > 0) {
        rows.push({
          label: '⚗️ Bono Bioma Tier 4 (El Crisol Fracturado)',
          val: `+${b.tier4BonusPts} ◈`,
        });
      }

      let html = rows
        .map(
          (r) => `<div class="essence-row"><span>${r.label}</span><strong>${r.val}</strong></div>`
        )
        .join('');
      if (b.totalMult > 1.005) {
        html += `<div class="essence-row essence-mult-row"><span>Multiplicador (Dif. / Tormento / Bendición)</span><strong>×${b.totalMult.toFixed(2)}</strong></div>`;
      }
      breakdownEl.innerHTML = html;
      breakdownEl.classList.remove('hidden');
    } else if (breakdownEl) {
      breakdownEl.innerHTML = '';
      breakdownEl.classList.add('hidden');
    }

    document.getElementById('endgame-essence').textContent = `+${Math.floor(essenceEarned)} ◈`;

    this.game.setState(victory ? GAME_STATES.VICTORY : GAME_STATES.DEFEAT);
  }
}
