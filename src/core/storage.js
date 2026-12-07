// Persistent save system (localStorage) for Sanctuary progression & settings

import { UPGRADE_COSTS, RUN_MODES, TORMENT_LEVELS } from './constants.js';

const STORAGE_KEY = 'ascension_of_gods_save_v1';

const DEFAULT_SAVE = {
  essence: 160, // Starter essence so players can test upgrades in Sanctuary immediately
  selectedGod: 'kronar',
  difficulty: 'normal',
  runMode: RUN_MODES.CAMPAIGN,
  tormentLevel: 0,
  settings: {
    sfxVolume: 0.8,
    musicVolume: 0.45,
    muted: false,
  },
  gods: {
    kronar: { level: 1, weaponUpgraded: false, ascended: false },
    seleneira: { level: 1, weaponUpgraded: false, ascended: false },
    vulkanox: { level: 1, weaponUpgraded: false, ascended: false },
    zephyrion: { level: 1, weaponUpgraded: false, ascended: false },
    sylvana: { level: 1, weaponUpgraded: false, ascended: false },
    aetherion: { level: 1, weaponUpgraded: false, ascended: false },
    nyxario: { level: 1, weaponUpgraded: false, ascended: false },
    alchemion: { level: 1, weaponUpgraded: false, ascended: false },
  },
  stats: {
    runsPlayed: 0,
    victories: 0,
    bossesDefeated: 0,
    enemiesSlain: 0,
    bestTowerFloor: 0,
    highestTormentVictory: 0,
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

  getGodProgress(godId) {
    return this.data.gods[godId] || { level: 1, weaponUpgraded: false, ascended: false };
  }

  hasAnyAscendedGod() {
    return Object.values(this.data.gods).some((g) => g.ascended);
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
    const cost = this.getNextLevelCost(godId);
    return cost !== null && this.data.essence >= cost;
  }

  upgradeGod(godId) {
    const cost = this.getNextLevelCost(godId);
    if (cost === null || this.data.essence < cost) return false;
    this.data.essence -= cost;
    this.data.gods[godId].level += 1;
    this.save();
    return true;
  }

  canForgeWeapon(godId) {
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
}
