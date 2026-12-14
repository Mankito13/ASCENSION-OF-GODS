// Screen & Modal UI Controller: Title, Sanctuary (God Selection + Lv1-5 + Lv5 Forge),
// Chest Weapon Comparison Modal, Pause Menu, and Victory/Defeat Run Summary.

import { GODS_DATA, GOD_IDS, getGodStatsAtLevel } from '../data/gods.js';
import {
  PETS_DATA,
  PET_IDS,
  PET_UNLOCK_COST,
  PET_MAX_LEVEL,
  PET_TREE_AWAKEN_COST,
  getPetStatsAtLevel,
} from '../data/pets.js';
import {
  getStarterWeapon,
  WEAPON_TYPE_INFO,
  WEAPON_TYPE_ORDER,
  ALL_CODEX_WEAPONS,
  sortWeaponsForCodex,
} from '../data/weapons.js';
import {
  GAME_STATES,
  RARITY_INFO,
  UPGRADE_COSTS,
  RUN_MODES,
  TORMENT_LEVELS,
  PRAYER_STATUE_CONFIG,
} from '../core/constants.js';
import { LOBBY_GOD_SPOTS, MERCHANT_LOBBY_QUOTES } from '../world/lobby.js';
import { WeaponThumbnailCache } from './weaponThumbnails.js';
import {
  AD_PLACEMENTS,
  DAILY_CHEST_ESSENCE,
  OFFLINE_REVIVE_ESSENCE_COST,
} from '../services/adService.js';
import {
  STORE_FEATURED_PRODUCTS,
  STORE_ESSENCE_PACKS,
  getGodDirectProduct,
  getAllGodDirectProducts,
} from '../services/storeService.js';

export class ScreenManager {
  constructor(game) {
    this.game = game;

    this.screenTitle = document.getElementById('screen-title');
    this.screenSanctuary = document.getElementById('screen-sanctuary');
    this.screenLobby = document.getElementById('screen-lobby');
    this.modalChest = document.getElementById('modal-chest');
    this.modalBlessing = document.getElementById('modal-blessing');
    this.modalAltar = document.getElementById('modal-altar');
    this.modalPause = document.getElementById('modal-pause');
    this.modalEndgame = document.getElementById('modal-endgame');

    // Pantheon Lobby Modals
    this.modalForger = document.getElementById('modal-forger');
    this.modalPrayer = document.getElementById('modal-prayer');
    this.modalDifficulty = document.getElementById('modal-difficulty');
    this.modalChronicles = document.getElementById('modal-chronicles');
    this.modalMerchantLobby = document.getElementById('modal-merchant-lobby');
    this.modalPetGarden = document.getElementById('modal-pet-garden');
    this.modalPetTree = document.getElementById('modal-pet-tree');
    this.modalWeaponCodex = document.getElementById('modal-weapon-codex');

    // Phase 2 Platform, Store, Cloud & Rewarded Ad Modals
    this.modalStore = document.getElementById('modal-store');
    this.modalAccount = document.getElementById('modal-account');
    this.modalRevive = document.getElementById('modal-revive');
    this.modalAdSimulator = document.getElementById('modal-ad-simulator');
    this.modalCloudConflict = document.getElementById('modal-cloud-conflict');

    this.activeLobbyModal = null;
    this.selectedPetTabId = PET_IDS[0];
    this.selectedCodexCategory = WEAPON_TYPE_ORDER[0] || 'melee_cone';
    this.activeStoreTab = 'featured';
    this.accountAuthMode = 'link'; // 'link' | 'signin'
    this._storeToastTimer = null;
    this._accountToastTimer = null;
    this._adSimCancelFn = null;
    this.weaponThumbs = null;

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

    // Title Screen -> Enters Playable 3D Pantheon Lobby!
    document.getElementById('btn-play-title').addEventListener('click', () => {
      this.game.sound.ensureContext();
      this.game.sound.startMusic();
      this.game.sound.playUiClick();
      this.game.enterLobby();
    });

    document.getElementById('btn-title-settings')?.addEventListener('click', () => {
      this.game.sound.playUiClick();
      this.game.openSettingsOverlay();
    });
    document.getElementById('btn-title-mute').addEventListener('click', () => {
      this.game.toggleMute();
    });

    // TEMPORARY TEST BUTTON: 2-step confirmation to reset saved progress (Title + Pause)
    this._bindResetSaveButton('btn-title-reset-save');
    this._bindResetSaveButton('btn-pause-reset-save');

    // Pantheon Lobby Header & Panel Events
    document.getElementById('btn-lobby-back').addEventListener('click', () => {
      this.game.sound.playUiClick();
      this.game.enterTitle();
    });
    document.getElementById('btn-lobby-settings')?.addEventListener('click', () => {
      this.game.sound.playUiClick();
      this.game.openSettingsOverlay();
    });
    document.getElementById('btn-lobby-mute').addEventListener('click', () => {
      this.game.toggleMute();
    });
    document.getElementById('btn-lobby-my-god').addEventListener('click', () => {
      this.game.sound.playUiClick();
      this.game.inspectLobbyGod(this.game.player.godId);
    });
    document.getElementById('btn-lobby-overview').addEventListener('click', () => {
      this.game.sound.playUiClick();
      this.game.setLobbyOverviewMode();
    });
    document.getElementById('btn-lobby-panel-close').addEventListener('click', () => {
      this.game.sound.playUiClick();
      this.game.closeLobbyGodPanel();
    });
    document.getElementById('btn-lobby-upgrade-god').addEventListener('click', () => {
      const godId = this.game.lobbyInspectedGodId;
      if (godId && this.game.upgradeGodInLobby(godId)) {
        this.renderLobby();
      }
    });
    document.getElementById('btn-lobby-select-god').addEventListener('click', () => {
      const godId = this.game.lobbyInspectedGodId;
      if (!godId) return;
      if (!this.game.save.isGodUnlocked(godId)) {
        if (this.game.save.canUnlockGod(godId)) {
          this.game.unlockGodInLobby(godId);
        } else {
          this.game.sound.playTrapWarning();
        }
        return;
      }
      this.game.sound.playUpgrade();
      this.game.confirmLobbyGodSelection(godId);
    });
    document.getElementById('btn-sanctuary-unlock-god')?.addEventListener('click', () => {
      const godId = this.game.save.data.selectedGod;
      if (godId && this.game.save.canUnlockGod(godId)) {
        this.game.unlockGodInLobby(godId);
      } else {
        this.game.sound.playTrapWarning();
      }
    });

    // Lobby Station Modal 1: Supreme Forger
    document.getElementById('btn-forger-weapon').addEventListener('click', () => {
      this.game.triggerForgerEvolution('weapon');
    });
    document.getElementById('btn-forger-ascend').addEventListener('click', () => {
      this.game.triggerForgerEvolution('ascend');
    });
    document.getElementById('btn-forger-close').addEventListener('click', () => {
      this.game.sound.playUiClick();
      this.closeLobbyModal();
    });

    // Lobby Station Modal 2: Prayer Statue
    document.getElementById('btn-prayer-unlock').addEventListener('click', () => {
      this.game.unlockPrayerStatueInLobby();
    });
    document.getElementById('btn-prayer-upgrade').addEventListener('click', () => {
      this.game.upgradePrayerStatueInLobby();
    });
    document.getElementById('btn-prayer-cast').addEventListener('click', () => {
      this.game.triggerPrayerStatueCast();
    });
    document.getElementById('btn-prayer-close').addEventListener('click', () => {
      this.game.sound.playUiClick();
      this.closeLobbyModal();
    });

    // Lobby Station Modal 3: Difficulty & Torment Pedestal
    document.getElementById('btn-lobby-torment-dec').addEventListener('click', () => {
      const cur = this.game.save.data.tormentLevel || 0;
      if (cur > 0) {
        this.game.sound.playUiClick();
        this.game.setTormentLevel(cur - 1);
      }
    });
    document.getElementById('btn-lobby-torment-inc').addEventListener('click', () => {
      const cur = this.game.save.data.tormentLevel || 0;
      if (cur < TORMENT_LEVELS.length - 1) {
        this.game.sound.playUpgrade();
        this.game.setTormentLevel(cur + 1);
      }
    });
    document.getElementById('btn-diff-close').addEventListener('click', () => {
      this.game.sound.playUiClick();
      this.closeLobbyModal();
    });

    // Lobby Station Modal 4: Chronicles Board
    document.getElementById('btn-chronicles-close').addEventListener('click', () => {
      this.game.sound.playUiClick();
      this.closeLobbyModal();
    });

    // Lobby Station Modal 5: Merchant Counter
    document.getElementById('btn-merchant-next-tip').addEventListener('click', () => {
      this.game.sound.playUiClick();
      if (this.game.lobby?.merchantNpc) {
        this.game.lobby.merchantNpc.quoteIdx =
          (this.game.lobby.merchantNpc.quoteIdx + 1) % MERCHANT_LOBBY_QUOTES.length;
      }
      this.renderMerchantModal();
    });
    document.getElementById('btn-merchant-close').addEventListener('click', () => {
      this.game.sound.playUiClick();
      this.closeLobbyModal();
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

    // Difficulty toggles (Sanctuary + Lobby Difficulty Modal + Pause)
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
      this.game.enterLobby();
    });

    // Graphics Quality selector (Auto / Alto / Medio / Rendimiento)
    document.querySelectorAll('.gfx-mode-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        const gfx = btn.dataset.gfx;
        if (!gfx) return;
        this.game.sound.playUiClick();
        this.game.applyGraphicsQuality(gfx, true);
      });
    });

    // FPS Counter toggle
    document.getElementById('pause-fps-toggle')?.addEventListener('click', () => {
      this.game.sound.playUiClick();
      const next = !Boolean(this.game.save.data.settings.showFps);
      this.game.setShowFps(next, true);
    });

    // Control Mode selector (Auto / Táctil / PC) inside Pause modal
    const ctrlBtns = [
      document.getElementById('pause-ctrl-auto'),
      document.getElementById('pause-ctrl-touch'),
      document.getElementById('pause-ctrl-desktop'),
    ].filter(Boolean);
    for (const btn of ctrlBtns) {
      btn.addEventListener('click', () => {
        const mode = btn.dataset.ctrlMode;
        if (!mode) return;
        this.game.sound.playUiClick();
        this.game.input.setControlMode(mode);
        this.syncControlModeUI(mode, this.game.input.isTouchDevice);
      });
    }
    this.syncControlModeUI(this.game.input.controlMode, this.game.input.isTouchDevice);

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
      this.game.enterLobby();
    });

    // Pet Garden & Mystical Sacred Tree Modals
    document.getElementById('btn-pet-awaken')?.addEventListener('click', () => {
      this.game.awakenPetInLobby(this.selectedPetTabId);
    });
    document.getElementById('btn-pet-upgrade')?.addEventListener('click', () => {
      this.game.upgradePetInLobby(this.selectedPetTabId);
    });
    document.getElementById('btn-pet-equip')?.addEventListener('click', () => {
      const curr = this.game.save.getSelectedPet();
      const target = curr === this.selectedPetTabId ? null : this.selectedPetTabId;
      this.game.equipPetInLobby(target);
    });
    document.getElementById('btn-pet-garden-close')?.addEventListener('click', () => {
      this.game.sound.playUiClick();
      this.closeLobbyModal();
    });
    document.getElementById('btn-pet-tree-close')?.addEventListener('click', () => {
      this.game.sound.playUiClick();
      this.closeLobbyModal();
    });

    // Weapon Codex Modal (Shooting Gallery Armory Book)
    document.getElementById('btn-codex-close')?.addEventListener('click', () => {
      this.game.sound.playUiClick();
      this.closeWeaponCodexDetail();
      this.closeLobbyModal();
    });
    document.getElementById('btn-codex-detail-back')?.addEventListener('click', () => {
      this.game.sound.playUiClick();
      this.closeWeaponCodexDetail();
    });
    document.getElementById('codex-detail-overlay')?.addEventListener('click', (e) => {
      if (e.target.id === 'codex-detail-overlay') {
        this.game.sound.playUiClick();
        this.closeWeaponCodexDetail();
      }
    });

    // ==================== PHASE 2: STORE, ACCOUNT, CLOUD, ADS & REVIVE EVENTS ====================
    document.getElementById('btn-title-store')?.addEventListener('click', () => {
      this.game.sound.ensureContext();
      this.game.sound.playUiClick();
      this.game.openStoreOverlay('featured');
    });
    document.getElementById('btn-lobby-store')?.addEventListener('click', () => {
      this.game.sound.playUiClick();
      this.game.openStoreOverlay('featured');
    });
    document.getElementById('btn-title-account')?.addEventListener('click', () => {
      this.game.sound.ensureContext();
      this.game.sound.playUiClick();
      this.game.openAccountOverlay();
    });
    document.getElementById('btn-lobby-account')?.addEventListener('click', () => {
      this.game.sound.playUiClick();
      this.game.openAccountOverlay();
    });

    // Direct God Unlock CTA inside Lobby locked-god panel
    document.getElementById('btn-lobby-direct-buy-god')?.addEventListener('click', async () => {
      const gid = this.game.lobbyInspectedGodId;
      if (!gid) return;
      const prod = getGodDirectProduct(gid);
      if (!prod) return;
      const res = await this.game.purchaseStoreProduct(prod.id);
      if (!res.ok && res.error) {
        this.game.showAnnouncement(res.error, 2.4);
      }
    });

    // Store Modal Controls
    document.getElementById('btn-store-close')?.addEventListener('click', () => {
      this.game.sound.playUiClick();
      this.game.closeStoreOverlay();
    });
    document.getElementById('btn-store-daily-chest')?.addEventListener('click', () => {
      this.game.claimDailyEssenceChest();
    });
    document.querySelectorAll('.store-tab-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        const tab = btn.dataset.storeTab;
        if (!tab) return;
        this.game.sound.playUiClick();
        this.activeStoreTab = tab;
        this.renderStoreModal();
      });
    });
    const redeemPromo = () => {
      const inputEl = document.getElementById('store-promo-input');
      const raw = inputEl?.value || '';
      const res = this.game.store.redeemPromoCode(raw);
      if (!res.ok) {
        this.game.sound.playTrapWarning();
        this.showStoreToast(res.error || 'Código inválido.', true);
        return;
      }
      this.game.sound.playVictory();
      if (inputEl) inputEl.value = '';
      const parts = res.summary?.grantedParts?.join(' · ') || 'Recompensa aplicada';
      this.showStoreToast(`🎉 ¡${res.title}! ${parts}`, false);
      this.syncStoreBadge();
      this.renderStoreModal();
      if (this.game.state === GAME_STATES.LOBBY || this.game.state === GAME_STATES.LOBBY_MODAL) {
        this.renderLobby();
      }
    };
    document.getElementById('btn-store-redeem-promo')?.addEventListener('click', redeemPromo);
    document.getElementById('store-promo-input')?.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') {
        e.preventDefault();
        redeemPromo();
      }
    });
    document.getElementById('btn-store-sync-inbox')?.addEventListener('click', async () => {
      this.game.sound.playUiClick();
      const res = await this.game.cloud.syncNow({ silent: false });
      this.renderStoreModal();
      this.syncStoreBadge();
      this.showStoreToast(
        res.offline ? '📡 Sin conexión para consultar entregas de la Tienda Web.' : '📬 Buzón actualizado.',
        Boolean(res.offline)
      );
    });
    document.getElementById('btn-store-restore')?.addEventListener('click', async () => {
      this.game.sound.playUiClick();
      const res = await this.game.store.restorePurchases();
      if (!res.ok) {
        this.game.sound.playTrapWarning();
        this.showStoreToast(res.error || 'No se pudieron restaurar las compras.', true);
        return;
      }
      this.game.sound.playUpgrade();
      this.showStoreToast(res.message, false);
      this.syncStoreBadge();
      this.renderStoreModal();
      if (this.game.state === GAME_STATES.LOBBY || this.game.state === GAME_STATES.LOBBY_MODAL) {
        this.game.lobby?.syncAllGods(this.game.save, this.game.lobbyPhase === 'roaming' ? this.game.player.godId : null);
        this.renderLobby();
      }
    });

    // Account & Cloud Sync Modal Controls
    document.getElementById('btn-account-close')?.addEventListener('click', () => {
      this.game.sound.playUiClick();
      this.game.closeAccountOverlay();
    });
    document.getElementById('btn-account-copy-id')?.addEventListener('click', async () => {
      const pid = this.game.save.data.meta?.playerId || '';
      try {
        await navigator.clipboard?.writeText(pid);
      } catch {
        // Ignore clipboard permission restrictions in headless browsers
      }
      this.game.sound.playUiClick();
      this.showAccountToast(`📋 ID copiado: ${pid}`, false);
    });
    document.getElementById('btn-account-sync-now')?.addEventListener('click', async () => {
      this.game.sound.playUiClick();
      const res = await this.game.cloud.syncNow({ silent: false });
      this.renderAccountModal();
      if (res.offline) {
        this.showAccountToast('📡 Sin conexión. Tu progreso se sincronizará automáticamente al volver internet.', true);
      } else if (res.conflict) {
        this.showAccountToast('⚠️ Conflicto detectado: elige qué guardado conservar.', false);
      } else if (res.ok) {
        this.game.sound.playUpgrade();
        this.showAccountToast('☁️ ¡Progreso sincronizado con la nube!', false);
      } else {
        this.game.sound.playTrapWarning();
        this.showAccountToast(res.error || 'No se pudo sincronizar.', true);
      }
    });
    document.getElementById('btn-auth-mode-link')?.addEventListener('click', () => {
      this.game.sound.playUiClick();
      this.accountAuthMode = 'link';
      this.renderAccountModal();
    });
    document.getElementById('btn-auth-mode-signin')?.addEventListener('click', () => {
      this.game.sound.playUiClick();
      this.accountAuthMode = 'signin';
      this.renderAccountModal();
    });
    document.getElementById('btn-account-submit-auth')?.addEventListener('click', async () => {
      const email = document.getElementById('account-email-input')?.value || '';
      const pass = document.getElementById('account-pass-input')?.value || '';
      const res =
        this.accountAuthMode === 'link'
          ? await this.game.cloud.registerOrLinkEmail(email, pass)
          : await this.game.cloud.signInWithEmail(email, pass);
      if (!res.ok) {
        this.game.sound.playTrapWarning();
        this.showAccountToast(res.error || 'Error de autenticación.', true);
        return;
      }
      this.game.sound.playVictory();
      const passEl = document.getElementById('account-pass-input');
      if (passEl) passEl.value = '';
      this.showAccountToast(res.message || '☁️ Cuenta actualizada.', false);
      this.renderAccountModal();
      this.syncStoreBadge();
      if (this.game.state === GAME_STATES.LOBBY || this.game.state === GAME_STATES.LOBBY_MODAL) {
        this.renderLobby();
      }
    });
    document.getElementById('btn-account-play-games')?.addEventListener('click', async () => {
      this.game.sound.playUiClick();
      const res = await this.game.cloud.signInWithPlayGames();
      this.showAccountToast(res.error || res.message || 'Google Play Games', !res.ok && !res.info);
    });
    document.getElementById('btn-account-signout')?.addEventListener('click', () => {
      this.game.sound.playUiClick();
      const res = this.game.cloud.signOutToGuest();
      this.showAccountToast(res.message, false);
      this.renderAccountModal();
    });
    document.getElementById('btn-account-export')?.addEventListener('click', async () => {
      const code = this.game.save.exportBackupCode();
      const area = document.getElementById('account-backup-code');
      if (area) area.value = code;
      try {
        await navigator.clipboard?.writeText(code);
      } catch {
        // Ignore clipboard denial cleanly
      }
      this.game.sound.playUpgrade();
      this.showAccountToast('📤 Código de respaldo AOG2 generado y listo para copiar.', false);
    });
    document.getElementById('btn-account-import')?.addEventListener('click', () => {
      const area = document.getElementById('account-backup-code');
      const code = area?.value || '';
      const res = this.game.save.importBackupCode(code);
      if (!res.ok) {
        this.game.sound.playTrapWarning();
        this.showAccountToast(res.error || 'Código de respaldo inválido.', true);
        return;
      }
      this.game.sound.playVictory();
      this.showAccountToast('📥 ¡Progreso restaurado desde el código de respaldo!', false);
      this.syncStoreBadge();
      this.syncAccountBadges(this.game.cloud.getStatusSnapshot());
      this.renderAccountModal();
      if (this.game.state === GAME_STATES.LOBBY || this.game.state === GAME_STATES.LOBBY_MODAL) {
        this.game.lobby?.syncAllGods(this.game.save, this.game.lobbyPhase === 'roaming' ? this.game.player.godId : null);
        this.game.lobby?.syncPrayerStatue(this.game.save);
        this.renderLobby();
      }
    });

    // Cloud Conflict Resolution Modal
    const finishConflict = async (strategy) => {
      this.game.sound.playUpgrade();
      await this.game.cloud.resolveConflict(strategy);
      this.closeConflictModal();
      this.syncStoreBadge();
      this.syncAccountBadges(this.game.cloud.getStatusSnapshot());
      if (this.game.accountOverlayOpen) this.renderAccountModal();
      if (this.game.storeOverlayOpen) this.renderStoreModal();
      if (this.game.state === GAME_STATES.LOBBY || this.game.state === GAME_STATES.LOBBY_MODAL) {
        this.game.lobby?.syncAllGods(this.game.save, this.game.lobbyPhase === 'roaming' ? this.game.player.godId : null);
        this.game.lobby?.syncPrayerStatue(this.game.save);
        this.renderLobby();
      } else if (this.game.state === GAME_STATES.SANCTUARY) {
        this.renderSanctuary();
      }
    };
    document.getElementById('btn-conflict-use-local')?.addEventListener('click', () => finishConflict('local'));
    document.getElementById('btn-conflict-use-cloud')?.addEventListener('click', () => finishConflict('cloud'));

    // Second Chance Revive Modal
    document.getElementById('btn-revive-ad')?.addEventListener('click', () => {
      this.game.executeSecondChanceRevive(false);
    });
    document.getElementById('btn-revive-essence')?.addEventListener('click', () => {
      this.game.executeSecondChanceRevive(true);
    });
    document.getElementById('btn-revive-decline')?.addEventListener('click', () => {
      this.game.sound.playUiClick();
      this.game.declineReviveAndFinish();
    });

    // Endgame +50% Essence Rewarded Ad CTA
    document.getElementById('btn-endgame-ad-bonus')?.addEventListener('click', () => {
      this.game.claimEndgameEssenceBonus();
    });

    // Prayer Statue Extra Prayer Rewarded Ad CTA
    document.getElementById('btn-prayer-extra-ad')?.addEventListener('click', () => {
      this.game.triggerExtraPrayerViaAd();
    });

    // Dev Ad Simulator Cancel Button
    document.getElementById('btn-ad-sim-cancel')?.addEventListener('click', () => {
      if (this._adSimCancelFn) this._adSimCancelFn();
    });
  }

  // TEMPORARY TEST HELPER: 2-step confirmation before wiping localStorage save
  _bindResetSaveButton(elId) {
    const btn = document.getElementById(elId);
    if (!btn) return;
    const defaultText = '🔄 Reiniciar Partida';
    let armed = false;
    let revertTimer = null;

    const disarm = () => {
      armed = false;
      btn.textContent = defaultText;
      btn.classList.remove('confirming');
      if (revertTimer) {
        clearTimeout(revertTimer);
        revertTimer = null;
      }
    };

    btn.addEventListener('click', () => {
      this.game.sound.ensureContext();
      if (!armed) {
        armed = true;
        btn.textContent = '⚠️ ¿Seguro? Pulsa otra vez';
        btn.classList.add('confirming');
        this.game.sound.playTrapWarning();
        revertTimer = setTimeout(disarm, 4500);
        return;
      }
      disarm();
      this.game.sound.playUiClick();
      this.game.resetSaveProgress();
    });
  }

  syncState(state) {
    this.screenTitle.classList.toggle('active', state === GAME_STATES.TITLE);
    this.screenSanctuary.classList.toggle('active', state === GAME_STATES.SANCTUARY);
    if (this.screenLobby) {
      this.screenLobby.classList.toggle(
        'active',
        state === GAME_STATES.LOBBY || state === GAME_STATES.LOBBY_MODAL
      );
    }
    this.modalChest.classList.toggle('hidden', state !== GAME_STATES.CHEST_MODAL);
    this.modalBlessing.classList.toggle('hidden', state !== GAME_STATES.BLESSING_MODAL);
    this.modalAltar.classList.toggle('hidden', state !== GAME_STATES.ALTAR_MODAL);
    this.modalPause.classList.toggle('hidden', state !== GAME_STATES.PAUSED);
    this.modalEndgame.classList.toggle('hidden', state !== GAME_STATES.VICTORY && state !== GAME_STATES.DEFEAT);
    if (this.modalRevive) this.modalRevive.classList.toggle('hidden', state !== GAME_STATES.REVIVE_MODAL);
    if (this.modalStore && !this.game.storeOverlayOpen) this.modalStore.classList.add('hidden');
    if (this.modalAccount && !this.game.accountOverlayOpen) this.modalAccount.classList.add('hidden');

    const isLobbyModal = state === GAME_STATES.LOBBY_MODAL;
    if (!isLobbyModal) this.activeLobbyModal = null;
    if (this.modalForger) this.modalForger.classList.toggle('hidden', !isLobbyModal || this.activeLobbyModal !== 'forger');
    if (this.modalPrayer) this.modalPrayer.classList.toggle('hidden', !isLobbyModal || this.activeLobbyModal !== 'prayer');
    if (this.modalDifficulty) this.modalDifficulty.classList.toggle('hidden', !isLobbyModal || this.activeLobbyModal !== 'difficulty');
    if (this.modalChronicles) this.modalChronicles.classList.toggle('hidden', !isLobbyModal || this.activeLobbyModal !== 'chronicles');
    if (this.modalMerchantLobby) this.modalMerchantLobby.classList.toggle('hidden', !isLobbyModal || this.activeLobbyModal !== 'merchant');
    if (this.modalPetGarden) this.modalPetGarden.classList.toggle('hidden', !isLobbyModal || this.activeLobbyModal !== 'pet_garden');
    if (this.modalPetTree) this.modalPetTree.classList.toggle('hidden', !isLobbyModal || this.activeLobbyModal !== 'pet_tree');
    if (this.modalWeaponCodex) this.modalWeaponCodex.classList.toggle('hidden', !isLobbyModal || this.activeLobbyModal !== 'weapon_codex');

    const isLobbyHud =
      (state === GAME_STATES.LOBBY || state === GAME_STATES.LOBBY_MODAL) &&
      (this.game.lobbyPhase === 'roaming' || this.game.lobbyPhase === 'cinematic');
    const showHud =
      state === GAME_STATES.PLAYING ||
      state === GAME_STATES.CHEST_MODAL ||
      state === GAME_STATES.BLESSING_MODAL ||
      state === GAME_STATES.ALTAR_MODAL ||
      state === GAME_STATES.PAUSED ||
      state === GAME_STATES.REVIVE_MODAL ||
      isLobbyHud;
    this.game.hud.setVisible(showHud);
    if (this.game.hud.overlay) {
      const isLobbyState = state === GAME_STATES.LOBBY || state === GAME_STATES.LOBBY_MODAL;
      this.game.hud.overlay.classList.toggle('lobby-mode', isLobbyState);
      const fpsEl = document.getElementById('fps-counter');
      if (fpsEl) fpsEl.classList.toggle('combat-pos', showHud && !isLobbyState);
    }

    if (state === GAME_STATES.SANCTUARY) {
      this.renderSanctuary();
    } else if (state === GAME_STATES.LOBBY) {
      this.renderLobby();
    } else if (state === GAME_STATES.PAUSED) {
      this._setPauseModalMode(false);
      this.syncPauseSettings();
    } else if (state === GAME_STATES.REVIVE_MODAL) {
      this.renderReviveModal();
    }
  }

  _setPauseModalMode(settingsOnly = false) {
    const titleEl = document.getElementById('pause-modal-title');
    const resumeBtn = document.getElementById('btn-pause-resume');
    const restartBtn = document.getElementById('btn-pause-restart');
    const lobbyBtn = document.getElementById('btn-pause-sanctuary');
    if (titleEl) titleEl.textContent = settingsOnly ? '⚙ AJUSTES' : 'PAUSA';
    if (resumeBtn) resumeBtn.textContent = settingsOnly ? 'Cerrar [Esc]' : 'Continuar [Esc]';
    if (restartBtn) restartBtn.classList.toggle('hidden', settingsOnly);
    if (lobbyBtn) lobbyBtn.classList.toggle('hidden', settingsOnly);
  }

  openSettingsOverlay() {
    this._setPauseModalMode(true);
    this.syncPauseSettings();
    this.modalPause.classList.remove('hidden');
  }

  closeSettingsOverlay() {
    if (this.game.state !== GAME_STATES.PAUSED) {
      this.modalPause.classList.add('hidden');
    }
  }

  syncMuteUI(muted) {
    const icon = muted ? '🔇' : '🔊';
    document.getElementById('btn-title-mute').textContent = `${icon} Audio: ${muted ? 'OFF' : 'ON'}`;
    document.getElementById('btn-sanctuary-mute').textContent = icon;
    document.getElementById('btn-hud-mute').textContent = icon;
    const lobbyMute = document.getElementById('btn-lobby-mute');
    if (lobbyMute) lobbyMute.textContent = icon;
  }

  syncDifficultyUI(diff) {
    document.querySelectorAll('.diff-btn').forEach((btn) => {
      btn.classList.toggle('active', btn.dataset.diff === diff);
    });
    if (this.game.state === GAME_STATES.LOBBY || this.game.state === GAME_STATES.LOBBY_MODAL) {
      this.renderLobby();
      if (this.activeLobbyModal === 'difficulty') this.renderDifficultyModal();
    }
  }

  syncGraphicsQualityUI(mode = 'auto', effective = 'high') {
    document.querySelectorAll('.gfx-mode-btn').forEach((btn) => {
      btn.classList.toggle('active', btn.dataset.gfx === mode);
    });
    const autoBtn = document.getElementById('pause-gfx-auto');
    if (autoBtn) {
      const tag = effective === 'low' ? 'Rend.' : effective === 'medium' ? 'Medio' : 'Alto';
      autoBtn.title = `Automático (actual: ${tag})`;
    }
  }

  syncShowFpsUI(show = false) {
    const btn = document.getElementById('pause-fps-toggle');
    if (!btn) return;
    btn.classList.toggle('active', Boolean(show));
    btn.textContent = show ? 'ON · Visible' : 'OFF';
  }

  syncControlModeUI(mode, isTouch = false) {
    document.querySelectorAll('.ctrl-mode-btn').forEach((btn) => {
      btn.classList.toggle('active', btn.dataset.ctrlMode === mode);
    });
    const lobbyHint = document.querySelector('.lobby-overview-hint');
    if (lobbyHint) {
      lobbyHint.innerHTML = isTouch
        ? '✨ Toca cualquier Dios en el Salón o elígelo abajo para caminar con él · 🕹️ Stick Mover · 👆 Interactuar'
        : '✨ Haz clic sobre cualquier Dios en el Salón o elígelo abajo para caminar con él · <kbd>WASD</kbd> Mover · <kbd>E</kbd> Interactuar';
    }
  }

  syncGamepadUI(connected = false, id = '') {
    const el = document.getElementById('pause-gamepad-status');
    if (!el) return;
    el.classList.toggle('connected', Boolean(connected));
    if (connected) {
      const shortName = String(id || 'Mando USB/BT').replace(/\s*\(.*?\)\s*/g, ' ').trim().slice(0, 26);
      el.textContent = `🎮 Conectado · ${shortName || 'Gamepad'}`;
    } else {
      el.textContent = '🎮 Sin mando conectado';
    }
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
    this.syncControlModeUI(this.game.input.controlMode, this.game.input.isTouchDevice);
    this.syncGraphicsQualityUI(s.graphicsQuality || 'auto', this.game.effectiveGraphicsQuality || 'high');
    this.syncShowFpsUI(Boolean(s.showFps));
    this.syncGamepadUI(Boolean(this.game.input?.gamepad?.connected), this.game.input?.gamepad?.id || '');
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
    const selectedUnlockSt = save.getGodUnlockStatus(selectedId);

    // Dynamic Launch CTA text & locked state
    const launchBtn = document.getElementById('btn-start-run');
    const launchLabel = document.getElementById('btn-start-run-label');
    const tSuffix = tormentLv > 0 ? ` · T-${tDef.roman}` : '';
    if (!isSelectedUnlocked) {
      launchBtn.disabled = true;
      launchBtn.classList.add('locked-cta');
      launchLabel.textContent = selectedUnlockSt.taskMet
        ? `🔒 DESPIERTA CON ◈ ${selectedUnlockSt.cost}`
        : `🔒 COMPLETA SU HAZAÑA (◈ ${selectedUnlockSt.cost})`;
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
      : selectedUnlockSt.taskMet
      ? `${cfg.role} · Listo para despertar (◈ ${selectedUnlockSt.cost})`
      : `${cfg.role} · Bloqueado (◈ ${selectedUnlockSt.cost})`;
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

    // Progression Strip vs Unified God Lock & Awakening Panel
    const lockPanel = document.getElementById('god-lock-panel');
    const lockTitle = document.getElementById('god-lock-title');
    const lockSub = document.getElementById('god-lock-sub');
    const lockList = document.getElementById('god-lock-checklist');
    const btnSanctUnlock = document.getElementById('btn-sanctuary-unlock-god');
    const sanctUnlockTxt = document.getElementById('sanctuary-unlock-god-text');
    const sanctUnlockCost = document.getElementById('sanctuary-unlock-god-cost');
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
      document.getElementById('prog-tier-tag').textContent = selectedUnlockSt.taskMet
        ? `✨ Despertar · ◈ ${selectedUnlockSt.cost}`
        : `🔒 Bloqueado · ◈ ${selectedUnlockSt.cost}`;
      milestonesEl.classList.add('hidden');
      if (progActionsEl) progActionsEl.classList.add('hidden');
      btnUp.disabled = true;
      btnForge.disabled = true;
      btnAsc.classList.add('hidden');
      btnAsc.disabled = true;
      ascDesc.classList.add('hidden');

      if (lockPanel && lockList) {
        if (lockTitle) {
          lockTitle.textContent = selectedUnlockSt.taskMet
            ? `⚡ LISTO PARA DESPERTAR A ${cfg.name}`
            : `🔒 ${cfg.name} — BLOQUEADO`;
        }
        if (lockSub) {
          lockSub.textContent = selectedUnlockSt.hasTask
            ? selectedUnlockSt.taskMet
              ? `¡Hazaña cumplida! Despierta a ${cfg.name} con Esencia Divina:`
              : `Completa la hazaña para poder despertar a ${cfg.name}:`
            : `Despierta la estatua de ${cfg.name} directamente con Esencia Divina:`;
        }
        lockList.innerHTML = selectedUnlockSt.steps
          .map(
            (s) =>
              `<li class="lock-req-item ${s.done ? 'done' : ''}"><span class="lock-req-icon">${s.done ? '✓' : '○'}</span><span>${s.label}</span></li>`
          )
          .join('');
        if (btnSanctUnlock) {
          btnSanctUnlock.classList.remove('hidden');
          btnSanctUnlock.disabled = !selectedUnlockSt.canPurchase;
          if (sanctUnlockTxt) {
            sanctUnlockTxt.textContent = !selectedUnlockSt.taskMet
              ? '🔒 Completa la hazaña primero'
              : selectedUnlockSt.canPurchase
              ? `⚡ Despertar a ${cfg.name}`
              : `◈ Faltan ${selectedUnlockSt.essenceNeeded} Esencia`;
          }
          if (sanctUnlockCost) sanctUnlockCost.textContent = `◈ ${selectedUnlockSt.cost}`;
        }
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
    this.game.recordWeaponInRun?.(weapon, { showFeedback: true });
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
    newlyReadyGods = [],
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
      ? `Arriesgaste tu victoria en ${biomeReached}. Conservas toda tu Esencia acumulada para el Salón del Panteón.`
      : `Alcanzaste ${biomeReached}. Usa tu Esencia Divina en el Salón del Panteón para ascender.`;

    const unlockBanner = document.getElementById('endgame-unlock-banner');
    if (unlockBanner) {
      const unlockMsgs = [];
      const listedGodIds = new Set();
      for (const item of newlyReadyGods || []) {
        const gDef = GODS_DATA[item.godId];
        if (!gDef) continue;
        listedGodIds.add(item.godId);
        unlockMsgs.push(
          `${gDef.icon} <strong>¡HAZAÑA COMPLETADA!</strong> — Ya puedes despertar a <strong>${gDef.name}</strong> en el Salón del Panteón (<strong>◈ ${item.cost}</strong>).`
        );
      }
      if (newlyUnlockedAlchemion && !listedGodIds.has('alchemion')) {
        const aCost = this.game.save.getGodUnlockStatus('alchemion').cost;
        unlockMsgs.push(
          `⚗️ <strong>¡HAZAÑA DEL CRISOL COMPLETADA!</strong> — Ya puedes despertar a <strong>ALCHEMION</strong> en el Salón del Panteón (<strong>◈ ${aCost}</strong>).`
        );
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
    this.syncEndgameAdButton();

    this.game.setState(victory ? GAME_STATES.VICTORY : GAME_STATES.DEFEAT);
  }

  // ==================== PLAYABLE 3D PANTHEON LOBBY RENDERERS ====================
  renderLobby() {
    const save = this.game.save;
    const isRoaming = this.game.lobbyPhase === 'roaming';
    const isCinematic = this.game.lobbyPhase === 'cinematic';

    const essEl = document.getElementById('lobby-essence');
    if (essEl) essEl.textContent = `${save.data.essence}`;

    // Difficulty & Torment status badge in top bar
    const diff = save.data.difficulty || 'normal';
    const tormentLv = save.hasAnyAscendedGod() ? (save.data.tormentLevel || 0) : 0;
    const tDef = TORMENT_LEVELS[tormentLv] || TORMENT_LEVELS[0];
    const diffPill = document.getElementById('lobby-diff-pill');
    if (diffPill) {
      diffPill.textContent =
        tormentLv > 0
          ? `${diff === 'hard' ? 'DIFÍCIL' : 'NORMAL'} · T-${tDef.roman}`
          : diff === 'hard'
          ? 'DIFÍCIL (+50%◈)'
          : 'NORMAL';
      diffPill.className = `lobby-diff-tag ${tormentLv > 0 ? 'torment' : diff === 'hard' ? 'hard' : ''}`;
    }

    // Toggle Roaming vs Overview UI chrome
    const btnMyGod = document.getElementById('btn-lobby-my-god');
    const btnOver = document.getElementById('btn-lobby-overview');
    const petPill = document.getElementById('lobby-active-pet-pill');
    const footer = document.getElementById('lobby-overview-footer');
    if (btnMyGod) btnMyGod.classList.toggle('hidden', !isRoaming);
    if (btnOver) btnOver.classList.toggle('hidden', !isRoaming);
    if (petPill) {
      const activePetId = save.getSelectedPet();
      if (isRoaming && activePetId && PETS_DATA[activePetId]) {
        const pDef = PETS_DATA[activePetId];
        const pProg = save.getPetProgress(activePetId);
        petPill.textContent = `${pDef.icon} ${pDef.name} · Nv.${pProg.level}${pProg.treeAwakened ? ' 🌳' : ''}`;
        petPill.classList.remove('hidden');
      } else {
        petPill.classList.add('hidden');
      }
    }
    if (footer) footer.classList.toggle('hidden', isRoaming || isCinematic);

    // Sync HUD visibility for roaming weapon dock / Prayer Statue comparison card / Cinematic announcements
    if (this.game.state === GAME_STATES.LOBBY || this.game.state === GAME_STATES.LOBBY_MODAL) {
      this.game.hud.setVisible(isRoaming || isCinematic);
      if (this.game.hud.overlay) {
        this.game.hud.overlay.classList.toggle('cinematic-mode', isCinematic);
      }
    }

    // Keep 3D statue ready-to-buy auras & particles synced with live Essence (without breaking an active awakening cinematic!)
    if (this.game.lobby && !this.game.awakenCinematic) {
      this.game.lobby.syncAllGods(save, isRoaming ? this.game.player.godId : null);
    }

    // Build Panoramic 10-God Roster Tabs (locked Gods ready to awaken glow with ⚡!)
    const tabsEl = document.getElementById('lobby-god-tabs');
    if (tabsEl && !isRoaming) {
      tabsEl.innerHTML = '';
      for (const id of GOD_IDS) {
        const god = GODS_DATA[id];
        const prog = save.getGodProgress(id);
        const unlocked = save.isGodUnlocked(id);
        const canBuyNow = !unlocked && save.canUnlockGod(id);
        const btn = document.createElement('button');
        btn.className = `god-tab-btn ${id === this.game.lobbyInspectedGodId ? 'selected' : ''} ${unlocked ? '' : 'locked-god'} ${canBuyNow ? 'ready-to-buy' : ''}`;
        btn.setAttribute('role', 'tab');
        const badgeMark = prog.ascended ? '👑' : prog.weaponUpgraded ? '★' : '';
        btn.innerHTML = `
          <span class="god-tab-dot" style="background:${god.accentColor}"></span>
          <span class="god-tab-name">${unlocked ? god.name : canBuyNow ? `⚡ ${god.name}` : `🔒 ${god.name}`}</span>
          ${unlocked && (prog.level > 1 || prog.weaponUpgraded || prog.ascended) ? `<span class="god-tab-lv">N${prog.level}${badgeMark}</span>` : ''}
        `;
        btn.addEventListener('click', () => {
          this.game.sound.playUiClick();
          this.game.inspectLobbyGod(id);
        });
        tabsEl.appendChild(btn);
      }
    }

    // Render or hide side God inspection/level-up panel
    const panel = document.getElementById('lobby-god-panel');
    if (!panel) return;
    if (this.game.lobbyInspectedGodId && !isCinematic && this.game.state === GAME_STATES.LOBBY) {
      this.renderLobbyGodPanel(this.game.lobbyInspectedGodId);
      panel.classList.remove('hidden');
    } else {
      panel.classList.add('hidden');
    }
  }

  renderLobbyGodPanel(godId) {
    const save = this.game.save;
    const isUnlocked = save.isGodUnlocked(godId);
    const unlockSt = save.getGodUnlockStatus(godId);
    const prog = save.getGodProgress(godId);
    const cfg = getGodStatsAtLevel(godId, prog.level, prog.ascended);
    const st = cfg.stats;
    const starterW = getStarterWeapon(godId, prog.weaponUpgraded);
    const spot = LOBBY_GOD_SPOTS[godId];
    const isRoaming = this.game.lobbyPhase === 'roaming';
    const isCurrentActive = isRoaming && this.game.player.godId === godId;

    document.getElementById('lobby-panel-eyebrow').textContent = isCurrentActive
      ? 'TU DIOS ACTIVO'
      : !isUnlocked
      ? 'ESTATUA SELLADA DEL PANTEÓN'
      : isRoaming
      ? 'DIOS DEL PANTEÓN'
      : 'SELECCIÓN DEL PANTEÓN';
    document.getElementById('lobby-god-name').textContent = isUnlocked ? cfg.name : `🔒 ${cfg.name}`;
    document.getElementById('lobby-god-role').textContent = isUnlocked
      ? cfg.role
      : unlockSt.taskMet
      ? `${cfg.role} · Listo para despertar (◈ ${unlockSt.cost})`
      : `${cfg.role} · Bloqueado (◈ ${unlockSt.cost})`;
    document.getElementById('lobby-god-quote').textContent = spot ? `«${spot.quote}»` : '';

    const lvEl = document.getElementById('lobby-god-level');
    lvEl.textContent = !isUnlocked ? '🔒' : prog.ascended ? '5 👑' : `${prog.level} / 5`;
    lvEl.parentElement.classList.toggle('ascended', isUnlocked && prog.ascended);

    // Stat Bars
    const statsEl = document.getElementById('lobby-inspector-stats');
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

    // Kit lines
    const manaTag = starterW.manaCost === 0 ? 'Gratis' : `${starterW.manaCost} ✦`;
    const intervalTag = `${(1 / Math.max(0.1, starterW.fireRate)).toFixed(2)}s`;
    document.getElementById('lobby-kit-weapon-name').textContent = `${starterW.name} (${manaTag} · ${intervalTag})`;
    document.getElementById('lobby-kit-weapon-desc').textContent = starterW.specialEffect;
    document.getElementById('lobby-kit-weapon-lv5').textContent = prog.ascended
      ? `👑 Arma Forjada Nv.5 (${starterW.manaCost} ✦ · ${intervalTag}) + aspecto supremo dorado.`
      : prog.weaponUpgraded
      ? `✓ Arma Forjada Nv.5 activa (${starterW.manaCost} ✦ · ${intervalTag}).`
      : cfg.weaponLv5Desc || '(En Nv.5: forjable con el Forjador Supremo)';

    document.getElementById('lobby-kit-ability-name').textContent = `${cfg.ability.name} (${cfg.ability.manaCost} ✦ · ${st.abilityCd.toFixed(1)}s)`;
    document.getElementById('lobby-kit-ability-desc').textContent = cfg.ability.desc;
    document.getElementById('lobby-kit-ability-lv4').textContent = prog.ascended
      ? cfg.ascension?.abilitySummary || '👑 Habilidad Suprema potenciada.'
      : prog.level >= 4
      ? `✓ ${cfg.ability.lv4Desc}`
      : cfg.ability.lv4Desc || '';

    document.getElementById('lobby-kit-passive-name').textContent = cfg.passive.name;
    document.getElementById('lobby-kit-passive-desc').textContent = cfg.passive.desc;

    // Progression Strip: Level 1->5 upgrades here; Lv.5 Weapon Forge & Supreme Ascension directed to Supreme Forger!
    const milestonesEl = document.getElementById('lobby-prog-milestones');
    const btnUp = document.getElementById('btn-lobby-upgrade-god');
    const upText = document.getElementById('lobby-upgrade-god-text');
    const upCost = document.getElementById('lobby-upgrade-god-cost');
    const forgerHint = document.getElementById('lobby-forger-hint');
    const lockPanel = document.getElementById('lobby-god-lock-panel');
    const lockTitle = document.getElementById('lobby-god-lock-title');
    const lockSub = document.getElementById('lobby-god-lock-sub');
    const lockList = document.getElementById('lobby-god-lock-checklist');
    const tierTag = document.getElementById('lobby-prog-tier-tag');

    if (!isUnlocked) {
      tierTag.textContent = unlockSt.taskMet
        ? `✨ Despertar · ◈ ${unlockSt.cost}`
        : `🔒 Bloqueado · ◈ ${unlockSt.cost}`;
      milestonesEl.classList.add('hidden');
      btnUp.classList.add('hidden');
      forgerHint.classList.add('hidden');
      if (lockTitle) {
        lockTitle.textContent = unlockSt.taskMet
          ? `⚡ ESTATUA LISTA PARA DESPERTAR`
          : `🔒 ESTATUA SELLADA (${cfg.name})`;
      }
      if (lockSub) {
        lockSub.textContent = unlockSt.hasTask
          ? unlockSt.taskMet
            ? `¡Hazaña cumplida! Invoca el rayo del Olimpo con ◈ ${unlockSt.cost} de Esencia Divina:`
            : `Cumple la hazaña y despierta a ${cfg.name} con ◈ ${unlockSt.cost} de Esencia:`
          : `Despierta a ${cfg.name} directamente en el Salón con ◈ ${unlockSt.cost} de Esencia Divina:`;
      }
      lockList.innerHTML = unlockSt.steps
        .map(
          (s) =>
            `<li class="lock-req-item ${s.done ? 'done' : ''}"><span class="lock-req-icon">${s.done ? '✓' : '○'}</span><span>${s.label}</span></li>`
        )
        .join('');
      const btnDirectBuy = document.getElementById('btn-lobby-direct-buy-god');
      const directProd = this.game.platform.storeSupported() ? getGodDirectProduct(godId) : null;
      if (btnDirectBuy && directProd) {
        const online = this.game.platform.isOnline();
        btnDirectBuy.classList.remove('hidden');
        btnDirectBuy.disabled = !online;
        const txtEl = document.getElementById('lobby-direct-buy-text');
        const priceEl = document.getElementById('lobby-direct-buy-price');
        if (txtEl) {
          txtEl.textContent = online
            ? `🛒 Despertar Directo (${cfg.name})`
            : '📡 Compra directa (Sin conexión)';
        }
        if (priceEl) priceEl.textContent = directProd.priceDisplay;
      } else if (btnDirectBuy) {
        btnDirectBuy.classList.add('hidden');
      }
      lockPanel.classList.remove('hidden');
    } else {
      const btnDirectBuy = document.getElementById('btn-lobby-direct-buy-god');
      if (btnDirectBuy) btnDirectBuy.classList.add('hidden');
      lockPanel.classList.add('hidden');
      milestonesEl.classList.remove('hidden');

      tierTag.textContent = prog.ascended
        ? '👑 Ascendido'
        : prog.weaponUpgraded
        ? '★ Arma Forjada'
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

      const nextCost = save.getNextLevelCost(godId);
      if (nextCost !== null) {
        btnUp.classList.remove('hidden');
        upText.textContent = `⬆ Subir a Nv.${prog.level + 1}`;
        upCost.textContent = `◈ ${nextCost}`;
        btnUp.disabled = !save.canUpgradeGod(godId);
        forgerHint.classList.add('hidden');
      } else {
        btnUp.classList.add('hidden');
        forgerHint.classList.remove('hidden');
        if (!prog.weaponUpgraded) {
          forgerHint.className = 'lobby-forger-hint';
          forgerHint.textContent = `🔨 Visita al Forjador Supremo en el Salón para Forjar tu Arma Nv.5 (◈ ${UPGRADE_COSTS.WEAPON_FORGE}).`;
        } else if (!prog.ascended) {
          forgerHint.className = 'lobby-forger-hint';
          forgerHint.textContent = `🔨 Visita al Forjador Supremo en el Salón para forjar tu Armadura Suprema (◈ ${UPGRADE_COSTS.GOD_ASCENSION}).`;
        } else {
          forgerHint.className = 'lobby-forger-hint ascended';
          forgerHint.textContent = `👑 ${cfg.ascension?.title || 'Forma Suprema'} forjada en el Yunque del Olimpo.`;
        }
      }
    }

    // Select / Walk / Switch / Awaken CTA
    const selBtn = document.getElementById('btn-lobby-select-god');
    const selLabel = document.getElementById('lobby-select-god-label');
    selBtn.classList.toggle('btn-awaken', !isUnlocked && unlockSt.canPurchase);
    if (!isUnlocked) {
      if (unlockSt.canPurchase) {
        selBtn.disabled = false;
        selLabel.textContent = `⚡ DESPERTAR A ${cfg.name} (◈ ${unlockSt.cost})`;
      } else if (unlockSt.taskMet) {
        selBtn.disabled = true;
        selLabel.textContent = `◈ FALTAN ${unlockSt.essenceNeeded} ESENCIA (◈ ${unlockSt.cost})`;
      } else {
        selBtn.disabled = true;
        selLabel.textContent = `🔒 COMPLETA LA HAZAÑA (◈ ${unlockSt.cost})`;
      }
    } else if (isCurrentActive) {
      selBtn.disabled = false;
      selLabel.textContent = '✓ CONTINUAR EN EL SALÓN';
    } else if (isRoaming) {
      selBtn.disabled = false;
      selLabel.textContent = `⇄ CAMBIAR A ${cfg.name}`;
    } else {
      selBtn.disabled = false;
      selLabel.textContent = `⚔ ELEGIR A ${cfg.name} Y CAMINAR`;
    }
  }

  // ==================== LOBBY STATION MODALS ====================
  openLobbyModal(kind, focusPetId = null) {
    this.activeLobbyModal = kind;
    this.game.lobbyInspectedGodId = null;
    if (this.game.lobby) this.game.lobby.focusedGodId = null;
    if (kind === 'pet_garden' && focusPetId && PETS_DATA[focusPetId]) {
      this.selectedPetTabId = focusPetId;
    }
    if (kind === 'forger') this.renderForgerModal();
    else if (kind === 'prayer') this.renderPrayerModal();
    else if (kind === 'difficulty') this.renderDifficultyModal();
    else if (kind === 'chronicles') this.renderChroniclesModal();
    else if (kind === 'merchant') this.renderMerchantModal();
    else if (kind === 'pet_garden') this.renderPetGardenModal();
    else if (kind === 'pet_tree') this.renderPetTreeModal();
    else if (kind === 'weapon_codex') this.renderWeaponCodexModal();
    this.game.setState(GAME_STATES.LOBBY_MODAL);
    // Sync modal visibility explicitly after setting activeLobbyModal
    if (this.modalForger) this.modalForger.classList.toggle('hidden', kind !== 'forger');
    if (this.modalPrayer) this.modalPrayer.classList.toggle('hidden', kind !== 'prayer');
    if (this.modalDifficulty) this.modalDifficulty.classList.toggle('hidden', kind !== 'difficulty');
    if (this.modalChronicles) this.modalChronicles.classList.toggle('hidden', kind !== 'chronicles');
    if (this.modalMerchantLobby) this.modalMerchantLobby.classList.toggle('hidden', kind !== 'merchant');
    if (this.modalPetGarden) this.modalPetGarden.classList.toggle('hidden', kind !== 'pet_garden');
    if (this.modalPetTree) this.modalPetTree.classList.toggle('hidden', kind !== 'pet_tree');
    if (this.modalWeaponCodex) this.modalWeaponCodex.classList.toggle('hidden', kind !== 'weapon_codex');
  }

  closeLobbyModal() {
    this.closeWeaponCodexDetail();
    this.activeLobbyModal = null;
    this.game.setState(GAME_STATES.LOBBY);
  }

  renderForgerModal() {
    const save = this.game.save;
    const godId = this.game.player.godId || save.data.selectedGod;
    const prog = save.getGodProgress(godId);
    const cfg = getGodStatsAtLevel(godId, prog.level, prog.ascended);
    const baseW = getStarterWeapon(godId, false);
    const upgW = getStarterWeapon(godId, true);

    document.getElementById('forger-god-summary').innerHTML = `
      <span><strong>${cfg.name}</strong> · ${cfg.role} · <strong>Nv. ${prog.level}/5</strong></span>
      <span>Esencia disponible: <strong>◈ ${save.data.essence}</strong></span>
    `;

    // Track 1: Weapon Lv.5 Evolution
    const cardW = document.getElementById('forger-card-weapon');
    const stW = document.getElementById('forger-weapon-status');
    const descW = document.getElementById('forger-weapon-desc');
    const btnW = document.getElementById('btn-forger-weapon');
    const txtW = document.getElementById('btn-forger-weapon-text');
    const costW = document.getElementById('forger-weapon-cost');
    if (costW) costW.textContent = prog.weaponUpgraded ? '✓' : `◈ ${UPGRADE_COSTS.WEAPON_FORGE}`;
    descW.textContent = `${baseW.name} → ${upgW.name} (${upgW.manaCost} ✦): ${upgW.specialEffect}`;

    if (prog.weaponUpgraded) {
      cardW.className = 'forger-track-card done';
      stW.className = 'forger-status-pill done';
      stW.textContent = '★ Arma Forjada Completada';
      txtW.textContent = '✓ Reliquia Forjada';
      btnW.disabled = true;
    } else if (prog.level < 5) {
      cardW.className = 'forger-track-card';
      stW.className = 'forger-status-pill';
      stW.textContent = `Requiere Nivel 5 (actual Nv.${prog.level})`;
      txtW.textContent = '🔒 Sube a Nv.5 en tu ficha';
      btnW.disabled = true;
    } else {
      cardW.className = 'forger-track-card ready';
      stW.className = 'forger-status-pill';
      stW.textContent = '¡Listo para el Yunque!';
      txtW.textContent = '🔨 Golpear Yunque · Forjar Arma';
      btnW.disabled = !save.canForgeWeapon(godId);
    }

    // Track 2: Supreme Armor / Ascension
    const cardA = document.getElementById('forger-card-ascend');
    const stA = document.getElementById('forger-ascend-status');
    const descA = document.getElementById('forger-ascend-desc');
    const btnA = document.getElementById('btn-forger-ascend');
    const txtA = document.getElementById('btn-forger-ascend-text');
    const costA = document.getElementById('forger-ascend-cost');
    if (costA) costA.textContent = prog.ascended ? '✓' : `◈ ${UPGRADE_COSTS.GOD_ASCENSION}`;
    descA.textContent = cfg.ascension
      ? `${cfg.ascension.title}: ${cfg.ascension.desc}`
      : 'Armadura divina suprema con corona/halo giratorio y estadísticas potenciadas.';

    if (prog.ascended) {
      cardA.className = 'forger-track-card done';
      stA.className = 'forger-status-pill done';
      stA.textContent = '👑 Forma Suprema Activa';
      txtA.textContent = '👑 Armadura Suprema Forjada';
      btnA.disabled = true;
    } else if (!prog.weaponUpgraded) {
      cardA.className = 'forger-track-card';
      stA.className = 'forger-status-pill';
      stA.textContent = 'Requiere Arma Forjada Nv.5';
      txtA.textContent = '🔒 Forja primero el Arma Nv.5';
      btnA.disabled = true;
    } else {
      cardA.className = 'forger-track-card ready';
      stA.className = 'forger-status-pill';
      stA.textContent = '¡Listo para la Ascensión!';
      txtA.textContent = '⚡ Golpear Yunque · Ascender';
      btnA.disabled = !save.canAscendGod(godId);
    }
  }

  renderPrayerModal(customErr = null) {
    const save = this.game.save;
    const st = save.getPrayerStatueState();
    const lockedBox = document.getElementById('prayer-locked-box');
    const unlockedBox = document.getElementById('prayer-unlocked-box');

    if (!st.unlocked) {
      lockedBox.classList.remove('hidden');
      unlockedBox.classList.add('hidden');
      const btnUnlock = document.getElementById('btn-prayer-unlock');
      btnUnlock.disabled = !save.canUnlockPrayerStatue();
      return;
    }

    lockedBox.classList.add('hidden');
    unlockedBox.classList.remove('hidden');

    const lvlCfg = PRAYER_STATUE_CONFIG.LEVELS[st.level] || PRAYER_STATUE_CONFIG.LEVELS[0];
    const nextCfg = st.level < PRAYER_STATUE_CONFIG.MAX_LEVEL ? PRAYER_STATUE_CONFIG.LEVELS[st.level + 1] : null;

    document.getElementById('prayer-level-badge').textContent =
      st.level === 0
        ? 'BASE (NV. 0 / 5)'
        : st.level >= 5
        ? 'NIVEL 5 · MÁXIMO ★'
        : `NIVEL ${st.level} / 5`;

    const used = Boolean(this.game.lobbyPrayerUsed);
    const usesBadge = document.getElementById('prayer-uses-badge');
    usesBadge.textContent = used
      ? '⏳ Plegaria usada (inicia una run para recargar)'
      : '✦ 1 Plegaria GRATIS disponible';
    usesBadge.className = `prayer-uses-pill ${used ? 'used' : 'ready'}`;

    const r = lvlCfg.rates;
    const chips = [
      { cls: 'common', label: 'Común', pct: r.common },
      { cls: 'rare', label: 'Rara', pct: r.rare },
      { cls: 'epic', label: 'Épica', pct: r.epic },
      { cls: 'legendary', label: 'Legendaria', pct: r.legendary },
    ];
    document.getElementById('prayer-odds-bars').innerHTML = chips
      .map(
        (c) => `
      <div class="prayer-odd-chip ${c.cls} ${c.pct === 0 ? 'zero' : ''}">
        <span class="prayer-odd-label">${c.label}</span>
        <strong class="prayer-odd-pct">${c.pct}%</strong>
      </div>
    `
      )
      .join('');

    const nextEl = document.getElementById('prayer-next-preview');
    if (nextCfg) {
      const nr = nextCfg.rates;
      nextEl.textContent = `Siguiente mejora (${nextCfg.label}): Común ${nr.common}% · Rara ${nr.rare}% · Épica ${nr.epic}% · Legendaria ${nr.legendary}%`;
    } else {
      nextEl.textContent = '★ Estatua al máximo: ¡armas Legendarias (2%) desbloqueadas antes de cada incursión!';
    }

    const btnCast = document.getElementById('btn-prayer-cast');
    btnCast.disabled = used;
    btnCast.querySelector('span').textContent = used
      ? '⏳ Plegaria ya realizada esta run'
      : '⚡ Hacer Plegaria (Gratis · 1×/Run)';

    const btnUp = document.getElementById('btn-prayer-upgrade');
    const upTxt = document.getElementById('btn-prayer-upgrade-text');
    const upCost = document.getElementById('btn-prayer-upgrade-cost');
    if (!nextCfg) {
      upTxt.textContent = '★ Nivel Máximo (5/5)';
      upCost.textContent = 'MÁX';
      btnUp.disabled = true;
    } else {
      upTxt.textContent = `⬆ Mejorar a ${nextCfg.label}`;
      upCost.textContent = `◈ ${nextCfg.upgradeCost}`;
      btnUp.disabled = !save.canUpgradePrayerStatue();
    }

    // Extra Prayer Rewarded Ad CTA (shown after consuming the 1x free pre-run prayer)
    const btnExtra = document.getElementById('btn-prayer-extra-ad');
    const extraTxt = document.getElementById('prayer-extra-ad-text');
    const extraMeta = document.getElementById('prayer-extra-ad-meta');
    const extraNote = document.getElementById('prayer-extra-note');
    if (btnExtra && extraTxt && extraMeta && extraNote) {
      if (!used || !this.game.ads.isSupportedOnPlatform()) {
        btnExtra.classList.add('hidden');
        extraNote.classList.add('hidden');
      } else {
        const adSt = this.game.ads.getPlacementStatus(AD_PLACEMENTS.EXTRA_PRAYER);
        btnExtra.classList.remove('hidden');
        btnExtra.classList.toggle('pass-instant', Boolean(adSt.instant));
        btnExtra.disabled = !adSt.available;
        extraMeta.textContent = `${adSt.remaining}/${adSt.max} hoy`;
        if (adSt.instant) {
          extraTxt.textContent = '🛡️ Plegaria Extra (Instantánea · Sin Anuncios)';
        } else if (adSt.available) {
          extraTxt.textContent = '🎬 Plegaria Extra (Ver Anuncio)';
        } else if (adSt.reason === 'offline') {
          extraTxt.textContent = '📡 Plegaria Extra (Sin conexión)';
        } else {
          extraTxt.textContent = '⏳ Plegarias Extra agotadas por hoy';
        }
        if (customErr) {
          extraNote.textContent = customErr;
          extraNote.classList.remove('hidden');
        } else if (adSt.reason === 'offline') {
          extraNote.textContent = '📡 Sin internet para anuncios. El Pase Sin Anuncios permite usarla incluso offline.';
          extraNote.classList.remove('hidden');
        } else {
          extraNote.classList.add('hidden');
        }
      }
    }
  }

  renderDifficultyModal() {
    const save = this.game.save;
    const diff = save.data.difficulty || 'normal';
    document.querySelectorAll('#modal-difficulty .diff-btn').forEach((btn) => {
      btn.classList.toggle('active', btn.dataset.diff === diff);
    });

    const unlocked = save.hasAnyAscendedGod();
    document.getElementById('lobby-torment-locked').classList.toggle('hidden', unlocked);
    document.getElementById('lobby-torment-controls').classList.toggle('hidden', !unlocked);

    if (unlocked) {
      const lv = save.data.tormentLevel || 0;
      const tDef = TORMENT_LEVELS[lv] || TORMENT_LEVELS[0];
      document.getElementById('lobby-torment-name').textContent =
        lv > 0 ? `🔥 Tormento ${tDef.roman} · ${tDef.name}` : 'Sin Tormento (T-0)';
      document.getElementById('lobby-torment-desc').textContent = tDef.shortDesc;
      document.getElementById('btn-lobby-torment-dec').disabled = lv <= 0;
      document.getElementById('btn-lobby-torment-inc').disabled = lv >= TORMENT_LEVELS.length - 1;
    }
  }

  renderChroniclesModal() {
    const save = this.game.save;
    const st = save.data.stats;
    const pr = save.data.progression || {};
    const statue = save.getPrayerStatueState();
    const ascendedCount = Object.values(save.data.gods).filter((g) => g.ascended).length;
    const unlockedGodsCount = save.getUnlockedGodCount();
    const cs = save.getWeaponCodexSummary();

    document.getElementById('chronicles-stats-grid').innerHTML = `
      <div class="end-stat"><span>Incursiones / Victorias</span><strong>${st.runsPlayed} / ${st.victories}</strong></div>
      <div class="end-stat"><span>Jefes Derrotados</span><strong>${st.bossesDefeated}</strong></div>
      <div class="end-stat"><span>Enemigos Abatidos</span><strong>${st.enemiesSlain}</strong></div>
      <div class="end-stat"><span>Récord Torre Infinita</span><strong>${st.bestTowerFloor > 0 ? `Piso ${st.bestTowerFloor}` : '—'}</strong></div>
    `;

    const checks = [
      `⚔️ Dioses Despertados: <strong>${unlockedGodsCount} / ${GOD_IDS.length}</strong> · 👑 Ascendidos: <strong>${ascendedCount} / ${GOD_IDS.length}</strong>`,
      `${pr.normalCleared ? '✅' : '⬜'} Campaña Normal completada (3-3) · ${pr.hardCleared ? '✅' : '⬜'} Difícil (3-3) · ${save.isTier4Unlocked() ? '✅' : '⬜'} Bioma Tier 4`,
      `🗿 Estatua de la Plegaria: ${statue.unlocked ? `Nivel ${statue.level}/5` : 'Bloqueada'} · 🐾 Mascotas: ${save.getUnlockedPetCount()}/${PET_IDS.length} (🌳 ${save.getTreeAwakenedPetCount()}/${PET_IDS.length})`,
      `📖 Códice de Armas: ${cs.unlocked} / ${cs.total} dominadas (${cs.discovered} descubiertas)`,
    ];

    const godTaskRows = [];
    for (const id of GOD_IDS) {
      if (id === 'aurelius') continue;
      const g = GODS_DATA[id];
      const ust = save.getGodUnlockStatus(id);
      if (ust.unlocked) {
        godTaskRows.push(`✅ <strong>${g.icon} ${g.name}</strong> — Despertado`);
      } else if (ust.hasTask) {
        const progStr = ust.progressTarget > 1 ? ` (${ust.progressCurrent}/${ust.progressTarget})` : '';
        const icon = ust.taskMet ? '⚡' : '⬜';
        const statusTail = ust.taskMet ? `Listo · <strong>◈ ${ust.cost}</strong>` : `${ust.taskLabel}${progStr} · ◈ ${ust.cost}`;
        godTaskRows.push(`${icon} <strong>${g.icon} ${g.name}</strong> — ${statusTail}`);
      } else {
        godTaskRows.push(`⚡ <strong>${g.icon} ${g.name}</strong> — Desbloqueo directo · <strong>◈ ${ust.cost}</strong>`);
      }
    }

    document.getElementById('chronicles-unlocks').innerHTML =
      checks.map((c) => `<div>${c}</div>`).join('') +
      `<div class="chronicles-god-tasks-head">🏛 HAZAÑAS DEL PANTEÓN</div>` +
      `<div class="chronicles-god-tasks">${godTaskRows.map((r) => `<div>${r}</div>`).join('')}</div>`;
  }

  renderMerchantModal() {
    const idx = this.game.lobby?.merchantNpc?.quoteIdx || 0;
    document.getElementById('merchant-lobby-quote').textContent =
      MERCHANT_LOBBY_QUOTES[idx % MERCHANT_LOBBY_QUOTES.length];
  }

  // ==================== PET GARDEN SANCTUARY MODAL & MYSTICAL SACRED TREE MODAL ====================
  renderPetGardenModal() {
    const save = this.game.save;
    const equippedId = save.getSelectedPet();
    const activePet = equippedId ? PETS_DATA[equippedId] : null;
    const bannerEl = document.getElementById('pet-garden-active-banner');
    if (bannerEl) {
      if (activePet) {
        const ep = save.getPetProgress(equippedId);
        bannerEl.innerHTML = `Mascota activa: <strong>${activePet.icon} ${activePet.name}</strong> (Nv.${ep.level}/5${ep.treeAwakened ? ' · 🌳 Despertar Activo' : ''}) · Esencia: <strong>◈ ${save.data.essence}</strong>`;
      } else {
        bannerEl.innerHTML = `Mascota activa: <strong>Ninguna equipada</strong> · Despierta estatuas en el Jardín por <strong>◈ ${PET_UNLOCK_COST}</strong> · Esencia: <strong>◈ ${save.data.essence}</strong>`;
      }
    }

    // 4 Pet Selector Tabs
    const tabsEl = document.getElementById('pet-garden-tabs');
    if (tabsEl) {
      tabsEl.innerHTML = '';
      for (const pid of PET_IDS) {
        const def = PETS_DATA[pid];
        const prog = save.getPetProgress(pid);
        const isEq = equippedId === pid;
        const btn = document.createElement('button');
        btn.className = `pet-tab-btn ${pid === this.selectedPetTabId ? 'active' : ''} ${isEq ? 'equipped' : ''}`;
        const sub = !prog.unlocked
          ? `🔒 ◈${PET_UNLOCK_COST}`
          : isEq
          ? `✓ Activa · Nv.${prog.level}`
          : `Nv.${prog.level}/5${prog.treeAwakened ? ' 🌳' : ''}`;
        btn.innerHTML = `
          <span class="pet-tab-icon">${def.icon}</span>
          <span>${def.name}</span>
          <span class="pet-tab-sub">${sub}</span>
        `;
        btn.addEventListener('click', () => {
          this.game.sound.playUiClick();
          this.selectedPetTabId = pid;
          this.renderPetGardenModal();
        });
        tabsEl.appendChild(btn);
      }
    }

    const petId = this.selectedPetTabId;
    const def = PETS_DATA[petId];
    const prog = save.getPetProgress(petId);
    const st = getPetStatsAtLevel(petId, prog.level, prog.treeAwakened);
    const isEquipped = equippedId === petId;

    document.getElementById('pet-detail-name').textContent = `${def.icon} ${def.name} — ${def.title}`;
    document.getElementById('pet-detail-role').textContent = def.role;
    document.getElementById('pet-detail-quote').textContent = def.quote;

    const badge = document.getElementById('pet-detail-badge');
    if (!prog.unlocked) {
      badge.textContent = '🔒 Estatua de Piedra';
      badge.className = 'forger-status-pill';
    } else if (prog.treeAwakened) {
      badge.textContent = '🌳★ Nv.5 · Árbol Despertado';
      badge.className = 'forger-status-pill done';
    } else if (isEquipped) {
      badge.textContent = `🐾 Activa · Nv.${prog.level}/5`;
      badge.className = 'forger-status-pill done';
    } else {
      badge.textContent = `Nivel ${prog.level} / ${PET_MAX_LEVEL}`;
      badge.className = 'forger-status-pill';
    }

    const extraStat =
      petId === 'pyrophoenix'
        ? { lbl: 'Radio Expl.', val: `${st.blastRadius.toFixed(1)}m` }
        : petId === 'aureowl'
        ? { lbl: 'Imán / Maná', val: `${st.pickupRadius.toFixed(1)}m · +${st.manaOnHit}✦` }
        : petId === 'chelonio'
        ? { lbl: 'Bloqueo Bala', val: `${st.blockCooldown.toFixed(1)}s` }
        : { lbl: 'Empuje', val: `${st.knockback.toFixed(1)}m` };

    document.getElementById('pet-detail-stats').innerHTML = `
      <div class="pet-stat-box"><span class="pet-stat-lbl">Vida (Golpes)</span><strong class="pet-stat-val">♥ ${st.hp}</strong></div>
      <div class="pet-stat-box"><span class="pet-stat-lbl">Daño</span><strong class="pet-stat-val">⚔ ${st.damage}</strong></div>
      <div class="pet-stat-box"><span class="pet-stat-lbl">Enfriamiento</span><strong class="pet-stat-val">⏳ ${st.cooldown.toFixed(1)}s</strong></div>
      <div class="pet-stat-box"><span class="pet-stat-lbl">${extraStat.lbl}</span><strong class="pet-stat-val">${extraStat.val}</strong></div>
    `;

    document.getElementById('pet-detail-attack').textContent = `${def.attackName} — ${def.attackDesc}`;
    document.getElementById('pet-detail-passive').textContent = `${def.passiveSummary} ${def.lv4Desc}`;
    document.getElementById('pet-detail-rest').textContent = `${def.restIcon} ${def.restFormName}: ${def.restFormDesc}`;
    document.getElementById('pet-detail-tree').textContent = `${def.treeAbilityName} — ${def.treeAbilityDesc}`;

    const msEl = document.getElementById('pet-detail-milestones');
    if (msEl) {
      const pips = [
        { lbl: 'Nv.1', done: prog.unlocked && prog.level >= 1 },
        { lbl: 'Nv.2', done: prog.unlocked && prog.level >= 2 },
        { lbl: 'Nv.3', done: prog.unlocked && prog.level >= 3 },
        { lbl: 'Nv.4+', done: prog.unlocked && prog.level >= 4, gold: true },
        { lbl: 'Nv.5', done: prog.unlocked && prog.level >= 5, gold: true },
        { lbl: '🌳 Árbol', done: prog.treeAwakened, gold: true },
      ];
      msEl.innerHTML = pips
        .map((p) => `<span class="milestone-pip ${p.gold ? 'special' : ''} ${p.done ? 'reached' : ''}">${p.lbl}</span>`)
        .join('');
    }

    const treeHint = document.getElementById('pet-tree-hint');
    if (prog.unlocked && prog.level >= PET_MAX_LEVEL && !prog.treeAwakened) {
      treeHint.textContent = `🌳 Visita el Árbol Sagrado en el centro del Jardín para despertar «${def.treeAbilityName}» (◈ ${PET_TREE_AWAKEN_COST}).`;
      treeHint.classList.remove('hidden');
    } else if (prog.treeAwakened) {
      treeHint.textContent = `🌳✨ ¡Despertar del Árbol activo! Al entrar en descanso activará «${def.treeAbilityName}».`;
      treeHint.classList.remove('hidden');
    } else {
      treeHint.classList.add('hidden');
    }

    const btnAwaken = document.getElementById('btn-pet-awaken');
    const btnUp = document.getElementById('btn-pet-upgrade');
    const btnEquip = document.getElementById('btn-pet-equip');

    if (!prog.unlocked) {
      btnAwaken.classList.remove('hidden');
      btnAwaken.disabled = !save.canUnlockPet(petId);
      btnUp.classList.add('hidden');
      btnEquip.classList.add('hidden');
    } else {
      btnAwaken.classList.add('hidden');
      btnEquip.classList.remove('hidden');
      btnEquip.textContent = isEquipped ? '🐾 Desequipar Mascota' : `🐾 Equipar a ${def.name}`;

      const nextCost = save.getNextPetUpgradeCost(petId);
      if (nextCost !== null) {
        btnUp.classList.remove('hidden');
        document.getElementById('btn-pet-upgrade-text').textContent = `⬆ Mejorar a Nv.${prog.level + 1}`;
        document.getElementById('btn-pet-upgrade-cost').textContent = `◈ ${nextCost}`;
        btnUp.disabled = !save.canUpgradePet(petId);
      } else {
        btnUp.classList.add('hidden');
      }
    }
  }

  renderPetTreeModal() {
    const save = this.game.save;
    const container = document.getElementById('pet-tree-cards');
    if (!container) return;
    container.innerHTML = '';

    for (const petId of PET_IDS) {
      const def = PETS_DATA[petId];
      const prog = save.getPetProgress(petId);
      const card = document.createElement('div');
      card.className = `pet-tree-card ${prog.treeAwakened ? 'done' : prog.unlocked && prog.level >= PET_MAX_LEVEL ? 'ready' : ''}`;

      const statusText = !prog.unlocked
        ? '🔒 Estatua Sellada'
        : prog.treeAwakened
        ? '🌳★ DESPERTADA'
        : prog.level < PET_MAX_LEVEL
        ? `Requiere Nv.5 (Nv.${prog.level})`
        : '✨ ¡Lista para el Árbol!';

      const canWake = save.canTreeAwakenPet(petId);
      const btnText = !prog.unlocked
        ? '🔒 Despierta la estatua primero'
        : prog.treeAwakened
        ? '✓ Habilidad Despertada'
        : prog.level < PET_MAX_LEVEL
        ? `🔒 Sube a Nv.5 (${prog.level}/5)`
        : `🌳 Despertar · ◈ ${PET_TREE_AWAKEN_COST}`;

      card.innerHTML = `
        <div class="pet-tree-card-head">
          <h3>${def.icon} ${def.name}</h3>
          <span class="forger-status-pill ${prog.treeAwakened ? 'done' : ''}">${statusText}</span>
        </div>
        <div class="pet-tree-card-ab">${def.restIcon} ${def.treeAbilityName}</div>
        <p class="pet-tree-card-desc">${def.treeAbilityDesc}</p>
        <button class="btn ${prog.treeAwakened ? 'btn-secondary' : 'btn-ascend'} lobby-full-btn" ${!canWake ? 'disabled' : ''}>${btnText}</button>
      `;

      const btn = card.querySelector('button');
      if (canWake) {
        btn.addEventListener('click', () => {
          this.game.awakenPetTreeAbilityInLobby(petId);
        });
      }
      container.appendChild(card);
    }
  }

  // ==================== SHOOTING GALLERY: WEAPON CODEX ("CÓDICE DE ARMAS") ====================
  _getWeaponThumb(weapon) {
    if (!this.weaponThumbs && this.game?.renderer) {
      this.weaponThumbs = new WeaponThumbnailCache(this.game.renderer);
    }
    return this.weaponThumbs ? this.weaponThumbs.get(weapon) : '';
  }

  _getWeaponKnockbackMeters(w) {
    if (!w) return 0;
    if (w.blastKnockback > 0) return w.blastKnockback;
    if (w.type === 'railgun' && w.knockback > 0) return w.knockback;
    if ((w.type === 'melee_cone' || w.type === 'melee_fan') && w.knockback > 0) return +(w.knockback * 0.18).toFixed(1);
    if (w.knockback > 0) return +(w.knockback * 0.12).toFixed(1);
    return 0;
  }

  closeWeaponCodexDetail() {
    document.getElementById('codex-detail-overlay')?.classList.add('hidden');
  }

  renderWeaponCodexModal() {
    const save = this.game.save;
    const summary = save.getWeaponCodexSummary();
    const sumPill = document.getElementById('codex-summary-pill');
    if (sumPill) {
      sumPill.textContent = `Desbloqueadas: ${summary.unlocked} / ${summary.total}`;
    }

    // 1) Left Category Sidebar ("Todas" + all 16 weapon categories with icons & unlocked counts)
    const sidebar = document.getElementById('codex-categories');
    if (sidebar) {
      sidebar.innerHTML = '';
      const catEntries = [
        { key: 'all', icon: '⭐', label: 'Todas' },
        ...WEAPON_TYPE_ORDER.map((k) => ({
          key: k,
          icon: WEAPON_TYPE_INFO[k]?.icon || '⚔',
          label: WEAPON_TYPE_INFO[k]?.label || k,
        })),
      ];

      for (const cat of catEntries) {
        const inCat = cat.key === 'all'
          ? ALL_CODEX_WEAPONS
          : ALL_CODEX_WEAPONS.filter((w) => w.type === cat.key);
        const unlockedInCat = inCat.filter((w) => save.getWeaponCodexStatus(w).unlocked).length;

        const btn = document.createElement('button');
        btn.className = `codex-cat-btn ${this.selectedCodexCategory === cat.key ? 'active' : ''}`;
        btn.dataset.cat = cat.key;
        btn.innerHTML = `
          <span class="codex-cat-ico">${cat.icon}</span>
          <span class="codex-cat-lbl">${cat.label}</span>
          <span class="codex-cat-cnt">${unlockedInCat}/${inCat.length}</span>
        `;
        btn.addEventListener('click', () => {
          this.game.sound.playUiClick();
          this.selectedCodexCategory = cat.key;
          this.closeWeaponCodexDetail();
          this.renderWeaponCodexModal();
        });
        sidebar.appendChild(btn);
      }
    }

    // 2) Filter & Sort strictly by Rarity -> Alphabetical (es)
    const activeCat = this.selectedCodexCategory;
    const catInfo = activeCat === 'all'
      ? { icon: '⭐', label: 'Todas las Armas' }
      : WEAPON_TYPE_INFO[activeCat] || { icon: '⚔', label: activeCat };

    const catTitleEl = document.getElementById('codex-cat-title');
    if (catTitleEl) catTitleEl.textContent = `${catInfo.icon} ${catInfo.label}`;

    const filtered = activeCat === 'all'
      ? ALL_CODEX_WEAPONS
      : ALL_CODEX_WEAPONS.filter((w) => w.type === activeCat);
    const sorted = sortWeaponsForCodex(filtered);

    const unlockedList = [];
    const lockedList = [];
    for (const w of sorted) {
      const st = save.getWeaponCodexStatus(w);
      if (st.unlocked) unlockedList.push({ weapon: w, status: st });
      else lockedList.push({ weapon: w, status: st });
    }

    // 3) Render "Armas desbloqueadas" section (with rarity-colored border!)
    const unSec = document.getElementById('codex-unlocked-section');
    const unGrid = document.getElementById('codex-unlocked-grid');
    const unCnt = document.getElementById('codex-unlocked-count');
    if (unCnt) unCnt.textContent = `${unlockedList.length}`;
    if (unSec) unSec.classList.toggle('hidden', unlockedList.length === 0);
    if (unGrid) {
      unGrid.innerHTML = '';
      for (const { weapon, status } of unlockedList) {
        unGrid.appendChild(this._createCodexCard(weapon, status));
      }
    }

    // 4) Render "Armas bloqueadas" section (pure-black silhouette 0/10, revealed progress 1..9/10)
    const lkSec = document.getElementById('codex-locked-section');
    const lkGrid = document.getElementById('codex-locked-grid');
    const lkCnt = document.getElementById('codex-locked-count');
    if (lkCnt) lkCnt.textContent = `${lockedList.length}`;
    if (lkSec) lkSec.classList.toggle('hidden', lockedList.length === 0);
    if (lkGrid) {
      lkGrid.innerHTML = '';
      for (const { weapon, status } of lockedList) {
        lkGrid.appendChild(this._createCodexCard(weapon, status));
      }
    }
  }

  _createCodexCard(weapon, status) {
    const thumb = this._getWeaponThumb(weapon);
    const rInfo = RARITY_INFO[weapon.rarity] || RARITY_INFO.common;
    const card = document.createElement('button');
    card.type = 'button';
    card.dataset.weaponId = weapon.id;

    if (status.unlocked) {
      card.className = `codex-weapon-card unlocked codex-rarity-${weapon.rarity}`;
      const badge = status.isGodWeapon
        ? `<span class="codex-corner-badge god" title="Arma de Dios desbloqueada">🏛</span>`
        : `<span class="codex-corner-badge mastered" title="Dominada 10/10">★</span>`;
      card.innerHTML = `
        ${badge}
        <div class="codex-card-art">
          <img src="${thumb}" alt="${weapon.name}" />
        </div>
        <div class="codex-card-name">${weapon.name}</div>
        <div class="codex-card-sub rarity-text-${weapon.rarity}">${rInfo.label}</div>
      `;
    } else {
      const isSilhouette = !status.showArtwork;
      card.className = `codex-weapon-card locked ${isSilhouette ? 'silhouette' : 'discovered'}`;
      const displayName = isSilhouette ? '????' : weapon.name;
      const pct = status.isGodWeapon ? 0 : Math.min(100, Math.round((status.progress / status.max) * 100));
      let barLabel = `${status.progress}/${status.max}`;
      if (status.isGodWeapon) {
        const gName = GODS_DATA[weapon.godId]?.name || 'DIOS';
        barLabel = weapon.isUpgraded ? `🔨 Forja Nv.5 (${gName})` : `🔒 Desbloquea a ${gName}`;
      }
      card.innerHTML = `
        <div class="codex-card-art">
          <img src="${thumb}" alt="${displayName}" />
        </div>
        <div class="codex-card-name">${displayName}</div>
        <div class="codex-card-prog">
          <div class="codex-prog-track"><div class="codex-prog-fill" style="width:${pct}%"></div></div>
          <span class="codex-prog-label">${barLabel}</span>
        </div>
      `;
    }

    card.addEventListener('click', () => {
      this.game.sound.playUiClick();
      this.openWeaponCodexDetail(weapon);
    });
    return card;
  }

  openWeaponCodexDetail(weapon) {
    if (!weapon) return;
    const save = this.game.save;
    const st = save.getWeaponCodexStatus(weapon);
    const rInfo = RARITY_INFO[weapon.rarity] || RARITY_INFO.common;
    const tInfo = WEAPON_TYPE_INFO[weapon.type] || { icon: '⚔', label: 'Arma' };
    const thumb = this._getWeaponThumb(weapon);

    const overlay = document.getElementById('codex-detail-overlay');
    const detailCard = document.getElementById('codex-detail-card');
    if (!overlay || !detailCard) return;

    detailCard.className = `codex-detail-card ${st.unlocked ? `unlocked codex-rarity-${weapon.rarity}` : 'locked'}`;

    const imgEl = document.getElementById('codex-detail-img');
    if (imgEl) {
      imgEl.src = thumb;
      imgEl.classList.toggle('silhouette', !st.showArtwork);
    }

    const nameEl = document.getElementById('codex-detail-name');
    if (nameEl) nameEl.textContent = st.showArtwork ? weapon.name : '????';

    const rarEl = document.getElementById('codex-detail-rarity');
    if (rarEl) {
      if (st.showArtwork) {
        rarEl.textContent = rInfo.label;
        rarEl.className = `rarity-pill rarity-${weapon.rarity}`;
      } else {
        rarEl.textContent = 'BLOQUEADA';
        rarEl.className = 'rarity-pill rarity-common';
      }
    }

    const typeEl = document.getElementById('codex-detail-type');
    if (typeEl) {
      typeEl.textContent = `${tInfo.icon} ${tInfo.label}`;
      typeEl.classList.toggle('firearm', tInfo.category === 'firearm');
    }

    const godTag = document.getElementById('codex-detail-god-tag');
    if (godTag) {
      if (st.isGodWeapon) {
        const gName = GODS_DATA[weapon.godId]?.name || 'DIOS';
        godTag.textContent = weapon.isUpgraded ? `🏛 Reliquia Nv.5 · ${gName}` : `🏛 Arma Divina · ${gName}`;
        godTag.classList.remove('hidden');
      } else {
        godTag.classList.add('hidden');
      }
    }

    const fillEl = document.getElementById('codex-detail-prog-fill');
    const progTxt = document.getElementById('codex-detail-prog-text');
    const pct = st.unlocked ? 100 : st.isGodWeapon ? 0 : Math.min(100, Math.round((st.progress / st.max) * 100));
    if (fillEl) fillEl.style.width = `${pct}%`;
    if (progTxt) {
      if (st.isGodWeapon) {
        const gName = GODS_DATA[weapon.godId]?.name || 'DIOS';
        progTxt.textContent = st.unlocked
          ? `★ Desbloqueada al instante (${st.count > 0 ? `${st.count} incursiones registradas` : 'Arma de Dios'})`
          : weapon.isUpgraded
          ? `🔒 Forja el arma de ${gName} en Nivel 5 con el Forjador Supremo`
          : `🔒 Desbloquea a ${gName} (vence el Crisol Tier 4) para revelarla`;
      } else if (st.mastered) {
        progTxt.textContent = `★ ¡DOMINADA! (${st.count} incursiones · 10/10 completo)`;
      } else {
        progTxt.textContent = `${st.progress} / ${st.max} incursiones distintas (1ª recogida por run)`;
      }
    }

    // Progressive Stats Grid
    const pellets = weapon.pellets && weapon.pellets > 1 ? weapon.pellets : 1;
    const dmgVal = pellets > 1 ? `${weapon.damage}×${pellets}` : `${weapon.damage}`;
    const delaySec = (1 / Math.max(0.1, weapon.fireRate)).toFixed(2);
    const critPct = Math.round((weapon.critChance || 0) * 100);
    const critMult = (weapon.critMult || 1.75).toFixed(2);
    const kbMeters = this._getWeaponKnockbackMeters(weapon);

    const rows = [
      { k: '⚔ Daño', v: st.showCoreStats ? dmgVal : '🔒 (3/10)', locked: !st.showCoreStats },
      { k: '⚡ Cadencia', v: st.showCoreStats ? `${weapon.fireRate.toFixed(2)}/s (${delaySec}s)` : '🔒 (3/10)', locked: !st.showCoreStats },
      { k: '✦ Coste Maná', v: st.showCoreStats ? (weapon.manaCost === 0 ? '0 (Gratis)' : `${weapon.manaCost} ✦`) : '🔒 (3/10)', locked: !st.showCoreStats },
      { k: '🎯 Crítico', v: st.showAdvStats ? `${critPct}% (×${critMult})` : '🔒 (6/10)', locked: !st.showAdvStats },
      { k: '📏 Alcance', v: st.showAdvStats ? `${(weapon.range || 0).toFixed(1)}m` : '🔒 (6/10)', locked: !st.showAdvStats },
      { k: '💨 Empuje', v: st.showAdvStats ? (kbMeters > 0 ? `${kbMeters.toFixed(1)}m` : 'Sin empuje') : '🔒 (6/10)', locked: !st.showAdvStats },
    ];

    const statsEl = document.getElementById('codex-detail-stats');
    if (statsEl) {
      statsEl.innerHTML = rows
        .map(
          (r) => `
        <div class="codex-stat-box ${r.locked ? 'locked' : ''}">
          <span class="codex-stat-k">${r.k}</span>
          <strong class="codex-stat-v">${r.v}</strong>
        </div>
      `
        )
        .join('');
    }

    const specEl = document.getElementById('codex-detail-special');
    if (specEl) {
      if (st.showSpecial) {
        specEl.className = 'codex-detail-special unlocked';
        specEl.innerHTML = `<strong>✨ Efecto Especial:</strong> ${weapon.specialEffect || 'Arma de combate del Panteón.'}`;
      } else if (st.isGodWeapon) {
        const gName = GODS_DATA[weapon.godId]?.name || 'este Dios';
        specEl.className = 'codex-detail-special locked';
        specEl.innerHTML = weapon.isUpgraded
          ? `🔒 <strong>Bloqueada:</strong> Forja el arma de ${gName} a Nivel 5 en el Forjador Supremo para revelar su ficha completa y habilitarla en cofres e incursiones.`
          : `🔒 <strong>Bloqueada:</strong> Libera a ${gName} venciendo el Crisol Tier 4 para revelar su ficha completa y habilitarla en cofres.`;
      } else {
        specEl.className = 'codex-detail-special locked';
        specEl.innerHTML = `🔒 <strong>Efecto Especial bloqueado:</strong> Recoge esta arma en <strong>${Math.max(0, st.max - st.progress)}</strong> incursiones distintas más para completar el registro 10/10 y desbloquearla con su borde de rareza.`;
      }
    }

    const msEl = document.getElementById('codex-detail-milestones');
    if (msEl) {
      if (st.isGodWeapon) {
        msEl.innerHTML = `
          <span class="milestone-pip special ${st.unlocked ? 'reached' : ''}">🏛 ${st.unlocked ? 'Arma de Dios · 100% Revelada' : 'Bloqueada hasta desbloquear'}</span>
        `;
      } else {
        const pips = [
          { lbl: '1/10 Aspecto', done: st.showArtwork },
          { lbl: '3/10 Daño/Maná', done: st.showCoreStats },
          { lbl: '6/10 Crít/Empuje', done: st.showAdvStats },
          { lbl: '10/10 Dominada ★', done: st.showSpecial, gold: true },
        ];
        msEl.innerHTML = pips
          .map((p) => `<span class="milestone-pip ${p.gold ? 'special' : ''} ${p.done ? 'reached' : ''}">${p.lbl}</span>`)
          .join('');
      }
    }

    overlay.classList.remove('hidden');
  }

  // ==================== PHASE 2: STORE, ACCOUNT, CLOUD CONFLICT, REVIVE & AD SIMULATOR ====================

  syncStoreBadge() {
    const supported = this.game.platform.storeSupported();
    const titleBtn = document.getElementById('btn-title-store');
    const lobbyBtn = document.getElementById('btn-lobby-store');
    if (titleBtn) titleBtn.classList.toggle('hidden', !supported);
    if (lobbyBtn) lobbyBtn.classList.toggle('hidden', !supported);
    if (!supported) return;

    const dailySt = this.game.ads.getPlacementStatus(AD_PLACEMENTS.DAILY_ESSENCE_CHEST);
    const inboxCount = this.game.store.getUnclaimedInboxCount();
    const hasNotif = dailySt.available || inboxCount > 0;

    document.getElementById('title-store-badge')?.classList.toggle('hidden', !hasNotif);
    document.getElementById('lobby-store-badge')?.classList.toggle('hidden', !hasNotif);

    const tabBadge = document.getElementById('store-inbox-tab-badge');
    if (tabBadge) {
      tabBadge.textContent = `${inboxCount}`;
      tabBadge.classList.toggle('hidden', inboxCount <= 0);
    }
  }

  syncAccountBadges(snap) {
    if (!snap) return;
    const dotState =
      snap.syncState === 'offline'
        ? 'offline'
        : snap.syncState === 'conflict' || snap.syncState === 'error'
        ? 'warn'
        : snap.syncState === 'syncing'
        ? 'syncing'
        : snap.authMode !== 'guest'
        ? 'synced'
        : 'guest';

    for (const dotId of ['title-sync-dot', 'lobby-sync-dot']) {
      const el = document.getElementById(dotId);
      if (el) el.className = `sync-dot ${dotState}`;
    }

    const labelText =
      snap.syncState === 'offline'
        ? '📡 Offline'
        : snap.authMode !== 'guest'
        ? `☁️ ${snap.displayName}`
        : '👤 Cuenta';

    const titleLbl = document.getElementById('title-account-label');
    const lobbyLbl = document.getElementById('lobby-account-label');
    if (titleLbl) titleLbl.textContent = labelText;
    if (lobbyLbl) lobbyLbl.textContent = labelText;

    if (this.game.accountOverlayOpen) {
      this.renderAccountModal();
    }
  }

  openStoreModal(tab = 'featured') {
    if (tab) this.activeStoreTab = tab;
    this.renderStoreModal();
    this.modalStore?.classList.remove('hidden');
  }

  closeStoreModal() {
    this.modalStore?.classList.add('hidden');
  }

  showStoreToast(msg, isErr = false) {
    const el = document.getElementById('store-toast');
    if (!el) return;
    el.textContent = msg;
    el.className = `store-toast ${isErr ? 'error' : 'success'}`;
    if (this._storeToastTimer) clearTimeout(this._storeToastTimer);
    this._storeToastTimer = setTimeout(() => {
      el.classList.add('hidden');
    }, 4200);
  }

  renderStoreModal() {
    const online = this.game.platform.isOnline();
    const save = this.game.save;
    const store = this.game.store;

    const essEl = document.getElementById('store-essence-val');
    if (essEl) essEl.textContent = `${save.data.essence}`;

    const connPill = document.getElementById('store-conn-pill');
    if (connPill) {
      connPill.className = `conn-pill ${online ? 'online' : 'offline'}`;
      connPill.textContent = online ? '🟢 En línea' : '📡 Sin conexión';
    }
    document.getElementById('store-offline-banner')?.classList.toggle('hidden', online);

    // Daily Essence Chest Strip (+250 ◈)
    const dailyBtn = document.getElementById('btn-store-daily-chest');
    const dailySub = document.getElementById('store-daily-sub');
    const dailySt = this.game.ads.getPlacementStatus(AD_PLACEMENTS.DAILY_ESSENCE_CHEST);
    if (dailyBtn && dailySub) {
      dailyBtn.classList.toggle('pass-instant', Boolean(dailySt.instant));
      if (dailySt.instant) {
        dailyBtn.disabled = false;
        dailyBtn.textContent = `🛡️ Reclamar +${DAILY_CHEST_ESSENCE} ◈ (Instantáneo)`;
        dailySub.textContent = 'Pase Sin Anuncios activo · ¡Disponible 1 vez al día incluso sin internet!';
      } else if (dailySt.available) {
        dailyBtn.disabled = false;
        dailyBtn.textContent = `🎬 Ver Anuncio · +${DAILY_CHEST_ESSENCE} ◈`;
        dailySub.textContent = 'Disponible 1 vez al día · Gratis viendo un anuncio recompensado.';
      } else if (dailySt.reason === 'offline') {
        dailyBtn.disabled = true;
        dailyBtn.textContent = '📡 Requiere Internet';
        dailySub.textContent = 'Sin conexión para anuncios · El Pase Sin Anuncios permite reclamarlo offline.';
      } else {
        dailyBtn.disabled = true;
        dailyBtn.textContent = '✓ Reclamado Hoy';
        dailySub.textContent = 'Vuelve mañana para tu siguiente Cofre Diario de Esencia (+250 ◈).';
      }
    }

    // Active Store Tab Styling
    document.querySelectorAll('.store-tab-btn').forEach((btn) => {
      btn.classList.toggle('active', btn.dataset.storeTab === this.activeStoreTab);
    });

    const gridEl = document.getElementById('store-products-grid');
    const inboxView = document.getElementById('store-inbox-view');
    const isInbox = this.activeStoreTab === 'inbox';
    gridEl?.classList.toggle('hidden', isInbox);
    inboxView?.classList.toggle('hidden', !isInbox);

    const billingNote = document.getElementById('store-billing-note');
    if (billingNote) {
      billingNote.textContent =
        this.game.platform.platform === 'android'
          ? 'Google Play Billing / RevenueCat · Entregas verificadas en nube'
          : 'Modo Simulador Local (Web/Pruebas) · Play Billing / RevenueCat listo para Fase 3';
    }

    if (isInbox) {
      this._renderStoreInbox();
      this.syncStoreBadge();
      return;
    }

    // Populate Product Cards for Featured / Essence / Gods tabs
    let items = [];
    if (this.activeStoreTab === 'featured') items = STORE_FEATURED_PRODUCTS;
    else if (this.activeStoreTab === 'essence') items = STORE_ESSENCE_PACKS;
    else if (this.activeStoreTab === 'gods') items = getAllGodDirectProducts();

    if (gridEl) {
      gridEl.className = `store-products-grid tab-${this.activeStoreTab}`;
      gridEl.innerHTML = '';
      for (const prod of items) {
        const owned = store.isProductOwned(prod);
        const card = document.createElement('div');
        card.className = `store-product-card ${owned ? 'owned' : ''} ${prod.id === 'aog_remove_ads_pass' ? 'featured-hero' : ''}`;
        card.dataset.productId = prod.id;

        const badgeHtml = prod.badge
          ? `<span class="store-product-badge">${prod.badge}</span>`
          : '';

        const btnLabel = owned
          ? '✓ Ya en tu cuenta'
          : !online
          ? `📡 Offline (${prod.priceDisplay})`
          : `🛒 ${prod.priceDisplay}`;

        card.innerHTML = `
          ${badgeHtml}
          <div class="store-product-top">
            <div class="store-product-icon">${prod.icon}</div>
            <div class="store-product-titles">
              <h3>${prod.name}</h3>
              <span class="store-product-sub">${prod.oneTime ? 'Compra única permanente' : 'Consumible · Entrega inmediata'}</span>
            </div>
          </div>
          <p class="store-product-desc">${prod.description}</p>
          <button class="btn ${owned ? 'btn-secondary' : 'btn-primary'} lobby-full-btn store-buy-btn" type="button" ${owned || !online ? 'disabled' : ''}>
            ${btnLabel}
          </button>
        `;

        const buyBtn = card.querySelector('.store-buy-btn');
        if (!owned && buyBtn) {
          buyBtn.addEventListener('click', () => {
            this.game.purchaseStoreProduct(prod.id);
          });
        }
        gridEl.appendChild(card);
      }
    }

    this.syncStoreBadge();
  }

  _renderStoreInbox() {
    const listEl = document.getElementById('store-inbox-list');
    if (!listEl) return;
    const inbox = this.game.save.data.inbox || [];
    const unclaimed = inbox.filter((m) => m && !m.claimed);
    const claimed = inbox.filter((m) => m && m.claimed).slice(0, 4);

    if (unclaimed.length === 0 && claimed.length === 0) {
      listEl.innerHTML = `<div class="store-inbox-empty">📭 Tu buzón está vacío. Aquí aparecerán tus compras de la Tienda Web y recompensas del Panteón.</div>`;
      return;
    }

    listEl.innerHTML = '';
    const ordered = [...unclaimed, ...claimed];
    for (const item of ordered) {
      const row = document.createElement('div');
      row.className = `store-inbox-row ${item.claimed ? 'claimed' : 'unclaimed'}`;
      row.dataset.inboxId = item.id;

      const rewardTags = [];
      if (item.reward?.essence > 0) rewardTags.push(`+${item.reward.essence} ◈`);
      if (item.reward?.removeAds) rewardTags.push('🛡️ Pase Sin Anuncios');
      if (item.reward?.godId) rewardTags.push(`⚡ ${GODS_DATA[item.reward.godId]?.name || item.reward.godId}`);
      if (item.reward?.unlockPrayerStatue) rewardTags.push('🗿 Estatua de la Plegaria');

      const info = document.createElement('div');
      info.className = 'store-inbox-info';
      const titleEl = document.createElement('strong');
      titleEl.textContent = item.title || 'Entrega del Panteón';
      const descEl = document.createElement('p');
      descEl.textContent = item.description || rewardTags.join(' · ') || 'Recompensa lista para reclamar';
      const tagEl = document.createElement('span');
      tagEl.className = 'store-inbox-tags';
      tagEl.textContent = rewardTags.join(' · ') || 'Regalo';
      info.appendChild(titleEl);
      info.appendChild(descEl);
      info.appendChild(tagEl);

      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = `btn btn-sm ${item.claimed ? 'btn-ghost' : 'btn-primary'}`;
      btn.disabled = Boolean(item.claimed);
      btn.textContent = item.claimed ? '✓ Reclamado' : '🎁 Reclamar';
      if (!item.claimed) {
        btn.addEventListener('click', () => {
          const res = this.game.store.claimInboxMessage(item.id);
          if (!res.ok) {
            this.game.sound.playTrapWarning();
            this.showStoreToast(res.error || 'No se pudo reclamar.', true);
            return;
          }
          this.game.sound.playVictory();
          const parts = res.summary?.grantedParts?.join(' · ') || 'Recompensa recibida';
          this.showStoreToast(`📬 ¡Reclamado! ${parts}`, false);
          this.syncStoreBadge();
          this.renderStoreModal();
          if (this.game.state === GAME_STATES.LOBBY || this.game.state === GAME_STATES.LOBBY_MODAL) {
            this.game.lobby?.syncAllGods(this.game.save, this.game.lobbyPhase === 'roaming' ? this.game.player.godId : null);
            this.renderLobby();
          }
        });
      }

      row.appendChild(info);
      row.appendChild(btn);
      listEl.appendChild(row);
    }
  }

  openAccountModal() {
    this.renderAccountModal();
    this.modalAccount?.classList.remove('hidden');
  }

  closeAccountModal() {
    this.modalAccount?.classList.add('hidden');
  }

  showAccountToast(msg, isErr = false) {
    const el = document.getElementById('account-toast');
    if (!el) return;
    el.textContent = msg;
    el.className = `store-toast ${isErr ? 'error' : 'success'}`;
    if (this._accountToastTimer) clearTimeout(this._accountToastTimer);
    this._accountToastTimer = setTimeout(() => {
      el.classList.add('hidden');
    }, 4500);
  }

  renderAccountModal() {
    const snap = this.game.cloud.getStatusSnapshot();
    const isLinked = snap.authMode && snap.authMode !== 'guest';

    const pill = document.getElementById('account-sync-pill');
    if (pill) {
      if (!snap.online) {
        pill.className = 'conn-pill offline';
        pill.textContent = '📡 Modo Offline';
      } else if (snap.syncState === 'syncing') {
        pill.className = 'conn-pill syncing';
        pill.textContent = '⏳ Sincronizando...';
      } else if (snap.syncState === 'conflict') {
        pill.className = 'conn-pill warn';
        pill.textContent = '⚠️ Conflicto';
      } else if (snap.syncState === 'synced') {
        pill.className = 'conn-pill online';
        pill.textContent = '☁️ Sincronizado';
      } else {
        pill.className = 'conn-pill online';
        pill.textContent = '🟢 Guardado Local';
      }
    }

    const nameEl = document.getElementById('account-display-name');
    const subEl = document.getElementById('account-status-line');
    const pidEl = document.getElementById('account-player-id');
    const lastSyncEl = document.getElementById('account-last-sync');
    if (nameEl) nameEl.textContent = isLinked ? snap.displayName : 'Invitado del Panteón';
    if (subEl) {
      subEl.textContent = isLinked
        ? `Cuenta vinculada (${snap.email}) · ${snap.platformLabel}`
        : `Sesión Invitado (sin registro obligatorio) · ${snap.platformLabel}`;
    }
    if (pidEl) pidEl.textContent = snap.playerId;
    if (lastSyncEl) {
      const ts = snap.lastCloudSyncAt
        ? new Date(snap.lastCloudSyncAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' })
        : 'Pendiente';
      lastSyncEl.textContent = `Rev. #${snap.saveRevision} · Última nube: ${ts}`;
    }

    const syncBtn = document.getElementById('btn-account-sync-now');
    if (syncBtn) syncBtn.disabled = !snap.online;

    const authBox = document.getElementById('account-auth-box');
    const linkedBox = document.getElementById('account-linked-box');
    authBox?.classList.toggle('hidden', isLinked);
    linkedBox?.classList.toggle('hidden', !isLinked);

    if (isLinked) {
      const linkedEmailEl = document.getElementById('account-linked-email');
      if (linkedEmailEl) linkedEmailEl.textContent = snap.email || snap.displayName;
    } else {
      const isLinkTab = this.accountAuthMode === 'link';
      document.getElementById('btn-auth-mode-link')?.classList.toggle('active', isLinkTab);
      document.getElementById('btn-auth-mode-signin')?.classList.toggle('active', !isLinkTab);
      const hintEl = document.getElementById('account-auth-hint');
      const submitBtn = document.getElementById('btn-account-submit-auth');
      if (hintEl) {
        hintEl.textContent = isLinkTab
          ? 'Crea o vincula tu correo para respaldar tu progreso actual y llevar tus dioses y compras a Android, Web, Steam o Epic.'
          : 'Inicia sesión en una cuenta existente para descargar tu progreso de la nube (si hay diferencias, podrás elegir cuál conservar).';
      }
      if (submitBtn) {
        submitBtn.textContent = isLinkTab ? '☁️ Vincular y Guardar Progreso' : '🔑 Iniciar Sesión';
        submitBtn.disabled = !snap.online;
      }
    }

    const backendNote = document.getElementById('account-backend-note');
    if (backendNote) {
      backendNote.textContent = snap.supabaseConfigured
        ? 'Backend activo: Supabase PostgreSQL + Auth (RLS)'
        : 'Backend: Simulador Nube Local · Configura VITE_SUPABASE_URL y VITE_SUPABASE_ANON_KEY para Supabase real';
    }
  }

  openConflictModal(conflict) {
    if (!conflict || !this.modalCloudConflict) return;
    const fmt = (s, ts) => {
      const dateStr = ts ? new Date(ts).toLocaleString() : '—';
      return `
        <div><span>ID Jugador</span><strong>${s.playerId}</strong></div>
        <div><span>Esencia Divina</span><strong>◈ ${s.essence}</strong></div>
        <div><span>Dioses Despertados</span><strong>${s.unlockedGods} / ${GOD_IDS.length}</strong></div>
        <div><span>Victorias / Runs</span><strong>${s.victories} / ${s.runsPlayed}</strong></div>
        <div><span>Pase Sin Anuncios</span><strong>${s.removeAds ? '🛡️ Activo' : 'No'}</strong></div>
        <div><span>Revisión</span><strong>#${s.saveRevision} · ${dateStr}</strong></div>
      `;
    };
    const locEl = document.getElementById('conflict-local-details');
    const cldEl = document.getElementById('conflict-cloud-details');
    if (locEl) locEl.innerHTML = fmt(conflict.localSummary, conflict.localUpdatedAt);
    if (cldEl) cldEl.innerHTML = fmt(conflict.cloudSummary, conflict.cloudUpdatedAt);
    this.modalCloudConflict.classList.remove('hidden');
  }

  closeConflictModal() {
    this.modalCloudConflict?.classList.add('hidden');
  }

  // ==================== SECOND CHANCE REVIVE MODAL ====================

  renderReviveModal() {
    const adSt = this.game.ads.getPlacementStatus(AD_PLACEMENTS.REVIVE_RUN, {
      usedThisRun: this.game.reviveUsedThisRun,
    });
    const btnAd = document.getElementById('btn-revive-ad');
    const adTxt = document.getElementById('revive-ad-text');
    const adBadge = document.getElementById('revive-ad-badge');
    const btnEss = document.getElementById('btn-revive-essence');
    const essTxt = document.getElementById('revive-essence-text');
    const essCost = document.getElementById('revive-essence-cost');
    const noteEl = document.getElementById('revive-status-note');

    if (btnAd && adTxt && adBadge) {
      btnAd.classList.toggle('pass-instant', Boolean(adSt.instant));
      if (adSt.instant) {
        btnAd.disabled = false;
        adTxt.textContent = '🛡️ Revivir al Instante (Pase Sin Anuncios)';
        adBadge.textContent = 'GRATIS · OFFLINE';
      } else if (adSt.available) {
        btnAd.disabled = false;
        adTxt.textContent = '🎬 Revivir Ahora (Ver Anuncio)';
        adBadge.textContent = '1× / Run';
      } else {
        btnAd.disabled = true;
        adTxt.textContent = '📡 Revivir con Anuncio (Sin conexión)';
        adBadge.textContent = 'OFFLINE';
      }
    }

    // Smart Offline Fallback: when offline without Remove-Ads Pass, offer clean 150 ◈ Essence revive!
    if (btnEss && essTxt && essCost) {
      const showOfflineFallback = adSt.reason === 'offline';
      btnEss.classList.toggle('hidden', !showOfflineFallback);
      if (showOfflineFallback) {
        const hasEnough = this.game.save.data.essence >= OFFLINE_REVIVE_ESSENCE_COST;
        btnEss.disabled = !hasEnough;
        essTxt.textContent = hasEnough
          ? '◈ Revivir Offline con Esencia'
          : `◈ Esencia insuficiente (${this.game.save.data.essence}/${OFFLINE_REVIVE_ESSENCE_COST})`;
        essCost.textContent = `◈ ${OFFLINE_REVIVE_ESSENCE_COST}`;
      }
    }

    if (noteEl) {
      if (adSt.reason === 'offline') {
        noteEl.textContent = '📡 Sin internet para anuncios. Puedes usar 150 ◈ de Esencia o terminar la incursión sin perder tu botín.';
        noteEl.className = 'ad-status-note';
      } else {
        noteEl.className = 'ad-status-note hidden';
      }
    }
    this.updateReviveCountdown(this.game.reviveTimer || 8.0, 8.0);
  }

  updateReviveCountdown(remaining, total = 8.0) {
    const pct = Math.max(0, Math.min(100, (remaining / Math.max(0.1, total)) * 100));
    const fill = document.getElementById('revive-timer-fill');
    const txt = document.getElementById('revive-timer-text');
    if (fill) fill.style.width = `${pct}%`;
    if (txt) txt.textContent = `${Math.max(0, remaining).toFixed(1)}s`;
  }

  setReviveStatus(msg, isErr = false) {
    const noteEl = document.getElementById('revive-status-note');
    if (!noteEl) return;
    noteEl.textContent = msg;
    noteEl.className = `ad-status-note ${isErr ? 'error' : ''}`;
  }

  // ==================== ENDGAME +50% ESSENCE REWARDED AD ====================

  syncEndgameAdButton(customErr = null) {
    const btn = document.getElementById('btn-endgame-ad-bonus');
    const txt = document.getElementById('endgame-ad-bonus-text');
    const meta = document.getElementById('endgame-ad-bonus-meta');
    const note = document.getElementById('endgame-ad-note');
    if (!btn || !txt || !meta || !note) return;

    const earned = Math.floor(this.game.lastRunEssenceEarned || 0);
    if (!this.game.ads.isSupportedOnPlatform() || earned <= 0) {
      btn.classList.add('hidden');
      note.classList.add('hidden');
      return;
    }

    const bonus = Math.max(15, Math.round(earned * 0.5));
    if (this.game.lastRunBonusClaimed) {
      btn.classList.remove('hidden');
      btn.classList.remove('pass-instant');
      btn.disabled = true;
      txt.textContent = `✓ Bonus +50% Reclamado (+${bonus} ◈)`;
      meta.textContent = 'APLICADO';
      note.classList.add('hidden');
      return;
    }

    const st = this.game.ads.getPlacementStatus(AD_PLACEMENTS.ENDGAME_ESSENCE);
    btn.classList.remove('hidden');
    btn.classList.toggle('pass-instant', Boolean(st.instant));
    btn.disabled = !st.available;
    meta.textContent = `${st.remaining}/${st.max} hoy`;

    if (st.instant) {
      txt.textContent = `🛡️ +50% Esencia Extra (+${bonus} ◈ · Sin Anuncios)`;
    } else if (st.available) {
      txt.textContent = `🎬 +50% Esencia Extra (+${bonus} ◈ · Ver Anuncio)`;
    } else if (st.reason === 'offline') {
      txt.textContent = `📡 +50% Esencia Extra (Sin conexión)`;
    } else {
      txt.textContent = '⏳ Límite diario de Bonus +50% alcanzado';
    }

    if (customErr) {
      note.textContent = customErr;
      note.classList.remove('hidden');
    } else if (st.reason === 'offline') {
      note.textContent = '📡 Sin internet para anuncios · Con Pase Sin Anuncios funciona incluso offline.';
      note.classList.remove('hidden');
    } else {
      note.classList.add('hidden');
    }
  }

  applyEndgameBonusUI(baseEssence, bonus) {
    const essEl = document.getElementById('endgame-essence');
    if (essEl) {
      essEl.textContent = `+${Math.floor(baseEssence + bonus)} ◈ (+${bonus} BONUS!)`;
    }
    this.syncEndgameAdButton();
  }

  // ==================== DEV / WEB 3s INTERACTIVE REWARDED AD SIMULATOR ====================

  runDevAdSimulator({ title = 'Anuncio Recompensado', rewardText = '', durationSec = 3 } = {}) {
    return new Promise((resolve) => {
      if (!this.modalAdSimulator) {
        resolve(true);
        return;
      }
      const titleEl = document.getElementById('ad-sim-title');
      const rewardEl = document.getElementById('ad-sim-reward-text');
      const fillEl = document.getElementById('ad-sim-progress-fill');
      const countEl = document.getElementById('ad-sim-countdown');

      if (titleEl) titleEl.textContent = title;
      if (rewardEl) rewardEl.textContent = rewardText || 'Recompensa garantizada al completar el anuncio';
      if (fillEl) fillEl.style.width = '0%';
      if (countEl) countEl.textContent = `Recompensa en ${durationSec.toFixed(1)}s...`;

      this.modalAdSimulator.classList.remove('hidden');

      const totalMs = Math.max(400, durationSec * 1000);
      const startedAt = performance.now();
      let settled = false;

      const finish = (completed) => {
        if (settled) return;
        settled = true;
        clearInterval(timerId);
        this._adSimCancelFn = null;
        this.modalAdSimulator.classList.add('hidden');
        resolve(completed);
      };

      this._adSimCancelFn = () => {
        this.game.sound.playUiClick();
        finish(false);
      };

      const timerId = setInterval(() => {
        const elapsed = performance.now() - startedAt;
        const pct = Math.min(100, (elapsed / totalMs) * 100);
        const remSec = Math.max(0, (totalMs - elapsed) / 1000);
        if (fillEl) fillEl.style.width = `${pct}%`;
        if (countEl) {
          countEl.textContent =
            remSec > 0 ? `Recompensa en ${remSec.toFixed(1)}s...` : '✅ ¡Recompensa lista!';
        }
        if (elapsed >= totalMs) {
          finish(true);
        }
      }, 50);
    });
  }
}


