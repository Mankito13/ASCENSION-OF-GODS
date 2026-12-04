// Core game configuration and constants for ASCENSION OF GODS

export const GAME_STATES = {
  TITLE: 'TITLE',
  SANCTUARY: 'SANCTUARY',
  PLAYING: 'PLAYING',
  CHEST_MODAL: 'CHEST_MODAL',
  BLESSING_MODAL: 'BLESSING_MODAL',
  ALTAR_MODAL: 'ALTAR_MODAL',
  PAUSED: 'PAUSED',
  VICTORY: 'VICTORY',
  DEFEAT: 'DEFEAT',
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
    enemyFireRateMult: 1.0,
    bulletSpeedMult: 1.0,
    essenceMult: 1.0,
    extraEnemies: 0,
  },
  hard: {
    id: 'hard',
    label: 'DIFÍCIL',
    enemyHpMult: 1.38,
    enemyFireRateMult: 1.22,
    bulletSpeedMult: 1.15,
    essenceMult: 1.5,
    extraEnemies: 2,
  },
};

export const RARITY_INFO = {
  starter: { label: 'INICIAL', color: '#ffd15c', hex: 0xffd15c },
  common: { label: 'COMÚN', color: '#b8c4d9', hex: 0xb8c4d9 },
  rare: { label: 'RARA', color: '#4cc9f0', hex: 0x4cc9f0 },
  epic: { label: 'ÉPICA', color: '#c77dff', hex: 0xc77dff },
  legendary: { label: 'LEGENDARIA', color: '#ff9f1c', hex: 0xff9f1c },
};

// Upgrade costs from Lv1->2, Lv2->3, Lv3->4, Lv4->5, Lv5 Weapon Forge, and Post-Forge Divine Ascension
export const UPGRADE_COSTS = {
  LEVELS: [0, 80, 140, 220, 320], // index = targetLevel - 1 (e.g. to reach Lv2 = index 1 = 80)
  WEAPON_FORGE: 360,
  GOD_ASCENSION: 520,
};

export const LEVELS_PER_BIOME = 3; // e.g. 1-1, 1-2 (exploration + Portal), 1-3 (exploration + Boss)
export const TOTAL_BIOMES = 3;

export const ROOM_TYPES = {
  START: 'start',
  COMBAT: 'combat',
  TREASURE: 'treasure',
  SHOP: 'shop',
  ALTAR: 'altar',
  PORTAL: 'portal',
  BOSS: 'boss',
};

export const OPPOSITE_DIR = {
  N: 'S',
  S: 'N',
  E: 'W',
  W: 'E',
};

