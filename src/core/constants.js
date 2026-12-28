// Core game configuration and constants for ASCENSION OF GODS

export const GAME_STATES = {
  TITLE: 'TITLE',
  SANCTUARY: 'SANCTUARY',
  LOBBY: 'LOBBY',
  LOBBY_MODAL: 'LOBBY_MODAL',
  PLAYING: 'PLAYING',
  CHEST_MODAL: 'CHEST_MODAL',
  BLESSING_MODAL: 'BLESSING_MODAL',
  ALTAR_MODAL: 'ALTAR_MODAL',
  REVIVE_MODAL: 'REVIVE_MODAL',
  PAUSED: 'PAUSED',
  VICTORY: 'VICTORY',
  DEFEAT: 'DEFEAT',
  AMBROSIA_CHAMBER: 'AMBROSIA_CHAMBER',
};

export const TILE_SIZE = 2.0;

export const TILE_TYPES = {
  FLOOR: 0,
  WALL: 1,
  WATER: 2,   // Blocks movement, projectiles fly over
  BUSH: 3,    // Cover zone: Zephyrion speed bonus, Seleneira detects enemies inside
};

export const FIXED_DT = 1 / 60;
export const MAX_FRAME_DT = 0.05;

export const CAMERA_CONFIG = {
  BASE_FOV: 42,
  HEIGHT: 19.5,
  DEPTH_OFFSET: 13.5, // ~55 degree elevation angle
  FOLLOW_SMOOTH: 8.5,
  AIM_LEAD: 2.1,
  ZOOM_SMOOTH: 7.0,
};

export const PLAYER_CONFIG = {
  RADIUS: 0.62,
  INVULN_DURATION: 0.72,
  SHIELD_REGEN_DELAY: 4.0,     // Seconds without taking damage before shield restores
  SHIELD_REGEN_INTERVAL: 0.35, // Rapid segment restoration once delay passes
  INTERACT_RADIUS: 2.5,
  PICKUP_MAGNET_RADIUS: 4.2,
  PICKUP_COLLECT_RADIUS: 0.85,
  HOLD_AIM_THRESHOLD: 0.16,    // Seconds holding LMB to enter manual ground-preview aim
};

export const DIFFICULTY_SETTINGS = {
  normal: {
    id: 'normal',
    label: 'NORMAL',
    enemyHpMult: 1.0,
    bossHpMult: 1.0,
    bossDamageResist: 0.12,          // 12% base divine armor on bosses in Normal
    bossMaxHitFraction: 0.16,        // Single hit cannot strip >16% of boss max HP
    bossPhaseShieldDuration: 0.65,   // Brief phase transition armor window
    bossPhaseShieldMitigation: 0.65, // 65% mitigation during phase transition
    bossCcResist: 0.0,
    enemyFireRateMult: 1.0,
    bulletSpeedMult: 1.0,
    essenceMult: 1.0,
    extraEnemies: 0,
  },
  hard: {
    id: 'hard',
    label: 'DIFÍCIL',
    enemyHpMult: 1.38,
    bossHpMult: 1.45,                // Bosses have ~2.0x HP vs Normal on Hard T-0
    bossDamageResist: 0.22,          // 22% divine armor on Hard T-0
    bossMaxHitFraction: 0.12,        // Single hit cannot strip >12% of boss max HP
    bossPhaseShieldDuration: 0.85,
    bossPhaseShieldMitigation: 0.70,
    bossCcResist: 0.15,
    enemyFireRateMult: 1.22,
    bulletSpeedMult: 1.15,
    essenceMult: 1.5,
    extraEnemies: 2,
  },
};

export const RUN_MODES = {
  CAMPAIGN: 'campaign',
  TOWER: 'tower',
  TUTORIAL: 'tutorial',
};

// Sequential Torment Levels (I–V) — EXCLUSIVE to Hard difficulty, unlocked 1 by 1 (Hard T-0 -> T-I -> T-II -> ... -> T-V)
export const TORMENT_LEVELS = [
  {
    level: 0,
    roman: '0',
    name: 'Sin Tormento',
    shortDesc: 'Reglas estándar de Difícil (Jefes ×2.0 HP · 🛡️ 22% Resist.)',
    enemyHpMult: 1.0,
    bossHpMult: 1.0,
    bossResistBonus: 0.0,
    bossMaxHitFraction: 0.12,
    bossPhaseShieldBonus: 0.0,
    bossPhaseShieldMitigation: 0.70,
    bossCcResistBonus: 0.0,
    enemyFireRateMult: 1.0,
    bulletSpeedMult: 1.0,
    essenceBonusMult: 1.0,
    extraEnemies: 0,
    extraTraps: 0,
    eliteWeightMult: 1.0,
    shieldDelayBonus: 0,
    bossBlessingMinRarity: 'rare',
  },
  {
    level: 1,
    roman: 'I',
    name: 'Furia Titánica',
    shortDesc: '+25% HP · Jefes ×1.52 HP y 🛡️ 28% Resist. · +1 enemigo · +35% ◈',
    enemyHpMult: 1.25,
    bossHpMult: 1.22,
    bossResistBonus: 0.06,           // Total 28% boss armor
    bossMaxHitFraction: 0.11,
    bossPhaseShieldBonus: 0.10,
    bossPhaseShieldMitigation: 0.75,
    bossCcResistBonus: 0.10,
    enemyFireRateMult: 1.10,
    bulletSpeedMult: 1.05,
    essenceBonusMult: 1.35,
    extraEnemies: 1,
    extraTraps: 0,
    eliteWeightMult: 1.25,
    shieldDelayBonus: 0,
    bossBlessingMinRarity: 'rare',
  },
  {
    level: 2,
    roman: 'II',
    name: 'Lluvia Abisal',
    shortDesc: '+50% HP · Jefes ×2.22 HP y 🛡️ 34% Resist. · +1 trampa · +75% ◈',
    enemyHpMult: 1.50,
    bossHpMult: 1.48,
    bossResistBonus: 0.12,           // Total 34% boss armor
    bossMaxHitFraction: 0.10,
    bossPhaseShieldBonus: 0.20,
    bossPhaseShieldMitigation: 0.78,
    bossCcResistBonus: 0.20,
    enemyFireRateMult: 1.20,
    bulletSpeedMult: 1.12,
    essenceBonusMult: 1.75,
    extraEnemies: 1,
    extraTraps: 1,
    eliteWeightMult: 1.45,
    shieldDelayBonus: 0.4,
    bossBlessingMinRarity: 'rare',
  },
  {
    level: 3,
    roman: 'III',
    name: 'Guardia de Élite',
    shortDesc: '+80% HP · Jefes ×3.20 HP y 🛡️ 40% Resist. · Élites ×1.75 · +120% ◈',
    enemyHpMult: 1.80,
    bossHpMult: 1.78,
    bossResistBonus: 0.18,           // Total 40% boss armor
    bossMaxHitFraction: 0.09,
    bossPhaseShieldBonus: 0.30,
    bossPhaseShieldMitigation: 0.80,
    bossCcResistBonus: 0.30,
    enemyFireRateMult: 1.30,
    bulletSpeedMult: 1.18,
    essenceBonusMult: 2.20,
    extraEnemies: 2,
    extraTraps: 1,
    eliteWeightMult: 1.75,
    shieldDelayBonus: 0.7,
    bossBlessingMinRarity: 'rare',
  },
  {
    level: 4,
    roman: 'IV',
    name: 'Sello de Sangre',
    shortDesc: '+115% HP · Jefes ×4.56 HP y 🛡️ 46% Resist. · Escudo +1.2s · +175% ◈',
    enemyHpMult: 2.15,
    bossHpMult: 2.12,
    bossResistBonus: 0.24,           // Total 46% boss armor
    bossMaxHitFraction: 0.08,
    bossPhaseShieldBonus: 0.40,
    bossPhaseShieldMitigation: 0.82,
    bossCcResistBonus: 0.40,
    enemyFireRateMult: 1.40,
    bulletSpeedMult: 1.24,
    essenceBonusMult: 2.75,
    extraEnemies: 2,
    extraTraps: 1,
    eliteWeightMult: 1.95,
    shieldDelayBonus: 1.2,
    bossBlessingMinRarity: 'rare',
  },
  {
    level: 5,
    roman: 'V',
    name: 'Juicio del Panteón',
    shortDesc: '+155% HP · Jefes ×6.38 HP y 🛡️ 52% Resist. · Bendición Épica+ · +250% ◈',
    enemyHpMult: 2.55,
    bossHpMult: 2.50,
    bossResistBonus: 0.30,           // Total 52% boss armor (+4% P2 / +8% P3)
    bossMaxHitFraction: 0.07,
    bossPhaseShieldBonus: 0.50,
    bossPhaseShieldMitigation: 0.85,
    bossCcResistBonus: 0.50,
    enemyFireRateMult: 1.52,
    bulletSpeedMult: 1.30,
    essenceBonusMult: 3.50,
    extraEnemies: 3,
    extraTraps: 2,
    eliteWeightMult: 2.25,
    shieldDelayBonus: 1.5,
    bossBlessingMinRarity: 'epic',
  },
];

export const RARITY_INFO = {
  starter: { label: 'INICIAL', color: '#ffd15c', hex: 0xffd15c },
  common: { label: 'COMÚN', color: '#b8c4d9', hex: 0xb8c4d9 },
  rare: { label: 'RARA', color: '#4cc9f0', hex: 0x4cc9f0 },
  epic: { label: 'ÉPICA', color: '#c77dff', hex: 0xc77dff },
  legendary: { label: 'LEGENDARIA', color: '#ff9f1c', hex: 0xff9f1c },
};

// Upgrade costs from Lv1->2, Lv2->3, Lv3->4, Lv4->5, Lv5 Weapon Forge, and Post-Forge Divine Ascension
export const UPGRADE_COSTS = {
  LEVELS: [0, 500, 1000, 1500, 2000], // index = targetLevel - 1 (Lv2=500, Lv3=1000, Lv4=1500, Lv5=2000)
  WEAPON_FORGE: 4000,
  GOD_ASCENSION: 4500,
};

// Staged Pantheon Unlock Progression (Free Starter + Direct Purchase 1000-1500 ◈ + Task-Gated Purchase 1800-4000 ◈)
export const GOD_UNLOCK_CONFIG = {
  aurelius: {
    cost: 0,
    taskType: 'free',
    taskLabel: 'Gratuito desde el inicio',
  },
  kronar: {
    cost: 1000,
    taskType: 'direct',
    taskLabel: 'Desbloqueo directo con Esencia Divina',
  },
  seleneira: {
    cost: 1200,
    taskType: 'direct',
    taskLabel: 'Desbloqueo directo con Esencia Divina',
  },
  sylvana: {
    cost: 1500,
    taskType: 'direct',
    taskLabel: 'Desbloqueo directo con Esencia Divina',
  },
  zephyrion: {
    cost: 1800,
    taskType: 'bosses_defeated',
    target: 3,
    taskLabel: 'Derrotar 3 Jefes de bioma en total',
  },
  vulkanox: {
    cost: 2200,
    taskType: 'enemies_slain',
    target: 150,
    taskLabel: 'Eliminar 150 enemigos en total',
  },
  aetherion: {
    cost: 2600,
    taskType: 'normal_cleared',
    target: 1,
    taskLabel: 'Completar 1 Incursión en modo Normal (3-3)',
  },
  hefaestion: {
    cost: 3000,
    taskType: 'codex_discovered',
    target: 8,
    taskLabel: 'Descubrir 8 armas distintas en el Códice',
  },
  nyxario: {
    cost: 3500,
    taskType: 'hard_cleared',
    target: 1,
    taskLabel: 'Completar 1 Incursión en modo Difícil (3-3)',
  },
  alchemion: {
    cost: 4000,
    taskType: 'tier4_cleared',
    target: 1,
    taskLabel: 'Superar el Bioma Secreto Tier 4 — El Crisol (4-3)',
  },
  petalia: {
    cost: 4000,
    taskType: 'bloom_tier4_cleared',
    target: 1,
    hiddenInGarden: true,
    taskLabel: 'Superar Islas de la Flor Celestial (Tier 4 · 4-3)',
  },
};

// Divine Trial Rune (Runa de Prueba Divina): ultra-rare chest drop allowing 1-run Lv.1 trial of any locked God
export const TRIAL_RUNE_CONFIG = {
  NORMAL_CHEST_SOLO_CHANCE: 0.01,        // 1% standalone prismatic treasure in normal chests
  NORMAL_CHEST_ACCOMPANIED_CHANCE: 0.02, // 2% bonus alongside normal chest reward (3% total normal chest odds)
  BOSS_CHEST_BONUS_CHANCE: 0.05,         // 5% bonus alongside guaranteed boss chest weapon
};

export const LEVELS_PER_BIOME = 3; // e.g. 1-1, 1-2 (exploration + Portal), 1-3 (exploration + Boss)
export const TOTAL_BIOMES = 3;
export const TIER4_BIOME_INDEX = 3; // Secret Tier 4 Biome (4-1, 4-2 Minibosses + 4-3 Final Boss)

export const ROOM_TYPES = {
  START: 'start',
  COMBAT: 'combat',
  TREASURE: 'treasure',
  SHOP: 'shop',
  ALTAR: 'altar',
  CHALLENGE: 'challenge',
  ELITE_TRAP: 'elite_trap',
  MANA_ROOM: 'mana_room',
  GOLD_ROOM: 'gold_room',
  PORTAL: 'portal',
  BOSS: 'boss',
};

export const OPPOSITE_DIR = {
  N: 'S',
  S: 'N',
  E: 'W',
  W: 'E',
};

// Prayer Statue (Estatua de la Plegaria) in the Pantheon Lobby:
// 1 Unlock (Base = 100% Common) + 5 Upgrade Levels (all paid in Divine Essence ◈).
// Legendary weapons unlock exclusively at Lv.5 with an exact 2% drop chance!
export const PRAYER_STATUE_CONFIG = {
  UNLOCK_COST: 100,
  MAX_LEVEL: 5,
  LEVELS: [
    { level: 0, label: 'Base',    upgradeCost: 100, rates: { common: 100, rare: 0,  epic: 0,  legendary: 0 } },
    { level: 1, label: 'Nivel 1', upgradeCost: 140, rates: { common: 80,  rare: 20, epic: 0,  legendary: 0 } },
    { level: 2, label: 'Nivel 2', upgradeCost: 200, rates: { common: 62,  rare: 33, epic: 5,  legendary: 0 } },
    { level: 3, label: 'Nivel 3', upgradeCost: 280, rates: { common: 48,  rare: 40, epic: 12, legendary: 0 } },
    { level: 4, label: 'Nivel 4', upgradeCost: 380, rates: { common: 36,  rare: 44, epic: 20, legendary: 0 } },
    { level: 5, label: 'Nivel 5', upgradeCost: 500, rates: { common: 28,  rare: 44, epic: 26, legendary: 2 } },
  ],
};

// Shooting Gallery Merchant prices in Divine Essence (◈) scaled by Weapon Rarity
export const LOBBY_MERCHANT_PRICES = {
  starter: 1000,
  common: 1000,
  rare: 2000,
  epic: 3500,
  legendary: 5000,
};

// Number of distinct runs in which a loot weapon must be picked up to reach 100% Codex Mastery
export const WEAPON_CODEX_MAX_DISCOVERIES = 10;


