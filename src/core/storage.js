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

const DEFAULT_SAVE = {
  essence: 160, // Starter essence for early testing / Prayer Statue unlock
  trialRunes: 0, // Rare Divine Trial Runes (unlock 1-run Lv.1 trial of any locked God)
  selectedGod: 'aurelius',
  selectedPet: null, // null | 'pyrophoenix' | 'aureowl' | 'chelonio' | 'cerberito' | 'bichito'
  difficulty: 'normal',
  runMode: RUN_MODES.CAMPAIGN,
  tormentLevel: 0,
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

function mergeEntitlementsUnion(targetEnt, sourceEnt) {
  const t = targetEnt || deepClone(DEFAULT_SAVE.entitlements);
  const s = sourceEnt || {};
  t.removeAds = Boolean(t.removeAds || s.removeAds);
  t.starterPackClaimed = Boolean(t.starterPackClaimed || s.starterPackClaimed);
  const uniq = (a = [], b = []) => Array.from(new Set([...(Array.isArray(a) ? a : []), ...(Array.isArray(b) ? b : [])]));
  t.purchasedProducts = uniq(t.purchasedProducts, s.purchasedProducts);
  t.claimedReceipts = uniq(t.claimedReceipts, s.claimedReceipts);
  t.redeemedCodes = uniq(t.redeemedCodes, s.redeemedCodes);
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
    if (typeof parsed.trialRunes === 'number') {
      merged.trialRunes = Math.max(0, Math.floor(parsed.trialRunes));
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
    // Guarantee any paid God unlocks stay unlocked after merge
    if (mergedEntitlements.starterPackClaimed) this.data.unlockedGods.kronar = true;
    for (const pid of mergedEntitlements.purchasedProducts || []) {
      if (pid.startsWith('aog_god_')) {
        const gid = pid.replace('aog_god_', '');
        if (GOD_IDS.includes(gid)) this.data.unlockedGods[gid] = true;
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
}

