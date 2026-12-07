// Run-Only Divine Blessings (Relics) Catalog for ASCENSION OF GODS (22 Total Blessings)
// Players choose 1 of 3 Blessings at Blessing Altars (Portal floors, Boss/Miniboss kills, Merchant, Risk Altar).
// Exact tier drop rates: Common 57% · Rare 30% · Epic 10% · Legendary 3% (normalized cleanly over eligible tiers).

export const BLESSINGS_DATA = {
  // ==================== 12 CLASSIC BLESSINGS ====================
  aegis_plate: {
    id: 'aegis_plate',
    name: 'Égida del Panteón',
    icon: '🛡',
    rarity: 'rare',
    accentColor: '#4cc9f0',
    shortDesc: '+2 Escudo máx. y regen +25%',
    desc: 'Aumenta +2 hits de Escudo máximo, lo rellena al instante y regenera escudo un 25% más rápido.',
  },
  titan_heart: {
    id: 'titan_heart',
    name: 'Corazón de Titán',
    icon: '♥',
    rarity: 'rare',
    accentColor: '#ff5a7a',
    shortDesc: '+2 Vida máx. y cura +2 ♥',
    desc: 'Aumenta +2 hits de Vida máxima y restaura 2 hits de Vida inmediatamente.',
  },
  astral_conduit: {
    id: 'astral_conduit',
    name: 'Conducto Astral',
    icon: '✦',
    rarity: 'common',
    accentColor: '#b78cff',
    shortDesc: '+45 Maná máx. y +35% orbes',
    desc: 'Incrementa +45 tu Maná máximo y todos los orbes de maná otorgan un 35% más de energía.',
  },
  quick_prayer: {
    id: 'quick_prayer',
    name: 'Plegaria Veloz',
    icon: '⌛',
    rarity: 'rare',
    accentColor: '#63e6be',
    shortDesc: '-22% recarga de Habilidad',
    desc: 'Reduce un 22% el tiempo de enfriamiento de tu Habilidad Divina durante toda la incursión.',
  },
  thunder_crits: {
    id: 'thunder_crits',
    name: 'Críticos Fulminantes',
    icon: '⚡',
    rarity: 'epic',
    accentColor: '#ffe066',
    shortDesc: '+8% Crít., rayo encadenado y Carga ⚡',
    desc: 'Otorga +8% prob. crítica y cada crítico dispara un rayo encadenado (60% daño) que aplica Carga Eléctrica (4 cargas = Rootea).',
  },
  pyro_demise: {
    id: 'pyro_demise',
    name: 'Eco de Brasas',
    icon: '💥',
    rarity: 'epic',
    accentColor: '#ff7b3b',
    shortDesc: 'Explosión ígnea y Quemadura 🔥 al morir',
    desc: 'Los enemigos derrotados detonan en fuego (radio 2.6m, 38 daño, empuje) y aplican Quemadura durante 3.5s a los cercanos.',
  },
  ricochet_bless: {
    id: 'ricochet_bless',
    name: 'Rebote Celestial',
    icon: '❖',
    rarity: 'epic',
    accentColor: '#72ffd0',
    shortDesc: '+1 rebote en proyectiles y +15% daño',
    desc: 'Todos tus proyectiles rebotan a 1 enemigo adicional y aumentan un 15% su daño total.',
  },
  wind_strider: {
    id: 'wind_strider',
    name: 'Zancada de Céfiro',
    icon: '🌪',
    rarity: 'common',
    accentColor: '#9ef05c',
    shortDesc: '+18% velocidad y +20% cadencia',
    desc: 'Aumenta un 18% tu velocidad de movimiento y un 20% la velocidad de ataque de todas tus armas.',
  },
  trap_walker: {
    id: 'trap_walker',
    name: 'Paso Imperturbable',
    icon: '🥾',
    rarity: 'rare',
    accentColor: '#f2c14e',
    shortDesc: 'Inmune a lentitud · 50% evita trampas',
    desc: 'Te vuelve inmune a ralentizaciones (esporas y raíces) y da 50% de probabilidad de anular daño de trampas.',
  },
  soul_siphon: {
    id: 'soul_siphon',
    name: 'Sifón de Almas',
    icon: '💎',
    rarity: 'legendary',
    accentColor: '#c77dff',
    shortDesc: 'Cura cada 6 bajas · +25% Esencia',
    desc: 'Cada 6 enemigos derrotados restaura +1 ♥ (o +1 Escudo si estás lleno) y ganas +25% más Esencia en la run.',
  },
  solar_fury: {
    id: 'solar_fury',
    name: 'Furia del Sol',
    icon: '☀',
    rarity: 'legendary',
    accentColor: '#ff9f1c',
    shortDesc: '+28% daño global',
    desc: 'Potencia un 28% todo el daño infligido por tus armas, proyectiles y Habilidad Divina.',
  },
  mana_surge: {
    id: 'mana_surge',
    name: 'Marea Arcana',
    icon: '🌊',
    rarity: 'common',
    accentColor: '#56cfe1',
    shortDesc: '+14 ✦ maná y -0.5s CD al matar',
    desc: 'Cada enemigo eliminado restaura 14 de Maná al instante y reduce 0.5s la recarga de tu Habilidad.',
  },

  // ==================== 10 NEW BLESSINGS (IMMUNITIES, COMBAT, BLAST, ECONOMY & SURVIVAL) ====================
  fire_ward: {
    id: 'fire_ward',
    name: 'Corazón de Salamandra',
    icon: '🔥',
    rarity: 'rare',
    isImmunity: true,
    accentColor: '#ff6b35',
    shortDesc: 'Inmune a Quemadura 🔥 y lava · Críts queman',
    desc: 'Inmune a Quemadura (🔥) y al daño de charcos de fuego y géiseres de magma. Tus críticos aplican Quemadura (3.5s).',
  },
  frost_ward: {
    id: 'frost_ward',
    name: 'Sangre de Bóreas',
    icon: '🧊',
    rarity: 'rare',
    isImmunity: true,
    accentColor: '#7ef5ff',
    shortDesc: 'Inmune a Escarcha/Hielo 🧊 · Nova al romper escudo',
    desc: 'Inmune a Escarcha (❄️) y Congelación (🧊). Al romperse tu escudo liberas una nova glacial (4.2m) que aplica +2 ❄️ Escarcha.',
  },
  poison_ward: {
    id: 'poison_ward',
    name: 'Antídoto del Bosque',
    icon: '☠️',
    rarity: 'rare',
    isImmunity: true,
    accentColor: '#56f07a',
    shortDesc: 'Inmune a Veneno ☠️/Fuego Amigo · 25% envenena',
    desc: 'Inmune a Envenenamiento (☠️) y al Fuego Amigo. Tus impactos de arma tienen 25% de probabilidad de aplicar Veneno (4.5s).',
  },
  shock_ward: {
    id: 'shock_ward',
    name: 'Pararrayos del Olimpo',
    icon: '🌩',
    rarity: 'epic',
    isImmunity: true,
    accentColor: '#38d9ff',
    shortDesc: 'Inmune a Rayo/Rooteo ⚡ · Absorbe +18✦ y +vel',
    desc: 'Inmune a Electrocución (⚡) y Rooteo. Cada carga eléctrica bloqueada te otorga +18 ✦ Maná y +20% velocidad por 2.5s.',
  },
  executioner_mark: {
    id: 'executioner_mark',
    name: 'Ojo del Verdugo',
    icon: '🎯',
    rarity: 'common',
    accentColor: '#ff5a5f',
    shortDesc: '+35% daño bajo 35% HP · +6% Crít.',
    desc: 'Otorga +6% prob. crítica e inflige +35% de daño adicional a enemigos y jefes por debajo del 35% de vida.',
  },
  midas_favor: {
    id: 'midas_favor',
    name: 'Favor de Midas',
    icon: '🪙',
    rarity: 'common',
    accentColor: '#ffd15c',
    shortDesc: '+45% Oro 🪙 · -20% en Mercader',
    desc: 'Obtienes un 45% más de Monedas de Incursión (🪙) de todas las fuentes y un 20% de descuento en el Mercader del Olimpo.',
  },
  blast_mastery: {
    id: 'blast_mastery',
    name: 'Pólvora Divina',
    icon: '💣',
    rarity: 'epic',
    accentColor: '#ff922b',
    shortDesc: '+25% radio/daño y +20% empuje explosivo',
    desc: 'Aumenta +25% el radio y daño de todas tus explosiones y ataques de área (cohetes, morteros, habilidades) y +20% su empuje.',
  },
  elemental_resonance: {
    id: 'elemental_resonance',
    name: 'Resonancia Elemental',
    icon: '🔮',
    rarity: 'epic',
    accentColor: '#b78cff',
    shortDesc: '+18% daño con 1 estado · +32% con 2+',
    desc: 'Infliges +18% de daño a enemigos con 1 estado elemental activo (🔥/❄️/☠️/⚡), y +32% si tienen 2 o más a la vez.',
  },
  phoenix_aegis: {
    id: 'phoenix_aegis',
    name: 'Velo del Fénix',
    icon: '🩸',
    rarity: 'legendary',
    accentColor: '#ff4d6d',
    shortDesc: 'Segunda Oportunidad (1×/run): revive con 3 ♥',
    desc: 'Una vez por incursión, al recibir un golpe letal sobrevives con 3 ♥, Escudo lleno, 2s invulnerable y una onda solar (5.5m) que aturde.',
  },
  prismatic_bastion: {
    id: 'prismatic_bastion',
    name: 'Égida Prismática',
    icon: '👑',
    rarity: 'legendary',
    isImmunity: true,
    accentColor: '#ffe066',
    shortDesc: 'Inmune a los 4 Estados · +1 ♥ y +1 Escudo',
    desc: 'Inmunidad total simultánea a Quemadura (🔥), Hielo (🧊), Veneno (☠️) y Rooteo (⚡), además de +1 ♥ Vida máx. y +1 Escudo máx.',
  },
};

export const BLESSING_IDS = Object.keys(BLESSINGS_DATA);
export const IMMUNITY_BLESSING_IDS = BLESSING_IDS.filter((id) => BLESSINGS_DATA[id].isImmunity);

const RARITY_ORDER = ['common', 'rare', 'epic', 'legendary'];
const RARITY_RANK = { common: 0, rare: 1, epic: 2, legendary: 3 };

// Exact tier drop probabilities (sum = 100%): Common 57% · Rare 30% · Epic 10% · Legendary 3%
export const BLESSING_RARITY_RATES = {
  common: 57,
  rare: 30,
  epic: 10,
  legendary: 3,
};

/**
 * Picks 1 blessing from `candidates` using two-step exact tier-first probability:
 *   1) Roll rarity tier using exact BLESSING_RARITY_RATES normalized across non-empty tiers.
 *   2) Pick uniformly at random among the candidates within that tier.
 * This guarantees exact 57% / 30% / 10% / 3% rarity rates regardless of how many blessings exist per tier!
 */
function pickTierWeightedBlessing(candidates) {
  if (!candidates || candidates.length === 0) return null;
  const buckets = { common: [], rare: [], epic: [], legendary: [] };
  for (const b of candidates) {
    if (buckets[b.rarity]) buckets[b.rarity].push(b);
  }

  let totalWeight = 0;
  for (const r of RARITY_ORDER) {
    if (buckets[r].length > 0) totalWeight += BLESSING_RARITY_RATES[r] || 0;
  }
  if (totalWeight <= 0) {
    return candidates[Math.floor(Math.random() * candidates.length)];
  }

  let roll = Math.random() * totalWeight;
  let chosenTier = null;
  for (const r of RARITY_ORDER) {
    if (buckets[r].length === 0) continue;
    roll -= BLESSING_RARITY_RATES[r] || 0;
    if (roll <= 0) {
      chosenTier = r;
      break;
    }
  }
  if (!chosenTier) {
    chosenTier = RARITY_ORDER.find((r) => buckets[r].length > 0);
  }
  const bucket = buckets[chosenTier];
  return bucket[Math.floor(Math.random() * bucket.length)];
}

/**
 * Rolls `count` distinct run blessings the player does not own yet.
 * - Uses exact per-tier probabilities (57% Common · 30% Rare · 10% Epic · 3% Legendary).
 * - Optionally restricts to `minRarity` ('rare' | 'epic') for Bosses / Risk Altar.
 * - Optionally guarantees 1 Elemental Immunity blessing when `opts.preferImmunity` is true (e.g., Tier 4 4-1/4-2 Altars).
 */
export function rollBlessingChoices(ownedSet = new Set(), count = 3, minRarity = null, opts = {}) {
  const minRank = minRarity ? (RARITY_RANK[minRarity] ?? 0) : 0;
  const allUnowned = BLESSING_IDS.map((id) => BLESSINGS_DATA[id]).filter((b) => !ownedSet.has(b.id));
  if (allUnowned.length === 0) return [];

  let eligible = allUnowned.filter((b) => (RARITY_RANK[b.rarity] ?? 0) >= minRank);
  if (eligible.length < count) {
    eligible = [...allUnowned];
  }

  const picked = [];
  const remaining = [...eligible];

  // Optional 1 guaranteed Elemental Immunity choice (respecting exact tier weights among unowned immunities!)
  if (opts?.preferImmunity && count > 0) {
    const immunityPool = remaining.filter((b) => b.isImmunity);
    const chosenImm = pickTierWeightedBlessing(immunityPool);
    if (chosenImm) {
      picked.push(chosenImm);
      const idx = remaining.indexOf(chosenImm);
      if (idx !== -1) remaining.splice(idx, 1);
    }
  }

  while (picked.length < count && remaining.length > 0) {
    const chosen = pickTierWeightedBlessing(remaining);
    if (!chosen) break;
    picked.push(chosen);
    const idx = remaining.indexOf(chosen);
    if (idx !== -1) remaining.splice(idx, 1);
  }

  // Shuffle order so a guaranteed immunity card doesn't always sit in slot 0
  for (let i = picked.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    const tmp = picked[i];
    picked[i] = picked[j];
    picked[j] = tmp;
  }

  return picked;
}
