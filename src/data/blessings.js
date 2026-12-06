// Run-Only Divine Blessings (Relics) Catalog for ASCENSION OF GODS
// Players choose 1 of 3 Blessings at Blessing Altars (Portal floors, Boss kills, Merchant, Risk Altar).

export const BLESSINGS_DATA = {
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
    desc: 'Los enemigos derrotados detonan en fuego (radio 2.6m, 38 daño) y aplican Quemadura durante 3.5s a los cercanos.',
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
};

export const BLESSING_IDS = Object.keys(BLESSINGS_DATA);

const RARITY_RANK = { common: 0, rare: 1, epic: 2, legendary: 3 };
const RARITY_WEIGHTS = { common: 34, rare: 34, epic: 22, legendary: 10 };

/**
 * Rolls `count` distinct run blessings the player does not own yet.
 * Optionally restricts to `minRarity` ('rare' | 'epic') for Bosses / Risk Altar!
 */
export function rollBlessingChoices(ownedSet = new Set(), count = 3, minRarity = null) {
  const minRank = minRarity ? (RARITY_RANK[minRarity] ?? 0) : 0;
  let pool = BLESSING_IDS.map((id) => BLESSINGS_DATA[id]).filter(
    (b) => !ownedSet.has(b.id) && (RARITY_RANK[b.rarity] ?? 0) >= minRank
  );

  // Fallback to any unowned blessing if high-rarity pool is depleted
  if (pool.length < count) {
    pool = BLESSING_IDS.map((id) => BLESSINGS_DATA[id]).filter((b) => !ownedSet.has(b.id));
  }

  const picked = [];
  const available = [...pool];
  while (picked.length < count && available.length > 0) {
    let totalW = 0;
    for (const b of available) totalW += RARITY_WEIGHTS[b.rarity] || 20;
    let r = Math.random() * totalW;
    let chosenIdx = 0;
    for (let i = 0; i < available.length; i++) {
      r -= RARITY_WEIGHTS[available[i].rarity] || 20;
      if (r <= 0) {
        chosenIdx = i;
        break;
      }
    }
    picked.push(available[chosenIdx]);
    available.splice(chosenIdx, 1);
  }
  return picked;
}
