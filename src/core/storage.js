// Persistent save system (localStorage) for Sanctuary & Pantheon Lobby progression & settings

import {
  UPGRADE_COSTS,
  GOD_UNLOCK_CONFIG,
  RUN_MODES,
  TORMENT_LEVELS,
  PRAYER_STATUE_CONFIG,
  WEAPON_CODEX_MAX_DISCOVERIES,
} from './constants.js';
import { GOD_IDS } from '../data/gods.js';
import {
  BASE_PET_IDS,
  PET_IDS,
  PETS_DATA,
  PET_UNLOCK_COST,
  PET_MAX_LEVEL,
  PET_UPGRADE_COSTS,
  PET_TREE_AWAKEN_COST,
} from '../data/pets.js';
import { ALL_CODEX_WEAPONS } from '../data/weapons.js';
import { SKINS_DATA, WEAPON_SKINS_DATA, PET_SKINS_DATA, EMBLEMS_DATA, SEASON_1_ID } from '../data/skins.js';
import {
  BATTLE_PASS_SEASON,
  BATTLE_PASS_LEVELS,
  BATTLE_PASS_MISSIONS,
  getDayPeriodKey,
  getWeekPeriodKey,
} from '../data/battlePass.js';
import { isEnglish, locUnlockTask } from '../i18n/i18n.js';
import { nativePreferencesGet, nativePreferencesSet } from '../services/nativeBridge.js';

const STORAGE_KEY = 'ascension_of_gods_save_v1';

export const DEFAULT_TOUCH_LAYOUT = {
  scale: 1.0,
  opacity: 0.96,
  buttons: {
    move: { dx: 0, dy: 0, scale: 1.0 },
    aim: { dx: 0, dy: 0, scale: 1.0 },
    ability: { dx: 0, dy: 0, scale: 1.0 },
    swap: { dx: 0, dy: 0, scale: 1.0 },
    interact: { dx: 0, dy: 0, scale: 1.0 },
  },
};

const DEFAULT_BATTLE_PASS = {
  seasonId: SEASON_1_ID,
  premium: false,
  level: 1,
  xp: 0,
  weeklyXp: 0,
  weeklyKey: '',
  dailyKey: '',
  claimedFree: [],
  claimedPaid: [],
  dailyProgress: {},
  weeklyProgress: {},
  seasonProgress: {},
  claimedDailyMissions: [],
  claimedWeeklyMissions: [],
  claimedSeasonMissions: [],
};

const DEFAULT_SAVE = {
  essence: 160, // Starter essence for early testing / Prayer Statue unlock
  ambrosiaFragments: 0, // Premium currency ("Fragmentos de Ambrosía ✦")
  trialRunes: 0, // Rare Divine Trial Runes (unlock 1-run Lv.1 trial of any locked God)
  selectedGod: 'aurelius',
  selectedPet: null, // null | 'pyrophoenix' | 'aureowl' | 'chelonio' | 'cerberito' | 'bichito'
  difficulty: 'normal',
  runMode: RUN_MODES.CAMPAIGN,
  tormentLevel: 0,
  unlockedSkins: {},
  equippedSkins: {}, // godId -> skinId | null
  equippedSkinPhase: {}, // godId -> 'auto' | 'base' | 'ascended'
  unlockedWeaponSkins: {},
  equippedWeaponSkins: {}, // weaponId -> weaponSkinId | null
  unlockedPetSkins: {},
  equippedPetSkins: {}, // petId -> petSkinId | null
  unlockedEmblems: {},
  equippedEmblem: null,
  battlePass: { ...DEFAULT_BATTLE_PASS },
  settings: {
    sfxVolume: 0.8,
    musicVolume: 0.45,
    muted: false,
    graphicsQuality: 'high', // 'high' (default) | 'medium' | 'low' | 'auto'
    showFps: false,
    language: 'auto', // 'auto' | 'es' | 'en' (extensible to future locales)
    uiTheme: 'day', // 'day' (Marble & Bronze default) | 'hybrid' | 'night' (Obsidian & Gold)
    touchLayout: {
      scale: 1.0,
      opacity: 0.96,
      buttons: {
        move: { dx: 0, dy: 0, scale: 1.0 },
        aim: { dx: 0, dy: 0, scale: 1.0 },
        ability: { dx: 0, dy: 0, scale: 1.0 },
        swap: { dx: 0, dy: 0, scale: 1.0 },
        interact: { dx: 0, dy: 0, scale: 1.0 },
      },
    },
  },
  unlockedGods: {
    aurelius: true,
    kronar: false,
    seleneira: false,
    vulkanox: false,
    zephyrion: false,
    sylvana: false,
    aetherion: false,
    nyxario: false,
    alchemion: false,
    hefaestion: false,
    petalia: false,
  },
  gods: {
    aurelius: { level: 1, weaponUpgraded: false, ascended: false },
    kronar: { level: 1, weaponUpgraded: false, ascended: false },
    seleneira: { level: 1, weaponUpgraded: false, ascended: false },
    vulkanox: { level: 1, weaponUpgraded: false, ascended: false },
    zephyrion: { level: 1, weaponUpgraded: false, ascended: false },
    sylvana: { level: 1, weaponUpgraded: false, ascended: false },
    aetherion: { level: 1, weaponUpgraded: false, ascended: false },
    nyxario: { level: 1, weaponUpgraded: false, ascended: false },
    alchemion: { level: 1, weaponUpgraded: false, ascended: false },
    hefaestion: { level: 1, weaponUpgraded: false, ascended: false },
    petalia: { level: 1, weaponUpgraded: false, ascended: false },
  },
  pets: {
    pyrophoenix: { unlocked: false, level: 1, treeAwakened: false },
    aureowl: { unlocked: false, level: 1, treeAwakened: false },
    chelonio: { unlocked: false, level: 1, treeAwakened: false },
    cerberito: { unlocked: false, level: 1, treeAwakened: false },
    bichito: { unlocked: false, level: 1, treeAwakened: false },
  },
  prayerStatue: {
    unlocked: false, // Unlocked with Essence (100 ◈) -> Base (Lv.0)
    level: 0,        // 0 = Base, 1..5 = 5 upgrade levels (Lv.5 unlocks 2% Legendary weapons!)
  },
  weaponCodex: {}, // weaponId -> count of distinct runs in which weapon was picked up (10 = full unlock)
  stats: {
    runsPlayed: 0,
    victories: 0,
    bossesDefeated: 0,
    enemiesSlain: 0,
    bestTowerFloor: 0,
    highestTormentVictory: 0,
  },
  progression: {
    normalCleared: false,      // Campaign completed on Normal (3-3 Titan defeated)
    hardCleared: false,        // Campaign completed on Hard (3-3 Titan defeated)
    tier4Cleared: false,       // Tier 4 Crucible completed (4-3 Prisma-Alchemos defeated)
    bloomTier4Cleared: false,  // Tier 4 Celestial Bloom completed (4-3 Withered Knight defeated)
    maxTormentUnlocked: 0,     // 0..5 sequential Torment unlock (Hard T-0 -> T-I -> T-II -> ... -> T-V)
    alchemionUnlocked: false,  // Synced with unlockedGods.alchemion for backward compatibility
    tutorialCompleted: false,  // Interactive Pantheon + Playable Tutorial Dungeon completed
  },
  meta: {
    schemaVersion: 2,
    playerId: '',
    saveRevision: 1,
    updatedAt: 0,
    lastCloudSyncAt: null,
    pendingCloudSync: false,
    authMode: 'guest', // 'guest' | 'email' | 'google'
    accountEmail: null,
  },
  entitlements: {
    removeAds: false,
    starterPackClaimed: false,
    purchasedProducts: [],
    claimedReceipts: [],
    redeemedCodes: [],
    purchaseHistory: [],
  },
  adLimits: {
    date: '',
    counts: {},
  },
  inbox: [],
};

function deepClone(obj) {
  return JSON.parse(JSON.stringify(obj));
}

function generatePlayerId() {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  const seg = (n) => {
    let s = '';
    for (let i = 0; i < n; i++) s += chars[Math.floor(Math.random() * chars.length)];
    return s;
  };
  return `AOG-${seg(4)}-${seg(4)}`;
}

function getTodayDateKey() {
  const d = new Date();
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

function mergePurchaseHistory(a = [], b = []) {
  const map = new Map();
  for (const list of [a, b]) {
    if (!Array.isArray(list)) continue;
    for (const entry of list) {
      if (!entry || typeof entry !== 'object') continue;
      const key = entry.receiptId || entry.id || `${entry.productId || ''}_${entry.createdAt || 0}`;
      if (!key) continue;
      if (!map.has(key)) {
        map.set(key, { ...entry });
      }
    }
  }
  return Array.from(map.values())
    .sort((x, y) => Number(y.createdAt || 0) - Number(x.createdAt || 0))
    .slice(0, 40);
}

function mergeEntitlementsUnion(targetEnt, sourceEnt) {
  const t = targetEnt || deepClone(DEFAULT_SAVE.entitlements);
  const s = sourceEnt || {};
  t.removeAds = Boolean(t.removeAds || s.removeAds);
  t.starterPackClaimed = Boolean(t.starterPackClaimed || s.starterPackClaimed);
  const uniq = (a = [], b = []) => Array.from(new Set([...(Array.isArray(a) ? a : []), ...(Array.isArray(b) ? b : [])]));
  t.purchasedProducts = uniq(t.purchasedProducts, s.purchasedProducts);
  t.claimedReceipts = uniq(t.claimedReceipts, s.claimedReceipts);
  t.redeemedCodes = uniq(t.redeemedCodes, s.redeemedCodes);
  t.purchaseHistory = mergePurchaseHistory(t.purchaseHistory, s.purchaseHistory);
  return t;
}

export class SaveManager {
  constructor() {
    this._changeListeners = new Set();
    this.data = this.load();
    if (!this.data.meta.playerId) {
      this.data.meta.playerId = generatePlayerId();
      this.data.meta.updatedAt = Date.now();
      this.save({ skipBump: true, silent: true });
    }
  }

  onChange(cb) {
    this._changeListeners.add(cb);
    return () => this._changeListeners.delete(cb);
  }

  _emitChange() {
    for (const cb of this._changeListeners) {
      try {
        cb(this.data);
      } catch {
        // Keep save listeners resilient
      }
    }
  }

  _normalizeSave(parsed) {
    const merged = deepClone(DEFAULT_SAVE);
    if (!parsed || typeof parsed !== 'object') {
      merged.meta.playerId = generatePlayerId();
      merged.meta.updatedAt = Date.now();
      return merged;
    }

    if (typeof parsed.essence === 'number') merged.essence = Math.max(0, Math.floor(parsed.essence));
    if (typeof parsed.ambrosiaFragments === 'number') {
      merged.ambrosiaFragments = Math.max(0, Math.floor(parsed.ambrosiaFragments));
    }
    if (typeof parsed.trialRunes === 'number') {
      merged.trialRunes = Math.max(0, Math.floor(parsed.trialRunes));
    }
    if (parsed.unlockedSkins && typeof parsed.unlockedSkins === 'object') {
      for (const [sId, val] of Object.entries(parsed.unlockedSkins)) {
        if (val && SKINS_DATA[sId]) {
          merged.unlockedSkins[sId] = true;
          const wsId = SKINS_DATA[sId].weaponSkinId;
          if (wsId) merged.unlockedWeaponSkins[wsId] = true;
        }
      }
    }
    if (parsed.unlockedWeaponSkins && typeof parsed.unlockedWeaponSkins === 'object') {
      for (const [wsId, val] of Object.entries(parsed.unlockedWeaponSkins)) {
        if (val && WEAPON_SKINS_DATA[wsId]) merged.unlockedWeaponSkins[wsId] = true;
      }
    }
    if (parsed.equippedSkins && typeof parsed.equippedSkins === 'object') {
      for (const [gId, sId] of Object.entries(parsed.equippedSkins)) {
        if (sId && merged.unlockedSkins[sId] && SKINS_DATA[sId]?.godId === gId) {
          merged.equippedSkins[gId] = sId;
        }
      }
    }
    if (parsed.equippedSkinPhase && typeof parsed.equippedSkinPhase === 'object') {
      for (const [gId, ph] of Object.entries(parsed.equippedSkinPhase)) {
        if (ph === 'base' || ph === 'ascended' || ph === 'auto') {
          merged.equippedSkinPhase[gId] = ph;
        }
      }
    }
    if (parsed.equippedWeaponSkins && typeof parsed.equippedWeaponSkins === 'object') {
      for (const [wId, wsId] of Object.entries(parsed.equippedWeaponSkins)) {
        if (wsId && merged.unlockedWeaponSkins[wsId] && WEAPON_SKINS_DATA[wsId]?.weaponIds?.includes(wId)) {
          merged.equippedWeaponSkins[wId] = wsId;
        }
      }
    }
    if (parsed.unlockedPetSkins && typeof parsed.unlockedPetSkins === 'object') {
      for (const [psId, val] of Object.entries(parsed.unlockedPetSkins)) {
        if (val && PET_SKINS_DATA[psId]) merged.unlockedPetSkins[psId] = true;
      }
    }
    // Retroactive Prestige Duo backfill: if player already owns Aurelius Prestige Lv.30, ensure Cerberito C2 is unlocked too
    if (merged.unlockedSkins.aurelius_eclipse_astral && PET_SKINS_DATA.pet_cerberito_porcelain_ruby) {
      merged.unlockedPetSkins.pet_cerberito_porcelain_ruby = true;
    }
    if (parsed.equippedPetSkins && typeof parsed.equippedPetSkins === 'object') {
      for (const [pId, psId] of Object.entries(parsed.equippedPetSkins)) {
        if (psId && merged.unlockedPetSkins[psId] && PET_SKINS_DATA[psId]?.petId === pId) {
          merged.equippedPetSkins[pId] = psId;
        }
      }
    }
    if (parsed.unlockedEmblems && typeof parsed.unlockedEmblems === 'object') {
      for (const [eId, val] of Object.entries(parsed.unlockedEmblems)) {
        if (val && EMBLEMS_DATA[eId]) merged.unlockedEmblems[eId] = true;
      }
    }
    if (parsed.equippedEmblem && merged.unlockedEmblems[parsed.equippedEmblem]) {
      merged.equippedEmblem = parsed.equippedEmblem;
    }
    if (parsed.battlePass && typeof parsed.battlePass === 'object') {
      const bp = parsed.battlePass;
      if (!bp.seasonId || bp.seasonId === SEASON_1_ID) {
        merged.battlePass.seasonId = SEASON_1_ID;
        merged.battlePass.premium = Boolean(bp.premium);
        merged.battlePass.level = Math.max(1, Math.min(BATTLE_PASS_SEASON.maxLevel, Math.floor(Number(bp.level) || 1)));
        merged.battlePass.xp = Math.max(0, Math.min(BATTLE_PASS_SEASON.xpPerLevel - 1, Math.floor(Number(bp.xp) || 0)));
        merged.battlePass.weeklyXp = Math.max(0, Math.floor(Number(bp.weeklyXp) || 0));
        merged.battlePass.weeklyKey = typeof bp.weeklyKey === 'string' ? bp.weeklyKey : '';
        merged.battlePass.dailyKey = typeof bp.dailyKey === 'string' ? bp.dailyKey : '';
        const uniqNums = (arr) =>
          Array.from(
            new Set(
              (Array.isArray(arr) ? arr : [])
                .map((n) => Math.floor(Number(n) || 0))
                .filter((n) => n >= 1 && n <= BATTLE_PASS_SEASON.maxLevel)
            )
          );
        merged.battlePass.claimedFree = uniqNums(bp.claimedFree);
        merged.battlePass.claimedPaid = uniqNums(bp.claimedPaid);
        merged.battlePass.dailyProgress = bp.dailyProgress && typeof bp.dailyProgress === 'object' ? { ...bp.dailyProgress } : {};
        merged.battlePass.weeklyProgress = bp.weeklyProgress && typeof bp.weeklyProgress === 'object' ? { ...bp.weeklyProgress } : {};
        merged.battlePass.seasonProgress = bp.seasonProgress && typeof bp.seasonProgress === 'object' ? { ...bp.seasonProgress } : {};
        merged.battlePass.claimedDailyMissions = Array.isArray(bp.claimedDailyMissions) ? [...new Set(bp.claimedDailyMissions)] : [];
        merged.battlePass.claimedWeeklyMissions = Array.isArray(bp.claimedWeeklyMissions) ? [...new Set(bp.claimedWeeklyMissions)] : [];
        merged.battlePass.claimedSeasonMissions = Array.isArray(bp.claimedSeasonMissions) ? [...new Set(bp.claimedSeasonMissions)] : [];
      }
    }
    if (parsed.selectedGod && merged.gods[parsed.selectedGod]) merged.selectedGod = parsed.selectedGod;
    if (parsed.difficulty === 'normal' || parsed.difficulty === 'hard') merged.difficulty = parsed.difficulty;
    if (parsed.settings) {
      Object.assign(merged.settings, parsed.settings);
    }
    if (!['day', 'hybrid', 'night'].includes(merged.settings.uiTheme)) {
      merged.settings.uiTheme = 'day';
    }
    if (!['high', 'medium', 'low', 'auto'].includes(merged.settings.graphicsQuality)) {
      merged.settings.graphicsQuality = 'high';
    }
    const rawTl = parsed.settings?.touchLayout;
    const normTl = deepClone(DEFAULT_TOUCH_LAYOUT);
    if (rawTl && typeof rawTl === 'object') {
      if (typeof rawTl.scale === 'number' && Number.isFinite(rawTl.scale)) {
        normTl.scale = Math.min(1.45, Math.max(0.7, rawTl.scale));
      }
      if (typeof rawTl.opacity === 'number' && Number.isFinite(rawTl.opacity)) {
        normTl.opacity = Math.min(1.0, Math.max(0.4, rawTl.opacity));
      }
      if (rawTl.buttons && typeof rawTl.buttons === 'object') {
        for (const k of Object.keys(normTl.buttons)) {
          const b = rawTl.buttons[k];
          if (b && typeof b === 'object') {
            normTl.buttons[k] = {
              dx: typeof b.dx === 'number' && Number.isFinite(b.dx) ? Math.max(-500, Math.min(500, Math.round(b.dx))) : 0,
              dy: typeof b.dy === 'number' && Number.isFinite(b.dy) ? Math.max(-360, Math.min(360, Math.round(b.dy))) : 0,
              scale: typeof b.scale === 'number' && Number.isFinite(b.scale) ? Math.min(1.5, Math.max(0.65, b.scale)) : 1.0,
            };
          }
        }
      }
    }
    merged.settings.touchLayout = normTl;
    if (parsed.gods) {
      for (const id of Object.keys(merged.gods)) {
        if (parsed.gods[id]) {
          merged.gods[id].level = Math.min(5, Math.max(1, Math.floor(parsed.gods[id].level || 1)));
          merged.gods[id].weaponUpgraded = Boolean(parsed.gods[id].weaponUpgraded && merged.gods[id].level >= 5);
          merged.gods[id].ascended = Boolean(parsed.gods[id].ascended && merged.gods[id].weaponUpgraded);
        }
      }
    }
    if (parsed.pets) {
      for (const id of PET_IDS) {
        if (parsed.pets[id]) {
          const unlocked = Boolean(parsed.pets[id].unlocked);
          const lvl = unlocked
            ? Math.min(PET_MAX_LEVEL, Math.max(1, Math.floor(parsed.pets[id].level || 1)))
            : 1;
          const treeAwakened = Boolean(unlocked && lvl >= PET_MAX_LEVEL && parsed.pets[id].treeAwakened);
          merged.pets[id] = { unlocked, level: lvl, treeAwakened };
        }
      }
    }
    if (parsed.selectedPet && merged.pets[parsed.selectedPet]?.unlocked) {
      merged.selectedPet = parsed.selectedPet;
    } else {
      merged.selectedPet = null;
    }
    if (parsed.prayerStatue) {
      merged.prayerStatue.unlocked = Boolean(parsed.prayerStatue.unlocked);
      merged.prayerStatue.level = merged.prayerStatue.unlocked
        ? Math.min(5, Math.max(0, Math.floor(parsed.prayerStatue.level || 0)))
        : 0;
    }
    if (parsed.progression) {
      merged.progression.normalCleared = Boolean(parsed.progression.normalCleared);
      merged.progression.hardCleared = Boolean(parsed.progression.hardCleared);
      merged.progression.tier4Cleared = Boolean(parsed.progression.tier4Cleared);
      merged.progression.bloomTier4Cleared = Boolean(parsed.progression.bloomTier4Cleared);
    }

    // Staged God Unlocks + Automatic Legacy Save Migration
    if (parsed.unlockedGods && typeof parsed.unlockedGods === 'object') {
      for (const id of GOD_IDS) {
        merged.unlockedGods[id] = id === 'aurelius' ? true : Boolean(parsed.unlockedGods[id]);
      }
    } else {
      merged.unlockedGods.aurelius = true;
      for (const id of GOD_IDS) {
        if (id === 'aurelius') continue;
        const gp = merged.gods[id];
        const invested = Boolean(gp && (gp.level > 1 || gp.weaponUpgraded || gp.ascended));
        const legacyAlchemion = id === 'alchemion' && Boolean(parsed.progression?.alchemionUnlocked);
        merged.unlockedGods[id] = invested || legacyAlchemion;
      }
    }
    merged.unlockedGods.aurelius = true;
    merged.progression.alchemionUnlocked = Boolean(merged.unlockedGods.alchemion);

    if (!merged.unlockedGods[merged.selectedGod]) {
      merged.selectedGod = 'aurelius';
    }

    if (parsed.stats) {
      Object.assign(merged.stats, parsed.stats);
    }

    if (parsed.progression && typeof parsed.progression.tutorialCompleted === 'boolean') {
      merged.progression.tutorialCompleted = parsed.progression.tutorialCompleted;
    } else {
      merged.progression.tutorialCompleted = Boolean(
        merged.progression.normalCleared ||
          merged.progression.hardCleared ||
          (merged.stats?.runsPlayed || 0) > 0 ||
          (merged.stats?.victories || 0) > 0
      );
    }

    const maxTormentIdx = TORMENT_LEVELS.length - 1;
    if (parsed.progression && typeof parsed.progression.maxTormentUnlocked === 'number') {
      merged.progression.maxTormentUnlocked = Math.max(
        0,
        Math.min(maxTormentIdx, Math.floor(parsed.progression.maxTormentUnlocked))
      );
    } else {
      // Legacy save migration: clearing Hard unlocks Torment I; beating Torment N unlocks N+1
      let migrated = merged.progression.hardCleared ? 1 : 0;
      const highestT = Math.max(0, Math.floor(Number(merged.stats?.highestTormentVictory || 0)));
      if (highestT > 0) {
        migrated = Math.max(migrated, Math.min(maxTormentIdx, highestT + 1));
      }
      merged.progression.maxTormentUnlocked = migrated;
    }

    const anyAscended = Object.values(merged.gods).some((g) => g.ascended);
    if (anyAscended && (parsed.runMode === RUN_MODES.CAMPAIGN || parsed.runMode === RUN_MODES.TOWER)) {
      merged.runMode = parsed.runMode;
    }
    if (merged.difficulty === 'hard' && typeof parsed.tormentLevel === 'number') {
      merged.tormentLevel = Math.max(
        0,
        Math.min(merged.progression.maxTormentUnlocked, Math.floor(parsed.tormentLevel))
      );
    } else {
      merged.tormentLevel = 0;
    }
    if (parsed.weaponCodex && typeof parsed.weaponCodex === 'object') {
      for (const [wId, val] of Object.entries(parsed.weaponCodex)) {
        const n = Math.floor(Number(val) || 0);
        if (n > 0) merged.weaponCodex[wId] = n;
      }
    }

    // Schema v2 Cloud Meta, Protected Entitlements, Daily Ad Limits & Web Shop Inbox
    if (parsed.meta && typeof parsed.meta === 'object') {
      merged.meta.schemaVersion = 2;
      merged.meta.playerId = typeof parsed.meta.playerId === 'string' && parsed.meta.playerId.startsWith('AOG-')
        ? parsed.meta.playerId
        : generatePlayerId();
      merged.meta.saveRevision = Math.max(1, Math.floor(Number(parsed.meta.saveRevision) || 1));
      merged.meta.updatedAt = Number(parsed.meta.updatedAt) || Date.now();
      merged.meta.lastCloudSyncAt = parsed.meta.lastCloudSyncAt || null;
      merged.meta.pendingCloudSync = Boolean(parsed.meta.pendingCloudSync);
      merged.meta.authMode = ['guest', 'email', 'google'].includes(parsed.meta.authMode)
        ? parsed.meta.authMode
        : 'guest';
      merged.meta.accountEmail = typeof parsed.meta.accountEmail === 'string' ? parsed.meta.accountEmail : null;
    } else {
      merged.meta.playerId = generatePlayerId();
      merged.meta.updatedAt = Date.now();
    }

    merged.entitlements = mergeEntitlementsUnion(merged.entitlements, parsed.entitlements);

    if (parsed.adLimits && typeof parsed.adLimits === 'object') {
      merged.adLimits.date = typeof parsed.adLimits.date === 'string' ? parsed.adLimits.date : getTodayDateKey();
      merged.adLimits.counts = parsed.adLimits.counts && typeof parsed.adLimits.counts === 'object'
        ? { ...parsed.adLimits.counts }
        : {};
    } else {
      merged.adLimits.date = getTodayDateKey();
      merged.adLimits.counts = {};
    }

    if (Array.isArray(parsed.inbox)) {
      merged.inbox = parsed.inbox
        .filter((m) => m && typeof m === 'object' && m.id && m.title)
        .slice(0, 40)
        .map((m) => ({
          id: String(m.id),
          remote: Boolean(m.remote),
          source: String(m.source || 'web_shop'),
          title: String(m.title),
          description: String(m.description || ''),
          reward: m.reward && typeof m.reward === 'object' ? { ...m.reward } : {},
          claimed: Boolean(m.claimed),
          createdAt: Number(m.createdAt) || Date.now(),
        }));
    }

    return merged;
  }

  load() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return this._normalizeSave(null);
      return this._normalizeSave(JSON.parse(raw));
    } catch {
      return this._normalizeSave(null);
    }
  }

  save({ skipBump = false, silent = false } = {}) {
    if (!this.data.meta) this.data.meta = deepClone(DEFAULT_SAVE.meta);
    if (!this.data.meta.playerId) this.data.meta.playerId = generatePlayerId();
    if (!skipBump) {
      this.data.meta.saveRevision = (this.data.meta.saveRevision || 1) + 1;
      this.data.meta.updatedAt = Date.now();
      this.data.meta.pendingCloudSync = true;
    }
    try {
      const json = JSON.stringify(this.data);
      localStorage.setItem(STORAGE_KEY, json);
      // Mirror to Capacitor native SharedPreferences when running inside Android APK/AAB
      nativePreferencesSet(STORAGE_KEY, json).catch(() => {});
    } catch {
      // Ignore storage quota errors in restricted browsers
    }
    if (!silent) this._emitChange();
  }

  /**
   * Hydrates save from Android native SharedPreferences (`@capacitor/preferences`) if WebView
   * localStorage was cleared by the OS or has an older save revision.
   */
  async hydrateFromNativePreferences() {
    try {
      const raw = await nativePreferencesGet(STORAGE_KEY);
      if (!raw) return false;
      const parsed = JSON.parse(raw);
      if (!parsed || typeof parsed !== 'object') return false;
      const nativeRev = Number(parsed.meta?.saveRevision || 0);
      const localRev = Number(this.data?.meta?.saveRevision || 0);
      const localRuns = Number(this.data?.stats?.runsPlayed || 0);
      const nativeRuns = Number(parsed.stats?.runsPlayed || 0);
      if (nativeRev > localRev || (localRuns === 0 && nativeRuns > 0)) {
        const merged = this._normalizeSave(parsed);
        this.data = merged;
        localStorage.setItem(STORAGE_KEY, JSON.stringify(this.data));
        this._emitChange();
        return true;
      }
      return false;
    } catch {
      return false;
    }
  }

  setAccountMeta({ authMode, accountEmail } = {}) {
    if (!this.data.meta) this.data.meta = deepClone(DEFAULT_SAVE.meta);
    if (authMode) this.data.meta.authMode = authMode;
    if (accountEmail !== undefined) this.data.meta.accountEmail = accountEmail;
    this.save({ skipBump: true, silent: true });
  }

  markCloudSynced() {
    if (!this.data.meta) this.data.meta = deepClone(DEFAULT_SAVE.meta);
    this.data.meta.lastCloudSyncAt = Date.now();
    this.data.meta.pendingCloudSync = false;
    this.save({ skipBump: true, silent: true });
  }

  /**
   * Unlocks a God immediately (used by direct Store purchase, Starter Pack, or Restore Purchases).
   */
  forceUnlockGod(godId) {
    if (!GOD_IDS.includes(godId)) return false;
    this.data.unlockedGods[godId] = true;
    if (godId === 'alchemion') this.data.progression.alchemionUnlocked = true;
    this.save();
    return true;
  }

  setEntitlement(key, value) {
    if (!this.data.entitlements) this.data.entitlements = deepClone(DEFAULT_SAVE.entitlements);
    this.data.entitlements[key] = value;
    this.save();
  }

  recordPurchaseEntitlement(productId, receiptId = null) {
    if (!this.data.entitlements) this.data.entitlements = deepClone(DEFAULT_SAVE.entitlements);
    if (productId && !this.data.entitlements.purchasedProducts.includes(productId)) {
      this.data.entitlements.purchasedProducts.push(productId);
    }
    if (receiptId && !this.data.entitlements.claimedReceipts.includes(receiptId)) {
      this.data.entitlements.claimedReceipts.push(receiptId);
    }
    this.save();
  }

  recordPurchaseHistoryEntry({
    productId = '',
    title = '',
    titleEn = '',
    priceDisplay = '',
    source = 'google_play', // 'google_play' | 'ambrosia' | 'dev_sim' | 'web_shop'
    receiptId = '',
    grantedParts = [],
    reward = {},
    createdAt = Date.now(),
  } = {}) {
    if (!this.data.entitlements) this.data.entitlements = deepClone(DEFAULT_SAVE.entitlements);
    if (!Array.isArray(this.data.entitlements.purchaseHistory)) {
      this.data.entitlements.purchaseHistory = [];
    }
    const cleanReceipt = String(receiptId || '').trim();
    if (
      cleanReceipt &&
      this.data.entitlements.purchaseHistory.some((e) => e && e.receiptId === cleanReceipt)
    ) {
      return null;
    }
    const entry = {
      id: cleanReceipt || `pur_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      productId: String(productId || ''),
      title: String(title || ''),
      titleEn: String(titleEn || title || ''),
      priceDisplay: String(priceDisplay || ''),
      source: String(source || 'google_play'),
      receiptId: cleanReceipt,
      grantedParts: Array.isArray(grantedParts) ? grantedParts.slice(0, 6) : [],
      reward: reward && typeof reward === 'object' ? { ...reward } : {},
      createdAt: Number(createdAt) || Date.now(),
    };
    this.data.entitlements.purchaseHistory.unshift(entry);
    if (this.data.entitlements.purchaseHistory.length > 40) {
      this.data.entitlements.purchaseHistory.length = 40;
    }
    this.save();
    return entry;
  }

  getPurchaseHistory() {
    const list = this.data.entitlements?.purchaseHistory;
    return Array.isArray(list) ? list : [];
  }

  recordRedeemedCode(code) {
    if (!this.data.entitlements) this.data.entitlements = deepClone(DEFAULT_SAVE.entitlements);
    if (!this.data.entitlements.redeemedCodes.includes(code)) {
      this.data.entitlements.redeemedCodes.push(code);
      this.save();
    }
  }

  _ensureTodayAdLimits() {
    const today = getTodayDateKey();
    if (!this.data.adLimits || this.data.adLimits.date !== today) {
      this.data.adLimits = { date: today, counts: {} };
    }
  }

  getDailyAdCount(placement) {
    this._ensureTodayAdLimits();
    return Math.max(0, Math.floor(Number(this.data.adLimits.counts[placement]) || 0));
  }

  incrementDailyAdCount(placement) {
    this._ensureTodayAdLimits();
    this.data.adLimits.counts[placement] = this.getDailyAdCount(placement) + 1;
    this.save();
    return this.data.adLimits.counts[placement];
  }

  addInboxItem({ title, description = '', reward = {}, source = 'web_shop' }) {
    if (!Array.isArray(this.data.inbox)) this.data.inbox = [];
    const item = {
      id: `inb_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      source,
      title,
      description,
      reward: { ...reward },
      claimed: false,
      createdAt: Date.now(),
    };
    this.data.inbox.unshift(item);
    if (this.data.inbox.length > 40) this.data.inbox.length = 40;
    this.save();
    return item;
  }

  markInboxClaimed(inboxId) {
    const item = (this.data.inbox || []).find((m) => m.id === inboxId);
    if (!item) return false;
    item.claimed = true;
    this.save();
    return true;
  }

  /**
   * Merges authoritative Supabase `player_inbox` deliveries into `this.data.inbox` keyed by UUID.
   * Preserves local claimed status, reflects remote claims from other devices, and counts newly arrived gifts.
   */
  mergeRemoteInboxItems(remoteRows = []) {
    if (!Array.isArray(this.data.inbox)) this.data.inbox = [];
    if (!Array.isArray(remoteRows)) {
      const totalUnclaimed = this.data.inbox.filter((m) => m && !m.claimed).length;
      return { totalUnclaimed, newlyArrived: 0, changed: false };
    }

    const byId = new Map(this.data.inbox.map((m) => [String(m.id), m]));
    let newlyArrived = 0;
    let changed = false;

    for (const row of remoteRows) {
      if (!row || !row.id) continue;
      const id = String(row.id);
      const rewardObj =
        row.reward_payload && typeof row.reward_payload === 'object' ? { ...row.reward_payload } : {};
      const remoteClaimed = Boolean(row.claimed);
      const existing = byId.get(id);

      if (!existing) {
        const entry = {
          id,
          remote: true,
          source: String(row.source || 'web_shop'),
          title: String(row.title || 'Entrega del Panteón'),
          description: String(row.description || ''),
          reward: rewardObj,
          claimed: remoteClaimed,
          createdAt: Date.parse(row.created_at) || Date.now(),
        };
        this.data.inbox.unshift(entry);
        byId.set(id, entry);
        if (!remoteClaimed) newlyArrived++;
        changed = true;
      } else {
        const nextClaimed = Boolean(existing.claimed || remoteClaimed);
        if (existing.claimed !== nextClaimed || !existing.remote) {
          existing.claimed = nextClaimed;
          existing.remote = true;
          changed = true;
        }
        if (row.title && existing.title !== row.title) {
          existing.title = String(row.title);
          changed = true;
        }
        if (typeof row.description === 'string' && existing.description !== row.description) {
          existing.description = row.description;
          changed = true;
        }
      }
    }

    if (changed) {
      this.data.inbox.sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0));
      if (this.data.inbox.length > 40) this.data.inbox.length = 40;
      this.save({ skipBump: true, silent: true });
    }

    const totalUnclaimed = this.data.inbox.filter((m) => m && !m.claimed).length;
    return { totalUnclaimed, newlyArrived, changed };
  }

  /**
   * Applies a cloud save after sync or conflict resolution, ALWAYS preserving the union of paid entitlements!
   */
  applyRemoteSave(remoteData, strategy = 'cloud') {
    const normalizedRemote = this._normalizeSave(remoteData);
    const mergedEntitlements = mergeEntitlementsUnion(
      deepClone(this.data.entitlements),
      normalizedRemote.entitlements
    );
    // Preserve non-destructive union of skins, weapon skins, emblems & paid Battle Pass across conflict merges
    const unionSkins = { ...(this.data.unlockedSkins || {}), ...(normalizedRemote.unlockedSkins || {}) };
    const unionWeaponSkins = {
      ...(this.data.unlockedWeaponSkins || {}),
      ...(normalizedRemote.unlockedWeaponSkins || {}),
    };
    const unionPetSkins = {
      ...(this.data.unlockedPetSkins || {}),
      ...(normalizedRemote.unlockedPetSkins || {}),
    };
    const unionEmblems = { ...(this.data.unlockedEmblems || {}), ...(normalizedRemote.unlockedEmblems || {}) };
    const anyBpPremium = Boolean(this.data.battlePass?.premium || normalizedRemote.battlePass?.premium);

    if (strategy === 'cloud') {
      const localSettings = { ...this.data.settings };
      const localAuth = {
        authMode: this.data.meta.authMode,
        accountEmail: this.data.meta.accountEmail,
      };
      this.data = normalizedRemote;
      this.data.settings = localSettings;
      this.data.meta.authMode = localAuth.authMode;
      this.data.meta.accountEmail = localAuth.accountEmail;
    }
    this.data.entitlements = mergedEntitlements;
    this.data.unlockedSkins = { ...(this.data.unlockedSkins || {}), ...unionSkins };
    this.data.unlockedWeaponSkins = { ...(this.data.unlockedWeaponSkins || {}), ...unionWeaponSkins };
    this.data.unlockedPetSkins = { ...(this.data.unlockedPetSkins || {}), ...unionPetSkins };
    this.data.unlockedEmblems = { ...(this.data.unlockedEmblems || {}), ...unionEmblems };
    if (anyBpPremium && this.data.battlePass) {
      this.data.battlePass.premium = true;
      this.data.unlockedSkins.aurelius_eclipse_solar = true;
      this.data.unlockedWeaponSkins.wskin_aurelius_eclipse_solar = true;
    }
    // Guarantee any paid God, Battle Pass & Skin unlocks stay unlocked after merge
    if (mergedEntitlements.starterPackClaimed) this.data.unlockedGods.kronar = true;
    for (const pid of mergedEntitlements.purchasedProducts || []) {
      if (pid.startsWith('aog_god_')) {
        const gid = pid.replace('aog_god_', '');
        if (GOD_IDS.includes(gid)) this.data.unlockedGods[gid] = true;
      } else if (pid === BATTLE_PASS_SEASON.directSku && this.data.battlePass) {
        this.data.battlePass.premium = true;
        this.data.unlockedSkins.aurelius_eclipse_solar = true;
        this.data.unlockedWeaponSkins.wskin_aurelius_eclipse_solar = true;
      } else if (pid.startsWith('aog_skin_')) {
        const sid = pid.replace('aog_skin_', '');
        const sDef = SKINS_DATA[sid] || Object.values(SKINS_DATA).find((s) => s.sku === pid);
        if (sDef) {
          this.data.unlockedSkins[sDef.id] = true;
          if (sDef.weaponSkinId) this.data.unlockedWeaponSkins[sDef.weaponSkinId] = true;
        }
      }
    }
    this.save({ skipBump: false, silent: true });
    return this.data;
  }

  /**
   * Generates a compact base64 backup string so players can export/transfer progress even 100% offline.
   */
  exportBackupCode() {
    try {
      const json = JSON.stringify(this.data);
      const b64 = btoa(unescape(encodeURIComponent(json)));
      return `AOG2:${b64}`;
    } catch {
      return '';
    }
  }

  importBackupCode(rawCode) {
    try {
      const trimmed = String(rawCode || '').trim();
      if (!trimmed.startsWith('AOG2:')) {
        return { ok: false, error: 'Formato inválido. El código debe empezar con "AOG2:".' };
      }
      const json = decodeURIComponent(escape(atob(trimmed.slice(5))));
      const parsed = JSON.parse(json);
      const normalized = this._normalizeSave(parsed);
      normalized.entitlements = mergeEntitlementsUnion(this.data.entitlements, normalized.entitlements);
      this.data = normalized;
      this.save();
      return { ok: true, message: '✅ Respaldo restaurado correctamente.' };
    } catch {
      return { ok: false, error: 'El código de respaldo está dañado o incompleto.' };
    }
  }

  resetAllProgress() {
    try {
      localStorage.removeItem(STORAGE_KEY);
    } catch {
      // Ignore storage errors
    }
    this.data = this._normalizeSave(null);
    this.save({ skipBump: true, silent: true });
    return true;
  }

  getGodProgress(godId) {
    return this.data.gods[godId] || { level: 1, weaponUpgraded: false, ascended: false };
  }

  hasAnyAscendedGod() {
    return Object.values(this.data.gods).some((g) => g.ascended);
  }

  areBasePetsUnlocked() {
    return BASE_PET_IDS.every((id) => this.isPetUnlocked(id));
  }

  getUnlockedBasePetCount() {
    return BASE_PET_IDS.filter((id) => this.isPetUnlocked(id)).length;
  }

  isCrucibleTier4Unlocked() {
    const p = this.data.progression || {};
    return Boolean(p.normalCleared && p.hardCleared);
  }

  isBloomTier4Unlocked() {
    return this.areBasePetsUnlocked();
  }

  isTier4Unlocked() {
    return this.isCrucibleTier4Unlocked() || this.isBloomTier4Unlocked();
  }

  /**
   * Shooting Gallery & Armory (East Wing): unlocked upon completing the Campaign (3-3) for the first time!
   */
  isShootingGalleryUnlocked() {
    const p = this.data.progression || {};
    const s = this.data.stats || {};
    return Boolean(p.normalCleared || p.hardCleared || (s.victories || 0) > 0);
  }

  /**
   * Mythic Pet Garden (West Wing): unlocked upon completing the Campaign on HARD difficulty!
   * Preserves access for legacy saves that already unlocked a pet prior to this progression rule.
   */
  isPetGardenUnlocked() {
    const p = this.data.progression || {};
    if (p.hardCleared) return true;
    return Object.values(this.data.pets || {}).some((pet) => Boolean(pet?.unlocked));
  }

  isTutorialCompleted() {
    return Boolean(this.data.progression?.tutorialCompleted);
  }

  markTutorialCompleted() {
    if (!this.data.progression) {
      this.data.progression = deepClone(DEFAULT_SAVE.progression);
    }
    const firstTime = !this.data.progression.tutorialCompleted;
    this.data.progression.tutorialCompleted = true;
    this.save();
    return { firstTime };
  }

  isGodUnlocked(godId) {
    if (godId === 'aurelius') return true;
    return Boolean(this.data.unlockedGods?.[godId]);
  }

  getUnlockedGodCount() {
    return GOD_IDS.filter((id) => this.isGodUnlocked(id)).length;
  }

  getTrialRunes() {
    return Math.max(0, Math.floor(Number(this.data.trialRunes) || 0));
  }

  addTrialRunes(amount = 1) {
    const n = Math.max(0, Math.floor(Number(amount) || 0));
    if (n <= 0) return this.getTrialRunes();
    this.data.trialRunes = this.getTrialRunes() + n;
    this.save();
    return this.data.trialRunes;
  }

  spendTrialRune() {
    const cur = this.getTrialRunes();
    if (cur < 1) return false;
    this.data.trialRunes = cur - 1;
    this.save();
    return true;
  }

  /**
   * Evaluates full unlock state, task progress, checklist steps, and Essence purchase readiness for any God.
   */
  getGodUnlockStatus(godId) {
    const cfg = GOD_UNLOCK_CONFIG[godId] || { cost: 0, taskType: 'free', taskLabel: '' };
    const unlocked = this.isGodUnlocked(godId);
    const cost = cfg.cost || 0;
    const stats = this.data.stats || {};
    const pr = this.data.progression || {};

    let hasTask = false;
    let taskMet = true;
    let progressCurrent = 1;
    let progressTarget = 1;
    let steps = [];

    const en = isEnglish();
    if (cfg.taskType === 'free') {
      hasTask = false;
      taskMet = true;
    } else if (cfg.taskType === 'direct') {
      hasTask = false;
      taskMet = true;
      steps = [
        {
          done: true,
          label: en
            ? 'No prerequisite feat — awaken this statue directly with Divine Essence.'
            : 'Sin hazaña previa — despierta su estatua directamente con Esencia Divina.',
        },
      ];
    } else if (cfg.taskType === 'bosses_defeated') {
      hasTask = true;
      progressTarget = cfg.target || 3;
      progressCurrent = Math.min(progressTarget, stats.bossesDefeated || 0);
      taskMet = (stats.bossesDefeated || 0) >= progressTarget;
      steps = [
        {
          done: taskMet,
          label: en
            ? `Defeat ${progressTarget} biome Bosses (${progressCurrent} / ${progressTarget})`
            : `Derrotar ${progressTarget} Jefes de bioma (${progressCurrent} / ${progressTarget})`,
        },
      ];
    } else if (cfg.taskType === 'enemies_slain') {
      hasTask = true;
      progressTarget = cfg.target || 150;
      progressCurrent = Math.min(progressTarget, stats.enemiesSlain || 0);
      taskMet = (stats.enemiesSlain || 0) >= progressTarget;
      steps = [
        {
          done: taskMet,
          label: en
            ? `Slay ${progressTarget} enemies in total (${progressCurrent} / ${progressTarget})`
            : `Eliminar ${progressTarget} enemigos en total (${progressCurrent} / ${progressTarget})`,
        },
      ];
    } else if (cfg.taskType === 'normal_cleared') {
      hasTask = true;
      progressTarget = 1;
      taskMet = Boolean(pr.normalCleared);
      progressCurrent = taskMet ? 1 : 0;
      steps = [
        {
          done: taskMet,
          label: en
            ? 'Complete 1 Incursion on Normal mode (clear 3-3)'
            : 'Completar 1 Incursión en modo Normal (vencer 3-3)',
        },
      ];
    } else if (cfg.taskType === 'codex_discovered') {
      hasTask = true;
      progressTarget = cfg.target || 8;
      const discovered = this.getWeaponCodexSummary().discovered;
      progressCurrent = Math.min(progressTarget, discovered);
      taskMet = discovered >= progressTarget;
      steps = [
        {
          done: taskMet,
          label: en
            ? `Discover ${progressTarget} different weapons in the Codex (${progressCurrent} / ${progressTarget})`
            : `Descubrir ${progressTarget} armas distintas en el Códice (${progressCurrent} / ${progressTarget})`,
        },
      ];
    } else if (cfg.taskType === 'hard_cleared') {
      hasTask = true;
      progressTarget = 1;
      taskMet = Boolean(pr.hardCleared);
      progressCurrent = taskMet ? 1 : 0;
      steps = [
        {
          done: taskMet,
          label: en
            ? 'Complete 1 Incursion on Hard mode (clear 3-3)'
            : 'Completar 1 Incursión en modo Difícil (vencer 3-3)',
        },
      ];
    } else if (cfg.taskType === 'tier4_cleared') {
      hasTask = true;
      progressTarget = 1;
      taskMet = Boolean(pr.tier4Cleared);
      progressCurrent = taskMet ? 1 : 0;
      const tier4Open = this.isCrucibleTier4Unlocked();
      steps = [
        {
          done: Boolean(pr.normalCleared),
          label: en ? 'Complete Normal Incursion (3-3)' : 'Completa la Incursión en modo Normal (3-3)',
        },
        {
          done: Boolean(pr.hardCleared),
          label: en ? 'Complete Hard Incursion (3-3)' : 'Completa la Incursión en modo Difícil (3-3)',
        },
        {
          done: taskMet,
          label: tier4Open
            ? en
              ? 'Cross the Crucible Rift after 3-3 and defeat Prisma-Alchemos (4-3)'
              : 'Cruza la Grieta del Crisol tras 3-3 y vence a Prisma-Alchemos (4-3)'
            : en
            ? 'Unlock Tier 4 Crucible and defeat Prisma-Alchemos (4-3)'
            : 'Desbloquea el Crisol Tier 4 y vence a Prisma-Alchemos (4-3)',
        },
      ];
    } else if (cfg.taskType === 'bloom_tier4_cleared') {
      hasTask = true;
      progressTarget = 1;
      taskMet = Boolean(pr.bloomTier4Cleared);
      progressCurrent = taskMet ? 1 : 0;
      const basePetCount = this.getUnlockedBasePetCount();
      const bloomOpen = this.isBloomTier4Unlocked();
      steps = [
        {
          done: bloomOpen,
          label: en
            ? `Unlock all 4 Garden Pets (${basePetCount}/${BASE_PET_IDS.length}) to open Isles of the Celestial Bloom`
            : `Desbloquea las 4 mascotas del Jardín (${basePetCount}/${BASE_PET_IDS.length}) para abrir Islas de la Flor Celestial`,
        },
        {
          done: taskMet,
          label: bloomOpen
            ? en
              ? 'Cross the Celestial Bloom Portal after 3-3 and defeat the Knight of the Withered Bloom (4-3)'
              : 'Cruza el Portal de la Flor Celestial tras 3-3 y vence al Caballero de la Flor Marchita (4-3)'
            : en
            ? 'Unlock Isles of the Celestial Bloom (Tier 4) and defeat its final Boss (4-3)'
            : 'Desbloquea Islas de la Flor Celestial (Tier 4) y vence a su Jefe Final (4-3)',
        },
      ];
    }

    const canPurchase = !unlocked && taskMet && this.data.essence >= cost;
    return {
      godId,
      unlocked,
      cost,
      taskType: cfg.taskType,
      taskLabel: locUnlockTask(godId, cfg.taskLabel),
      hasTask,
      taskMet,
      progressCurrent,
      progressTarget,
      canPurchase,
      essenceNeeded: Math.max(0, cost - this.data.essence),
      steps,
    };
  }

  canUnlockGod(godId) {
    return this.getGodUnlockStatus(godId).canPurchase;
  }

  unlockGod(godId) {
    const st = this.getGodUnlockStatus(godId);
    if (!st.canPurchase) return false;
    this.data.essence -= st.cost;
    if (!this.data.unlockedGods) this.data.unlockedGods = { aurelius: true };
    this.data.unlockedGods[godId] = true;
    if (godId === 'alchemion') {
      if (!this.data.progression) this.data.progression = deepClone(DEFAULT_SAVE.progression);
      this.data.progression.alchemionUnlocked = true;
    }
    this.save();
    return true;
  }

  /**
   * Captures a snapshot of which task-gated Gods had already met their unlock condition.
   */
  snapshotGodUnlockTasks() {
    const snap = {};
    for (const id of GOD_IDS) {
      const st = this.getGodUnlockStatus(id);
      snap[id] = { unlocked: st.unlocked, taskMet: st.taskMet };
    }
    return snap;
  }

  /**
   * Compares current task states against a prior snapshot to list Gods whose awakening task
   * was newly completed during the run!
   */
  getNewlyMetGodTasks(beforeSnapshot) {
    if (!beforeSnapshot) return [];
    const newlyReady = [];
    for (const id of GOD_IDS) {
      const st = this.getGodUnlockStatus(id);
      const prev = beforeSnapshot[id];
      if (!st.unlocked && st.hasTask && st.taskMet && prev && !prev.taskMet) {
        newlyReady.push({
          godId: id,
          cost: st.cost,
          taskLabel: st.taskLabel,
        });
      }
    }
    return newlyReady;
  }

  markCampaignDifficultyCleared(difficulty) {
    if (!this.data.progression) {
      this.data.progression = deepClone(DEFAULT_SAVE.progression);
    }
    const wasTier4 = this.isCrucibleTier4Unlocked();
    const wasGallery = this.isShootingGalleryUnlocked();
    const wasGarden = this.isPetGardenUnlocked();
    if (difficulty === 'hard') this.data.progression.hardCleared = true;
    else this.data.progression.normalCleared = true;
    const isNowTier4 = this.isCrucibleTier4Unlocked();
    const isNowGallery = this.isShootingGalleryUnlocked();
    const isNowGarden = this.isPetGardenUnlocked();
    this.save();
    return {
      newlyUnlockedTier4: !wasTier4 && isNowTier4,
      newlyUnlockedGallery: !wasGallery && isNowGallery,
      newlyUnlockedPetGarden: !wasGarden && isNowGarden,
    };
  }

  markTier4Cleared() {
    if (!this.data.progression) {
      this.data.progression = deepClone(DEFAULT_SAVE.progression);
    }
    const wasTier4Cleared = Boolean(this.data.progression.tier4Cleared);
    this.data.progression.tier4Cleared = true;
    this.save();
    return {
      newlyClearedTier4: !wasTier4Cleared,
      newlyUnlockedAlchemion: !wasTier4Cleared && !this.isGodUnlocked('alchemion'),
    };
  }

  markBloomTier4Cleared() {
    if (!this.data.progression) {
      this.data.progression = deepClone(DEFAULT_SAVE.progression);
    }
    const wasCleared = Boolean(this.data.progression.bloomTier4Cleared);
    this.data.progression.bloomTier4Cleared = true;
    this.save();
    return {
      newlyClearedBloomTier4: !wasCleared,
      newlyReadyPetalia: !wasCleared && !this.isGodUnlocked('petalia'),
    };
  }

  addEssence(amount) {
    this.data.essence = Math.max(0, this.data.essence + Math.floor(amount));
    this.save();
  }

  getNextLevelCost(godId) {
    const prog = this.getGodProgress(godId);
    if (prog.level >= 5) return null;
    return UPGRADE_COSTS.LEVELS[prog.level];
  }

  canUpgradeGod(godId) {
    if (!this.isGodUnlocked(godId)) return false;
    const cost = this.getNextLevelCost(godId);
    return cost !== null && this.data.essence >= cost;
  }

  upgradeGod(godId) {
    if (!this.isGodUnlocked(godId)) return false;
    const cost = this.getNextLevelCost(godId);
    if (cost === null || this.data.essence < cost) return false;
    this.data.essence -= cost;
    this.data.gods[godId].level += 1;
    this.save();
    return true;
  }

  canForgeWeapon(godId) {
    if (!this.isGodUnlocked(godId)) return false;
    const prog = this.getGodProgress(godId);
    return prog.level >= 5 && !prog.weaponUpgraded && this.data.essence >= UPGRADE_COSTS.WEAPON_FORGE;
  }

  forgeWeapon(godId) {
    if (!this.canForgeWeapon(godId)) return false;
    this.data.essence -= UPGRADE_COSTS.WEAPON_FORGE;
    this.data.gods[godId].weaponUpgraded = true;
    this.save();
    return true;
  }

  canAscendGod(godId) {
    if (!this.isGodUnlocked(godId)) return false;
    const prog = this.getGodProgress(godId);
    return prog.level >= 5 && prog.weaponUpgraded && !prog.ascended && this.data.essence >= UPGRADE_COSTS.GOD_ASCENSION;
  }

  ascendGod(godId) {
    if (!this.canAscendGod(godId)) return false;
    this.data.essence -= UPGRADE_COSTS.GOD_ASCENSION;
    this.data.gods[godId].ascended = true;
    this.save();
    return true;
  }

  setSelectedGod(godId) {
    if (this.data.gods[godId]) {
      this.data.selectedGod = godId;
      this.save();
    }
  }

  getMaxTormentUnlocked() {
    const raw = Number(this.data.progression?.maxTormentUnlocked ?? 0);
    return Math.max(0, Math.min(TORMENT_LEVELS.length - 1, Math.floor(Number.isFinite(raw) ? raw : 0)));
  }

  /**
   * Torment is strictly exclusive to Hard difficulty and clamped to sequentially unlocked tiers.
   */
  getEffectiveTormentLevel() {
    if (this.data.difficulty !== 'hard') return 0;
    const maxUnlocked = this.getMaxTormentUnlocked();
    const selected = Math.floor(Number(this.data.tormentLevel || 0));
    return Math.max(0, Math.min(maxUnlocked, selected));
  }

  canUseTorment() {
    return this.data.difficulty === 'hard' && this.getMaxTormentUnlocked() > 0;
  }

  /**
   * Unlocks the next sequential Torment level (1 by 1) when clearing Campaign on Hard:
   * Hard T-0 -> unlocks T-I; Hard T-I -> unlocks T-II; ... Hard T-IV -> unlocks T-V.
   */
  unlockNextTormentIfEligible(difficulty, playedTormentLevel = 0) {
    if (difficulty !== 'hard') return { unlocked: false, newLevel: 0 };
    if (!this.data.progression) {
      this.data.progression = deepClone(DEFAULT_SAVE.progression);
    }
    const maxCap = TORMENT_LEVELS.length - 1;
    const currentMax = this.getMaxTormentUnlocked();
    const played = Math.max(0, Math.floor(Number(playedTormentLevel || 0)));
    if (currentMax < maxCap && played >= currentMax) {
      const nextLv = currentMax + 1;
      this.data.progression.maxTormentUnlocked = nextLv;
      this.save();
      return { unlocked: true, newLevel: nextLv };
    }
    return { unlocked: false, newLevel: 0 };
  }

  setDifficulty(diff) {
    if (diff === 'normal' || diff === 'hard') {
      this.data.difficulty = diff;
      // Torment is never allowed on Normal; clamp to unlocked cap when switching to Hard
      if (diff !== 'hard') {
        this.data.tormentLevel = 0;
      } else {
        this.data.tormentLevel = Math.max(0, Math.min(this.getMaxTormentUnlocked(), this.data.tormentLevel || 0));
      }
      this.save();
    }
  }

  setRunMode(mode) {
    if (mode !== RUN_MODES.CAMPAIGN && mode !== RUN_MODES.TOWER) return false;
    if (mode === RUN_MODES.TOWER && !this.hasAnyAscendedGod()) return false;
    this.data.runMode = mode;
    this.save();
    return true;
  }

  setTormentLevel(level) {
    if (this.data.difficulty !== 'hard') {
      this.data.tormentLevel = 0;
      return false;
    }
    const maxUnlocked = this.getMaxTormentUnlocked();
    if (maxUnlocked <= 0 && level > 0) return false;
    const clamped = Math.max(0, Math.min(maxUnlocked, Math.floor(level)));
    this.data.tormentLevel = clamped;
    this.save();
    return true;
  }

  updateSettings(partial) {
    Object.assign(this.data.settings, partial);
    this.save();
  }

  recordRun({ victory, bossesDefeated, enemiesSlain, essenceEarned, runMode = RUN_MODES.CAMPAIGN, towerFloor = 0, tormentLevel = 0 }) {
    this.data.stats.runsPlayed += 1;
    if (victory) {
      this.data.stats.victories += 1;
      if (tormentLevel > (this.data.stats.highestTormentVictory || 0)) {
        this.data.stats.highestTormentVictory = tormentLevel;
      }
    }
    let newTowerRecord = false;
    if (runMode === RUN_MODES.TOWER && towerFloor > (this.data.stats.bestTowerFloor || 0)) {
      this.data.stats.bestTowerFloor = towerFloor;
      newTowerRecord = true;
    }
    this.data.stats.bossesDefeated += bossesDefeated;
    this.data.stats.enemiesSlain += enemiesSlain;
    this.data.essence += Math.floor(essenceEarned);
    this.save();
    return { newTowerRecord };
  }

  // ==================== PRAYER STATUE (UNLOCK + 5 UPGRADE LEVELS) ====================
  getPrayerStatueState() {
    if (!this.data.prayerStatue) {
      this.data.prayerStatue = { unlocked: false, level: 0 };
    }
    return this.data.prayerStatue;
  }

  canUnlockPrayerStatue() {
    const st = this.getPrayerStatueState();
    return !st.unlocked && this.data.essence >= PRAYER_STATUE_CONFIG.UNLOCK_COST;
  }

  unlockPrayerStatue() {
    if (!this.canUnlockPrayerStatue()) return false;
    this.data.essence -= PRAYER_STATUE_CONFIG.UNLOCK_COST;
    this.data.prayerStatue = { unlocked: true, level: 0 };
    this.save();
    return true;
  }

  getNextPrayerStatueCost() {
    const st = this.getPrayerStatueState();
    if (!st.unlocked) return PRAYER_STATUE_CONFIG.UNLOCK_COST;
    if (st.level >= PRAYER_STATUE_CONFIG.MAX_LEVEL) return null;
    const nextCfg = PRAYER_STATUE_CONFIG.LEVELS[st.level + 1];
    return nextCfg ? nextCfg.upgradeCost : null;
  }

  canUpgradePrayerStatue() {
    const st = this.getPrayerStatueState();
    if (!st.unlocked || st.level >= PRAYER_STATUE_CONFIG.MAX_LEVEL) return false;
    const cost = this.getNextPrayerStatueCost();
    return cost !== null && this.data.essence >= cost;
  }

  upgradePrayerStatue() {
    if (!this.canUpgradePrayerStatue()) return false;
    const cost = this.getNextPrayerStatueCost();
    this.data.essence -= cost;
    this.data.prayerStatue.level = Math.min(PRAYER_STATUE_CONFIG.MAX_LEVEL, this.data.prayerStatue.level + 1);
    this.save();
    return true;
  }

  // ==================== MYTHIC PETS (1000 ◈ UNLOCK + 5 LEVELS + LV.5 MYSTICAL TREE AWAKENING) ====================
  getPetProgress(petId) {
    if (!this.data.pets) this.data.pets = {};
    if (!this.data.pets[petId]) {
      this.data.pets[petId] = { unlocked: false, level: 1, treeAwakened: false };
    }
    return this.data.pets[petId];
  }

  isPetUnlocked(petId) {
    return Boolean(PET_IDS.includes(petId) && this.getPetProgress(petId).unlocked);
  }

  getSelectedPet() {
    const id = this.data.selectedPet;
    return id && this.isPetUnlocked(id) ? id : null;
  }

  setSelectedPet(petId) {
    if (petId === null) {
      this.data.selectedPet = null;
      this.save();
      return true;
    }
    if (!this.isPetUnlocked(petId)) return false;
    this.data.selectedPet = petId;
    this.save();
    return true;
  }

  isPetRequirementMet(petId) {
    const def = PETS_DATA[petId];
    if (!def) return false;
    if (def.requiresGod && !this.isGodUnlocked(def.requiresGod)) return false;
    return true;
  }

  canUnlockPet(petId) {
    if (!PET_IDS.includes(petId)) return false;
    if (!this.isPetRequirementMet(petId)) return false;
    const p = this.getPetProgress(petId);
    return !p.unlocked && this.data.essence >= PET_UNLOCK_COST;
  }

  unlockPet(petId) {
    if (!this.canUnlockPet(petId)) return false;
    const wasBloomOpen = this.isBloomTier4Unlocked();
    this.data.essence -= PET_UNLOCK_COST;
    this.data.pets[petId] = { unlocked: true, level: 1, treeAwakened: false };
    const newlyUnlockedBloomTier4 = !wasBloomOpen && this.isBloomTier4Unlocked();
    this.save();
    return newlyUnlockedBloomTier4 ? { unlocked: true, newlyUnlockedBloomTier4: true } : true;
  }

  getNextPetUpgradeCost(petId) {
    const p = this.getPetProgress(petId);
    if (!p.unlocked || p.level >= PET_MAX_LEVEL) return null;
    return PET_UPGRADE_COSTS[p.level + 1] || null;
  }

  canUpgradePet(petId) {
    const p = this.getPetProgress(petId);
    if (!p.unlocked || p.level >= PET_MAX_LEVEL) return false;
    const cost = this.getNextPetUpgradeCost(petId);
    return cost !== null && this.data.essence >= cost;
  }

  upgradePet(petId) {
    if (!this.canUpgradePet(petId)) return false;
    const cost = this.getNextPetUpgradeCost(petId);
    this.data.essence -= cost;
    this.data.pets[petId].level = Math.min(PET_MAX_LEVEL, this.data.pets[petId].level + 1);
    this.save();
    return true;
  }

  canTreeAwakenPet(petId) {
    if (!PET_IDS.includes(petId)) return false;
    const p = this.getPetProgress(petId);
    return p.unlocked && p.level >= PET_MAX_LEVEL && !p.treeAwakened && this.data.essence >= PET_TREE_AWAKEN_COST;
  }

  treeAwakenPet(petId) {
    if (!this.canTreeAwakenPet(petId)) return false;
    this.data.essence -= PET_TREE_AWAKEN_COST;
    this.data.pets[petId].treeAwakened = true;
    this.save();
    return true;
  }

  getUnlockedPetCount() {
    return PET_IDS.filter((id) => this.isPetUnlocked(id)).length;
  }

  getTreeAwakenedPetCount() {
    return PET_IDS.filter((id) => this.getPetProgress(id).treeAwakened).length;
  }

  spendEssence(amount) {
    const cost = Math.max(0, Math.floor(Number(amount) || 0));
    if (cost <= 0) return true;
    if (this.data.essence < cost) return false;
    this.data.essence -= cost;
    this.save();
    return true;
  }

  // ==================== WEAPON CODEX (ARMORY BOOK: 0/10 -> 10/10 + INSTANT GOD STARTERS) ====================
  getWeaponDiscoveryCount(weaponId) {
    if (!weaponId || !this.data.weaponCodex) return 0;
    return Math.max(0, Math.floor(Number(this.data.weaponCodex[weaponId]) || 0));
  }

  recordWeaponDiscovery(weaponId) {
    if (!weaponId) return null;
    if (!this.data.weaponCodex) this.data.weaponCodex = {};
    const prevCount = this.getWeaponDiscoveryCount(weaponId);
    const count = prevCount + 1;
    this.data.weaponCodex[weaponId] = count;
    this.save();
    const max = WEAPON_CODEX_MAX_DISCOVERIES;
    return {
      weaponId,
      prevCount,
      count,
      max,
      justDiscovered: prevCount === 0,
      justMastered: prevCount < max && count >= max,
    };
  }

  isStarterWeaponCodexUnlocked(weapon) {
    if (!weapon || !weapon.isStarter || !weapon.godId) return false;
    if (!this.isGodUnlocked(weapon.godId)) return false;
    if (weapon.isUpgraded) {
      return Boolean(this.getGodProgress(weapon.godId)?.weaponUpgraded);
    }
    return true;
  }

  getWeaponCodexStatus(weapon) {
    const max = WEAPON_CODEX_MAX_DISCOVERIES;
    const count = this.getWeaponDiscoveryCount(weapon?.id);
    if (weapon?.isStarter) {
      const unlocked = this.isStarterWeaponCodexUnlocked(weapon);
      return {
        isGodWeapon: true,
        count,
        max,
        progress: unlocked ? max : 0,
        unlocked,
        mastered: unlocked,
        showArtwork: unlocked,
        showCoreStats: unlocked,
        showAdvStats: unlocked,
        showSpecial: unlocked,
        stage: unlocked ? 4 : 0,
      };
    }
    const mastered = count >= max;
    return {
      isGodWeapon: false,
      count,
      max,
      progress: Math.min(max, count),
      unlocked: mastered,
      mastered,
      showArtwork: count >= 1,
      showCoreStats: count >= 3,
      showAdvStats: count >= 6,
      showSpecial: count >= max,
      stage: count >= max ? 4 : count >= 6 ? 3 : count >= 3 ? 2 : count >= 1 ? 1 : 0,
    };
  }

  getWeaponCodexSummary() {
    let unlocked = 0;
    let discovered = 0;
    for (const w of ALL_CODEX_WEAPONS) {
      const st = this.getWeaponCodexStatus(w);
      if (st.unlocked) unlocked++;
      if (st.showArtwork) discovered++;
    }
    return {
      total: ALL_CODEX_WEAPONS.length,
      unlocked,
      discovered,
    };
  }

  // ==================== AMBROSIA FRAGMENTS (PREMIUM CURRENCY ✦) ====================
  getAmbrosiaFragments() {
    return Math.max(0, Math.floor(Number(this.data.ambrosiaFragments) || 0));
  }

  addAmbrosiaFragments(amount) {
    const n = Math.max(0, Math.floor(Number(amount) || 0));
    if (n <= 0) return this.getAmbrosiaFragments();
    this.data.ambrosiaFragments = this.getAmbrosiaFragments() + n;
    this.save();
    return this.data.ambrosiaFragments;
  }

  spendAmbrosiaFragments(amount) {
    const n = Math.max(0, Math.floor(Number(amount) || 0));
    if (n <= 0) return true;
    if (this.getAmbrosiaFragments() < n) return false;
    this.data.ambrosiaFragments = this.getAmbrosiaFragments() - n;
    this.save();
    return true;
  }

  // ==================== DIVINE SKINS, PHASE SELECTOR & WEAPON SKINS ====================
  isSkinUnlocked(skinId) {
    return Boolean(skinId && this.data.unlockedSkins?.[skinId]);
  }

  unlockSkin(skinId, { autoEquipWeapon = false } = {}) {
    const def = SKINS_DATA[skinId];
    if (!def) return false;
    if (!this.data.unlockedSkins) this.data.unlockedSkins = {};
    if (!this.data.unlockedWeaponSkins) this.data.unlockedWeaponSkins = {};
    if (!this.data.equippedWeaponSkins) this.data.equippedWeaponSkins = {};
    const newlyUnlocked = !this.data.unlockedSkins[skinId];
    this.data.unlockedSkins[skinId] = true;
    if (def.weaponSkinId) {
      this.data.unlockedWeaponSkins[def.weaponSkinId] = true;
      if (autoEquipWeapon && newlyUnlocked) {
        for (const wId of def.weaponIds || []) {
          if (!this.data.equippedWeaponSkins[wId]) {
            this.data.equippedWeaponSkins[wId] = def.weaponSkinId;
          }
        }
      }
    }
    this.save();
    return newlyUnlocked;
  }

  getEquippedSkinId(godId) {
    const sId = this.data.equippedSkins?.[godId] || null;
    return sId && this.isSkinUnlocked(sId) ? sId : null;
  }

  equipSkin(godId, skinId = null) {
    if (!this.data.equippedSkins) this.data.equippedSkins = {};
    if (!skinId) {
      delete this.data.equippedSkins[godId];
      this.save();
      return true;
    }
    const def = SKINS_DATA[skinId];
    if (!def || def.godId !== godId || !this.isSkinUnlocked(skinId)) return false;
    this.data.equippedSkins[godId] = skinId;
    this.save();
    return true;
  }

  getEquippedSkinPhase(godId) {
    const raw = this.data.equippedSkinPhase?.[godId];
    if (raw === 'base' || raw === 'ascended') return raw;
    return 'auto';
  }

  setEquippedSkinPhase(godId, phase = 'auto') {
    if (!this.data.equippedSkinPhase) this.data.equippedSkinPhase = {};
    const prog = this.getGodProgress(godId);
    if (phase === 'ascended' && !prog?.ascended) return false;
    if (phase !== 'base' && phase !== 'ascended' && phase !== 'auto') return false;
    this.data.equippedSkinPhase[godId] = phase;
    this.save();
    return true;
  }

  /**
   * Resolves whether a God should render in Ascended visual form (only possible if God is Ascended;
   * players who have Ascended a God may freely choose Base or Ascended visual phase!).
   */
  getEffectiveVisualAscended(godId) {
    const prog = this.getGodProgress(godId);
    if (!prog?.ascended) return false;
    const pref = this.getEquippedSkinPhase(godId);
    if (pref === 'base') return false;
    return true;
  }

  isWeaponSkinUnlocked(weaponSkinId) {
    return Boolean(weaponSkinId && this.data.unlockedWeaponSkins?.[weaponSkinId]);
  }

  getEquippedWeaponSkinId(weaponId) {
    const wsId = this.data.equippedWeaponSkins?.[weaponId] || null;
    return wsId && this.isWeaponSkinUnlocked(wsId) ? wsId : null;
  }

  equipWeaponSkin(weaponId, weaponSkinId = null) {
    if (!this.data.equippedWeaponSkins) this.data.equippedWeaponSkins = {};
    if (!weaponSkinId) {
      delete this.data.equippedWeaponSkins[weaponId];
      this.save();
      return true;
    }
    const ws = WEAPON_SKINS_DATA[weaponSkinId];
    if (!ws || !ws.weaponIds.includes(weaponId) || !this.isWeaponSkinUnlocked(weaponSkinId)) return false;
    this.data.equippedWeaponSkins[weaponId] = weaponSkinId;
    this.save();
    return true;
  }

  // ==================== SEASON EMBLEMS ====================
  isEmblemUnlocked(emblemId) {
    return Boolean(emblemId && this.data.unlockedEmblems?.[emblemId]);
  }

  unlockEmblem(emblemId, { autoEquip = true } = {}) {
    if (!EMBLEMS_DATA[emblemId]) return false;
    if (!this.data.unlockedEmblems) this.data.unlockedEmblems = {};
    const fresh = !this.data.unlockedEmblems[emblemId];
    this.data.unlockedEmblems[emblemId] = true;
    if (autoEquip && !this.data.equippedEmblem) {
      this.data.equippedEmblem = emblemId;
    }
    this.save();
    return fresh;
  }

  getEquippedEmblem() {
    const id = this.data.equippedEmblem;
    return id && this.isEmblemUnlocked(id) ? EMBLEMS_DATA[id] || null : null;
  }

  equipEmblem(emblemId = null) {
    if (!emblemId) {
      this.data.equippedEmblem = null;
      this.save();
      return true;
    }
    if (!this.isEmblemUnlocked(emblemId)) return false;
    this.data.equippedEmblem = emblemId;
    this.save();
    return true;
  }

  // ==================== BATTLE PASS (SEASON I: ECLIPSE DEL OLIMPO) ====================
  ensureBattlePassPeriods() {
    if (!this.data.battlePass || typeof this.data.battlePass !== 'object') {
      this.data.battlePass = deepClone(DEFAULT_BATTLE_PASS);
    }
    const bp = this.data.battlePass;
    let changed = false;
    if (!Number.isFinite(Number(bp.level)) || bp.level < 1) {
      bp.level = 1;
      changed = true;
    }
    if (!Number.isFinite(Number(bp.xp)) || bp.xp < 0) {
      bp.xp = 0;
      changed = true;
    }
    if (!Number.isFinite(Number(bp.weeklyXp)) || bp.weeklyXp < 0) {
      bp.weeklyXp = 0;
      changed = true;
    }
    if (!Array.isArray(bp.claimedFree)) {
      bp.claimedFree = [];
      changed = true;
    }
    if (!Array.isArray(bp.claimedPaid)) {
      bp.claimedPaid = [];
      changed = true;
    }
    if (!bp.dailyProgress || typeof bp.dailyProgress !== 'object') {
      bp.dailyProgress = {};
      changed = true;
    }
    if (!bp.weeklyProgress || typeof bp.weeklyProgress !== 'object') {
      bp.weeklyProgress = {};
      changed = true;
    }
    if (!bp.seasonProgress || typeof bp.seasonProgress !== 'object') {
      bp.seasonProgress = {};
      changed = true;
    }
    if (!Array.isArray(bp.claimedDailyMissions)) {
      bp.claimedDailyMissions = [];
      changed = true;
    }
    if (!Array.isArray(bp.claimedWeeklyMissions)) {
      bp.claimedWeeklyMissions = [];
      changed = true;
    }
    if (!Array.isArray(bp.claimedSeasonMissions)) {
      bp.claimedSeasonMissions = [];
      changed = true;
    }
    const dayKey = getDayPeriodKey();
    const weekKey = getWeekPeriodKey();
    if (bp.dailyKey !== dayKey) {
      bp.dailyKey = dayKey;
      bp.dailyProgress = {};
      bp.claimedDailyMissions = [];
      changed = true;
    }
    if (bp.weeklyKey !== weekKey) {
      bp.weeklyKey = weekKey;
      bp.weeklyXp = 0;
      bp.weeklyProgress = {};
      bp.claimedWeeklyMissions = [];
      changed = true;
    }
    if (changed) this.save({ skipBump: true, silent: true });
    return bp;
  }

  getBattlePassState() {
    return this.ensureBattlePassPeriods();
  }

  unlockBattlePassPremium() {
    const bp = this.ensureBattlePassPeriods();
    const wasPremium = Boolean(bp.premium);
    bp.premium = true;
    // Automatically ensure Level 1 skin is claimable (or granted on first claim); save immediately
    this.save();
    return !wasPremium;
  }

  addBattlePassXp(amount, { respectWeeklyCap = true } = {}) {
    const bp = this.ensureBattlePassPeriods();
    let gain = Math.max(0, Math.floor(Number(amount) || 0));
    if (gain <= 0 || bp.level >= BATTLE_PASS_SEASON.maxLevel) {
      return { addedXp: 0, levelsGained: 0, level: bp.level, xp: bp.xp };
    }
    if (respectWeeklyCap) {
      const rem = Math.max(0, BATTLE_PASS_SEASON.weeklyXpCap - (bp.weeklyXp || 0));
      gain = Math.min(gain, rem);
    }
    if (gain <= 0) return { addedXp: 0, levelsGained: 0, level: bp.level, xp: bp.xp, capped: true };

    if (respectWeeklyCap) bp.weeklyXp = (bp.weeklyXp || 0) + gain;
    let totalXp = (bp.xp || 0) + gain;
    let levelsGained = 0;
    while (totalXp >= BATTLE_PASS_SEASON.xpPerLevel && bp.level < BATTLE_PASS_SEASON.maxLevel) {
      totalXp -= BATTLE_PASS_SEASON.xpPerLevel;
      bp.level += 1;
      levelsGained += 1;
    }
    if (bp.level >= BATTLE_PASS_SEASON.maxLevel) totalXp = 0;
    bp.xp = totalXp;
    this.save();
    return { addedXp: gain, levelsGained, level: bp.level, xp: bp.xp };
  }

  buyBattlePassLevel() {
    const bp = this.ensureBattlePassPeriods();
    if (bp.level >= BATTLE_PASS_SEASON.maxLevel) return { ok: false, reason: 'max_level' };
    if (!this.spendAmbrosiaFragments(BATTLE_PASS_SEASON.buyLevelCostFragments)) {
      return { ok: false, reason: 'insufficient_fragments' };
    }
    bp.level = Math.min(BATTLE_PASS_SEASON.maxLevel, bp.level + 1);
    if (bp.level >= BATTLE_PASS_SEASON.maxLevel) bp.xp = 0;
    this.save();
    return { ok: true, level: bp.level };
  }

  recordBattlePassProgress(metric, delta = 1, { mode = 'add' } = {}) {
    if (!metric || delta <= 0) return;
    const bp = this.ensureBattlePassPeriods();
    const apply = (bucket) => {
      if (mode === 'max') {
        bucket[metric] = Math.max(Number(bucket[metric]) || 0, delta);
      } else {
        bucket[metric] = (Number(bucket[metric]) || 0) + delta;
      }
    };
    apply(bp.dailyProgress);
    apply(bp.weeklyProgress);
    apply(bp.seasonProgress);
    this.save({ skipBump: true });
  }

  getBattlePassMissionProgress(mission) {
    const bp = this.ensureBattlePassPeriods();
    const bucket =
      mission.period === 'daily'
        ? bp.dailyProgress
        : mission.period === 'weekly'
        ? bp.weeklyProgress
        : bp.seasonProgress;
    const claimedList =
      mission.period === 'daily'
        ? bp.claimedDailyMissions
        : mission.period === 'weekly'
        ? bp.claimedWeeklyMissions
        : bp.claimedSeasonMissions;
    let current = Number(bucket?.[mission.metric]) || 0;
    if (mission.metric === 'bestTowerFloor') {
      current = Math.max(current, Number(this.data.stats?.bestTowerFloor) || 0);
    }
    const claimed = claimedList.includes(mission.id);
    const completed = current >= mission.target;
    return { current: Math.min(mission.target, current), target: mission.target, completed, claimed };
  }

  claimBattlePassMission(missionId) {
    const mission = BATTLE_PASS_MISSIONS.find((m) => m.id === missionId);
    if (!mission) return { ok: false, reason: 'not_found' };
    const st = this.getBattlePassMissionProgress(mission);
    if (!st.completed || st.claimed) return { ok: false, reason: 'not_claimable' };
    const bp = this.ensureBattlePassPeriods();
    const listKey =
      mission.period === 'daily'
        ? 'claimedDailyMissions'
        : mission.period === 'weekly'
        ? 'claimedWeeklyMissions'
        : 'claimedSeasonMissions';
    bp[listKey].push(mission.id);
    // Season missions bypass weekly XP soft-cap so players never lose milestone XP
    const res = this.addBattlePassXp(mission.xp, { respectWeeklyCap: mission.period !== 'season' });
    this.save();
    return { ok: true, mission, ...res };
  }

  isPetSkinUnlocked(petSkinId) {
    return Boolean(petSkinId && this.data.unlockedPetSkins?.[petSkinId]);
  }

  unlockPetSkin(petSkinId) {
    const def = PET_SKINS_DATA[petSkinId];
    if (!def) return false;
    if (!this.data.unlockedPetSkins) this.data.unlockedPetSkins = {};
    const newlyUnlocked = !this.data.unlockedPetSkins[petSkinId];
    this.data.unlockedPetSkins[petSkinId] = true;
    this.save();
    return newlyUnlocked;
  }

  getEquippedPetSkinId(petId) {
    const psId = this.data.equippedPetSkins?.[petId] || null;
    return psId && this.isPetSkinUnlocked(psId) && PET_SKINS_DATA[psId]?.petId === petId ? psId : null;
  }

  equipPetSkin(petId, petSkinId = null) {
    if (!PET_IDS.includes(petId)) return false;
    if (!this.data.equippedPetSkins) this.data.equippedPetSkins = {};
    if (!petSkinId) {
      delete this.data.equippedPetSkins[petId];
      this.save();
      return true;
    }
    const def = PET_SKINS_DATA[petSkinId];
    if (!def || def.petId !== petId || !this.isPetSkinUnlocked(petSkinId)) return false;
    this.data.equippedPetSkins[petId] = petSkinId;
    this.save();
    return true;
  }

  _grantBattlePassRewardItem(rew) {
    if (!rew) return null;
    if (rew.type === 'fragments') {
      this.addAmbrosiaFragments(rew.amount || 0);
    } else if (rew.type === 'essence') {
      this.addEssence(rew.amount || 0);
    } else if (rew.type === 'trialRunes') {
      this.addTrialRunes(rew.amount || 0);
    } else if (rew.type === 'skin' && rew.skinId) {
      this.unlockSkin(rew.skinId);
      if (rew.bonusPetSkinId) {
        this.unlockPetSkin(rew.bonusPetSkinId);
      }
    } else if (rew.type === 'petSkin' && rew.petSkinId) {
      this.unlockPetSkin(rew.petSkinId);
    } else if (rew.type === 'weaponSkin' && rew.weaponSkinId) {
      if (!this.data.unlockedWeaponSkins) this.data.unlockedWeaponSkins = {};
      this.data.unlockedWeaponSkins[rew.weaponSkinId] = true;
    } else if (rew.type === 'emblem' && rew.emblemId) {
      this.unlockEmblem(rew.emblemId);
    }
    return rew;
  }

  claimBattlePassReward(level, track = 'free') {
    const bp = this.ensureBattlePassPeriods();
    const row = BATTLE_PASS_LEVELS.find((r) => r.level === level);
    if (!row) return { ok: false, reason: 'not_found' };
    if (level > bp.level) return { ok: false, reason: 'locked_level' };
    if (track === 'paid' && !bp.premium) return { ok: false, reason: 'requires_premium' };
    const claimedArr = track === 'paid' ? bp.claimedPaid : bp.claimedFree;
    if (claimedArr.includes(level)) return { ok: false, reason: 'already_claimed' };
    claimedArr.push(level);
    const reward = track === 'paid' ? row.paid : row.free;
    this._grantBattlePassRewardItem(reward);
    this.save();
    return { ok: true, level, track, reward };
  }

  claimAllBattlePassRewards() {
    const bp = this.ensureBattlePassPeriods();
    const claimed = [];
    for (const row of BATTLE_PASS_LEVELS) {
      if (row.level > bp.level) break;
      if (!bp.claimedFree.includes(row.level)) {
        bp.claimedFree.push(row.level);
        this._grantBattlePassRewardItem(row.free);
        claimed.push({ level: row.level, track: 'free', reward: row.free });
      }
      if (bp.premium && !bp.claimedPaid.includes(row.level)) {
        bp.claimedPaid.push(row.level);
        this._grantBattlePassRewardItem(row.paid);
        claimed.push({ level: row.level, track: 'paid', reward: row.paid });
      }
    }
    if (claimed.length > 0) this.save();
    return claimed;
  }

  getBattlePassBadgeCount() {
    const bp = this.ensureBattlePassPeriods();
    let count = 0;
    for (const row of BATTLE_PASS_LEVELS) {
      if (row.level > bp.level) break;
      if (!bp.claimedFree.includes(row.level)) count++;
      if (bp.premium && !bp.claimedPaid.includes(row.level)) count++;
    }
    for (const m of BATTLE_PASS_MISSIONS) {
      const st = this.getBattlePassMissionProgress(m);
      if (st.completed && !st.claimed) count++;
    }
    return count;
  }
}

