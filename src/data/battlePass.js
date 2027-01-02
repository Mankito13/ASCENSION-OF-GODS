// Season I ("Eclipse del Olimpo") 30-Level Battle Pass, Missions & Tier 4 Ambrosia Drop Rules
// Exact approved economy:
// - 30 Levels, 1,000 EXP per level, 10,000 weekly EXP soft-cap
// - Free Track ("Senda del Mortal"): 30 Ambrosia Fragments (Lv 5, 10, 15, 20, 30) + 10,000 Essence + 3 Trial Runes + Season Emblem T1
// - Paid Track ("Pase del Olimpo" — 200 ✦ or $4.49 USD):
//     +220 Ambrosia Fragments (250 ✦ total with Free!)
//     +15,000 Essence (25,000 ◈ total with Free!)
//     Lv 1: Exclusive Skin #1 — Aurelius · Campeón del Eclipse (Solar)
//     Lv 30: Exclusive Skin #2 — Aurelius · Eclipse Carmesí (Prestige Redesign)
// - Tier 4 Ambrosia Drop: 0% Normal, 0.5% Hard (T0), +0.1% per Torment level -> 1.0% on Torment V.

import { SEASON_1_ID } from './skins.js';

export const BATTLE_PASS_SEASON = {
  id: SEASON_1_ID,
  seasonNumber: 1,
  name: 'Eclipse del Olimpo',
  nameEn: 'Eclipse of Olympus',
  passName: 'Pase del Olimpo',
  passNameEn: 'Olympus Pass',
  freeTrackName: 'Senda del Mortal',
  freeTrackNameEn: 'Mortal Path',
  maxLevel: 30,
  xpPerLevel: 1000,
  weeklyXpCap: 10000,
  costFragments: 200,
  buyLevelCostFragments: 20,
  directSku: 'aog_battlepass_t1',
  directPriceDisplay: '$4.49 USD',
  directPriceCents: 449,
  // Season ends 42 days from launch (displayed dynamically in UI)
  endTimestampMs: Date.UTC(2027, 1, 15, 23, 59, 59),
  lore: 'Un eclipse primigenio cubre el Olimpo y despierta la Ambrosía oculta en el abismo. Aurelius forja la armadura del Eclipse Solar y lidera a Seleneira, Nyxario, Vulkanox y Petalia contra la oscuridad.',
  loreEn: 'A primordial eclipse blankets Olympus and awakens hidden Ambrosia in the abyss. Aurelius forges the Solar Eclipse armor and leads Seleneira, Nyxario, Vulkanox, and Petalia against the dark.',
};

// Free track fragments: Lv5(5) + Lv10(5) + Lv15(5) + Lv20(5) + Lv30(10) = 30 exact!
const FREE_FRAGMENTS_BY_LV = { 5: 5, 10: 5, 15: 5, 20: 5, 30: 10 };
// Free track trial runes: Lv8(1) + Lv18(1) + Lv28(1) = 3 exact!
const FREE_RUNES_BY_LV = { 8: 1, 18: 1, 28: 1 };
// Free track emblem: Lv25
const FREE_EMBLEM_LV = 25;
// Free track Season I Pet Skins: Lv11 (Quelonio Q1) & Lv27 (Cerberito C1)
const FREE_PET_SKINS_BY_LV = {
  11: {
    petSkinId: 'pet_chelonio_eclipse_solar',
    petId: 'chelonio',
    icon: '🐢',
    rarity: 'epic',
    qtyLabel: 'MASCOTA',
    label: 'Quelonio · Fortaleza del Eclipse Solar',
    labelEn: 'Chelonio · Solar Eclipse Fortress',
  },
  27: {
    petSkinId: 'pet_cerberito_eclipse_twilight',
    petId: 'cerberito',
    icon: '🐺',
    rarity: 'epic',
    qtyLabel: 'MASCOTA',
    label: 'Cerberito · Cachorro del Eclipse Crepuscular',
    labelEn: 'Cerberito · Twilight Eclipse Pup',
  },
};
// Free track essence across the remaining 19 levels = 10,000 exact!
// 18 levels * 525 = 9,450 + Lv14(550) = 10,000 exact!
const FREE_ESSENCE_BASE = 525;
const FREE_ESSENCE_BONUS = { 14: 550 };

// Paid track fragments = 220 exact (+30 free = 250 total!):
// Lv2(15) + Lv4(15) + Lv7(20) + Lv10(20) + Lv13(20) + Lv16(20) + Lv19(25) + Lv22(25) + Lv25(30) + Lv28(30) = 220 exact!
const PAID_FRAGMENTS_BY_LV = {
  2: 15,
  4: 15,
  7: 20,
  10: 20,
  13: 20,
  16: 20,
  19: 25,
  22: 25,
  25: 30,
  28: 30,
};
// Paid track skins: Lv1 (Aurelius Heraldo del Crepúsculo) & Lv30 Prestige Duo (Aurelius Porcelana y Rubí + Cerberito Porcelana y Rubí!)
// Paid track trial runes: Lv12(2) + Lv24(2) = 4 bonus runes
const PAID_RUNES_BY_LV = { 12: 2, 24: 2 };
// Paid track essence across the remaining 16 levels = 15,000 exact!
// 14 levels * 900 = 12,600 + Lv20(1200) + Lv29(1200) = 15,000 exact!
const PAID_ESSENCE_BONUS = { 20: 1200, 29: 1200 };

function buildBattlePassLevels() {
  const levels = [];
  for (let lv = 1; lv <= BATTLE_PASS_SEASON.maxLevel; lv++) {
    // FREE REWARD
    let free = null;
    if (FREE_FRAGMENTS_BY_LV[lv]) {
      const amt = FREE_FRAGMENTS_BY_LV[lv];
      free = {
        type: 'fragments',
        amount: amt,
        icon: '✦',
        rarity: amt >= 10 ? 'mythic' : 'epic',
        qtyLabel: `${amt} ✦`,
        label: `${amt} Fragmentos de Ambrosía`,
        labelEn: `${amt} Ambrosia Fragments`,
      };
    } else if (FREE_PET_SKINS_BY_LV[lv]) {
      const ps = FREE_PET_SKINS_BY_LV[lv];
      free = {
        type: 'petSkin',
        petSkinId: ps.petSkinId,
        petId: ps.petId,
        icon: ps.icon,
        rarity: ps.rarity,
        qtyLabel: ps.qtyLabel,
        label: ps.label,
        labelEn: ps.labelEn,
      };
    } else if (FREE_RUNES_BY_LV[lv]) {
      const amt = FREE_RUNES_BY_LV[lv];
      free = {
        type: 'trialRunes',
        amount: amt,
        icon: '🎟️',
        rarity: 'rare',
        qtyLabel: `${amt}`,
        label: 'Runa de Prueba Divina',
        labelEn: 'Divine Trial Rune',
      };
    } else if (lv === FREE_EMBLEM_LV) {
      free = {
        type: 'emblem',
        emblemId: 'eclipse_t1',
        icon: '🌑',
        rarity: 'mythic',
        qtyLabel: 'T1',
        label: 'Emblema Testigo del Eclipse',
        labelEn: 'Witness of the Eclipse Emblem',
      };
    } else {
      const amt = FREE_ESSENCE_BONUS[lv] || FREE_ESSENCE_BASE;
      free = {
        type: 'essence',
        amount: amt,
        icon: '◈',
        rarity: amt >= 550 ? 'rare' : 'common',
        qtyLabel: `${amt}`,
        label: `${amt} Esencia Divina`,
        labelEn: `${amt} Divine Essence`,
      };
    }

    // PAID REWARD
    let paid = null;
    if (lv === 1) {
      paid = {
        type: 'skin',
        skinId: 'aurelius_eclipse_solar',
        icon: '🌑',
        rarity: 'mythic',
        qtyLabel: 'SKIN',
        label: 'Aurelius · Heraldo del Crepúsculo',
        labelEn: 'Aurelius · Herald of Twilight',
      };
    } else if (lv === 30) {
      paid = {
        type: 'skin',
        skinId: 'aurelius_eclipse_astral',
        bonusPetSkinId: 'pet_cerberito_porcelain_ruby',
        icon: '👑',
        rarity: 'mythic',
        qtyLabel: 'DÚO ★',
        label: 'Dúo Prestigio: Aurelius + Cerberito Porcelana y Rubí',
        labelEn: 'Prestige Duo: Aurelius + Porcelain & Ruby Cerberito',
      };
    } else if (PAID_FRAGMENTS_BY_LV[lv]) {
      const amt = PAID_FRAGMENTS_BY_LV[lv];
      paid = {
        type: 'fragments',
        amount: amt,
        icon: '✦',
        rarity: 'mythic',
        qtyLabel: `${amt} ✦`,
        label: `${amt} Fragmentos de Ambrosía`,
        labelEn: `${amt} Ambrosia Fragments`,
      };
    } else if (PAID_RUNES_BY_LV[lv]) {
      const amt = PAID_RUNES_BY_LV[lv];
      paid = {
        type: 'trialRunes',
        amount: amt,
        icon: '🎟️',
        rarity: 'epic',
        qtyLabel: `${amt}`,
        label: `${amt} Runas de Prueba Divina`,
        labelEn: `${amt} Divine Trial Runes`,
      };
    } else {
      const amt = PAID_ESSENCE_BONUS[lv] || 900;
      paid = {
        type: 'essence',
        amount: amt,
        icon: '◈',
        rarity: amt >= 1200 ? 'epic' : 'rare',
        qtyLabel: `${amt}`,
        label: `${amt} Esencia Divina`,
        labelEn: `${amt} Divine Essence`,
      };
    }

    levels.push({ level: lv, free, paid });
  }
  return levels;
}

export const BATTLE_PASS_LEVELS = buildBattlePassLevels();

// Battle Pass Missions (Daily / Weekly / Season) wired to live gameplay counters
export const BATTLE_PASS_MISSIONS = [
  // DAILY (resets every UTC day)
  {
    id: 'bp_d_run',
    period: 'daily',
    metric: 'runsCompleted',
    target: 1,
    xp: 350,
    title: 'Completa 1 incursión (cualquier modo)',
    titleEn: 'Complete 1 run (any mode)',
  },
  {
    id: 'bp_d_kills',
    period: 'daily',
    metric: 'enemiesSlain',
    target: 40,
    xp: 300,
    title: 'Derrota 40 enemigos en mazmorra',
    titleEn: 'Defeat 40 dungeon enemies',
  },
  {
    id: 'bp_d_abilities',
    period: 'daily',
    metric: 'abilitiesUsed',
    target: 10,
    xp: 250,
    title: 'Usa tu Habilidad Divina 10 veces',
    titleEn: 'Cast your Divine Ability 10 times',
  },
  {
    id: 'bp_d_chests',
    period: 'daily',
    metric: 'chestsOpened',
    target: 2,
    xp: 250,
    title: 'Abre 2 Cofres del Panteón',
    titleEn: 'Open 2 Pantheon Chests',
  },

  // WEEKLY (resets every ISO week)
  {
    id: 'bp_w_bosses',
    period: 'weekly',
    metric: 'bossesDefeated',
    target: 5,
    xp: 900,
    title: 'Derrota 5 Jefes de bioma',
    titleEn: 'Defeat 5 Biome Bosses',
  },
  {
    id: 'bp_w_rooms',
    period: 'weekly',
    metric: 'roomsCleared',
    target: 28,
    xp: 850,
    title: 'Limpia 28 salas de combate',
    titleEn: 'Clear 28 combat rooms',
  },
  {
    id: 'bp_w_kills',
    period: 'weekly',
    metric: 'enemiesSlain',
    target: 220,
    xp: 800,
    title: 'Derrota 220 enemigos esta semana',
    titleEn: 'Defeat 220 enemies this week',
  },
  {
    id: 'bp_w_gold',
    period: 'weekly',
    metric: 'goldCollected',
    target: 900,
    xp: 750,
    title: 'Reúne 900 de Oro en incursiones',
    titleEn: 'Collect 900 Run Gold',
  },

  // SEASON (persistent for all of Season I)
  {
    id: 'bp_s_tier4',
    period: 'season',
    metric: 'tier4Victories',
    target: 1,
    xp: 2000,
    title: 'Conquista 1 incursión Tier 4 (Crisol o Flor Celestial)',
    titleEn: 'Conquer 1 Tier 4 run (Crucible or Celestial Bloom)',
  },
  {
    id: 'bp_s_hard',
    period: 'season',
    metric: 'hardVictories',
    target: 1,
    xp: 1800,
    title: 'Completa una campaña en Modo Difícil o Tormento',
    titleEn: 'Complete a campaign in Hard or Torment mode',
  },
  {
    id: 'bp_s_tower',
    period: 'season',
    metric: 'bestTowerFloor',
    target: 8,
    xp: 1800,
    title: 'Alcanza el Piso 8 en la Torre Infinita',
    titleEn: 'Reach Floor 8 in the Infinite Tower',
  },
  {
    id: 'bp_s_runs',
    period: 'season',
    metric: 'runsCompleted',
    target: 12,
    xp: 2200,
    title: 'Participa en 12 incursiones durante la Temporada I',
    titleEn: 'Complete 12 runs during Season I',
  },
];

/**
 * Exact approved Tier 4 Ambrosia Fragment drop probability:
 * - Normal difficulty: 0% (never drops on Normal)
 * - Hard difficulty (Torment 0): 0.5% (0.005)
 * - Torment I..V: +0.1% per Torment level -> 0.6%, 0.7%, 0.8%, 0.9%, 1.0% (0.01) on Torment V.
 */
export function getTier4AmbrosiaDropChance(difficulty = 'normal', tormentLevel = 0) {
  if (difficulty !== 'hard') return 0;
  const tLv = Math.max(0, Math.min(5, Math.floor(Number(tormentLevel) || 0)));
  return Number((0.005 + tLv * 0.001).toFixed(4));
}

export function getDayPeriodKey(nowMs = Date.now()) {
  const d = new Date(nowMs);
  return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, '0')}-${String(d.getUTCDate()).padStart(2, '0')}`;
}

export function getWeekPeriodKey(nowMs = Date.now()) {
  const d = new Date(nowMs);
  const tmp = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate()));
  const dayNum = tmp.getUTCDay() || 7;
  tmp.setUTCDate(tmp.getUTCDate() + 4 - dayNum);
  const yearStart = new Date(Date.UTC(tmp.getUTCFullYear(), 0, 1));
  const weekNo = Math.ceil(((tmp - yearStart) / 86400000 + 1) / 7);
  return `${tmp.getUTCFullYear()}-W${String(weekNo).padStart(2, '0')}`;
}
