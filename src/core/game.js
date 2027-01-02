// Master Game Engine: Multi-Room Procedural Dungeon Floors (3 Biomes x 3 Levels),
// Door-Locked Combat Sections, Random Normal Chests (Mana/Potions/Weapons), Guaranteed Boss Weapon Chests,
// Fixed-Timestep Loop, Slow-Mo Boss Kill Cam, and Clean Zero-Leak Resets.

import * as THREE from 'three';
import {
  GAME_STATES,
  FIXED_DT,
  MAX_FRAME_DT,
  CAMERA_CONFIG,
  DIFFICULTY_SETTINGS,
  RUN_MODES,
  TORMENT_LEVELS,
  RARITY_INFO,
  PLAYER_CONFIG,
  LEVELS_PER_BIOME,
  TOTAL_BIOMES,
  TIER4_BIOME_INDEX,
  ROOM_TYPES,
  OPPOSITE_DIR,
  TRIAL_RUNE_CONFIG,
} from './constants.js';
import { clamp, damp, dist2D, randInt } from './math.js';
import { SaveManager } from './storage.js';
import { InputManager } from './input.js';
import { SoundEngine } from '../audio/soundEngine.js';
import { getSanctuaryBackdropTexture } from './textures.js';
import { getBiome, rollRunBiomes, setRunBiomes, setTier4Biome } from '../world/biomes.js';
import { SanctuaryScene } from '../world/sanctuary.js';
import { PantheonLobby, LOBBY_GOD_SPOTS, LOBBY_PET_SPOTS } from '../world/lobby.js';
import { FloorMap } from '../world/floorMap.js';
import { DungeonRoom } from '../world/dungeon.js';
import { AmbrosiaCorridorScene } from '../world/ambrosiaCorridor.js';
import { getTier4AmbrosiaDropChance } from '../data/battlePass.js';
import { GOD_IDS, GODS_DATA } from '../data/gods.js';
import { PET_IDS, PETS_DATA } from '../data/pets.js';
import { rollChestWeapon, rollPrayerWeapon, getStarterWeapon } from '../data/weapons.js';
import { rollBlessingChoices } from '../data/blessings.js';
import { TUTORIAL_COMPLETION_ESSENCE, getTutorialSignContent } from '../data/tutorialData.js';
import { Player } from '../entities/player.js';
import { animateGodHaloAndExtras } from '../entities/skinModels.js';
import { PetCompanion } from '../entities/pet.js';
import { CombatSystem } from '../entities/combat.js';
import { EnemyManager } from '../entities/enemiesAI.js';
import { BossController } from '../entities/bossAI.js';
import { HUDManager } from '../ui/hud.js';
import { ScreenManager } from '../ui/screens.js';
import { TouchControls } from '../ui/touchControls.js';
import { GamepadUINavigator } from '../ui/gamepadNav.js';
import { PortalTunnelOverlay, getPortalTheme } from '../ui/portalTransition.js';
import { setModelQualityFlags } from '../entities/models.js';
import { getGeometryCacheStats, disposeObjectResources } from './geometry.js';
import { platformService } from '../services/platform.js';
import { CloudSyncService } from '../services/cloudSync.js';
import { StoreService } from '../services/storeService.js';
import {
  AdService,
  AD_PLACEMENTS,
  DAILY_CHEST_ESSENCE,
  OFFLINE_REVIVE_ESSENCE_COST,
} from '../services/adService.js';
import {
  initI18n,
  setLanguage as setI18nLanguage,
  getLanguage,
  isEnglish,
  t,
  applyDomTranslations,
  onLanguageChange,
  locBiome,
  locBoss,
  locWeapon,
  locBlessing,
  locGod,
  locPet,
  locRarity,
} from '../i18n/i18n.js';
import { BrandIntroController } from '../ui/brandIntro.js';
import { initNativeAndroidShell } from '../services/nativeBridge.js';

const GRAPHICS_PROFILES = {
  high: {
    id: 'high',
    label: 'Alto',
    pixelRatioCap: 2.0,
    mobilePixelRatioCap: 1.45,
    shadows: true,
    shadowMapSize: 1024,
    mobileShadowMapSize: 768,
    shadowType: THREE.PCFSoftShadowMap,
    mobileShadowType: THREE.PCFShadowMap,
    mobileShadowInterval: 2,
    enemyShadows: true,
    particleScale: 1.0,
    maxParticles: 140,
    maxFloats: 28,
  },
  medium: {
    id: 'medium',
    label: 'Medio',
    pixelRatioCap: 1.25,
    mobilePixelRatioCap: 1.15,
    shadows: true,
    shadowMapSize: 512,
    mobileShadowMapSize: 512,
    shadowType: THREE.BasicShadowMap,
    mobileShadowType: THREE.BasicShadowMap,
    mobileShadowInterval: 3,
    enemyShadows: false,
    particleScale: 0.65,
    maxParticles: 85,
    maxFloats: 16,
  },
  low: {
    id: 'low',
    label: 'Rendimiento',
    pixelRatioCap: 1.0,
    mobilePixelRatioCap: 0.9,
    shadows: false,
    shadowMapSize: 512,
    mobileShadowMapSize: 512,
    shadowType: THREE.BasicShadowMap,
    mobileShadowType: THREE.BasicShadowMap,
    mobileShadowInterval: 4,
    enemyShadows: false,
    particleScale: 0.4,
    maxParticles: 45,
    maxFloats: 12,
  },
};

export class GameEngine {
  constructor() {
    this.canvas = document.getElementById('game-canvas');
    this.save = new SaveManager();
    initI18n(this.save.data.settings.language || 'auto');
    this.sound = new SoundEngine(this.save.data.settings);
    this.brandIntro = new BrandIntroController(this.sound);
    this.portalOverlay = new PortalTunnelOverlay();
    this.portalTransition = null;
    this.arrivalPortal = null;

    this.state = GAME_STATES.TITLE;
    this.biomeIndex = 0;
    this.levelIndex = 0; // 0 = X-1, 1 = X-2, 2 = X-3 (Boss level)

    // Endgame Mode State (Campaign vs Infinite Tower + Sequential Torment I–V on Hard)
    this.runMode = this.save.data.runMode || RUN_MODES.CAMPAIGN;
    this.tormentLevel = this.save.getEffectiveTormentLevel();
    this.newlyUnlockedTorment = 0;
    this.newlyUnlockedGallery = false;
    this.newlyUnlockedPetGarden = false;
    this._activeTutorialSignId = null;
    this.towerFloor = 1;
    this.towerCycle = 0;

    // Playable 3D Pantheon Lobby State (Propuesta C Modificada: Panoramic Overview -> Drawer Medallions -> Quick Card -> Stele / Roaming Dialogue Band)
    this.lobbyPhase = 'overview'; // 'overview' | 'roaming' | 'cinematic'
    this.lobbyInspectedGodId = null;
    this.lobbyGodViewMode = 'none'; // 'none' | 'quick' | 'stele' | 'dialogue'
    this.lobbyDrawerOpen = false;
    this.lobbyInspectedPetId = null;
    this.lobbyGodDialogueIndex = 0;
    this.uiTheme = this.save.data.settings.uiTheme || 'day';
    this.lobbyTrialGodId = null; // Locked God activated in Lobby via spending 1 Divine Trial Rune (Option B)
    this.activeRunIsTrial = false; // True while current run is using a Lv.1 Trial God
    this.activeRunTrialGodId = null;
    this.lobbyPrayerUsed = false; // Resets strictly upon launching a run (1 free prayer per run!)
    this.runDiscoveredWeapons = new Set(); // Ensures each weapon counts at most +1 per run in the Codex
    this.forgeCinematic = null;
    this.awakenCinematic = null;
    this._lobbyRaycaster = new THREE.Raycaster();
    this._lobbyPointer = new THREE.Vector2();

    // Run Telemetry (runGold resets every run; Divine Essence is calculated from run performance at end!)
    this.runTime = 0;
    this.runGold = 0;
    this.roomsCleared = 0;
    this.combatRoomsCleared = 0;
    this.challengeRoomsCleared = 0;
    this.eliteRoomsCleared = 0;
    this.enemiesSlain = 0;
    this.bossesDefeated = 0;
    // Multi-wave combat state (applies to COMBAT, PORTAL & CHALLENGE rooms: 1–4 waves)
    this.roomWave = 0;
    this.roomTotalWaves = 1;
    this.roomWaveDelay = 0;
    this.pendingWavePoints = [];
    this.prevWaveSpawnKeys = new Set();
    this.prevWaveEnemyCount = 0;

    // Camera Juice, Slow-Mo, Micro Hit-Stop & Kill Streak
    this.camPos = new THREE.Vector3(0, CAMERA_CONFIG.HEIGHT, CAMERA_CONFIG.DEPTH_OFFSET);
    this.camLook = new THREE.Vector3(0, 0, 0);
    this.shakeIntensity = 0;
    this.zoomOffset = 0;
    this.slowMoTimer = 0;
    this.hitStopTimer = 0;
    this.hitStopCooldown = 0;
    this.comboCount = 0;
    this.comboTimer = 0;
    this.pendingEndgameTimer = 0;
    this.pendingVictory = false;
    this.doorCooldown = 0;

    this.elapsedTime = 0;
    this.accumulator = 0;
    this.lastFrameTime = performance.now();
    this._appHidden = false;
    this._webglContextLost = false;
    this._fpsFrames = 0;
    this._fpsAccum = 0;
    this._currentFps = 60;
    this._fpsEl = document.getElementById('fps-counter');
    this.effectiveGraphicsQuality = 'high';
    this.settingsOverlayOpen = false;
    this.storeOverlayOpen = false;
    this.accountOverlayOpen = false;
    this.reviveUsedThisRun = false;
    this.reviveTimer = 0;
    this.reviveAdInFlight = false;
    this.lastRunEssenceEarned = 0;
    this.lastRunBonusClaimed = false;
    this.battlePassOverlayOpen = false;
    this.pendingAmbrosiaChamber = false;
    this.earnedAmbrosiaInRun = 0;
    this.ambrosiaChamberTestMode = false;

    this.platform = platformService;
    this.cloud = new CloudSyncService(this.save);
    this.store = new StoreService(this.save, this.cloud);
    this.ads = new AdService(this.save);

    this._initThree();

    this.input = new InputManager(this.canvas, this.camera);
    this.sanctuary = new SanctuaryScene();
    this.scene.add(this.sanctuary.group);
    this.lobby = new PantheonLobby(this.scene);
    this.lobby.setWeaponSkinResolver((wId) => this.save?.getEquippedWeaponSkinId?.(wId) || null);

    this.floorMap = new FloorMap();
    this.dungeon = new DungeonRoom();
    this.dungeon.setWeaponSkinResolver((wId) => this.save?.getEquippedWeaponSkinId?.(wId) || null);
    this.scene.add(this.dungeon.group);
    this.ambrosiaCorridor = new AmbrosiaCorridorScene();

    this.player = new Player(this.scene);
    this.pet = new PetCompanion(this.scene);
    this.combat = new CombatSystem(this.scene, this);
    this.enemyManager = new EnemyManager(this.scene);
    this.bossController = new BossController(this.scene);

    this.hud = new HUDManager(this);
    this.screens = new ScreenManager(this);
    this.touchControls = new TouchControls(this, this.input);
    this.gamepadNav = new GamepadUINavigator(this, this.input);

    // Wire Dev Rewarded Ad Simulator UI + Cloud Sync status listeners + Gamepad connect feedback
    this.ads.setDevSimulatorHandler((cfg) => this.screens.runDevAdSimulator(cfg));
    this.cloud.onChange((snap) => {
      this.screens.syncAccountBadges(snap);
      if (snap.hasConflict) this.screens.openConflictModal(snap.conflict);
    });
    this.platform.onConnectivityChange(() => {
      this.screens.syncAccountBadges(this.cloud.getStatusSnapshot());
      if (this.storeOverlayOpen) this.screens.renderStoreModal();
      if (this.accountOverlayOpen) this.screens.renderAccountModal();
      if (this.battlePassOverlayOpen) this.screens.seasonUI?.renderBattlePassModal?.();
      if (this.state === GAME_STATES.REVIVE_MODAL) this.screens.renderReviveModal();
      if (this.state === GAME_STATES.VICTORY || this.state === GAME_STATES.DEFEAT) {
        this.screens.syncEndgameAdButton();
      }
      if (this.state === GAME_STATES.LOBBY_MODAL && this.screens.activeLobbyModal === 'prayer') {
        this.screens.renderPrayerModal();
      }
    });
    this.input._onGamepadChange = (connected) => {
      this.syncInputModeBodyClasses();
      this.touchControls?.syncBodyClasses();
      this.screens.syncGamepadUI(connected, this.input.gamepad.id);
      if (!connected) this.gamepadNav?.clearFocus();
      this._activeTutorialSignId = null;
      this._updateTutorialUI();
      if (connected) {
        this.showAnnouncement(t('announcements.gamepadConnected'), 2.2);
      }
    };

    onLanguageChange((lang) => {
      applyDomTranslations();
      this.lobby?.refreshLocalizedSigns(this.save);
      this.screens?.refreshLocalizedUI(lang);
      this.hud?.refreshLocalizedUI();
      this.touchControls?.refreshLocalizedUI();
      this.syncInputModeBodyClasses();
      this._activeTutorialSignId = null;
      this._updateTutorialUI();
    });

    this._bindTutorialUI();
    this._bindLobbyCanvasPicking();
    this._bindAppLifecycle();

    // Sync initial UI state, Olympus Theme (Default: 'day'), Language, Graphics Quality profile (Default: 'high') & Title showcase
    applyDomTranslations();
    this.setUiTheme(this.save.data.settings.uiTheme || 'day', false);
    this.applyGraphicsQuality(this.save.data.settings.graphicsQuality || 'high', false);
    this.setShowFps(Boolean(this.save.data.settings.showFps), false);
    this.touchControls?.applyTouchLayout();
    this.screens.syncLanguageUI(getLanguage());
    this.screens.syncMuteUI(this.sound.muted);
    this.screens.syncDifficultyUI(this.save.data.difficulty);
    this.screens.syncAccountBadges(this.cloud.getStatusSnapshot());
    this.screens.syncStoreBadge();
    this.syncInputModeBodyClasses();
    this._onResize();
    this.enterTitle();
    this._updateMenuCamera(0.016);
    this.renderer.render(this.scene, this.camera);

    // Launch minimalist 2.2s non-skippable DYLTEC Games studio intro after WebGL boot frame settles
    this.brandIntro.play('dark', { deferToPaint: true });

    // Initialize native Android Capacitor shell, Preferences hydration, AdMob + UMP & RevenueCat Billing
    this._initNativeAndroid();

    // React immediately when Admin/Web Shop Inbox gifts arrive from Supabase!
    this.cloud.onInboxUpdate(({ newlyArrived, totalUnclaimed }) => {
      this.screens.syncStoreBadge();
      if (this.storeOverlayOpen) {
        this.screens.renderStoreModal();
      }
      if (newlyArrived > 0 && !this.brandIntro?.active) {
        const en = isEnglish();
        this.sound.playUpgrade();
        const msg = en
          ? `📬 ${newlyArrived} new gift${newlyArrived === 1 ? '' : 's'} arrived in your Inbox! (Store → Inbox)`
          : `📬 ¡Tienes ${newlyArrived} regalo${newlyArrived === 1 ? '' : 's'} nuevo${newlyArrived === 1 ? '' : 's'} en tu Buzón! (Tienda → Buzón)`;
        if (this.storeOverlayOpen) {
          this.screens.showStoreToast(msg, false);
        } else if (
          this.state === GAME_STATES.LOBBY ||
          this.state === GAME_STATES.LOBBY_MODAL ||
          this.state === GAME_STATES.PLAYING
        ) {
          this.showAnnouncement(msg, 3.6);
        }
      } else if (totalUnclaimed > 0) {
        this.screens.syncStoreBadge();
      }
    });

    // Boot zero-friction local-first / linked-account cloud sync + Inbox check silently
    this.cloud.initGuestSession().catch(() => {});

    window.addEventListener('resize', () => this._onResize());
    requestAnimationFrame((t) => this._loop(t));
  }

  _initThree() {
    this.renderer = new THREE.WebGLRenderer({
      canvas: this.canvas,
      antialias: true,
      powerPreference: 'high-performance',
    });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    this.renderer.setSize(window.innerWidth, window.innerHeight);
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.toneMapping = THREE.NeutralToneMapping;
    this.renderer.toneMappingExposure = 1.04;

    this.scene = new THREE.Scene();
    this.scene.background = getSanctuaryBackdropTexture();
    this.scene.fog = null;

    this.camera = new THREE.PerspectiveCamera(
      CAMERA_CONFIG.BASE_FOV,
      window.innerWidth / window.innerHeight,
      0.5,
      140
    );
    this.camera.position.copy(this.camPos);

    this.ambientLight = new THREE.HemisphereLight(0xfffaf0, 0x62807a, 1.48);
    this.scene.add(this.ambientLight);

    this.sunLight = new THREE.DirectionalLight(0xfff6e0, 1.32);
    this.sunLight.position.set(11, 24, 14);
    this.sunLight.castShadow = true;
    this.sunLight.shadow.mapSize.set(1024, 1024);
    this.sunLight.shadow.camera.near = 2;
    this.sunLight.shadow.camera.far = 75;
    const d = 24;
    this.sunLight.shadow.camera.left = -d;
    this.sunLight.shadow.camera.right = d;
    this.sunLight.shadow.camera.top = d;
    this.sunLight.shadow.camera.bottom = -d;
    this.sunLight.shadow.bias = -0.0005;
    this.scene.add(this.sunLight);
  }

  _isMobilePerformanceTarget() {
    return Boolean(this.input?.isTouchDevice) || Math.min(window.innerWidth, window.innerHeight) <= 560;
  }

  _applyEffectivePixelRatio() {
    if (!this.renderer) return;
    const profile = GRAPHICS_PROFILES[this.effectiveGraphicsQuality] || GRAPHICS_PROFILES.high;
    const isMobile = this._isMobilePerformanceTarget();
    const baseCap = isMobile ? (profile.mobilePixelRatioCap ?? profile.pixelRatioCap) : profile.pixelRatioCap;
    const drs = isMobile ? (this._drsScale ?? 1.0) : 1.0;
    const minFloor = isMobile ? 0.85 : 1.0;
    const capped = Math.max(minFloor, baseCap * drs);
    const targetRatio = Math.min(window.devicePixelRatio || 1, capped);
    if (Math.abs(this.renderer.getPixelRatio() - targetRatio) > 0.015) {
      this.renderer.setPixelRatio(targetRatio);
    }
  }

  /**
   * Physically detaches inactive 3D world hierarchies from `this.scene` so Three.js never traverses
   * 2,600+ hidden Lobby/Sanctuary meshes every frame during Dungeon combat, and tightens the
   * directional shadow frustum to match the active arena size.
   */
  _setActiveWorldGroup(mode = 'sanctuary') {
    if (!this.scene) return;
    const syncAttach = (grp, active) => {
      if (!grp) return;
      grp.visible = active;
      if (active) {
        if (grp.parent !== this.scene) this.scene.add(grp);
      } else if (grp.parent === this.scene) {
        this.scene.remove(grp);
      }
    };
    syncAttach(this.sanctuary?.group, mode === 'sanctuary');
    syncAttach(this.lobby?.group, mode === 'lobby');
    syncAttach(this.dungeon?.group, mode === 'dungeon');
    syncAttach(this.ambrosiaCorridor?.group, mode === 'ambrosia');

    if (this.sunLight?.shadow?.camera) {
      const frustum = mode === 'lobby' ? 26 : mode === 'dungeon' ? 16.5 : 14;
      const sc = this.sunLight.shadow.camera;
      if (sc.right !== frustum) {
        sc.left = -frustum;
        sc.right = frustum;
        sc.top = frustum;
        sc.bottom = -frustum;
        sc.updateProjectionMatrix();
      }
    }
    if (this.renderer?.shadowMap) {
      this.renderer.shadowMap.needsUpdate = true;
    }
  }

  _getPlayerCosmetics(godId, isTrial = false) {
    if (isTrial) {
      return {
        skinId: null,
        visualAscended: false,
        weaponSkinResolver: () => null,
      };
    }
    return {
      skinId: this.save.getEquippedSkinId(godId),
      visualAscended: this.save.getEffectiveVisualAscended(godId),
      weaponSkinResolver: (weaponId) => this.save.getEquippedWeaponSkinId(weaponId),
    };
  }

  refreshActivePlayerCosmetics(godId = null, { syncCloud = true } = {}) {
    const activeGod = godId || this.player?.godId || this.save.data.selectedGod;
    const activeRoaming = this.lobbyPhase === 'roaming' ? this.player?.godId : null;
    if (this.lobby) {
      this.lobby.syncAllGods(this.save, activeRoaming);
      this.lobby.syncAllPets?.(this.save);
      this.lobby.refreshGroundWeaponVisuals?.();
    }
    if (this.pet?.isActive?.() && this.save.getSelectedPet() === this.pet.petId) {
      const wantSkin = this.save.getEquippedPetSkinId?.(this.pet.petId) || null;
      if (this.pet.petSkinId !== wantSkin) {
        const px = this.player?.x || 0;
        const pz = this.player?.z || 0;
        this.syncActivePetCompanion(px, pz);
      }
    }
    const shouldRebuildPlayer =
      Boolean(this.player && this.player.godId) &&
      (!godId || this.player.godId === godId) &&
      (this.lobbyPhase === 'roaming' ||
        this.state === GAME_STATES.PLAYING ||
        this.state === GAME_STATES.PAUSED ||
        this.state === GAME_STATES.LOBBY_MODAL ||
        this.state === GAME_STATES.LOBBY);
    if (shouldRebuildPlayer && this.player.model) {
      const pGod = this.player.godId;
      const prog = this.save.getGodProgress(pGod);
      const isTrial = this.lobbyTrialGodId === pGod || this.activeRunIsTrial;
      const inRun = this.state === GAME_STATES.PLAYING || this.state === GAME_STATES.PAUSED;
      this.player.rebuildForProgress(
        isTrial ? 1 : prog.level,
        isTrial ? false : prog.weaponUpgraded,
        isTrial ? false : prog.ascended,
        this._getPlayerCosmetics(pGod, isTrial),
        { preserveVitals: inRun }
      );
      if (this.lobbyPhase === 'roaming' && this.player.group) {
        this.player.group.visible = true;
      }
      if (this.hud && (inRun || this.lobbyPhase === 'roaming')) {
        this.hud.update(
          0,
          this.player,
          inRun ? this.dungeon : this.lobby,
          [],
          null,
          null,
          this.getCombatSettings().label,
          0,
          0,
          0,
          null
        );
      }
    }
    if (this.state === GAME_STATES.TITLE || this.state === GAME_STATES.SANCTUARY) {
      const shownId = this.sanctuary?.currentGodId || activeGod;
      const prog = this.save.getGodProgress(shownId);
      const cos = this._getPlayerCosmetics(shownId, !this.save.isGodUnlocked(shownId));
      const starterW = getStarterWeapon(shownId, prog.weaponUpgraded);
      this.sanctuary?.setGod(
        shownId,
        prog.weaponUpgraded,
        cos.visualAscended,
        prog.level,
        cos.skinId,
        cos.weaponSkinResolver(starterW.id)
      );
    }
    if (this.lobbyInspectedGodId && (!godId || this.lobbyInspectedGodId === godId)) {
      this.screens?.seasonUI?.renderSteleSkinsTab?.(this.lobbyInspectedGodId);
    }
    if (syncCloud && this.cloud?.mode === 'supabase' && this.cloud.isLinkedAccount()) {
      this.cloud.syncNow({ silent: true }).catch(() => {});
    }
  }

  _renderFrame() {
    if (!this.renderer) return;
    if (this.renderer.shadowMap.enabled && !this.renderer.shadowMap.autoUpdate) {
      this._shadowFrameCounter = (this._shadowFrameCounter || 0) + 1;
      const interval = this._shadowUpdateInterval || 2;
      if (this._shadowFrameCounter >= interval) {
        this._shadowFrameCounter = 0;
        this.renderer.shadowMap.needsUpdate = true;
      }
    }
    this.renderer.render(this.scene, this.camera);
  }

  getEffectiveGraphicsQuality(mode = null) {
    const chosen = mode || this.save?.data?.settings?.graphicsQuality || 'high';
    if (chosen === 'high' || chosen === 'medium' || chosen === 'low') return chosen;
    const isMobile = this._isMobilePerformanceTarget();
    return isMobile ? 'medium' : 'high';
  }

  applyGraphicsQuality(mode = null, persist = true) {
    const validMode = ['high', 'medium', 'low', 'auto'].includes(mode) ? mode : 'high';
    if (persist && this.save) {
      this.save.updateSettings({ graphicsQuality: validMode });
    }
    const effective = this.getEffectiveGraphicsQuality(validMode);
    this.effectiveGraphicsQuality = effective;
    const profile = GRAPHICS_PROFILES[effective] || GRAPHICS_PROFILES.high;
    const isMobile = this._isMobilePerformanceTarget();

    // Reset gentle Dynamic Resolution Scaling whenever quality profile is applied
    this._drsScale = 1.0;
    this._drsLowSec = 0;
    this._drsHighSec = 0;

    if (this.renderer) {
      this._applyEffectivePixelRatio();
      const targetShadowType = isMobile
        ? (profile.mobileShadowType ?? profile.shadowType)
        : profile.shadowType;
      const targetShadowSize = isMobile
        ? (profile.mobileShadowMapSize ?? profile.shadowMapSize)
        : profile.shadowMapSize;
      const shadowChanged =
        this.renderer.shadowMap.enabled !== profile.shadows ||
        this.renderer.shadowMap.type !== targetShadowType;
      this.renderer.shadowMap.enabled = profile.shadows;
      this.renderer.shadowMap.type = targetShadowType;
      // On mobile GPUs, update dynamic shadows at 30Hz (every 2-3 frames) — imperceptible top-down, halves shadow cost!
      this._shadowUpdateInterval = isMobile ? (profile.mobileShadowInterval || 2) : 1;
      this.renderer.shadowMap.autoUpdate = !isMobile;
      this._shadowFrameCounter = 0;
      if (this.sunLight) {
        this.sunLight.castShadow = profile.shadows;
        const sizeChanged =
          this.sunLight.shadow.mapSize.width !== targetShadowSize ||
          this.sunLight.shadow.mapSize.height !== targetShadowSize;
        if (sizeChanged) {
          this.sunLight.shadow.mapSize.set(targetShadowSize, targetShadowSize);
          if (this.sunLight.shadow.map) {
            this.sunLight.shadow.map.dispose();
            this.sunLight.shadow.map = null;
          }
        }
      }
      if (shadowChanged || !this.renderer.shadowMap.autoUpdate) {
        this.renderer.shadowMap.needsUpdate = true;
      }
    }

    const useEnemyShadows = isMobile ? false : profile.enemyShadows;
    setModelQualityFlags({ enemyCastShadow: useEnemyShadows });
    if (this.enemyManager) this.enemyManager.applyShadowQuality(useEnemyShadows);
    if (this.combat) {
      this.combat.setQualityProfile({
        particleScale: isMobile ? Math.min(profile.particleScale, 0.78) : profile.particleScale,
        maxActiveParticles: isMobile ? Math.min(profile.maxParticles, 96) : profile.maxParticles,
      });
    }
    if (this.hud) this.hud.setMaxFloatingTexts(profile.maxFloats);
    if (this.screens?.syncGraphicsQualityUI) {
      this.screens.syncGraphicsQualityUI(validMode, effective);
    }
    return { mode: validMode, effective, profile };
  }

  setShowFps(enabled, persist = true) {
    const show = Boolean(enabled);
    if (persist && this.save) {
      this.save.updateSettings({ showFps: show });
    }
    if (this._fpsEl) {
      this._fpsEl.classList.toggle('hidden', !show);
    }
    if (this.screens?.syncShowFpsUI) {
      this.screens.syncShowFpsUI(show);
    }
  }

  setUiTheme(theme = 'day', persist = true) {
    const valid = theme === 'day' || theme === 'hybrid' || theme === 'night' ? theme : 'day';
    this.uiTheme = valid;
    if (persist && this.save) {
      this.save.updateSettings({ uiTheme: valid });
    }
    if (typeof document !== 'undefined' && document.body) {
      document.body.classList.remove('ol-theme-day', 'ol-theme-hybrid', 'ol-theme-night');
      document.body.classList.add(`ol-theme-${valid}`);
    }
    if (this.lobby?.setUiTheme) {
      this.lobby.setUiTheme(valid, this.save);
    }
    if (this.screens?.syncUiThemeUI) {
      this.screens.syncUiThemeUI(valid);
    }
    return valid;
  }

  cycleUiTheme() {
    const order = ['day', 'hybrid', 'night'];
    const curIdx = order.indexOf(this.uiTheme || 'day');
    const next = order[(curIdx + 1) % order.length];
    return this.setUiTheme(next, true);
  }

  syncInputModeBodyClasses() {
    if (typeof document === 'undefined' || !document.body) return;
    const isMobile = Boolean(this.input?.isTouchDevice);
    const isGamepad = Boolean(this.input?.gamepad?.connected);
    const isTouchOnly = isMobile && !isGamepad;
    const isDesktopKb = !isMobile && !isGamepad;

    document.body.classList.toggle('is-mobile', isMobile);
    document.body.classList.toggle('is-gamepad', isGamepad);
    document.body.classList.toggle('is-touch-only', isTouchOnly);
    document.body.classList.toggle('is-desktop-kb', isDesktopKb);

    if (this.screens?.syncTouchKeyHintStripping) {
      this.screens.syncTouchKeyHintStripping(isTouchOnly);
    }
  }

  getPerformanceStats() {
    return {
      fps: this._currentFps,
      graphicsMode: this.save?.data?.settings?.graphicsQuality || 'auto',
      effectiveQuality: this.effectiveGraphicsQuality,
      pixelRatio: this.renderer ? Number(this.renderer.getPixelRatio().toFixed(2)) : 1,
      drsScale: Number((this._drsScale ?? 1.0).toFixed(2)),
      shadowsEnabled: Boolean(this.renderer?.shadowMap?.enabled),
      shadowMapAutoUpdate: Boolean(this.renderer?.shadowMap?.autoUpdate),
      geometryCache: getGeometryCacheStats(),
      renderCalls: this.renderer?.info?.render?.calls ?? 0,
      renderTriangles: this.renderer?.info?.render?.triangles ?? 0,
      geometriesInGpu: this.renderer?.info?.memory?.geometries ?? 0,
      texturesInGpu: this.renderer?.info?.memory?.textures ?? 0,
      activeParticles: this.combat?.particlePool?.active?.length ?? 0,
      activeFloats: this.hud?.activeFloats?.length ?? 0,
    };
  }

  _bindAppLifecycle() {
    const onHidden = () => {
      this._appHidden = true;
      this.input?.resetAll();
      if (this.state === GAME_STATES.PLAYING) {
        this.setState(GAME_STATES.PAUSED);
      }
      this.sound?.suspendForBackground();
    };
    const onVisible = () => {
      this._appHidden = false;
      this.lastFrameTime = performance.now();
      this.accumulator = 0;
      this.sound?.resumeFromBackground();
    };
    document.addEventListener('visibilitychange', () => {
      if (document.hidden) onHidden();
      else onVisible();
    });
    window.addEventListener('pagehide', onHidden);
    window.addEventListener('blur', () => {
      if (this.input?.isTouchDevice && this.state === GAME_STATES.PLAYING) {
        onHidden();
      }
    });
    window.addEventListener('focus', () => {
      if (this._appHidden && !document.hidden) onVisible();
    });

    if (this.canvas) {
      this.canvas.addEventListener('webglcontextlost', (e) => {
        e.preventDefault();
        this._webglContextLost = true;
        if (this.state === GAME_STATES.PLAYING) {
          this.setState(GAME_STATES.PAUSED);
        }
      });
      this.canvas.addEventListener('webglcontextrestored', () => {
        this._webglContextLost = false;
        this.lastFrameTime = performance.now();
        this.applyGraphicsQuality(this.save.data.settings.graphicsQuality || 'high', false);
        this._onResize();
      });
    }
  }

  _initNativeAndroid() {
    initNativeAndroidShell({
      onAppPause: () => {
        this._appHidden = true;
        this.input?.resetAll();
        if (this.state === GAME_STATES.PLAYING) {
          this.setState(GAME_STATES.PAUSED);
        }
        this.sound?.suspendForBackground();
        this.cloud?.syncNow({ silent: true }).catch(() => {});
      },
      onAppResume: () => {
        this._appHidden = false;
        this.lastFrameTime = performance.now();
        this.accumulator = 0;
        this.sound?.resumeFromBackground();
      },
      onBackButton: () => this.handleAndroidBackButton(),
    })
      .then(async (isAndroid) => {
        if (!isAndroid) return;
        const hydrated = await this.save.hydrateFromNativePreferences();
        if (hydrated) {
          initI18n(this.save.data.settings?.language || 'auto');
          applyDomTranslations();
          this.setUiTheme(this.save.data.settings?.uiTheme || 'day', false);
          this.screens.syncLanguageUI(getLanguage());
          this.screens.syncStoreBadge();
          this.screens.syncAccountBadges(this.cloud.getStatusSnapshot());
          this.screens.refreshLocalizedUI();
          this.lobby?.refreshLocalizedSigns(this.save);
        }
        await Promise.allSettled([
          this.ads.initNative(),
          this.store.initNativeBilling().then((res) => {
            if (res?.ok && this.storeOverlayOpen) {
              this.screens.renderStoreModal();
            }
            if (res?.ok && this.battlePassOverlayOpen) {
              this.screens.seasonUI?.renderBattlePassModal?.();
            }
          }),
        ]);
      })
      .catch(() => {});
  }

  /**
   * Handles Android Hardware / Gesture Back Button cleanly without losing run progress.
   * Returns true if handled internally, or false to allow OS app minimize on Title Screen.
   */
  handleAndroidBackButton() {
    // Strictly non-skippable during 2.2s DYLTEC Games studio intro or active Portal Transitions
    if (this.brandIntro?.active || this.portalTransition) return true;

    const rewardClaimEl = document.getElementById('modal-reward-claim');
    if (rewardClaimEl && !rewardClaimEl.classList.contains('hidden')) {
      this.screens?.seasonUI?.closeRewardClaimModal?.();
      return true;
    }
    const wskinPromptEl = document.getElementById('modal-weapon-skin-prompt');
    if (wskinPromptEl && !wskinPromptEl.classList.contains('hidden')) {
      this.screens?.seasonUI?.closeWeaponSkinPrompt?.();
      return true;
    }
    const preview3dEl = document.getElementById('modal-3d-preview');
    if (preview3dEl && !preview3dEl.classList.contains('hidden')) {
      this.screens?.close3DPreviewModal?.();
      return true;
    }
    const bpRulesEl = document.getElementById('modal-bp-rules');
    if (bpRulesEl && !bpRulesEl.classList.contains('hidden')) {
      bpRulesEl.classList.add('hidden');
      return true;
    }
    if (this.battlePassOverlayOpen) {
      this.closeBattlePassOverlay();
      return true;
    }
    if (this.storeOverlayOpen) {
      this.closeStoreOverlay();
      return true;
    }
    if (this.accountOverlayOpen) {
      this.closeAccountOverlay();
      return true;
    }
    if (this.settingsOverlayOpen) {
      this.closeSettingsOverlay();
      return true;
    }
    if (this.hud?.tacticalMapOpen) {
      this.hud.closeTacticalMap();
      return true;
    }
    if (this.state === GAME_STATES.PLAYING || this.state === GAME_STATES.PAUSED) {
      this.togglePause();
      return true;
    }
    if (this.state === GAME_STATES.CHEST_MODAL) {
      this.screens.closeChestModal();
      return true;
    }
    if (this.state === GAME_STATES.ALTAR_MODAL) {
      this.screens.closeAltarModal();
      return true;
    }
    if (this.state === GAME_STATES.LOBBY_MODAL) {
      const detailEl = document.getElementById('codex-detail-overlay');
      if (this.screens.activeLobbyModal === 'weapon_codex' && detailEl && !detailEl.classList.contains('hidden')) {
        this.screens.closeWeaponCodexDetail();
      } else {
        this.screens.closeLobbyModal();
      }
      return true;
    }
    if (this.state === GAME_STATES.LOBBY) {
      if (this.lobbyInspectedGodId) {
        this.closeLobbyGodPanel();
        return true;
      }
      if (this.lobbyPhase === 'roaming') {
        this.setLobbyOverviewMode();
        return true;
      }
      this.enterTitle();
      return true;
    }
    if (this.state === GAME_STATES.SANCTUARY) {
      this.enterTitle();
      return true;
    }
    // On Title screen: let Android minimize the app smoothly
    return false;
  }

  _onResize() {
    const w = window.innerWidth;
    const h = Math.max(1, window.innerHeight);
    const aspect = w / h;
    const isMobile = Boolean(this.input?.isTouchDevice);

    const mobileFovBoost = isMobile && h < 520 ? (aspect > 1.9 ? 5.5 : 3.5) : 0;
    this.camera.fov = CAMERA_CONFIG.BASE_FOV + mobileFovBoost;
    this.camera.aspect = aspect;
    this.camera.updateProjectionMatrix();
    this._applyEffectivePixelRatio();
    this.renderer.setSize(w, h);
    if (this.hud) {
      this.hud._lastMinimapSig = '';
    }
  }

  // ==================== STATE TRANSITIONS ====================
  getActiveArena() {
    if (this.state === GAME_STATES.LOBBY || this.state === GAME_STATES.LOBBY_MODAL) {
      return this.lobby;
    }
    return this.dungeon;
  }

  setState(newState) {
    this.settingsOverlayOpen = false;
    this.storeOverlayOpen = false;
    this.accountOverlayOpen = false;
    this.battlePassOverlayOpen = false;
    this.screens?.close3DPreviewModal?.();
    this.state = newState;
    this.sound?.setMusicPausedDuck(newState === GAME_STATES.PAUSED);
    this.screens.syncState(newState);
    if (newState !== GAME_STATES.PLAYING && newState !== GAME_STATES.LOBBY) {
      this.input.resetAll();
    }
    this._updateTutorialUI();
  }

  _applySanctuaryAtmosphere() {
    this.scene.background = getSanctuaryBackdropTexture();
    this.scene.fog = null;
    this.ambientLight.color.setHex(0xfffaf2);
    this.ambientLight.groundColor.setHex(0x5b827d);
    this.ambientLight.intensity = 1.5;
    this.sunLight.color.setHex(0xfff7e6);
    this.sunLight.intensity = 1.3;
    this.sunLight.position.set(9, 18, 12);
  }

  _applyLobbyAtmosphere() {
    // Bright Olympic sunlit sky backdrop contrasting cleanly with ivory marble & golden sand terrace
    this.scene.background = new THREE.Color(0x3f8fa3);
    this.scene.fog = null;
    this.ambientLight.color.setHex(0xfffaf0);
    this.ambientLight.groundColor.setHex(0xa38564);
    this.ambientLight.intensity = 1.54;
    this.sunLight.color.setHex(0xfff4d9);
    this.sunLight.intensity = 1.36;
    this.sunLight.position.set(14, 28, 16);
  }

  enterTitle() {
    this._cancelPortalTransition();
    this._cleanupActiveRunWorld();
    this._setActiveWorldGroup('sanctuary');
    // Title screen showcases a random God from the full Pantheon (preserving player's selectedGod in save!)
    const showId = GOD_IDS[Math.floor(Math.random() * GOD_IDS.length)] || this.save.data.selectedGod;
    const isUnlocked = this.save.isGodUnlocked(showId);
    const prog = isUnlocked ? this.save.getGodProgress(showId) : { level: 1, weaponUpgraded: false, ascended: false };
    const cos = this._getPlayerCosmetics(showId, !isUnlocked);
    const starterW = getStarterWeapon(showId, prog.weaponUpgraded);
    this.sanctuary.setGod(
      showId,
      prog.weaponUpgraded,
      cos.visualAscended,
      prog.level,
      cos.skinId,
      cos.weaponSkinResolver(starterW.id)
    );
    this._applySanctuaryAtmosphere();
    this.sound.setMusicMode('sanctuary');
    this.setState(GAME_STATES.TITLE);
  }

  enterSanctuary() {
    this._cancelPortalTransition();
    this._cleanupActiveRunWorld();
    this._setActiveWorldGroup('sanctuary');
    const sel = this.save.data.selectedGod;
    const prog = this.save.getGodProgress(sel);
    const cos = this._getPlayerCosmetics(sel, !this.save.isGodUnlocked(sel));
    const starterW = getStarterWeapon(sel, prog.weaponUpgraded);
    this.sanctuary.setGod(
      sel,
      prog.weaponUpgraded,
      cos.visualAscended,
      prog.level,
      cos.skinId,
      cos.weaponSkinResolver(starterW.id)
    );
    this._applySanctuaryAtmosphere();
    this.sound.setMusicMode('sanctuary');
    this.setState(GAME_STATES.SANCTUARY);
  }

  enterLobby({ keepPortalTransition = false } = {}) {
    if (!keepPortalTransition) {
      this._cancelPortalTransition();
    }
    this._cleanupActiveRunWorld();
    this._setActiveWorldGroup('lobby');
    this.lobbyPhase = 'overview';
    this.lobbyInspectedGodId = null;
    this.lobbyGodViewMode = 'none';
    this.lobbyInspectedPetId = null;
    this.lobbyGodDialogueIndex = 0;
    this.lobbyTrialGodId = null;
    this.activeRunIsTrial = false;
    this.activeRunTrialGodId = null;
    this.forgeCinematic = null;
    this.awakenCinematic = null;
    this.lobby.focusedGodId = null;
    this.lobby.hoveredGodId = null;
    this.lobby.focusedPetId = null;
    this.lobby.hoveredPetId = null;
    this.lobby.setUiTheme?.(this.uiTheme || 'day', this.save);
    this.lobby.syncWithSave(this.save, null);
    this.lobby.refreshMerchantWares(this.save);
    this.lobby.syncSignVisibility?.('overview', false);
    if (!this.lobbyPrayerUsed) {
      this.lobby.clearGroundWeapons();
    }
    this._applyLobbyAtmosphere();
    this.sound.setMusicMode('sanctuary');

    // Frame camera immediately on panoramic Pantheon Hall view
    this.camPos.set(0, 21.5, 19.2);
    this.camLook.set(0, 0.4, -0.8);
    this.camera.position.copy(this.camPos);
    this.camera.lookAt(this.camLook);

    this.setState(GAME_STATES.LOBBY);
  }

  _cleanupActiveRunWorld() {
    this._clearArrivalPortal();
    this.combat.clearAll();
    this.enemyManager.clearAll();
    this.bossController.clear();
    this.dungeon.clearScene();
    this.dungeon.roomNode = null;
    this.player.group.visible = false;
    this.player.hidePreviews();
    this.player.weapons = [null, null];
    this.player.activeSlot = 0;
    this.pet.clear();
    this.hud.clearFloatingTexts();
    this.runGold = 0;
    this.roomWave = 0;
    this.roomTotalWaves = 1;
    this.roomWaveDelay = 0;
    this.pendingWavePoints = [];
    this.prevWaveSpawnKeys.clear();
    this.prevWaveEnemyCount = 0;
    this.slowMoTimer = 0;
    this.hitStopTimer = 0;
    this.hitStopCooldown = 0;
    this.comboCount = 0;
    this.comboTimer = 0;
    this.pendingEndgameTimer = 0;
    this.shakeIntensity = 0;
    this.zoomOffset = 0;
  }

  _isStarterWeapon(w) {
    return Boolean(w && (w.isStarter || w.rarity === 'starter' || String(w.id || '').startsWith('starter_')));
  }

  /**
   * Records a weapon pickup in the persistent Weapon Codex at most ONCE per run (dropping & re-picking in the
   * same run never increments again). Loot weapons unlock progressively up to 10/10!
   */
  recordWeaponInRun(weapon, { showFeedback = true, force = false } = {}) {
    if (!weapon || !weapon.id) return null;
    if (!force && this.state !== GAME_STATES.PLAYING) return null;
    if (this.runDiscoveredWeapons.has(weapon.id)) return null;
    this.runDiscoveredWeapons.add(weapon.id);

    const res = this.save.recordWeaponDiscovery(weapon.id);
    if (!res) return null;

    if (!weapon.isStarter && showFeedback) {
      if (res.justMastered) {
        this.spawnFloatingText(this.player.x, 2.75, this.player.z, `📖 ¡CÓDICE 10/10!`, 'crit');
        this.showAnnouncement(`📖 ¡ARMA DOMINADA EN EL CÓDICE (10/10): ${weapon.name.toUpperCase()}!`, 2.8);
      } else if (res.count <= res.max) {
        this.spawnFloatingText(this.player.x, 2.7, this.player.z, `📖 Códice ${res.count}/${res.max}`, 'info');
      }
    }
    return res;
  }

  syncActivePetCompanion(x = 0, z = 0) {
    const petId = this.save.getSelectedPet();
    if (!petId) {
      this.pet.clear();
      return;
    }
    const prog = this.save.getPetProgress(petId);
    const petSkinId = this.save.getEquippedPetSkinId ? this.save.getEquippedPetSkinId(petId) : null;
    this.pet.initForCompanion(petId, prog.level, prog.treeAwakened, x, z, petSkinId);
    const arena = this.getActiveArena();
    if (arena && arena.resolveEntityCollision) {
      arena.resolveEntityCollision(this.pet, this.pet.radius);
      this.pet.group.position.set(this.pet.x, 0, this.pet.z);
    }
  }

  refreshActivePetCosmetics(petId = null, { syncCloud = true } = {}) {
    if (this.lobby) {
      this.lobby.syncAllPets?.(this.save);
    }
    const selectedPet = this.save.getSelectedPet();
    if (selectedPet && (!petId || selectedPet === petId)) {
      const px = this.player?.x || 0;
      const pz = this.player?.z || 0;
      this.syncActivePetCompanion(px, pz);
    }
    if (petId && this.lobbyInspectedPetId === petId) {
      this.lobby?.triggerPetInspectAnim?.(petId, 0.85);
      if (this.pet?.isActive?.() && this.pet.petId === petId) {
        this.pet.triggerInspectAnimation?.(0.85);
      }
    }
    if (syncCloud) {
      this.cloudSync?.schedulePush?.(this.save.data);
    }
  }

  startNewRun(modeOverride = null, { preserveRolledBiomes = false } = {}) {
    // Anti-exploit: never allow free restart while already inside a Divine Trial Run!
    if (this.activeRunIsTrial) {
      this.sound.playTrapWarning();
      return false;
    }

    const fromLobby = this.state === GAME_STATES.LOBBY || this.state === GAME_STATES.LOBBY_MODAL;
    const isTrialLaunch = Boolean(
      fromLobby &&
        this.lobbyPhase === 'roaming' &&
        this.lobbyTrialGodId &&
        this.player.godId === this.lobbyTrialGodId &&
        !this.save.isGodUnlocked(this.lobbyTrialGodId)
    );

    const godId = isTrialLaunch ? this.lobbyTrialGodId : this.save.data.selectedGod;
    if (!isTrialLaunch && !this.save.isGodUnlocked(godId)) {
      this.sound.playUiClick();
      return false;
    }

    // Preserve any Prayer Statue or Shooting Gallery Merchant weapon equipped in the Lobby before cleaning up!
    const fromLobbyRoaming = fromLobby && this.lobbyPhase === 'roaming' && this.player.godId === godId;
    const carriedWeapons = fromLobbyRoaming
      ? this.player.weapons.map((w) => (w ? { ...w } : null))
      : null;
    const carriedActiveSlot = fromLobbyRoaming ? this.player.activeSlot : 0;

    this._cleanupActiveRunWorld();
    this.hud?.closeTacticalMap?.();
    this.runDiscoveredWeapons.clear();
    this.runStartGodTasks = this.save.snapshotGodUnlockTasks();
    this._setActiveWorldGroup('dungeon');
    this.lobby.clearGroundWeapons();
    this.lobbyPrayerUsed = false; // Launching a run recharges the 1x free Prayer for next visit!
    this.forgeCinematic = null;
    this.awakenCinematic = null;

    // Transition Lobby Trial Pass into the active 1-run Trial (cannot be reused after this run!)
    this.activeRunIsTrial = isTrialLaunch;
    this.activeRunTrialGodId = isTrialLaunch ? godId : null;
    this.lobbyTrialGodId = null;

    const canEndgame = this.save.hasAnyAscendedGod();
    if (modeOverride && (modeOverride === RUN_MODES.CAMPAIGN || (modeOverride === RUN_MODES.TOWER && canEndgame))) {
      this.save.setRunMode(modeOverride);
    }
    this.runMode = canEndgame ? (modeOverride || this.save.data.runMode || RUN_MODES.CAMPAIGN) : RUN_MODES.CAMPAIGN;
    this.tormentLevel = this.save.getEffectiveTormentLevel();
    this.newlyUnlockedTorment = 0;
    this.towerFloor = 1;
    this.towerCycle = 0;

    this.biomeIndex = 0;
    this.levelIndex = 0;
    this.runTime = 0;
    this.runGold = 0;
    this.roomsCleared = 0;
    this.combatRoomsCleared = 0;
    this.challengeRoomsCleared = 0;
    this.eliteRoomsCleared = 0;
    this.enemiesSlain = 0;
    this.bossesDefeated = 0;
    this.roomWave = 0;
    this.roomTotalWaves = 1;
    this.roomWaveDelay = 0;
    this.pendingWavePoints = [];
    this.prevWaveSpawnKeys.clear();
    this.prevWaveEnemyCount = 0;
    this.pendingEndgameTimer = 0;
    this.pendingVictory = false;
    this.reviveUsedThisRun = false;
    this.reviveTimer = 0;
    this.reviveAdInFlight = false;
    this.lastRunEssenceEarned = 0;
    this.lastRunBonusClaimed = false;
    this.tier4Victory = false;
    this.enteredTier4 = false;
    this.pendingAmbrosiaChamber = false;
    this.earnedAmbrosiaInRun = 0;
    this.ambrosiaChamberTestMode = false;
    this.newlyUnlockedTier4 = false;
    this.newlyUnlockedAlchemion = false;
    this.newlyUnlockedPetalia = false;
    this.newlyUnlockedGallery = false;
    this.newlyUnlockedPetGarden = false;

    const prog = isTrialLaunch
      ? { level: 1, weaponUpgraded: false, ascended: false }
      : this.save.getGodProgress(godId);

    // Dynamically roll 1 biome per Floor Tier (3x3x3 = 27 possible routes per run!)
    if (!preserveRolledBiomes || !this.runBiomeIds?.length) {
      this.runBiomeIds = rollRunBiomes({
        crucibleUnlocked: this.save.isCrucibleTier4Unlocked(),
        bloomUnlocked: this.save.isBloomTier4Unlocked(),
      });
    }

    this._startFloor(0, 0, true, godId, prog.level, prog.weaponUpgraded, prog.ascended);

    // Restore carried Lobby Prayer Statue / Shooting Gallery Merchant weapon(s) into the new run!
    const ownStarterId = getStarterWeapon(godId, prog.weaponUpgraded).id;
    const hasCarriedExtra =
      carriedWeapons &&
      (carriedWeapons[1] != null || (carriedWeapons[0] && carriedWeapons[0].id !== ownStarterId));
    if (hasCarriedExtra) {
      this.player.weapons = carriedWeapons;
      this.player.activeSlot = this.player.weapons[carriedActiveSlot] ? carriedActiveSlot : 0;
      this.player._refreshWeaponVisual();
    }

    // Register starting / carried Lobby weapons for this run's Codex count (1x per weapon per run)
    for (const w of this.player.weapons) {
      if (w) this.recordWeaponInRun(w, { showFeedback: false, force: true });
    }

    this.setState(GAME_STATES.PLAYING);
    return true;
  }

  // ==================== INTERACTIVE TUTORIAL DUNGEON & LOBBY ONBOARDING ====================
  _bindTutorialUI() {
    this._tutBannerEl = document.getElementById('tutorial-guide-banner');
    this._tutBannerTextEl = document.getElementById('tutorial-guide-text');
    this._tutSkipBtn = document.getElementById('btn-tutorial-skip');
    this._tutSignCardEl = document.getElementById('tutorial-sign-card');
    this._tutSignIconEl = document.getElementById('ts-icon');
    this._tutSignBadgeEl = document.getElementById('ts-badge');
    this._tutSignTitleEl = document.getElementById('ts-title');
    this._tutSignBodyEl = document.getElementById('ts-body');

    this._tutSkipBtn?.addEventListener('click', (e) => {
      e.stopPropagation();
      this.skipTutorialFromLobby();
    });
  }

  skipTutorialFromLobby() {
    this.sound.playUiClick();
    this.save.markTutorialCompleted();
    this.lobby?.syncIslandLocksAndTutorial(this.save);
    this._updateTutorialUI();
    const en = isEnglish();
    this.showAnnouncement(
      en
        ? '🎓 TUTORIAL SKIPPED · REPLAY IT ANYTIME IN THE SHOOTING GALLERY BY THE GOLEM'
        : '🎓 TUTORIAL OMITIDO · PUEDES REPETIRLO EN LA SALA DE ARMAS JUNTO AL GÓLEM',
      2.8
    );
  }

  _updateTutorialUI() {
    const blockedByOverlay = Boolean(
      this.portalTransition ||
        this.storeOverlayOpen ||
        this.accountOverlayOpen ||
        this.settingsOverlayOpen ||
        this.battlePassOverlayOpen ||
        this.brandIntro?.active
    );

    // 1) Lobby Onboarding Guide Banner (visible while Tutorial is not yet completed)
    if (this._tutBannerEl) {
      const showLobbyGuide =
        !blockedByOverlay &&
        this.state === GAME_STATES.LOBBY &&
        !this.save.isTutorialCompleted() &&
        this.lobbyPhase !== 'cinematic' &&
        !this.lobbyInspectedGodId;

      this._tutBannerEl.classList.toggle('hidden', !showLobbyGuide);
      if (showLobbyGuide) {
        const en = isEnglish();
        if (this._tutBannerTextEl) {
          this._tutBannerTextEl.textContent =
            this.lobbyPhase === 'overview'
              ? en
                ? '✨ Step 1: Tap or click AURELIUS beneath the golden aurora to awaken your hero'
                : '✨ Paso 1: Toca o haz clic en AURELIUS bajo la aurora dorada para empezar'
              : en
              ? '🧭 Step 2: Follow the glowing floor arrow to the 🎓 TUTORIAL PORTAL up north'
              : '🧭 Paso 2: Sigue la flecha luminosa hacia el 🎓 PORTAL TUTORIAL al norte';
        }
        if (this._tutSkipBtn) {
          this._tutSkipBtn.textContent = en ? 'Skip' : 'Saltar';
        }
      }
    }

    // 2) Proximity 3D Signpost Guide Card inside the 8-Room Playable Tutorial Dungeon
    if (this._tutSignCardEl) {
      const canShowSigns =
        !blockedByOverlay &&
        this.state === GAME_STATES.PLAYING &&
        this.runMode === RUN_MODES.TUTORIAL &&
        this.dungeon?.tutorialSigns?.length > 0;

      let nearest = null;
      if (canShowSigns && this.player) {
        let bestDist = Infinity;
        for (const s of this.dungeon.tutorialSigns) {
          const d = dist2D(this.player.x, this.player.z, s.x, s.z);
          if (d <= (s.radius || 3.55) && d < bestDist) {
            bestDist = d;
            nearest = s;
          }
        }
      }

      if (nearest) {
        const isTouch = Boolean(this.input?.isTouchDevice);
        const isGamepad = Boolean(this.input?.gamepad?.connected);
        const cacheKey = `${nearest.id}_${isGamepad ? 'g' : isTouch ? 't' : 'p'}_${getLanguage()}`;
        if (this._activeTutorialSignId !== cacheKey) {
          this._activeTutorialSignId = cacheKey;
          const content = getTutorialSignContent(nearest.id, isTouch, isGamepad);
          if (content) {
            this._tutSignCardEl.style.setProperty('--ts-accent', content.accent || '#ffd15c');
            if (this._tutSignIconEl) this._tutSignIconEl.textContent = content.icon;
            if (this._tutSignBadgeEl) this._tutSignBadgeEl.textContent = content.badge;
            if (this._tutSignTitleEl) this._tutSignTitleEl.textContent = content.title;
            if (this._tutSignBodyEl) this._tutSignBodyEl.textContent = content.body;
          }
        }
        this._tutSignCardEl.classList.remove('hidden');
      } else {
        this._activeTutorialSignId = null;
        this._tutSignCardEl.classList.add('hidden');
      }
    }
  }

  _triggerTutorialPortalTransition(portalPos = null) {
    if (this.portalTransition) return false;
    const en = isEnglish();
    this.lobbyInspectedGodId = null;
    this.lobbyGodViewMode = 'none';
    if (this.lobby) this.lobby.focusedGodId = null;

    const rawPos = portalPos || this.lobby?.tutorialPortalPos || { x: this.player.x, z: this.player.z };
    return this._beginPortalTransition({
      origin: 'lobby',
      variant: 'tutorial',
      portalPos: { x: rawPos.x, z: rawPos.z },
      destBiomeId: 'olympus',
      showRealmCard: true,
      hasExitPhase: true,
      eyebrow: en ? '🎓 TRAINING GROUNDS · 8 CHAMBERS' : '🎓 CAMPO DE ENTRENAMIENTO · 8 SALAS',
      title: en ? 'PANTHEON TUTORIAL' : 'TUTORIAL DEL PANTEÓN',
      subtitle: en
        ? 'Master Controls, Loot, Relics, Traps & Combat'
        : 'Domina Controles, Botín, Reliquias, Trampas y Combate',
      onMidpoint: () => {
        this.startTutorialRun();
      },
    });
  }

  startTutorialRun() {
    const preferredGod =
      this.lobbyPhase === 'roaming' && this.player?.godId && this.save.isGodUnlocked(this.player.godId)
        ? this.player.godId
        : this.save.isGodUnlocked(this.save.data.selectedGod)
        ? this.save.data.selectedGod
        : 'aurelius';
    const prog = this.save.getGodProgress(preferredGod);

    this._cleanupActiveRunWorld();
    this.hud?.closeTacticalMap?.();
    this.runDiscoveredWeapons.clear();
    this._setActiveWorldGroup('dungeon');
    this.forgeCinematic = null;
    this.awakenCinematic = null;
    this.lobbyTrialGodId = null;
    this.activeRunIsTrial = false;
    this.activeRunTrialGodId = null;

    this.runMode = RUN_MODES.TUTORIAL;
    this.tormentLevel = 0;
    this.towerFloor = 1;
    this.towerCycle = 0;
    this.biomeIndex = 0;
    this.levelIndex = 0;
    this.runTime = 0;
    this.runGold = 0;
    this.roomsCleared = 0;
    this.combatRoomsCleared = 0;
    this.challengeRoomsCleared = 0;
    this.eliteRoomsCleared = 0;
    this.enemiesSlain = 0;
    this.bossesDefeated = 0;
    this.roomWave = 0;
    this.roomTotalWaves = 1;
    this.roomWaveDelay = 0;
    this.pendingWavePoints = [];
    this.prevWaveSpawnKeys.clear();
    this.prevWaveEnemyCount = 0;
    this.pendingEndgameTimer = 0;
    this.pendingVictory = false;
    this.reviveUsedThisRun = false;
    this.reviveTimer = 0;
    this.reviveAdInFlight = false;
    this.newlyUnlockedTier4 = false;
    this.newlyUnlockedAlchemion = false;
    this.newlyUnlockedGallery = false;
    this.newlyUnlockedPetGarden = false;
    this.newlyUnlockedTorment = 0;

    // Pin Biome 0 to Solar Olympus so the Tutorial always showcases bright golden temple architecture
    this.runBiomeIds = setRunBiomes(['olympus', 'frozen_peaks', 'cyber_nexus']);
    this.dungeon.roomNode = null;
    this.floorMap.generateTutorial();
    const startRoom = this.floorMap.getCurrentRoom();

    const biome = getBiome(0);
    this.sound.setBiome(biome.id);
    this.scene.background = new THREE.Color(biome.skyHex);
    this.scene.fog = null;
    this.ambientLight.color.setHex(biome.ambientHex);
    this.ambientLight.groundColor.setHex(biome.hemiGroundHex || 0x8f6b56);
    this.ambientLight.intensity = 1.48;
    this.sunLight.color.setHex(biome.sunHex);
    this.sunLight.intensity = 1.32;
    this.sunLight.position.set(12, 26, 14);

    this.enemyManager.prewarmBiome(0);
    this._enterRoomNode(startRoom, null, true, preferredGod, prog.level, prog.weaponUpgraded, prog.ascended);

    // Start slightly bruised & missing mana so Room 2's Health & Mana Potions can both be tested right away!
    this.player.hp = Math.max(1, this.player.maxHp - 2);
    this.player.mana = Math.max(25, this.player.maxMana - 45);
    this._activeTutorialSignId = null;

    this.setState(GAME_STATES.PLAYING);
    this._updateTutorialUI();
    const en = isEnglish();
    this.showAnnouncement(
      en
        ? '🎓 PANTHEON TUTORIAL · WALK NEAR GLOWING SIGNPOSTS TO LEARN EACH MECHANIC'
        : '🎓 TUTORIAL DEL PANTEÓN · ACÉRCATE A LOS LETREROS LUMINOSOS EN CADA SALA',
      2.8
    );
    return true;
  }

  _completeTutorialAndReturnToLobby() {
    const firstClear = this.save.markTutorialCompleted();
    if (firstClear) {
      this.save.addEssence(TUTORIAL_COMPLETION_ESSENCE);
    }
    this.runMode = this.save.data.runMode || RUN_MODES.CAMPAIGN;
    this.enterLobby({ keepPortalTransition: true });
    this.sound.playVictory();
    const en = isEnglish();
    this.showAnnouncement(
      firstClear
        ? en
          ? `🎓✨ TUTORIAL COMPLETE! +${TUTORIAL_COMPLETION_ESSENCE} ◈ ESSENCE · CROSS THE NORTH PORTAL FOR YOUR FIRST RUN!`
          : `🎓✨ ¡TUTORIAL COMPLETADO! +${TUTORIAL_COMPLETION_ESSENCE} ◈ ESENCIA · ¡CRUZA EL PORTAL NORTE PARA TU PRIMERA INCURSIÓN!`
        : en
        ? '🎓 TRAINING COMPLETE! WELCOME BACK TO THE GREAT HALL'
        : '🎓 ¡ENTRENAMIENTO COMPLETADO! BIENVENIDO DE VUELTA AL GRAN SALÓN',
      3.5
    );
  }

  setRunBiomes(biomeIds) {
    this.runBiomeIds = setRunBiomes(biomeIds);
    return this.runBiomeIds;
  }

  /**
   * Rolls progressive wave counts (1–4 for COMBAT/PORTAL, 2–4 for CHALLENGE, 1–2 for ELITE_TRAP) scaled by biome & Tower cycle:
   * - COMBAT & PORTAL: Biome 1 -> 1–2 | Biome 2 -> 1–3 | Biome 3 or Tower Cycle 2+ -> 2–4 | Tier 4 Crucible -> 3–4
   * - CHALLENGE:       Biome 1 -> 2–3 | Biome 2 -> 2–4 | Biome 3+ or Tower Cycle 2+ -> 3–4
   * - ELITE_TRAP:      1–2 waves (guaranteed 2 waves in Tier 4 Crucible!)
   */
  rollRoomWaveCount(roomType) {
    const isHighTower = this.runMode === RUN_MODES.TOWER && this.towerCycle >= 1;
    const isTier4 = this.biomeIndex >= TIER4_BIOME_INDEX;
    if (roomType === ROOM_TYPES.ELITE_TRAP) {
      return isTier4 ? 2 : randInt(1, 2);
    }
    if (roomType === ROOM_TYPES.CHALLENGE) {
      if (isTier4 || isHighTower || this.biomeIndex >= 2) return randInt(3, 4);
      if (this.biomeIndex === 1) return randInt(2, 4);
      return randInt(2, 3);
    }
    if (isTier4) return randInt(3, 4);
    if (isHighTower || this.biomeIndex >= 2) return randInt(2, 4);
    if (this.biomeIndex === 1) return randInt(1, 3);
    return randInt(1, 2);
  }

  /**
   * Generates a brand-new random connected multi-room floor map (e.g. 1-1, 1-2, 1-3, Tier 4 4-1..4-3 or Tower P1, P2...)
   * and places the player inside its safe START room.
   */
  _startFloor(biomeIdx, levelIdx, isRunStart = false, godId = null, level = 1, weaponUpgraded = false, ascended = false) {
    this.biomeIndex = biomeIdx;
    this.levelIndex = levelIdx;
    this.slowMoTimer = 0;
    this.dungeon.roomNode = null; // New floor, don't save old floor's node

    this.floorMap.generate(biomeIdx, levelIdx);
    const startRoom = this.floorMap.getCurrentRoom();

    const biome = getBiome(biomeIdx);
    this.sound.setBiome(biome.id);
    this.scene.background = new THREE.Color(biome.skyHex);
    this.scene.fog = null;
    this.ambientLight.color.setHex(biome.ambientHex);
    this.ambientLight.groundColor.setHex(biome.hemiGroundHex || 0x8f6b56);
    this.ambientLight.intensity = 1.48;
    this.sunLight.color.setHex(biome.sunHex);
    this.sunLight.intensity = 1.32;
    this.sunLight.position.set(12, 26, 14);

    this.combat.clearClones(); // Advancing to a new floor/biome/Pantheon dismisses active shadow clones cleanly
    this.enemyManager.prewarmBiome(biomeIdx); // Pre-cache merged enemy meshes for this biome before combat starts!
    this._enterRoomNode(startRoom, null, isRunStart, godId, level, weaponUpgraded, ascended);

    const en = isEnglish();
    const locB = locBiome(biome);
    const tDef = this.getTormentConfig();
    const tormentTag = tDef.level > 0 ? (en ? ` · TORMENT ${tDef.roman}` : ` · TORMENTO ${tDef.roman}`) : '';
    const isTier4 = biomeIdx === TIER4_BIOME_INDEX;
    const isBloomTier4 = isTier4 && biome.id === 'celestial_bloom';
    const hint = isBloomTier4
      ? levelIdx < LEVELS_PER_BIOME - 1
        ? en
          ? 'FLORAL MINIBOSS'
          : 'MINIJEFE FLORAL'
        : en
        ? 'WITHERED FLOWER KNIGHT'
        : 'CABALLERO DE LA FLOR MARCHITA'
      : isTier4
      ? levelIdx < LEVELS_PER_BIOME - 1
        ? en
          ? 'RUNIC MINIBOSS'
          : 'MINIJEFE RÚNICO'
        : en
        ? 'FINAL CRUCIBLE BOSS'
        : 'JEFE FINAL DEL CRISOL'
      : this.floorMap.isBossLevel
      ? en
        ? 'BOSS LEVEL'
        : 'NIVEL DE JEFE'
      : en
      ? 'FIND THE PORTAL'
      : 'ENCUENTRA EL PORTAL';

    if (this.runMode === RUN_MODES.TOWER) {
      const cycleTag = this.towerCycle > 0 ? (en ? ` (CYCLE ${this.towerCycle + 1})` : ` (CICLO ${this.towerCycle + 1})`) : '';
      this.showAnnouncement(
        en
          ? `🗼 TOWER FLOOR ${this.towerFloor}${cycleTag} · ${locB.shortName.toUpperCase()}${tormentTag}`
          : `🗼 TORRE PISO ${this.towerFloor}${cycleTag} · ${locB.shortName.toUpperCase()}${tormentTag}`,
        2.5
      );
    } else if (isTier4) {
      const floorTag = `${biomeIdx + 1}-${levelIdx + 1}`;
      const tier4Icon = isBloomTier4 ? '🌸' : '⚗️';
      this.showAnnouncement(`${tier4Icon} ${locB.shortName.toUpperCase()} ${floorTag}${tormentTag} · ${hint}`, 2.7);
    } else {
      const floorTag = `${biomeIdx + 1}-${levelIdx + 1}`;
      this.showAnnouncement(`${locB.shortName.toUpperCase()} ${floorTag}${tormentTag} · ${hint}`, 2.3);
    }
  }

  /**
   * Transitions seamlessly between connected sections of the current FloorMap,
   * preserving visited room contents and locking doors upon entering uncleared combat/boss/challenge rooms.
   */
  _enterRoomNode(roomNode, enteredFromDir = null, isRunStart = false, godId = null, level = 1, weaponUpgraded = false, ascended = false) {
    this._clearArrivalPortal();
    // Persist current room's crates, chests, ground potions & dropped weapons before switching
    if (this.dungeon.roomNode) {
      this.dungeon.saveStateToNode();
    }

    // Surviving Shadow Clones follow Nyxario between rooms on the SAME floor, but vanish on new floors/runs!
    const keepClones = Boolean(enteredFromDir) && !isRunStart;
    this.combat.clearAll({ keepClones });
    this.enemyManager.clearAll();
    this.bossController.clear();
    this.hud.clearFloatingTexts();
    this.roomWave = 0;
    this.roomTotalWaves = 1;
    this.roomWaveDelay = 0;
    this.pendingWavePoints = [];
    this.prevWaveSpawnKeys.clear();
    this.prevWaveEnemyCount = 0;

    const combatCfg = this.getCombatSettings();
    const ownedBlessings = isRunStart ? new Set() : this.player.blessingIds;
    this.dungeon.buildFromNode(
      this.biomeIndex,
      roomNode,
      enteredFromDir,
      combatCfg.extraTraps,
      this.getFloorDepth(),
      ownedBlessings,
      this.save
    );

    if (isRunStart) {
      this.player.initForRun(
        godId,
        level,
        weaponUpgraded,
        this.dungeon.playerSpawn,
        ascended,
        this._getPlayerCosmetics(godId, Boolean(this.activeRunIsTrial))
      );
      this.syncActivePetCompanion(this.player.x, this.player.z);
    } else {
      this.player.x = this.dungeon.playerSpawn.x;
      this.player.z = this.dungeon.playerSpawn.z;
      this.player.group.position.set(this.player.x, 0, this.player.z);
      if (keepClones) {
        this.combat.repositionClonesNear(this.player, this.dungeon);
      }
      if (this.pet.isActive()) {
        this.pet.onRoomEnter(this.player.x, this.player.z, this.dungeon, this);
      }
    }

    // Prevent immediate bounce-back through the doorway just entered
    this.doorCooldown = 0.55;

    // Snap camera cleanly onto new room
    this.camLook.set(this.player.x, 0, this.player.z);
    this.camPos.set(this.player.x, CAMERA_CONFIG.HEIGHT, this.player.z + CAMERA_CONFIG.DEPTH_OFFSET);

    const activeBiomeId = getBiome(this.biomeIndex)?.id || 'olympus';

    if (!roomNode.cleared) {
      // Lock all doors until all waves in the room are cleared!
      this.dungeon.setDoorsLocked(true);

      if (roomNode.type === ROOM_TYPES.BOSS) {
        const boss = this.bossController.spawnBoss(this.biomeIndex, this.dungeon, combatCfg, this.levelIndex);
        this.sound.setMusicMode('boss', {
          biomeId: activeBiomeId,
          bossId: boss.def.id,
          bossPhase: 1,
        });
        const cycleMark =
          this.runMode === RUN_MODES.TOWER && this.towerCycle > 0
            ? isEnglish()
              ? ` · CYCLE ${this.towerCycle + 1}`
              : ` · CICLO ${this.towerCycle + 1}`
            : '';
        this.showAnnouncement(`⚠ ${locBoss(boss.def.name)}${cycleMark}`, 2.5);
        this.addZoomPunch(-2.8);
      } else if (roomNode.type === ROOM_TYPES.CHALLENGE) {
        this.roomTotalWaves = roomNode.totalWaves || this.rollRoomWaveCount(ROOM_TYPES.CHALLENGE);
        roomNode.totalWaves = this.roomTotalWaves;
        this.roomWave = 1;
        const res = this.enemyManager.spawnBloodChallengeWave(
          this.dungeon,
          this.biomeIndex,
          1,
          combatCfg,
          this.player
        );
        this.prevWaveSpawnKeys = res.spawnKeys;
        this.prevWaveEnemyCount = res.count;
        this.combat.spawnShockwave(0, 0, 5.2, 0xff3b5c, 0.55);
        this.sound.playAbilityCast();
        this.sound.setMusicMode('combat', { biomeId: activeBiomeId });
        this.showAnnouncement(`⚔ DESAFÍO DE SANGRE · OLEADA 1 / ${this.roomTotalWaves}`, 2.4);
      } else if (roomNode.type === ROOM_TYPES.ELITE_TRAP) {
        this.roomTotalWaves = roomNode.totalWaves || this.rollRoomWaveCount(ROOM_TYPES.ELITE_TRAP);
        roomNode.totalWaves = this.roomTotalWaves;
        this.roomWave = 1;
        const res = this.enemyManager.spawnEliteChamberWave(
          this.dungeon,
          this.biomeIndex,
          1,
          combatCfg,
          this.player
        );
        this.prevWaveSpawnKeys = res.spawnKeys;
        this.prevWaveEnemyCount = res.count;
        this.combat.spawnShockwave(0, 0, 5.2, 0xffaa2b, 0.55);
        this.sound.playAbilityCast();
        this.sound.setMusicMode('combat', { biomeId: activeBiomeId });
        this.showAnnouncement(
          this.roomTotalWaves > 1
            ? `♛ CÁMARA DE ÉLITES · OLEADA 1 / ${this.roomTotalWaves}`
            : '♛ CÁMARA DE ÉLITES · ¡SOLO ÉLITES Y TRAMPAS!',
          2.4
        );
      } else if (roomNode.tutorialCombatRoom) {
        this.roomTotalWaves = 1;
        roomNode.totalWaves = 1;
        this.roomWave = 1;
        const tutCombatCfg = {
          ...combatCfg,
          enemyHpMult: 0.72,
          enemyFireRateMult: 0.78,
          bulletSpeedMult: 0.85,
          extraEnemies: 0,
          eliteWeightMult: 0,
        };
        const preselectedPoints = [
          { x: -5.4, z: -2.8 },
          { x: -5.4, z: 2.8 },
          { x: -2.2, z: -2.4 },
          { x: -2.2, z: 2.4 },
        ];
        const res = this.enemyManager.spawnRoomEnemies(this.dungeon, 0, 0, tutCombatCfg, {
          waveNum: 1,
          totalWaves: 1,
          playerPos: this.player,
          preselectedPoints,
        });
        this.prevWaveSpawnKeys = res.spawnKeys;
        this.prevWaveEnemyCount = res.count;
        this.sound.setMusicMode('combat', { biomeId: activeBiomeId });
        this.showAnnouncement(
          isEnglish()
            ? '🎓 FINAL COMBAT TRIAL · DEFEAT ALL 4 FOES!'
            : '🎓 PRUEBA FINAL DE COMBATE · ¡DERROTA A LOS 4 ENEMIGOS!',
          2.3
        );
      } else {
        this.roomTotalWaves = roomNode.totalWaves || this.rollRoomWaveCount(roomNode.type);
        roomNode.totalWaves = this.roomTotalWaves;
        this.roomWave = 1;
        const res = this.enemyManager.spawnRoomEnemies(
          this.dungeon,
          this.biomeIndex,
          this.levelIndex,
          combatCfg,
          {
            waveNum: 1,
            totalWaves: this.roomTotalWaves,
            playerPos: this.player,
          }
        );
        this.prevWaveSpawnKeys = res.spawnKeys;
        this.prevWaveEnemyCount = res.count;
        this.sound.setMusicMode('combat', { biomeId: activeBiomeId });
        if (roomNode.type === ROOM_TYPES.PORTAL) {
          this.showAnnouncement(
            this.roomTotalWaves > 1
              ? `SALA DEL PORTAL · OLEADA 1 / ${this.roomTotalWaves}`
              : 'SALA DEL PORTAL · ¡DESPEJA EL PASO!',
            1.9
          );
        } else if (this.roomTotalWaves > 1) {
          this.showAnnouncement(`⚔ SALA DE COMBATE · OLEADA 1 / ${this.roomTotalWaves}`, 1.7);
        }
      }
    } else {
      this.dungeon.setDoorsLocked(false);
      this.sound.setMusicMode('explore', { biomeId: activeBiomeId });
      if (enteredFromDir) {
        if (roomNode.tutorialTrapsRoom) {
          this.showAnnouncement(
            isEnglish()
              ? '⚠️ TRAP CHAMBER · DODGE SPIKES & SHOOT RUNES OR TOTEMS'
              : '⚠️ CÁMARA DE TRAMPAS · ESQUIVA PINCHOS Y DESTRUYE RUNAS Y TÓTEMS',
            2.2
          );
        } else if (roomNode.type === ROOM_TYPES.TREASURE) {
          this.showAnnouncement('★ SALA DEL TESORO', 1.5);
        } else if (roomNode.type === ROOM_TYPES.SHOP) {
          this.showAnnouncement('★ MERCADER DEL OLIMPO', 1.7);
        } else if (roomNode.type === ROOM_TYPES.ALTAR) {
          this.showAnnouncement('♦ ALTAR DE RIESGO', 1.7);
        } else if (roomNode.type === ROOM_TYPES.CHALLENGE) {
          this.showAnnouncement('⚔ DESAFÍO DE SANGRE (SUPERADO)', 1.5);
        } else if (roomNode.type === ROOM_TYPES.ELITE_TRAP) {
          this.showAnnouncement('♛ CÁMARA DE ÉLITES (DESPEJADA)', 1.5);
        } else if (roomNode.type === ROOM_TYPES.MANA_ROOM) {
          const alive = roomNode.structureData ? roomNode.structureData.alive : true;
          this.showAnnouncement(
            alive ? '✦ CÁMARA DE MANÁ · ¡DESTRUYE EL CRISTAL!' : '✦ CÁMARA DE MANÁ (AGOTADA)',
            1.8
          );
        } else if (roomNode.type === ROOM_TYPES.GOLD_ROOM) {
          const alive = roomNode.structureData ? roomNode.structureData.alive : true;
          this.showAnnouncement(
            alive ? '🪙 CÁMARA DE ORO · ¡DESTRUYE LA ESTATUA!' : '🪙 CÁMARA DE ORO (SAQUEADA)',
            1.8
          );
        }
      }
    }

    this._activeTutorialSignId = null;
    this._updateTutorialUI();
  }

  // ==================== PUBLIC HOOKS, ENDGAME SCALING & JUICE ====================
  getDifficultySettings() {
    return DIFFICULTY_SETTINGS[this.save.data.difficulty] || DIFFICULTY_SETTINGS.normal;
  }

  getTormentConfig(levelOverride = null) {
    const lv = levelOverride !== null ? levelOverride : this.tormentLevel;
    return TORMENT_LEVELS[Math.max(0, Math.min(TORMENT_LEVELS.length - 1, lv))] || TORMENT_LEVELS[0];
  }

  /**
   * Unified effective combat scaling combining Difficulty + Sequential Torment I–V (Hard only) + Infinite Tower Cycle.
   */
  getCombatSettings() {
    const diff = this.getDifficultySettings();
    const effectiveTormentLv = diff.id === 'hard' ? this.tormentLevel : 0;
    const t = this.getTormentConfig(effectiveTormentLv);
    const isTower = this.runMode === RUN_MODES.TOWER;
    const floorOffset = isTower ? Math.max(0, this.towerFloor - 1) : 0;
    const cycle = isTower ? this.towerCycle : 0;

    const towerHpMult = isTower ? 1 + floorOffset * 0.065 + cycle * 0.15 : 1.0;
    const towerBossExtra = isTower ? 1 + cycle * 0.12 : 1.0;
    const towerFireMult = isTower ? 1 + Math.floor(floorOffset / 3) * 0.04 : 1.0;
    const towerBulletMult = isTower ? 1 + Math.floor(floorOffset / 3) * 0.03 : 1.0;
    const towerEssenceMult = isTower ? 1 + floorOffset * 0.12 : 1.0;

    const isTier4 = this.biomeIndex >= TIER4_BIOME_INDEX;
    const t4FireMult = isTier4 ? 1.14 : 1.0;
    const t4BulletMult = isTier4 ? 1.08 : 1.0;

    const bossHpMult = (diff.bossHpMult || 1.0) * (t.bossHpMult || 1.0) * towerBossExtra;
    const bossDamageResist = Math.min(
      0.60,
      (diff.bossDamageResist ?? 0.12) + (t.bossResistBonus || 0) + (isTower ? Math.min(0.08, cycle * 0.02) : 0)
    );
    const bossMaxHitFraction = t.level > 0 ? t.bossMaxHitFraction : (diff.bossMaxHitFraction ?? 0.16);
    const bossPhaseShieldDuration = (diff.bossPhaseShieldDuration ?? 0.65) + (t.bossPhaseShieldBonus || 0);
    const bossPhaseShieldMitigation =
      t.level > 0 ? t.bossPhaseShieldMitigation : (diff.bossPhaseShieldMitigation ?? 0.65);
    const bossCcResist = Math.min(0.65, (diff.bossCcResist || 0) + (t.bossCcResistBonus || 0));

    return {
      label: t.level > 0 ? `${diff.label} · T-${t.roman}` : diff.label,
      tormentLevel: t.level,
      enemyHpMult: diff.enemyHpMult * t.enemyHpMult * towerHpMult,
      bossHpMult,
      bossDamageResist,
      bossMaxHitFraction,
      bossPhaseShieldDuration,
      bossPhaseShieldMitigation,
      bossCcResist,
      enemyFireRateMult: Math.min(2.25, diff.enemyFireRateMult * t.enemyFireRateMult * towerFireMult * t4FireMult),
      bulletSpeedMult: Math.min(1.72, diff.bulletSpeedMult * t.bulletSpeedMult * towerBulletMult * t4BulletMult),
      essenceMult: diff.essenceMult * t.essenceBonusMult * towerEssenceMult,
      extraEnemies: (diff.extraEnemies || 0) + (t.extraEnemies || 0) + Math.min(3, cycle),
      extraTraps: (t.extraTraps || 0) + (cycle >= 1 ? 1 : 0),
      eliteWeightMult: (t.eliteWeightMult || 1.0) + cycle * 0.35 + (isTier4 ? 0.45 : 0),
      shieldDelayBonus: t.shieldDelayBonus || 0,
      bossBlessingMinRarity: t.level >= 5 || cycle >= 1 || (isTier4 && this.levelIndex >= 1) ? 'epic' : 'rare',
    };
  }

  setDifficulty(diff) {
    this.save.setDifficulty(diff);
    this.tormentLevel = this.save.getEffectiveTormentLevel();
    this.lobby?.syncDifficultyVisuals(this.save);
    this.screens.syncDifficultyUI(diff);
    this.screens.renderSanctuary();
    if (this.state === GAME_STATES.LOBBY || this.state === GAME_STATES.LOBBY_MODAL) {
      this.screens.renderLobby();
      if (this.screens.activeLobbyModal === 'difficulty') this.screens.renderDifficultyModal();
    }
  }

  setRunMode(mode) {
    if (this.save.setRunMode(mode)) {
      this.runMode = mode;
      this.screens.renderSanctuary();
      return true;
    }
    return false;
  }

  setTormentLevel(level) {
    if (this.save.setTormentLevel(level)) {
      this.tormentLevel = this.save.getEffectiveTormentLevel();
      this.lobby?.syncDifficultyVisuals(this.save);
      this.screens.renderSanctuary();
      if (this.state === GAME_STATES.LOBBY || this.state === GAME_STATES.LOBBY_MODAL) {
        this.screens.renderLobby();
        if (this.screens.activeLobbyModal === 'difficulty') this.screens.renderDifficultyModal();
      }
      return true;
    }
    return false;
  }

  toggleMute() {
    const muted = this.sound.toggleMute();
    this.save.updateSettings({ muted });
    this.screens.syncMuteUI(muted);
  }

  setLanguage(langCode) {
    const applied = setI18nLanguage(langCode);
    this.save.updateSettings({ language: applied });
    return applied;
  }

  replayBrandIntro(theme = 'dark') {
    if (!this.brandIntro) return Promise.resolve();
    if (this.settingsOverlayOpen) this.closeSettingsOverlay();
    if (this.storeOverlayOpen) this.closeStoreOverlay();
    if (this.accountOverlayOpen) this.closeAccountOverlay();
    if (this.battlePassOverlayOpen) this.closeBattlePassOverlay();
    return this.brandIntro.play(theme);
  }

  togglePause() {
    if (this.settingsOverlayOpen) {
      this.closeSettingsOverlay();
      return;
    }
    if (this.state === GAME_STATES.PLAYING) {
      this.setState(GAME_STATES.PAUSED);
    } else if (this.state === GAME_STATES.PAUSED) {
      this.setState(GAME_STATES.PLAYING);
    }
  }

  openSettingsOverlay() {
    if (this.state === GAME_STATES.PLAYING) {
      this.togglePause();
      return;
    }
    this.closeBattlePassOverlay();
    this.closeStoreOverlay();
    this.closeAccountOverlay();
    this.settingsOverlayOpen = true;
    this.screens.openSettingsOverlay();
  }

  closeSettingsOverlay() {
    if (!this.settingsOverlayOpen) return;
    this.settingsOverlayOpen = false;
    this.screens.closeSettingsOverlay();
  }

  openStoreOverlay(tab = 'featured') {
    if (!this.platform.storeSupported()) return;
    this.closeBattlePassOverlay();
    this.closeSettingsOverlay();
    this.closeAccountOverlay();
    this.storeOverlayOpen = true;
    this.screens.openStoreModal(tab);
    this.cloud.syncInbox({ silent: true }).catch(() => {});
  }

  closeStoreOverlay() {
    if (!this.storeOverlayOpen) return;
    this.storeOverlayOpen = false;
    this.screens.closeStoreModal();
  }

  openAccountOverlay() {
    this.closeBattlePassOverlay();
    this.closeSettingsOverlay();
    this.closeStoreOverlay();
    this.accountOverlayOpen = true;
    this.screens.openAccountModal();
  }

  closeAccountOverlay() {
    if (!this.accountOverlayOpen) return;
    this.accountOverlayOpen = false;
    this.screens.closeAccountModal();
  }

  async purchaseStoreProduct(productId, { onCelebrationClose = null } = {}) {
    const en = isEnglish();
    const res = await this.store.purchaseProduct(productId);
    if (!res.ok) {
      if (!res.cancelled) {
        this.sound.playTrapWarning();
      }
      this.screens.showStoreToast(
        res.error || (en ? 'Purchase could not be completed.' : 'No se pudo completar la compra.'),
        !res.cancelled
      );
      if (this.battlePassOverlayOpen) {
        this.screens.seasonUI?.showBPToast?.(
          res.error || (en ? 'Purchase could not be completed.' : 'No se pudo completar la compra.'),
          !res.cancelled
        );
      }
      return res;
    }
    this.sound.playVictory();
    const prodName = (en ? res.product?.nameEn || res.product?.name : res.product?.name) || '';
    const parts = res.summary?.grantedParts?.join(' · ') || prodName;
    this.screens.showStoreToast(
      en ? `✅ Purchased! ${parts}` : `✅ ¡Adquirido! ${parts}`,
      false
    );
    if (this.battlePassOverlayOpen) {
      this.screens.seasonUI?.showBPToast?.(
        en ? `✅ Purchased! ${parts}` : `✅ ¡Adquirido! ${parts}`,
        false
      );
      this.screens.seasonUI?.renderBattlePassModal?.();
    }
    this.screens.syncStoreBadge();
    this.refreshActivePlayerCosmetics?.(res.product?.godId || null, { syncCloud: false });
    if (this.state === GAME_STATES.LOBBY || this.state === GAME_STATES.LOBBY_MODAL) {
      this.lobby.syncPrayerStatue(this.save);
      this.screens.renderLobby();
    }
    if (this.storeOverlayOpen) this.screens.renderStoreModal();

    // Big visual Purchase Confirmation celebration modal showing every item delivered + receipt log!
    const priceNote = res.priceDisplay ? `${res.priceDisplay}` : '';
    const channelNote = res.nativePlayBilling
      ? 'Google Play'
      : res.simulated
      ? en
        ? 'Dev Simulator'
        : 'Simulador Dev'
      : en
      ? 'Pantheon Store'
      : 'Tienda del Panteón';
    this.screens.seasonUI?.openRewardClaimModal?.({
      source: 'store',
      title: prodName || (en ? 'PURCHASE CONFIRMED!' : '¡COMPRA CONFIRMADA!'),
      message: [channelNote, priceNote].filter(Boolean).join(' · '),
      reward: res.product?.reward || {},
      summary: res.summary,
      receiptId: res.receiptId || '',
      onClose: onCelebrationClose,
    });

    // If a God was unlocked directly while in the Lobby, fire sky lightning celebration!
    const gid = res.summary?.unlockedGodId;
    if (gid && (this.state === GAME_STATES.LOBBY || this.state === GAME_STATES.LOBBY_MODAL)) {
      const spot = LOBBY_GOD_SPOTS[gid];
      if (spot) {
        this.lobby.spawnSkyBolt(spot.x, spot.z, spot.boltColor || 0xffe27a, 1.45);
        this.lobby.triggerGodCelebrate(gid, 0.9);
        this.sound.playDivineForgeBolt(true);
      }
      this.showAnnouncement(t('announcements.godJoined', { name: GODS_DATA[gid]?.name?.toUpperCase() || gid }), 2.6);
    }
    return res;
  }

  async claimDailyEssenceChest() {
    const en = isEnglish();
    const res = await this.ads.showRewardedAd(AD_PLACEMENTS.DAILY_ESSENCE_CHEST, {
      title: en ? 'Daily Pantheon Chest' : 'Cofre Diario del Panteón',
      rewardText: en ? `+${DAILY_CHEST_ESSENCE} ◈ Divine Essence` : `+${DAILY_CHEST_ESSENCE} ◈ Esencia Divina`,
    });
    if (!res.rewarded) {
      this.sound.playTrapWarning();
      if (res.offline) {
        this.screens.showStoreToast(t('store.toastDailyOffline'), true);
      } else if (res.error) {
        this.screens.showStoreToast(res.error, true);
      }
      return res;
    }
    this.save.addEssence(DAILY_CHEST_ESSENCE);
    this.sound.playUpgrade();
    this.screens.showStoreToast(t('store.toastDailyClaimed', { n: DAILY_CHEST_ESSENCE }), false);
    this.screens.syncStoreBadge();
    if (this.state === GAME_STATES.LOBBY || this.state === GAME_STATES.LOBBY_MODAL) this.screens.renderLobby();
    if (this.storeOverlayOpen) this.screens.renderStoreModal();
    return res;
  }

  async executeSecondChanceRevive(useOfflineEssence = false) {
    if (this.state !== GAME_STATES.REVIVE_MODAL || this.reviveAdInFlight) return false;
    this.reviveAdInFlight = true;
    const en = isEnglish();
    try {
      if (useOfflineEssence) {
        if (!this.save.spendEssence(OFFLINE_REVIVE_ESSENCE_COST)) {
          this.sound.playTrapWarning();
          this.screens.setReviveStatus(
            en
              ? `Not enough Essence (need ${OFFLINE_REVIVE_ESSENCE_COST} ◈).`
              : `Falta Esencia (necesitas ${OFFLINE_REVIVE_ESSENCE_COST} ◈).`,
            true
          );
          return false;
        }
      } else {
        const res = await this.ads.showRewardedAd(AD_PLACEMENTS.REVIVE_RUN, {
          title: en ? 'Second Chance' : 'Segunda Oportunidad',
          rewardText: en
            ? 'Revive with 50% Health, Full Shield & Protective Shockwave'
            : 'Revive con 50% Vida, Escudo lleno y Onda Protectora',
          usedThisRun: this.reviveUsedThisRun,
        });
        if (!res.rewarded) {
          if (res.offline) {
            this.screens.setReviveStatus(
              en
                ? '📡 Offline for ads. You can use Essence or end the run.'
                : '📡 Sin conexión para anuncio. Puedes usar Esencia o terminar la incursión.',
              true
            );
          } else if (res.error) {
            this.screens.setReviveStatus(res.error, true);
          } else {
            this.screens.setReviveStatus(
              en
                ? 'Ad canceled. You can retry or end the run.'
                : 'Anuncio cancelado. Puedes reintentar o terminar la incursión.',
              false
            );
          }
          return false;
        }
      }

      // Apply glorious Second Chance revival (cleanly resets upright 3D pose, death timer & debuffs)!
      this.reviveUsedThisRun = true;
      this.reviveTimer = 0;
      this.pendingEndgameTimer = 0;
      const reviveHp = Math.min(this.player.maxHp, Math.max(3, Math.ceil(this.player.maxHp * 0.5)));
      this.player.revive(reviveHp, 2.4);

      this.setState(GAME_STATES.PLAYING);
      this.sound.playVictory();
      this.addShake(0.62);
      this.combat.explodeArea({
        x: this.player.x,
        z: this.player.z,
        radius: 6.2,
        damage: Math.round(35 * this.player.getDamageMult()),
        stunDuration: 1.5,
        knockback: 5.2,
        color: 0xffe27a,
        destroyCrates: false,
        ascendedFx: true,
        critChance: 0.2,
        critMult: 1.5,
      });
      this.spawnFloatingText(
        this.player.x,
        2.45,
        this.player.z,
        en ? '💫 SECOND CHANCE!' : '💫 ¡SEGUNDA OPORTUNIDAD!',
        'crit'
      );
      this.showAnnouncement(t('announcements.revived'), 2.4);
      return true;
    } finally {
      this.reviveAdInFlight = false;
    }
  }

  declineReviveAndFinish() {
    this.reviveUsedThisRun = true;
    this.reviveTimer = 0;
    this._finishRun(false);
  }

  async claimEndgameEssenceBonus() {
    if (this.lastRunBonusClaimed || this.lastRunEssenceEarned <= 0) return { rewarded: false };
    const en = isEnglish();
    const bonus = Math.max(15, Math.round(this.lastRunEssenceEarned * 0.5));
    const res = await this.ads.showRewardedAd(AD_PLACEMENTS.ENDGAME_ESSENCE, {
      title: en ? 'Divine Essence Bonus' : 'Bonus Divino de Esencia',
      rewardText: en ? `+${bonus} ◈ Extra Essence (+50%)` : `+${bonus} ◈ Esencia Extra (+50%)`,
    });
    if (!res.rewarded) {
      this.sound.playTrapWarning();
      this.screens.syncEndgameAdButton(res.offline ? t('common.offline') : res.error || null);
      return res;
    }
    this.lastRunBonusClaimed = true;
    this.save.addEssence(bonus);
    this.sound.playUpgrade();
    this.screens.applyEndgameBonusUI(this.lastRunEssenceEarned, bonus);
    this.screens.syncStoreBadge();
    return { rewarded: true, bonus };
  }

  async triggerExtraPrayerViaAd() {
    const st = this.save.getPrayerStatueState();
    if (!st.unlocked || !this.lobbyPrayerUsed) return null;
    const en = isEnglish();
    const res = await this.ads.showRewardedAd(AD_PLACEMENTS.EXTRA_PRAYER, {
      title: en ? 'Extra Olympus Prayer' : 'Plegaria Extra del Olimpo',
      rewardText: en
        ? 'Summon 1 additional random weapon before entering the portal'
        : 'Invoca 1 arma aleatoria adicional antes de entrar al portal',
    });
    if (!res.rewarded) {
      this.sound.playTrapWarning();
      this.screens.renderPrayerModal(res.offline ? t('common.offline') : res.error || null);
      return null;
    }
    this.lobbyPrayerUsed = false;
    return this.triggerPrayerStatueCast();
  }

  addShake(amount) {
    this.shakeIntensity = Math.min(1.15, this.shakeIntensity + amount);
  }

  addZoomPunch(deltaHeight) {
    this.zoomOffset = Math.max(-4.2, Math.min(2.0, this.zoomOffset + deltaHeight));
  }

  triggerHitStop(duration = 0.025) {
    if (this.hitStopCooldown > 0) return;
    this.hitStopTimer = Math.min(0.06, Math.max(this.hitStopTimer, duration));
    this.hitStopCooldown = 0.14;
  }

  triggerDamageVignette() {
    this.hud.triggerDamageVignette();
  }

  triggerShieldBreakFlash() {
    this.hud.triggerShieldBreakFlash();
  }

  triggerAbilityFlash() {
    this.hud.triggerAbilityFlash();
  }

  showAnnouncement(text, duration = 2.0) {
    this.hud.showAnnouncement(text, duration);
  }

  spawnFloatingText(x, y, z, text, kind = 'dmg') {
    this.hud.spawnFloatingText(x, y, z, text, kind);
  }

  getFloorDepth() {
    return this.runMode === RUN_MODES.TOWER
      ? Math.max(0, this.towerFloor - 1)
      : this.biomeIndex * LEVELS_PER_BIOME + this.levelIndex;
  }

  addRunGold(amount) {
    const mult = this.player?.hasBlessing('midas_favor') ? 1.45 : 1.0;
    const gained = Math.max(0, Math.round(amount * mult));
    this.runGold += gained;
    if (gained > 0 && !this.isTutorialRun) {
      this.save.recordBattlePassProgress('goldCollected', gained);
    }
    return gained;
  }

  getEffectiveShopCost(baseCost) {
    return this.player?.hasBlessing('midas_favor') ? Math.max(1, Math.round(baseCost * 0.8)) : baseCost;
  }

  /**
   * End-of-level Blessing Altars appear on 1-2, 1-3, 2-2, 2-3, 3-2, AND upon finishing Tier 4 miniboss levels 4-1 & 4-2!
   */
  shouldSpawnEndOfLevelBlessingAltar() {
    if (this.biomeIndex === TIER4_BIOME_INDEX) {
      return this.levelIndex < LEVELS_PER_BIOME - 1;
    }
    return this.levelIndex === 1 || (this.levelIndex === 2 && this.biomeIndex < TOTAL_BIOMES - 1);
  }

  /**
   * Direct instant weapon acquisition (zero modal interruption):
   * - If either hand slot is empty, equips directly into that empty hand and activates it.
   * - If both hands are occupied, swaps directly with the active hand and drops the replaced weapon on the floor.
   */
  acquireWeaponDirect(weapon, opts = {}) {
    if (!weapon) return null;
    const arena = this.getActiveArena();
    const { dropX = this.player.x, dropZ = this.player.z, groundRef = null } = opts;
    const res = this.player.equipWeaponDirect(weapon);
    if (groundRef) {
      arena.removeGroundWeapon(groundRef);
    }
    if (res.discarded) {
      arena.spawnGroundWeapon(res.discarded, dropX, dropZ);
    }
    const rInfo = RARITY_INFO[weapon.rarity] || RARITY_INFO.common;
    this.sound.playWeaponSwap();
    this.combat.spawnShockwave(this.player.x, this.player.z, 2.2, rInfo.hex, 0.32);
    this.combat.spawnParticles(this.player.x, 1.0, this.player.z, rInfo.hex, 12, 5.2, 1.0);
    if (res.action === 'equipped_empty') {
      this.spawnFloatingText(
        this.player.x,
        2.3,
        this.player.z,
        `+ ${weapon.name} (Mano ${res.slot + 1})`,
        'crit'
      );
    } else if (res.discarded) {
      this.spawnFloatingText(
        this.player.x,
        2.3,
        this.player.z,
        `${weapon.name} ⇄ ${res.discarded.name}`,
        'gold'
      );
    }
    if (this.state !== GAME_STATES.LOBBY) {
      this.setState(GAME_STATES.PLAYING);
      this.recordWeaponInRun(weapon, { showFeedback: true });
    }
    return res;
  }

  /**
   * Drops a newly spawned/awarded weapon safely onto a walkable floor tile right toward the player,
   * so the compact bottom summary card appears immediately regardless of which side a chest/altar was opened from!
   */
  dropWeaponOnFloor(weapon, originX = this.player.x, originZ = this.player.z, dropTowardPlayer = true) {
    if (!weapon) return null;
    const candidates = [];
    if (dropTowardPlayer) {
      const dx = this.player.x - originX;
      const dz = this.player.z - originZ;
      const d = Math.hypot(dx, dz);
      if (d > 0.25) {
        const nx = dx / d;
        const nz = dz / d;
        const step = Math.min(1.05, d * 0.65);
        candidates.push({ x: originX + nx * step, z: originZ + nz * step });
      }
      candidates.push({ x: this.player.x, z: this.player.z });
    }
    candidates.push(
      { x: originX, z: originZ + 1.15 },
      { x: originX, z: originZ - 1.15 },
      { x: originX + 1.15, z: originZ },
      { x: originX - 1.15, z: originZ },
      { x: originX, z: originZ },
      { x: this.player.x, z: this.player.z }
    );
    let dropX = this.player.x;
    let dropZ = this.player.z;
    for (const c of candidates) {
      const probe = { x: c.x, z: c.z };
      this.dungeon.resolveEntityCollision(probe, 0.55);
      if (dist2D(c.x, c.z, probe.x, probe.z) <= 0.35) {
        dropX = probe.x;
        dropZ = probe.z;
        break;
      }
    }
    const gw = this.dungeon.spawnGroundWeapon(weapon, dropX, dropZ);
    const rInfo = RARITY_INFO[weapon.rarity] || RARITY_INFO.common;
    this.combat.spawnShockwave(dropX, dropZ, 2.0, rInfo.hex, 0.32);
    this.combat.spawnParticles(dropX, 0.9, dropZ, rInfo.hex, 12, 4.8, 1.0);
    this.spawnFloatingText(dropX, 2.05, dropZ, `✦ ${weapon.name}`, 'gold');
    this.setState(GAME_STATES.PLAYING);
    return gw;
  }

  /**
   * Computes permanent Sanctuary Divine Essence (◈) strictly at run end
   * based on enemies defeated, combat/portal rooms cleared, blood challenges & elite chambers conquered,
   * bosses slain, and victory/tower progression, multiplied by Difficulty, Torment, Tower & Blessings.
   */
  calculateEssenceBreakdown(victory) {
    const isTower = this.runMode === RUN_MODES.TOWER;
    const enemiesPts = this.enemiesSlain * 2;
    const combatPts = this.combatRoomsCleared * 12;
    const challengePts = this.challengeRoomsCleared * 28;
    const elitePts = this.eliteRoomsCleared * 24;
    const bossPts = this.bossesDefeated * 75;
    const modeBonusLabel = isTower
      ? `Torre Infinita (Piso ${this.towerFloor})`
      : victory
      ? 'Bono de Victoria'
      : '';
    const modeBonusPts = isTower ? this.towerFloor * 15 : victory ? 120 : 0;
    const tier4BonusPts = victory && this.tier4Victory ? 250 : 0;

    const baseSubtotal =
      enemiesPts + combatPts + challengePts + elitePts + bossPts + modeBonusPts + tier4BonusPts;
    const combatMult = this.getCombatSettings().essenceMult;
    const siphonMult = this.player && this.player.hasBlessing('soul_siphon') ? 1.25 : 1.0;
    const totalMult = combatMult * siphonMult;
    const totalEssence = Math.round(baseSubtotal * totalMult);

    return {
      enemiesSlain: this.enemiesSlain,
      enemiesPts,
      combatRoomsCleared: this.combatRoomsCleared,
      combatPts,
      challengeRoomsCleared: this.challengeRoomsCleared,
      challengePts,
      eliteRoomsCleared: this.eliteRoomsCleared,
      elitePts,
      bossesDefeated: this.bossesDefeated,
      bossPts,
      modeBonusLabel,
      modeBonusPts,
      tier4BonusPts,
      baseSubtotal,
      totalMult,
      totalEssence,
    };
  }

  onEnemyKilled(enemy) {
    this.enemiesSlain += 1;

    // Rapid Kill Streak Combo feedback!
    this.comboCount += 1;
    this.comboTimer = 3.2;
    if (this.comboCount >= 3) {
      this.sound.playComboTick(this.comboCount);
      this.hud.pulseComboBadge(this.comboCount);
    }

    this.combat.spawnParticles(enemy.x, 0.9, enemy.z, enemy.def.color, 12, 6, 1.15);
    this.combat.spawnShockwave(enemy.x, enemy.z, 1.4, enemy.def.accent, 0.24);

    // Blessing: Eco de Brasas (pyro_demise) — enemies explode on death and ignite survivors!
    if (this.player.hasBlessing('pyro_demise')) {
      this.triggerHitStop(0.024);
      this.combat.explodeArea({
        x: enemy.x,
        z: enemy.z,
        radius: 2.6,
        damage: Math.round(38 * this.player.getDamageMult()),
        knockback: 2.2,
        color: 0xff7b3b,
        destroyCrates: false,
        applyBurnDuration: 3.5,
        critChance: 0.1 + this.player.getCritBonus(),
        critMult: 1.5,
      });
      this.sound.playExplosion(false);
    }

    // Blessing: Marea Arcana (mana_surge) — +14 mana & -0.5s ability CD on kill
    if (this.player.hasBlessing('mana_surge')) {
      this.player.addMana(14);
      this.player.abilityCooldown = Math.max(0, this.player.abilityCooldown - 0.5);
    }

    // Blessing: Sifón de Almas (soul_siphon) — heal +1 HP (or +1 Shield) every 6 kills
    if (this.player.hasBlessing('soul_siphon')) {
      this.player.blessingKillCounter += 1;
      if (this.player.blessingKillCounter >= 6) {
        this.player.blessingKillCounter = 0;
        if (this.player.hp < this.player.maxHp) {
          this.player.healHp(1);
          this.sound.playHeal();
          this.spawnFloatingText(this.player.x, 2.25, this.player.z, '+1 ♥ SIFÓN', 'heal');
        } else if (this.player.shield < this.player.maxShield) {
          this.player.healShield(1);
          this.sound.playShieldRegen();
          this.spawnFloatingText(this.player.x, 2.25, this.player.z, '+1 🛡 SIFÓN', 'shield');
        }
      }
    }

    // Tighter Economy Drops (ZERO mid-run Essence drops — Essence is awarded at run end!):
    // Normal enemies: 0–4 Run Coins (🪙) & 0–4 Mana (✦) independently
    // Elite / Large enemies: 0–7 Run Coins (🪙) & 0–7 Mana (✦) independently
    const maxDrop = enemy.def.isElite ? 7 : 4;
    const manaDrop = randInt(0, maxDrop);
    const goldDrop = randInt(0, maxDrop);
    if (manaDrop > 0) {
      this.combat.spawnPickup(enemy.x, enemy.z, 'mana', manaDrop);
    }
    if (goldDrop > 0) {
      this.combat.spawnPickup(enemy.x, enemy.z, 'gold', goldDrop);
    }

    // Occasional health orb drop if player is hurt
    if (this.player.hp < this.player.maxHp && Math.random() < 0.14) {
      this.combat.spawnPickup(enemy.x, enemy.z, 'hp', 1);
    }
  }

  onBossDefeated(boss) {
    this.bossesDefeated += 1;
    this.roomsCleared += 1;

    // Clear enemy bullets so player can't die after winning
    const active = this.combat.projectilePool.active;
    for (let i = active.length - 1; i >= 0; i--) {
      if (!active[i].fromPlayer) this.combat.projectilePool.releaseAt(i);
    }

    // Brief dramatic slow-motion + explosion burst
    this.slowMoTimer = 1.25;
    this.addShake(0.95);
    this.addZoomPunch(-3.5);
    this.sound.playBossDefeat();
    this.combat.spawnShockwave(boss.x, boss.z, 8.5, boss.def.accentHex, 0.7);
    this.combat.spawnParticles(boss.x, 1.5, boss.z, boss.def.primaryHex, 34, 9.5, 1.6);

    // Boss Guaranteed Jackpot: 80–120 Mana (split across 6 orbs) + 25–45 Run Coins (split across 5 coins) + 2 HP
    const totalBossMana = randInt(80, 120);
    const manaOrbCount = 6;
    const baseManaPerOrb = Math.floor(totalBossMana / manaOrbCount);
    let manaRem = totalBossMana - baseManaPerOrb * manaOrbCount;
    for (let i = 0; i < manaOrbCount; i++) {
      const val = baseManaPerOrb + (manaRem > 0 ? 1 : 0);
      if (manaRem > 0) manaRem -= 1;
      this.combat.spawnPickup(boss.x, boss.z, 'mana', val);
    }

    const totalBossGold = randInt(25, 45);
    const goldOrbCount = 5;
    const baseGoldPerOrb = Math.floor(totalBossGold / goldOrbCount);
    let goldRem = totalBossGold - baseGoldPerOrb * goldOrbCount;
    for (let i = 0; i < goldOrbCount; i++) {
      const val = baseGoldPerOrb + (goldRem > 0 ? 1 : 0);
      if (goldRem > 0) goldRem -= 1;
      this.combat.spawnPickup(boss.x, boss.z, 'gold', val);
    }

    this.combat.spawnPickup(boss.x, boss.z, 'hp', 2);

    this.enemyManager.clearAll();
    this.dungeon.unlockClearRewards();

    // ALWAYS spawn an Ornate Boss Chest guaranteeing a Weapon; spawn Blessing Altar ONLY on scheduled levels (1-3, 2-3, and Tier 4 4-1 & 4-2)!
    const bx = Math.max(-7, Math.min(7, boss.x));
    const bz = Math.max(-4, Math.min(4, boss.z));
    const blessRarity = this.getCombatSettings().bossBlessingMinRarity;
    const spawnAltar = this.shouldSpawnEndOfLevelBlessingAltar();
    const isTier4Miniboss =
      this.biomeIndex === TIER4_BIOME_INDEX && this.levelIndex < LEVELS_PER_BIOME - 1;
    this.dungeon.spawnChest(bx, bz + 1.8, true);
    if (spawnAltar && !this.dungeon.blessingAltar) {
      this.dungeon.spawnBlessingAltar(-3.8, -2.2, blessRarity, false, isTier4Miniboss);
    }

    if (this.runMode === RUN_MODES.TOWER) {
      if (boss.def.isBloomFinalBoss) {
        const bRes = this.save.markBloomTier4Cleared();
        if (bRes.newlyUnlockedPetalia) this.newlyUnlockedPetalia = true;
      } else if (boss.def.isTier4FinalBoss) {
        const t4Res = this.save.markTier4Cleared();
        if (t4Res.newlyUnlockedAlchemion) this.newlyUnlockedAlchemion = true;
      }
      this.showAnnouncement(
        boss.def.isBloomFinalBoss && this.newlyUnlockedPetalia
          ? `🌸👑 ¡${boss.def.name} DERROTADO! · ¡PETALIA LISTA PARA DESPERTAR EN EL JARDÍN!`
          : boss.def.isTier4FinalBoss && this.newlyUnlockedAlchemion
          ? `👑 ¡${boss.def.name} DERROTADO! · ¡ALCHEMION LISTO PARA DESPERTAR EN EL SALÓN!`
          : `¡${boss.def.name} DERROTADO! · PORTAL AL PISO ${this.towerFloor + 1}`,
        2.8
      );
      this.sound.setMusicMode('explore', { biomeId: getBiome(this.biomeIndex)?.id });
    } else if (this.biomeIndex === TIER4_BIOME_INDEX) {
      const curT4 = getBiome(this.biomeIndex);
      const isBloom = curT4?.id === 'celestial_bloom';
      if (this.levelIndex < LEVELS_PER_BIOME - 1) {
        const ico = isBloom ? '🌸' : '⚗️';
        this.showAnnouncement(
          spawnAltar
            ? `${ico} ¡${boss.def.name} DERROTADO! · ALTAR DE BENDICIÓN Y PORTAL A 4-${this.levelIndex + 2}`
            : `${ico} ¡${boss.def.name} DERROTADO! · PORTAL A 4-${this.levelIndex + 2}`,
          3.0
        );
        this.sound.setMusicMode('explore', { biomeId: curT4?.id });
      } else if (boss.def.isBloomFinalBoss || isBloom) {
        // Tier 4 Final Boss (4-3 CABALLERO DE LA FLOR MARCHITA) defeated -> SUPREME VICTORY + PETALIA AWAKENING UNLOCKED!
        this.tier4Victory = true;
        const bRes = this.save.markBloomTier4Cleared();
        if (bRes.newlyUnlockedPetalia) this.newlyUnlockedPetalia = true;
        const currentDiff = this.save.data.difficulty || 'normal';
        const ambrosiaChance = getTier4AmbrosiaDropChance(currentDiff, this.tormentLevel || 0);
        const luckyAmbrosia = ambrosiaChance > 0 && Math.random() < ambrosiaChance;
        if (luckyAmbrosia) {
          this.pendingAmbrosiaChamber = true;
          this.dungeon.spawnPortal('victory');
          this.sound.setMusicMode('explore', { biomeId: curT4?.id });
          this.showAnnouncement(
            isEnglish()
              ? '✦ A SECRET AMBROSIA RIFT OPENS IN THE PORTAL! CROSS IT!'
              : '✦ ¡UNA FISURA SECRETA DE AMBROSÍA SE ABRE EN EL PORTAL! ¡CRÚZALO!',
            4.2
          );
        } else {
          this.showAnnouncement(
            bRes.newlyUnlockedPetalia
              ? '🌸👑 ¡EL CABALLERO DE LA FLOR MARCHITA HA CAÍDO! · ¡PETALIA LISTA EN EL JARDÍN!'
              : '🌸👑 ¡VICTORIA SUPREMA DE LA FLOR CELESTIAL!',
            3.2
          );
          this.pendingVictory = true;
          this.pendingEndgameTimer = 2.6;
        }
      } else {
        // Tier 4 Final Boss (4-3 PRISMA-ALCHEMOS) defeated -> SUPREME VICTORY + ALCHEMION AWAKENING UNLOCKED!
        this.tier4Victory = true;
        const t4Res = this.save.markTier4Cleared();
        if (t4Res.newlyUnlockedAlchemion) this.newlyUnlockedAlchemion = true;
        const currentDiff = this.save.data.difficulty || 'normal';
        const ambrosiaChance = getTier4AmbrosiaDropChance(currentDiff, this.tormentLevel || 0);
        const luckyAmbrosia = ambrosiaChance > 0 && Math.random() < ambrosiaChance;
        if (luckyAmbrosia) {
          this.pendingAmbrosiaChamber = true;
          this.dungeon.spawnPortal('victory');
          this.sound.setMusicMode('explore', { biomeId: curT4?.id });
          this.showAnnouncement(
            isEnglish()
              ? '✦ A SECRET AMBROSIA RIFT OPENS IN THE PORTAL! CROSS IT!'
              : '✦ ¡UNA FISURA SECRETA DE AMBROSÍA SE ABRE EN EL PORTAL! ¡CRÚZALO!',
            4.2
          );
        } else {
          this.showAnnouncement(
            t4Res.newlyUnlockedAlchemion
              ? '👑 ¡EL CRISOL FRACTURADO HA CAÍDO! · ¡ALCHEMION LISTO PARA DESPERTAR!'
              : '👑 ¡VICTORIA SUPREMA DEL CRISOL FRACTURADO!',
            3.1
          );
          this.pendingVictory = true;
          this.pendingEndgameTimer = 2.6;
        }
      }
    } else if (this.biomeIndex >= TOTAL_BIOMES - 1) {
      // Campaign 3-3 Final Titan defeated: record difficulty clear, island unlocks, sequential Torment & Tier 4 check!
      const currentDiff = this.save.data.difficulty || 'normal';
      const progRes = this.save.markCampaignDifficultyCleared(currentDiff);
      if (progRes.newlyUnlockedTier4) this.newlyUnlockedTier4 = true;
      if (progRes.newlyUnlockedGallery) this.newlyUnlockedGallery = true;
      if (progRes.newlyUnlockedPetGarden) this.newlyUnlockedPetGarden = true;
      const torRes = this.save.unlockNextTormentIfEligible(currentDiff, this.tormentLevel);
      if (torRes.unlocked) this.newlyUnlockedTorment = torRes.newLevel;

      const en = isEnglish();
      const tUnlockedRoman = torRes.unlocked ? (TORMENT_LEVELS[torRes.newLevel]?.roman || `${torRes.newLevel}`) : '';
      const torNote = torRes.unlocked
        ? en
          ? ` · 🔥 TORMENT ${tUnlockedRoman} UNLOCKED!`
          : ` · 🔥 ¡TORMENTO ${tUnlockedRoman} DESBLOQUEADO!`
        : '';
      const islandNote = progRes.newlyUnlockedPetGarden
        ? en
          ? ' · 🐾 PET GARDEN UNLOCKED!'
          : ' · 🐾 ¡JARDÍN DE MASCOTAS DESBLOQUEADO!'
        : progRes.newlyUnlockedGallery
        ? en
          ? ' · 🎯 SHOOTING GALLERY UNLOCKED!'
          : ' · 🎯 ¡GALERÍA DE TIRO DESBLOQUEADA!'
        : '';

      const hasCrucible = this.save.isCrucibleTier4Unlocked();
      const hasBloom = this.save.isBloomTier4Unlocked();
      if (hasCrucible || hasBloom) {
        // When both Tier 4 realms are unlocked, randomly manifest ONE Tier 4 realm (50% Crucible / 50% Celestial Bloom) alongside Victory!
        let spawnCrucible = hasCrucible;
        let spawnBloom = hasBloom;
        if (hasCrucible && hasBloom) {
          const rollBloom = Math.random() < 0.5;
          spawnCrucible = !rollBloom;
          spawnBloom = rollBloom;
        }
        this.dungeon.spawnDualEndPortals({ crucible: spawnCrucible, bloom: spawnBloom });
        this.sound.setMusicMode('explore', { biomeId: getBiome(this.biomeIndex)?.id });
        this.showAnnouncement(
          progRes.newlyUnlockedTier4
            ? `⚗️ ¡BIOMA TIER 4 DESBLOQUEADO! ELIGE: VICTORIA O CRISOL${islandNote}${torNote}`
            : spawnBloom
            ? `🌸 ¡DOS PORTALES ABIERTOS! VICTORIA O ISLAS DE LA FLOR CELESTIAL${islandNote}${torNote}`
            : `⚗️ ¡DOS PORTALES ABIERTOS! VICTORIA O CRISOL TIER 4${islandNote}${torNote}`,
          3.6
        );
      } else {
        const missingDiff = currentDiff === 'normal' ? 'DIFÍCIL' : 'NORMAL';
        this.showAnnouncement(
          torRes.unlocked
            ? `🔥 ¡TORMENTO ${tUnlockedRoman} DESBLOQUEADO!${islandNote} · ¡TODOS LOS TITANES HAN CAÍDO!`
            : `¡TODOS LOS TITANES HAN CAÍDO!${islandNote} · VENCE ${missingDiff} PARA TIER 4`,
          3.2
        );
        this.pendingVictory = true;
        this.pendingEndgameTimer = 2.4;
      }
    } else {
      this.showAnnouncement(
        spawnAltar
          ? `¡${boss.def.name} DERROTADO! · COFRE Y BENDICIÓN`
          : `¡${boss.def.name} DERROTADO! · COFRE DE JEFE`,
        2.6
      );
      this.sound.setMusicMode('explore', { biomeId: getBiome(this.biomeIndex)?.id });
    }
  }

  _finishRun(victory) {
    const isTower = this.runMode === RUN_MODES.TOWER;
    const locB = locBiome(getBiome(this.biomeIndex));
    const biomeName = isTower
      ? `${isEnglish() ? 'Floor' : 'Piso'} ${this.towerFloor} · ${locB.shortName}`
      : `${locB.name} (${this.biomeIndex + 1}-${this.levelIndex + 1})`;
    const essenceBreakdown = this.calculateEssenceBreakdown(victory);
    const totalEssence = essenceBreakdown.totalEssence;
    this.lastRunEssenceEarned = totalEssence;
    this.lastRunBonusClaimed = false;

    // Run Coins (🪙) are strictly temporary per run and wiped upon victory or defeat!
    this.runGold = 0;

    const rec = this.save.recordRun({
      victory,
      bossesDefeated: this.bossesDefeated,
      enemiesSlain: this.enemiesSlain,
      essenceEarned: totalEssence,
      runMode: this.runMode,
      towerFloor: isTower ? this.towerFloor : 0,
      tormentLevel: this.tormentLevel,
    });
    // Record Battle Pass Season I mission progress cleanly at end of every real incursion
    if (!this.isTutorialRun) {
      this.save.recordBattlePassProgress('runsCompleted', 1);
      if (this.enemiesSlain > 0) this.save.recordBattlePassProgress('enemiesSlain', this.enemiesSlain);
      if (this.bossesDefeated > 0) this.save.recordBattlePassProgress('bossesDefeated', this.bossesDefeated);
      if (this.roomsCleared > 0) this.save.recordBattlePassProgress('roomsCleared', this.roomsCleared);
      if (victory && this.tier4Victory) this.save.recordBattlePassProgress('tier4Victories', 1);
      if (victory && (this.save.data.difficulty || 'normal') === 'hard') {
        this.save.recordBattlePassProgress('hardVictories', 1);
      }
      if (isTower && this.towerFloor > 0) {
        this.save.recordBattlePassProgress('bestTowerFloor', this.towerFloor, { mode: 'max' });
      }
    }
    const newlyReadyGods = this.save.getNewlyMetGodTasks(this.runStartGodTasks);

    if (victory || (isTower && rec.newTowerRecord)) this.sound.playVictory();
    else this.sound.playDefeat();
    this.sound.setMusicMode('sanctuary');

    const wasTrialRun = Boolean(this.activeRunIsTrial);
    const trialGodId = this.activeRunTrialGodId;
    this.activeRunIsTrial = false;
    this.activeRunTrialGodId = null;

    this.screens.showEndgame({
      victory,
      wasTrialRun,
      trialGodId,
      tier4Victory: Boolean(victory && this.tier4Victory),
      enteredTier4: Boolean(this.enteredTier4),
      earnedAmbrosia: this.earnedAmbrosiaInRun || 0,
      newlyUnlockedTier4: Boolean(this.newlyUnlockedTier4),
      newlyUnlockedAlchemion: Boolean(this.newlyUnlockedAlchemion),
      newlyUnlockedPetalia: Boolean(this.newlyUnlockedPetalia),
      newlyUnlockedGallery: Boolean(this.newlyUnlockedGallery),
      newlyUnlockedPetGarden: Boolean(this.newlyUnlockedPetGarden),
      newlyUnlockedTorment: this.newlyUnlockedTorment || 0,
      newlyReadyGods,
      runMode: this.runMode,
      towerFloor: this.towerFloor,
      newTowerRecord: rec.newTowerRecord,
      tormentLevel: this.tormentLevel,
      blessingsCount: this.player.blessings.length,
      godName: this.player.godConfig.name,
      biomeReached: biomeName,
      roomsCleared: this.roomsCleared,
      enemiesSlain: this.enemiesSlain,
      bossesDefeated: this.bossesDefeated,
      durationSec: this.runTime,
      essenceEarned: totalEssence,
      essenceBreakdown,
    });
  }

  _grantTrialRuneFromChest(chest, accompanied = false) {
    const total = this.save.addTrialRunes(1);
    const en = isEnglish();
    this.combat.spawnShockwave(chest.x, chest.z, 3.2, 0x38d9f5, 0.52);
    this.combat.spawnParticles(chest.x, 1.25, chest.z, 0x38d9f5, 22, 6.8, 1.35);
    this.combat.spawnParticles(chest.x, 1.35, chest.z, 0xffe066, 14, 5.8, 1.15);
    this.sound.playUpgrade();
    this.spawnFloatingText(
      chest.x,
      2.55,
      chest.z,
      en ? '🎟️ +1 TRIAL RUNE!' : '🎟️ ¡+1 RUNA DE PRUEBA!',
      'crit'
    );
    this.showAnnouncement(
      en
        ? accompanied
          ? `🎟️ BONUS TREASURE! +1 DIVINE TRIAL RUNE (Total: ${total})`
          : `🎟️ RARE FIND! +1 DIVINE TRIAL RUNE (Total: ${total})`
        : accompanied
        ? `🎟️ ¡TESORO BONUS! +1 RUNA DE PRUEBA DIVINA (Total: ${total})`
        : `🎟️ ¡HALLAZGO MÍTICO! +1 RUNA DE PRUEBA DIVINA (Total: ${total})`,
      3.0
    );
  }

  // ==================== CHEST LOOT (RANDOM NORMAL CHESTS vs GUARANTEED BOSS WEAPON) ====================
  _openChest(chest) {
    chest.opened = true;
    if (chest.mesh.userData.lid) chest.mesh.userData.lid.rotation.x = -1.1;
    if (chest.mesh.userData.glow) chest.mesh.userData.glow.visible = false;
    if (!this.isTutorialRun) {
      this.save.recordBattlePassProgress('chestsOpened', 1);
    }

    this.sound.playChestOpen();
    this.combat.spawnShockwave(chest.x, chest.z, 2.2, chest.isBossChest ? 0xff9f1c : 0xffd15c, 0.35);
    this.combat.spawnParticles(chest.x, 1.0, chest.z, 0xffd15c, 14, 5.5, 1.1);

    const equippedIds = this.player.weapons.filter(Boolean).map((w) => w.id);

    // Boss Chest: 100% GUARANTEES a higher-tier weapon + 5% rare bonus chance for an accompanying Divine Trial Rune!
    if (chest.isBossChest) {
      const weapon = rollChestWeapon(Math.min(2, this.biomeIndex + 1), equippedIds, this.save);
      this.dropWeaponOnFloor(weapon, chest.x, chest.z, true);
      if (Math.random() < TRIAL_RUNE_CONFIG.BOSS_CHEST_BONUS_CHANCE) {
        this._grantTrialRuneFromChest(chest, true);
      } else {
        this.showAnnouncement(`✦ ¡ARMA DE JEFE EN EL SUELO: ${weapon.name.toUpperCase()}!`, 2.0);
      }
      return;
    }

    // Normal Chest: 1% standalone Divine Trial Rune OR 99% normal reward (+2% unconditional accompanied Trial Rune = 3% total!)
    if (Math.random() < TRIAL_RUNE_CONFIG.NORMAL_CHEST_SOLO_CHANCE) {
      this._grantTrialRuneFromChest(chest, false);
      return;
    }

    // Normal Chest: random roll between Mana/Gold burst, Health Potion, Mana Potion, or Weapon!
    const roll = Math.random();
    if (roll < 0.30) {
      // 30% Weapon — always drops right toward the player first so the player can inspect & decide with [E]!
      const weapon = rollChestWeapon(this.biomeIndex, equippedIds, this.save);
      this.dropWeaponOnFloor(weapon, chest.x, chest.z, true);
    } else if (roll < 0.56) {
      // 26% Health Potion dropped on floor
      this.dungeon.spawnGroundPotion('hp', chest.x, chest.z + 1.15);
      this.spawnFloatingText(chest.x, 2.0, chest.z, '¡Poción de Vida!', 'heal');
    } else if (roll < 0.80) {
      // 24% Mana Potion dropped on floor
      this.dungeon.spawnGroundPotion('mana', chest.x, chest.z + 1.15);
      this.spawnFloatingText(chest.x, 2.0, chest.z, '¡Poción de Maná!', 'mana');
    } else {
      // 20% Mana & Run Gold orb fountain (zero mid-run Essence drops!)
      for (let i = 0; i < 4; i++) this.combat.spawnPickup(chest.x, chest.z, 'mana', randInt(5, 9));
      for (let i = 0; i < 3; i++) this.combat.spawnPickup(chest.x, chest.z, 'gold', randInt(5, 8));
      this.spawnFloatingText(chest.x, 2.0, chest.z, '¡Tesoro Arcano!', 'gold');
    }

    // Accompanied Trial Rune bonus roll (0.02 / 0.99 => exact 2.00% unconditional accompanied + 1.00% solo = 3.00% total)
    const accompaniedOdds =
      TRIAL_RUNE_CONFIG.NORMAL_CHEST_ACCOMPANIED_CHANCE /
      Math.max(0.01, 1 - TRIAL_RUNE_CONFIG.NORMAL_CHEST_SOLO_CHANCE);
    if (Math.random() < accompaniedOdds) {
      this._grantTrialRuneFromChest(chest, true);
    }
  }

  // ==================== INTERACTABLES (CHESTS, SHOP, ALTARS, POTIONS, GROUND WEAPONS, SHRINE, PORTAL) ====================
  _findNearestInteractable() {
    const p = this.player;
    const rad = PLAYER_CONFIG.INTERACT_RADIUS;
    const en = isEnglish();

    // 1) Openable Chests
    for (const ch of this.dungeon.chests) {
      if (ch.unlocked && !ch.opened && dist2D(p.x, p.z, ch.x, ch.z) <= rad) {
        return {
          type: 'chest',
          target: ch,
          label: ch.isBossChest
            ? en
              ? 'Open Boss Chest (Weapon)'
              : 'Abrir Cofre de Jefe (Arma)'
            : en
            ? 'Open Chest'
            : 'Abrir Cofre',
        };
      }
    }

    // 1b) Merchant Shop Pedestals (Mercader del Olimpo)
    let bestShop = null;
    let bestShopDist = rad + 0.25;
    for (const sp of this.dungeon.shopPedestals) {
      if (sp.item.sold) continue;
      const d = dist2D(p.x, p.z, sp.x, sp.z);
      if (d <= bestShopDist) {
        bestShopDist = d;
        bestShop = sp;
      }
    }
    if (bestShop) {
      const effCost = this.getEffectiveShopCost(bestShop.item.cost);
      const hasDiscount = effCost < bestShop.item.cost;
      const canBuy = this.runGold >= effCost;
      const discountTag = hasDiscount ? ' -20%' : '';
      const itemName =
        bestShop.item.kind === 'weapon' && bestShop.item.weapon
          ? locWeapon(bestShop.item.weapon).name
          : bestShop.item.kind === 'hp'
          ? en
            ? 'Health Potion (+2 ♥)'
            : bestShop.item.name
          : bestShop.item.kind === 'mana'
          ? en
            ? 'Mana Potion (+90 ✦)'
            : bestShop.item.name
          : bestShop.item.name;
      const previewWeapon =
        bestShop.item.kind === 'weapon' && bestShop.item.weapon
          ? {
              weapon: bestShop.item.weapon,
              source: 'shop',
              cost: effCost,
              canBuy,
            }
          : null;
      return {
        type: 'shop_item',
        target: bestShop,
        label: canBuy
          ? en
            ? `Buy: ${itemName} (🪙 ${effCost}${discountTag})`
            : `Comprar: ${itemName} (🪙 ${effCost}${discountTag})`
          : en
          ? `${itemName} (Need 🪙 ${effCost}${discountTag})`
          : `${itemName} (Falta 🪙 ${effCost}${discountTag})`,
        previewWeapon,
      };
    }

    // 1c) Divine Blessing Altar (Altar de Bendiciones)
    if (this.dungeon.blessingAltar && !this.dungeon.blessingAltar.used) {
      const ba = this.dungeon.blessingAltar;
      if (dist2D(p.x, p.z, ba.x, ba.z) <= rad + 0.3) {
        const tierLabel =
          ba.minRarity === 'epic'
            ? en
              ? 'Epic+'
              : 'Épica+'
            : ba.minRarity
            ? en
              ? 'Rare+'
              : 'Rara+'
            : '';
        const altarLabel = ba.preferImmunity
          ? en
            ? `Crucible Altar (${tierLabel ? `${tierLabel} · ` : ''}Immunity)`
            : `Altar del Crisol (${tierLabel ? `${tierLabel} · ` : ''}Inmunidad)`
          : tierLabel
          ? en
            ? `Blessing Altar (${tierLabel})`
            : `Altar de Bendiciones (${tierLabel})`
          : en
          ? 'Blessing Altar (Choose 1 of 3)'
          : 'Altar de Bendiciones (Elegir 1 de 3)';
        return {
          type: 'blessing_altar',
          target: ba,
          label: altarLabel,
        };
      }
    }

    // 1d) Risk Altar (Altar de Riesgo)
    if (this.dungeon.riskAltar && !this.dungeon.riskAltar.used) {
      const ra = this.dungeon.riskAltar;
      if (dist2D(p.x, p.z, ra.x, ra.z) <= rad + 0.4) {
        return {
          type: 'risk_altar',
          target: ra,
          label: en ? 'Consult Risk Altar' : 'Consultar Altar de Riesgo',
        };
      }
    }

    // 2) Collectible Ground Potions
    let bestPotion = null;
    let bestPotionDist = rad;
    for (const gp of this.dungeon.groundPotions) {
      const d = dist2D(p.x, p.z, gp.x, gp.z);
      if (d <= bestPotionDist) {
        bestPotionDist = d;
        bestPotion = gp;
      }
    }
    if (bestPotion) {
      const label =
        bestPotion.kind === 'hp'
          ? en
            ? 'Drink Health Potion (+2 ♥)'
            : 'Beber Poción de Vida (+2 ♥)'
          : en
          ? 'Drink Mana Potion (+85 ✦)'
          : 'Beber Poción de Maná (+85 ✦)';
      return { type: 'ground_potion', target: bestPotion, label };
    }

    // 3) Dropped Ground Weapons (shows compact bottom summary card; [E] equips into empty hand OR swaps with active hand!)
    let bestGround = null;
    let bestGroundDist = rad + 0.45;
    for (const gw of this.dungeon.groundWeapons) {
      const d = dist2D(p.x, p.z, gw.x, gw.z);
      if (d <= bestGroundDist) {
        bestGroundDist = d;
        bestGround = gw;
      }
    }
    if (bestGround) {
      const w = locWeapon(bestGround.weapon);
      const emptySlot = !p.weapons[0] ? 0 : !p.weapons[1] ? 1 : -1;
      const heldRaw = p.getActiveWeapon();
      const held = heldRaw ? locWeapon(heldRaw) : null;
      return {
        type: 'ground_weapon',
        target: bestGround,
        label:
          emptySlot !== -1
            ? en
              ? `Pick up: ${w.name} (Hand ${emptySlot + 1})`
              : `Tomar: ${w.name} (Mano ${emptySlot + 1})`
            : en
            ? `Swap: ${w.name} (⇄ ${held ? held.name : 'In hand'})`
            : `Cambiar: ${w.name} (⇄ ${held ? held.name : 'En mano'})`,
        previewWeapon: { weapon: bestGround.weapon, source: 'ground' },
      };
    }

    // 4) Healing Fountain
    if (this.dungeon.healShrine && !this.dungeon.healShrine.used) {
      const hs = this.dungeon.healShrine;
      if (dist2D(p.x, p.z, hs.x, hs.z) <= rad) {
        return {
          type: 'shrine',
          target: hs,
          label: en ? 'Sacred Fountain (+2 ♥ · +80 ✦)' : 'Fuente Sagrada (+2 ♥ · +80 ✦)',
        };
      }
    }

    // 5a) Secret Tier 4 Crucible Rift Portal
    if (this.dungeon.tier4Portal && this.dungeon.tier4Portal.active) {
      const t4p = this.dungeon.tier4Portal;
      if (dist2D(p.x, p.z, t4p.x, t4p.z) <= rad + 0.4) {
        return {
          type: 'tier4_portal',
          target: t4p,
          label: en
            ? '⚗️ Crucible Rift — Tier 4 Biome (Extreme Risk!)'
            : '⚗️ Grieta del Crisol — Bioma Tier 4 (¡Riesgo Extremo!)',
        };
      }
    }

    // 5a-2) Secret Tier 4 Celestial Bloom Floral Portal (unlocked by owning all 4 base pets!)
    if (this.dungeon.bloomTier4Portal && this.dungeon.bloomTier4Portal.active) {
      const b4p = this.dungeon.bloomTier4Portal;
      if (dist2D(p.x, p.z, b4p.x, b4p.z) <= rad + 0.4) {
        return {
          type: 'bloom_tier4_portal',
          target: b4p,
          label: en
            ? '🌸 Isles of the Celestial Bloom — Tier 4 Biome!'
            : '🌸 Islas de la Flor Celestial — Bioma Tier 4',
        };
      }
    }

    // 5b) Level Advance / Victory / Tutorial Graduation Portal
    if (this.dungeon.portal && this.dungeon.portal.active) {
      const pt = this.dungeon.portal;
      if (dist2D(p.x, p.z, pt.x, pt.z) <= rad + 0.4) {
        if (pt.kind === 'tutorial_finish') {
          return {
            type: 'tutorial_finish_portal',
            target: pt,
            label: en
              ? '🎓 Graduation Portal — Complete Tutorial & Return to Hall'
              : '🎓 Portal de Graduación — Completar Tutorial y Volver al Salón',
          };
        }
        if (pt.kind === 'victory') {
          return {
            type: 'victory_portal',
            target: pt,
            label: en ? '✨ Ascension Portal — Exit with Victory' : '✨ Portal de Ascensión — Salir con Victoria',
          };
        }
        if (this.runMode === RUN_MODES.TOWER) {
          const nextFloor = this.towerFloor + 1;
          const towerStrata = this.save.isTier4Unlocked() ? 4 : TOTAL_BIOMES;
          const nextCycle = Math.floor((nextFloor - 1) / (LEVELS_PER_BIOME * towerStrata));
          const cycleHint = nextCycle > this.towerCycle ? (en ? ` · Cycle ${nextCycle + 1}` : ` · Ciclo ${nextCycle + 1}`) : '';
          return {
            type: 'portal',
            target: pt,
            label: en ? `Ascend to Floor ${nextFloor}${cycleHint}` : `Subir al Piso ${nextFloor}${cycleHint}`,
          };
        }
        const isNextBiome = this.levelIndex >= LEVELS_PER_BIOME - 1;
        const nextBiomeName = isNextBiome ? locBiome(getBiome(this.biomeIndex + 1)).shortName : '';
        return {
          type: 'portal',
          target: pt,
          label: isNextBiome
            ? en
              ? `Portal to ${nextBiomeName} (${this.biomeIndex + 2}-1)`
              : `Portal a ${nextBiomeName} (${this.biomeIndex + 2}-1)`
            : en
            ? `Portal to Level ${this.biomeIndex + 1}-${this.levelIndex + 2}`
            : `Portal al Nivel ${this.biomeIndex + 1}-${this.levelIndex + 2}`,
        };
      }
    }

    return null;
  }

  _handleInteract(interactable) {
    if (!interactable || this.portalTransition) return;
    if (interactable.type === 'chest') {
      this._openChest(interactable.target);
    } else if (interactable.type === 'shop_item') {
      this._purchaseShopItem(interactable.target);
    } else if (interactable.type === 'blessing_altar') {
      const ba = interactable.target;
      this.sound.playUpgrade();
      const tierTag = ba.minRarity === 'epic' ? 'ÉPICA+' : ba.minRarity ? 'RARA+' : '';
      const title = ba.preferImmunity
        ? `ALTAR DEL CRISOL · ${tierTag ? `${tierTag} · ` : ''}INMUNIDAD GARANTIZADA`
        : tierTag
        ? `ALTAR DE BENDICIONES · ${tierTag}`
        : 'ALTAR DE BENDICIONES';
      this.openBlessingSelection(
        title,
        ba.minRarity || null,
        () => this.dungeon.markBlessingAltarUsed(),
        { preferImmunity: Boolean(ba.preferImmunity) }
      );
    } else if (interactable.type === 'risk_altar') {
      this.sound.playUiClick();
      this.screens.openAltarModal();
    } else if (interactable.type === 'ground_potion') {
      const gp = interactable.target;
      if (gp.kind === 'hp') {
        if (this.player.hp >= this.player.maxHp) {
          this.spawnFloatingText(this.player.x, 2.0, this.player.z, 'Vida al máximo', 'info');
          return;
        }
        const gained = this.player.healHp(2);
        this.dungeon.removeGroundPotion(gp);
        this.sound.playHeal();
        this.combat.spawnShockwave(this.player.x, this.player.z, 2.0, 0xff4d6d, 0.3);
        this.spawnFloatingText(this.player.x, 2.2, this.player.z, `+${gained} VIDA ♥`, 'heal');
      } else {
        if (this.player.mana >= this.player.maxMana) {
          this.spawnFloatingText(this.player.x, 2.0, this.player.z, 'Maná al máximo', 'info');
          return;
        }
        const before = this.player.mana;
        this.player.addMana(85);
        const gained = Math.round(this.player.mana - before);
        this.dungeon.removeGroundPotion(gp);
        this.sound.playHeal();
        this.combat.spawnShockwave(this.player.x, this.player.z, 2.0, 0x9d6bff, 0.3);
        this.spawnFloatingText(this.player.x, 2.2, this.player.z, `+${gained} MANÁ ✦`, 'mana');
      }
    } else if (interactable.type === 'ground_weapon') {
      const gw = interactable.target;
      this.acquireWeaponDirect(gw.weapon, { dropX: gw.x, dropZ: gw.z, groundRef: gw });
    } else if (interactable.type === 'shrine') {
      const hs = interactable.target;
      hs.used = true;
      hs.orb.visible = false;
      this.player.healHp(2);
      this.player.shield = this.player.maxShield;
      this.player.addMana(80);
      this.sound.playHeal();
      this.combat.spawnShockwave(hs.x, hs.z, 3.2, 0x42f59b, 0.45);
      this.spawnFloatingText(this.player.x, 2.2, this.player.z, '+2 VIDA · +80 ✦', 'heal');
    } else if (interactable.type === 'tutorial_finish_portal') {
      const pt = interactable.target || this.dungeon.portal;
      const en = isEnglish();
      const isFirstClear = !this.save.isTutorialCompleted();
      this._beginPortalTransition({
        origin: 'dungeon',
        variant: 'tutorial',
        portalPos: pt ? { x: pt.x, z: pt.z } : { x: this.player.x, z: this.player.z },
        destBiomeId: 'olympus',
        showRealmCard: true,
        hasExitPhase: false,
        eyebrow: en ? '✨ TRAINING COMPLETE ✨' : '✨ ENTRENAMIENTO COMPLETADO ✨',
        title: en ? 'READY FOR THE PANTHEON!' : '¡LISTO PARA EL PANTEÓN!',
        subtitle: isFirstClear
          ? en
            ? `+${TUTORIAL_COMPLETION_ESSENCE} ◈ Bonus Essence · Returning to Great Hall`
            : `+${TUTORIAL_COMPLETION_ESSENCE} ◈ Esencia Bonus · Volviendo al Gran Salón`
          : en
          ? 'Returning to the Pantheon Great Hall'
          : 'Volviendo al Gran Salón del Panteón',
        onMidpoint: () => {
          this._completeTutorialAndReturnToLobby();
        },
      });
    } else if (interactable.type === 'victory_portal') {
      const pt = interactable.target || this.dungeon.portal;
      const en = isEnglish();
      if (this.pendingAmbrosiaChamber) {
        this.pendingAmbrosiaChamber = false;
        this._beginPortalTransition({
          origin: 'dungeon',
          variant: 'tier4',
          portalPos: pt ? { x: pt.x, z: pt.z } : { x: this.player.x, z: this.player.z },
          destBiomeId: null,
          showRealmCard: true,
          hasExitPhase: false,
          eyebrow: en ? '✦ SECRET SANCTUARY ✦' : '✦ SANTUARIO SECRETO ✦',
          title: en ? 'CHAMBER OF AMBROSIA' : 'CÁMARA DE LA AMBROSÍA',
          subtitle: en
            ? 'An ancient obsidian corridor awaits in the abyss...'
            : 'Un antiguo pasillo de obsidiana aguarda en la oscuridad...',
          onMidpoint: () => {
            this.enterAmbrosiaChamber({ testMode: false });
          },
        });
      } else {
        this._beginPortalTransition({
          origin: 'dungeon',
          variant: 'victory',
          portalPos: pt ? { x: pt.x, z: pt.z } : { x: this.player.x, z: this.player.z },
          destBiomeId: null,
          showRealmCard: true,
          hasExitPhase: false,
          eyebrow: en ? '✨ DIVINE ASCENSION ✨' : '✨ ASCENSIÓN DIVINA ✨',
          title: en ? 'GOLDEN VICTORY PORTAL' : 'PORTAL DE VICTORIA',
          subtitle: en ? 'The Pantheon remembers your triumph' : 'El Panteón inmortaliza tu hazaña',
          onMidpoint: () => {
            this._finishRun(true);
          },
        });
      }
    } else if (interactable.type === 'tier4_portal') {
      const t4p = interactable.target || this.dungeon.tier4Portal;
      const en = isEnglish();
      const t4Biome = setTier4Biome('unstable_crucible');
      const locT4 = locBiome(t4Biome);
      this._beginPortalTransition({
        origin: 'dungeon',
        variant: 'tier4',
        portalPos: t4p ? { x: t4p.x, z: t4p.z } : { x: this.player.x, z: this.player.z },
        destBiomeId: t4Biome.id,
        showRealmCard: true,
        eyebrow: en ? 'SECRET REALM · TIER 4' : 'REINO SECRETO · TIER 4',
        title: locT4.name.toUpperCase(),
        subtitle: en ? 'Level 4-1 · Extreme Alchemical Risk' : 'Nivel 4-1 · Riesgo Alquímico Extremo',
        onMidpoint: () => {
          this.enteredTier4 = true;
          this.player.healHp(2);
          this.player.shield = this.player.maxShield;
          this.player.addMana(Math.round(this.player.maxMana * 0.5));
          this._startFloor(TIER4_BIOME_INDEX, 0, false);
        },
      });
    } else if (interactable.type === 'bloom_tier4_portal') {
      const b4p = interactable.target || this.dungeon.bloomTier4Portal;
      const en = isEnglish();
      const b4Biome = setTier4Biome('celestial_bloom');
      const locB4 = locBiome(b4Biome);
      this._beginPortalTransition({
        origin: 'dungeon',
        variant: 'bloom_tier4',
        portalPos: b4p ? { x: b4p.x, z: b4p.z } : { x: this.player.x, z: this.player.z },
        destBiomeId: b4Biome.id,
        showRealmCard: true,
        eyebrow: en ? 'SECRET REALM · TIER 4' : 'REINO SECRETO · TIER 4',
        title: locB4.name.toUpperCase(),
        subtitle: en ? 'Level 4-1 · Floating Sanctuary of Petals' : 'Nivel 4-1 · Santuario Flotante de Pétalos',
        onMidpoint: () => {
          this.enteredTier4 = true;
          this.player.healHp(2);
          this.player.shield = this.player.maxShield;
          this.player.addMana(Math.round(this.player.maxMana * 0.5));
          this._startFloor(TIER4_BIOME_INDEX, 0, false);
        },
      });
    } else if (interactable.type === 'portal') {
      const pt = interactable.target || this.dungeon.portal;
      const en = isEnglish();
      const wasBossRoom = Boolean(this.dungeon.isBossRoom);

      if (this.runMode === RUN_MODES.TOWER) {
        const nextFloor = this.towerFloor + 1;
        const towerStrata = this.save.isTier4Unlocked() ? 4 : TOTAL_BIOMES;
        const totalCycleFloors = LEVELS_PER_BIOME * towerStrata;
        const nextCycle = Math.floor((nextFloor - 1) / totalCycleFloors);
        if (nextCycle > this.towerCycle) {
          // Pre-roll new Tower cycle biomes before opening the Runic Tunnel so its theme matches!
          this.runBiomeIds = rollRunBiomes({
            crucibleUnlocked: this.save.isCrucibleTier4Unlocked(),
            bloomUnlocked: this.save.isBloomTier4Unlocked(),
          });
        }
        const withinCycle = (nextFloor - 1) % totalCycleFloors;
        const nextBiomeIdx = Math.floor(withinCycle / LEVELS_PER_BIOME);
        const nextLevelIdx = withinCycle % LEVELS_PER_BIOME;
        const destBiome = getBiome(nextBiomeIdx);
        const locDest = locBiome(destBiome);
        const isBiomeSwitch = nextBiomeIdx !== this.biomeIndex || nextLevelIdx === 0;
        const cycleLabel = nextCycle > 0 ? (en ? ` · Cycle ${nextCycle + 1}` : ` · Ciclo ${nextCycle + 1}`) : '';

        this._beginPortalTransition({
          origin: 'dungeon',
          variant: 'tower',
          portalPos: pt ? { x: pt.x, z: pt.z } : { x: this.player.x, z: this.player.z },
          destBiomeId: destBiome.id,
          showRealmCard: isBiomeSwitch,
          eyebrow: en ? `INFINITE TOWER · FLOOR ${nextFloor}${cycleLabel}` : `TORRE INFINITA · PISO ${nextFloor}${cycleLabel}`,
          title: locDest.name.toUpperCase(),
          subtitle: en ? `${locDest.shortName} · Floor ${nextFloor}` : `${locDest.shortName} · Piso ${nextFloor}`,
          floorBadge: en ? `FLOOR ${nextFloor}` : `PISO ${nextFloor}`,
          onMidpoint: () => {
            this.player.shield = this.player.maxShield;
            this.player.addMana(Math.round(this.player.maxMana * 0.25));
            if (wasBossRoom) this.player.healHp(1);
            this.towerFloor = nextFloor;
            this.towerCycle = nextCycle;
            this._startFloor(nextBiomeIdx, nextLevelIdx, false);
          },
        });
      } else if (this.levelIndex < LEVELS_PER_BIOME - 1) {
        const nextLevelIdx = this.levelIndex + 1;
        const curBiome = getBiome(this.biomeIndex);
        this._beginPortalTransition({
          origin: 'dungeon',
          variant:
            curBiome.id === 'celestial_bloom'
              ? 'bloom_tier4'
              : curBiome.id === 'unstable_crucible'
              ? 'tier4'
              : 'default',
          portalPos: pt ? { x: pt.x, z: pt.z } : { x: this.player.x, z: this.player.z },
          destBiomeId: curBiome.id,
          showRealmCard: false,
          floorBadge: `${this.biomeIndex + 1}-${nextLevelIdx + 1}`,
          onMidpoint: () => {
            this.player.shield = this.player.maxShield;
            this.player.addMana(Math.round(this.player.maxMana * 0.25));
            this._startFloor(this.biomeIndex, nextLevelIdx, false);
          },
        });
      } else if (this.biomeIndex < TOTAL_BIOMES - 1) {
        const nextBiomeIdx = this.biomeIndex + 1;
        const destBiome = getBiome(nextBiomeIdx);
        const locDest = locBiome(destBiome);
        const romanTier = nextBiomeIdx === 1 ? 'II' : nextBiomeIdx === 2 ? 'III' : 'IV';
        this._beginPortalTransition({
          origin: 'dungeon',
          variant: 'default',
          portalPos: pt ? { x: pt.x, z: pt.z } : { x: this.player.x, z: this.player.z },
          destBiomeId: destBiome.id,
          showRealmCard: true,
          eyebrow: en ? `REALM ${romanTier} · NEW BIOME` : `BIOMA ${romanTier} · NUEVO REINO`,
          title: locDest.name.toUpperCase(),
          subtitle: en ? `Level ${nextBiomeIdx + 1}-1` : `Nivel ${nextBiomeIdx + 1}-1`,
          onMidpoint: () => {
            this.player.shield = this.player.maxShield;
            this.player.addMana(Math.round(this.player.maxMana * 0.25));
            this._startFloor(nextBiomeIdx, 0, false);
          },
        });
      }
    }
  }

  // ==================== MERCADER DEL OLIMPO, BENDICIONES, ALTAR DE RIESGO Y DESAFÍO DE SANGRE ====================
  _purchaseShopItem(pedestal) {
    if (!pedestal || pedestal.item.sold) return false;
    const item = pedestal.item;
    const effCost = this.getEffectiveShopCost(item.cost);
    if (this.runGold < effCost) {
      this.sound.playUiClick();
      this.spawnFloatingText(pedestal.x, 2.1, pedestal.z, `Necesitas 🪙 ${effCost}`, 'dmg');
      return false;
    }

    this.runGold = Math.max(0, this.runGold - effCost);
    this.dungeon.markShopPedestalSold(pedestal);
    this.sound.playChestOpen();
    this.combat.spawnShockwave(pedestal.x, pedestal.z, 2.2, 0xf4c85a, 0.35);
    this.combat.spawnParticles(pedestal.x, 1.3, pedestal.z, 0xf4c85a, 14, 5.5, 1.1);

    if (item.kind === 'heal') {
      this.player.healHp(2);
      this.player.shield = this.player.maxShield;
      this.player.addMana(40);
      this.sound.playHeal();
      this.spawnFloatingText(this.player.x, 2.2, this.player.z, '+2 ♥ · ESCUDO LLENO', 'heal');
    } else if (item.kind === 'weapon' && item.weapon) {
      this.dropWeaponOnFloor({ ...item.weapon }, pedestal.x, pedestal.z, true);
    } else if (item.kind === 'blessing_single' && item.blessing) {
      // Single displayed blessing is claimed directly — NO 1-of-3 picker modal!
      if (this.player.hasBlessing(item.blessing.id)) {
        this.player.healHp(1);
        this.player.addMana(40);
        this.sound.playHeal();
        this.spawnFloatingText(this.player.x, 2.2, this.player.z, '+1 ♥ · +40 ✦', 'heal');
      } else {
        this.claimBlessing(item.blessing, null);
      }
    } else if (item.kind === 'mana_flask') {
      this.player.addMana(95);
      this.sound.playHeal();
      this.combat.spawnShockwave(this.player.x, this.player.z, 2.4, 0xa57bff, 0.35);
      this.spawnFloatingText(this.player.x, 2.2, this.player.z, '+95 MANÁ ✦', 'mana');
    } else if (item.kind === 'mystery_chest') {
      const roll = Math.random();
      if (roll < 0.36) {
        const equippedIds = this.player.weapons.filter(Boolean).map((w) => w.id);
        const weapon = rollChestWeapon(Math.min(2, this.biomeIndex + 1), equippedIds, this.save);
        this.dropWeaponOnFloor(weapon, pedestal.x, pedestal.z, true);
      } else if (roll < 0.68) {
        this.dungeon.spawnGroundPotion('hp', pedestal.x - 0.85, pedestal.z + 1.25);
        this.dungeon.spawnGroundPotion('mana', pedestal.x + 0.85, pedestal.z + 1.25);
        this.spawnFloatingText(pedestal.x, 2.2, pedestal.z, '¡POCIONES DOBLES!', 'heal');
      } else {
        const goldGift = 18 + this.biomeIndex * 6;
        this.addRunGold(goldGift);
        this.player.addMana(55);
        this.sound.playUpgrade();
        this.spawnFloatingText(pedestal.x, 2.2, pedestal.z, `+${goldGift} 🪙 · +55 ✦`, 'gold');
      }
    } else if (item.kind === 'blessing') {
      this.openBlessingSelection('MERCADER DEL OLIMPO · BENDICIÓN', null, null);
    }
    return true;
  }

  openBlessingSelection(title = 'ALTAR DE BENDICIONES', minRarity = null, onClaimed = null, opts = {}) {
    const choices = rollBlessingChoices(this.player.blessingIds, 3, minRarity, opts);
    if (choices.length === 0) {
      // Safety fallback if the player somehow owns all 22 blessings in a single run
      this.player.healHp(1);
      this.player.shield = this.player.maxShield;
      this.addRunGold(25);
      if (onClaimed) onClaimed();
      this.sound.playHeal();
      this.showAnnouncement('¡TODAS LAS BENDICIONES ACTIVAS! +1 ♥ · +25 🪙', 2.2);
      this.setState(GAME_STATES.PLAYING);
      return;
    }
    this.screens.openBlessingModal(title, choices, onClaimed);
  }

  claimBlessing(blessingDef, onClaimed = null) {
    if (!blessingDef) return;
    this.player.addBlessing(blessingDef, this);
    this.hud._syncBlessings(this.player.blessings);
    if (onClaimed) onClaimed();
    this.sound.playUpgrade();
    this.combat.spawnShockwave(this.player.x, this.player.z, 3.0, 0x63e6be, 0.45);
    this.combat.spawnParticles(this.player.x, 1.2, this.player.z, 0xffe066, 16, 6.2, 1.15);
    this.spawnFloatingText(this.player.x, 2.35, this.player.z, `${blessingDef.icon} ${blessingDef.name}`, 'heal');
    this.showAnnouncement(`✦ BENDICIÓN: ${blessingDef.name.toUpperCase()}`, 1.8);
    this.setState(GAME_STATES.PLAYING);
  }

  /**
   * Altar de Riesgo — Pacto de Sangre (-1 ♥ VIDA MÁXIMA PERMANENTE para toda la run):
   * 32% Bendición Rara+ | 28% Arma Épica/Legendaria | 18% +35 🪙 y Maná | 22% NADA (sin recompensa!)
   */
  executeAltarBloodPact(forcedRoll = null) {
    const altar = this.dungeon.riskAltar;
    if (!altar || altar.used || this.player.maxHp <= 1) return null;

    // Permanent Max HP sacrifice for the entire run (6 -> 5 -> 4... cannot be healed back!)
    this.player.maxHp = Math.max(1, this.player.maxHp - 1);
    this.player.hp = Math.max(1, Math.min(this.player.maxHp, this.player.hp - 1));
    this.sound.playLifeDamage();
    this.triggerDamageVignette();
    this.addShake(0.45);
    this.combat.spawnParticles(this.player.x, 1.0, this.player.z, 0xff4d6d, 16, 5.8, 1.15);
    this.spawnFloatingText(this.player.x, 2.25, this.player.z, '-1 ♥ VIDA MÁX. PERMANENTE', 'player-dmg');

    this.dungeon.markRiskAltarUsed();

    const r = forcedRoll !== null ? forcedRoll : Math.random();
    if (r < 0.32) {
      this.combat.spawnShockwave(altar.x, altar.z, 3.4, 0x63e6be, 0.45);
      this.openBlessingSelection('PACTO DE SANGRE · BENDICIÓN RARA+', 'rare', null);
      return 'blessing';
    }
    if (r < 0.60) {
      const equippedIds = this.player.weapons.filter(Boolean).map((w) => w.id);
      const weapon = rollChestWeapon(2, equippedIds, this.save);
      this.combat.spawnShockwave(altar.x, altar.z, 3.4, 0xff9f1c, 0.45);
      this.sound.playChestOpen();
      this.dropWeaponOnFloor(weapon, altar.x, altar.z, true);
      this.showAnnouncement(`¡PACTO ACEPTADO! · ARMA EN EL SUELO: ${weapon.name.toUpperCase()}`, 2.2);
      return 'weapon';
    }
    if (r < 0.78) {
      this.addRunGold(35);
      for (let i = 0; i < 5; i++) this.combat.spawnPickup(altar.x, altar.z + 1.5, 'mana', 10);
      this.combat.spawnShockwave(altar.x, altar.z, 3.4, 0xffd15c, 0.45);
      this.sound.playChestOpen();
      this.spawnFloatingText(altar.x, 2.3, altar.z, '+35 🪙 · MANÁ', 'gold');
      this.showAnnouncement('¡OFRENDA ACEPTADA! +35 🪙 Y LLUVIA DE MANÁ', 2.2);
      this.setState(GAME_STATES.PLAYING);
      return 'gold';
    }

    // 22% chance: NOTHING! The altar consumes the permanent Max HP in silence.
    this.combat.spawnShockwave(altar.x, altar.z, 3.0, 0x5c3a6e, 0.45);
    this.combat.spawnParticles(altar.x, 1.4, altar.z, 0x4a325c, 18, 4.5, 1.15);
    this.sound.playTrapWarning();
    this.spawnFloatingText(altar.x, 2.35, altar.z, 'SIN RECOMPENSA', 'dmg');
    this.showAnnouncement('EL ALTAR DEVORA TU CORAZÓN EN SILENCIO · NO RECIBES NADA', 2.6);
    this.setState(GAME_STATES.PLAYING);
    return 'nothing';
  }

  /**
   * Standalone Blood Challenge Room ("Sala del Desafío de Sangre") — Final Wave Victory Judgment:
   * Increments challengeRoomsCleared for end-of-run Essence, grants bonus Run Coins scaled by waves cleared,
   * then rolls 42% Weapon | 36% Blessing | 22% NOTHING!
   */
  _resolveBloodChallengeVictory(forcedRoll = null) {
    this.roomsCleared += 1;
    this.challengeRoomsCleared += 1;
    const waveBonus = Math.max(0, this.roomTotalWaves - 2);
    const bonusGold = randInt(10, 18) + waveBonus * 5;
    this.addRunGold(bonusGold);
    this.dungeon.unlockClearRewards();
    this.dungeon.dimChallengeSeal();
    if (this.dungeon.roomNode) {
      this.dungeon.roomNode.challengeData = {
        wave: this.roomTotalWaves,
        totalWaves: this.roomTotalWaves,
        resolved: true,
      };
    }
    this.sound.setMusicMode('explore', { biomeId: getBiome(this.biomeIndex)?.id });

    const r = forcedRoll !== null ? forcedRoll : Math.random();
    if (r < 0.42) {
      const equippedIds = this.player.weapons.filter(Boolean).map((w) => w.id);
      const weapon = rollChestWeapon(2, equippedIds, this.save);
      this.sound.playChestOpen();
      this.combat.spawnShockwave(0, 0, 4.2, 0xff9f1c, 0.5);
      this.dropWeaponOnFloor(weapon, 0, 0, false);
      this.showAnnouncement(`⚔ ¡DESAFÍO SUPERADO! +${bonusGold} 🪙 · ARMA EN EL SUELO`, 2.4);
      return 'weapon';
    }
    if (r < 0.78) {
      this.sound.playChestOpen();
      this.combat.spawnShockwave(0, 0, 4.2, 0x63e6be, 0.5);
      this.dungeon.spawnBlessingAltar(0, 0, 'rare', false);
      this.showAnnouncement(`⚔ ¡DESAFÍO SUPERADO! +${bonusGold} 🪙 · ALTAR DE BENDICIONES`, 2.5);
      return 'blessing';
    }

    // 22% chance: NOTHING! The blood arena grants no chest, weapon, or blessing.
    this.combat.spawnShockwave(0, 0, 3.8, 0x5c3a6e, 0.48);
    this.combat.spawnParticles(0, 1.2, 0, 0x4a325c, 18, 4.8, 1.15);
    this.sound.playTrapWarning();
    this.spawnFloatingText(0, 2.35, 0, 'LA ARENA NO CONCEDE PREMIO', 'dmg');
    this.showAnnouncement('⚔ ¡SOBREVIVISTE... PERO LA ARENA NO CONCEDE RECOMPENSA!', 2.7);
    return 'nothing';
  }

  /**
   * Cámara de Élites (`ELITE_TRAP`) — Victory Reward Judgment:
   * High-intensity room with 100% Elite enemies + dense traps.
   * Rolls 1 of 5 possible rewards: 20% Vida | 24% Arma | 20% Monedas | 20% Maná | 16% Nada.
   */
  _resolveEliteChamberVictory(forcedRoll = null) {
    this.roomsCleared += 1;
    this.eliteRoomsCleared += 1;
    this.dungeon.unlockClearRewards();
    this.dungeon.dimChallengeSeal();
    if (this.dungeon.roomNode) {
      this.dungeon.roomNode.eliteTrapData = {
        wave: this.roomTotalWaves,
        totalWaves: this.roomTotalWaves,
        resolved: true,
      };
    }
    this.sound.setMusicMode('explore', { biomeId: getBiome(this.biomeIndex)?.id });

    const r = forcedRoll !== null ? forcedRoll : Math.random();
    if (r < 0.20) {
      // 20% Vida: ground Health Potion (+2 ♥) + 2 HP orbs
      this.dungeon.spawnGroundPotion('hp', 0, 0);
      this.combat.spawnPickup(-1.1, 0.7, 'hp', 1);
      this.combat.spawnPickup(1.1, 0.7, 'hp', 1);
      this.sound.playChestOpen();
      this.combat.spawnShockwave(0, 0, 4.0, 0xff5a7d, 0.5);
      this.combat.spawnParticles(0, 1.1, 0, 0xff5a7d, 18, 5.5, 1.2);
      this.showAnnouncement('♛ ¡CÁMARA DE ÉLITES SUPERADA! · RECOMPENSA: VIDA ♥', 2.4);
      return 'hp';
    }
    if (r < 0.44) {
      // 24% Arma: high-tier weapon dropped onto floor so player inspects before equipping!
      const equippedIds = this.player.weapons.filter(Boolean).map((w) => w.id);
      const weapon = rollChestWeapon(Math.min(2, this.biomeIndex + 1), equippedIds, this.save);
      this.sound.playChestOpen();
      this.combat.spawnShockwave(0, 0, 4.2, 0xff9f1c, 0.5);
      this.dropWeaponOnFloor(weapon, 0, 0, false);
      this.showAnnouncement(`♛ ¡CÁMARA DE ÉLITES SUPERADA! · ARMA EN EL SUELO`, 2.4);
      return 'weapon';
    }
    if (r < 0.64) {
      // 20% Monedas: 22–42 Run Coins burst
      const totalGold = randInt(22, 42);
      const orbCount = 6;
      const base = Math.floor(totalGold / orbCount);
      let rem = totalGold - base * orbCount;
      for (let i = 0; i < orbCount; i++) {
        const val = base + (rem > 0 ? 1 : 0);
        if (rem > 0) rem -= 1;
        this.combat.spawnPickup(0, 0, 'gold', val);
      }
      this.sound.playChestOpen();
      this.combat.spawnShockwave(0, 0, 4.2, 0xffd15c, 0.5);
      this.combat.spawnParticles(0, 1.1, 0, 0xffd15c, 18, 5.5, 1.2);
      this.showAnnouncement(`♛ ¡CÁMARA DE ÉLITES SUPERADA! · +${totalGold} MONEDAS 🪙`, 2.4);
      return 'gold';
    }
    if (r < 0.84) {
      // 20% Maná: 70–130 Mana orbs burst
      const totalMana = randInt(70, 130);
      const orbCount = 6;
      const base = Math.floor(totalMana / orbCount);
      let rem = totalMana - base * orbCount;
      for (let i = 0; i < orbCount; i++) {
        const val = base + (rem > 0 ? 1 : 0);
        if (rem > 0) rem -= 1;
        this.combat.spawnPickup(0, 0, 'mana', val);
      }
      this.sound.playChestOpen();
      this.combat.spawnShockwave(0, 0, 4.2, 0xa57bff, 0.5);
      this.combat.spawnParticles(0, 1.1, 0, 0xa57bff, 18, 5.5, 1.2);
      this.showAnnouncement(`♛ ¡CÁMARA DE ÉLITES SUPERADA! · +${totalMana} MANÁ ✦`, 2.4);
      return 'mana';
    }

    // 16% Nada: no reward granted
    this.combat.spawnShockwave(0, 0, 3.8, 0x5c3a6e, 0.48);
    this.combat.spawnParticles(0, 1.2, 0, 0x4a325c, 18, 4.8, 1.15);
    this.sound.playTrapWarning();
    this.spawnFloatingText(0, 2.35, 0, 'LA CÁMARA NO CONCEDE PREMIO', 'dmg');
    this.showAnnouncement('♛ ¡SOBREVIVISTE... PERO LA CÁMARA NO CONCEDE RECOMPENSA!', 2.7);
    return 'nothing';
  }

  /**
   * Queues the next wave inside a multi-wave COMBAT, PORTAL, CHALLENGE or ELITE_TRAP room:
   * Pre-picks distinct spawn positions away from the player & previous wave, emitting clear floor telegraphs.
   */
  _queueNextRoomWave(rType, combatCfg) {
    const nextWave = this.roomWave + 1;
    const isChallenge = rType === ROOM_TYPES.CHALLENGE;
    const isEliteRoom = rType === ROOM_TYPES.ELITE_TRAP;
    const nextCount = isEliteRoom
      ? this.enemyManager.computeEliteChamberWaveCount(this.biomeIndex, nextWave, combatCfg, this.prevWaveEnemyCount)
      : isChallenge
      ? this.enemyManager.computeChallengeWaveCount(this.biomeIndex, nextWave, combatCfg, this.prevWaveEnemyCount)
      : this.enemyManager.computeRoomWaveCount(
          this.biomeIndex,
          this.levelIndex,
          combatCfg,
          nextWave,
          this.roomTotalWaves,
          this.prevWaveEnemyCount
        );

    this.pendingWavePoints = this.enemyManager.selectWaveSpawnPoints(
      this.dungeon,
      nextCount,
      this.player,
      this.prevWaveSpawnKeys
    );
    this.roomWaveDelay = 0.95;

    // Emit crisp floor telegraph rings right where the incoming wave will materialize!
    const ringCol = isEliteRoom ? 0xffaa2b : isChallenge ? 0xff3b5c : 0xffb740;
    for (const pt of this.pendingWavePoints) {
      this.combat.spawnShockwave(pt.x, pt.z, 1.35, ringCol, 0.9);
    }
    this.sound.playTrapWarning();

    const isFinal = nextWave >= this.roomTotalWaves;
    const prefix = isEliteRoom ? '♛ ÉLITES' : isChallenge ? '⚔ DESAFÍO' : '⚔ OLEADA';
    this.showAnnouncement(
      isFinal
        ? `${prefix} ${this.roomWave} / ${this.roomTotalWaves} SUPERADA · ¡OLEADA FINAL EN CAMINO!`
        : `${prefix} ${this.roomWave} / ${this.roomTotalWaves} SUPERADA · ¡REFUERZOS EN CAMINO!`,
      1.5
    );
  }

  /**
   * Executes the queued wave once the brief telegraph timer ends:
   * 1) Randomly deploys 1–2 destructible traps (65% chance) safely away from player
   * 2) Materializes the new wave's enemies at fresh positions with arrival VFX
   */
  _spawnQueuedRoomWave(rType, combatCfg) {
    this.roomWave += 1;
    const isChallenge = rType === ROOM_TYPES.CHALLENGE;
    const isEliteRoom = rType === ROOM_TYPES.ELITE_TRAP;

    // 1) Random destructible traps can appear at the start of a new wave!
    const spawnedTraps = this.dungeon.trapManager.spawnWaveDestructibleTraps(
      this.dungeon,
      this.biomeIndex,
      this.player,
      this
    );

    // 2) Materialize wave enemies at telegraphed / fresh positions with varied count
    const spawnOpts = {
      waveNum: this.roomWave,
      totalWaves: this.roomTotalWaves,
      playerPos: this.player,
      prevSpawnKeys: this.prevWaveSpawnKeys,
      prevWaveCount: this.prevWaveEnemyCount,
      preselectedPoints: this.pendingWavePoints,
    };

    const res = isEliteRoom
      ? this.enemyManager.spawnEliteChamberWave(
          this.dungeon,
          this.biomeIndex,
          this.roomWave,
          combatCfg,
          this.player,
          spawnOpts
        )
      : isChallenge
      ? this.enemyManager.spawnBloodChallengeWave(
          this.dungeon,
          this.biomeIndex,
          this.roomWave,
          combatCfg,
          this.player,
          spawnOpts
        )
      : this.enemyManager.spawnRoomEnemies(
          this.dungeon,
          this.biomeIndex,
          this.levelIndex,
          combatCfg,
          spawnOpts
        );

    this.prevWaveSpawnKeys = res.spawnKeys;
    this.prevWaveEnemyCount = res.count;
    this.pendingWavePoints = [];

    // 3) Arrival FX on each spawned enemy
    const arrivalCol = isEliteRoom ? 0xffaa2b : isChallenge ? 0xff3b5c : 0xffe066;
    for (const pt of res.points) {
      this.combat.spawnShockwave(pt.x, pt.z, 1.45, arrivalCol, 0.34);
      this.combat.spawnParticles(pt.x, 0.85, pt.z, arrivalCol, 7, 4.8, 0.95);
    }
    if (isChallenge || isEliteRoom) {
      this.combat.spawnShockwave(0, 0, 5.4, arrivalCol, 0.52);
    }
    this.sound.playAbilityCast();

    const isFinal = this.roomWave >= this.roomTotalWaves;
    const trapNote = spawnedTraps > 0 ? ' · ¡TRAMPAS DESPLEGADAS!' : '';
    if (isEliteRoom) {
      this.showAnnouncement(
        `♛ CÁMARA DE ÉLITES · OLEADA ${this.roomWave} / ${this.roomTotalWaves}${trapNote}`,
        2.2
      );
    } else if (isChallenge) {
      this.showAnnouncement(
        isFinal
          ? `⚔ ¡OLEADA FINAL ${this.roomWave} / ${this.roomTotalWaves}! ¡ÉLITES EN CAMINO!${trapNote}`
          : `⚔ DESAFÍO · OLEADA ${this.roomWave} / ${this.roomTotalWaves}${trapNote}`,
        2.2
      );
    } else {
      this.showAnnouncement(
        isFinal
          ? `⚔ ¡OLEADA FINAL ${this.roomWave} / ${this.roomTotalWaves}!${trapNote}`
          : `⚔ OLEADA ${this.roomWave} / ${this.roomTotalWaves} · ¡REFUERZOS!${trapNote}`,
        2.0
      );
    }
  }

  // ==================== FIXED-TIMESTEP MAIN LOOP ====================
  _loop(now) {
    requestAnimationFrame((t) => this._loop(t));

    if (this._appHidden || this._webglContextLost) {
      this.lastFrameTime = now;
      return;
    }

    const rawDt = Math.min(MAX_FRAME_DT, Math.max(0.001, (now - this.lastFrameTime) / 1000));
    this.lastFrameTime = now;

    // Lightweight FPS telemetry (updates DOM at most 2.5×/s and only when enabled!) + gentle mobile DRS
    this._fpsFrames++;
    this._fpsAccum += rawDt;
    if (this._fpsAccum >= 0.4) {
      const windowSec = this._fpsAccum;
      this._currentFps = Math.round(this._fpsFrames / windowSec);
      this._fpsFrames = 0;
      this._fpsAccum = 0;

      // Gentle invisible Dynamic Resolution Scaling on mobile if FPS stays < 42 for ~2.8s
      const drsEligible =
        this._isMobilePerformanceTarget() &&
        (this.state === GAME_STATES.PLAYING || this.state === GAME_STATES.LOBBY) &&
        !this.settingsOverlayOpen &&
        !this.storeOverlayOpen &&
        !this.accountOverlayOpen &&
        !this.battlePassOverlayOpen &&
        !this.hud?.tacticalMapOpen &&
        !this.brandIntro?.active &&
        !this.portalTransition;
      if (drsEligible) {
        if (this._currentFps < 42) {
          this._drsLowSec = (this._drsLowSec || 0) + windowSec;
          this._drsHighSec = 0;
          if (this._drsLowSec >= 2.8) {
            this._drsLowSec = 0;
            const curScale = this._drsScale ?? 1.0;
            if (curScale > 0.76) {
              this._drsScale = Math.max(0.76, Number((curScale - 0.1).toFixed(2)));
              this._applyEffectivePixelRatio();
            }
          }
        } else if (this._currentFps >= 55 && (this._drsScale ?? 1.0) < 0.99) {
          this._drsHighSec = (this._drsHighSec || 0) + windowSec;
          this._drsLowSec = 0;
          if (this._drsHighSec >= 6.0) {
            this._drsHighSec = 0;
            this._drsScale = Math.min(1.0, Number(((this._drsScale ?? 1.0) + 0.06).toFixed(2)));
            this._applyEffectivePixelRatio();
          }
        } else {
          this._drsLowSec = Math.max(0, (this._drsLowSec || 0) - windowSec * 0.5);
        }
      }

      if (this._fpsEl && this.save?.data?.settings?.showFps) {
        const en = isEnglish();
        const qTag =
          this.effectiveGraphicsQuality === 'low'
            ? en
              ? 'PERF'
              : 'REND'
            : this.effectiveGraphicsQuality === 'medium'
            ? 'MED'
            : en
            ? 'HIGH'
            : 'ALTO';
        this._fpsEl.textContent = `${this._currentFps} FPS · ${qTag}`;
        this._fpsEl.dataset.tier = this._currentFps >= 50 ? 'good' : this._currentFps >= 32 ? 'warn' : 'low';
      }
    }

    // Strictly NON-SKIPPABLE 2.2s DYLTEC Games Studio Intro: ignore all hotkeys & input beneath it
    if (this.brandIntro?.active) {
      if (this.state === GAME_STATES.TITLE) {
        this.sanctuary.update(rawDt);
        this._updateMenuCamera(rawDt);
        this._renderFrame();
      }
      this.input.consumeFrameFlags();
      return;
    }

    // Active Portal Transition (3D Vortex Suction -> Runic Dimensional Tunnel -> 3D Arrival Emergence)
    if (this.portalTransition) {
      this.touchControls.syncVisibility(this.state, false);
      this._updatePortalTransition(Math.min(0.05, rawDt));
      this._renderFrame();
      this.input.consumeFrameFlags();
      return;
    }

    // Poll Gamepad ONCE per frame across ALL states (Title, Lobby Overview, Modals, Pause, Roaming & Combat)
    const uiOwnsGamepad = Boolean(this.gamepadNav?.isUIModeActive());
    this.input.pollGamepad(rawDt, this.player, uiOwnsGamepad);
    if (uiOwnsGamepad) {
      this.gamepadNav.update(rawDt);
    } else if (this.gamepadNav?.focusedEl) {
      this.gamepadNav.clearFocus();
    }

    // Handle global Pause / Modal hotkeys
    if (this.input.pausePressed) {
      const rewardClaimEl = document.getElementById('modal-reward-claim');
      const wskinPromptEl = document.getElementById('modal-weapon-skin-prompt');
      const preview3dEl = document.getElementById('modal-3d-preview');
      const bpRulesEl = document.getElementById('modal-bp-rules');
      if (rewardClaimEl && !rewardClaimEl.classList.contains('hidden')) {
        this.screens.seasonUI?.closeRewardClaimModal?.();
      } else if (wskinPromptEl && !wskinPromptEl.classList.contains('hidden')) {
        this.screens.seasonUI?.closeWeaponSkinPrompt?.();
      } else if (preview3dEl && !preview3dEl.classList.contains('hidden')) {
        this.screens.close3DPreviewModal?.();
      } else if (bpRulesEl && !bpRulesEl.classList.contains('hidden')) {
        bpRulesEl.classList.add('hidden');
      } else if (this.touchControls?.editorOpen) {
        this.touchControls.closeLayoutEditor(false);
      } else if (this.battlePassOverlayOpen) {
        this.closeBattlePassOverlay();
      } else if (this.storeOverlayOpen) {
        this.closeStoreOverlay();
      } else if (this.accountOverlayOpen) {
        this.closeAccountOverlay();
      } else if (this.settingsOverlayOpen) {
        this.closeSettingsOverlay();
      } else if (this.hud?.tacticalMapOpen) {
        this.hud.closeTacticalMap();
      } else if (this.state === GAME_STATES.PLAYING || this.state === GAME_STATES.PAUSED) {
        this.togglePause();
      } else if (this.state === GAME_STATES.CHEST_MODAL) {
        this.screens.closeChestModal();
      } else if (this.state === GAME_STATES.ALTAR_MODAL) {
        this.screens.closeAltarModal();
      } else if (this.state === GAME_STATES.LOBBY_MODAL) {
        const detailEl = document.getElementById('codex-detail-overlay');
        if (this.screens.activeLobbyModal === 'weapon_codex' && detailEl && !detailEl.classList.contains('hidden')) {
          this.screens.closeWeaponCodexDetail();
        } else {
          this.screens.closeLobbyModal();
        }
      } else if (this.state === GAME_STATES.LOBBY && this.lobbyInspectedGodId) {
        this.closeLobbyGodPanel();
      }
      this.input.consumeFrameFlags();
    } else if (
      this.state === GAME_STATES.LOBBY &&
      this.lobbyInspectedGodId &&
      this.lobbyGodViewMode === 'dialogue' &&
      (this.input.abilityPressed || this.input.interactPressed)
    ) {
      this.cycleLobbyGodDialogue();
      this.input.consumeFrameFlags();
    } else if (this.state === GAME_STATES.CHEST_MODAL && this.input.interactPressed) {
      this.screens._confirmWeaponEquip(false);
      this.input.consumeFrameFlags();
    }

    // Safely freeze gameplay simulation while phone is in Portrait orientation (rotate-to-landscape guard)
    if (this.touchControls?.portraitLocked) {
      this.touchControls.syncVisibility(this.state, false, { lobbyPhase: this.lobbyPhase });
      this._renderFrame();
      this.input.consumeFrameFlags();
      return;
    }

    if (this.state === GAME_STATES.AMBROSIA_CHAMBER) {
      this._updateAmbrosiaChamber(rawDt);
      this._renderFrame();
      this.input.consumeFrameFlags();
      return;
    }

    if (this.state === GAME_STATES.TITLE || this.state === GAME_STATES.SANCTUARY) {
      this.touchControls.syncVisibility(this.state, false);
      this.sanctuary.update(rawDt);
      this._updateMenuCamera(rawDt);
      this._renderFrame();
      this.input.consumeFrameFlags();
      return;
    }

    if (this.state === GAME_STATES.LOBBY || this.state === GAME_STATES.LOBBY_MODAL) {
      this.accumulator += rawDt;
      while (this.accumulator >= FIXED_DT) {
        this._fixedUpdateLobby(FIXED_DT);
        this.accumulator -= FIXED_DT;
        if (this.portalTransition) break;
      }
      if (!this.portalTransition) {
        this._updateLobbyCamera(rawDt);
      }
      this._renderFrame();
      return;
    }

    if (this.state === GAME_STATES.REVIVE_MODAL) {
      this.touchControls.syncVisibility(this.state, false);
      if (!this.reviveAdInFlight) {
        this.reviveTimer = Math.max(0, this.reviveTimer - rawDt);
        this.screens.updateReviveCountdown(this.reviveTimer, 8.0);
        if (this.reviveTimer <= 0) {
          this.declineReviveAndFinish();
        }
      }
      this._renderFrame();
      this.input.consumeFrameFlags();
      return;
    }

    if (this.state === GAME_STATES.PLAYING) {
      if (this.hud?.tacticalMapOpen) {
        this.touchControls.syncVisibility(this.state, false);
        this._renderFrame();
        this.input.consumeFrameFlags();
        return;
      }
      if (this.hitStopCooldown > 0) this.hitStopCooldown = Math.max(0, this.hitStopCooldown - rawDt);
      if (this.hitStopTimer > 0) {
        this.hitStopTimer = Math.max(0, this.hitStopTimer - rawDt);
        this._updateGameplayCamera(rawDt);
        this._renderFrame();
        return;
      }

      let timeScale = 1.0;
      if (this.slowMoTimer > 0) {
        this.slowMoTimer = Math.max(0, this.slowMoTimer - rawDt);
        timeScale = 0.28;
      }

      this.accumulator += rawDt * timeScale;
      while (this.accumulator >= FIXED_DT) {
        this._fixedUpdate(FIXED_DT);
        this.accumulator -= FIXED_DT;
        if (this.portalTransition) break;
      }

      if (this.pendingEndgameTimer > 0 && !this.portalTransition) {
        this.pendingEndgameTimer -= rawDt;
        if (this.pendingEndgameTimer <= 0) {
          if (!this.pendingVictory && !this.reviveUsedThisRun && this.ads.isSupportedOnPlatform()) {
            this.reviveTimer = 8.0;
            this.setState(GAME_STATES.REVIVE_MODAL);
          } else {
            this._finishRun(this.pendingVictory);
          }
        }
      }

      if (!this.portalTransition) {
        this._updateGameplayCamera(rawDt);
      }
    } else {
      // Modals (PAUSED, CHEST, BLESSING, ALTAR, ENDGAME): keep touch sticks hidden & released!
      this.touchControls.syncVisibility(this.state, false);
    }

    this._renderFrame();
  }

  _fixedUpdate(dt) {
    this.elapsedTime += dt;
    this.runTime += dt;
    this._updateArrivalPortal(dt);
    if (this.doorCooldown > 0) this.doorCooldown -= dt;
    if (this.comboTimer > 0) {
      this.comboTimer -= dt;
      if (this.comboTimer <= 0) this.comboCount = 0;
    }

    this.input.update(dt, this.player);

    const combatCfg = this.getCombatSettings();
    const enemies = this.enemyManager.enemies;
    const boss = this.bossController.boss;

    this.player.update(dt, this.input, this.dungeon, enemies, boss, this);
    if (this.pet.isActive()) {
      const petTargets = boss && boss.alive ? [...enemies, boss] : enemies;
      this.pet.update(dt, this.player, this.dungeon, petTargets, this);
    }
    this.enemyManager.update(dt, this.player, this.dungeon, combatCfg, this);
    this.bossController.update(dt, this.player, this.dungeon, combatCfg, this);
    this.dungeon.trapManager.update(dt, this.elapsedTime, this.player, enemies, boss, this.dungeon, this);
    this.combat.update(dt);
    this.dungeon.update(dt, this.elapsedTime, this.camera);

    const rType = this.dungeon.roomNode?.type;

    // Multi-wave telegraph countdown (applies to COMBAT, PORTAL, CHALLENGE & ELITE_TRAP rooms)
    if (this.roomWaveDelay > 0) {
      this.roomWaveDelay -= dt;
      if (this.roomWaveDelay <= 0 && !this.dungeon.cleared && !this.dungeon.isBossRoom) {
        this._spawnQueuedRoomWave(rType, combatCfg);
      }
    }

    // Check wave transition OR final room clear condition -> unlocks doors and rewards!
    if (!this.dungeon.cleared && this.roomWaveDelay <= 0) {
      const aliveCount = this.enemyManager.getAliveCount() + (boss && boss.alive ? 1 : 0);
      if (aliveCount === 0) {
        if (!this.dungeon.isBossRoom && this.roomWave > 0 && this.roomWave < this.roomTotalWaves) {
          this._queueNextRoomWave(rType, combatCfg);
        } else if (rType === ROOM_TYPES.CHALLENGE) {
          this._resolveBloodChallengeVictory();
        } else if (rType === ROOM_TYPES.ELITE_TRAP) {
          this._resolveEliteChamberVictory();
        } else {
          this.roomsCleared += 1;
          this.combatRoomsCleared += 1;
          this.dungeon.unlockClearRewards();
          if (!this.dungeon.isBossRoom) {
            this.sound.playChestOpen();
            this.sound.setMusicMode('explore', { biomeId: getBiome(this.biomeIndex)?.id });
            if (this.dungeon.roomNode?.tutorialPortalFinish) {
              this.showAnnouncement(
                isEnglish()
                  ? '🎓✨ COMBAT TRIAL CLEARED! CROSS THE GRADUATION PORTAL'
                  : '🎓✨ ¡COMBATE SUPERADO! CRUZA EL PORTAL DE GRADUACIÓN',
                2.6
              );
            } else if (
              rType === ROOM_TYPES.PORTAL &&
              this.shouldSpawnEndOfLevelBlessingAltar() &&
              !this.dungeon.blessingAltar
            ) {
              const baPos = this.dungeon.gridToWorld(
                Math.floor(this.dungeon.cols / 2) + 2,
                Math.floor(this.dungeon.rows / 2) - 1
              );
              this.dungeon.spawnBlessingAltar(baPos.x, baPos.z, null, false);
              this.showAnnouncement('¡PORTAL Y ALTAR DE BENDICIONES ACTIVADOS!', 2.0);
            } else {
              this.showAnnouncement(
                this.dungeon.portal ? '¡PORTAL ACTIVADO!' : '¡SALA DESPEJADA!',
                1.6
              );
            }
          }
        }
      }
    }

    // Seamless doorway transition between rooms (ONLY when doors are unlocked!)
    if (this.doorCooldown <= 0 && !this.dungeon.doorsLocked && this.player.alive) {
      const doorHit = this.dungeon.checkDoorTransition(this.player);
      if (doorHit) {
        const nextRoom = this.floorMap.moveTo(doorHit.targetKey);
        if (nextRoom) {
          this._enterRoomNode(nextRoom, OPPOSITE_DIR[doorHit.dir], false);
          this.input.consumeFrameFlags();
          return;
        }
      }
    }

    // Tutorial Safety Net: instantly rescue player with full HP & Shield so training can never end in defeat!
    if (this.runMode === RUN_MODES.TUTORIAL && !this.player.alive) {
      this.player.revive(this.player.maxHp, 2.2);
      this.sound.playHeal();
      this.combat.spawnShockwave(this.player.x, this.player.z, 4.4, 0xffe066, 0.45);
      this.showAnnouncement(
        isEnglish()
          ? '✨ TRAINING SHIELD RESTORED — KEEP GOING!'
          : '✨ ¡PROTECCIÓN DE ENTRENAMIENTO RESTAURADA — SIGUE ADELANTE!',
        2.0
      );
    }

    // Check player defeat
    if (!this.player.alive && this.pendingEndgameTimer <= 0) {
      this.pendingVictory = false;
      this.pendingEndgameTimer = 1.25;
    }

    // Check interactables (refresh immediately after [E] so newly dropped weapons appear on the bottom card right away!)
    let near = this.player.alive ? this._findNearestInteractable() : null;
    if (near && this.input.interactPressed) {
      this._handleInteract(near);
      if (this.portalTransition) {
        this.input.consumeFrameFlags();
        return;
      }
      near = this.player.alive ? this._findNearestInteractable() : null;
    }

    this._updateTutorialUI();

    this.hud.update(
      dt,
      this.player,
      this.dungeon,
      enemies,
      boss,
      near ? near.label : null,
      combatCfg.label,
      this.runGold,
      this.roomWave,
      this.roomTotalWaves,
      near ? near.previewWeapon || null : null
    );
    this.touchControls.syncVisibility(this.state, Boolean(near), {
      interactLabel: near ? near.label : '',
    });

    this.input.consumeFrameFlags();
  }

  _updateMenuCamera(dt) {
    const t = performance.now() * 0.00032;
    const isTitle = this.state === GAME_STATES.TITLE;
    const narrow = window.innerWidth < 900 && window.innerHeight > window.innerWidth;
    const shortLandscape = window.innerHeight < 500;

    // Frame the floating Olympus diorama cleanly on the right with headroom below the top bar!
    const targetX = narrow ? 0.0 : isTitle ? -2.35 + Math.sin(t) * 0.42 : -2.52;
    const targetY = narrow ? 5.8 : shortLandscape ? 5.6 : isTitle ? 5.20 : 5.15;
    const targetZ = narrow ? 11.0 : shortLandscape ? 10.6 : isTitle ? 9.75 : 9.60;
    const lookX = narrow ? 0.0 : isTitle ? -2.25 : -2.42;
    const lookY = isTitle ? 1.35 : 1.36;

    this.camera.position.x = damp(this.camera.position.x, targetX, 6, dt);
    this.camera.position.y = damp(this.camera.position.y, targetY, 6, dt);
    this.camera.position.z = damp(this.camera.position.z, targetZ, 6, dt);
    this.camera.lookAt(lookX, lookY, 0.1);
  }

  _updateGameplayCamera(dt) {
    this.zoomOffset = damp(this.zoomOffset, 0, CAMERA_CONFIG.ZOOM_SMOOTH, dt);
    this.shakeIntensity = Math.max(0, this.shakeIntensity - dt * 2.4);

    const isMobile = Boolean(this.input?.isTouchDevice);
    const aimLead = CAMERA_CONFIG.AIM_LEAD * (isMobile ? 0.55 : 1.0);
    const leadX = Math.cos(this.player.aimAngle) * aimLead;
    const leadZ = Math.sin(this.player.aimAngle) * aimLead;

    const desiredLookX = this.player.x + leadX;
    const desiredLookZ = this.player.z + leadZ;

    this.camLook.x = damp(this.camLook.x, desiredLookX, CAMERA_CONFIG.FOLLOW_SMOOTH, dt);
    this.camLook.z = damp(this.camLook.z, desiredLookZ, CAMERA_CONFIG.FOLLOW_SMOOTH, dt);

    const bossZoom = this.dungeon.isBossRoom ? 2.4 : 0;
    const mobileLift = isMobile && window.innerHeight < 520 ? 1.55 : 0;
    const targetHeight = CAMERA_CONFIG.HEIGHT + bossZoom + mobileLift + this.zoomOffset;
    const targetDepth = CAMERA_CONFIG.DEPTH_OFFSET + bossZoom * 0.72 + mobileLift * 0.58 + this.zoomOffset * 0.65;

    this.camPos.x = damp(this.camPos.x, this.camLook.x, CAMERA_CONFIG.FOLLOW_SMOOTH, dt);
    this.camPos.y = damp(this.camPos.y, targetHeight, CAMERA_CONFIG.ZOOM_SMOOTH, dt);
    this.camPos.z = damp(this.camPos.z, this.camLook.z + targetDepth, CAMERA_CONFIG.FOLLOW_SMOOTH, dt);

    const shakeX = (Math.random() - 0.5) * this.shakeIntensity * 0.9;
    const shakeZ = (Math.random() - 0.5) * this.shakeIntensity * 0.9;

    this.camera.position.set(this.camPos.x + shakeX, this.camPos.y, this.camPos.z + shakeZ);
    this.camera.lookAt(this.camLook.x, 0.4, this.camLook.z);
  }

  // ==================== HYBRID 3D PORTAL & RUNIC TUNNEL TRANSITIONS ====================
  _cancelPortalTransition() {
    if (this.portalTransition) {
      this.portalTransition = null;
    }
    this.portalOverlay?.hide();
    if (this.player?.group) {
      this.player.group.scale.set(1, 1, 1);
      this.player.group.rotation.set(0, 0, 0);
      this.player.group.position.set(this.player.x, 0, this.player.z);
    }
    if (this.pet?.group) {
      this.pet.group.scale.set(1, 1, 1);
      this.pet.group.rotation.set(0, 0, 0);
      if (this.pet.isActive()) {
        this.pet.group.position.set(this.pet.x, 0, this.pet.z);
      }
    }
    this._clearArrivalPortal();
  }

  _triggerLobbyPortalTransition(mode = RUN_MODES.CAMPAIGN) {
    if (this.portalTransition || this.activeRunIsTrial) return false;

    if (mode === RUN_MODES.CAMPAIGN && !this.save.isTutorialCompleted()) {
      return this._triggerTutorialPortalTransition(this.lobby.campaignPortalPos);
    }

    if (mode === RUN_MODES.TOWER && !this.save.hasAnyAscendedGod()) {
      this.sound.playTrapWarning();
      this.showAnnouncement(
        isEnglish()
          ? '🔒 ASCEND AT LEAST 1 GOD AT THE SUPREME FORGER TO OPEN THE TOWER'
          : '🔒 ASCIENDE AL MENOS 1 DIOS EN EL FORJADOR SUPREMO PARA ABRIR LA TORRE',
        2.6
      );
      return false;
    }

    const isTrialLaunch = Boolean(
      this.lobbyPhase === 'roaming' &&
        this.lobbyTrialGodId &&
        this.player.godId === this.lobbyTrialGodId &&
        !this.save.isGodUnlocked(this.lobbyTrialGodId)
    );
    const godId = isTrialLaunch ? this.lobbyTrialGodId : this.save.data.selectedGod;
    if (!isTrialLaunch && !this.save.isGodUnlocked(godId)) {
      this.sound.playUiClick();
      return false;
    }

    // Pre-roll this run's biome route so the Runic Dimensional Tunnel displays the exact destination Tier 1 realm!
    this.runBiomeIds = rollRunBiomes({
      crucibleUnlocked: this.save.isCrucibleTier4Unlocked(),
      bloomUnlocked: this.save.isBloomTier4Unlocked(),
    });
    const firstBiome = getBiome(0);
    const locFirst = locBiome(firstBiome);
    const en = isEnglish();
    const isTower = mode === RUN_MODES.TOWER;
    const rawPortalPos = isTower ? this.lobby.towerObeliskPos : this.lobby.campaignPortalPos;
    const portalPos = rawPortalPos ? { x: rawPortalPos.x, z: rawPortalPos.z } : { x: this.player.x, z: this.player.z };

    return this._beginPortalTransition({
      origin: 'lobby',
      variant: isTower ? 'tower' : 'default',
      portalPos,
      destBiomeId: firstBiome.id,
      showRealmCard: true,
      hasExitPhase: true,
      eyebrow: isTower
        ? en
          ? 'INFINITE TOWER · FLOOR 1'
          : 'TORRE INFINITA · PISO 1'
        : en
        ? 'REALM I · CAMPAIGN LAUNCH'
        : 'BIOMA I · INICIO DE INCURSIÓN',
      title: locFirst.name.toUpperCase(),
      subtitle: isTower
        ? en
          ? 'Endless Ascension Begins'
          : 'Comienza la Ascensión Infinita'
        : en
        ? 'Level 1-1 · Pantheon Expedition'
        : 'Nivel 1-1 · Expedición del Panteón',
      onMidpoint: () => {
        this.startNewRun(mode, { preserveRolledBiomes: true });
      },
    });
  }

  _beginPortalTransition({
    origin = 'dungeon',
    variant = 'default',
    portalPos = null,
    destBiomeId = null,
    showRealmCard = false,
    hasExitPhase = true,
    eyebrow = '',
    title = '',
    subtitle = '',
    floorBadge = '',
    onMidpoint = null,
  }) {
    if (this.portalTransition) return false;
    this._clearArrivalPortal();

    const pos = portalPos ? { x: portalPos.x, z: portalPos.z } : { x: this.player.x, z: this.player.z };
    const theme = getPortalTheme(variant, destBiomeId);

    this.input.resetAll();
    this.player.hidePreviews();
    this.sound.playPortalEnter(variant);

    // Entry 3D burst around the portal vortex
    this.combat.spawnShockwave(pos.x, pos.z, 3.2, theme.hexPrimary, 0.42);
    this.combat.spawnParticles(pos.x, 1.0, pos.z, theme.hexPrimary, 16, 5.2, 1.1);
    this.combat.spawnParticles(pos.x, 1.2, pos.z, theme.hexSecondary, 10, 4.4, 0.95);
    this.addShake(0.24);

    this.portalOverlay.beginEnter({
      theme,
      variant,
      showRealmCard: Boolean(showRealmCard),
      eyebrow,
      title,
      subtitle,
      floorBadge,
    });

    this.portalTransition = {
      origin,
      variant,
      theme,
      portalPos: pos,
      showRealmCard: Boolean(showRealmCard),
      hasExitPhase: hasExitPhase !== false,
      onMidpoint,
      phase: 'enter',
      t: 0,
      fxTimer: 0,
      midpointDone: false,
      emergedFx: false,
      landedFx: false,
      enterDur: 0.56,
      tunnelDur: showRealmCard ? 1.45 : 0.90,
      midpointDelay: 0.26,
      exitDur: 0.82,
      exitLaunchDelay: 0.16,
      fadeDur: 0.36,
      startPlayerX: this.player.x,
      startPlayerZ: this.player.z,
      startPetX: this.pet.isActive() ? this.pet.x : pos.x,
      startPetZ: this.pet.isActive() ? this.pet.z : pos.z,
      startCamPos: this.camPos.clone(),
      startCamLook: this.camLook.clone(),
      targetCamH: CAMERA_CONFIG.HEIGHT,
      targetCamD: CAMERA_CONFIG.DEPTH_OFFSET,
    };

    this._updateTutorialUI();
    return true;
  }

  _updatePortalTransition(dt) {
    const tr = this.portalTransition;
    if (!tr) return;

    this.elapsedTime += dt;
    this.shakeIntensity = Math.max(0, this.shakeIntensity - dt * 2.6);
    this.combat.update(dt);

    // Keep the 3D scene's portals and ambient energy alive beneath the transition
    if (!tr.midpointDone) {
      if (tr.origin === 'lobby') {
        this.lobby.update(dt, this, false);
      } else if (this.dungeon?.roomNode) {
        this.dungeon.update(dt, this.elapsedTime, this.camera);
      }
    } else if (this.state === GAME_STATES.PLAYING && this.dungeon?.roomNode) {
      this.dungeon.update(dt, this.elapsedTime, this.camera);
    } else if (this.state === GAME_STATES.LOBBY) {
      this.lobby.update(dt, this, false);
    }

    if (tr.phase === 'enter') {
      tr.t += dt;
      const rawU = Math.min(1, tr.t / tr.enterDur);
      const u = rawU * rawU * (3 - 2 * rawU);

      // Spiral suction of the God into the 3D portal vortex
      if (this.player?.group?.visible) {
        const lx = tr.startPlayerX + (tr.portalPos.x - tr.startPlayerX) * u;
        const lz = tr.startPlayerZ + (tr.portalPos.z - tr.startPlayerZ) * u;
        const swirlR = (1 - u) * Math.sin(u * Math.PI) * 0.72;
        const swirlAngle = u * Math.PI * 3.8;
        const px = lx + Math.cos(swirlAngle) * swirlR;
        const pz = lz + Math.sin(swirlAngle) * swirlR;
        const py = Math.sin(u * Math.PI * 0.85) * 0.95 + u * 0.55;

        this.player.group.position.set(px, py, pz);
        this.player.group.rotation.set(0, u * Math.PI * 4.0, 0);
        const xzScale = Math.max(0.05, 1 - u * 0.95);
        const yScale = Math.max(0.08, (1 + Math.sin(u * Math.PI) * 0.56) * (1 - u * 0.86));
        this.player.group.scale.set(xzScale, yScale, xzScale);
      }

      // Active companion pet is gently pulled into the vortex alongside the player
      if (this.pet.isActive() && this.pet.group?.visible) {
        const pu = Math.min(1, u * 1.08);
        const petLx = tr.startPetX + (tr.portalPos.x - tr.startPetX) * pu;
        const petLz = tr.startPetZ + (tr.portalPos.z - tr.startPetZ) * pu;
        const petS = Math.max(0.05, 1 - pu * 0.95);
        this.pet.group.position.set(petLx, Math.sin(pu * Math.PI) * 0.72 + pu * 0.4, petLz);
        this.pet.group.rotation.set(0, -pu * Math.PI * 3.5, 0);
        this.pet.group.scale.set(petS, petS, petS);
      }

      // Continuous spiral absorption particles
      tr.fxTimer += dt;
      if (tr.fxTimer >= 0.04) {
        tr.fxTimer = 0;
        const a = tr.t * 16;
        const r = Math.max(0.16, (1 - u) * 1.55);
        const sx = tr.portalPos.x + Math.cos(a) * r;
        const sz = tr.portalPos.z + Math.sin(a) * r;
        this.combat.spawnParticles(sx, 0.75 + u * 0.65, sz, tr.theme.hexPrimary, 3, 2.4, 0.58);
        this.combat.spawnParticles(tr.portalPos.x, 0.9, tr.portalPos.z, tr.theme.hexSecondary, 2, 3.0, 0.68);
      }

      // Seamlessly seal the viewport into the Runic Tunnel during the final 35% of suction
      // so the backdrop is ALREADY 100% opaque before the tunnel & map swap ever begin!
      if (rawU >= 0.65) {
        const cu = Math.min(1, (rawU - 0.65) / 0.35);
        const cover = cu * cu * (3 - 2 * cu);
        this.portalOverlay.setCover(cover);
      } else {
        this.portalOverlay.setCover(0);
      }

      // Gentle camera zoom into the portal vortex
      const camOffsetZ = tr.startCamPos.z - tr.startCamLook.z;
      const targetPosX = tr.portalPos.x;
      const targetPosY = Math.max(9.2, tr.startCamPos.y * 0.70);
      const targetPosZ = tr.portalPos.z + camOffsetZ * 0.70;
      this.camPos.x = damp(this.camPos.x, targetPosX, 6.8, dt);
      this.camPos.y = damp(this.camPos.y, targetPosY, 6.8, dt);
      this.camPos.z = damp(this.camPos.z, targetPosZ, 6.8, dt);
      this.camLook.x = damp(this.camLook.x, tr.portalPos.x, 8.5, dt);
      this.camLook.z = damp(this.camLook.z, tr.portalPos.z, 8.5, dt);
      const sx = (Math.random() - 0.5) * this.shakeIntensity * 0.75;
      const sz = (Math.random() - 0.5) * this.shakeIntensity * 0.75;
      this.camera.position.set(this.camPos.x + sx, this.camPos.y, this.camPos.z + sz);
      this.camera.lookAt(this.camLook.x, 0.75, this.camLook.z);

      if (rawU >= 1) {
        tr.phase = 'tunnel';
        tr.t = 0;
        this.portalOverlay.enterTunnel();
      }
      return;
    }

    if (tr.phase === 'tunnel') {
      tr.t += dt;

      // Wait until the 100% opaque Runic Dimensional Tunnel has rendered cleanly before swapping maps!
      if (tr.t >= tr.midpointDelay && !tr.midpointDone) {
        tr.midpointDone = true;
        if (this.player?.group) {
          this.player.group.scale.set(1, 1, 1);
          this.player.group.rotation.set(0, 0, 0);
        }
        if (this.pet?.group) {
          this.pet.group.scale.set(1, 1, 1);
          this.pet.group.rotation.set(0, 0, 0);
        }

        if (typeof tr.onMidpoint === 'function') {
          tr.onMidpoint();
        }

        if (tr.hasExitPhase && this.state === GAME_STATES.PLAYING) {
          this._spawnArrivalPortal(this.player.x, this.player.z, tr.theme.hexPrimary, tr.theme.hexSecondary);
          if (this.arrivalPortal) {
            this.arrivalPortal.group.scale.set(0.12, 0.12, 0.12);
          }

          // Tuck player & pet inside the new 3D arrival vortex ready to emerge once the flash clears
          this.player.group.position.set(this.player.x, 0.14, this.player.z);
          this.player.group.scale.set(0.08, 0.08, 0.08);
          this.player.group.rotation.set(0, Math.PI * 2, 0);

          if (this.pet.isActive() && this.pet.group) {
            this.pet.group.position.set(this.player.x, 0.12, this.player.z);
            this.pet.group.scale.set(0.08, 0.08, 0.08);
            this.pet.group.rotation.set(0, Math.PI * 1.5, 0);
          }

          const isMobile = Boolean(this.input?.isTouchDevice);
          const mobileLift = isMobile && window.innerHeight < 520 ? 1.55 : 0;
          tr.targetCamH = CAMERA_CONFIG.HEIGHT + mobileLift;
          tr.targetCamD = CAMERA_CONFIG.DEPTH_OFFSET + mobileLift * 0.58;
          this.camLook.set(this.player.x, 0.4, this.player.z);
          this.camPos.set(this.player.x, tr.targetCamH * 0.80, this.player.z + tr.targetCamD * 0.80);
          this.camera.position.copy(this.camPos);
          this.camera.lookAt(this.camLook.x, 0.4, this.camLook.z);

          // Refresh HUD right away so minimap, floor label & weapons are already up-to-date when flash clears
          this.hud.update(
            0,
            this.player,
            this.dungeon,
            this.enemyManager.enemies,
            this.bossController.boss,
            null,
            this.getCombatSettings().label,
            this.runGold,
            this.roomWave,
            this.roomTotalWaves,
            null
          );
        }

        // Prevent synchronous dungeon generation time from skipping frames of the Runic Tunnel animation!
        this.lastFrameTime = performance.now();
      }

      if (this.arrivalPortal) {
        this._updateArrivalPortal(dt);
      }

      if (tr.t >= tr.tunnelDur) {
        this.portalOverlay.triggerExitBurst();
        this.sound.playPortalExit(tr.variant);

        if (!tr.hasExitPhase || this.state !== GAME_STATES.PLAYING) {
          // Golden Victory Portal dissolves smoothly onto the Victory screen
          tr.phase = 'fadeout';
          tr.t = 0;
        } else {
          tr.phase = 'exit';
          tr.t = 0;
          this.addShake(0.28);
          this.combat.spawnShockwave(this.player.x, this.player.z, 3.6, tr.theme.hexPrimary, 0.42);
        }
      }
      return;
    }

    if (tr.phase === 'fadeout') {
      tr.t += dt;
      if (tr.t >= tr.fadeDur) {
        this.portalOverlay.hide();
        this.portalTransition = null;
        this._updateTutorialUI();
      }
      return;
    }

    if (tr.phase === 'exit') {
      tr.t += dt;
      this._updateArrivalPortal(dt);

      // Step 3a (0.00s -> 0.16s): Flash clears fast while the 3D Arrival Portal blooms open on the floor
      const openU = Math.min(1, tr.t / Math.max(0.01, tr.exitLaunchDelay));
      if (this.arrivalPortal && !this.arrivalPortal.closing) {
        const portalS =
          openU < 0.78
            ? 0.14 + (openU / 0.78) * 0.98
            : 1.12 - ((openU - 0.78) / 0.22) * 0.12;
        this.arrivalPortal.group.scale.set(portalS, portalS, portalS);
      }

      // Step 3b (0.16s -> 0.82s): Unobstructed Heroic Emergence Leap out of the spinning 3D Arrival Portal!
      const leapDur = Math.max(0.1, tr.exitDur - tr.exitLaunchDelay);
      const leapU = Math.max(0, Math.min(1, (tr.t - tr.exitLaunchDelay) / leapDur));

      if (leapU > 0 && !tr.emergedFx) {
        tr.emergedFx = true;
        this.combat.spawnShockwave(this.player.x, this.player.z, 4.1, tr.theme.hexPrimary, 0.46);
        this.combat.spawnParticles(this.player.x, 0.9, this.player.z, tr.theme.hexPrimary, 24, 6.6, 1.2);
        this.combat.spawnParticles(this.player.x, 1.1, this.player.z, tr.theme.hexSecondary, 16, 5.4, 1.05);
        this.addShake(0.24);
      }

      if (leapU > 0) {
        const easeOut = 1 - Math.pow(1 - leapU, 3);
        const jumpY = Math.sin(leapU * Math.PI) * 1.42;
        const s =
          leapU < 0.68
            ? 0.12 + (leapU / 0.68) * 1.02
            : 1.14 - ((leapU - 0.68) / 0.32) * 0.14;
        const rotY = Math.PI * 2 * (1 - easeOut);

        this.player.group.position.set(this.player.x, jumpY, this.player.z);
        this.player.group.scale.set(s, s, s);
        this.player.group.rotation.set(0, rotY, 0);

        if (this.pet.isActive() && this.pet.group) {
          const petU = Math.min(1, leapU * 1.06);
          const petEase = 1 - Math.pow(1 - petU, 3);
          const petX = this.player.x + (this.pet.x - this.player.x) * petEase;
          const petZ = this.player.z + (this.pet.z - this.player.z) * petEase;
          const petY = Math.sin(petU * Math.PI) * 1.05;
          const petS = 0.12 + petEase * 0.88;
          this.pet.group.position.set(petX, petY, petZ);
          this.pet.group.scale.set(petS, petS, petS);
          this.pet.group.rotation.set(0, Math.PI * 1.5 * (1 - petEase), 0);
        }
      }

      // Ground-touch shockwave + rune dust on landing
      if (leapU >= 0.90 && !tr.landedFx) {
        tr.landedFx = true;
        this.combat.spawnShockwave(this.player.x, this.player.z, 2.8, tr.theme.hexPrimary, 0.38);
        this.combat.spawnParticles(this.player.x, 0.2, this.player.z, tr.theme.hexSecondary, 12, 4.4, 0.82);
        this.addShake(0.22);
      }

      // Smoothly pull camera back from zoomed arrival view to exact gameplay framing
      this.camPos.x = damp(this.camPos.x, this.player.x, 7.5, dt);
      this.camPos.y = damp(this.camPos.y, tr.targetCamH, 6.5, dt);
      this.camPos.z = damp(this.camPos.z, this.player.z + tr.targetCamD, 7.5, dt);
      this.camLook.x = damp(this.camLook.x, this.player.x, 9, dt);
      this.camLook.z = damp(this.camLook.z, this.player.z, 9, dt);
      const sx = (Math.random() - 0.5) * this.shakeIntensity * 0.8;
      const sz = (Math.random() - 0.5) * this.shakeIntensity * 0.8;
      this.camera.position.set(this.camPos.x + sx, this.camPos.y, this.camPos.z + sz);
      this.camera.lookAt(this.camLook.x, 0.4, this.camLook.z);

      if (tr.t >= tr.exitDur) {
        this.player.group.position.set(this.player.x, 0, this.player.z);
        this.player.group.scale.set(1, 1, 1);
        this.player.group.rotation.set(0, 0, 0);
        if (this.pet.isActive() && this.pet.group) {
          this.pet.group.position.set(this.pet.x, 0, this.pet.z);
          this.pet.group.scale.set(1, 1, 1);
          this.pet.group.rotation.set(0, 0, 0);
        }
        this.portalOverlay.hide();
        // Keep the glowing 3D arrival portal swirling & shrinking behind the player for ~0.95s after landing!
        if (this.arrivalPortal) {
          this.arrivalPortal.group.scale.set(1, 1, 1);
          this.arrivalPortal.closing = true;
        }
        this.portalTransition = null;
        this._updateTutorialUI();
      }
    }
  }

  _spawnArrivalPortal(x, z, primaryHex = 0x63e6be, secondaryHex = 0x4cc9f0) {
    this._clearArrivalPortal();

    const group = new THREE.Group();
    group.position.set(x, 0.06, z);

    const outerRing = new THREE.Mesh(
      new THREE.TorusGeometry(1.75, 0.085, 8, 28),
      new THREE.MeshBasicMaterial({
        color: primaryHex,
        transparent: true,
        opacity: 0.92,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      })
    );
    outerRing.rotation.x = Math.PI / 2;
    group.add(outerRing);

    const innerDisc = new THREE.Mesh(
      new THREE.CircleGeometry(1.52, 24),
      new THREE.MeshBasicMaterial({
        color: secondaryHex,
        transparent: true,
        opacity: 0.44,
        side: THREE.DoubleSide,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      })
    );
    innerDisc.rotation.x = -Math.PI / 2;
    innerDisc.position.y = 0.01;
    group.add(innerDisc);

    const runeRing = new THREE.Mesh(
      new THREE.RingGeometry(0.92, 1.30, 6),
      new THREE.MeshBasicMaterial({
        color: primaryHex,
        transparent: true,
        opacity: 0.66,
        side: THREE.DoubleSide,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      })
    );
    runeRing.rotation.x = -Math.PI / 2;
    runeRing.position.y = 0.03;
    group.add(runeRing);

    const shardsGroup = new THREE.Group();
    const shardGeo = new THREE.OctahedronGeometry(0.13, 0);
    for (let i = 0; i < 8; i++) {
      const angle = (i / 8) * Math.PI * 2;
      const mat = new THREE.MeshBasicMaterial({
        color: i % 2 === 0 ? primaryHex : secondaryHex,
        transparent: true,
        opacity: 0.9,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      });
      const shard = new THREE.Mesh(shardGeo, mat);
      shard.position.set(Math.cos(angle) * 1.62, 0.28 + (i % 2) * 0.22, Math.sin(angle) * 1.62);
      shardsGroup.add(shard);
    }
    group.add(shardsGroup);

    const auraBeam = new THREE.Mesh(
      new THREE.CylinderGeometry(1.36, 1.56, 2.15, 18, 1, true),
      new THREE.MeshBasicMaterial({
        color: primaryHex,
        transparent: true,
        opacity: 0.22,
        side: THREE.DoubleSide,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      })
    );
    auraBeam.position.y = 1.08;
    group.add(auraBeam);

    this.scene.add(group);
    this.arrivalPortal = {
      group,
      outerRing,
      innerDisc,
      runeRing,
      shardsGroup,
      auraBeam,
      life: 0,
      closing: false,
      closeTimer: 0.95,
      closeDuration: 0.95,
    };
  }

  _updateArrivalPortal(dt) {
    const ap = this.arrivalPortal;
    if (!ap) return;

    ap.life += dt;
    ap.outerRing.rotation.z += dt * 2.2;
    ap.runeRing.rotation.z -= dt * 3.6;
    ap.shardsGroup.rotation.y += dt * 2.9;
    ap.shardsGroup.position.y = Math.sin(ap.life * 6.5) * 0.09;

    const pulse = 0.85 + Math.sin(ap.life * 9.0) * 0.15;

    if (ap.closing) {
      ap.closeTimer -= dt;
      const u = Math.max(0, ap.closeTimer / ap.closeDuration);
      const eased = u * u;
      ap.group.scale.set(eased, Math.max(0.01, u), eased);
      ap.auraBeam.material.opacity = 0.22 * eased;
      ap.innerDisc.material.opacity = 0.44 * eased;
      ap.outerRing.material.opacity = 0.92 * u;
      ap.runeRing.material.opacity = 0.66 * u;
      if (ap.closeTimer <= 0) {
        this._clearArrivalPortal();
      }
    } else {
      ap.auraBeam.material.opacity = 0.22 * pulse;
      ap.innerDisc.material.opacity = 0.42 * pulse;
    }
  }

  _clearArrivalPortal() {
    if (!this.arrivalPortal) return;
    this.scene.remove(this.arrivalPortal.group);
    disposeObjectResources(this.arrivalPortal.group);
    this.arrivalPortal = null;
  }

  // ==================== PLAYABLE 3D PANTHEON LOBBY CONTROLLER ====================
  _bindLobbyCanvasPicking() {
    const updatePointer = (e) => {
      const rect = this.canvas.getBoundingClientRect();
      this._lobbyPointer.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      this._lobbyPointer.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
    };

    const pickTarget = () => {
      if (!this.lobby || this.lobby.raycastMeshes.length === 0) return null;
      this._lobbyRaycaster.setFromCamera(this._lobbyPointer, this.camera);
      const hits = this._lobbyRaycaster.intersectObjects(this.lobby.raycastMeshes, false);
      if (hits.length > 0) {
        const ud = hits[0].object?.userData;
        if (ud?.lobbyGodId) return { kind: 'god', id: ud.lobbyGodId };
        if (ud?.lobbyStationId) return { kind: 'station', id: ud.lobbyStationId };
      }
      return null;
    };

    const pickPetTarget = () => {
      if (!this.lobby || !this.save.isPetGardenUnlocked()) return null;
      this._lobbyRaycaster.setFromCamera(this._lobbyPointer, this.camera);
      // 1) Check direct click on the actively accompanying live Pet first!
      if (this.pet?.isActive() && this.pet.group?.visible) {
        const petCenter = new THREE.Vector3(this.pet.x, 0.72, this.pet.z);
        const hitSphere = new THREE.Sphere(petCenter, 1.08);
        if (this._lobbyRaycaster.ray.intersectsSphere(hitSphere)) {
          return this.pet.petId;
        }
      }
      // 2) Check all 4 Pet / Pet Statue pedestals in the West Pet Garden
      if (this.lobby.petRaycastMeshes?.length > 0) {
        const hits = this._lobbyRaycaster.intersectObjects(this.lobby.petRaycastMeshes, false);
        if (hits.length > 0 && hits[0].object?.userData?.lobbyPetId) {
          return hits[0].object.userData.lobbyPetId;
        }
      }
      return null;
    };

    this.canvas.addEventListener('pointermove', (e) => {
      if (e.pointerType === 'touch') return;
      if (this.state !== GAME_STATES.LOBBY) {
        if (this.lobby) {
          this.lobby.hoveredGodId = null;
          this.lobby.hoveredPetId = null;
        }
        this.canvas.style.cursor = '';
        return;
      }
      updatePointer(e);
      if (this.lobbyPhase === 'overview') {
        const hit = pickTarget();
        this.lobby.hoveredGodId = hit?.kind === 'god' ? hit.id : null;
        this.lobby.hoveredPetId = null;
        this.canvas.style.cursor = hit ? 'pointer' : '';
      } else if (this.lobbyPhase === 'roaming' && !this.lobbyInspectedGodId && !this.lobbyInspectedPetId) {
        const petId = pickPetTarget();
        this.lobby.hoveredGodId = null;
        this.lobby.hoveredPetId = petId;
        this.canvas.style.cursor = petId ? 'pointer' : '';
      } else {
        this.lobby.hoveredGodId = null;
        this.lobby.hoveredPetId = null;
        this.canvas.style.cursor = '';
      }
    });

    this.canvas.addEventListener(
      'pointerdown',
      (e) => {
        if (e.pointerType !== 'touch' && e.button !== 0) return;
        if (this.state !== GAME_STATES.LOBBY) return;
        if (
          this.storeOverlayOpen ||
          this.accountOverlayOpen ||
          this.settingsOverlayOpen ||
          this.battlePassOverlayOpen ||
          this.portalTransition
        ) return;
        updatePointer(e);

        // Direct click/tap on a Pet or Pet Statue while walking in the Pet Garden -> Close-up Zoom + Animation!
        if (this.lobbyPhase === 'roaming' && !this.lobbyInspectedGodId && !this.lobbyInspectedPetId) {
          const petId = pickPetTarget();
          if (petId) {
            e.preventDefault();
            e.stopPropagation();
            this.input.resetAll();
            this.sound.ensureContext();
            this.inspectLobbyPet(petId);
            return;
          }
          return;
        }

        if (this.lobbyPhase !== 'overview') return;
        const hit = pickTarget();
        if (!hit) return;
        this.sound.ensureContext();
        this.sound.playUiClick();
        if (hit.kind === 'station' && hit.id === 'store') {
          this.openStoreOverlay('featured');
          return;
        }
        if (hit.kind === 'station' && hit.id === 'tutorial') {
          if (this.save.isShootingGalleryUnlocked()) {
            this._triggerTutorialPortalTransition(this.lobby.tutorialPortalPos);
          }
          return;
        }
        if (hit.kind === 'god') {
          const hitId = hit.id;
          if (this.lobbyInspectedGodId === hitId && this.save.isGodUnlocked(hitId)) {
            // Second click/tap on already-focused God confirms immediately!
            this.sound.playUpgrade();
            this.confirmLobbyGodSelection(hitId);
          } else {
            this.inspectLobbyGod(hitId);
          }
        }
      },
      { capture: true }
    );
  }

  inspectLobbyGod(godId, mode = null) {
    if (!godId || !GODS_DATA[godId]) return;
    this.clearLobbyPetFocus();
    const unlocked = this.save.isGodUnlocked(godId);
    const isSelf = this.lobbyPhase === 'roaming' && this.player?.godId === godId;
    const sameGod = this.lobbyInspectedGodId === godId;

    // Resolve default view mode per approved UX:
    // - Overview / Medallion click -> Compact Quick Card first ('quick')
    // - Roaming "Mi Dios" (self)   -> Full Tabbed Stele ('stele')
    // - Roaming talk to another unlocked God -> ONLY Bottom Cinematic Dialogue Band ('dialogue')!
    // - Roaming locked God statue  -> Compact Quick Card ('quick') with Locked Banner + Ver Ficha / Probar Runa
    let resolvedMode = mode;
    if (!resolvedMode) {
      if (this.lobbyPhase === 'roaming') {
        if (isSelf) resolvedMode = 'stele';
        else if (unlocked) resolvedMode = 'dialogue';
        else resolvedMode = 'quick';
      } else {
        resolvedMode = 'quick';
      }
    }

    this.lobbyInspectedGodId = godId;
    this.lobbyGodViewMode = resolvedMode;
    this.lobbyGodDialogueIndex = sameGod ? this.lobbyGodDialogueIndex + 1 : 0;
    this.lobby.focusedGodId = godId;
    this.input.resetAll();

    const spot = isSelf ? { x: this.player.x, z: this.player.z } : LOBBY_GOD_SPOTS[godId];
    const accentHex = GODS_DATA[godId]?.auraHex || GODS_DATA[godId]?.primaryHex || 0xffd15c;

    if (isSelf && this.player?.model?.root) {
      // Turn your active hero gently toward the close-up camera & burst subtle divine aura sparkles!
      this.player.facingAngle = Math.PI / 2;
      this.player.model.root.rotation.y = 0.14;
      this.combat.spawnShockwave(this.player.x, this.player.z, 2.2, accentHex, 0.34);
      this.combat.spawnParticles(this.player.x, 1.1, this.player.z, accentHex, 12, 4.4, 0.9);
    } else if (spot) {
      this.lobby.triggerGodGreet(godId, 0.65);
      this.combat.spawnShockwave(spot.x, spot.z, unlocked ? 2.1 : 1.9, unlocked ? accentHex : 0xffd15c, 0.34);
      this.combat.spawnParticles(spot.x, 1.15, spot.z, unlocked ? accentHex : 0xffe57f, unlocked ? 12 : 8, 4.0, 0.85);
    }

    this.lobby?.syncSignVisibility?.(this.lobbyPhase, true);
    this.screens.renderLobby();
  }

  openLobbyGodStele(godId = null) {
    const id = godId || this.lobbyInspectedGodId;
    if (!id || !GODS_DATA[id]) return;
    this.lobbyInspectedGodId = id;
    this.lobbyGodViewMode = 'stele';
    this.lobby.focusedGodId = id;
    this.lobby?.syncSignVisibility?.(this.lobbyPhase, true);
    this.screens.renderLobby();
  }

  openLobbyGodDialogue(godId = null) {
    const id = godId || this.lobbyInspectedGodId;
    if (!id || !GODS_DATA[id] || !this.save.isGodUnlocked(id)) return;
    this.lobbyInspectedGodId = id;
    this.lobbyGodViewMode = 'dialogue';
    this.lobby.focusedGodId = id;
    this.lobby?.syncSignVisibility?.(this.lobbyPhase, true);
    this.screens.renderLobby();
  }

  cycleLobbyGodDialogue() {
    const godId = this.lobbyInspectedGodId;
    if (!godId || !this.save.isGodUnlocked(godId)) return;
    this.sound.playUiClick();
    this.lobbyGodDialogueIndex += 1;

    const isSelf = this.lobbyPhase === 'roaming' && this.player?.godId === godId;
    const spot = isSelf ? { x: this.player.x, z: this.player.z } : LOBBY_GOD_SPOTS[godId];
    const accentHex = GODS_DATA[godId]?.auraHex || GODS_DATA[godId]?.primaryHex || 0xffd15c;

    if (!isSelf) {
      this.lobby.triggerGodGreet(godId, 0.58);
    }
    if (spot) {
      this.combat.spawnParticles(spot.x, 1.25, spot.z, accentHex, 10, 3.8, 0.8);
    }
    this.screens.renderLobby();
  }

  closeLobbyGodPanel() {
    this.lobbyInspectedGodId = null;
    this.lobbyGodViewMode = 'none';
    this.lobbyGodDialogueIndex = 0;
    this.lobby.focusedGodId = null;
    this.lobby?.syncSignVisibility?.(this.lobbyPhase, Boolean(this.lobbyInspectedPetId));
    this.screens.renderLobby();
  }

  inspectLobbyPet(petId) {
    if (!petId || !PETS_DATA[petId]) return;
    this.screens.openLobbyModal('pet_garden', petId);
  }

  focusLobbyPet(petId, playAnim = true) {
    if (!petId || !PETS_DATA[petId]) return;
    this.lobbyInspectedPetId = petId;
    if (this.lobby) this.lobby.focusedPetId = petId;

    if (playAnim) {
      const def = PETS_DATA[petId];
      const unlocked = this.save.isPetUnlocked(petId);
      const isLiveActive = unlocked && this.save.getSelectedPet() === petId && this.pet?.isActive();
      const pos = isLiveActive ? { x: this.pet.x, z: this.pet.z } : LOBBY_PET_SPOTS[petId];

      if (isLiveActive) {
        this.pet.triggerInspectAnimation(0.92);
      } else {
        this.lobby?.triggerPetInspectAnim(petId, 0.92);
      }

      if (pos) {
        const fxCol = unlocked ? def.hex || 0x52f29b : 0xf2c14e;
        this.combat.spawnShockwave(pos.x, pos.z, unlocked ? 2.1 : 2.3, fxCol, 0.36);
        this.combat.spawnParticles(pos.x, 0.95, pos.z, fxCol, unlocked ? 14 : 10, 4.4, 0.9);
      }
      this.sound.playUiClick();
    }
  }

  clearLobbyPetFocus() {
    this.lobbyInspectedPetId = null;
    if (this.lobby) {
      this.lobby.focusedPetId = null;
      this.lobby.hoveredPetId = null;
    }
  }

  setLobbyOverviewMode() {
    this.combat.clearAll();
    this.player.group.visible = false;
    this.player.hidePreviews();
    this.pet.clear();
    this.lobbyPhase = 'overview';
    this.lobbyInspectedGodId = null;
    this.lobbyGodViewMode = 'none';
    this.lobbyGodDialogueIndex = 0;
    this.clearLobbyPetFocus();
    this.lobby.focusedGodId = null;
    this.lobby.syncAllGods(this.save, null);
    this.lobby.syncAllPets(this.save);
    this.lobby.syncSignVisibility?.('overview', false);
    this.screens.renderLobby();
  }

  confirmLobbyGodSelection(godId) {
    if (!this.save.isGodUnlocked(godId)) return false;

    const alreadyControllingSame = this.lobbyPhase === 'roaming' && this.player.godId === godId;

    // When switching to a different God, ALWAYS discard the previous God's starter weapon (both base & Lv.5 forged!).
    // Only preserve a genuine weapon obtained from the Prayer Statue or Shooting Gallery Merchant during this Lobby visit.
    let carryExtraWeapon = null;
    if (!alreadyControllingSame && this.player.weapons) {
      for (const w of this.player.weapons) {
        if (w && (w._lobbyAcquired || (this.lobbyPrayerUsed && !this._isStarterWeapon(w)))) {
          carryExtraWeapon = { ...w };
          break;
        }
      }
    }

    this.save.setSelectedGod(godId);
    this.lobbyInspectedGodId = null;
    this.lobbyGodViewMode = 'none';
    this.lobby.focusedGodId = null;

    if (!alreadyControllingSame) {
      this.combat.clearAll();
      this.lobby.clearStarterGroundWeapons();
      const prog = this.save.getGodProgress(godId);
      const spot = LOBBY_GOD_SPOTS[godId] || { x: 0, z: 3.4 };
      this.player.initForRun(
        godId,
        prog.level,
        prog.weaponUpgraded,
        { x: spot.x, z: spot.z },
        prog.ascended,
        this._getPlayerCosmetics(godId, false)
      );
      if (carryExtraWeapon) {
        this.player.weapons[1] = carryExtraWeapon;
      }
      this.player.activeSlot = 0;
      this.player._refreshWeaponVisual();
      this.lobby.syncAllGods(this.save, godId);
      this.lobby.syncAllPets(this.save);
      this.syncActivePetCompanion(spot.x, spot.z);
      this.combat.spawnShockwave(spot.x, spot.z, 2.4, 0x63e6be, 0.35);
      this.combat.spawnParticles(spot.x, 1.0, spot.z, 0xffe066, 14, 5.4, 1.0);
      this.showAnnouncement(`⚔ ¡${GODS_DATA[godId].name} LISTO! · EXPLORA EL SALÓN O CRUZA EL PORTAL NORTE`, 2.4);
    } else {
      this.refreshActivePlayerCosmetics(godId, { syncCloud: false });
    }

    this.lobbyPhase = 'roaming';
    this.lobby.syncSignVisibility?.('roaming', false);
    this.input.resetAll();
    this.screens.renderLobby();
    return true;
  }

  /**
   * Option B Divine Trial Rune activation: spends 1 Trial Rune immediately to play a locked God at Lv.1
   * (base starter weapon, non-ascended) for 1 full incursion (normal Revive supported).
   */
  activateTrialGodInLobby(godId) {
    if (!godId || !GODS_DATA[godId] || this.save.isGodUnlocked(godId)) return false;

    const alreadyArmed = this.lobbyTrialGodId === godId;
    const alreadyControllingSame =
      alreadyArmed && this.lobbyPhase === 'roaming' && this.player.godId === godId;

    if (!alreadyArmed) {
      if (!this.save.spendTrialRune()) {
        this.sound.playTrapWarning();
        return false;
      }
      this.lobbyTrialGodId = godId;
    }

    // Discard any previous God's starter weapon; keep only Prayer/Merchant lobby weapons
    let carryExtraWeapon = null;
    if (!alreadyControllingSame && this.player.weapons) {
      for (const w of this.player.weapons) {
        if (w && (w._lobbyAcquired || (this.lobbyPrayerUsed && !this._isStarterWeapon(w)))) {
          carryExtraWeapon = { ...w };
          break;
        }
      }
    }

    this.lobbyInspectedGodId = null;
    this.lobbyGodViewMode = 'none';
    this.lobby.focusedGodId = null;

    if (!alreadyControllingSame) {
      this.combat.clearAll();
      this.lobby.clearStarterGroundWeapons();
      const spot = LOBBY_GOD_SPOTS[godId] || { x: 0, z: 3.4 };
      // Strictly Level 1, base starter weapon, NOT ascended!
      this.player.initForRun(godId, 1, false, { x: spot.x, z: spot.z }, false, this._getPlayerCosmetics(godId, true));
      if (carryExtraWeapon) {
        this.player.weapons[1] = carryExtraWeapon;
      }
      this.player.activeSlot = 0;
      this.player._refreshWeaponVisual();
      this.lobby.syncAllGods(this.save, godId);
      this.lobby.syncAllPets(this.save);
      this.syncActivePetCompanion(spot.x, spot.z);
      this.combat.spawnShockwave(spot.x, spot.z, 3.0, 0x38d9f5, 0.48);
      this.combat.spawnParticles(spot.x, 1.2, spot.z, 0x38d9f5, 22, 6.4, 1.25);
      this.combat.spawnParticles(spot.x, 1.2, spot.z, 0xffe066, 12, 5.2, 1.0);
      this.sound.playUpgrade();
      const en = isEnglish();
      this.showAnnouncement(
        en
          ? `🎟️ TRIAL MODE: ${GODS_DATA[godId].name} (LV.1) · ENTER THE PORTAL FOR 1 INCURSION!`
          : `🎟️ MODO PRUEBA: ${GODS_DATA[godId].name} (NV.1) · ¡CRUZA EL PORTAL PARA 1 INCURSIÓN!`,
        3.0
      );
    }

    this.lobbyPhase = 'roaming';
    this.input.resetAll();
    this.screens.renderLobby();
    this.hud.update(0, this.player, this.lobby, [], null, null, this.getCombatSettings().label, 0, 0, 0, null);
    return true;
  }

  upgradeGodInLobby(godId) {
    if (!this.save.upgradeGod(godId)) return false;
    this.sound.playUpgrade();
    const prog = this.save.getGodProgress(godId);
    const spot = LOBBY_GOD_SPOTS[godId];
    const activeRoaming = this.lobbyPhase === 'roaming' ? this.player.godId : null;

    if (this.lobbyPhase === 'roaming' && this.player.godId === godId) {
      this.player.rebuildForProgress(
        prog.level,
        prog.weaponUpgraded,
        prog.ascended,
        this._getPlayerCosmetics(godId, false)
      );
      this.combat.spawnShockwave(this.player.x, this.player.z, 2.6, 0x63e6be, 0.38);
      this.combat.spawnParticles(this.player.x, 1.2, this.player.z, 0xffe066, 16, 5.8, 1.05);
      this.spawnFloatingText(this.player.x, 2.35, this.player.z, `⬆ NIVEL ${prog.level}!`, 'crit');
    } else if (spot) {
      this.combat.spawnShockwave(spot.x, spot.z, 2.5, 0x63e6be, 0.38);
      this.combat.spawnParticles(spot.x, 1.2, spot.z, 0xffe066, 16, 5.8, 1.05);
    }
    // Always re-sync all statues too so ready-to-buy auras reflect updated Essence!
    this.lobby.syncAllGods(this.save, activeRoaming);
    this.screens.renderLobby();
    return true;
  }

  /**
   * Awakens a locked God statue in the Pantheon Great Hall via Divine Essence (and completed task if required):
   * triggers a full Forge-style in-world Awakening Cinematic — if roaming, your current God walks right up
   * before the statue; camera zooms in dramatically as the statue charges & trembles, then a massive sky bolt
   * shatters the stone into the living God!
   */
  unlockGodInLobby(godId) {
    const def = GODS_DATA[godId];
    const spot = LOBBY_GOD_SPOTS[godId];
    if (!def || !this.save.unlockGod(godId)) {
      this.sound.playTrapWarning();
      return false;
    }

    const boltColor = spot?.boltColor || def.auraHex || 0xffe066;

    // Fallback instant unlock when triggered from Sanctuary diorama
    if (this.state === GAME_STATES.SANCTUARY || !spot || !this.lobby) {
      this.sound.playDivineForgeBolt(true);
      this.addShake(0.68);
      this.showAnnouncement(`⚡ ¡${def.name} HA DESPERTADO EN EL GRAN SALÓN DEL PANTEÓN!`, 2.8);
      if (this.state === GAME_STATES.SANCTUARY) {
        const prog = this.save.getGodProgress(godId);
        this.sanctuary.setGod(godId, prog.weaponUpgraded, prog.ascended, prog.level);
        this.screens.renderSanctuary();
      }
      return true;
    }

    // Enter dramatic Forge-style Awakening Cinematic inside the Pantheon Lobby!
    const returnPhase = this.lobbyPhase === 'roaming' ? 'roaming' : 'overview';
    const activeRoamingGodId = returnPhase === 'roaming' ? this.player.godId : null;

    // Keep the target statue visually petrified until the lightning bolt shatters it mid-cinematic!
    this.lobby.syncAllGods(this.save, activeRoamingGodId, godId);
    this.lobby.syncAllPets(this.save);

    // Compute a clean approach spot ~2.35m in front of the statue where the player's God stands to witness it!
    const standPos = {
      x: spot.x + Math.sin(spot.facing) * 2.35,
      z: spot.z + Math.cos(spot.facing) * 2.35,
    };
    this.lobby.resolveEntityCollision(standPos, this.player.radius);

    this.lobbyPhase = 'cinematic';
    this.lobbyInspectedGodId = null;
    this.lobby.focusedGodId = godId;
    this.input.resetAll();
    this.player.hidePreviews();

    this.awakenCinematic = {
      godId,
      returnPhase,
      activeRoamingGodId,
      spotX: spot.x,
      spotZ: spot.z,
      boltColor,
      walkStartX: this.player.x,
      walkStartZ: this.player.z,
      walkTargetX: standPos.x,
      walkTargetZ: standPos.z,
      timer: 0,
      duration: 2.25,
      chargeStarted: false,
      boltFired: false,
    };

    this.sound.playTrapWarning();
    this.screens.renderLobby();
    return true;
  }

  _updateAwakenCinematic(dt) {
    const ac = this.awakenCinematic;
    if (!ac) return;
    ac.timer += dt;

    const isRoaming = ac.returnPhase === 'roaming';
    const def = GODS_DATA[ac.godId];

    // Phase 1 (0.0s -> 0.55s): If walking in the Hall, your active God walks smoothly up before the statue!
    if (ac.timer < 0.55) {
      if (isRoaming && this.player.model) {
        const rawP = clamp(ac.timer / 0.55, 0, 1);
        const ease = rawP * rawP * (3 - 2 * rawP);
        this.player.x = ac.walkStartX + (ac.walkTargetX - ac.walkStartX) * ease;
        this.player.z = ac.walkStartZ + (ac.walkTargetZ - ac.walkStartZ) * ease;
        this.player.group.position.set(this.player.x, 0, this.player.z);

        const lookAng = Math.atan2(ac.spotZ - this.player.z, ac.spotX - this.player.x);
        this.player.facingAngle = lookAng;
        this.player.model.root.rotation.y = Math.PI / 2 - lookAng;
        const walkStep = ac.timer * 14.0;
        this.player.model.bodyGroup.position.y = Math.abs(Math.sin(walkStep)) * 0.14;
        this.player.model.leftLeg.rotation.x = Math.sin(walkStep) * 0.52;
        this.player.model.rightLeg.rotation.x = -Math.sin(walkStep) * 0.52;
      }
      if (Math.random() < dt * 16) {
        const a = Math.random() * Math.PI * 2;
        this.combat.spawnParticles(
          ac.spotX + Math.cos(a) * 1.1,
          0.7 + Math.random() * 1.4,
          ac.spotZ + Math.sin(a) * 1.1,
          ac.boltColor,
          1,
          2.6,
          0.8
        );
      }
    } else if (!ac.boltFired && ac.timer < 0.96) {
      // Phase 2 (0.55s -> 0.96s): Player faces the statue while divine energy surges & the stone trembles!
      if (isRoaming && this.player.model) {
        this.player.x = ac.walkTargetX;
        this.player.z = ac.walkTargetZ;
        this.player.group.position.set(this.player.x, 0, this.player.z);
        const lookAng = Math.atan2(ac.spotZ - this.player.z, ac.spotX - this.player.x);
        this.player.facingAngle = lookAng;
        this.player.model.root.rotation.y = Math.PI / 2 - lookAng;
        this.player.model.bodyGroup.position.y = 0;
        this.player.model.leftLeg.rotation.x = 0;
        this.player.model.rightLeg.rotation.x = 0;
      }

      if (!ac.chargeStarted) {
        ac.chargeStarted = true;
        this.combat.spawnShockwave(ac.spotX, ac.spotZ, 3.2, ac.boltColor, 0.38);
        this.sound.playShieldRegen();
      }
      const chargeP = clamp((ac.timer - 0.55) / 0.41, 0, 1);
      this.lobby.setStatueShake(ac.godId, 0.04 + chargeP * 0.15);
      if (Math.random() < dt * 36) {
        const a = Math.random() * Math.PI * 2;
        const r = 1.4 - chargeP * 0.8;
        this.combat.spawnParticles(
          ac.spotX + Math.cos(a) * r,
          0.8 + Math.random() * 1.6,
          ac.spotZ + Math.sin(a) * r,
          Math.random() < 0.55 ? ac.boltColor : 0xffe57f,
          2,
          4.2,
          0.95
        );
      }
    }

    // Phase 3 (0.96s): MASSIVE SKY LIGHTNING BOLT shatters the stone monument & awakens the living God!
    if (!ac.boltFired && ac.timer >= 0.96) {
      ac.boltFired = true;
      this.lobby.setStatueShake(ac.godId, 0);
      this.lobby.spawnSkyBolt(ac.spotX, ac.spotZ, ac.boltColor, 1.55);
      this.sound.playDivineForgeBolt(true);
      this.addShake(0.88);
      this.triggerAbilityFlash();

      // Shatter stone statue -> living God + re-evaluate ready-to-buy glows on all remaining statues!
      this.lobby.syncAllGods(this.save, ac.activeRoamingGodId, null);
      this.lobby.triggerGodCelebrate(ac.godId, 0.72);

      // Dramatic stone-shatter debris + radiant divine sparks + dual shockwaves!
      this.combat.spawnShockwave(ac.spotX, ac.spotZ, 4.8, ac.boltColor, 0.54);
      this.combat.spawnShockwave(ac.spotX, ac.spotZ, 2.8, 0xffe57f, 0.36);
      this.combat.spawnParticles(ac.spotX, 1.2, ac.spotZ, 0x8e99a8, 22, 7.6, 1.2);
      this.combat.spawnParticles(ac.spotX, 1.1, ac.spotZ, 0x5c6572, 12, 6.2, 1.05);
      this.combat.spawnParticles(ac.spotX, 1.5, ac.spotZ, ac.boltColor, 30, 8.6, 1.35);
      this.combat.spawnParticles(ac.spotX, 1.7, ac.spotZ, 0xffffff, 16, 6.4, 1.1);

      this.spawnFloatingText(ac.spotX, 2.75, ac.spotZ, `⚡ ¡${def?.name || 'DIOS'} DESPERTADO!`, 'crit');
      this.showAnnouncement(`⚡ ¡${def?.name || 'DIOS'} HA DESPERTADO EN EL GRAN SALÓN DEL PANTEÓN!`, 3.0);
    }

    // Phase 4 (2.25s): End cinematic & return smoothly to roaming or overview (with newly awakened God focused!)
    if (ac.timer >= ac.duration) {
      const targetGod = ac.godId;
      const returnPhase = ac.returnPhase;
      this.awakenCinematic = null;
      this.lobbyPhase = returnPhase;
      if (returnPhase === 'overview') {
        this.lobbyInspectedGodId = targetGod;
        this.lobbyGodViewMode = 'quick';
        this.lobby.focusedGodId = targetGod;
      } else {
        this.lobbyGodViewMode = 'none';
        this.lobby.focusedGodId = null;
      }
      this.lobby?.syncSignVisibility?.(this.lobbyPhase, Boolean(this.lobbyInspectedGodId));
      this.screens.renderLobby();
    }
  }

  // ==================== SUPREME FORGER ANVIL + SKY LIGHTNING EVOLUTION CINEMATIC ====================
  triggerForgerEvolution(kind = 'weapon') {
    const godId = this.player.godId || this.save.data.selectedGod;
    if (!this.save.isGodUnlocked(godId)) {
      this.sound.playTrapWarning();
      return false;
    }
    const ok = kind === 'ascend' ? this.save.ascendGod(godId) : this.save.forgeWeapon(godId);
    if (!ok) {
      this.sound.playTrapWarning();
      return false;
    }

    const upgW = getStarterWeapon(godId, true);
    const spot = LOBBY_GOD_SPOTS[godId];
    const boltColor =
      kind === 'ascend'
        ? (spot?.boltColor || 0xffd15c)
        : (upgW?.color || spot?.boltColor || 0xffd15c);

    // Close modal & enter dramatic in-world Forging Cinematic!
    this.screens.closeLobbyModal();
    this.lobbyPhase = 'cinematic';
    this.lobbyInspectedGodId = null;
    this.lobbyGodViewMode = 'none';
    this.input.resetAll();
    this.player.hidePreviews();

    // Position the God right inside the golden Forging Circle facing the Supreme Forger's Anvil
    this.player.x = this.lobby.forgeSpot.x;
    this.player.z = this.lobby.forgeSpot.z;
    this.player.facingAngle = Math.atan2(
      this.lobby.forgerPos.z - this.player.z,
      this.lobby.forgerPos.x - this.player.x
    );
    this.player.group.position.set(this.player.x, 0, this.player.z);
    if (this.player.model?.root) {
      this.player.model.root.rotation.y = Math.atan2(
        this.lobby.forgerPos.x - this.player.x,
        this.lobby.forgerPos.z - this.player.z
      );
    }

    this.forgeCinematic = {
      godId,
      kind, // 'weapon' | 'ascend'
      timer: 0,
      duration: 2.15,
      struckAnvil: false,
      boltFired: false,
      boltColor,
    };

    this.sound.playTrapWarning();
    this.screens.renderLobby();
    return true;
  }

  _updateForgeCinematic(dt) {
    const fc = this.forgeCinematic;
    if (!fc) return;
    fc.timer += dt;

    const anvilPos = this.lobby.getForgerAnvilWorldPos();

    // Phase 1 (0.0s -> 0.55s): Forger raises colossal hammer overhead with gathering golden sparks
    if (fc.timer < 0.55) {
      const p = fc.timer / 0.55;
      const ease = p * p;
      this.lobby.setForgerHammerPose(-0.35 - ease * 1.95);
      if (Math.random() < dt * 22) {
        this.combat.spawnParticles(anvilPos.x, anvilPos.y + 0.15, anvilPos.z, 0xffd15c, 2, 3.6, 0.7);
      }
    } else if (fc.timer < 0.78) {
      // Phase 2 (0.55s -> 0.78s): SMASH hammer down onto the Runic Anvil!
      const p = Math.min(1, (fc.timer - 0.55) / 0.11);
      this.lobby.setForgerHammerPose(-2.30 + p * 3.05);
      if (!fc.struckAnvil && fc.timer >= 0.62) {
        fc.struckAnvil = true;
        this.sound.playAnvilStrike();
        this.addShake(0.78);
        this.combat.spawnShockwave(anvilPos.x, anvilPos.z, 4.2, 0xffb703, 0.42);
        this.combat.spawnParticles(anvilPos.x, anvilPos.y + 0.2, anvilPos.z, 0xffe066, 28, 8.2, 1.3);
        this.combat.spawnParticles(anvilPos.x, anvilPos.y + 0.2, anvilPos.z, 0xff6200, 16, 6.6, 1.1);
        this.spawnFloatingText(anvilPos.x, 2.6, anvilPos.z, '🔨 ¡CLANG DIVINO!', 'gold');
      }
    } else {
      // Hold strike briefly then ease hammer back
      const rec = Math.min(1, (fc.timer - 0.78) / 0.9);
      this.lobby.setForgerHammerPose(0.75 - rec * 1.10);
    }

    // Phase 3 (0.76s): Sky Lightning Bolt matching the God's Weapon / Divinity color strikes our God & evolves model live!
    if (!fc.boltFired && fc.timer >= 0.76) {
      fc.boltFired = true;
      const prog = this.save.getGodProgress(fc.godId);
      const isAsc = fc.kind === 'ascend';

      this.lobby.spawnSkyBolt(this.player.x, this.player.z, fc.boltColor, isAsc ? 1.5 : 1.18);
      this.sound.playDivineForgeBolt(isAsc);
      this.addShake(isAsc ? 0.85 : 0.65);
      this.triggerAbilityFlash();

      // Live 3D evolution transformation!
      this.player.rebuildForProgress(
        prog.level,
        prog.weaponUpgraded,
        prog.ascended,
        this._getPlayerCosmetics(fc.godId, false)
      );
      this.lobby.syncTowerObelisk(this.save);
      this.lobby.syncDifficultyVisuals(this.save);

      this.combat.spawnShockwave(this.player.x, this.player.z, isAsc ? 5.2 : 3.8, fc.boltColor, 0.52);
      this.combat.spawnParticles(this.player.x, 1.3, this.player.z, fc.boltColor, 32, 8.4, 1.35);
      this.combat.spawnParticles(this.player.x, 1.6, this.player.z, 0xffffff, 16, 6.2, 1.1);

      const godName = GODS_DATA[fc.godId]?.name || 'DIOS';
      const upgW = getStarterWeapon(fc.godId, true);
      if (isAsc) {
        const ascTitle = GODS_DATA[fc.godId]?.ascension?.title || 'FORMA SUPREMA';
        this.spawnFloatingText(this.player.x, 2.75, this.player.z, '👑 ¡ASCENSIÓN SUPREMA!', 'crit');
        this.showAnnouncement(`👑 ¡${godName} HA ALCANZADO ${ascTitle.toUpperCase()}! · TORRE INFINITA ACTIVA`, 3.4);
      } else {
        this.spawnFloatingText(this.player.x, 2.65, this.player.z, `★ ${upgW.name.toUpperCase()}!`, 'crit');
        this.showAnnouncement(`🔨 ¡ARMA EVOLUCIONADA: ${upgW.name.toUpperCase()}!`, 2.8);
      }
    }

    // End cinematic -> return smoothly to roaming control!
    if (fc.timer >= fc.duration) {
      this.forgeCinematic = null;
      this.lobbyPhase = 'roaming';
      this.screens.renderLobby();
    }
  }

  // ==================== PRAYER STATUE (UNLOCK + 5 LEVELS + FREE 1x WEAPON BOLT) ====================
  unlockPrayerStatueInLobby() {
    if (!this.save.unlockPrayerStatue()) {
      this.sound.playTrapWarning();
      return false;
    }
    this.lobby.syncPrayerStatue(this.save);
    const p = this.lobby.prayerStatuePos;
    this.lobby.spawnSkyBolt(p.x, p.z, 0x63e6be, 1.05);
    this.sound.playDivineForgeBolt(false);
    this.addShake(0.45);
    this.combat.spawnShockwave(p.x, p.z, 3.6, 0x63e6be, 0.45);
    this.combat.spawnParticles(p.x, 1.4, p.z, 0xffe066, 22, 6.8, 1.15);
    this.screens.renderLobby();
    this.screens.renderPrayerModal();
    return true;
  }

  upgradePrayerStatueInLobby() {
    if (!this.save.upgradePrayerStatue()) {
      this.sound.playTrapWarning();
      return false;
    }
    this.lobby.syncPrayerStatue(this.save);
    const st = this.save.getPrayerStatueState();
    const p = this.lobby.prayerStatuePos;
    const boltHex = st.level >= 5 ? 0xff9f1c : st.level >= 3 ? 0xc77dff : 0x4cc9f0;
    this.lobby.spawnSkyBolt(p.x, p.z, boltHex, st.level >= 5 ? 1.35 : 1.05);
    this.sound.playDivineForgeBolt(st.level >= 5);
    this.addShake(0.48);
    this.combat.spawnShockwave(p.x, p.z, 3.8, boltHex, 0.45);
    this.combat.spawnParticles(p.x, 1.6, p.z, boltHex, 24, 7.2, 1.2);
    this.screens.renderLobby();
    this.screens.renderPrayerModal();
    return true;
  }

  triggerPrayerStatueCast() {
    const st = this.save.getPrayerStatueState();
    if (!st.unlocked || this.lobbyPrayerUsed) {
      this.sound.playTrapWarning();
      return null;
    }

    this.lobbyPrayerUsed = true;
    this.screens.closeLobbyModal();

    const equippedIds = this.player.weapons.filter(Boolean).map((w) => w.id);
    const weapon = rollPrayerWeapon(st.level, equippedIds, this.save);
    weapon._lobbyAcquired = true;
    const rInfo = RARITY_INFO[weapon.rarity] || RARITY_INFO.common;
    const drop = this.lobby.prayerDropSpot;

    this.lobby.clearGroundWeapons();
    this.lobby.spawnSkyBolt(drop.x, drop.z, rInfo.hex, weapon.rarity === 'legendary' ? 1.45 : 1.1);
    this.sound.playDivineForgeBolt(weapon.rarity === 'legendary');
    this.addShake(weapon.rarity === 'legendary' ? 0.72 : 0.48);
    this.combat.spawnShockwave(drop.x, drop.z, 3.6, rInfo.hex, 0.45);
    this.combat.spawnParticles(drop.x, 1.0, drop.z, rInfo.hex, 24, 6.8, 1.2);

    this.lobby.spawnGroundWeapon(weapon, drop.x, drop.z);
    this.spawnFloatingText(drop.x, 2.4, drop.z, `⚡ ${weapon.name} (${rInfo.label})`, weapon.rarity === 'legendary' ? 'crit' : 'gold');
    this.showAnnouncement(`⚡ ¡PLEGARIA CONCEDIDA: ${weapon.name.toUpperCase()} (${rInfo.label})!`, 2.6);
    return weapon;
  }

  // ==================== SHOOTING GALLERY: MERCHANT ESSENCE WEAPON PURCHASE ====================
  buyLobbyMerchantWare(index) {
    const ware = this.lobby.merchantWares?.[index];
    if (!ware || ware.sold || !ware.weapon) {
      this.sound.playTrapWarning();
      return false;
    }
    if (!this.save.spendEssence(ware.cost)) {
      this.sound.playTrapWarning();
      this.spawnFloatingText(ware.x, 2.35, ware.z, `Falta ◈ ${ware.cost}`, 'player-dmg');
      this.showAnnouncement(`◈ ESENCIA INSUFICIENTE (NECESITAS ◈ ${ware.cost})`, 1.8);
      return false;
    }

    const boughtWeapon = { ...ware.weapon, _lobbyAcquired: true };
    const rInfo = RARITY_INFO[boughtWeapon.rarity] || RARITY_INFO.common;
    this.lobby.markMerchantWareSold(index);
    this.sound.playUpgrade();
    this.combat.spawnShockwave(ware.x, ware.z, 2.8, rInfo.hex, 0.38);
    this.combat.spawnParticles(ware.x, 1.2, ware.z, rInfo.hex, 20, 6.2, 1.15);

    const hasEmptyHand = !this.player.weapons[0] || !this.player.weapons[1];
    if (hasEmptyHand) {
      // Free hand -> equip immediately!
      this.acquireWeaponDirect(boughtWeapon);
      this.showAnnouncement(`🏪 ¡COMPRADA Y EQUIPADA: ${boughtWeapon.name.toUpperCase()} (◈ ${ware.cost})!`, 2.4);
    } else {
      // Both hands full -> drop cleanly in front of the Merchant pedestals for pickup/swap!
      const drop = this.lobby.merchantDropSpot;
      const offsetX = index === 0 ? -0.85 : 0.85;
      this.lobby.spawnGroundWeapon(boughtWeapon, drop.x + offsetX, drop.z);
      this.spawnFloatingText(drop.x + offsetX, 2.3, drop.z, `🏪 ${boughtWeapon.name} (En suelo)`, 'gold');
      this.showAnnouncement(`🏪 ¡COMPRADA: ${boughtWeapon.name.toUpperCase()}! (Manos llenas · dejada en el suelo)`, 2.5);
    }
    this.screens.renderLobby();
    return true;
  }

  // ==================== LOBBY INTERACTABLES & PORTALS ====================
  _findNearestLobbyInteractable() {
    const p = this.player;
    const rad = PLAYER_CONFIG.INTERACT_RADIUS + 0.55;
    const en = isEnglish();

    // 1) Dropped Ground Weapons in Lobby (Prayer Statue or Merchant overflow — shows compact comparison card!)
    let bestGround = null;
    let bestGroundDist = rad;
    for (const gw of this.lobby.groundWeapons) {
      const d = dist2D(p.x, p.z, gw.x, gw.z);
      if (d <= bestGroundDist) {
        bestGroundDist = d;
        bestGround = gw;
      }
    }
    if (bestGround) {
      const w = locWeapon(bestGround.weapon);
      const emptySlot = !p.weapons[0] ? 0 : !p.weapons[1] ? 1 : -1;
      const heldRaw = p.getActiveWeapon();
      const held = heldRaw ? locWeapon(heldRaw) : null;
      return {
        type: 'lobby_ground_weapon',
        target: bestGround,
        label:
          emptySlot !== -1
            ? en
              ? `Pick up ${w.name} (Hand ${emptySlot + 1})`
              : `Tomar ${w.name} (Mano ${emptySlot + 1})`
            : en
            ? `Swap: ${w.name} (⇄ ${held ? held.name : 'In hand'})`
            : `Cambiar: ${w.name} (⇄ ${held ? held.name : 'En mano'})`,
        previewWeapon: { weapon: bestGround.weapon, source: 'ground' },
      };
    }

    // 2) Interactive Lobby Stations (nearest wins)
    const candidates = [
      {
        type: 'lobby_forger',
        x: this.lobby.forgerPos.x + 0.8,
        z: this.lobby.forgerPos.z + 1.1,
        r: 3.15,
        label: t('lobby.interactForger'),
      },
      {
        type: 'lobby_prayer',
        x: this.lobby.prayerStatuePos.x + 0.6,
        z: this.lobby.prayerStatuePos.z,
        r: 2.95,
        label: (() => {
          const st = this.save.getPrayerStatueState();
          if (!st.unlocked) return en ? '🗿 Prayer Statue (Unlock · ◈ 100)' : '🗿 Estatua de la Plegaria (Desbloquear · ◈ 100)';
          return this.lobbyPrayerUsed
            ? en
              ? `🗿 Prayer Statue (Lv. ${st.level}/5 · Upgrade)`
              : `🗿 Estatua de la Plegaria (Nv. ${st.level}/5 · Mejorar)`
            : en
            ? `🗿 Prayer Statue (Lv. ${st.level}/5 · Free Prayer!)`
            : `🗿 Estatua de la Plegaria (Nv. ${st.level}/5 · ¡Plegaria Gratis!)`;
        })(),
      },
      {
        type: 'lobby_difficulty',
        x: this.lobby.difficultyPedestalPos.x,
        z: this.lobby.difficultyPedestalPos.z,
        r: 2.45,
        label: t('lobby.interactDifficulty'),
      },
      {
        type: 'lobby_campaign_portal',
        x: this.lobby.campaignPortalPos.x,
        z: this.lobby.campaignPortalPos.z,
        r: 2.55,
        label: !this.save.isTutorialCompleted()
          ? en
            ? '🎓 Tutorial Portal — Start Interactive Training'
            : '🎓 Portal del Tutorial — Iniciar Entrenamiento'
          : en
          ? '⛩ Grand Ascension Portal — Start Run'
          : '⛩ Gran Portal de Ascensión — Iniciar Incursión',
      },
      {
        type: 'lobby_tower_portal',
        x: this.lobby.towerObeliskPos.x,
        z: this.lobby.towerObeliskPos.z,
        r: 2.55,
        label: this.save.hasAnyAscendedGod()
          ? t('lobby.interactTowerPortal', { floor: this.save.data.stats.bestTowerFloor || 0 })
          : t('lobby.interactTowerLocked'),
      },
      {
        type: 'lobby_chronicles',
        x: this.lobby.boardPos.x,
        z: this.lobby.boardPos.z + 0.6,
        r: 2.65,
        label: t('lobby.interactChronicles'),
      },
      {
        type: 'lobby_store',
        x: this.lobby.storeStallPos.x - 0.55,
        z: this.lobby.storeStallPos.z + 0.95,
        r: 2.85,
        label: t('lobby.interactStore'),
      },
    ];

    const galleryUnlocked = this.save.isShootingGalleryUnlocked();
    const gardenUnlocked = this.save.isPetGardenUnlocked();

    if (galleryUnlocked) {
      candidates.push(
        {
          type: 'lobby_tutorial_portal',
          x: this.lobby.tutorialPortalPos.x,
          z: this.lobby.tutorialPortalPos.z,
          r: 2.35,
          label: en
            ? '🎓 Pantheon Tutorial — Practice Mechanics (8 Rooms)'
            : '🎓 Tutorial del Panteón — Practicar Mecánicas (8 Salas)',
        },
        {
          type: 'lobby_merchant',
          x: this.lobby.merchantPos.x,
          z: this.lobby.merchantPos.z + 0.75,
          r: 2.35,
          label: t('lobby.interactMerchant'),
        },
        {
          type: 'lobby_weapon_codex',
          x: this.lobby.weaponCodexPos.x,
          z: this.lobby.weaponCodexPos.z,
          r: 2.55,
          label: en ? '📖 Open Weapon Codex (Catalog & Stats)' : '📖 Abrir Códice de Armas (Catálogo y Estadísticas)',
        },
        {
          type: 'lobby_forge_bench',
          x: this.lobby.forgeBenchPos.x,
          z: this.lobby.forgeBenchPos.z + 0.65,
          r: 2.75,
          label: t('lobby.interactForgeSoon'),
        }
      );

      // Add the 2 Rotating Shooting Gallery Merchant Weapon Pedestals!
      for (const ware of this.lobby.merchantWares || []) {
        if (!ware || ware.sold || !ware.weapon) continue;
        const canBuy = this.save.data.essence >= ware.cost;
        const freeHand = !p.weapons[0] || !p.weapons[1];
        const locW = locWeapon(ware.weapon);
        candidates.push({
          type: 'lobby_merchant_ware',
          target: ware,
          x: ware.x,
          z: ware.z,
          r: 2.05,
          label: canBuy
            ? en
              ? `◈ ${ware.cost} · Buy ${locW.name}${freeHand ? ' (Equip)' : ' (Drop)'}`
              : `◈ ${ware.cost} · Comprar ${locW.name}${freeHand ? ' (Equipar)' : ' (Al suelo)'}`
            : en
            ? `◈ ${ware.cost} · ${locW.name} (Not enough Essence)`
            : `◈ ${ware.cost} · ${locW.name} (Esencia insuficiente)`,
          previewWeapon: {
            weapon: ware.weapon,
            source: 'lobby_shop',
            cost: ware.cost,
            canBuy,
          },
        });
      }
    } else {
      candidates.push({
        type: 'lobby_locked_gallery',
        x: this.lobby.galleryArchPos.x - 0.65,
        z: this.lobby.galleryArchPos.z,
        r: 2.85,
        label: en
          ? '🔒 Shooting Gallery Locked — Clear Campaign (3-3) once to unlock'
          : '🔒 Galería de Tiro Bloqueada — Completa la Campaña (3-3) para abrir',
      });
    }

    if (gardenUnlocked) {
      candidates.push(
        {
          type: 'lobby_pet_tree',
          x: this.lobby.gardenTreePos.x,
          z: this.lobby.gardenTreePos.z,
          r: 3.45,
          label: t('lobby.interactPetTree'),
        },
        {
          type: 'lobby_pet_board',
          x: this.lobby.petBoardPos.x,
          z: this.lobby.petBoardPos.z,
          r: 2.35,
          label: t('lobby.interactGardenArch'),
        }
      );

      // Add all 4 dispersed Pet Statues / Living Pets inside the West Pet Garden!
      for (const petId of PET_IDS) {
        const spot = LOBBY_PET_SPOTS[petId];
        const def = locPet(petId);
        if (!spot || !def) continue;
        const prog = this.save.getPetProgress(petId);
        const isEq = this.save.getSelectedPet() === petId;
        candidates.push({
          type: 'lobby_pet',
          target: petId,
          x: spot.x,
          z: spot.z,
          r: 2.45,
          label: !prog.unlocked
            ? t('lobby.interactPetStatue', { name: def.name, cost: 1000 })
            : isEq
            ? en
              ? `🐾 ${def.name} (Active · Lv.${prog.level}/5 · Inspect / Upgrade)`
              : `🐾 ${def.name} (Activa · Nv.${prog.level}/5 · Ver / Mejorar)`
            : t('lobby.interactPetInspect', { icon: def.icon, name: def.name, lv: prog.level }),
        });
      }
    } else {
      candidates.push({
        type: 'lobby_locked_garden',
        x: this.lobby.gardenArchPos.x + 0.65,
        z: this.lobby.gardenArchPos.z,
        r: 2.85,
        label: en
          ? '🔒 Pet Garden Locked — Clear Campaign on HARD to unlock'
          : '🔒 Jardín de Mascotas Bloqueado — Completa el Modo DIFÍCIL para abrir',
      });
    }

    // Add all other visible God NPCs / Statues in the Hall so you can talk/upgrade/awaken/switch with [E]!
    for (const entry of this.lobby.godNpcs.values()) {
      if (!entry.group.visible) continue;
      const gName = GODS_DATA[entry.id]?.name || entry.id;
      let label = t('lobby.interactGodInspect', { name: gName });
      if (!entry.unlocked) {
        const ust = this.save.getGodUnlockStatus(entry.id);
        label = ust.taskMet
          ? t('lobby.interactGodAwaken', { name: gName, cost: ust.cost })
          : t('lobby.interactGodLocked', { name: gName });
      }
      candidates.push({
        type: 'lobby_god',
        target: entry.id,
        x: entry.spot.x,
        z: entry.spot.z,
        r: 2.25,
        label,
      });
    }

    let best = null;
    let bestD = Infinity;
    for (const c of candidates) {
      const d = dist2D(p.x, p.z, c.x, c.z);
      if (d <= c.r && d < bestD) {
        bestD = d;
        best = c;
      }
    }
    return best;
  }

  // ==================== PET GARDEN: LIGHTNING AWAKENING (1000 ◈), LV.1-5 UPGRADES, EQUIP & MYSTICAL TREE ====================
  awakenPetInLobby(petId) {
    const def = PETS_DATA[petId];
    const spot = LOBBY_PET_SPOTS[petId];
    const unlockRes = def && spot ? this.save.unlockPet(petId) : false;
    if (!unlockRes) {
      this.sound.playTrapWarning();
      return false;
    }
    const unlockedBloom = Boolean(typeof unlockRes === 'object' && unlockRes.newlyUnlockedBloomTier4);

    // Close modal so the player witnesses the live sky lightning bolt shatter the stone statue into the true pet!
    this.screens.closeLobbyModal();
    this.lobby.syncAllPets(this.save);
    if (unlockedBloom) {
      this.lobby.syncAllGods(this.save, this.lobbyPhase === 'roaming' ? this.player.godId : null);
    }
    this.lobby.spawnSkyBolt(spot.x, spot.z, def.boltHex || def.hex, 1.42);
    this.sound.playDivineForgeBolt(true);
    this.addShake(0.68);
    this.triggerAbilityFlash();
    this.combat.spawnShockwave(spot.x, spot.z, 4.4, def.boltHex || def.hex, 0.5);
    this.combat.spawnParticles(spot.x, 1.1, spot.z, 0x9aa4b2, 22, 7.6, 1.2); // Shattered stone shards
    this.combat.spawnParticles(spot.x, 1.2, spot.z, def.hex, 26, 7.8, 1.25);
    this.spawnFloatingText(spot.x, 2.55, spot.z, `⚡ ¡${def.name} DESPERTADO!`, 'crit');
    const en = isEnglish();
    this.showAnnouncement(
      unlockedBloom
        ? en
          ? `🌸✨ ALL 4 GARDEN PETS AWAKENED! · TIER 4 "ISLES OF THE CELESTIAL BLOOM" UNLOCKED!`
          : `🌸✨ ¡4 MASCOTAS DESPERTADAS! · ¡BIOMA TIER 4 «ISLAS DE LA FLOR CELESTIAL» DESBLOQUEADO!`
        : en
        ? `⚡ ${def.icon} ${def.name} HAS AWAKENED FROM STONE! · [E] TO EQUIP`
        : `⚡ ¡${def.icon} ${def.name} HA DESPERTADO DE LA PIEDRA! · [E] PARA EQUIPAR`,
      unlockedBloom ? 4.2 : 3.0
    );
    this.screens.renderLobby();
    return true;
  }

  upgradePetInLobby(petId) {
    const def = PETS_DATA[petId];
    const spot = LOBBY_PET_SPOTS[petId];
    if (!def || !this.save.upgradePet(petId)) {
      this.sound.playTrapWarning();
      return false;
    }
    const prog = this.save.getPetProgress(petId);
    this.sound.playUpgrade();
    this.lobby.syncAllPets(this.save);

    const isEquipped = this.save.getSelectedPet() === petId;
    if (isEquipped && this.lobbyPhase === 'roaming') {
      this.syncActivePetCompanion(this.player.x, this.player.z);
    }
    const fxX = isEquipped && this.pet.isActive() ? this.pet.x : spot.x;
    const fxZ = isEquipped && this.pet.isActive() ? this.pet.z : spot.z;
    this.combat.spawnShockwave(fxX, fxZ, 2.6, def.hex, 0.38);
    this.combat.spawnParticles(fxX, 1.0, fxZ, 0xffe066, 16, 5.8, 1.05);
    this.spawnFloatingText(fxX, 2.2, fxZ, `${def.icon} ¡NV. ${prog.level}/5!`, 'crit');
    this.screens.renderLobby();
    this.screens.renderPetGardenModal();
    return true;
  }

  equipPetInLobby(petId) {
    if (petId !== null && !this.save.isPetUnlocked(petId)) {
      this.sound.playTrapWarning();
      return false;
    }
    this.save.setSelectedPet(petId);
    this.sound.playUiClick();
    this.lobby.syncAllPets(this.save);
    if (this.lobbyPhase === 'roaming') {
      this.syncActivePetCompanion(this.player.x, this.player.z);
      if (petId && this.pet.isActive()) {
        const def = PETS_DATA[petId];
        this.combat.spawnShockwave(this.pet.x, this.pet.z, 2.2, def.hex, 0.35);
        this.combat.spawnParticles(this.pet.x, 0.9, this.pet.z, def.hex, 14, 5.2, 1.0);
        this.showAnnouncement(`🐾 ¡${def.icon} ${def.name} TE ACOMPAÑA AHORA!`, 2.2);
      } else {
        this.showAnnouncement('🐾 MASCOTA DESEQUIPADA · DESCANSA EN EL JARDÍN', 1.8);
      }
    }
    this.screens.renderLobby();
    this.screens.renderPetGardenModal();
    return true;
  }

  awakenPetTreeAbilityInLobby(petId) {
    const def = PETS_DATA[petId];
    if (!def || !this.save.treeAwakenPet(petId)) {
      this.sound.playTrapWarning();
      return false;
    }
    this.screens.closeLobbyModal();
    this.lobby.syncAllPets(this.save);
    if (this.save.getSelectedPet() === petId && this.lobbyPhase === 'roaming') {
      this.syncActivePetCompanion(this.player.x, this.player.z);
    }

    const tp = this.lobby.gardenTreePos;
    this.lobby.spawnSkyBolt(tp.x, tp.z, 0x63f0c8, 1.55);
    this.sound.playDivineForgeBolt(true);
    this.addShake(0.72);
    this.triggerAbilityFlash();
    this.combat.spawnShockwave(tp.x, tp.z, 5.6, 0x63f0c8, 0.54);
    this.combat.spawnParticles(tp.x, 2.4, tp.z, 0x63f0c8, 30, 8.2, 1.35);
    this.combat.spawnParticles(tp.x, 2.8, tp.z, 0xffd15c, 22, 7.2, 1.25);
    this.spawnFloatingText(tp.x, 3.8, tp.z, `🌳✨ ¡${def.treeAbilityName.toUpperCase()}!`, 'crit');
    this.showAnnouncement(`🌳✨ ¡DESPERTAR DEL ÁRBOL: ${def.name} — ${def.treeAbilityName.toUpperCase()}!`, 3.2);
    this.screens.renderLobby();
    return true;
  }

  _handleLobbyInteract(inter) {
    if (!inter || this.portalTransition) return;
    if (inter.type === 'lobby_ground_weapon') {
      const gw = inter.target;
      this.acquireWeaponDirect(gw.weapon, { dropX: gw.x, dropZ: gw.z, groundRef: gw });
    } else if (inter.type === 'lobby_forger') {
      this.sound.playUiClick();
      this.screens.openLobbyModal('forger');
    } else if (inter.type === 'lobby_prayer') {
      this.sound.playUiClick();
      this.screens.openLobbyModal('prayer');
    } else if (inter.type === 'lobby_difficulty') {
      this.sound.playUiClick();
      this.screens.openLobbyModal('difficulty');
    } else if (inter.type === 'lobby_chronicles') {
      this.sound.playUiClick();
      this.screens.openLobbyModal('chronicles');
    } else if (inter.type === 'lobby_store') {
      this.sound.playUiClick();
      this.openStoreOverlay('featured');
    } else if (inter.type === 'lobby_merchant') {
      this.sound.playUiClick();
      this.screens.openLobbyModal('merchant');
    } else if (inter.type === 'lobby_merchant_ware') {
      this.buyLobbyMerchantWare(inter.target.index);
    } else if (inter.type === 'lobby_weapon_codex') {
      this.sound.playUiClick();
      this.screens.openLobbyModal('weapon_codex');
    } else if (inter.type === 'lobby_forge_bench') {
      this.sound.playUiClick();
      this.showAnnouncement('🔨 MESA DE FORJA DE ARMAS · ¡PRÓXIMAMENTE! Domina armas al 10/10 en el Códice.', 2.8);
    } else if (inter.type === 'lobby_pet_board') {
      this.sound.playUiClick();
      this.screens.openLobbyModal('pet_garden', this.save.getSelectedPet() || PET_IDS[0]);
    } else if (inter.type === 'lobby_pet') {
      this.sound.playUiClick();
      this.screens.openLobbyModal('pet_garden', inter.target);
    } else if (inter.type === 'lobby_pet_tree') {
      this.sound.playUiClick();
      this.screens.openLobbyModal('pet_tree');
    } else if (inter.type === 'lobby_campaign_portal') {
      this._triggerLobbyPortalTransition(RUN_MODES.CAMPAIGN);
    } else if (inter.type === 'lobby_tutorial_portal') {
      this._triggerTutorialPortalTransition(this.lobby.tutorialPortalPos);
    } else if (inter.type === 'lobby_locked_gallery') {
      this.sound.playTrapWarning();
      this.showAnnouncement(
        isEnglish()
          ? '🔒 SHOOTING GALLERY SEALED · CLEAR CAMPAIGN (3-3) ONCE TO UNLOCK!'
          : '🔒 GALERÍA DE TIRO SELLADA · ¡COMPLETA LA CAMPAÑA (3-3) POR PRIMERA VEZ PARA ABRIRLA!',
        2.8
      );
    } else if (inter.type === 'lobby_locked_garden') {
      this.sound.playTrapWarning();
      this.showAnnouncement(
        isEnglish()
          ? '🔒 PET GARDEN SEALED · CLEAR CAMPAIGN ON HARD DIFFICULTY TO UNLOCK!'
          : '🔒 JARDÍN DE MASCOTAS SELLADO · ¡SUPERA LA CAMPAÑA EN MODO DIFÍCIL PARA ABRIRLO!',
        2.8
      );
    } else if (inter.type === 'lobby_tower_portal') {
      this._triggerLobbyPortalTransition(RUN_MODES.TOWER);
    } else if (inter.type === 'lobby_god') {
      this.sound.playUiClick();
      this.inspectLobbyGod(inter.target);
    }
  }

  _fixedUpdateLobby(dt) {
    this.elapsedTime += dt;

    if (this.lobbyPhase === 'cinematic') {
      if (this.awakenCinematic) {
        this._updateAwakenCinematic(dt);
      } else {
        this._updateForgeCinematic(dt);
      }
      this.combat.update(dt);
      this.lobby.update(dt, this, Boolean(this.forgeCinematic));
      this._updateTutorialUI();
      this.hud.update(dt, this.player, this.lobby, [], null, null, this.getCombatSettings().label, 0, 0, 0, null);
      this.touchControls.syncVisibility(this.state, false, { lobbyPhase: 'cinematic' });
      this.input.consumeFrameFlags();
      return;
    }

    if (
      this.lobbyPhase === 'overview' ||
      this.state === GAME_STATES.LOBBY_MODAL ||
      this.storeOverlayOpen ||
      this.accountOverlayOpen ||
      this.settingsOverlayOpen ||
      this.battlePassOverlayOpen
    ) {
      this.lobby.update(dt, this, false);
      if (this.lobbyInspectedPetId && this.pet?.isActive() && this.pet.petId === this.lobbyInspectedPetId) {
        this.pet.updateIdleInspect(dt);
      }
      this.combat.update(dt);
      this._updateTutorialUI();
      this.touchControls.syncVisibility(this.state, false, { lobbyPhase: 'overview' });
      this.input.consumeFrameFlags();
      return;
    }

    // Roaming mode: full WASD/Stick/Gamepad movement, weapon/ability testing vs Training Golem, fast Mana/CD regen & interact!
    if (this.lobbyInspectedGodId) {
      // Pause movement while inspecting a God card; keep active hero gently animated during "Mi Dios" close-up!
      this.lobby.update(dt, this, false);
      if (this.player?.godId === this.lobbyInspectedGodId && this.player.model?.bodyGroup) {
        this.player.model.bodyGroup.position.y = Math.sin(this.elapsedTime * 2.8) * 0.045;
        animateGodHaloAndExtras(this.player.model, dt, this.elapsedTime);
      }
      this.combat.update(dt);
      this._updateTutorialUI();
      this.touchControls.syncVisibility(this.state, false, { lobbyPhase: 'overview' });
      this.input.consumeFrameFlags();
      return;
    }

    this.input.update(dt, this.player);
    const dummy = this.lobby.trainingDummy;
    const dummyNear =
      Boolean(dummy && dummy.alive) &&
      dist2D(this.player.x, this.player.z, dummy.x, dummy.z) <= (dummy.engageRadius || 5.6);
    const dummyTargets = dummyNear ? [dummy] : [];
    this.player.update(dt, this.input, this.lobby, dummyTargets, null, this);
    if (this.pet.isActive()) {
      this.pet.update(dt, this.player, this.lobby, dummyTargets, this);
    }

    // Generous training room mana regeneration & quick ability refresh in the Lobby!
    if (this.player.mana < this.player.maxMana) {
      this.player.mana = Math.min(this.player.maxMana, this.player.mana + 85 * dt);
    }
    if (this.player.abilityCooldown > 1.6) {
      this.player.abilityCooldown = 1.6;
    }

    this.combat.update(dt);
    this.lobby.update(dt, this, false);
    this._updateTutorialUI();

    // Walking straight into the glowing North Portal vortex launches the Hybrid Portal Transition (Tutorial or Campaign)!
    if (dist2D(this.player.x, this.player.z, this.lobby.campaignPortalPos.x, this.lobby.campaignPortalPos.z) < 1.38) {
      this._triggerLobbyPortalTransition(RUN_MODES.CAMPAIGN);
      this.input.consumeFrameFlags();
      return;
    }

    // Walking straight into the Shooting Gallery Tutorial Portal (next to the Training Golem) replays the Tutorial!
    if (
      this.save.isShootingGalleryUnlocked() &&
      dist2D(this.player.x, this.player.z, this.lobby.tutorialPortalPos.x, this.lobby.tutorialPortalPos.z) < 1.25
    ) {
      this._triggerTutorialPortalTransition(this.lobby.tutorialPortalPos);
      this.input.consumeFrameFlags();
      return;
    }

    let near = this._findNearestLobbyInteractable();
    if (near && this.input.interactPressed) {
      this._handleLobbyInteract(near);
      if (this.state !== GAME_STATES.LOBBY || this.portalTransition) {
        this.input.consumeFrameFlags();
        return;
      }
      near = this._findNearestLobbyInteractable();
    }

    // Reuse HUD bottom bar (weapons, cooldowns, divine ability, comparison card, interact prompt)
    this.hud.update(
      dt,
      this.player,
      this.lobby,
      dummyTargets,
      null,
      near ? near.label : null,
      this.getCombatSettings().label,
      0,
      0,
      0,
      near ? near.previewWeapon || null : null
    );
    this.touchControls.syncVisibility(GAME_STATES.LOBBY, Boolean(near), {
      lobbyPhase: 'roaming',
      interactLabel: near ? near.label : '',
    });
    this.input.consumeFrameFlags();
  }

  _updateLobbyCamera(dt) {
    this.shakeIntensity = Math.max(0, this.shakeIntensity - dt * 2.4);
    const narrow = window.innerWidth < 960;
    let targetLookX = 0;
    let targetLookY = 0.4;
    let targetLookZ = -0.6;
    let targetPosX = 0;
    let targetPosY = 22.0;
    let targetPosZ = 18.8;

    if (this.lobbyPhase === 'cinematic') {
      if (this.awakenCinematic) {
        const ac = this.awakenCinematic;
        if (ac.returnPhase === 'roaming') {
          // Dramatic Forge-style close-up framing BOTH your approaching God & the awakening Statue!
          const midX = (ac.spotX + this.player.x) * 0.5;
          const midZ = (ac.spotZ + this.player.z) * 0.5;
          targetLookX = midX;
          targetLookY = 1.25;
          targetLookZ = midZ;
          targetPosX = midX + 1.8;
          targetPosY = 7.4;
          targetPosZ = midZ + 8.6;
        } else {
          // Dramatic close-up zoom directly onto the awakening God Statue from panoramic overview!
          targetLookX = ac.spotX;
          targetLookY = 1.35;
          targetLookZ = ac.spotZ;
          targetPosX = ac.spotX + 1.6;
          targetPosY = 7.2;
          targetPosZ = ac.spotZ + 8.2;
        }
      } else {
        // Dramatic close-up framing BOTH the Supreme Forger's Anvil & our evolving God!
        const midX = (this.lobby.forgerPos.x + this.player.x) * 0.5;
        const midZ = (this.lobby.forgerPos.z + this.player.z) * 0.5;
        targetLookX = midX;
        targetLookY = 1.25;
        targetLookZ = midZ;
        targetPosX = midX + 2.2;
        targetPosY = 7.4;
        targetPosZ = midZ + 8.6;
      }
    } else if (this.lobbyInspectedPetId && LOBBY_PET_SPOTS[this.lobbyInspectedPetId]) {
      // Intimate close-up zoom onto the inspected Pet or Stone Pet Statue framed cleanly on the right!
      const isLiveActive =
        this.save.isPetUnlocked(this.lobbyInspectedPetId) &&
        this.save.getSelectedPet() === this.lobbyInspectedPetId &&
        this.pet?.isActive();
      const px = isLiveActive ? this.pet.x : LOBBY_PET_SPOTS[this.lobbyInspectedPetId].x;
      const pz = isLiveActive ? this.pet.z : LOBBY_PET_SPOTS[this.lobbyInspectedPetId].z;
      const offsetX = narrow ? -0.62 : -1.25;
      targetLookX = px + offsetX;
      targetLookY = 0.72;
      targetLookZ = pz;
      targetPosX = px + offsetX;
      targetPosY = narrow ? 4.35 : 3.75;
      targetPosZ = pz + (narrow ? 5.6 : 4.75);
    } else if (this.lobbyInspectedGodId) {
      // Close-up zoom onto the inspected God framed specifically for Quick Card (right), Stele (left), or Bottom Dialogue Band!
      const isSelf = this.lobbyPhase === 'roaming' && this.player?.godId === this.lobbyInspectedGodId;
      const sp = isSelf ? { x: this.player.x, z: this.player.z } : LOBBY_GOD_SPOTS[this.lobbyInspectedGodId];
      if (sp) {
        const isRoamingZoom = this.lobbyPhase === 'roaming';
        const mode = this.lobbyGodViewMode || 'stele';
        if (mode === 'dialogue') {
          const midX = isRoamingZoom && !isSelf ? (sp.x + this.player.x) * 0.5 : sp.x;
          const midZ = isRoamingZoom && !isSelf ? (sp.z + this.player.z) * 0.5 : sp.z;
          targetLookX = midX;
          targetLookY = 0.72;
          targetLookZ = midZ + 0.55;
          targetPosX = midX;
          targetPosY = narrow ? 6.6 : 5.8;
          targetPosZ = midZ + (narrow ? 8.0 : 7.0);
        } else if (mode === 'quick') {
          // Compact Quick Card sits on the RIGHT -> shift camera slightly right so the 3D God sits cleanly left-of-center!
          const offsetX = narrow ? 0.52 : 0.95;
          targetLookX = sp.x + offsetX;
          targetLookY = isSelf ? 1.05 : 1.1;
          targetLookZ = sp.z;
          targetPosX = sp.x + offsetX;
          targetPosY = isRoamingZoom ? (narrow ? 6.2 : 5.45) : (narrow ? 7.8 : 7.0);
          targetPosZ = sp.z + (isRoamingZoom ? (narrow ? 7.2 : 6.25) : (narrow ? 8.2 : 7.4));
        } else {
          // Full Tabbed Stele sits on the LEFT -> shift camera slightly left so the 3D God sits cleanly on the right!
          const offsetX = narrow ? -0.75 : -1.55;
          targetLookX = sp.x + offsetX;
          targetLookY = isSelf ? 1.08 : 1.12;
          targetLookZ = sp.z;
          targetPosX = sp.x + offsetX;
          targetPosY = isRoamingZoom ? (narrow ? 6.2 : 5.45) : (narrow ? 8.2 : 7.4);
          targetPosZ = sp.z + (isRoamingZoom ? (narrow ? 7.2 : 6.25) : (narrow ? 8.6 : 7.8));
        }
      }
    } else if (this.lobbyPhase === 'overview') {
      // Wide Soul-Knight-style panoramic view of the entire Olympic Great Hall!
      targetLookX = 0;
      targetLookY = 0.2;
      targetLookZ = -0.4;
      targetPosX = 0;
      targetPosY = narrow ? 26.5 : 22.8;
      targetPosZ = narrow ? 23.0 : 19.6;
    } else {
      // Roaming camera smoothly tracks the player across ALL 3 Floating Islands (Pet Garden <-> Great Hall <-> Shooting Gallery)!
      targetLookX = clamp(this.player.x, -34.2, 30.8);
      targetLookY = 0.45;
      targetLookZ = clamp(this.player.z, -4.5, 4.5);
      targetPosX = targetLookX;
      targetPosY = 17.5;
      targetPosZ = targetLookZ + 12.8;
    }

    this.camLook.x = damp(this.camLook.x, targetLookX, 6.5, dt);
    this.camLook.y = damp(this.camLook.y, targetLookY, 6.5, dt);
    this.camLook.z = damp(this.camLook.z, targetLookZ, 6.5, dt);

    this.camPos.x = damp(this.camPos.x, targetPosX, 6.0, dt);
    this.camPos.y = damp(this.camPos.y, targetPosY, 6.0, dt);
    this.camPos.z = damp(this.camPos.z, targetPosZ, 6.0, dt);

    const shakeX = (Math.random() - 0.5) * this.shakeIntensity * 0.9;
    const shakeZ = (Math.random() - 0.5) * this.shakeIntensity * 0.9;
    this.camera.position.set(this.camPos.x + shakeX, this.camPos.y, this.camPos.z + shakeZ);
    this.camera.lookAt(this.camLook.x, this.camLook.y, this.camLook.z);
  }

  // ==================== BATTLE PASS SEASON I OVERLAY ====================

  openBattlePassOverlay(initialTab = 'rewards') {
    this.closeSettingsOverlay();
    this.closeStoreOverlay();
    this.closeAccountOverlay();
    this.battlePassOverlayOpen = true;
    this.input?.resetAll?.();
    this.touchControls?.syncVisibility?.(this.state, false);
    this.screens?.openBattlePassModal?.(initialTab);
    this._updateTutorialUI?.();
  }

  closeBattlePassOverlay() {
    const modalEl = document.getElementById('modal-battle-pass');
    const wasVisible = Boolean(this.battlePassOverlayOpen || (modalEl && !modalEl.classList.contains('hidden')));
    this.battlePassOverlayOpen = false;
    this.screens?.closeBattlePassModal?.();
    if (!wasVisible) return;
    this.screens?.renderLobby?.();
    this.screens?.renderTitle?.();
    this._updateTutorialUI?.();
    if (this.state === GAME_STATES.LOBBY) {
      this.touchControls?.syncVisibility?.(this.state, this.lobbyPhase === 'roaming', { lobbyPhase: this.lobbyPhase });
    }
  }

  // ==================== SECRET TIER 4 DARK AMBROSIA CORRIDOR ====================

  enterAmbrosiaChamber({ testMode = false } = {}) {
    this._cancelPortalTransition();
    this.ambrosiaChamberTestMode = Boolean(testMode);
    this.combat.clearAll();
    this.enemyManager.clearAll();
    this.bossController.clear();
    this.hud.clearFloatingTexts();
    if (this.pet?.group) this.pet.group.visible = false;

    this.ambrosiaCorridor.reset();
    this._setActiveWorldGroup('ambrosia');

    // Deep obsidian temple void sky & dramatic atmospheric lighting
    this.scene.background = new THREE.Color(0x040308);
    this.scene.fog = new THREE.FogExp2(0x06040e, 0.028);
    this.ambientLight.color.setHex(0x8868b8);
    this.ambientLight.groundColor.setHex(0x140a24);
    this.ambientLight.intensity = 0.72;
    this.sunLight.color.setHex(0xffd2ee);
    this.sunLight.intensity = 0.68;
    this.sunLight.position.set(6, 20, 12);

    const godId = this.player?.godId || this.save.data.selectedGod || 'aurelius';
    const prog = this.save.getGodProgress(godId);
    const spawn = this.ambrosiaCorridor.playerSpawn;
    this.player.initForRun(
      godId,
      prog.level,
      prog.weaponUpgraded,
      spawn,
      prog.ascended,
      this._getPlayerCosmetics(godId, false)
    );
    this.player.facingAngle = -Math.PI / 2;
    this.player.aimAngle = -Math.PI / 2;
    this.player.group.visible = true;
    this.player._updateVisuals(0);

    // Snap dramatic corridor camera looking down the obsidian colonnade toward the glowing altar
    this.camLook.set(spawn.x, 1.0, spawn.z - 5.2);
    this.camPos.set(spawn.x, 10.6, spawn.z + 9.2);
    this.camera.position.copy(this.camPos);
    this.camera.lookAt(this.camLook);

    this.setState(GAME_STATES.AMBROSIA_CHAMBER);
    this.sound.setMusicMode('sanctuary');
    this.showAnnouncement(
      isEnglish()
        ? '✦ SANCTUARY OF AMBROSIA · WALK TO THE ALTAR TO CLAIM THE FRAGMENT ✦'
        : '✦ SANTUARIO DE LA AMBROSÍA · CAMINA AL ALTAR Y RECLAMA EL FRAGMENTO ✦',
      4.0
    );
  }

  _enterAmbrosiaCorridorTest() {
    this.enterAmbrosiaChamber({ testMode: true });
  }

  _updateAmbrosiaChamber(dt) {
    const chamber = this.ambrosiaCorridor;
    const p = this.player;
    const en = isEnglish();
    const inCinematic = Boolean(chamber.cinematic);

    if (!inCinematic && !chamber.gemCollected) {
      this.input.update(dt, p);
      const move = { x: 0, z: 0 };
      this.input.getMoveVector(move);
      const speed = 7.4;
      if (Math.hypot(move.x, move.z) > 0.02) {
        p.x += move.x * speed * dt;
        p.z += move.z * speed * dt;
        chamber.resolveEntityCollision(p, p.radius);
        p.facingAngle = Math.atan2(move.z, move.x);
        p.aimAngle = p.facingAngle;
        p.walkCycle += dt * 11.5;
      } else {
        p.walkCycle = 0;
      }
      p._updateVisuals(dt);

      const near = chamber.isNearPedestal(p);
      const promptLabel = en ? '✦ Claim Fragment of Ambrosia' : '✦ Tomar Fragmento de Ambrosía';
      this.touchControls?.syncVisibility?.(GAME_STATES.PLAYING, near, {
        interactLabel: promptLabel,
      });
      if (near) {
        this.hud.showInteractPrompt(promptLabel);
        if (this.input.interactPressed || this.input.firePressed) {
          this.hud.hideInteractPrompt();
          this.hud.hideAnnouncement?.();
          this.sound.playUpgrade?.();
          chamber.startPickupCinematic(p, {
            onAward: () => {
              if (!this.ambrosiaChamberTestMode) {
                this.save.addAmbrosiaFragments(1);
                this.earnedAmbrosiaInRun = (this.earnedAmbrosiaInRun || 0) + 1;
              }
              this.sound.playVictory?.();
              this.triggerAbilityFlash();
              this.addShake(0.65);
              this.showAnnouncement(
                this.ambrosiaChamberTestMode
                  ? en
                    ? '✦ TEST COMPLETE · AMBROSIA CHAMBER (TEST MODE) ✦'
                    : '✦ ¡PRUEBA COMPLETADA · CÁMARA DE AMBROSÍA (MODO PRUEBA)! ✦'
                  : en
                  ? '✦ +1 FRAGMENT OF AMBROSIA OBTAINED! ✦'
                  : '✦ ¡+1 FRAGMENTO DE AMBROSÍA OBTENIDO! ✦',
                3.6
              );
              this.spawnFloatingText(
                p.x,
                2.8,
                p.z,
                this.ambrosiaChamberTestMode
                  ? en
                    ? '✦ AMBROSIA (TEST)'
                    : '✦ AMBROSÍA (PRUEBA)'
                  : '✦ +1 AMBROSÍA',
                'crit'
              );
            },
            onComplete: () => {
              this.hud.hideInteractPrompt();
              if (this.ambrosiaChamberTestMode) {
                this.ambrosiaChamberTestMode = false;
                this.enterLobby();
              } else {
                this._finishRun(true);
              }
            },
          });
        }
      } else {
        this.hud.hideInteractPrompt();
      }

      // Smooth forward-looking dark temple corridor camera
      const targetLookX = clamp(p.x * 0.45, -1.8, 1.8);
      const targetLookZ = p.z - 5.2;
      const targetPosX = clamp(p.x * 0.55, -2.2, 2.2);
      const targetPosY = 10.6;
      const targetPosZ = p.z + 9.2;

      this.camLook.x = damp(this.camLook.x, targetLookX, 5.5, dt);
      this.camLook.y = damp(this.camLook.y, 1.1, 5.5, dt);
      this.camLook.z = damp(this.camLook.z, targetLookZ, 5.5, dt);
      this.camPos.x = damp(this.camPos.x, targetPosX, 5.0, dt);
      this.camPos.y = damp(this.camPos.y, targetPosY, 5.0, dt);
      this.camPos.z = damp(this.camPos.z, targetPosZ, 5.0, dt);
      this.camera.position.copy(this.camPos);
      this.camera.lookAt(this.camLook);
    } else {
      this.touchControls?.syncVisibility?.(this.state, false);
      this.hud.hideInteractPrompt();
    }

    chamber.update(dt, p, this.camera);
    this.hud.updateFloatingTexts?.(dt, this.camera);
  }
}
