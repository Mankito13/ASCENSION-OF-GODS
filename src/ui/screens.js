// Screen & Modal UI Controller: Title, Sanctuary (God Selection + Lv1-5 + Lv5 Forge),
// Chest Weapon Comparison Modal, Pause Menu, and Victory/Defeat Run Summary.

import { GODS_DATA, GOD_IDS, getGodStatsAtLevel } from '../data/gods.js';
import { getGodLoreInteraction } from '../data/godDialogues.js';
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
  GOD_UNLOCK_CONFIG,
  RUN_MODES,
  TORMENT_LEVELS,
  PRAYER_STATUE_CONFIG,
} from '../core/constants.js';
import { LOBBY_GOD_SPOTS, MERCHANT_LOBBY_QUOTES } from '../world/lobby.js';
import { WeaponThumbnailCache } from './weaponThumbnails.js';
import { getWeaponSkinPortraitUrl } from './modelPreviewer.js';
import { SeasonOneUIController } from './battlePassUI.js';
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
import {
  t,
  isEnglish,
  getLanguage,
  locRarity,
  locWeaponType,
  locWeapon,
  locGod,
  locGodQuote,
  locPet,
  locBlessing,
  locTorment,
  locStoreProduct,
  locMerchantQuote,
} from '../i18n/i18n.js';

const STORE_RELIC_SVGS = {
  aog_remove_ads_pass: `<svg viewBox="0 0 110 92" class="store-hero-svg" fill="none" aria-hidden="true">
    <defs><linearGradient id="aog-shg" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="#fff0a8"/><stop offset="55%" stop-color="#f0b232"/><stop offset="100%" stop-color="#a86310"/></linearGradient></defs>
    <path d="M18 40 C8 30 6 19 16 14 C24 22 30 28 36 33" fill="#ffe694" stroke="#241407" stroke-width="2.5"/>
    <path d="M92 40 C102 30 104 19 94 14 C86 22 80 28 74 33" fill="#ffe694" stroke="#241407" stroke-width="2.5"/>
    <path d="M55 10 L86 21 V48 C86 67 71 79 55 86 C39 79 24 67 24 48 V21 Z" fill="url(#aog-shg)" stroke="#241407" stroke-width="3"/>
    <path d="M55 18 L78 27 V47 C78 61 67 71 55 77 C43 71 32 61 32 47 V27 Z" fill="#1e293b" stroke="#ffd86b" stroke-width="2"/>
    <path d="M44 47 L52 55 L68 37" stroke="#4ade80" stroke-width="5.5" stroke-linecap="round" stroke-linejoin="round"/>
    <circle cx="84" cy="70" r="14" fill="#0ea5e9" stroke="#241407" stroke-width="2.5"/>
    <polygon points="84,61 91,70 84,79 77,70" fill="#e0f2fe" stroke="#0c4a6e" stroke-width="1.5"/>
  </svg>`,
  aog_starter_bundle: `<svg viewBox="0 0 120 92" class="store-hero-svg" fill="none" aria-hidden="true">
    <circle cx="44" cy="48" r="30" fill="#1e3a5f" stroke="#241407" stroke-width="3"/>
    <circle cx="44" cy="48" r="24" fill="#2563eb" fill-opacity="0.35" stroke="#60a5fa" stroke-width="2"/>
    <path d="M46 27 L34 50 H45 L41 69 L56 44 H45 Z" fill="#fde047" stroke="#241407" stroke-width="2.3" stroke-linejoin="round"/>
    <rect x="74" y="42" width="24" height="34" rx="4" fill="#f5e6c4" stroke="#241407" stroke-width="2.5"/>
    <path d="M70 42 H102 L96 32 H76 Z" fill="#f5c044" stroke="#241407" stroke-width="2.5"/>
    <circle cx="86" cy="24" r="7" fill="#38bdf8" stroke="#241407" stroke-width="2.2"/>
    <circle cx="96" cy="72" r="13" fill="#f59e0b" stroke="#241407" stroke-width="2.4"/>
    <text x="96" y="76" text-anchor="middle" fill="#211203" font-size="12" font-weight="900">◈</text>
  </svg>`,
  aog_essence_1000: `<svg viewBox="0 0 80 72" class="store-ess-svg" fill="none" aria-hidden="true">
    <polygon points="40,8 57,34 40,64 23,34" fill="#38bdf8" stroke="#1e293b" stroke-width="3"/>
    <polygon points="40,8 57,34 40,39" fill="#bae6fd" opacity="0.75"/>
    <polygon points="22,34 30,48 22,60 13,48" fill="#0ea5e9" stroke="#1e293b" stroke-width="2.5"/>
  </svg>`,
  aog_essence_3200: `<svg viewBox="0 0 84 72" class="store-ess-svg" fill="none" aria-hidden="true">
    <polygon points="24,22 36,42 24,62 12,42" fill="#0284c7" stroke="#1e293b" stroke-width="2.6"/>
    <polygon points="60,22 72,42 60,62 48,42" fill="#0284c7" stroke="#1e293b" stroke-width="2.6"/>
    <polygon points="42,6 60,36 42,66 24,36" fill="#38bdf8" stroke="#1e293b" stroke-width="3"/>
    <polygon points="42,6 60,36 42,41" fill="#e0f2fe" opacity="0.82"/>
  </svg>`,
  aog_essence_8500: `<svg viewBox="0 0 88 74" class="store-ess-svg" fill="none" aria-hidden="true">
    <path d="M26 24 H62 L56 64 H32 Z" fill="#e59d28" stroke="#241407" stroke-width="3"/>
    <path d="M24 28 C14 28 14 48 27 48 M64 28 C74 28 74 48 61 48" stroke="#241407" stroke-width="3.5" stroke-linecap="round"/>
    <polygon points="44,4 56,22 44,32 32,22" fill="#38bdf8" stroke="#0c4a6e" stroke-width="2.4"/>
    <polygon points="29,12 37,24 29,31 21,24" fill="#67e8f9" stroke="#0c4a6e" stroke-width="2"/>
    <polygon points="59,12 67,24 59,31 51,24" fill="#facc15" stroke="#713f12" stroke-width="2"/>
    <rect x="28" y="38" width="32" height="8" fill="#ffe694" stroke="#241407" stroke-width="2"/>
  </svg>`,
  aog_essence_20000: `<svg viewBox="0 0 92 74" class="store-ess-svg" fill="none" aria-hidden="true">
    <path d="M16 56 L22 24 L37 38 L46 14 L55 38 L70 24 L76 56 Z" fill="#f7c84b" stroke="#241407" stroke-width="3" stroke-linejoin="round"/>
    <rect x="16" y="54" width="60" height="12" rx="4" fill="#d98a18" stroke="#241407" stroke-width="3"/>
    <polygon points="46,24 53,36 46,47 39,36" fill="#38bdf8" stroke="#0c4a6e" stroke-width="2"/>
    <circle cx="29" cy="46" r="4.5" fill="#f43f5e" stroke="#241407" stroke-width="1.8"/>
    <circle cx="63" cy="46" r="4.5" fill="#22c55e" stroke="#241407" stroke-width="1.8"/>
    <circle cx="46" cy="11" r="4.5" fill="#fef08a" stroke="#241407" stroke-width="1.8"/>
  </svg>`,
};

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
    this.activePauseTab = 'visual'; // 'visual' | 'audio' | 'game' | 'controls'
    this.activeAccountTab = 'profile'; // 'profile' | 'auth' | 'backup'
    this.accountAuthMode = 'link'; // 'link' | 'signin'
    this._storeToastTimer = null;
    this._accountToastTimer = null;
    this._adSimCancelFn = null;
    this._lastEndgamePayload = null;
    this._lastCodexDetailWeapon = null;
    this._pauseSettingsOnly = false;
    this.activeSteleTab = 'stats'; // 'stats' | 'skills' | 'lore'
    this.weaponThumbs = null;

    this.activeWeaponSource = null; // { sourceType: 'chest' | 'ground' | 'shop' | 'altar', ref, weapon }
    this.activeBlessingChoices = [];
    this.activeBlessingCallback = null;
    this._bindEvents();
    this.seasonUI = new SeasonOneUIController(this);
  }

  openBattlePassModal(initialTab = 'rewards') {
    this.seasonUI?.openBattlePassModal(initialTab);
  }

  closeBattlePassModal() {
    this.seasonUI?.closeBattlePassModal();
  }

  open3DPreviewModal(opts) {
    this.seasonUI?.open3DPreviewModal(opts);
  }

  close3DPreviewModal() {
    this.seasonUI?.close3DPreviewModal();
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

    // Global Language Toggle Buttons (Title Corner + Pause/Settings Modal)
    document.querySelectorAll('.lang-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        const lang = btn.dataset.lang;
        if (!lang) return;
        this.game.sound.ensureContext();
        this.game.sound.playUiClick();
        this.game.setLanguage(lang);
      });
    });

    // Olympus 3-Theme Switcher (Title Screen quick SVG button + Settings 3-button row)
    document.getElementById('btn-title-theme')?.addEventListener('click', () => {
      this.game.sound.ensureContext();
      this.game.sound.playUiClick();
      this.game.cycleUiTheme();
    });
    document.querySelectorAll('.theme-mode-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        const theme = btn.dataset.uiTheme;
        if (!theme) return;
        this.game.sound.ensureContext();
        this.game.sound.playUiClick();
        this.game.setUiTheme(theme, true);
      });
    });

    // Settings 4-Tab Switcher & Close X Button (Propuesta A · Sanctum del Olimpo)
    document.querySelectorAll('.pause-tab-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        const tab = btn.dataset.pauseTab;
        if (!tab) return;
        this.game.sound.ensureContext();
        this.game.sound.playUiClick();
        this.activePauseTab = tab;
        this._syncPauseTabsUI();
      });
    });
    document.getElementById('btn-pause-close-x')?.addEventListener('click', () => {
      this.game.sound.playUiClick();
      if (this._pauseSettingsOnly || this.game.settingsOverlayOpen) {
        this.game.closeSettingsOverlay();
      } else {
        this.game.togglePause();
      }
    });

    // Customizable Touch Controls (Scale, Opacity, Drag-and-Resize Editor & Reset)
    document.getElementById('pause-touch-scale')?.addEventListener('input', (e) => {
      const pct = Math.max(75, Math.min(135, Number(e.target.value) || 100));
      const valEl = document.getElementById('pause-touch-scale-val');
      if (valEl) valEl.textContent = `${pct}%`;
      this.game.touchControls?.setGlobalTouchScale(pct / 100, true);
    });
    document.getElementById('pause-touch-opacity')?.addEventListener('input', (e) => {
      const pct = Math.max(45, Math.min(100, Number(e.target.value) || 96));
      const valEl = document.getElementById('pause-touch-opacity-val');
      if (valEl) valEl.textContent = `${pct}%`;
      this.game.touchControls?.setGlobalTouchOpacity(pct / 100, true);
    });
    document.getElementById('btn-pause-touch-editor')?.addEventListener('click', () => {
      this.game.sound.ensureContext();
      this.game.sound.playUiClick();
      this.game.touchControls?.openLayoutEditor();
    });
    document.getElementById('btn-pause-touch-reset')?.addEventListener('click', () => {
      this.game.sound.playUiClick();
      const fresh = this.game.touchControls?.resetTouchLayout(true);
      this.syncTouchLayoutUI(fresh);
    });

    // Account 3-Tab Switcher (Propuesta A · Pasaporte del Olimpo)
    document.querySelectorAll('.account-tab-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        const tab = btn.dataset.accountTab;
        if (!tab) return;
        this.game.sound.ensureContext();
        this.game.sound.playUiClick();
        this.activeAccountTab = tab;
        this._syncAccountTabsUI();
      });
    });

    // Google UMP Privacy Options Form (GDPR / UK / US regulated regions)
    document.getElementById('btn-pause-privacy-options')?.addEventListener('click', async () => {
      this.game.sound.playUiClick();
      await this.game.ads?.showPrivacyOptionsForm?.();
      this.syncPauseSettings();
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

    // Pantheon Lobby Header, Drawer, Quick Card, Tabbed Stele & Cinematic Dialogue Band Events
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
      this.game.inspectLobbyGod(this.game.player.godId, 'stele');
    });
    document.getElementById('btn-lobby-overview').addEventListener('click', () => {
      this.game.sound.playUiClick();
      this.game.setLobbyOverviewMode();
    });

    // Bottom-Left Collapsible God Medallions Drawer (›)
    const toggleDrawer = () => {
      this.game.sound.playUiClick();
      this.game.lobbyDrawerOpen = !this.game.lobbyDrawerOpen;
      this.renderLobby();
    };
    document.getElementById('btn-lobby-god-drawer')?.addEventListener('click', toggleDrawer);
    document.getElementById('lobby-god-drawer-label')?.addEventListener('click', toggleDrawer);

    // Compact Quick Focus Card Actions
    document.getElementById('btn-lqc-close')?.addEventListener('click', () => {
      this.game.sound.playUiClick();
      this.game.closeLobbyGodPanel();
    });
    document.getElementById('btn-lqc-sheet')?.addEventListener('click', () => {
      this.game.sound.playUiClick();
      this.game.openLobbyGodStele();
    });
    document.getElementById('btn-lqc-choose')?.addEventListener('click', () => {
      const godId = this.game.lobbyInspectedGodId;
      if (!godId) return;
      if (!this.game.save.isGodUnlocked(godId)) {
        if (this.game.lobbyTrialGodId === godId) {
          this.game.sound.playUpgrade();
          this.game.activateTrialGodInLobby(godId);
          return;
        }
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
    document.getElementById('btn-lqc-trial')?.addEventListener('click', () => {
      const godId = this.game.lobbyInspectedGodId;
      if (!godId || this.game.save.isGodUnlocked(godId)) return;
      this.game.activateTrialGodInLobby(godId);
    });

    // Tabbed Stele 4-Tab Switcher & Talk Button
    document.querySelectorAll('.stele-tab-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        const tab = btn.dataset.steleTab;
        if (!tab) return;
        this.game.sound.playUiClick();
        this.activeSteleTab = tab;
        this._syncSteleTabsUI();
        if (tab === 'skins') {
          const inspected = this.game.lobbyInspectedGodId || this.game.save.data.selectedGod;
          if (inspected) this.seasonUI?.renderSteleSkinsTab(inspected);
        }
      });
    });
    document.getElementById('btn-lobby-stele-talk')?.addEventListener('click', () => {
      this.game.sound.playUiClick();
      this.game.openLobbyGodDialogue();
    });

    // Bottom Panoramic Cinematic Dialogue Band Controls
    document.getElementById('btn-ldlg-next')?.addEventListener('click', () => {
      this.game.cycleLobbyGodDialogue();
    });
    document.getElementById('btn-ldlg-sheet')?.addEventListener('click', () => {
      this.game.sound.playUiClick();
      this.game.openLobbyGodStele();
    });
    document.getElementById('btn-ldlg-close')?.addEventListener('click', () => {
      this.game.sound.playUiClick();
      this.game.closeLobbyGodPanel();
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
        if (this.game.lobbyTrialGodId === godId) {
          this.game.sound.playUpgrade();
          this.game.activateTrialGodInLobby(godId);
          return;
        }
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
    document.getElementById('btn-lobby-trial-god')?.addEventListener('click', () => {
      const godId = this.game.lobbyInspectedGodId;
      if (!godId || this.game.save.isGodUnlocked(godId)) return;
      this.game.activateTrialGodInLobby(godId);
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
      const cur = this.game.save.getEffectiveTormentLevel();
      if (cur > 0) {
        this.game.sound.playUiClick();
        this.game.setTormentLevel(cur - 1);
      }
    });
    document.getElementById('btn-lobby-torment-inc').addEventListener('click', () => {
      const cur = this.game.save.getEffectiveTormentLevel();
      const maxUnlocked = this.game.save.getMaxTormentUnlocked();
      if (this.game.save.data.difficulty === 'hard' && cur < maxUnlocked) {
        this.game.sound.playUpgrade();
        this.game.setTormentLevel(cur + 1);
      } else {
        this.game.sound.playTrapWarning();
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
      const cur = this.game.save.getEffectiveTormentLevel();
      if (cur > 0) {
        this.game.sound.playUiClick();
        this.game.setTormentLevel(cur - 1);
      }
    });
    document.getElementById('btn-torment-inc').addEventListener('click', () => {
      const cur = this.game.save.getEffectiveTormentLevel();
      const maxUnlocked = this.game.save.getMaxTormentUnlocked();
      if (this.game.save.data.difficulty === 'hard' && cur < maxUnlocked) {
        this.game.sound.playUpgrade();
        this.game.setTormentLevel(cur + 1);
      } else {
        this.game.sound.playTrapWarning();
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
      if (this.game.runMode === RUN_MODES.TUTORIAL) {
        this.game.startTutorialRun();
      } else {
        this.game.startNewRun();
      }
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

    // God Pantheon Lore / Dialogue cycle button
    document.getElementById('btn-lobby-god-talk')?.addEventListener('click', () => {
      this.game.cycleLobbyGodDialogue();
    });

    // Pet Garden & Mystical Sacred Tree Modals
    document.getElementById('modal-pet-garden')?.addEventListener('click', (e) => {
      if (e.target.id === 'modal-pet-garden' && this.selectedPetTabId) {
        this.game.focusLobbyPet(this.selectedPetTabId, true);
      }
    });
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
    const redeemPromo = async () => {
      const inputEl = document.getElementById('store-promo-input');
      const btnEl = document.getElementById('btn-store-redeem-promo');
      const raw = inputEl?.value || '';
      if (btnEl) btnEl.disabled = true;
      const res = await this.game.store.redeemPromoCode(raw);
      if (btnEl) btnEl.disabled = false;
      if (!res.ok) {
        this.game.sound.playTrapWarning();
        this.showStoreToast(res.error || (isEnglish() ? 'Invalid code.' : 'Código inválido.'), true);
        return;
      }
      this.game.sound.playVictory();
      if (inputEl) inputEl.value = '';
      const parts = res.summary?.grantedParts?.join(' · ') || (isEnglish() ? 'Reward applied' : 'Recompensa aplicada');
      this.showStoreToast(t('store.toastPromoClaimed', { title: res.title, parts }), false);
      this.syncStoreBadge();
      this.renderStoreModal();
      this.game.refreshActivePlayerCosmetics?.();
      if (this.game.state === GAME_STATES.LOBBY || this.game.state === GAME_STATES.LOBBY_MODAL) {
        this.game.lobby?.syncPrayerStatue(this.game.save);
        this.renderLobby();
      }
      this.seasonUI?.openRewardClaimModal?.({
        source: 'promo',
        title: res.title || res.code,
        message: res.description || '',
        reward: res.reward || {},
        summary: res.summary,
      });
    };
    document.getElementById('btn-store-redeem-promo')?.addEventListener('click', redeemPromo);
    document.getElementById('store-promo-input')?.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') {
        e.preventDefault();
        redeemPromo();
      }
    });
    document.getElementById('btn-store-sync-inbox')?.addEventListener('click', async () => {
      const syncBtn = document.getElementById('btn-store-sync-inbox');
      this.game.sound.playUiClick();
      if (syncBtn) syncBtn.disabled = true;
      const inboxRes = await this.game.cloud.syncInbox({ silent: false });
      const saveRes = await this.game.cloud.syncNow({ silent: true });
      if (syncBtn) syncBtn.disabled = false;
      this.renderStoreModal();
      this.syncStoreBadge();
      if (inboxRes.offline || saveRes.offline) {
        this.showStoreToast(t('store.toastInboxOffline'), true);
      } else if (inboxRes.unauthenticated) {
        this.showStoreToast(
          isEnglish()
            ? 'Link or sign into your account first to check cloud Inbox gifts.'
            : 'Inicia sesión o vincula tu correo primero para revisar tu Buzón en la nube.',
          true
        );
      } else if (inboxRes.newlyArrived > 0) {
        this.game.sound.playUpgrade();
        this.showStoreToast(
          isEnglish()
            ? `📬 ${inboxRes.newlyArrived} new gift${inboxRes.newlyArrived === 1 ? '' : 's'} received!`
            : `📬 ¡${inboxRes.newlyArrived} regalo${inboxRes.newlyArrived === 1 ? '' : 's'} nuevo${inboxRes.newlyArrived === 1 ? '' : 's'} recibido${inboxRes.newlyArrived === 1 ? '' : 's'}!`,
          false
        );
      } else if (inboxRes.error) {
        this.showStoreToast(inboxRes.error, true);
      } else {
        this.showStoreToast(t('store.toastInboxUpdated'), false);
      }
    });
    const handleRestorePurchases = async (fromAccount = false) => {
      this.game.sound.playUiClick();
      const res = await this.game.store.restorePurchases();
      if (!res.ok) {
        this.game.sound.playTrapWarning();
        const errMsg = res.error || (isEnglish() ? 'Could not restore purchases.' : 'No se pudieron restaurar las compras.');
        if (fromAccount) this.showAccountToast(errMsg, true);
        else this.showStoreToast(errMsg, true);
        return;
      }
      this.game.sound.playUpgrade();
      if (fromAccount) this.showAccountToast(res.message, false);
      else this.showStoreToast(res.message, false);
      this.syncStoreBadge();
      if (this.game.storeOverlayOpen) this.renderStoreModal();
      if (this.game.accountOverlayOpen) this.renderAccountModal();
      if (this.game.battlePassOverlayOpen) this.seasonUI?.renderBattlePassModal?.();
      if (this.game.state === GAME_STATES.LOBBY || this.game.state === GAME_STATES.LOBBY_MODAL) {
        this.game.lobby?.syncAllGods(this.game.save, this.game.lobbyPhase === 'roaming' ? this.game.player.godId : null);
        this.renderLobby();
      }
    };
    document.getElementById('btn-store-restore')?.addEventListener('click', () => handleRestorePurchases(false));
    document.getElementById('btn-account-restore-purchases')?.addEventListener('click', () => handleRestorePurchases(true));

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
      this.showAccountToast(t('account.toastCopied', { id: pid }), false);
    });
    document.getElementById('btn-account-sync-now')?.addEventListener('click', async () => {
      this.game.sound.playUiClick();
      const res = await this.game.cloud.syncNow({ silent: false });
      this.renderAccountModal();
      if (res.offline) {
        this.showAccountToast(t('account.toastSyncOffline'), true);
      } else if (res.conflict) {
        this.showAccountToast(t('account.toastSyncConflict'), false);
      } else if (res.ok) {
        this.game.sound.playUpgrade();
        this.showAccountToast(t('account.toastSynced'), false);
      } else {
        this.game.sound.playTrapWarning();
        this.showAccountToast(res.error || (isEnglish() ? 'Sync failed.' : 'No se pudo sincronizar.'), true);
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
        if (res.alreadyRegistered && this.accountAuthMode === 'link') {
          this.accountAuthMode = 'signin';
          this.renderAccountModal();
          document.getElementById('account-pass-input')?.focus();
        }
        this.showAccountToast(res.error || (isEnglish() ? 'Authentication error.' : 'Error de autenticación.'), true);
        return;
      }
      this.game.sound.playVictory();
      const passEl = document.getElementById('account-pass-input');
      if (passEl) passEl.value = '';
      this.showAccountToast(res.message || (isEnglish() ? '☁️ Account updated.' : '☁️ Cuenta actualizada.'), false);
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
      this.showAccountToast(t('account.toastExported'), false);
    });
    document.getElementById('btn-account-import')?.addEventListener('click', () => {
      const area = document.getElementById('account-backup-code');
      const code = area?.value || '';
      const res = this.game.save.importBackupCode(code);
      if (!res.ok) {
        this.game.sound.playTrapWarning();
        this.showAccountToast(res.error || (isEnglish() ? 'Invalid backup code.' : 'Código de respaldo inválido.'), true);
        return;
      }
      this.game.sound.playVictory();
      this.showAccountToast(t('account.toastImported'), false);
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
      if (this.game.battlePassOverlayOpen) this.seasonUI?.renderBattlePassModal?.();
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

  syncLanguageUI(lang = getLanguage()) {
    document.querySelectorAll('.lang-btn').forEach((btn) => {
      btn.classList.toggle('active', btn.dataset.lang === lang);
    });
  }

  refreshLocalizedUI(lang = getLanguage()) {
    this.syncLanguageUI(lang);
    this.syncUiThemeUI(this.game.uiTheme || 'day');
    this.syncMuteUI(this.game.sound.muted);
    this.syncAccountBadges(this.game.cloud.getStatusSnapshot());
    this.syncStoreBadge();
    // Clear cached desktop labels so applyDomTranslations() strings become the fresh baseline
    document.querySelectorAll('[data-full-desktop-label]').forEach((el) => {
      delete el.dataset.fullDesktopLabel;
    });
    this.syncPauseSettings();
    if (this.game.state === GAME_STATES.PAUSED || this.game.settingsOverlayOpen) {
      this._setPauseModalMode(this._pauseSettingsOnly, false);
    }
    if (this.game.state === GAME_STATES.SANCTUARY) this.renderSanctuary();
    if (this.game.state === GAME_STATES.LOBBY || this.game.state === GAME_STATES.LOBBY_MODAL) {
      this.renderLobby();
    }
    if (this.game.state === GAME_STATES.LOBBY_MODAL) {
      if (this.activeLobbyModal === 'forger') this.renderForgerModal();
      else if (this.activeLobbyModal === 'prayer') this.renderPrayerModal();
      else if (this.activeLobbyModal === 'difficulty') this.renderDifficultyModal();
      else if (this.activeLobbyModal === 'chronicles') this.renderChroniclesModal();
      else if (this.activeLobbyModal === 'merchant') this.renderMerchantModal();
      else if (this.activeLobbyModal === 'pet_garden') this.renderPetGardenModal();
      else if (this.activeLobbyModal === 'pet_tree') this.renderPetTreeModal();
      else if (this.activeLobbyModal === 'weapon_codex') {
        this.renderWeaponCodexModal();
        const detailEl = document.getElementById('codex-detail-overlay');
        if (this._lastCodexDetailWeapon && detailEl && !detailEl.classList.contains('hidden')) {
          this.openWeaponCodexDetail(this._lastCodexDetailWeapon);
        }
      }
    }
    if (this.game.storeOverlayOpen) this.renderStoreModal();
    if (this.game.accountOverlayOpen) this.renderAccountModal();
    if (this.game.battlePassOverlayOpen) this.seasonUI?.renderBattlePassModal?.();
    if (this.game.state === GAME_STATES.REVIVE_MODAL) this.renderReviveModal();
    if (this.game.state === GAME_STATES.CHEST_MODAL && this.activeWeaponSource) {
      this.openWeaponModal(this.activeWeaponSource);
    }
    if ((this.game.state === GAME_STATES.VICTORY || this.game.state === GAME_STATES.DEFEAT) && this._lastEndgamePayload) {
      this.showEndgame(this._lastEndgamePayload);
    }
    const isTouchOnly = Boolean(this.game.input?.isTouchDevice && !this.game.input?.gamepad?.connected);
    this.syncTouchKeyHintStripping(isTouchOnly);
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
    if (!this.game.battlePassOverlayOpen) {
      document.getElementById('modal-battle-pass')?.classList.add('hidden');
      document.getElementById('modal-bp-rules')?.classList.add('hidden');
    }
    if (state !== GAME_STATES.PLAYING && this.game.hud?.closeTacticalMap) {
      this.game.hud.closeTacticalMap();
    }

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
      state === GAME_STATES.LOBBY &&
      (this.game.lobbyPhase === 'cinematic' ||
        (this.game.lobbyPhase === 'roaming' &&
          !this.game.lobbyInspectedGodId &&
          !this.game.lobbyInspectedPetId));
    const isAmbrosiaChamber = state === GAME_STATES.AMBROSIA_CHAMBER;
    const showHud =
      state === GAME_STATES.PLAYING ||
      state === GAME_STATES.CHEST_MODAL ||
      state === GAME_STATES.BLESSING_MODAL ||
      state === GAME_STATES.ALTAR_MODAL ||
      state === GAME_STATES.PAUSED ||
      state === GAME_STATES.REVIVE_MODAL ||
      isAmbrosiaChamber ||
      isLobbyHud;
    this.game.hud.setVisible(showHud);
    if (this.game.hud.overlay) {
      const isLobbyState = state === GAME_STATES.LOBBY || state === GAME_STATES.LOBBY_MODAL;
      this.game.hud.overlay.classList.toggle('lobby-mode', isLobbyState);
      this.game.hud.overlay.classList.toggle('ambrosia-mode', isAmbrosiaChamber);
      const fpsEl = document.getElementById('fps-counter');
      if (fpsEl) fpsEl.classList.toggle('combat-pos', showHud && !isLobbyState && !isAmbrosiaChamber);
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

  _setPauseModalMode(settingsOnly = false, resetSelection = true) {
    this._pauseSettingsOnly = Boolean(settingsOnly);
    const isTrial = !settingsOnly && Boolean(this.game.activeRunIsTrial);
    const titleEl = document.getElementById('pause-modal-title');
    const resumeBtn = document.getElementById('btn-pause-resume');
    const restartBtn = document.getElementById('btn-pause-restart');
    const lobbyBtn = document.getElementById('btn-pause-sanctuary');
    const blessingsTabBtn = document.getElementById('pause-tab-blessings-btn');
    const trialNote = document.getElementById('pause-trial-note');
    if (titleEl) titleEl.textContent = settingsOnly ? t('pause.titleSettings') : t('pause.titlePause');
    if (resumeBtn) {
      delete resumeBtn.dataset.fullDesktopLabel;
      resumeBtn.textContent = settingsOnly ? t('common.closeEsc') : t('pause.resume');
    }
    if (restartBtn) restartBtn.classList.toggle('hidden', settingsOnly || isTrial);
    if (lobbyBtn) lobbyBtn.classList.toggle('hidden', settingsOnly);
    if (trialNote) trialNote.classList.toggle('hidden', !isTrial);
    if (blessingsTabBtn) {
      blessingsTabBtn.classList.toggle('hidden', settingsOnly);
    }
    if (settingsOnly && this.activePauseTab === 'blessings') {
      this.activePauseTab = 'visual';
    }
    if (!settingsOnly) {
      if (resetSelection) this._selectedPauseBlessingId = null;
      this.renderPauseBlessings();
    }
    this._syncPauseTabsUI();
    const isTouchOnly = Boolean(this.game.input?.isTouchDevice && !this.game.input?.gamepad?.connected);
    this.syncTouchKeyHintStripping(isTouchOnly);
  }

  renderPauseBlessings() {
    const listEl = document.getElementById('pause-blessings-list');
    const countEl = document.getElementById('pause-blessings-count');
    const tabCountEl = document.getElementById('pause-blessings-tab-count');
    const detailEl = document.getElementById('pause-blessing-detail');
    if (!listEl || !detailEl) return;

    const blessings = this.game.player?.blessings || [];
    const en = isEnglish();
    const phoenixUsed = Boolean(this.game.player?.phoenixUsed);
    if (countEl) countEl.textContent = `${blessings.length}`;
    if (tabCountEl) tabCountEl.textContent = `${blessings.length}`;

    if (blessings.length === 0) {
      listEl.innerHTML = `<span class="pause-blessings-empty">${t('pause.blessingsEmpty')}</span>`;
      detailEl.classList.add('hidden');
      detailEl.innerHTML = '';
      return;
    }

    listEl.innerHTML = '';
    for (const rawB of blessings) {
      const b = locBlessing(rawB);
      const isUsed = b.id === 'phoenix_aegis' && phoenixUsed;
      const isSelected = this._selectedPauseBlessingId === b.id;
      const chip = document.createElement('button');
      chip.type = 'button';
      chip.className = `pause-blessing-chip rarity-${b.rarity || 'common'}${isUsed ? ' used' : ''}${isSelected ? ' active' : ''}`;
      chip.innerHTML = `<span>${b.icon}</span><span>${b.name}</span>`;
      chip.addEventListener('click', () => {
        this.game.sound.playUiClick();
        this._selectedPauseBlessingId = this._selectedPauseBlessingId === b.id ? null : b.id;
        this.renderPauseBlessings();
      });
      listEl.appendChild(chip);
    }

    const activeRaw = blessings.find((item) => item.id === this._selectedPauseBlessingId);
    if (!activeRaw) {
      detailEl.classList.remove('hidden');
      detailEl.innerHTML = `<p class="pause-blessing-detail-desc" style="opacity:0.78">${t('pause.blessingsTapHint')}</p>`;
      return;
    }

    const b = locBlessing(activeRaw);
    const rInfo = locRarity(b.rarity || 'common');
    const isUsed = b.id === 'phoenix_aegis' && phoenixUsed;
    const statusTag = isUsed ? (en ? ' · (Used)' : ' · (Usado)') : '';
    detailEl.classList.remove('hidden');
    detailEl.innerHTML = `
      <div class="pause-blessing-detail-head">
        <span class="pause-blessing-detail-name">${b.icon} ${b.name}${statusTag}</span>
        <span class="pause-blessing-detail-rarity" style="color:${rInfo.color};border:1px solid ${rInfo.color}">${rInfo.label}</span>
      </div>
      <p class="pause-blessing-detail-desc">${b.desc}</p>
    `;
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
    document.getElementById('btn-title-mute').textContent = muted ? t('title.audioOff') : t('title.audioOn');
    document.getElementById('btn-sanctuary-mute').textContent = icon;
    document.getElementById('btn-hud-mute').textContent = icon;
    const lobbyMute = document.getElementById('btn-lobby-mute');
    if (lobbyMute) lobbyMute.textContent = icon;
  }

  syncDifficultyUI(diff) {
    document.querySelectorAll('.diff-btn').forEach((btn) => {
      btn.classList.toggle('active', btn.dataset.diff === diff);
    });
    const pauseDiffEl = document.getElementById('pause-diff-readonly');
    if (pauseDiffEl) {
      const tormentLv = this.game.save.getEffectiveTormentLevel();
      const tDef = locTorment(TORMENT_LEVELS[tormentLv] || TORMENT_LEVELS[0]);
      const diffTxt = diff === 'hard' ? t('common.hardUpper') : t('common.normalUpper');
      pauseDiffEl.textContent = tormentLv > 0 ? `${diffTxt} · T-${tDef.roman}` : diffTxt;
      pauseDiffEl.className = `pause-diff-readonly ${tormentLv > 0 ? 'torment' : diff === 'hard' ? 'hard' : ''}`;
      pauseDiffEl.title = t('pause.diffPedestalHint');
    }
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
      const en = isEnglish();
      const tag =
        effective === 'low'
          ? en
            ? 'Perf.'
            : 'Rend.'
          : effective === 'medium'
          ? en
            ? 'Medium'
            : 'Medio'
          : en
          ? 'High'
          : 'Alto';
      autoBtn.title = en ? `Auto (current: ${tag})` : `Automático (actual: ${tag})`;
    }
  }

  syncUiThemeUI(theme = 'day') {
    const valid = theme === 'day' || theme === 'hybrid' || theme === 'night' ? theme : 'day';
    const en = isEnglish();
    document.querySelectorAll('.theme-mode-btn').forEach((btn) => {
      btn.classList.toggle('active', btn.dataset.uiTheme === valid);
    });
    const titleSlot = document.getElementById('title-theme-logo');
    const titleBtn = document.getElementById('btn-title-theme');
    if (titleSlot) {
      if (valid === 'day') {
        titleSlot.innerHTML = `<svg width="19" height="19" viewBox="0 0 24 24" fill="none" aria-hidden="true"><circle cx="12" cy="12" r="4.5" fill="currentColor"/><path d="M12 2.5v2.4M12 19.1v2.4M2.5 12h2.4M19.1 12h2.4M5.3 5.3l1.7 1.7M17 17l1.7 1.7M18.7 5.3L17 7M7 17l-1.7 1.7" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>`;
      } else if (valid === 'hybrid') {
        titleSlot.innerHTML = `<svg width="19" height="19" viewBox="0 0 24 24" fill="none" aria-hidden="true"><circle cx="12" cy="12" r="8.5" stroke="currentColor" stroke-width="2"/><path d="M12 3.5a8.5 8.5 0 0 0 0 17V3.5Z" fill="currentColor"/><path d="M15.2 9.2l2.3-1.2M15.8 12h2.7M15.2 14.8l2.3 1.2" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/></svg>`;
      } else {
        titleSlot.innerHTML = `<svg width="19" height="19" viewBox="0 0 24 24" fill="none" aria-hidden="true"><path d="M20 14.5A8.5 8.5 0 0 1 9.5 4a8.5 8.5 0 1 0 10.5 10.5Z" fill="currentColor"/><path d="M17.5 3.5l.8 1.9 1.9.8-1.9.8-.8 1.9-.8-1.9-1.9-.8 1.9-.8.8-1.9Z" fill="currentColor"/></svg>`;
      }
    }
    if (titleBtn) {
      const label =
        valid === 'day'
          ? en
            ? 'Theme: Day (Solar Marble)'
            : 'Tema: Día (Mármol Solar)'
          : valid === 'hybrid'
          ? en
            ? 'Theme: Hybrid (Obsidian + Marble)'
            : 'Tema: Híbrido (Obsidiana + Mármol)'
          : en
          ? 'Theme: Night (Obsidian & Gold)'
          : 'Tema: Noche (Obsidiana y Oro)';
      titleBtn.title = label;
      titleBtn.setAttribute('aria-label', label);
    }
  }

  syncTouchKeyHintStripping(isTouchOnly = false) {
    const ids = [
      'btn-pause-resume',
      'btn-chest-swap',
      'btn-chest-leave',
      'btn-altar-leave',
      'btn-forger-close',
      'btn-prayer-close',
      'btn-diff-close',
      'btn-chronicles-close',
      'btn-merchant-close',
      'btn-pet-garden-close',
      'btn-pet-tree-close',
    ];
    for (const id of ids) {
      const el = document.getElementById(id);
      if (!el) continue;
      const cur = el.textContent || '';
      if (/\[(Esc|E)\]/i.test(cur)) {
        el.dataset.fullDesktopLabel = cur;
      }
      const full = el.dataset.fullDesktopLabel || cur;
      if (isTouchOnly) {
        el.textContent = full.replace(/\s*\[(Esc|E)\]\s*/gi, '').trim();
      } else if (el.dataset.fullDesktopLabel) {
        el.textContent = el.dataset.fullDesktopLabel;
      }
    }
    const blessNote = document.querySelector('#modal-blessing .chest-drop-note');
    if (blessNote) {
      const en = isEnglish();
      if (isTouchOnly) {
        blessNote.textContent = en
          ? 'Active for the entire run · Tap a Divine Blessing to claim it.'
          : 'Activa durante toda la incursión · Toca una Bendición Divina para elegirla.';
      } else {
        blessNote.textContent = t('modals.blessingNote');
      }
    }
  }

  _syncSteleTabsUI() {
    const tab = this.activeSteleTab || 'stats';
    document.querySelectorAll('.stele-tab-btn').forEach((btn) => {
      btn.classList.toggle('active', btn.dataset.steleTab === tab);
    });
    const panes = {
      stats: document.getElementById('lobby-tab-stats'),
      skills: document.getElementById('lobby-tab-skills'),
      skins: document.getElementById('lobby-tab-skins'),
      lore: document.getElementById('lobby-tab-lore'),
    };
    for (const [k, el] of Object.entries(panes)) {
      if (el) el.classList.toggle('hidden', k !== tab);
    }
  }

  _syncPauseTabsUI() {
    const tab = this.activePauseTab || 'visual';
    document.querySelectorAll('.pause-tab-btn').forEach((btn) => {
      btn.classList.toggle('active', btn.dataset.pauseTab === tab);
    });
    const panes = {
      visual: document.getElementById('pause-pane-visual'),
      audio: document.getElementById('pause-pane-audio'),
      game: document.getElementById('pause-pane-game'),
      controls: document.getElementById('pause-pane-controls'),
      blessings: document.getElementById('pause-pane-blessings'),
    };
    for (const [k, el] of Object.entries(panes)) {
      if (el) el.classList.toggle('hidden', k !== tab);
    }
  }

  _syncAccountTabsUI() {
    const tab = this.activeAccountTab || 'profile';
    document.querySelectorAll('.account-tab-btn').forEach((btn) => {
      btn.classList.toggle('active', btn.dataset.accountTab === tab);
    });
    const panes = {
      profile: document.getElementById('account-pane-profile'),
      auth: document.getElementById('account-pane-auth'),
      backup: document.getElementById('account-pane-backup'),
    };
    for (const [k, el] of Object.entries(panes)) {
      if (el) el.classList.toggle('hidden', k !== tab);
    }
  }

  syncTouchLayoutUI(layoutOverride = null) {
    const layout = layoutOverride || this.game.touchControls?.getTouchLayout?.() || { scale: 1.0, opacity: 0.96 };
    const pct = Math.round((layout.scale || 1.0) * 100);
    const opPct = Math.round((layout.opacity ?? 0.96) * 100);
    const scaleInput = document.getElementById('pause-touch-scale');
    const scaleVal = document.getElementById('pause-touch-scale-val');
    if (scaleInput) scaleInput.value = String(pct);
    if (scaleVal) scaleVal.textContent = `${pct}%`;

    const opInput = document.getElementById('pause-touch-opacity');
    const opVal = document.getElementById('pause-touch-opacity-val');
    if (opInput) opInput.value = String(opPct);
    if (opVal) opVal.textContent = `${opPct}%`;

    const card = document.getElementById('pause-touch-custom-card');
    if (card) {
      const showTouchCustom = Boolean(
        (this.game.input?.isTouchDevice || this.game.input?.controlMode === 'touch') &&
          !this.game.input?.gamepad?.connected
      );
      card.classList.toggle('hidden', !showTouchCustom);
    }
  }

  syncShowFpsUI(show = false) {
    const btn = document.getElementById('pause-fps-toggle');
    if (!btn) return;
    btn.classList.toggle('active', Boolean(show));
    btn.textContent = show ? t('pause.fpsOn') : t('pause.fpsOff');
  }

  syncControlModeUI(mode, isTouch = false) {
    document.querySelectorAll('.ctrl-mode-btn').forEach((btn) => {
      btn.classList.toggle('active', btn.dataset.ctrlMode === mode);
    });
    if (this.game?.syncInputModeBodyClasses) {
      this.game.syncInputModeBodyClasses();
    }
    this.syncTouchLayoutUI();
  }

  syncGamepadUI(connected = false, id = '') {
    const el = document.getElementById('pause-gamepad-status');
    if (!el) return;
    el.classList.toggle('connected', Boolean(connected));
    if (connected) {
      const shortName = String(id || (isEnglish() ? 'USB/BT Controller' : 'Mando USB/BT'))
        .replace(/\s*\(.*?\)\s*/g, ' ')
        .trim()
        .slice(0, 26);
      el.textContent = t('pause.gamepadConnected', { name: shortName || 'Gamepad' });
    } else {
      el.textContent = t('pause.gamepadNone');
    }
    this.syncTouchLayoutUI();
  }

  syncPauseSettings() {
    const s = this.game.save.data.settings;
    const sfxPct = Math.round(s.sfxVolume * 100);
    const musPct = Math.round(s.musicVolume * 100);
    document.getElementById('pause-sfx-vol').value = sfxPct;
    document.getElementById('pause-sfx-val').textContent = `${sfxPct}%`;
    document.getElementById('pause-music-vol').value = musPct;
    document.getElementById('pause-music-val').textContent = `${musPct}%`;
    this.syncUiThemeUI(this.game.uiTheme || s.uiTheme || 'day');
    this.syncLanguageUI(getLanguage());
    this.syncDifficultyUI(this.game.save.data.difficulty);
    this.syncControlModeUI(this.game.input.controlMode, this.game.input.isTouchDevice);
    this.syncGraphicsQualityUI(s.graphicsQuality || 'high', this.game.effectiveGraphicsQuality || 'high');
    this.syncShowFpsUI(Boolean(s.showFps));
    this.syncGamepadUI(Boolean(this.game.input?.gamepad?.connected), this.game.input?.gamepad?.id || '');
    this.syncTouchLayoutUI();
    this._syncPauseTabsUI();
    const privacyRow = document.getElementById('pause-privacy-row');
    if (privacyRow) {
      privacyRow.classList.toggle('hidden', !this.game.ads?.isPrivacyOptionsRequired?.());
    }
    const isTouchOnly = Boolean(this.game.input?.isTouchDevice && !this.game.input?.gamepad?.connected);
    this.syncTouchKeyHintStripping(isTouchOnly);
    if (!this._pauseSettingsOnly && this.game.state === GAME_STATES.PAUSED) {
      this.renderPauseBlessings();
    }
  }

  // ==================== SANCTUARY RENDERER ====================
  renderSanctuary() {
    const en = isEnglish();
    const save = this.game.save;
    const selectedId = save.data.selectedGod;
    document.getElementById('sanctuary-essence').textContent = `${save.data.essence}`;
    this.syncDifficultyUI(save.data.difficulty);

    // Endgame Mode Switcher (Tower requires 1 Ascended God) & Sequential Torment I–V (Hard-only, 1 by 1)
    const endgameUnlocked = save.hasAnyAscendedGod();
    const activeMode = endgameUnlocked ? (save.data.runMode || RUN_MODES.CAMPAIGN) : RUN_MODES.CAMPAIGN;
    const maxTormentUnlocked = save.getMaxTormentUnlocked();
    const tormentAvailable = save.canUseTorment();
    const tormentLv = save.getEffectiveTormentLevel();
    const tDef = locTorment(TORMENT_LEVELS[tormentLv] || TORMENT_LEVELS[0]);

    const btnCamp = document.getElementById('mode-campaign');
    const btnTower = document.getElementById('mode-tower');
    btnCamp.classList.toggle('active', activeMode === RUN_MODES.CAMPAIGN);
    btnTower.classList.toggle('active', activeMode === RUN_MODES.TOWER);
    btnTower.classList.toggle('locked', !endgameUnlocked);
    btnTower.textContent = endgameUnlocked ? t('sanctuary.modeTower') : t('sanctuary.modeTowerLocked');
    btnTower.title = endgameUnlocked
      ? `${t('sanctuary.modeTower')} · ${t('sanctuary.towerRecord', { floor: save.data.stats.bestTowerFloor || 0 })}`
      : en
      ? 'Unlocks after Ascending a God (Supreme Form 👑)'
      : 'Se desbloquea al Ascender un Dios (Forma Suprema 👑)';

    const tormentWrap = document.getElementById('torment-wrap');
    tormentWrap.classList.toggle('hidden', !tormentAvailable);
    tormentWrap.classList.toggle('active-torment', tormentLv > 0);
    document.getElementById('torment-display').textContent = tormentLv > 0 ? `🔥 T-${tDef.roman}` : '🔥 T-0';
    tormentWrap.title = `${tDef.name}: ${tDef.shortDesc}`;
    document.getElementById('btn-torment-dec').disabled = tormentLv <= 0;
    document.getElementById('btn-torment-inc').disabled = tormentLv >= maxTormentUnlocked;

    // Meta pill above Launch CTA (shows Tier 4 Crucible status, Torment mutator & Tower record cleanly)
    const metaEl = document.getElementById('sanctuary-endgame-meta');
    const tier4Unlocked = save.isTier4Unlocked();
    const metaParts = [];
    if (tier4Unlocked) {
      metaParts.push(t('sanctuary.tier4Active'));
    }
    if (endgameUnlocked && activeMode === RUN_MODES.TOWER) {
      metaParts.push(t('sanctuary.towerRecord', { floor: save.data.stats.bestTowerFloor || 0 }));
    }
    if (tormentAvailable && tormentLv > 0) {
      metaParts.push(t('sanctuary.tormentTag', { roman: tDef.roman, name: tDef.name, desc: tDef.shortDesc }));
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
        ? t('sanctuary.lockedAwakenCta', { cost: selectedUnlockSt.cost })
        : t('sanctuary.lockedTaskCta', { cost: selectedUnlockSt.cost });
    } else {
      launchBtn.disabled = false;
      launchBtn.classList.remove('locked-cta');
      launchLabel.textContent =
        activeMode === RUN_MODES.TOWER
          ? t('sanctuary.launchTower', { t: tSuffix })
          : t('sanctuary.launchCampaign', { t: tSuffix });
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
      const lvPrefix = en ? 'L' : 'N';
      btn.innerHTML = `
        <span class="god-tab-dot" style="background:${god.accentColor}"></span>
        <span class="god-tab-name">${unlocked ? god.name : `🔒 ${god.name}`}</span>
        ${unlocked && (prog.level > 1 || prog.weaponUpgraded || prog.ascended) ? `<span class="god-tab-lv">${lvPrefix}${prog.level}${badgeMark}</span>` : ''}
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
    const lGod = locGod(selectedId) || cfg;
    const st = cfg.stats;
    const starterW = locWeapon(getStarterWeapon(selectedId, prog.weaponUpgraded));

    document.getElementById('stage-god-name').textContent = isSelectedUnlocked ? cfg.name : `🔒 ${cfg.name}`;
    document.getElementById('stage-god-role').textContent = isSelectedUnlocked
      ? lGod.role
      : selectedUnlockSt.taskMet
      ? t('sanctuary.readyToAwakenRole', { role: lGod.role, cost: selectedUnlockSt.cost })
      : t('sanctuary.lockedRole', { role: lGod.role, cost: selectedUnlockSt.cost });
    const lvEl = document.getElementById('stage-god-level');
    lvEl.textContent = !isSelectedUnlocked ? '🔒' : prog.ascended ? '5 👑' : `${prog.level} / 5`;
    lvEl.parentElement.classList.toggle('ascended', isSelectedUnlocked && prog.ascended);

    // Crisp horizontal stat bars (Mint base -> Radiant Gold when Ascended!)
    const statsEl = document.getElementById('inspector-stats');
    const statRows = [
      { label: t('sanctuary.statHp'), val: t('common.hitsUnit', { n: st.hp }), pct: (st.hp / 11) * 100 },
      { label: t('sanctuary.statShield'), val: t('common.hitsUnit', { n: st.shield }), pct: (st.shield / 10) * 100 },
      { label: t('sanctuary.statMana'), val: `${st.mana}`, pct: (st.mana / 335) * 100 },
      { label: t('sanctuary.statSpeed'), val: `${st.speed.toFixed(1)} m/s`, pct: (st.speed / 10.5) * 100 },
      { label: t('sanctuary.statCrit'), val: `${Math.round((starterW.critChance + st.critBonus) * 100)}%`, pct: ((starterW.critChance + st.critBonus) / 0.72) * 100 },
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
    const ascTitle = lGod.ascension?.title || (en ? 'Supreme Form' : 'Forma Suprema');

    if (!isSelectedUnlocked) {
      document.getElementById('prog-tier-tag').textContent = selectedUnlockSt.taskMet
        ? `✨ ${en ? 'Awaken' : 'Despertar'} · ◈ ${selectedUnlockSt.cost}`
        : `🔒 ${en ? 'Locked' : 'Bloqueado'} · ◈ ${selectedUnlockSt.cost}`;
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
            ? t('sanctuary.godReadyTitle', { name: cfg.name })
            : t('sanctuary.godLockedTitle', { name: cfg.name });
        }
        if (lockSub) {
          lockSub.textContent = selectedUnlockSt.hasTask
            ? selectedUnlockSt.taskMet
              ? t('sanctuary.godReadyTaskSub', { name: cfg.name })
              : t('sanctuary.godLockedTaskSub', { name: cfg.name })
            : t('sanctuary.godDirectSub', { name: cfg.name });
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
              ? t('sanctuary.completeTaskFirst')
              : selectedUnlockSt.canPurchase
              ? t('sanctuary.awakenGod', { name: cfg.name })
              : t('sanctuary.missingEssence', { n: selectedUnlockSt.essenceNeeded });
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
        ? `👑 ${ascTitle}`
        : prog.weaponUpgraded
        ? t('sanctuary.tierLv5Forged')
        : prog.level >= 4
        ? t('sanctuary.tierLv4', { lv: prog.level })
        : t('sanctuary.tierLv', { lv: prog.level });

      const pips = [
        { lbl: t('common.lvShort', { lv: 1 }), reached: prog.level >= 1, cls: '' },
        { lbl: t('common.lvShort', { lv: 2 }), reached: prog.level >= 2, cls: '' },
        { lbl: t('common.lvShort', { lv: 3 }), reached: prog.level >= 3, cls: '' },
        { lbl: `${t('common.lvShort', { lv: 4 })}+`, reached: prog.level >= 4, cls: 'special' },
        { lbl: t('common.lvShort', { lv: 5 }), reached: prog.level >= 5, cls: 'special' },
        { lbl: '👑 Sup.', reached: prog.ascended, cls: 'supreme' },
      ];
      milestonesEl.innerHTML = pips
        .map((p) => `<div class="milestone-pip ${p.cls} ${p.reached ? 'reached' : ''}">${p.lbl}</div>`)
        .join('');

      // Upgrade God Button
      const nextCost = save.getNextLevelCost(selectedId);
      if (nextCost === null) {
        btnUp.disabled = true;
        document.getElementById('upgrade-god-text').textContent = t('sanctuary.maxLevel');
        document.getElementById('upgrade-god-cost').textContent = t('common.max');
      } else {
        btnUp.disabled = !save.canUpgradeGod(selectedId);
        const nextLv = prog.level + 1;
        const hint = nextLv === 4 ? t('sanctuary.hintHab') : nextLv === 5 ? t('sanctuary.hintForge') : '';
        document.getElementById('upgrade-god-text').textContent = t('sanctuary.upgradeTo', { lv: nextLv, hint });
        document.getElementById('upgrade-god-cost').textContent = `◈ ${nextCost}`;
      }

      // Level 5 Additional Weapon Forge Button
      if (prog.weaponUpgraded) {
        btnForge.disabled = true;
        document.getElementById('upgrade-weapon-text').textContent = t('sanctuary.weaponForged');
        document.getElementById('upgrade-weapon-cost').textContent = t('common.active');
      } else if (prog.level < 5) {
        btnForge.disabled = true;
        document.getElementById('upgrade-weapon-text').textContent = t('sanctuary.forgeLv5');
        document.getElementById('upgrade-weapon-cost').textContent = `◈ ${UPGRADE_COSTS.WEAPON_FORGE}`;
      } else {
        btnForge.disabled = !save.canForgeWeapon(selectedId);
        document.getElementById('upgrade-weapon-text').textContent = t('sanctuary.forgeWeaponBtn');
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
        ascText.textContent = t('sanctuary.supremeReqWeapon');
        ascCost.textContent = `◈ ${UPGRADE_COSTS.GOD_ASCENSION}`;
        ascDesc.classList.remove('hidden');
        ascDesc.textContent = t('sanctuary.supremeReqDesc');
      } else if (!prog.ascended) {
        btnAsc.classList.remove('hidden', 'locked', 'ascended-active');
        btnAsc.disabled = !save.canAscendGod(selectedId);
        ascText.textContent = t('sanctuary.ascendBtn', { title: ascTitle });
        ascCost.textContent = `◈ ${UPGRADE_COSTS.GOD_ASCENSION}`;
        ascDesc.classList.remove('hidden');
        ascDesc.textContent = lGod.ascension?.desc || cfg.ascension.desc;
      } else {
        btnAsc.classList.remove('hidden', 'locked');
        btnAsc.classList.add('ascended-active');
        btnAsc.disabled = true;
        ascText.textContent = t('sanctuary.supremeActive', { title: ascTitle });
        ascCost.textContent = t('common.active');
        ascDesc.classList.remove('hidden');
        ascDesc.textContent = `✓ ${lGod.ascension?.desc || cfg.ascension.desc}`;
      }
    }

    // Kit Descriptions
    const wDelay = (1 / Math.max(0.1, starterW.fireRate)).toFixed(2);
    const wManaLabel = starterW.manaCost === 0 ? t('common.free') : `${starterW.manaCost} ✦`;
    document.getElementById('kit-weapon-name').textContent = `${starterW.name} (${wManaLabel} · ${wDelay}s)`;
    document.getElementById('kit-weapon-desc').textContent = starterW.specialEffect;
    document.getElementById('kit-weapon-lv5').textContent = prog.ascended
      ? t('sanctuary.lv5ForgedAscended', { mana: `${starterW.manaCost} ✦`, delay: wDelay })
      : prog.weaponUpgraded
      ? t('sanctuary.lv5ForgedActive', { mana: `${starterW.manaCost} ✦`, delay: wDelay })
      : lGod.weaponLv5Desc;

    document.getElementById('kit-ability-name').textContent = `${lGod.ability.name} (${cfg.ability.manaCost} ✦ · ${st.abilityCd.toFixed(1)}s)`;
    document.getElementById('kit-ability-desc').textContent = lGod.ability.desc;
    document.getElementById('kit-ability-lv4').textContent = prog.ascended
      ? lGod.ascension?.abilitySummary ||
        (en
          ? '👑 Empowered Supreme Ability (+damage/area and golden divine VFX).'
          : '👑 Habilidad Suprema potenciada (+daño/área y aspecto divino).')
      : prog.level >= 4
      ? `✓ ${lGod.ability.lv4Desc}`
      : lGod.ability.lv4Desc;

    document.getElementById('kit-passive-name').textContent = lGod.passive.name;
    document.getElementById('kit-passive-desc').textContent = lGod.passive.desc;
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
    const en = isEnglish();
    this.activeWeaponSource = source;
    const found = locWeapon(source.weapon);
    const player = this.game.player;
    const current = locWeapon(player.getActiveWeapon());
    const hasEmptySlot = !player.weapons[1];

    document.getElementById('chest-modal-eyebrow').textContent =
      source.sourceType === 'ground'
        ? t('modals.chestGroundEyebrow')
        : source.sourceType === 'shop'
        ? t('modals.chestShopEyebrow')
        : source.sourceType === 'altar'
        ? t('modals.chestAltarEyebrow')
        : source.sourceType === 'challenge'
        ? t('modals.chestChallengeEyebrow')
        : source.isBossChest
        ? t('modals.chestBossEyebrow')
        : t('modals.chestEyebrow');
    document.getElementById('chest-modal-title').textContent =
      source.sourceType === 'ground'
        ? t('modals.chestTitleInspect')
        : source.sourceType === 'shop'
        ? t('modals.chestTitleBought')
        : source.sourceType === 'altar'
        ? t('modals.chestTitleAltar')
        : source.sourceType === 'challenge'
        ? t('modals.chestTitleLoot')
        : t('modals.chestTitleFound');

    const fRarity = locRarity(found.rarity || 'common');
    const cRarity = locRarity(current.rarity || 'starter');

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
    document.getElementById('chest-current-badge').textContent = t('modals.chestBadgeHeld', { slot: player.activeSlot + 1 });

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

    const lblDmg = en ? 'Damage' : 'Daño';
    const lblRate = en ? 'Fire Rate' : 'Cadencia';
    const lblMana = en ? 'Mana Cost' : 'Coste Maná';
    const lblCrit = en ? 'Crit Chance' : 'Prob. Crítico';
    const lblRange = en ? 'Range' : 'Alcance';

    document.getElementById('chest-found-stats').innerHTML = `
      <div class="wstat-row"><span>${lblDmg}</span><strong>${fDmgLabel}${fmtDelta(found.damage * fPellets, current.damage * cPellets)}</strong></div>
      <div class="wstat-row"><span>${lblRate}</span><strong>${found.fireRate.toFixed(2)}/s (${fDelay}s)${fmtDelta(found.fireRate, current.fireRate)}</strong></div>
      <div class="wstat-row"><span>${lblMana}</span><strong>${found.manaCost === 0 ? t('common.freeZero') : `${found.manaCost} ✦`}${fmtDelta(found.manaCost, current.manaCost, true)}</strong></div>
      <div class="wstat-row"><span>${lblCrit}</span><strong>${Math.round((found.critChance + critBonus) * 100)}%${fmtDelta(found.critChance, current.critChance)}</strong></div>
      <div class="wstat-row"><span>${lblRange}</span><strong>${found.range.toFixed(1)}m</strong></div>
    `;

    document.getElementById('chest-curr-stats').innerHTML = `
      <div class="wstat-row"><span>${lblDmg}</span><strong>${cDmgLabel}</strong></div>
      <div class="wstat-row"><span>${lblRate}</span><strong>${current.fireRate.toFixed(2)}/s (${cDelay}s)</strong></div>
      <div class="wstat-row"><span>${lblMana}</span><strong>${current.manaCost === 0 ? t('common.freeZero') : `${current.manaCost} ✦`}</strong></div>
      <div class="wstat-row"><span>${lblCrit}</span><strong>${Math.round((current.critChance + critBonus) * 100)}%</strong></div>
      <div class="wstat-row"><span>${lblRange}</span><strong>${current.range.toFixed(1)}m</strong></div>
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
      const discLoc = locWeapon(discardedWeapon);
      this.game.spawnFloatingText(
        dropX,
        1.8,
        dropZ,
        isEnglish() ? `${discLoc.name} dropped` : `${discLoc.name} en el suelo`,
        'info'
      );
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
      const wLoc = locWeapon(weapon);
      this.game.spawnFloatingText(
        p.x,
        1.8,
        p.z,
        isEnglish() ? `${wLoc.name} dropped` : `${wLoc.name} en el suelo`,
        'info'
      );
    }
    this.activeWeaponSource = null;
    this.game.setState(GAME_STATES.PLAYING);
  }

  // ==================== DIVINE BLESSING SELECTION (1 OF 3) ====================
  openBlessingModal(title, choices, onClaimed = null) {
    this.activeBlessingChoices = choices || [];
    this.activeBlessingCallback = onClaimed || null;

    const cleanTitle =
      isEnglish() && title === 'ALTAR DE BENDICIONES'
        ? 'BLESSING ALTAR'
        : isEnglish() && title === 'ALTAR DEL CRISOL'
        ? 'CRUCIBLE ALTAR'
        : title;
    document.getElementById('blessing-modal-eyebrow').textContent = `✦ ${cleanTitle} ✦`;
    const grid = document.getElementById('blessing-choices-grid');
    grid.innerHTML = '';

    this.activeBlessingChoices.forEach((rawB, idx) => {
      const b = locBlessing(rawB);
      const rInfo = locRarity(b.rarity || 'common');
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
        <span class="blessing-pick-cta">${t('modals.blessingPick')}</span>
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
  showEndgame(payload) {
    this._lastEndgamePayload = payload;
    const {
      victory,
      wasTrialRun = false,
      trialGodId = null,
      tier4Victory = false,
      enteredTier4 = false,
      newlyUnlockedTier4 = false,
      newlyUnlockedAlchemion = false,
      newlyUnlockedPetalia = false,
      newlyUnlockedTorment = 0,
      newlyUnlockedGallery = false,
      newlyUnlockedPetGarden = false,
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
    } = payload;

    const en = isEnglish();
    const isTower = runMode === RUN_MODES.TOWER;
    const tDef = locTorment(TORMENT_LEVELS[tormentLevel] || TORMENT_LEVELS[0]);
    const tTag = tormentLevel > 0 ? (en ? ` · TORMENT ${tDef.roman}` : ` · TORMENTO ${tDef.roman}`) : '';

    const badge = document.getElementById('endgame-badge');
    if (isTower) {
      badge.textContent = newTowerRecord
        ? en
          ? `🗼 NEW RECORD · FLOOR ${towerFloor}${tTag}`
          : `🗼 NUEVO RÉCORD · PISO ${towerFloor}${tTag}`
        : en
        ? `🗼 INFINITE TOWER · FLOOR ${towerFloor}${tTag}`
        : `🗼 TORRE INFINITA · PISO ${towerFloor}${tTag}`;
      badge.className = `endgame-badge ${newTowerRecord ? 'victory' : 'defeat'}`;
    } else if (tier4Victory) {
      badge.textContent = en ? `👑 SUPREME CRUCIBLE VICTORY${tTag}` : `👑 VICTORIA SUPREMA DEL CRISOL${tTag}`;
      badge.className = 'endgame-badge victory tier4-supreme';
    } else {
      badge.textContent = victory
        ? en
          ? `DIVINE VICTORY${tTag}`
          : `VICTORIA DIVINA${tTag}`
        : enteredTier4
        ? en
          ? `DEFEAT IN TIER 4 CRUCIBLE${tTag}`
          : `DERROTA EN EL CRISOL TIER 4${tTag}`
        : en
        ? `RUN DEFEAT${tTag}`
        : `DERROTA EN LA INCURSIÓN${tTag}`;
      badge.className = `endgame-badge ${victory ? 'victory' : 'defeat'}`;
    }

    document.getElementById('endgame-title').textContent = isTower
      ? en
        ? `${godName} REACHED FLOOR ${towerFloor}`
        : `${godName} ALCANZÓ EL PISO ${towerFloor}`
      : tier4Victory
      ? en
        ? `${godName} CONQUERED THE FRACTURED CRUCIBLE!`
        : `¡${godName} DOMINÓ EL CRISOL FRACTURADO!`
      : victory
      ? en
        ? `${godName} HAS ASCENDED!`
        : `¡${godName} HA ASCENDIDO!`
      : en
      ? `${godName} HAS FALLEN`
      : `${godName} HA CAÍDO`;

    document.getElementById('endgame-subtitle').textContent = isTower
      ? en
        ? `Your Infinite Tower record is Floor ${this.game.save.data.stats.bestTowerFloor || towerFloor}.`
        : `Tu récord en la Torre Infinita es el Piso ${this.game.save.data.stats.bestTowerFloor || towerFloor}.`
      : tier4Victory
      ? en
        ? 'You survived all 4 Unstable Runes, the Minibosses, and defeated Prisma-Alchemos.'
        : 'Sobreviviste a las 4 Runas Inestables, a los Minijefes y derrotaste a Prisma-Alchemos.'
      : victory
      ? en
        ? 'You have purged all 3 Mythic Realms and vanquished every Titan.'
        : 'Has purgado los 3 Reinos Míticos y vencido a todos los Titanes.'
      : enteredTier4
      ? en
        ? `You risked your victory in ${biomeReached}. You keep all earned Divine Essence for the Pantheon Hall.`
        : `Arriesgaste tu victoria en ${biomeReached}. Conservas toda tu Esencia acumulada para el Salón del Panteón.`
      : en
      ? `Reached ${biomeReached}. Spend your Divine Essence in the Pantheon Hall to ascend.`
      : `Alcanzaste ${biomeReached}. Usa tu Esencia Divina en el Salón del Panteón para ascender.`;

    const unlockBanner = document.getElementById('endgame-unlock-banner');
    if (unlockBanner) {
      const unlockMsgs = [];
      if (payload?.earnedAmbrosia > 0) {
        unlockMsgs.push(
          en
            ? `✦ <strong>FRAGMENT OF AMBROSIA CLAIMED!</strong> — You discovered the hidden Obsidian Sanctuary and earned <strong>+${payload.earnedAmbrosia} ✦</strong>!`
            : `✦ <strong>¡FRAGMENTO DE AMBROSÍA OBTENIDO!</strong> — Descubriste el Santuario de Obsidiana y ganaste <strong>+${payload.earnedAmbrosia} ✦</strong>!`
        );
      }
      if (wasTrialRun) {
        const tgName = (trialGodId && GODS_DATA[trialGodId]?.name) || godName;
        unlockMsgs.push(
          en
            ? `🎟️ <strong>DIVINE TRIAL COMPLETED</strong> — Awaken <strong>${tgName}</strong> permanently in the Pantheon Hall to keep & upgrade them!`
            : `🎟️ <strong>PRUEBA DIVINA FINALIZADA</strong> — ¡Despierta a <strong>${tgName}</strong> permanentemente en el Salón del Panteón para conservarlo y mejorarlo!`
        );
      }
      const listedGodIds = new Set();
      for (const item of newlyReadyGods || []) {
        const gDef = GODS_DATA[item.godId];
        if (!gDef) continue;
        listedGodIds.add(item.godId);
        unlockMsgs.push(
          en
            ? `${gDef.icon} <strong>FEAT COMPLETED!</strong> — You can now awaken <strong>${gDef.name}</strong> in the Pantheon Hall (<strong>◈ ${item.cost}</strong>).`
            : `${gDef.icon} <strong>¡HAZAÑA COMPLETADA!</strong> — Ya puedes despertar a <strong>${gDef.name}</strong> en el Salón del Panteón (<strong>◈ ${item.cost}</strong>).`
        );
      }
      if (newlyUnlockedAlchemion && !listedGodIds.has('alchemion')) {
        const aCost = this.game.save.getGodUnlockStatus('alchemion').cost;
        unlockMsgs.push(
          en
            ? `⚗️ <strong>CRUCIBLE FEAT COMPLETED!</strong> — You can now awaken <strong>ALCHEMION</strong> in the Pantheon Hall (<strong>◈ ${aCost}</strong>).`
            : `⚗️ <strong>¡HAZAÑA DEL CRISOL COMPLETADA!</strong> — Ya puedes despertar a <strong>ALCHEMION</strong> en el Salón del Panteón (<strong>◈ ${aCost}</strong>).`
        );
      }
      if (newlyUnlockedPetalia && !listedGodIds.has('petalia')) {
        const pCost = this.game.save.getGodUnlockStatus('petalia').cost;
        unlockMsgs.push(
          en
            ? `🌸 <strong>CELESTIAL BLOOM FEAT COMPLETED!</strong> — Visit the Pet Garden to awaken <strong>PETALIA</strong> (<strong>◈ ${pCost}</strong>).`
            : `🌸 <strong>¡HAZAÑA DE LA FLOR CELESTIAL COMPLETADA!</strong> — Visita el Jardín de Mascotas para despertar a <strong>PETALIA</strong> (<strong>◈ ${pCost}</strong>).`
        );
      }
      if (newlyUnlockedGallery) {
        unlockMsgs.push(
          en
            ? '🎯 <strong>ARMORY & SHOOTING GALLERY UNLOCKED!</strong> — Cross the East Bridge in the Great Hall to visit the Merchant, Weapon Codex & Training Golem.'
            : '🎯 <strong>¡SALA DE ARMAS Y GALERÍA DE TIRO DESBLOQUEADA!</strong> — Cruza el puente Este del Gran Salón para acceder al Mercader, el Códice de Armas y el Gólem.'
        );
      }
      if (newlyUnlockedPetGarden) {
        unlockMsgs.push(
          en
            ? '🌿 <strong>MYTHIC PET GARDEN UNLOCKED!</strong> — Cross the West Bridge in the Great Hall to awaken and upgrade your Mythic Companion Pets.'
            : '🌿 <strong>¡JARDÍN DE LAS MASCOTAS DESBLOQUEADO!</strong> — Cruza el puente Oeste del Gran Salón para despertar y mejorar tus Mascotas Míticas.'
        );
      }
      if (newlyUnlockedTorment > 0) {
        const unlockedDef = locTorment(TORMENT_LEVELS[newlyUnlockedTorment] || TORMENT_LEVELS[1]);
        unlockMsgs.push(
          en
            ? `🔥 <strong>TORMENT ${unlockedDef.roman} UNLOCKED!</strong> — Select <strong>Hard · T-${unlockedDef.roman} (${unlockedDef.name})</strong> at the Challenge Pedestal.`
            : `🔥 <strong>¡TORMENTO ${unlockedDef.roman} DESBLOQUEADO!</strong> — Ya puedes activarlo en el Pedestal de Dificultad en modo <strong>Difícil · T-${unlockedDef.roman} (${unlockedDef.name})</strong>.`
        );
      }
      if (newlyUnlockedTier4) {
        unlockMsgs.push(
          en
            ? '🌀 <strong>SECRET TIER 4 BIOME UNLOCKED!</strong> — The Crucible Rift opens after 3-3 and in Infinite Tower.'
            : '🌀 <strong>¡BIOMA SECRETO TIER 4 DESBLOQUEADO!</strong> — La Grieta del Crisol se abre tras 3-3 y en la Torre Infinita.'
        );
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
      <div class="end-stat"><span>${isTower ? (en ? 'Floor Reached' : 'Piso Alcanzado') : en ? 'Rooms Cleared' : 'Salas Completadas'}</span><strong>${isTower ? `${en ? 'Floor' : 'Piso'} ${towerFloor}` : roomsCleared}</strong></div>
      <div class="end-stat"><span>${en ? 'Enemies Slain' : 'Enemigos Derrotados'}</span><strong>${enemiesSlain}</strong></div>
      <div class="end-stat"><span>${en ? 'Bosses Defeated' : 'Jefes Vencidos'}</span><strong>${bossLabel}</strong></div>
      <div class="end-stat"><span>${en ? 'Blessings · Time' : 'Bendiciones · Tiempo'}</span><strong>✦${blessingsCount} · ${mins}:${secs}</strong></div>
    `;

    const breakdownEl = document.getElementById('endgame-essence-breakdown');
    if (breakdownEl && essenceBreakdown) {
      const b = essenceBreakdown;
      const rows = [
        {
          label: en ? `Enemies slain (${b.enemiesSlain} × 2)` : `Enemigos derrotados (${b.enemiesSlain} × 2)`,
          val: `+${b.enemiesPts} ◈`,
        },
        {
          label: en ? `Combat / portal rooms (${b.combatRoomsCleared} × 12)` : `Salas de combate / portal (${b.combatRoomsCleared} × 12)`,
          val: `+${b.combatPts} ◈`,
        },
      ];
      if (b.challengeRoomsCleared > 0) {
        rows.push({
          label: en ? `Blood Challenges (${b.challengeRoomsCleared} × 28)` : `Desafíos de Sangre (${b.challengeRoomsCleared} × 28)`,
          val: `+${b.challengePts} ◈`,
        });
      }
      if (b.eliteRoomsCleared > 0) {
        rows.push({
          label: en ? `Elite Chambers (${b.eliteRoomsCleared} × 24)` : `Cámaras de Élites (${b.eliteRoomsCleared} × 24)`,
          val: `+${b.elitePts} ◈`,
        });
      }
      if (b.bossesDefeated > 0) {
        rows.push({
          label: en ? `Bosses & Minibosses (${b.bossesDefeated} × 75)` : `Jefes y Minijefes (${b.bossesDefeated} × 75)`,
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
          label: en ? '⚗️ Tier 4 Biome Bonus (The Fractured Crucible)' : '⚗️ Bono Bioma Tier 4 (El Crisol Fracturado)',
          val: `+${b.tier4BonusPts} ◈`,
        });
      }

      let html = rows
        .map(
          (r) => `<div class="essence-row"><span>${r.label}</span><strong>${r.val}</strong></div>`
        )
        .join('');
      if (b.totalMult > 1.005) {
        html += `<div class="essence-row essence-mult-row"><span>${en ? 'Multiplier (Diff. / Torment / Blessing)' : 'Multiplicador (Dif. / Tormento / Bendición)'}</span><strong>×${b.totalMult.toFixed(2)}</strong></div>`;
      }
      breakdownEl.innerHTML = html;
      breakdownEl.classList.remove('hidden');
    } else if (breakdownEl) {
      breakdownEl.innerHTML = '';
      breakdownEl.classList.add('hidden');
    }

    document.getElementById('endgame-essence').textContent = `+${Math.floor(essenceEarned)} ◈`;
    const retryBtn = document.getElementById('btn-endgame-retry');
    if (retryBtn) retryBtn.classList.toggle('hidden', Boolean(wasTrialRun));
    this.syncEndgameAdButton();

    this.game.setState(victory ? GAME_STATES.VICTORY : GAME_STATES.DEFEAT);
  }

  // ==================== PLAYABLE 3D PANTHEON LOBBY RENDERERS ====================
  renderLobby() {
    const en = isEnglish();
    const save = this.game.save;
    const isRoaming = this.game.lobbyPhase === 'roaming';
    const isCinematic = this.game.lobbyPhase === 'cinematic';
    const hasFocus = Boolean(this.game.lobbyInspectedGodId || this.game.lobbyInspectedPetId);
    document.getElementById('screen-lobby')?.classList.toggle('lobby-roaming', isRoaming);

    const essEl = document.getElementById('lobby-essence');
    if (essEl) essEl.textContent = `${save.data.essence}`;
    const ambEl = document.getElementById('lobby-ambrosia');
    if (ambEl) ambEl.textContent = `${save.getAmbrosiaFragments()}`;
    const bpBadge = document.getElementById('lobby-bp-badge');
    if (bpBadge) {
      bpBadge.classList.toggle('hidden', save.getBattlePassBadgeCount() <= 0);
    }
    const trialEl = document.getElementById('lobby-trial-runes');
    if (trialEl) trialEl.textContent = `${save.getTrialRunes()}`;
    const trialPill = document.getElementById('lobby-trial-runes-pill');
    if (trialPill) {
      trialPill.title = en
        ? 'Divine Trial Runes (try locked Gods at Lv.1 for 1 full incursion)'
        : 'Runas de Prueba Divina (prueba dioses bloqueados a Nv.1 durante 1 incursión)';
    }

    // Difficulty & Torment status badge in top bar
    const diff = save.data.difficulty || 'normal';
    const tormentLv = save.getEffectiveTormentLevel();
    const tDef = locTorment(TORMENT_LEVELS[tormentLv] || TORMENT_LEVELS[0]);
    const diffPill = document.getElementById('lobby-diff-pill');
    if (diffPill) {
      const diffTxt = diff === 'hard' ? t('common.hardUpper') : t('common.normalUpper');
      diffPill.textContent =
        tormentLv > 0
          ? `${diffTxt} · T-${tDef.roman}`
          : diff === 'hard'
          ? `${diffTxt} (+50%◈)`
          : diffTxt;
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
      if (isRoaming && save.isPetGardenUnlocked() && activePetId && PETS_DATA[activePetId]) {
        const pDef = locPet(activePetId);
        const pProg = save.getPetProgress(activePetId);
        petPill.textContent = `${pDef.icon} ${pDef.name} · ${t('common.lvShort', { lv: pProg.level })}${pProg.treeAwakened ? ' 🌳' : ''}`;
        petPill.classList.remove('hidden');
      } else {
        petPill.classList.add('hidden');
      }
    }
    const hideOverviewFooter =
      isRoaming ||
      isCinematic ||
      (this.game.lobbyInspectedGodId &&
        (this.game.lobbyGodViewMode === 'dialogue' || this.game.lobbyGodViewMode === 'stele'));
    if (footer) footer.classList.toggle('hidden', hideOverviewFooter);

    // Sync HUD visibility for roaming weapon dock / Prayer Statue comparison card / Cinematic announcements
    if (this.game.state === GAME_STATES.LOBBY || this.game.state === GAME_STATES.LOBBY_MODAL) {
      const showLobbyHud =
        this.game.state === GAME_STATES.LOBBY &&
        (isCinematic || (isRoaming && !this.game.lobbyInspectedGodId && !this.game.lobbyInspectedPetId));
      this.game.hud.setVisible(showLobbyHud);
      if (this.game.hud.overlay) {
        this.game.hud.overlay.classList.toggle('cinematic-mode', isCinematic);
      }
    }

    // Keep 3D statues & Ethereal/Olympian 3D Lobby signs synced cleanly!
    if (this.game.lobby && !this.game.awakenCinematic) {
      this.game.lobby.syncAllGods(save, isRoaming ? this.game.player.godId : null);
      this.game.lobby.syncSignVisibility?.(this.game.lobbyPhase, hasFocus);
    }

    // Bottom-Left Collapsible God Medallions Drawer (Propuesta C Modificada + Propuesta A Circular Orbs)
    const drawerBtn = document.getElementById('btn-lobby-god-drawer');
    const drawerLbl = document.getElementById('lobby-god-drawer-label');
    const tabsEl = document.getElementById('lobby-god-tabs');
    const chipEl = document.getElementById('lobby-selected-chip');
    const chipText = document.getElementById('lobby-selected-chip-text');
    const chipLocked = document.getElementById('lobby-selected-chip-locked');

    if (drawerBtn) {
      drawerBtn.classList.toggle('open', Boolean(this.game.lobbyDrawerOpen));
      drawerBtn.setAttribute('aria-expanded', String(Boolean(this.game.lobbyDrawerOpen)));
    }
    if (drawerLbl) {
      drawerLbl.classList.toggle('hidden', Boolean(this.game.lobbyDrawerOpen));
    }
    if (tabsEl) {
      tabsEl.classList.toggle('collapsed', !this.game.lobbyDrawerOpen);
    }

    if (tabsEl && !isRoaming) {
      tabsEl.innerHTML = '';
      const lvPrefix = en ? 'L' : 'N';
      for (const id of GOD_IDS) {
        const god = GODS_DATA[id];
        const spot = LOBBY_GOD_SPOTS[id];
        const prog = save.getGodProgress(id);
        const unlocked = save.isGodUnlocked(id);
        // Secret Goddess (Petalia) stays hidden in the Pet Garden until unlocked!
        if (spot?.hiddenInGarden && !unlocked) continue;
        const isArmedTrial = !unlocked && this.game.lobbyTrialGodId === id;
        const canBuyNow = !unlocked && save.canUnlockGod(id);
        const isSelected = id === this.game.lobbyInspectedGodId;

        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = `god-orb-btn ${isSelected ? 'selected' : ''} ${unlocked ? '' : 'locked-god'} ${canBuyNow ? 'ready-to-buy' : ''}`;
        btn.style.background = `radial-gradient(circle at 32% 28%, rgba(255,255,255,0.42) 0%, ${god.accentColor} 58%, #161824 100%)`;
        btn.setAttribute('role', 'tab');
        btn.setAttribute('aria-selected', isSelected ? 'true' : 'false');
        btn.setAttribute('aria-label', unlocked ? god.name : `${god.name} (${t('lobby.lockedBadge')})`);
        btn.title = unlocked ? god.name : `${god.name} · ${t('lobby.lockedBadge')}`;

        let badgeHtml = '';
        if (!unlocked) {
          if (isArmedTrial) badgeHtml = `<span class="god-orb-badge ready">🎟️</span>`;
          else if (canBuyNow) badgeHtml = `<span class="god-orb-badge ready">⚡</span>`;
          else badgeHtml = `<span class="god-orb-badge locked">🔒</span>`;
        } else if (prog.ascended) {
          badgeHtml = `<span class="god-orb-badge ready">👑</span>`;
        } else if (prog.level > 1 || prog.weaponUpgraded) {
          badgeHtml = `<span class="god-orb-badge">${lvPrefix}${prog.level}${prog.weaponUpgraded ? '★' : ''}</span>`;
        }

        btn.innerHTML = `<span class="god-orb-icon">${god.icon}</span>${badgeHtml}`;
        btn.addEventListener('click', () => {
          this.game.sound.playUiClick();
          this.game.inspectLobbyGod(id, 'quick');
        });
        tabsEl.appendChild(btn);
      }
    }

    // Show ONLY the single currently selected god's name chip above the bottom-left drawer!
    if (chipEl) {
      const selId = this.game.lobbyInspectedGodId;
      if (!isRoaming && selId && GODS_DATA[selId]) {
        const g = GODS_DATA[selId];
        const unlocked = save.isGodUnlocked(selId);
        if (chipText) chipText.textContent = `${g.icon} ${g.name}`;
        if (chipLocked) chipLocked.classList.toggle('hidden', unlocked);
        chipEl.classList.remove('hidden');
      } else {
        chipEl.classList.add('hidden');
      }
    }

    // Exclusive View-Mode Dispatch: Quick Card ('quick') vs Tabbed Stele ('stele') vs Bottom Dialogue Band ('dialogue')
    const quickCard = document.getElementById('lobby-god-quick-card');
    const stelePanel = document.getElementById('lobby-god-panel');
    const dialogueBand = document.getElementById('lobby-dialogue-band');

    const activeGodId = this.game.lobbyInspectedGodId;
    const mode = this.game.lobbyGodViewMode || 'none';
    const canShowGodUI = Boolean(activeGodId && !isCinematic && this.game.state === GAME_STATES.LOBBY);

    if (quickCard) {
      const showQuick = canShowGodUI && mode === 'quick';
      if (showQuick) this.renderLobbyGodQuickCard(activeGodId);
      quickCard.classList.toggle('hidden', !showQuick);
    }
    if (stelePanel) {
      const showStele = canShowGodUI && mode === 'stele';
      if (showStele) this.renderLobbyGodPanel(activeGodId);
      stelePanel.classList.toggle('hidden', !showStele);
    }
    if (dialogueBand) {
      const showDlg = canShowGodUI && mode === 'dialogue';
      if (showDlg) this.renderLobbyDialogueBand(activeGodId);
      dialogueBand.classList.toggle('hidden', !showDlg);
    }
  }

  renderLobbyGodQuickCard(godId) {
    const en = isEnglish();
    const save = this.game.save;
    const isUnlocked = save.isGodUnlocked(godId);
    const unlockSt = save.getGodUnlockStatus(godId);
    const prog = save.getGodProgress(godId);
    const cfg = getGodStatsAtLevel(godId, prog.level, prog.ascended);
    const lGod = locGod(godId) || cfg;
    const isRoaming = this.game.lobbyPhase === 'roaming';
    const isCurrentActive = isRoaming && this.game.player.godId === godId;
    const isArmedTrial = !isUnlocked && this.game.lobbyTrialGodId === godId;

    const avatarEl = document.getElementById('lqc-avatar');
    const nameEl = document.getElementById('lqc-name');
    const badgeEl = document.getElementById('lqc-status-badge');
    const roleEl = document.getElementById('lqc-role');
    const lockedBanner = document.getElementById('lqc-locked-banner');
    const lockedTitle = document.getElementById('lqc-locked-title');
    const lockedReq = document.getElementById('lqc-locked-req');
    const btnChoose = document.getElementById('btn-lqc-choose');
    const btnTrial = document.getElementById('btn-lqc-trial');
    const btnSheet = document.getElementById('btn-lqc-sheet');

    if (avatarEl) {
      avatarEl.textContent = cfg.icon;
      avatarEl.style.background = `radial-gradient(circle at 32% 28%, rgba(255,255,255,0.45) 0%, ${cfg.accentColor} 65%, #161824 100%)`;
    }
    if (nameEl) nameEl.textContent = cfg.name;
    if (roleEl) roleEl.textContent = lGod.role;
    if (btnSheet) btnSheet.textContent = t('lobby.quickViewSheet');

    if (badgeEl) {
      if (!isUnlocked) {
        badgeEl.textContent = t('lobby.lockedBadge');
        badgeEl.className = 'lqc-status-badge locked';
      } else {
        badgeEl.textContent = prog.ascended ? 'NV 5 👑' : `${t('common.lvUpper')} ${prog.level}`;
        badgeEl.className = 'lqc-status-badge';
      }
    }

    if (!isUnlocked) {
      if (lockedBanner) lockedBanner.classList.remove('hidden');
      if (lockedTitle) {
        lockedTitle.textContent = unlockSt.taskMet
          ? `✨ ${en ? 'READY TO AWAKEN' : 'LISTO PARA DESPERTAR'} · ◈ ${unlockSt.cost}`
          : `${t('lobby.lockedBannerTitle')} · ◈ ${unlockSt.cost}`;
      }
      if (lockedReq) {
        const firstPending = unlockSt.steps?.find((s) => !s.done) || unlockSt.steps?.[0];
        lockedReq.textContent = firstPending
          ? firstPending.label
          : en
          ? `Awaken statue for ◈ ${unlockSt.cost} Divine Essence.`
          : `Despierta su estatua con ◈ ${unlockSt.cost} de Esencia Divina.`;
      }

      const runes = save.getTrialRunes();
      if (unlockSt.canPurchase) {
        if (btnChoose) {
          btnChoose.classList.remove('hidden');
          btnChoose.disabled = false;
          btnChoose.textContent = en ? `⚡ Awaken · ◈ ${unlockSt.cost}` : `⚡ Despertar · ◈ ${unlockSt.cost}`;
        }
        if (btnTrial) btnTrial.classList.add('hidden');
      } else if (isArmedTrial || runes > 0) {
        if (btnChoose) btnChoose.classList.add('hidden');
        if (btnTrial) {
          btnTrial.classList.remove('hidden');
          btnTrial.disabled = false;
          btnTrial.textContent = isArmedTrial
            ? en
              ? '⚔ Continue Trial'
              : '⚔ Seguir Prueba'
            : en
            ? `🎟️ Try Rune (${runes})`
            : `🎟️ Probar Runa (${runes})`;
        }
      } else {
        if (btnChoose) btnChoose.classList.add('hidden');
        if (btnTrial) btnTrial.classList.add('hidden');
      }
    } else {
      if (lockedBanner) lockedBanner.classList.add('hidden');
      if (btnTrial) btnTrial.classList.add('hidden');
      if (btnChoose) {
        btnChoose.classList.remove('hidden');
        btnChoose.disabled = false;
        btnChoose.textContent = isCurrentActive
          ? en
            ? '✓ Continue'
            : '✓ Continuar'
          : t('lobby.quickChoose');
      }
    }
  }

  renderLobbyDialogueBand(godId) {
    const en = isEnglish();
    const save = this.game.save;
    const isUnlocked = save.isGodUnlocked(godId);
    const prog = save.getGodProgress(godId);
    const cfg = getGodStatsAtLevel(godId, prog.level, prog.ascended);
    const lGod = locGod(godId) || cfg;
    const isRoaming = this.game.lobbyPhase === 'roaming';
    const speakerGodId = isRoaming ? this.game.player.godId : null;
    const speakerCfg = speakerGodId && GODS_DATA[speakerGodId] ? GODS_DATA[speakerGodId] : null;

    const lore = getGodLoreInteraction(speakerGodId, godId, {
      isRoaming,
      isAscended: prog.ascended,
      isTargetUnlocked: isUnlocked,
      lineIndex: this.game.lobbyGodDialogueIndex || 0,
    });

    const targetAvatar = document.getElementById('ldlg-target-avatar');
    const targetName = document.getElementById('ldlg-target-name');
    const targetRole = document.getElementById('ldlg-target-role');
    const lineEl = document.getElementById('ldlg-line');
    const replyRow = document.getElementById('ldlg-reply-row');
    const speakerNameEl = document.getElementById('ldlg-speaker-name');
    const replyEl = document.getElementById('ldlg-reply');
    const speakerAvatar = document.getElementById('ldlg-speaker-avatar');
    const counterEl = document.getElementById('ldlg-counter');
    const nextLbl = document.getElementById('ldlg-next-label');
    const btnNext = document.getElementById('btn-ldlg-next');
    const btnSheet = document.getElementById('btn-ldlg-sheet');

    if (targetAvatar) {
      targetAvatar.textContent = cfg.icon;
      targetAvatar.style.background = `radial-gradient(circle at 32% 28%, rgba(255,255,255,0.45) 0%, ${cfg.accentColor} 65%, #161824 100%)`;
    }
    if (targetName) targetName.textContent = cfg.name;
    if (targetRole) targetRole.textContent = `· ${lGod.role}`;
    if (lineEl) {
      lineEl.textContent =
        lore?.line || (LOBBY_GOD_SPOTS[godId] ? `«${locGodQuote(godId, LOBBY_GOD_SPOTS[godId].quote)}»` : '');
    }

    if (replyRow) {
      if (lore?.reply) {
        replyRow.classList.remove('hidden');
        if (speakerNameEl) speakerNameEl.textContent = lore.speakerName || speakerCfg?.name || '';
        if (replyEl) replyEl.textContent = lore.reply;
        if (speakerAvatar && speakerCfg) {
          speakerAvatar.textContent = speakerCfg.icon;
          speakerAvatar.style.background = `radial-gradient(circle at 32% 28%, rgba(255,255,255,0.45) 0%, ${speakerCfg.accentColor} 65%, #161824 100%)`;
        }
      } else {
        replyRow.classList.add('hidden');
      }
    }

    const total = Math.max(1, lore?.totalLines || 1);
    const idx = (lore?.lineIndex || 0) + 1;
    if (counterEl) {
      counterEl.textContent = t('lobby.dialogueCounter', { cur: idx, tot: total });
    }
    if (nextLbl) {
      nextLbl.textContent = total > 1 ? t('lobby.nextDialogue') : en ? '✨ Greet' : '✨ Saludar';
    }
    if (btnNext) btnNext.classList.toggle('hidden', total <= 1);
    // Keep Ver Ficha cleanly accessible as an optional secondary button
    if (btnSheet) btnSheet.textContent = t('lobby.quickViewSheet');
  }

  renderLobbyGodPanel(godId) {
    const en = isEnglish();
    const save = this.game.save;
    const isUnlocked = save.isGodUnlocked(godId);
    const unlockSt = save.getGodUnlockStatus(godId);
    const prog = save.getGodProgress(godId);
    const cfg = getGodStatsAtLevel(godId, prog.level, prog.ascended);
    const lGod = locGod(godId) || cfg;
    const st = cfg.stats;
    const starterW = locWeapon(getStarterWeapon(godId, prog.weaponUpgraded));
    const spot = LOBBY_GOD_SPOTS[godId];
    const isRoaming = this.game.lobbyPhase === 'roaming';
    const isCurrentActive = isRoaming && this.game.player.godId === godId;

    const steleAvatar = document.getElementById('lobby-stele-avatar');
    if (steleAvatar) {
      steleAvatar.textContent = cfg.icon;
      steleAvatar.style.background = `radial-gradient(circle at 32% 28%, rgba(255,255,255,0.45) 0%, ${cfg.accentColor} 65%, #161824 100%)`;
    }
    const steleTalkBtn = document.getElementById('btn-lobby-stele-talk');
    if (steleTalkBtn) {
      steleTalkBtn.classList.toggle('hidden', !isUnlocked || isCurrentActive);
      steleTalkBtn.textContent = t('lobby.talkBtn');
    }

    // Keep 4-tab Stele switcher visible for BOTH unlocked and locked Gods (so players can inspect Stats, Skills, Aspectos & Lore!)
    const steleTabs = document.getElementById('lobby-stele-tabs');
    if (steleTabs) steleTabs.classList.remove('hidden');
    this._syncSteleTabsUI();

    document.getElementById('lobby-panel-eyebrow').textContent = isCurrentActive
      ? t('lobby.panelYourGod')
      : !isUnlocked
      ? t('lobby.panelSealed')
      : isRoaming
      ? t('lobby.panelGod')
      : t('lobby.panelSelect');
    document.getElementById('lobby-god-name').textContent = isUnlocked ? cfg.name : `🔒 ${cfg.name}`;
    document.getElementById('lobby-god-role').textContent = isUnlocked
      ? lGod.role
      : unlockSt.taskMet
      ? t('sanctuary.readyToAwakenRole', { role: lGod.role, cost: unlockSt.cost })
      : t('sanctuary.lockedRole', { role: lGod.role, cost: unlockSt.cost });
    document.getElementById('lobby-god-quote').textContent = spot ? `«${locGodQuote(godId, spot.quote)}»` : '';

    // Interactive Pantheon Lore & God-to-God Conversation Box (inside Tab 3: Crónica)
    const loreBox = document.getElementById('lobby-god-lore-box');
    const loreTag = document.getElementById('lobby-god-lore-tag');
    const loreLine = document.getElementById('lobby-god-lore-line');
    const loreReply = document.getElementById('lobby-god-lore-reply');
    const talkBtn = document.getElementById('btn-lobby-god-talk');
    if (loreBox) {
      const speakerGodId = isRoaming ? this.game.player.godId : null;
      const lore = getGodLoreInteraction(speakerGodId, godId, {
        isRoaming,
        isAscended: prog.ascended,
        isTargetUnlocked: isUnlocked,
        lineIndex: this.game.lobbyGodDialogueIndex || 0,
      });
      if (lore) {
        loreBox.classList.remove('hidden');
        loreBox.classList.toggle('is-dialogue', lore.mode === 'dialogue');
        if (loreTag) loreTag.textContent = lore.tag;
        if (loreLine) loreLine.textContent = lore.line;
        if (loreReply) {
          if (lore.reply) {
            loreReply.textContent = `— ${lore.speakerName}: ${lore.reply}`;
            loreReply.classList.remove('hidden');
          } else {
            loreReply.textContent = '';
            loreReply.classList.add('hidden');
          }
        }
        if (talkBtn) {
          talkBtn.textContent =
            lore.totalLines > 1
              ? en
                ? `💬 Talk (${lore.lineIndex + 1}/${lore.totalLines})`
                : `💬 Hablar (${lore.lineIndex + 1}/${lore.totalLines})`
              : en
              ? '✨ Greet'
              : '✨ Saludar';
        }
      } else {
        loreBox.classList.add('hidden');
      }
    }

    const lvEl = document.getElementById('lobby-god-level');
    lvEl.textContent = !isUnlocked ? '🔒' : prog.ascended ? '5 👑' : `${prog.level} / 5`;
    lvEl.parentElement.classList.toggle('ascended', isUnlocked && prog.ascended);

    // Stat Bars
    const statsEl = document.getElementById('lobby-inspector-stats');
    const statRows = [
      { label: t('sanctuary.statHp'), val: t('common.hitsUnit', { n: st.hp }), pct: (st.hp / 11) * 100 },
      { label: t('sanctuary.statShield'), val: t('common.hitsUnit', { n: st.shield }), pct: (st.shield / 10) * 100 },
      { label: t('sanctuary.statMana'), val: `${st.mana}`, pct: (st.mana / 335) * 100 },
      { label: t('sanctuary.statSpeed'), val: `${st.speed.toFixed(1)} m/s`, pct: (st.speed / 10.5) * 100 },
      { label: t('sanctuary.statCrit'), val: `${Math.round((starterW.critChance + st.critBonus) * 100)}%`, pct: ((starterW.critChance + st.critBonus) / 0.72) * 100 },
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

    // Kit lines (Tab 2: Habilidades)
    const manaTag = starterW.manaCost === 0 ? t('common.free') : `${starterW.manaCost} ✦`;
    const intervalTag = `${(1 / Math.max(0.1, starterW.fireRate)).toFixed(2)}s`;
    document.getElementById('lobby-kit-weapon-name').textContent = `${starterW.name} (${manaTag} · ${intervalTag})`;
    document.getElementById('lobby-kit-weapon-desc').textContent = starterW.specialEffect;
    document.getElementById('lobby-kit-weapon-lv5').textContent = prog.ascended
      ? t('sanctuary.lv5ForgedAscended', { mana: `${starterW.manaCost} ✦`, delay: intervalTag })
      : prog.weaponUpgraded
      ? en
        ? `✓ Lv.5 Forged Weapon active (${starterW.manaCost} ✦ · ${intervalTag}).`
        : `✓ Arma Forjada Nv.5 activa (${starterW.manaCost} ✦ · ${intervalTag}).`
      : lGod.weaponLv5Desc || (en ? '(At Lv.5: forgeable at the Supreme Forger)' : '(En Nv.5: forjable con el Forjador Supremo)');

    document.getElementById('lobby-kit-ability-name').textContent = `${lGod.ability.name} (${cfg.ability.manaCost} ✦ · ${st.abilityCd.toFixed(1)}s)`;
    document.getElementById('lobby-kit-ability-desc').textContent = lGod.ability.desc;
    document.getElementById('lobby-kit-ability-lv4').textContent = prog.ascended
      ? lGod.ascension?.abilitySummary || (en ? '👑 Empowered Supreme Ability.' : '👑 Habilidad Suprema potenciada.')
      : prog.level >= 4
      ? `✓ ${lGod.ability.lv4Desc}`
      : lGod.ability.lv4Desc || '';

    document.getElementById('lobby-kit-passive-name').textContent = lGod.passive.name;
    document.getElementById('lobby-kit-passive-desc').textContent = lGod.passive.desc;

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
        ? `✨ ${en ? 'Awaken' : 'Despertar'} · ◈ ${unlockSt.cost}`
        : `🔒 ${en ? 'Locked' : 'Bloqueado'} · ◈ ${unlockSt.cost}`;
      milestonesEl.classList.add('hidden');
      btnUp.classList.add('hidden');
      forgerHint.classList.add('hidden');
      if (lockTitle) {
        lockTitle.textContent = unlockSt.taskMet
          ? t('lobby.statueReadyTitle')
          : t('lobby.statueSealedTitle', { name: cfg.name });
      }
      if (lockSub) {
        lockSub.textContent = unlockSt.hasTask
          ? unlockSt.taskMet
            ? t('lobby.statueReadySub', { cost: unlockSt.cost })
            : t('lobby.statueTaskSub', { name: cfg.name, cost: unlockSt.cost })
          : t('lobby.statueDirectSub', { name: cfg.name, cost: unlockSt.cost });
      }
      lockList.innerHTML = unlockSt.steps
        .map(
          (s) =>
            `<li class="lock-req-item ${s.done ? 'done' : ''}"><span class="lock-req-icon">${s.done ? '✓' : '○'}</span><span>${s.label}</span></li>`
        )
        .join('');

      // Divine Trial Rune button (Option B: consumes 1 Rune immediately for 1 full Lv.1 incursion!)
      const btnTrial = document.getElementById('btn-lobby-trial-god');
      const trialTxt = document.getElementById('lobby-trial-god-text');
      const trialCnt = document.getElementById('lobby-trial-god-count');
      const runesCount = save.getTrialRunes();
      const isArmedTrial = this.game.lobbyTrialGodId === godId;
      if (btnTrial && trialTxt && trialCnt) {
        btnTrial.classList.remove('hidden');
        if (isArmedTrial) {
          btnTrial.disabled = false;
          trialTxt.textContent = en ? `⚔ Walk in Trial Mode (${cfg.name} Lv.1)` : `⚔ Caminar en Prueba (${cfg.name} Nv.1)`;
          trialCnt.textContent = en ? 'ACTIVE' : 'ACTIVA';
        } else if (runesCount > 0) {
          btnTrial.disabled = false;
          trialTxt.textContent = en ? '🎟️ Try for 1 Incursion (Lv.1)' : '🎟️ Probar por 1 Incursión (Nv.1)';
          trialCnt.textContent = `🎟️ ${runesCount}`;
        } else {
          btnTrial.disabled = true;
          trialTxt.textContent = en ? '🎟️ Requires 1 Trial Rune (Chests)' : '🎟️ Requiere 1 Runa de Prueba (Cofres)';
          trialCnt.textContent = '🎟️ 0';
        }
      }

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
            ? t('lobby.directBuyGod', { name: cfg.name })
            : t('lobby.directBuyOffline');
        }
        if (priceEl) priceEl.textContent = directProd.priceDisplay;
      } else if (btnDirectBuy) {
        btnDirectBuy.classList.add('hidden');
      }
      lockPanel.classList.remove('hidden');
    } else {
      const btnTrial = document.getElementById('btn-lobby-trial-god');
      if (btnTrial) btnTrial.classList.add('hidden');
      const btnDirectBuy = document.getElementById('btn-lobby-direct-buy-god');
      if (btnDirectBuy) btnDirectBuy.classList.add('hidden');
      lockPanel.classList.add('hidden');
      milestonesEl.classList.remove('hidden');

      tierTag.textContent = prog.ascended
        ? en
          ? '👑 Ascended'
          : '👑 Ascendido'
        : prog.weaponUpgraded
        ? t('sanctuary.weaponForged')
        : t('sanctuary.tierLv', { lv: prog.level });

      const pips = [
        { lbl: t('common.lvShort', { lv: 1 }), reached: prog.level >= 1, cls: '' },
        { lbl: t('common.lvShort', { lv: 2 }), reached: prog.level >= 2, cls: '' },
        { lbl: t('common.lvShort', { lv: 3 }), reached: prog.level >= 3, cls: '' },
        { lbl: `${t('common.lvShort', { lv: 4 })}+`, reached: prog.level >= 4, cls: 'special' },
        { lbl: t('common.lvShort', { lv: 5 }), reached: prog.level >= 5, cls: 'special' },
        { lbl: '👑 Sup.', reached: prog.ascended, cls: 'supreme' },
      ];
      milestonesEl.innerHTML = pips
        .map((p) => `<div class="milestone-pip ${p.cls} ${p.reached ? 'reached' : ''}">${p.lbl}</div>`)
        .join('');

      const nextCost = save.getNextLevelCost(godId);
      if (nextCost !== null) {
        btnUp.classList.remove('hidden');
        upText.textContent = t('lobby.upgradeTo', { lv: prog.level + 1 });
        upCost.textContent = `◈ ${nextCost}`;
        btnUp.disabled = !save.canUpgradeGod(godId);
        forgerHint.classList.add('hidden');
      } else {
        btnUp.classList.add('hidden');
        forgerHint.classList.remove('hidden');
        if (!prog.weaponUpgraded) {
          forgerHint.className = 'lobby-forger-hint';
          forgerHint.textContent = t('lobby.forgerHintWeapon', { cost: UPGRADE_COSTS.WEAPON_FORGE });
        } else if (!prog.ascended) {
          forgerHint.className = 'lobby-forger-hint';
          forgerHint.textContent = t('lobby.forgerHintAscend', { cost: UPGRADE_COSTS.GOD_ASCENSION });
        } else {
          forgerHint.className = 'lobby-forger-hint ascended';
          forgerHint.textContent = t('lobby.forgerHintDone', {
            title: lGod.ascension?.title || (en ? 'Supreme Form' : 'Forma Suprema'),
          });
        }
      }
    }

    // Always render this specific God's Aspectos tab (locked OR unlocked — never stale previous God's skins!)
    this.seasonUI?.renderSteleSkinsTab(godId);

    // Select / Walk / Switch / Awaken CTA
    const selBtn = document.getElementById('btn-lobby-select-god');
    const selLabel = document.getElementById('lobby-select-god-label');
    const isArmedTrial = !isUnlocked && this.game.lobbyTrialGodId === godId;
    selBtn.classList.toggle('btn-awaken', !isUnlocked && !isArmedTrial && unlockSt.canPurchase);
    if (!isUnlocked) {
      if (isArmedTrial) {
        selBtn.disabled = false;
        selLabel.textContent = isCurrentActive
          ? t('lobby.ctaContinue')
          : en
          ? `🎟️ CONTINUE TRIAL (${cfg.name} LV.1)`
          : `🎟️ CONTINUAR PRUEBA (${cfg.name} NV.1)`;
      } else if (unlockSt.canPurchase) {
        selBtn.disabled = false;
        selLabel.textContent = t('lobby.ctaAwaken', { name: cfg.name, cost: unlockSt.cost });
      } else if (unlockSt.taskMet) {
        selBtn.disabled = true;
        selLabel.textContent = t('lobby.ctaMissingEssence', { need: unlockSt.essenceNeeded, cost: unlockSt.cost });
      } else {
        selBtn.disabled = true;
        selLabel.textContent = t('lobby.ctaCompleteTask', { cost: unlockSt.cost });
      }
    } else if (isCurrentActive) {
      selBtn.disabled = false;
      selLabel.textContent = t('lobby.ctaContinue');
    } else if (isRoaming) {
      selBtn.disabled = false;
      selLabel.textContent = t('lobby.ctaSwitch', { name: cfg.name });
    } else {
      selBtn.disabled = false;
      selLabel.textContent = t('lobby.ctaWalk', { name: cfg.name });
    }
  }

  // ==================== LOBBY STATION MODALS ====================
  openLobbyModal(kind, focusPetId = null) {
    this.activeLobbyModal = kind;
    this.game.lobbyInspectedGodId = null;
    this.game.lobbyGodViewMode = 'none';
    document.getElementById('lobby-god-quick-card')?.classList.add('hidden');
    document.getElementById('lobby-god-panel')?.classList.add('hidden');
    document.getElementById('lobby-dialogue-band')?.classList.add('hidden');
    if (this.game.lobby) this.game.lobby.focusedGodId = null;
    if (kind === 'pet_garden' && focusPetId && PETS_DATA[focusPetId]) {
      this.selectedPetTabId = focusPetId;
    }
    if (kind === 'pet_garden') {
      this.game.focusLobbyPet(this.selectedPetTabId, true);
    } else {
      this.game.clearLobbyPetFocus();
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
    this.game.clearLobbyPetFocus();
    this.game.setState(GAME_STATES.LOBBY);
  }

  renderForgerModal() {
    const en = isEnglish();
    const save = this.game.save;
    const godId = this.game.player.godId || save.data.selectedGod;
    const isTrialGod = !save.isGodUnlocked(godId);
    const prog = isTrialGod ? { level: 1, weaponUpgraded: false, ascended: false } : save.getGodProgress(godId);
    const cfg = getGodStatsAtLevel(godId, prog.level, prog.ascended);
    const lGod = locGod(godId) || cfg;
    const baseW = locWeapon(getStarterWeapon(godId, false));
    const upgW = locWeapon(getStarterWeapon(godId, true));

    document.getElementById('forger-god-summary').innerHTML = isTrialGod
      ? en
        ? `<strong>🎟️ ${cfg.name} (Trial Mode · Lv.1)</strong> — Awaken permanently in the Grand Hall to forge their Weapon & Supreme Form.`
        : `<strong>🎟️ ${cfg.name} (Modo Prueba · Nv.1)</strong> — Despiértalo permanentemente en el Gran Salón para forjar su Arma y Forma Suprema.`
      : t('modals.forgerSummary', {
          name: cfg.name,
          role: lGod.role,
          lv: prog.level,
          ess: save.data.essence,
        });

    // Track 1: Weapon Lv.5 Evolution
    const cardW = document.getElementById('forger-card-weapon');
    const stW = document.getElementById('forger-weapon-status');
    const descW = document.getElementById('forger-weapon-desc');
    const btnW = document.getElementById('btn-forger-weapon');
    const txtW = document.getElementById('btn-forger-weapon-text');
    const costW = document.getElementById('forger-weapon-cost');
    if (costW) costW.textContent = prog.weaponUpgraded ? '✓' : `◈ ${UPGRADE_COSTS.WEAPON_FORGE}`;
    descW.textContent = `${baseW.name} → ${upgW.name} (${upgW.manaCost} ✦): ${upgW.specialEffect}`;

    if (isTrialGod) {
      cardW.className = 'forger-track-card';
      stW.className = 'forger-status-pill';
      stW.textContent = en ? '🎟️ Trial Mode' : '🎟️ Modo Prueba';
      txtW.textContent = en ? 'Unlock God Permanently' : 'Desbloquea al Dios primero';
      btnW.disabled = true;
    } else if (prog.weaponUpgraded) {
      cardW.className = 'forger-track-card done';
      stW.className = 'forger-status-pill done';
      stW.textContent = t('modals.forgerWeaponDone');
      txtW.textContent = t('modals.forgerWeaponBtnDone');
      btnW.disabled = true;
    } else if (prog.level < 5) {
      cardW.className = 'forger-track-card';
      stW.className = 'forger-status-pill';
      stW.textContent = t('modals.forgerReqLv5', { lv: prog.level });
      txtW.textContent = t('modals.forgerBtnReqLv5');
      btnW.disabled = true;
    } else {
      cardW.className = 'forger-track-card ready';
      stW.className = 'forger-status-pill';
      stW.textContent = t('modals.forgerReadyAnvil');
      txtW.textContent = t('modals.forgerBtnWeapon');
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
    descA.textContent = lGod.ascension
      ? `${lGod.ascension.title}: ${lGod.ascension.desc}`
      : en
      ? 'Supreme divine armor with rotating crown/halo and empowered stats.'
      : 'Armadura divina suprema con corona/halo giratorio y estadísticas potenciadas.';

    if (isTrialGod) {
      cardA.className = 'forger-track-card';
      stA.className = 'forger-status-pill';
      stA.textContent = en ? '🎟️ Trial Mode' : '🎟️ Modo Prueba';
      txtA.textContent = en ? 'Unlock God Permanently' : 'Desbloquea al Dios primero';
      btnA.disabled = true;
    } else if (prog.ascended) {
      cardA.className = 'forger-track-card done';
      stA.className = 'forger-status-pill done';
      stA.textContent = t('modals.forgerAscendDone');
      txtA.textContent = t('modals.forgerAscendBtnDone');
      btnA.disabled = true;
    } else if (!prog.weaponUpgraded) {
      cardA.className = 'forger-track-card';
      stA.className = 'forger-status-pill';
      stA.textContent = t('modals.forgerReqForged');
      txtA.textContent = t('modals.forgerBtnReqForged');
      btnA.disabled = true;
    } else {
      cardA.className = 'forger-track-card ready';
      stA.className = 'forger-status-pill';
      stA.textContent = t('modals.forgerReadyAscend');
      txtA.textContent = t('modals.forgerBtnAscend');
      btnA.disabled = !save.canAscendGod(godId);
    }
  }

  renderPrayerModal(customErr = null) {
    const en = isEnglish();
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
    const nextLabel = nextCfg ? (en ? `Level ${st.level + 1}` : nextCfg.label) : '';

    document.getElementById('prayer-level-badge').textContent =
      st.level === 0
        ? t('modals.prayerLevelBase')
        : st.level >= 5
        ? t('modals.prayerLevelMax')
        : t('modals.prayerLevelNum', { lv: st.level });

    const used = Boolean(this.game.lobbyPrayerUsed);
    const usesBadge = document.getElementById('prayer-uses-badge');
    usesBadge.textContent = used ? t('modals.prayerUsedPill') : t('modals.prayerReadyPill');
    usesBadge.className = `prayer-uses-pill ${used ? 'used' : 'ready'}`;

    const r = lvlCfg.rates;
    const chips = [
      { cls: 'common', label: locRarity('common').label, pct: r.common },
      { cls: 'rare', label: locRarity('rare').label, pct: r.rare },
      { cls: 'epic', label: locRarity('epic').label, pct: r.epic },
      { cls: 'legendary', label: locRarity('legendary').label, pct: r.legendary },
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
      nextEl.textContent = t('modals.prayerNextPreview', {
        label: nextLabel,
        c: nr.common,
        r: nr.rare,
        e: nr.epic,
        l: nr.legendary,
      });
    } else {
      nextEl.textContent = t('modals.prayerMaxPreview');
    }

    const btnCast = document.getElementById('btn-prayer-cast');
    btnCast.disabled = used;
    btnCast.querySelector('span').textContent = used ? t('modals.prayerCastUsed') : t('modals.prayerCastReady');

    const btnUp = document.getElementById('btn-prayer-upgrade');
    const upTxt = document.getElementById('btn-prayer-upgrade-text');
    const upCost = document.getElementById('btn-prayer-upgrade-cost');
    if (!nextCfg) {
      upTxt.textContent = t('modals.prayerUpMax');
      upCost.textContent = t('common.max');
      btnUp.disabled = true;
    } else {
      upTxt.textContent = t('modals.prayerUpNext', { label: nextLabel });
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
        extraMeta.textContent = t('common.todayRemaining', { rem: adSt.remaining, max: adSt.max });
        if (adSt.instant) {
          extraTxt.textContent = t('modals.prayerExtraInstant');
        } else if (adSt.available) {
          extraTxt.textContent = t('modals.prayerExtraAd');
        } else if (adSt.reason === 'offline') {
          extraTxt.textContent = t('modals.prayerExtraOffline');
        } else {
          extraTxt.textContent = t('modals.prayerExtraExhausted');
        }
        if (customErr) {
          extraNote.textContent = customErr;
          extraNote.classList.remove('hidden');
        } else if (adSt.reason === 'offline') {
          extraNote.textContent = t('modals.prayerExtraOfflineNote');
          extraNote.classList.remove('hidden');
        } else {
          extraNote.classList.add('hidden');
        }
      }
    }
  }

  renderDifficultyModal() {
    const en = isEnglish();
    const save = this.game.save;
    const diff = save.data.difficulty || 'normal';
    const isHard = diff === 'hard';
    const maxUnlocked = save.getMaxTormentUnlocked();
    const lv = save.getEffectiveTormentLevel();
    const maxPossible = TORMENT_LEVELS.length - 1;

    document.querySelectorAll('#modal-difficulty .diff-btn').forEach((btn) => {
      btn.classList.toggle('active', btn.dataset.diff === diff);
    });

    // Sequential Torment steps track (T-0 .. T-V)
    const stepsEl = document.getElementById('lobby-torment-steps');
    if (stepsEl) {
      stepsEl.innerHTML = '';
      for (let i = 0; i <= maxPossible; i++) {
        const td = TORMENT_LEVELS[i];
        const unlocked = i <= maxUnlocked;
        const btn = document.createElement('button');
        btn.type = 'button';
        const isCurrent = isHard && i === lv;
        btn.className = `torment-step-pill${unlocked ? ' unlocked' : ''}${isCurrent ? ' active' : ''}${!isHard ? ' normal-disabled' : ''}`;
        btn.disabled = !isHard || !unlocked;
        btn.textContent = i === 0 ? 'T-0' : unlocked ? `🔥 T-${td.roman}` : `🔒 T-${td.roman}`;
        btn.title = !isHard
          ? en
            ? 'Torment is only available on Hard difficulty'
            : 'Tormento solo disponible en dificultad Difícil'
          : unlocked
          ? locTorment(td).name
          : en
          ? `Clear Hard ${i === 1 ? '(T-0)' : `Torment ${TORMENT_LEVELS[i - 1].roman}`} to unlock`
          : `Completa Difícil ${i === 1 ? '(T-0)' : `Tormento ${TORMENT_LEVELS[i - 1].roman}`} para desbloquear`;
        if (isHard && unlocked) {
          btn.addEventListener('click', () => {
            this.game.sound.playUiClick();
            this.game.setTormentLevel(i);
          });
        }
        stepsEl.appendChild(btn);
      }
    }

    const lockedEl = document.getElementById('lobby-torment-locked');
    const controlsEl = document.getElementById('lobby-torment-controls');
    const canInteract = isHard && maxUnlocked > 0;

    if (lockedEl) {
      lockedEl.classList.toggle('hidden', canInteract);
      if (!isHard) {
        lockedEl.innerHTML = en
          ? '🔒 Torment mode is <strong>not available on Normal</strong>. Switch to <strong>Hard</strong> difficulty to activate or unlock Torment levels (I–V).'
          : '🔒 El modo Tormento <strong>no está disponible en Normal</strong>. Cambia a dificultad <strong>Difícil</strong> para activar o desbloquear los niveles de Tormento (I–V).';
      } else if (maxUnlocked <= 0) {
        lockedEl.innerHTML = en
          ? '🔒 Complete a Campaign incursion (3-3) on <strong>Hard (No Torment)</strong> first to unlock <strong>Torment I</strong>.'
          : '🔒 Completa una incursión (3-3) en <strong>Difícil (Sin Tormento)</strong> primero para desbloquear <strong>Tormento I</strong>.';
      }
    }
    if (controlsEl) {
      controlsEl.classList.toggle('hidden', !canInteract);
    }

    if (canInteract) {
      const tDef = locTorment(TORMENT_LEVELS[lv] || TORMENT_LEVELS[0]);
      document.getElementById('lobby-torment-name').textContent =
        lv > 0
          ? `${en ? '🔥 Torment' : '🔥 Tormento'} ${tDef.roman} · ${tDef.name}`
          : en
          ? 'No Torment (T-0)'
          : 'Sin Tormento (T-0)';
      document.getElementById('lobby-torment-desc').textContent = tDef.shortDesc;
      document.getElementById('btn-lobby-torment-dec').disabled = lv <= 0;
      document.getElementById('btn-lobby-torment-inc').disabled = lv >= maxUnlocked;

      const nextGoalEl = document.getElementById('lobby-torment-next-goal');
      if (nextGoalEl) {
        if (maxUnlocked < maxPossible) {
          const curRom = TORMENT_LEVELS[maxUnlocked].roman;
          const nextRom = TORMENT_LEVELS[maxUnlocked + 1].roman;
          nextGoalEl.innerHTML = en
            ? `🎯 Next unlock: clear Campaign (3-3) on <strong>Hard · Torment ${curRom}</strong> to unlock <strong>Torment ${nextRom}</strong>.`
            : `🎯 Siguiente desbloqueo: completa la Campaña (3-3) en <strong>Difícil · Tormento ${curRom}</strong> para abrir <strong>Tormento ${nextRom}</strong>.`;
        } else {
          nextGoalEl.innerHTML = en
            ? '🏆 <strong>All Torment tiers (I–V) unlocked!</strong> Bosses gain massive HP, Divine Armor & Phase Shields at every tier.'
            : '🏆 <strong>¡Todos los niveles de Tormento (I–V) desbloqueados!</strong> Los jefes escalan su vida, armadura y escudos en cada nivel.';
        }
      }
    }
  }

  renderChroniclesModal() {
    const en = isEnglish();
    const save = this.game.save;
    const st = save.data.stats;
    const pr = save.data.progression || {};
    const statue = save.getPrayerStatueState();
    const ascendedCount = Object.values(save.data.gods).filter((g) => g.ascended).length;
    const unlockedGodsCount = save.getUnlockedGodCount();
    const maxTormentUnlocked = save.getMaxTormentUnlocked();
    const tormentTag =
      maxTormentUnlocked > 0 ? `T-${TORMENT_LEVELS[maxTormentUnlocked]?.roman || maxTormentUnlocked} / T-V` : en ? 'Locked (Clear Hard)' : 'Bloqueado (Vence Difícil)';
    const cs = save.getWeaponCodexSummary();

    document.getElementById('chronicles-stats-grid').innerHTML = `
      <div class="end-stat"><span>${t('modals.chroniclesRunsVictories')}</span><strong>${st.runsPlayed} / ${st.victories}</strong></div>
      <div class="end-stat"><span>${t('modals.chroniclesBosses')}</span><strong>${st.bossesDefeated}</strong></div>
      <div class="end-stat"><span>${t('modals.chroniclesEnemies')}</span><strong>${st.enemiesSlain}</strong></div>
      <div class="end-stat"><span>${t('modals.chroniclesTower')}</span><strong>${st.bestTowerFloor > 0 ? `${en ? 'Floor' : 'Piso'} ${st.bestTowerFloor}` : '—'}</strong></div>
    `;

    const checks = en
      ? [
          `⚔️ Awakened Gods: <strong>${unlockedGodsCount} / ${GOD_IDS.length}</strong> · 👑 Ascended: <strong>${ascendedCount} / ${GOD_IDS.length}</strong>`,
          `${pr.normalCleared ? '✅' : '⬜'} Normal Campaign cleared (3-3) · ${pr.hardCleared ? '✅' : '⬜'} Hard (3-3) · ${save.isTier4Unlocked() ? '✅' : '⬜'} Tier 4 Biome`,
          `🔥 Torment Unlocked (Hard): <strong>${tormentTag}</strong>`,
          `🗿 Prayer Statue: ${statue.unlocked ? `Level ${statue.level}/5` : 'Locked'} · 🐾 Pets: ${save.getUnlockedPetCount()}/${PET_IDS.length} (🌳 ${save.getTreeAwakenedPetCount()}/${PET_IDS.length})`,
          `📖 Weapon Codex: ${cs.unlocked} / ${cs.total} mastered (${cs.discovered} discovered)`,
        ]
      : [
          `⚔️ Dioses Despertados: <strong>${unlockedGodsCount} / ${GOD_IDS.length}</strong> · 👑 Ascendidos: <strong>${ascendedCount} / ${GOD_IDS.length}</strong>`,
          `${pr.normalCleared ? '✅' : '⬜'} Campaña Normal completada (3-3) · ${pr.hardCleared ? '✅' : '⬜'} Difícil (3-3) · ${save.isTier4Unlocked() ? '✅' : '⬜'} Bioma Tier 4`,
          `🔥 Tormento Desbloqueado (Difícil): <strong>${tormentTag}</strong>`,
          `🗿 Estatua de la Plegaria: ${statue.unlocked ? `Nivel ${statue.level}/5` : 'Bloqueada'} · 🐾 Mascotas: ${save.getUnlockedPetCount()}/${PET_IDS.length} (🌳 ${save.getTreeAwakenedPetCount()}/${PET_IDS.length})`,
          `📖 Códice de Armas: ${cs.unlocked} / ${cs.total} dominadas (${cs.discovered} descubiertas)`,
        ];

    const godTaskRows = [];
    for (const id of GOD_IDS) {
      if (id === 'aurelius') continue;
      const g = GODS_DATA[id];
      const ust = save.getGodUnlockStatus(id);
      if (ust.unlocked) {
        godTaskRows.push(`✅ <strong>${g.icon} ${g.name}</strong> — ${en ? 'Awakened' : 'Despertado'}`);
      } else if (ust.hasTask) {
        const progStr = ust.progressTarget > 1 ? ` (${ust.progressCurrent}/${ust.progressTarget})` : '';
        const icon = ust.taskMet ? '⚡' : '⬜';
        const statusTail = ust.taskMet
          ? `${en ? 'Ready' : 'Listo'} · <strong>◈ ${ust.cost}</strong>`
          : `${ust.taskLabel}${progStr} · ◈ ${ust.cost}`;
        godTaskRows.push(`${icon} <strong>${g.icon} ${g.name}</strong> — ${statusTail}`);
      } else {
        godTaskRows.push(
          `⚡ <strong>${g.icon} ${g.name}</strong> — ${en ? 'Direct unlock' : 'Desbloqueo directo'} · <strong>◈ ${ust.cost}</strong>`
        );
      }
    }

    document.getElementById('chronicles-unlocks').innerHTML =
      checks.map((c) => `<div>${c}</div>`).join('') +
      `<div class="chronicles-god-tasks-head">${t('modals.chroniclesTasksHead')}</div>` +
      `<div class="chronicles-god-tasks">${godTaskRows.map((r) => `<div>${r}</div>`).join('')}</div>`;
  }

  renderMerchantModal() {
    const idx = this.game.lobby?.merchantNpc?.quoteIdx || 0;
    const esQuote = MERCHANT_LOBBY_QUOTES[idx % MERCHANT_LOBBY_QUOTES.length];
    document.getElementById('merchant-lobby-quote').textContent = locMerchantQuote(idx, esQuote);
  }

  // ==================== PET GARDEN SANCTUARY MODAL & MYSTICAL SACRED TREE MODAL ====================
  renderPetGardenModal() {
    const en = isEnglish();
    const save = this.game.save;
    const equippedId = save.getSelectedPet();
    const activePet = equippedId ? locPet(equippedId) : null;
    const bannerEl = document.getElementById('pet-garden-active-banner');
    if (bannerEl) {
      if (activePet) {
        const ep = save.getPetProgress(equippedId);
        const treeStr = ep.treeAwakened ? (en ? ' · 🌳 Awakening Active' : ' · 🌳 Despertar Activo') : '';
        bannerEl.innerHTML = t('modals.petActiveYes', {
          icon: activePet.icon,
          name: activePet.name,
          lv: ep.level,
          tree: treeStr,
          ess: save.data.essence,
        });
      } else {
        bannerEl.innerHTML = t('modals.petActiveNo', { cost: PET_UNLOCK_COST, ess: save.data.essence });
      }
    }

    // 5 Pet Selector Tabs (4 Base Pets + Bichito)
    const tabsEl = document.getElementById('pet-garden-tabs');
    if (tabsEl) {
      tabsEl.innerHTML = '';
      for (const pid of PET_IDS) {
        const def = locPet(pid);
        const prog = save.getPetProgress(pid);
        const reqMet = save.isPetRequirementMet ? save.isPetRequirementMet(pid) : true;
        const isEq = equippedId === pid;
        const btn = document.createElement('button');
        btn.className = `pet-tab-btn ${pid === this.selectedPetTabId ? 'active' : ''} ${isEq ? 'equipped' : ''}`;
        const sub = !prog.unlocked
          ? !reqMet
            ? `🔒 🌸 Petalia`
            : `🔒 ◈${PET_UNLOCK_COST}`
          : isEq
          ? `✓ ${en ? 'Active' : 'Activa'} · ${t('common.lvShort', { lv: prog.level })}`
          : `${t('common.lvShort', { lv: prog.level })}/5${prog.treeAwakened ? ' 🌳' : ''}`;
        btn.innerHTML = `
          <span class="pet-tab-icon">${def.icon}</span>
          <span>${def.name}</span>
          <span class="pet-tab-sub">${sub}</span>
        `;
        btn.addEventListener('click', () => {
          this.game.sound.playUiClick();
          this.selectedPetTabId = pid;
          this.game.focusLobbyPet(pid, true);
          this.renderPetGardenModal();
        });
        tabsEl.appendChild(btn);
      }
    }

    const petId = this.selectedPetTabId;
    if (!this.petGardenSubTab) this.petGardenSubTab = 'info';

    // Bind & render Info vs 🎨 Aspectos 3D subtabs inside the Pet Garden
    const subtabsWrap = document.getElementById('pet-garden-subtabs');
    if (subtabsWrap) {
      if (!subtabsWrap.dataset.bound) {
        subtabsWrap.dataset.bound = '1';
        subtabsWrap.querySelectorAll('.pet-subtab-btn').forEach((btn) => {
          btn.addEventListener('click', () => {
            this.game.sound?.playUiClick?.();
            this.petGardenSubTab = btn.dataset.petSubtab || 'info';
            this.renderPetGardenModal();
          });
        });
      }
      subtabsWrap.querySelectorAll('.pet-subtab-btn').forEach((btn) => {
        const key = btn.dataset.petSubtab;
        btn.classList.toggle('active', key === this.petGardenSubTab);
        if (key === 'info') {
          btn.textContent = en ? '🐾 Info & Upgrades' : '🐾 Info & Mejoras';
        }
      });
      const skinsTabBtn = subtabsWrap.querySelector('[data-pet-subtab="skins"]');
      if (skinsTabBtn) {
        const petSkinsCount = this.seasonUI?.getPetSkinsCountForPet?.(petId) ?? 0;
        skinsTabBtn.innerHTML = `${en ? '🎨 Aspects 3D' : '🎨 Aspectos 3D'} ${
          petSkinsCount > 0 ? `<span id="pet-skins-tab-count" class="pet-subtab-count">${petSkinsCount}</span>` : ''
        }`;
      }
    }

    const detailPane = document.getElementById('pet-garden-detail');
    const skinsPane = document.getElementById('pet-garden-skins-pane');
    if (detailPane) detailPane.classList.toggle('hidden', this.petGardenSubTab !== 'info');
    if (skinsPane) skinsPane.classList.toggle('hidden', this.petGardenSubTab !== 'skins');
    if (this.petGardenSubTab === 'skins') {
      this.seasonUI?.renderPetGardenSkinsTab?.(petId);
    }

    const def = locPet(petId);
    const prog = save.getPetProgress(petId);
    const reqMet = save.isPetRequirementMet ? save.isPetRequirementMet(petId) : true;
    const st = getPetStatsAtLevel(petId, prog.level, prog.treeAwakened);
    const isEquipped = equippedId === petId;

    document.getElementById('pet-detail-name').textContent = `${def.icon} ${def.name} — ${def.title}`;
    document.getElementById('pet-detail-role').textContent = def.role;
    document.getElementById('pet-detail-quote').textContent = def.quote;

    const badge = document.getElementById('pet-detail-badge');
    if (!prog.unlocked) {
      badge.textContent = !reqMet
        ? en
          ? '🌸 Requires Petalia'
          : '🌸 Requiere a Petalia'
        : en
        ? '🔒 Stone Statue'
        : '🔒 Estatua de Piedra';
      badge.className = 'forger-status-pill';
    } else if (prog.treeAwakened) {
      badge.textContent = en ? '🌳★ Lv.5 · Tree Awakened' : '🌳★ Nv.5 · Árbol Despertado';
      badge.className = 'forger-status-pill done';
    } else if (isEquipped) {
      badge.textContent = `🐾 ${en ? 'Active' : 'Activa'} · ${t('common.lvShort', { lv: prog.level })}/5`;
      badge.className = 'forger-status-pill done';
    } else {
      badge.textContent = `${en ? 'Level' : 'Nivel'} ${prog.level} / ${PET_MAX_LEVEL}`;
      badge.className = 'forger-status-pill';
    }

    const extraStat =
      petId === 'pyrophoenix'
        ? { lbl: t('modals.petStatBlast'), val: `${st.blastRadius.toFixed(1)}m` }
        : petId === 'aureowl'
        ? { lbl: t('modals.petStatMagnet'), val: `${st.pickupRadius.toFixed(1)}m · +${st.manaOnHit}✦` }
        : petId === 'chelonio'
        ? { lbl: t('modals.petStatBlock'), val: `${st.blockCooldown.toFixed(1)}s` }
        : petId === 'bichito'
        ? { lbl: en ? 'Pollen Area' : 'Área Polen', val: `${(st.pollenRadius || 3.4).toFixed(1)}m` }
        : { lbl: t('modals.petStatKb'), val: `${st.knockback.toFixed(1)}m` };

    document.getElementById('pet-detail-stats').innerHTML = `
      <div class="pet-stat-box"><span class="pet-stat-lbl">${t('modals.petStatHp')}</span><strong class="pet-stat-val">♥ ${st.hp}</strong></div>
      <div class="pet-stat-box"><span class="pet-stat-lbl">${t('modals.petStatDmg')}</span><strong class="pet-stat-val">⚔ ${st.damage}</strong></div>
      <div class="pet-stat-box"><span class="pet-stat-lbl">${t('modals.petStatCd')}</span><strong class="pet-stat-val">⏳ ${st.cooldown.toFixed(1)}s</strong></div>
      <div class="pet-stat-box"><span class="pet-stat-lbl">${extraStat.lbl}</span><strong class="pet-stat-val">${extraStat.val}</strong></div>
    `;

    document.getElementById('pet-detail-attack').textContent = `${def.attackName} — ${def.attackDesc}`;
    document.getElementById('pet-detail-passive').textContent = `${def.passiveSummary} ${def.lv4Desc}`;
    document.getElementById('pet-detail-rest').textContent = `${def.restIcon} ${def.restFormName}: ${def.restFormDesc}`;
    document.getElementById('pet-detail-tree').textContent = `${def.treeAbilityName} — ${def.treeAbilityDesc}`;

    const msEl = document.getElementById('pet-detail-milestones');
    if (msEl) {
      const pips = [
        { lbl: t('common.lvShort', { lv: 1 }), done: prog.unlocked && prog.level >= 1 },
        { lbl: t('common.lvShort', { lv: 2 }), done: prog.unlocked && prog.level >= 2 },
        { lbl: t('common.lvShort', { lv: 3 }), done: prog.unlocked && prog.level >= 3 },
        { lbl: `${t('common.lvShort', { lv: 4 })}+`, done: prog.unlocked && prog.level >= 4, gold: true },
        { lbl: t('common.lvShort', { lv: 5 }), done: prog.unlocked && prog.level >= 5, gold: true },
        { lbl: en ? '🌳 Tree' : '🌳 Árbol', done: prog.treeAwakened, gold: true },
      ];
      msEl.innerHTML = pips
        .map((p) => `<span class="milestone-pip ${p.gold ? 'special' : ''} ${p.done ? 'reached' : ''}">${p.lbl}</span>`)
        .join('');
    }

    const treeHint = document.getElementById('pet-tree-hint');
    if (!prog.unlocked && !reqMet) {
      treeHint.textContent = en
        ? `🌸 Awaken PETALIA in the Pet Garden first to unlock Bichito for purchase (◈ ${PET_UNLOCK_COST}).`
        : `🌸 Despierta primero a PETALIA en el Jardín de Mascotas para poder adquirir a Bichito (◈ ${PET_UNLOCK_COST}).`;
      treeHint.classList.remove('hidden');
    } else if (prog.unlocked && prog.level >= PET_MAX_LEVEL && !prog.treeAwakened) {
      treeHint.textContent = en
        ? `🌳 Visit the Sacred Tree in the center of the Garden to awaken "${def.treeAbilityName}" (◈ ${PET_TREE_AWAKEN_COST}).`
        : `🌳 Visita el Árbol Sagrado en el centro del Jardín para despertar «${def.treeAbilityName}» (◈ ${PET_TREE_AWAKEN_COST}).`;
      treeHint.classList.remove('hidden');
    } else if (prog.treeAwakened) {
      treeHint.textContent = en
        ? `🌳✨ Tree Awakening active! Entering rest mode triggers "${def.treeAbilityName}".`
        : `🌳✨ ¡Despertar del Árbol activo! Al entrar en descanso activará «${def.treeAbilityName}».`;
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
      btnEquip.textContent = isEquipped ? t('modals.petUnequipBtn') : t('modals.petEquipBtn', { name: def.name });

      const nextCost = save.getNextPetUpgradeCost(petId);
      if (nextCost !== null) {
        btnUp.classList.remove('hidden');
        document.getElementById('btn-pet-upgrade-text').textContent = t('modals.petUpgradeBtn', { lv: prog.level + 1 });
        document.getElementById('btn-pet-upgrade-cost').textContent = `◈ ${nextCost}`;
        btnUp.disabled = !save.canUpgradePet(petId);
      } else {
        btnUp.classList.add('hidden');
      }
    }
  }

  renderPetTreeModal() {
    const en = isEnglish();
    const save = this.game.save;
    const container = document.getElementById('pet-tree-cards');
    if (!container) return;
    container.innerHTML = '';

    for (const petId of PET_IDS) {
      const def = locPet(petId);
      const prog = save.getPetProgress(petId);
      const card = document.createElement('div');
      card.className = `pet-tree-card ${prog.treeAwakened ? 'done' : prog.unlocked && prog.level >= PET_MAX_LEVEL ? 'ready' : ''}`;

      const statusText = !prog.unlocked
        ? en
          ? '🔒 Sealed Statue'
          : '🔒 Estatua Sellada'
        : prog.treeAwakened
        ? en
          ? '🌳★ AWAKENED'
          : '🌳★ DESPERTADA'
        : prog.level < PET_MAX_LEVEL
        ? en
          ? `Requires Lv.5 (Lv.${prog.level})`
          : `Requiere Nv.5 (Nv.${prog.level})`
        : en
        ? '✨ Ready for the Tree!'
        : '✨ ¡Lista para el Árbol!';

      const canWake = save.canTreeAwakenPet(petId);
      const btnText = !prog.unlocked
        ? en
          ? '🔒 Awaken statue first'
          : '🔒 Despierta la estatua primero'
        : prog.treeAwakened
        ? en
          ? '✓ Ability Awakened'
          : '✓ Habilidad Despertada'
        : prog.level < PET_MAX_LEVEL
        ? en
          ? `🔒 Upgrade to Lv.5 (${prog.level}/5)`
          : `🔒 Sube a Nv.5 (${prog.level}/5)`
        : `${en ? '🌳 Awaken' : '🌳 Despertar'} · ◈ ${PET_TREE_AWAKEN_COST}`;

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
  _getWeaponThumb(weapon, useEquippedSkin = true) {
    if (useEquippedSkin && weapon?.id && this.game?.save?.getEquippedWeaponSkinId) {
      const activeWSkinId = this.game.save.getEquippedWeaponSkinId(weapon.id);
      if (activeWSkinId) {
        const skinnedUrl = getWeaponSkinPortraitUrl(weapon, activeWSkinId);
        if (skinnedUrl) return skinnedUrl;
      }
    }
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
    this._lastCodexDetailWeapon = null;
    document.getElementById('codex-detail-overlay')?.classList.add('hidden');
  }

  renderWeaponCodexModal() {
    const save = this.game.save;
    const summary = save.getWeaponCodexSummary();
    const sumPill = document.getElementById('codex-summary-pill');
    if (sumPill) {
      sumPill.textContent = t('modals.codexSummary', { unlocked: summary.unlocked, total: summary.total });
    }

    // 1) Left Category Sidebar ("Todas" + all 16 weapon categories with icons & unlocked counts)
    const sidebar = document.getElementById('codex-categories');
    if (sidebar) {
      sidebar.innerHTML = '';
      const catEntries = [
        { key: 'all', icon: '⭐', label: t('modals.codexAll') },
        ...WEAPON_TYPE_ORDER.map((k) => {
          const lt = locWeaponType(k);
          return { key: k, icon: lt.icon, label: lt.label };
        }),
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

    // 2) Filter & Sort strictly by Rarity -> Alphabetical
    const activeCat = this.selectedCodexCategory;
    const catInfo = activeCat === 'all'
      ? { icon: '⭐', label: t('modals.codexAllWeapons') }
      : locWeaponType(activeCat);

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
    const en = isEnglish();
    const locW = locWeapon(weapon);
    const thumb = this._getWeaponThumb(weapon, Boolean(status.showArtwork));
    const rInfo = locRarity(weapon.rarity || 'common');
    const card = document.createElement('button');
    card.type = 'button';
    card.dataset.weaponId = weapon.id;

    if (status.unlocked) {
      card.className = `codex-weapon-card unlocked codex-rarity-${weapon.rarity}`;
      const badge = status.isGodWeapon
        ? `<span class="codex-corner-badge god" title="${en ? 'Unlocked God Weapon' : 'Arma de Dios desbloqueada'}">🏛</span>`
        : `<span class="codex-corner-badge mastered" title="${en ? 'Mastered 10/10' : 'Dominada 10/10'}">★</span>`;
      card.innerHTML = `
        ${badge}
        <div class="codex-card-art">
          <img src="${thumb}" alt="${locW.name}" />
        </div>
        <div class="codex-card-name">${locW.name}</div>
        <div class="codex-card-sub rarity-text-${weapon.rarity}">${rInfo.label}</div>
      `;
    } else {
      const isSilhouette = !status.showArtwork;
      card.className = `codex-weapon-card locked ${isSilhouette ? 'silhouette' : 'discovered'}`;
      const displayName = isSilhouette ? '????' : locW.name;
      const pct = status.isGodWeapon ? 0 : Math.min(100, Math.round((status.progress / status.max) * 100));
      let barLabel = `${status.progress}/${status.max}`;
      if (status.isGodWeapon) {
        const gName = GODS_DATA[weapon.godId]?.name || (en ? 'GOD' : 'DIOS');
        barLabel = weapon.isUpgraded
          ? en
            ? `🔨 Forge Lv.5 (${gName})`
            : `🔨 Forja Nv.5 (${gName})`
          : en
          ? `🔒 Unlock ${gName}`
          : `🔒 Desbloquea a ${gName}`;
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
    this._lastCodexDetailWeapon = weapon;
    const en = isEnglish();
    const locW = locWeapon(weapon);
    const save = this.game.save;
    const st = save.getWeaponCodexStatus(weapon);
    const rInfo = locRarity(weapon.rarity || 'common');
    const tInfo = locWeaponType(weapon.type);
    const thumb = this._getWeaponThumb(weapon, Boolean(st.showArtwork));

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
    if (nameEl) nameEl.textContent = st.showArtwork ? locW.name : '????';

    const rarEl = document.getElementById('codex-detail-rarity');
    if (rarEl) {
      if (st.showArtwork) {
        rarEl.textContent = rInfo.label;
        rarEl.className = `rarity-pill rarity-${weapon.rarity}`;
      } else {
        rarEl.textContent = t('modals.codexLockedPill');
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
        const gName = GODS_DATA[weapon.godId]?.name || (en ? 'GOD' : 'DIOS');
        godTag.textContent = weapon.isUpgraded
          ? en
            ? `🏛 Lv.5 Relic · ${gName}`
            : `🏛 Reliquia Nv.5 · ${gName}`
          : en
          ? `🏛 Divine Weapon · ${gName}`
          : `🏛 Arma Divina · ${gName}`;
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
        const gName = GODS_DATA[weapon.godId]?.name || (en ? 'GOD' : 'DIOS');
        progTxt.textContent = st.unlocked
          ? en
            ? `★ Unlocked instantly (${st.count > 0 ? `${st.count} runs recorded` : 'God Weapon'})`
            : `★ Desbloqueada al instante (${st.count > 0 ? `${st.count} incursiones registradas` : 'Arma de Dios'})`
          : weapon.isUpgraded
          ? en
            ? `🔒 Forge ${gName}'s weapon at Level 5 with the Supreme Forger`
            : `🔒 Forja el arma de ${gName} en Nivel 5 con el Forjador Supremo`
          : en
          ? `🔒 Awaken ${gName} in the Pantheon Hall to reveal it`
          : `🔒 Desbloquea a ${gName} en el Salón del Panteón para revelarla`;
      } else if (st.mastered) {
        progTxt.textContent = en
          ? `★ MASTERED! (${st.count} runs · 10/10 complete)`
          : `★ ¡DOMINADA! (${st.count} incursiones · 10/10 completo)`;
      } else {
        progTxt.textContent = en
          ? `${st.progress} / ${st.max} separate runs (1st pickup per run)`
          : `${st.progress} / ${st.max} incursiones distintas (1ª recogida por run)`;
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
      { k: t('hud.statDmg'), v: st.showCoreStats ? dmgVal : '🔒 (3/10)', locked: !st.showCoreStats },
      { k: t('hud.statRate'), v: st.showCoreStats ? `${weapon.fireRate.toFixed(2)}/s (${delaySec}s)` : '🔒 (3/10)', locked: !st.showCoreStats },
      { k: en ? '✦ Mana Cost' : '✦ Coste Maná', v: st.showCoreStats ? (weapon.manaCost === 0 ? t('common.freeZero') : `${weapon.manaCost} ✦`) : '🔒 (3/10)', locked: !st.showCoreStats },
      { k: t('hud.statCrit'), v: st.showAdvStats ? `${critPct}% (×${critMult})` : '🔒 (6/10)', locked: !st.showAdvStats },
      { k: t('hud.statRange'), v: st.showAdvStats ? `${(weapon.range || 0).toFixed(1)}m` : '🔒 (6/10)', locked: !st.showAdvStats },
      { k: t('hud.statKnockback'), v: st.showAdvStats ? (kbMeters > 0 ? `${kbMeters.toFixed(1)}m` : t('common.noKnockback')) : '🔒 (6/10)', locked: !st.showAdvStats },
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
        specEl.innerHTML = en
          ? `<strong>✨ Special Effect:</strong> ${locW.specialEffect || 'Pantheon combat weapon.'}`
          : `<strong>✨ Efecto Especial:</strong> ${locW.specialEffect || 'Arma de combate del Panteón.'}`;
      } else if (st.isGodWeapon) {
        const gName = GODS_DATA[weapon.godId]?.name || (en ? 'this God' : 'este Dios');
        specEl.className = 'codex-detail-special locked';
        specEl.innerHTML = weapon.isUpgraded
          ? en
            ? `🔒 <strong>Locked:</strong> Forge ${gName}'s weapon to Level 5 at the Supreme Forger to reveal its full sheet and enable it in chests and runs.`
            : `🔒 <strong>Bloqueada:</strong> Forja el arma de ${gName} a Nivel 5 en el Forjador Supremo para revelar su ficha completa y habilitarla en cofres e incursiones.`
          : en
          ? `🔒 <strong>Locked:</strong> Awaken ${gName} in the Pantheon Hall to reveal its full sheet and enable it in chests.`
          : `🔒 <strong>Bloqueada:</strong> Despierta a ${gName} en el Salón del Panteón para revelar su ficha completa y habilitarla en cofres.`;
      } else {
        specEl.className = 'codex-detail-special locked';
        specEl.innerHTML = en
          ? `🔒 <strong>Special Effect locked:</strong> Pick up this weapon in <strong>${Math.max(0, st.max - st.progress)}</strong> more separate runs to complete 10/10 mastery and unlock its rarity border.`
          : `🔒 <strong>Efecto Especial bloqueado:</strong> Recoge esta arma en <strong>${Math.max(0, st.max - st.progress)}</strong> incursiones distintas más para completar el registro 10/10 y desbloquearla con su borde de rareza.`;
      }
    }

    const msEl = document.getElementById('codex-detail-milestones');
    if (msEl) {
      if (st.isGodWeapon) {
        msEl.innerHTML = `
          <span class="milestone-pip special ${st.unlocked ? 'reached' : ''}">🏛 ${
            st.unlocked
              ? en
                ? 'God Weapon · 100% Revealed'
                : 'Arma de Dios · 100% Revelada'
              : en
              ? 'Locked until awakened'
              : 'Bloqueada hasta desbloquear'
          }</span>
        `;
      } else {
        const pips = en
          ? [
              { lbl: '1/10 Artwork', done: st.showArtwork },
              { lbl: '3/10 Dmg/Mana', done: st.showCoreStats },
              { lbl: '6/10 Crit/Push', done: st.showAdvStats },
              { lbl: '10/10 Mastered ★', done: st.showSpecial, gold: true },
            ]
          : [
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

    this.seasonUI?.renderCodexWeaponSkins(weapon);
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
        ? t('common.offlineShort')
        : snap.authMode !== 'guest'
        ? `☁️ ${snap.displayName}`
        : t('title.account');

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
    // Ensure localized Google Play prices (e.g. COP) are fetched if startup query ran before BillingClient connected
    this.game.store?.refreshNativePrices?.().then((loaded) => {
      if (loaded && this.game.storeOverlayOpen) {
        this.renderStoreModal();
      }
    }).catch(() => {});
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
    const ambEl = document.getElementById('store-ambrosia-val');
    if (ambEl) ambEl.textContent = `${save.getAmbrosiaFragments()}`;

    const connPill = document.getElementById('store-conn-pill');
    if (connPill) {
      connPill.className = `conn-pill ${online ? 'online' : 'offline'}`;
      connPill.textContent = online ? t('common.online') : t('common.offline');
    }
    document.getElementById('store-offline-banner')?.classList.toggle('hidden', online);

    // Daily Essence Chest Strip (+250 ◈) — on compact mobile screens, shown inside Featured tab so other tabs have full room
    const dailyStrip = document.querySelector('#modal-store .store-daily-chest');
    if (dailyStrip) {
      dailyStrip.classList.toggle('hidden-non-featured', this.activeStoreTab !== 'featured');
    }
    const dailyBtn = document.getElementById('btn-store-daily-chest');
    const dailySub = document.getElementById('store-daily-sub');
    const dailySt = this.game.ads.getPlacementStatus(AD_PLACEMENTS.DAILY_ESSENCE_CHEST);
    if (dailyBtn && dailySub) {
      dailyBtn.classList.toggle('pass-instant', Boolean(dailySt.instant));
      if (dailySt.instant) {
        dailyBtn.disabled = false;
        dailyBtn.textContent = t('store.dailyBtnPass', { n: DAILY_CHEST_ESSENCE });
        dailySub.textContent = t('store.dailySubPass');
      } else if (dailySt.available) {
        dailyBtn.disabled = false;
        dailyBtn.textContent = t('store.dailyBtnAd', { n: DAILY_CHEST_ESSENCE });
        dailySub.textContent = t('store.dailySubReady');
      } else if (dailySt.reason === 'offline') {
        dailyBtn.disabled = true;
        dailyBtn.textContent = t('store.dailyBtnOffline');
        dailySub.textContent = t('store.dailySubOffline');
      } else {
        dailyBtn.disabled = true;
        dailyBtn.textContent = t('store.dailyBtnDone');
        dailySub.textContent = t('store.dailySubDone');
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

    if (isInbox) {
      this._renderStoreInbox();
      this.syncStoreBadge();
      return;
    }

    if (this.activeStoreTab === 'skins' && gridEl) {
      this.seasonUI?.renderStoreSkinsTab(gridEl);
      this.syncStoreBadge();
      return;
    }

    if (this.activeStoreTab === 'fragments' && gridEl) {
      this.seasonUI?.renderStoreFragmentsTab(gridEl);
      this.syncStoreBadge();
      return;
    }

    // Populate Product Cards using store.getAllProducts() so localized Google Play COP prices always render!
    const en = isEnglish();
    const allProducts = store.getAllProducts();
    let items = [];
    if (this.activeStoreTab === 'featured') items = allProducts.filter((p) => p.category === 'featured');
    else if (this.activeStoreTab === 'essence') items = allProducts.filter((p) => p.category === 'essence');
    else if (this.activeStoreTab === 'gods') items = allProducts.filter((p) => p.category === 'gods');

    if (gridEl) {
      gridEl.className = `store-products-grid tab-${this.activeStoreTab}`;
      gridEl.innerHTML = '';
      for (const rawProd of items) {
        const prod = locStoreProduct(rawProd);
        const owned = store.isProductOwned(rawProd);

        if (this.activeStoreTab === 'gods' && this.seasonUI) {
          gridEl.appendChild(this.seasonUI.buildVisualGodStoreCard(rawProd, owned, online));
          continue;
        }

        const card = document.createElement('div');
        card.dataset.productId = prod.id;

        if (this.activeStoreTab === 'featured') {
          const isNoAds = prod.id === 'aog_remove_ads_pass';
          card.className = `store-product-card store-featured-card ${owned ? 'owned' : ''} ${isNoAds ? 'featured-hero' : 'featured-deal'}`;
          const svgArt = STORE_RELIC_SVGS[prod.id] || `<span class="store-fallback-ico">${prod.icon}</span>`;
          const lootChips = isNoAds
            ? [
                en ? '🚫 Zero Ads' : '🚫 0 Anuncios',
                en ? '💫 Free Revive' : '💫 Revivir gratis',
                en ? '🎁 Offline Chest' : '🎁 Cofre offline',
                en ? '◈ +1,500 Essence' : '◈ +1,500 Esencia',
              ]
            : [
                en ? '⚡ God Kronar' : '⚡ Dios Kronar',
                en ? '🏛️ Prayer Statue' : '🏛️ Estatua Plegaria',
                en ? '◈ +1,200 Essence' : '◈ +1,200 Esencia',
              ];
          const ribbonCls = isNoAds ? 'ribbon-gold' : 'ribbon-crimson';
          const ribbonTxt = prod.badge || (isNoAds ? (en ? '★ MOST POPULAR' : '★ MÁS POPULAR') : en ? '🔥 -60% OFFER' : '🔥 OFERTA -60%');
          const subTag = isNoAds
            ? t('store.oneTimeSub')
            : en
            ? 'One-time · -60%'
            : 'Oferta única · -60%';
          const ctaLabel = owned
            ? t('store.ownedBtn')
            : !online
            ? t('store.offlinePriceBtn', { price: prod.priceDisplay })
            : isNoAds
            ? `${en ? '🛡️ Activate Pass' : '🛡️ Activar Pase'} · ${prod.priceDisplay}`
            : `${en ? '⚔️ Get Starter Pack' : '⚔️ Conseguir Paquete'} · ${prod.priceDisplay}`;

          card.innerHTML = `
            <div class="store-card-top-bar">
              <span class="store-ribbon ${ribbonCls}">${ribbonTxt}</span>
              <span class="store-card-subtag">${subTag}</span>
            </div>
            <div class="store-relic-vitrine store-showcase-glow">
              ${svgArt}
              <div class="store-vitrine-copy">
                <h3>${prod.name}</h3>
                <p class="store-product-desc">${prod.description}</p>
              </div>
            </div>
            <div class="store-loot-chips">
              ${lootChips.map((c, idx) => `<span class="store-loot-chip ${idx === lootChips.length - 1 ? 'essence' : ''}">${c}</span>`).join('')}
            </div>
            <button class="btn ${owned ? 'store-owned-btn' : 'btn-primary'} lobby-full-btn store-buy-btn" type="button" ${owned || !online ? 'disabled' : ''}>
              ${ctaLabel}
            </button>
          `;
        } else {
          const isBest = prod.id === 'aog_essence_20000';
          const essAmt = Number(rawProd.reward?.essence || 0).toLocaleString();
          const svgArt = STORE_RELIC_SVGS[prod.id] || `<span class="store-fallback-ico">${prod.icon}</span>`;
          card.className = `store-product-card store-essence-card ${isBest ? 'best-value' : ''}`;
          const tagHtml = prod.badge
            ? `<span class="store-ribbon ${isBest ? 'ribbon-gold' : 'ribbon-cyan'}">${prod.badge}</span>`
            : `<span class="store-ess-tier-lbl">${en ? 'Standard' : 'Básico'}</span>`;
          const btnLabel = !online
            ? t('store.offlinePriceBtn', { price: prod.priceDisplay })
            : prod.priceDisplay;

          card.innerHTML = `
            <div class="store-ess-head">${tagHtml}</div>
            <div class="store-ess-vitrine store-showcase-glow">${svgArt}</div>
            <div class="store-ess-amount">◈ ${essAmt}</div>
            <h3 class="store-ess-name">${prod.name}</h3>
            <button class="btn btn-primary lobby-full-btn store-buy-btn" type="button" ${!online ? 'disabled' : ''}>
              ${btnLabel}
            </button>
          `;
        }

        const buyBtn = card.querySelector('.store-buy-btn');
        if (!owned && buyBtn) {
          buyBtn.addEventListener('click', () => {
            this.game.purchaseStoreProduct(prod.id);
          });
        }
        gridEl.appendChild(card);
      }
      this.seasonUI?._hydrateDeferredPortraits(gridEl);
    }

    this.syncStoreBadge();
  }

  _renderStoreInbox() {
    const en = isEnglish();
    const listEl = document.getElementById('store-inbox-list');
    if (!listEl) return;
    const inbox = this.game.save.data.inbox || [];
    const unclaimed = inbox.filter((m) => m && !m.claimed);
    const claimed = inbox.filter((m) => m && m.claimed).slice(0, 4);

    const renderPurchaseHistory = () => {
      const histTitle = document.getElementById('store-history-title');
      const histSub = document.getElementById('store-history-sub');
      const histEl = document.getElementById('store-purchase-history-list');
      if (histTitle) histTitle.textContent = en ? '🧾 Purchase History' : '🧾 Registro de Compras';
      if (histSub) {
        histSub.textContent = en
          ? 'Local & cloud receipt log of your verified Store purchases and Ambrosia ✦ exchanges.'
          : 'Historial local y en la nube de tus compras verificadas en la Tienda y canjes con Ambrosía ✦.';
      }
      if (!histEl) return;

      const history = this.game.save.getPurchaseHistory();
      if (!history.length) {
        histEl.innerHTML = `<div class="store-inbox-empty">${
          en
            ? 'No completed purchases recorded on this account yet.'
            : 'Aún no hay compras registradas en esta cuenta.'
        }</div>`;
        return;
      }

      histEl.innerHTML = '';
      for (const entry of history) {
        const row = document.createElement('div');
        row.className = 'store-inbox-row claimed store-history-row';

        const info = document.createElement('div');
        info.className = 'store-inbox-info';

        const titleEl = document.createElement('strong');
        titleEl.textContent = (en ? entry.titleEn || entry.title : entry.title) || entry.productId || 'Store Item';

        const partsText =
          Array.isArray(entry.grantedParts) && entry.grantedParts.length > 0
            ? entry.grantedParts.join(' · ')
            : '';
        const dateObj = entry.createdAt ? new Date(entry.createdAt) : null;
        const dateStr =
          dateObj && !Number.isNaN(dateObj.getTime())
            ? dateObj.toLocaleString(en ? 'en-US' : 'es-CO', {
                month: 'short',
                day: 'numeric',
                hour: '2-digit',
                minute: '2-digit',
              })
            : '';
        const shortReceipt = entry.receiptId ? String(entry.receiptId).slice(0, 26) : '';

        const descEl = document.createElement('p');
        descEl.textContent = [partsText, dateStr].filter(Boolean).join(' · ');

        const tagEl = document.createElement('span');
        tagEl.className = 'store-inbox-tags';
        const srcLabel =
          entry.source === 'google_play'
            ? 'Google Play'
            : entry.source === 'ambrosia'
            ? en
              ? '✦ Ambrosia'
              : '✦ Ambrosía'
            : entry.source === 'web_shop'
            ? 'Web Shop'
            : 'Dev QA';
        tagEl.textContent = [srcLabel, entry.priceDisplay, shortReceipt ? `#${shortReceipt}` : '']
          .filter(Boolean)
          .join(' · ');

        info.appendChild(titleEl);
        info.appendChild(descEl);
        info.appendChild(tagEl);

        const badge = document.createElement('span');
        badge.className = 'store-history-badge';
        badge.textContent = en ? '✓ Delivered' : '✓ Entregado';

        row.appendChild(info);
        row.appendChild(badge);
        histEl.appendChild(row);
      }
    };

    if (unclaimed.length === 0 && claimed.length === 0) {
      listEl.innerHTML = `<div class="store-inbox-empty">${t('store.inboxEmpty')}</div>`;
      renderPurchaseHistory();
      return;
    }

    listEl.innerHTML = '';
    const ordered = [...unclaimed, ...claimed];
    for (const item of ordered) {
      const row = document.createElement('div');
      row.className = `store-inbox-row ${item.claimed ? 'claimed' : 'unclaimed'}`;
      row.dataset.inboxId = item.id;

      const rewardTags = [];
      if (item.reward?.ambrosiaFragments > 0) rewardTags.push(`+${item.reward.ambrosiaFragments} ✦`);
      if (item.reward?.essence > 0) rewardTags.push(`+${item.reward.essence} ◈`);
      if (item.reward?.battlePassPremium) rewardTags.push(en ? '👑 Olympus Pass' : '👑 Pase del Olimpo');
      if (item.reward?.skinId) rewardTags.push(`🎨 Skin`);
      if (item.reward?.removeAds) rewardTags.push(en ? '🛡️ Remove-Ads Pass' : '🛡️ Pase Sin Anuncios');
      if (item.reward?.godId) rewardTags.push(`⚡ ${GODS_DATA[item.reward.godId]?.name || item.reward.godId}`);
      if (item.reward?.unlockPrayerStatue) rewardTags.push(en ? '🗿 Prayer Statue' : '🗿 Estatua de la Plegaria');

      const info = document.createElement('div');
      info.className = 'store-inbox-info';
      const titleEl = document.createElement('strong');
      titleEl.textContent = item.title || (en ? 'Pantheon Delivery' : 'Entrega del Panteón');
      const descEl = document.createElement('p');
      descEl.textContent =
        item.description || rewardTags.join(' · ') || (en ? 'Reward ready to claim' : 'Recompensa lista para reclamar');
      const tagEl = document.createElement('span');
      tagEl.className = 'store-inbox-tags';
      tagEl.textContent = rewardTags.join(' · ') || (en ? 'Gift' : 'Regalo');
      info.appendChild(titleEl);
      info.appendChild(descEl);
      info.appendChild(tagEl);

      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = `btn btn-sm ${item.claimed ? 'btn-ghost' : 'btn-primary'}`;
      btn.disabled = Boolean(item.claimed);
      btn.textContent = item.claimed ? t('store.inboxClaimed') : t('store.inboxClaim');
      if (!item.claimed) {
        btn.addEventListener('click', async () => {
          btn.disabled = true;
          const res = await this.game.store.claimInboxMessage(item.id);
          if (!res.ok) {
            btn.disabled = false;
            this.game.sound.playTrapWarning();
            this.showStoreToast(res.error || (en ? 'Could not claim.' : 'No se pudo reclamar.'), true);
            this.syncStoreBadge();
            this.renderStoreModal();
            return;
          }
          this.game.sound.playVictory();
          const parts = res.summary?.grantedParts?.join(' · ') || (en ? 'Reward received' : 'Recompensa recibida');
          this.showStoreToast(t('store.toastInboxClaimed', { parts }), false);
          this.syncStoreBadge();
          this.renderStoreModal();
          this.game.refreshActivePlayerCosmetics?.();
          if (this.game.state === GAME_STATES.LOBBY || this.game.state === GAME_STATES.LOBBY_MODAL) {
            this.game.lobby?.syncPrayerStatue(this.game.save);
            this.renderLobby();
          }
          this.seasonUI?.openRewardClaimModal?.({
            source: 'inbox',
            title: item.title || (en ? 'Pantheon Delivery' : 'Entrega del Panteón'),
            message: item.description || '',
            reward: item.reward || {},
            summary: res.summary,
          });
        });
      }

      row.appendChild(info);
      row.appendChild(btn);
      listEl.appendChild(row);
    }
    renderPurchaseHistory();
  }

  openAccountModal() {
    this.activeAccountTab = 'profile';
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
    const en = isEnglish();
    const save = this.game.save;
    const snap = this.game.cloud.getStatusSnapshot();
    const isLinked = snap.authMode && snap.authMode !== 'guest';

    const pill = document.getElementById('account-sync-pill');
    if (pill) {
      if (!snap.online) {
        pill.className = 'conn-pill offline';
        pill.textContent = t('account.syncOffline');
      } else if (snap.syncState === 'syncing') {
        pill.className = 'conn-pill syncing';
        pill.textContent = t('account.syncSyncing');
      } else if (snap.syncState === 'conflict') {
        pill.className = 'conn-pill warn';
        pill.textContent = t('account.syncConflict');
      } else if (snap.syncState === 'synced') {
        pill.className = 'conn-pill online';
        pill.textContent = t('account.syncSynced');
      } else {
        pill.className = 'conn-pill online';
        pill.textContent = t('account.syncLocal');
      }
    }

    const nameEl = document.getElementById('account-display-name');
    const badgeEl = document.getElementById('account-status-badge');
    const authTabBtn = document.getElementById('account-tab-auth-btn');
    const subEl = document.getElementById('account-status-line');
    const pidEl = document.getElementById('account-player-id');
    const lastSyncEl = document.getElementById('account-last-sync');
    if (nameEl) nameEl.textContent = isLinked ? snap.displayName : t('account.guestName');
    if (badgeEl) {
      badgeEl.className = `account-status-badge ${isLinked ? 'linked' : 'guest'}`;
      badgeEl.textContent = isLinked
        ? en
          ? '✓ Linked Account'
          : '✓ Cuenta Vinculada'
        : en
        ? '⚡ Guest Session'
        : '⚡ Invitado';
    }
    if (authTabBtn) {
      authTabBtn.textContent = isLinked
        ? en
          ? '🛡️ Linked Account'
          : '🛡️ Cuenta Vinculada'
        : t('account.tabAuth');
    }
    if (subEl) {
      subEl.textContent = isLinked
        ? t('account.linkedSub', { email: snap.email, platform: snap.platformLabel })
        : t('account.guestSub', { platform: snap.platformLabel });
    }
    if (pidEl) pidEl.textContent = snap.playerId;
    if (lastSyncEl) {
      const ts = snap.lastCloudSyncAt
        ? new Date(snap.lastCloudSyncAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' })
        : t('account.pending');
      lastSyncEl.textContent = t('account.lastSync', { rev: snap.saveRevision, time: ts });
    }

    // Live Pantheon Progress Summary Strip (Gods / Pets / Essence / No-Ads Pass)
    const unlockedGodsCount = GOD_IDS.filter((id) => save.isGodUnlocked(id)).length;
    const unlockedPetsCount = PET_IDS.filter((id) => save.data.pets?.[id]?.unlocked).length;
    const godsEl = document.getElementById('acc-stat-gods');
    const petsEl = document.getElementById('acc-stat-pets');
    const essEl = document.getElementById('acc-stat-essence');
    const passEl = document.getElementById('acc-stat-pass');
    if (godsEl) godsEl.textContent = `${unlockedGodsCount} / ${GOD_IDS.length}`;
    if (petsEl) petsEl.textContent = `${unlockedPetsCount} / ${PET_IDS.length}`;
    if (essEl) essEl.textContent = `${Number(save.data.essence || 0).toLocaleString()}`;
    if (passEl) {
      const hasPass = Boolean(save.data.entitlements?.removeAds);
      passEl.textContent = hasPass ? (en ? 'Active ✓' : 'Activo ✓') : en ? 'Free' : 'Gratis';
      passEl.classList.toggle('active-pass', hasPass);
    }
    this.seasonUI?.renderAccountEmblems();

    const syncBtn = document.getElementById('btn-account-sync-now');
    if (syncBtn) syncBtn.disabled = !snap.online;

    const authBox = document.getElementById('account-auth-box');
    const linkedBox = document.getElementById('account-linked-box');
    authBox?.classList.toggle('hidden', isLinked);
    linkedBox?.classList.toggle('hidden', !isLinked);

    if (isLinked) {
      const linkedHintEl = document.getElementById('account-linked-hint');
      if (linkedHintEl) {
        linkedHintEl.innerHTML = t('account.linkedHint', { email: snap.email || snap.displayName });
      }
    } else {
      const isLinkTab = this.accountAuthMode === 'link';
      document.getElementById('btn-auth-mode-link')?.classList.toggle('active', isLinkTab);
      document.getElementById('btn-auth-mode-signin')?.classList.toggle('active', !isLinkTab);
      const hintEl = document.getElementById('account-auth-hint');
      const submitBtn = document.getElementById('btn-account-submit-auth');
      if (hintEl) {
        hintEl.textContent = isLinkTab ? t('account.hintLink') : t('account.hintSignIn');
      }
      if (submitBtn) {
        submitBtn.textContent = isLinkTab ? t('account.btnLink') : t('account.btnSignIn');
        submitBtn.disabled = !snap.online;
      }
    }

    const backendNote = document.getElementById('account-backend-note');
    if (backendNote) {
      backendNote.textContent = snap.supabaseConfigured ? t('account.backendReal') : t('account.backendSim');
    }

    this._syncAccountTabsUI();
  }

  openConflictModal(conflict) {
    if (!conflict || !this.modalCloudConflict) return;
    const fmt = (s, ts) => {
      const dateStr = ts ? new Date(ts).toLocaleString() : '—';
      return `
        <div><span>${t('conflict.rowId')}</span><strong>${s.playerId}</strong></div>
        <div><span>${t('conflict.rowEssence')}</span><strong>◈ ${s.essence}</strong></div>
        <div><span>${t('conflict.rowGods')}</span><strong>${s.unlockedGods} / ${GOD_IDS.length}</strong></div>
        <div><span>${t('conflict.rowVictories')}</span><strong>${s.victories} / ${s.runsPlayed}</strong></div>
        <div><span>${t('conflict.rowPass')}</span><strong>${s.removeAds ? t('conflict.passActive') : t('conflict.passNo')}</strong></div>
        <div><span>${t('conflict.rowRev')}</span><strong>#${s.saveRevision} · ${dateStr}</strong></div>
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
        adTxt.textContent = t('revive.btnPass');
        adBadge.textContent = t('revive.badgePass');
      } else if (adSt.available) {
        btnAd.disabled = false;
        adTxt.textContent = t('revive.btnAd');
        adBadge.textContent = t('revive.badgeAd');
      } else {
        btnAd.disabled = true;
        adTxt.textContent = t('revive.btnOffline');
        adBadge.textContent = t('revive.badgeOffline');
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
          ? t('revive.btnEssence')
          : t('revive.btnEssenceLow', { cur: this.game.save.data.essence, need: OFFLINE_REVIVE_ESSENCE_COST });
        essCost.textContent = `◈ ${OFFLINE_REVIVE_ESSENCE_COST}`;
      }
    }

    if (noteEl) {
      if (adSt.reason === 'offline') {
        noteEl.textContent = t('revive.offlineNote');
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
      txt.textContent = t('modals.endgameAdClaimed', { bonus });
      meta.textContent = t('modals.endgameAdApplied');
      note.classList.add('hidden');
      return;
    }

    const st = this.game.ads.getPlacementStatus(AD_PLACEMENTS.ENDGAME_ESSENCE);
    btn.classList.remove('hidden');
    btn.classList.toggle('pass-instant', Boolean(st.instant));
    btn.disabled = !st.available;
    meta.textContent = t('common.todayRemaining', { rem: st.remaining, max: st.max });

    if (st.instant) {
      txt.textContent = t('modals.endgameAdInstant', { bonus });
    } else if (st.available) {
      txt.textContent = t('modals.endgameAdWatch', { bonus });
    } else if (st.reason === 'offline') {
      txt.textContent = t('modals.endgameAdOffline');
    } else {
      txt.textContent = t('modals.endgameAdLimit');
    }

    if (customErr) {
      note.textContent = customErr;
      note.classList.remove('hidden');
    } else if (st.reason === 'offline') {
      note.textContent = t('modals.endgameAdOfflineNote');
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

  runDevAdSimulator({ title = '', rewardText = '', durationSec = 3 } = {}) {
    return new Promise((resolve) => {
      if (!this.modalAdSimulator) {
        resolve(true);
        return;
      }
      const titleEl = document.getElementById('ad-sim-title');
      const rewardEl = document.getElementById('ad-sim-reward-text');
      const fillEl = document.getElementById('ad-sim-progress-fill');
      const countEl = document.getElementById('ad-sim-countdown');

      if (titleEl) titleEl.textContent = title || t('adSim.defaultTitle');
      if (rewardEl) rewardEl.textContent = rewardText || t('adSim.defaultReward');
      if (fillEl) fillEl.style.width = '0%';
      if (countEl) countEl.textContent = t('adSim.countdown', { sec: durationSec.toFixed(1) });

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
            remSec > 0 ? t('adSim.countdown', { sec: remSec.toFixed(1) }) : t('adSim.ready');
        }
        if (elapsed >= totalMs) {
          finish(true);
        }
      }, 50);
    });
  }
}


