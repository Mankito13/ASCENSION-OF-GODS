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
import { PET_IDS, PET_UNLOCK_COST, PET_MAX_LEVEL, PET_UPGRADE_COSTS, PET_TREE_AWAKEN_COST } from '../data/pets.js';
import { ALL_CODEX_WEAPONS } from '../data/weapons.js';

const STORAGE_KEY = 'ascension_of_gods_save_v1';

const DEFAULT_SAVE = {
  essence: 160, // Starter essence for early testing / Prayer Statue unlock
  selectedGod: 'aurelius',
  selectedPet: null, // null | 'pyrophoenix' | 'aureowl' | 'chelonio' | 'cerberito'
  difficulty: 'normal',
  runMode: RUN_MODES.CAMPAIGN,
  tormentLevel: 0,
  settings: {
    sfxVolume: 0.8,
    musicVolume: 0.45,
    muted: false,
    graphicsQuality: 'auto', // 'auto' | 'high' | 'medium' | 'low'
    showFps: false,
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
  },
  pets: {
    pyrophoenix: { unlocked: false, level: 1, treeAwakened: false },
    aureowl: { unlocked: false, level: 1, treeAwakened: false },
    chelonio: { unlocked: false, level: 1, treeAwakened: false },
    cerberito: { unlocked: false, level: 1, treeAwakened: false },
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
    tier4Cleared: false,       // Tier 4 Biome completed (4-3 Prisma-Alchemos defeated)
    alchemionUnlocked: false,  // Synced with unlockedGods.alchemion for backward compatibility
  },
};

function deepClone(obj) {
  return JSON.parse(JSON.stringify(obj));
}

export class SaveManager {
  constructor() {
    this.data = this.load();
  }

  load() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return deepClone(DEFAULT_SAVE);
      const parsed = JSON.parse(raw);
      const merged = deepClone(DEFAULT_SAVE);
      if (typeof parsed.essence === 'number') merged.essence = Math.max(0, Math.floor(parsed.essence));
      if (parsed.selectedGod && merged.gods[parsed.selectedGod]) merged.selectedGod = parsed.selectedGod;
      if (parsed.difficulty === 'normal' || parsed.difficulty === 'hard') merged.difficulty = parsed.difficulty;
      if (parsed.settings) {
        Object.assign(merged.settings, parsed.settings);
      }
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
      }

      // Staged God Unlocks + Automatic Legacy Save Migration:
      // - Saves with `unlockedGods` keep their exact unlock map (Aurelius always true).
      // - Legacy saves (missing `unlockedGods`) unlock Aurelius AND preserve every God the player
      //   already invested Essence in (level > 1, weaponUpgraded, ascended) or previously unlocked Alchemion!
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

      // Never start with a locked god selected
      if (!merged.unlockedGods[merged.selectedGod]) {
        merged.selectedGod = 'aurelius';
      }

      const anyAscended = Object.values(merged.gods).some((g) => g.ascended);
      if (anyAscended && (parsed.runMode === RUN_MODES.CAMPAIGN || parsed.runMode === RUN_MODES.TOWER)) {
        merged.runMode = parsed.runMode;
      }
      if (anyAscended && typeof parsed.tormentLevel === 'number') {
        merged.tormentLevel = Math.max(0, Math.min(TORMENT_LEVELS.length - 1, Math.floor(parsed.tormentLevel)));
      }
      if (parsed.stats) {
        Object.assign(merged.stats, parsed.stats);
      }
      if (parsed.weaponCodex && typeof parsed.weaponCodex === 'object') {
        for (const [wId, val] of Object.entries(parsed.weaponCodex)) {
          const n = Math.floor(Number(val) || 0);
          if (n > 0) merged.weaponCodex[wId] = n;
        }
      }
      return merged;
    } catch {
      return deepClone(DEFAULT_SAVE);
    }
  }

  save() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(this.data));
    } catch {
      // Ignore storage quota errors in restricted browsers
    }
  }

  resetAllProgress() {
    try {
      localStorage.removeItem(STORAGE_KEY);
    } catch {
      // Ignore storage errors
    }
    this.data = deepClone(DEFAULT_SAVE);
    this.save();
    return true;
  }

  getGodProgress(godId) {
    return this.data.gods[godId] || { level: 1, weaponUpgraded: false, ascended: false };
  }

  hasAnyAscendedGod() {
    return Object.values(this.data.gods).some((g) => g.ascended);
  }

  isTier4Unlocked() {
    const p = this.data.progression || {};
    return Boolean(p.normalCleared && p.hardCleared);
  }

  isGodUnlocked(godId) {
    if (godId === 'aurelius') return true;
    return Boolean(this.data.unlockedGods?.[godId]);
  }

  getUnlockedGodCount() {
    return GOD_IDS.filter((id) => this.isGodUnlocked(id)).length;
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

    if (cfg.taskType === 'free') {
      hasTask = false;
      taskMet = true;
    } else if (cfg.taskType === 'direct') {
      hasTask = false;
      taskMet = true;
      steps = [
        {
          done: true,
          label: 'Sin hazaña previa — despierta su estatua directamente con Esencia Divina.',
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
          label: `Derrotar ${progressTarget} Jefes de bioma (${progressCurrent} / ${progressTarget})`,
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
          label: `Eliminar ${progressTarget} enemigos en total (${progressCurrent} / ${progressTarget})`,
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
          label: 'Completar 1 Incursión en modo Normal (vencer 3-3)',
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
          label: `Descubrir ${progressTarget} armas distintas en el Códice (${progressCurrent} / ${progressTarget})`,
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
          label: 'Completar 1 Incursión en modo Difícil (vencer 3-3)',
        },
      ];
    } else if (cfg.taskType === 'tier4_cleared') {
      hasTask = true;
      progressTarget = 1;
      taskMet = Boolean(pr.tier4Cleared);
      progressCurrent = taskMet ? 1 : 0;
      const tier4Open = this.isTier4Unlocked();
      steps = [
        { done: Boolean(pr.normalCleared), label: 'Completa la Incursión en modo Normal (3-3)' },
        { done: Boolean(pr.hardCleared), label: 'Completa la Incursión en modo Difícil (3-3)' },
        {
          done: taskMet,
          label: tier4Open
            ? 'Cruza la Grieta del Crisol tras 3-3 y vence a Prisma-Alchemos (4-3)'
            : 'Desbloquea el Bioma Tier 4 y vence a Prisma-Alchemos (4-3)',
        },
      ];
    }

    const canPurchase = !unlocked && taskMet && this.data.essence >= cost;
    return {
      godId,
      unlocked,
      cost,
      taskType: cfg.taskType,
      taskLabel: cfg.taskLabel,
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
    const wasUnlocked = this.isTier4Unlocked();
    if (difficulty === 'hard') this.data.progression.hardCleared = true;
    else this.data.progression.normalCleared = true;
    const isNowUnlocked = this.isTier4Unlocked();
    this.save();
    return { newlyUnlockedTier4: !wasUnlocked && isNowUnlocked };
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

  setDifficulty(diff) {
    if (diff === 'normal' || diff === 'hard') {
      this.data.difficulty = diff;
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
    if (!this.hasAnyAscendedGod()) return false;
    const clamped = Math.max(0, Math.min(TORMENT_LEVELS.length - 1, Math.floor(level)));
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

  canUnlockPet(petId) {
    if (!PET_IDS.includes(petId)) return false;
    const p = this.getPetProgress(petId);
    return !p.unlocked && this.data.essence >= PET_UNLOCK_COST;
  }

  unlockPet(petId) {
    if (!this.canUnlockPet(petId)) return false;
    this.data.essence -= PET_UNLOCK_COST;
    this.data.pets[petId] = { unlocked: true, level: 1, treeAwakened: false };
    this.save();
    return true;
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

