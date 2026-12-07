// 6 Distinct Mythic & Cosmic Biomes across 3 Floor Tiers for "ASCENSION OF GODS"
// Each floor tier (Piso 1, Piso 2, Piso 3) has 2 alternate realms that roll randomly
// at the start of every run — and re-roll on every new 9-floor cycle of the Infinite Tower!
// Unified flat low-poly pastel-vibrant aesthetic: crisp diamond-grid tiles,
// beveled flat-top obstacles, bright recessed basins, and layered low-poly foliage cones.

export const ALL_BIOMES = [
  // ==================== PISO 1 (TIER 0) — OPCIÓN A: OLIMPO SOLAR ====================
  {
    id: 'olympus',
    index: 0,
    tierIndex: 0,
    name: 'RUINAS DEL OLIMPO SOLAR',
    shortName: 'Olimpo Solar',
    bossId: 'boss_helios',
    signatureTraps: ['solar_obelisk', 'celestial_bolt'],
    waveDestructibleTraps: ['dart_totem', 'explosive_rune', 'solar_obelisk'],
    totemPalette: { stone: 0xe6d4ae, dark: 0x8f6b47, accent: 0xf0c252 },
    skyHex: 0x1c4a4e,
    fogHex: 0x1c4a4e,
    ambientHex: 0xfff8eb,
    hemiGroundHex: 0xc98a5b,
    sunHex: 0xfff4d9,
    // Warm golden sand arena matching the reference aesthetic
    floorBase: '#f0be74',
    floorAccent: '#eab569',
    floorGrout: '#cf964e',
    floorDiamond: '#9f6a34',
    // Beveled terracotta/sandstone blocks & tabletop cliff skirt
    wallTopHex: 0xe8a566,
    wallSideHex: 0xb67241,
    wallTrimHex: 0xf7cf86,
    wallTop: '#e8a566',
    wallBrick: '#b67241',
    wallTrim: '#f7cf86',
    cliffTopHex: 0xd49650,
    cliffSideHex: 0x995031,
    // Turquoise sacred water basin with sand bezel
    hazardLabel: 'Agua Sagrada',
    hazardA: '#43b3b8',
    hazardB: '#53c6ca',
    hazardHi: 'rgba(235, 255, 255, 0.78)',
    hazardEmissive: 0x114d52,
    hazardRimHex: 0xd39851,
    // Layered low-poly lush green leaf cones
    bushColor: 0x4ea04b,
    bushShades: [0x3d853e, 0x52a34c, 0x6ec05f],
    enemyCountRange: [5, 7],
    enemyPool: [
      { id: 'olympus_melee', weight: 24 },
      { id: 'olympus_archer', weight: 20 },
      { id: 'olympus_thrower', weight: 15 },
      { id: 'olympus_leaper', weight: 15 },
      { id: 'olympus_elite_melee', weight: 7 },
      { id: 'olympus_elite_archer', weight: 7 },
      { id: 'olympus_elite_thrower', weight: 6 },
      { id: 'olympus_elite_leaper', weight: 6 },
    ],
  },

  // ==================== PISO 1 (TIER 0) — OPCIÓN B: CUMBRES GLACIARES DE BÓREAS ====================
  {
    id: 'boreas_peaks',
    index: 0,
    tierIndex: 0,
    name: 'CUMBRES GLACIARES DE BÓREAS',
    shortName: 'Cumbres Glaciares',
    bossId: 'boss_boreas',
    signatureTraps: ['blizzard_crystal', 'icicle_seal'],
    waveDestructibleTraps: ['dart_totem', 'explosive_rune', 'blizzard_crystal'],
    totemPalette: { stone: 0xd9eefc, dark: 0x5682a8, accent: 0x5ee0ff },
    skyHex: 0x163854,
    fogHex: 0x163854,
    ambientHex: 0xebf8ff,
    hemiGroundHex: 0x6d99ba,
    sunHex: 0xf7fcff,
    // Bright alabaster snow-marble slabs with crisp glacier-blue seams & sapphire diamonds
    floorBase: '#cfe7f5',
    floorAccent: '#c2def0',
    floorGrout: '#88b5d4',
    floorDiamond: '#477ca3',
    // Beveled glacier crystal-slate blocks & frozen cliff skirt
    wallTopHex: 0x8ec4e8,
    wallSideHex: 0x4e82ad,
    wallTrimHex: 0xe3f6ff,
    wallTop: '#8ec4e8',
    wallBrick: '#4e82ad',
    wallTrim: '#e3f6ff',
    cliffTopHex: 0x7bb0d4,
    cliffSideHex: 0x366085,
    // Deep frozen sapphire ice-lake basin
    hazardLabel: 'Lago Glacial',
    hazardA: '#1e7fb8',
    hazardB: '#36a8e0',
    hazardHi: 'rgba(235, 252, 255, 0.88)',
    hazardEmissive: 0x14507a,
    hazardRimHex: 0x9bc4de,
    // Frosted boreal pine cones (arctic pine, snow-teal, ice-mint tips)
    bushColor: 0x4696a6,
    bushShades: [0x2e6d82, 0x4b99ad, 0xa8e0f0],
    enemyCountRange: [5, 7],
    enemyPool: [
      { id: 'boreas_melee', weight: 24 },
      { id: 'boreas_archer', weight: 20 },
      { id: 'boreas_thrower', weight: 15 },
      { id: 'boreas_leaper', weight: 15 },
      { id: 'boreas_elite_melee', weight: 7 },
      { id: 'boreas_elite_archer', weight: 7 },
      { id: 'boreas_elite_thrower', weight: 6 },
      { id: 'boreas_elite_leaper', weight: 6 },
    ],
  },

  // ==================== PISO 2 (TIER 1) — OPCIÓN A: BOSQUE DE ESPORAS ÉLFICAS ====================
  {
    id: 'sporewood',
    index: 1,
    tierIndex: 1,
    name: 'BOSQUE DE ESPORAS ÉLFICAS',
    shortName: 'Bosque Élfico',
    bossId: 'boss_mycelia',
    signatureTraps: ['spore_pod', 'thorn_roots'],
    waveDestructibleTraps: ['dart_totem', 'explosive_rune', 'spore_pod'],
    totemPalette: { stone: 0x6ea385, dark: 0x3b6352, accent: 0x9b7bf2 },
    skyHex: 0x163842,
    fogHex: 0x163842,
    ambientHex: 0xe6fff5,
    hemiGroundHex: 0x4c7c66,
    sunHex: 0xf4ffea,
    // Luminous pastel sage-moss stone tiles with deep pine diamonds
    floorBase: '#95cb96',
    floorAccent: '#8ac28c',
    floorGrout: '#669d6d',
    floorDiamond: '#3c6e49',
    // Beveled jade-limestone ruins
    wallTopHex: 0x73a885,
    wallSideHex: 0x49785d,
    wallTrimHex: 0xaef0c7,
    wallTop: '#73a885',
    wallBrick: '#49785d',
    wallTrim: '#aef0c7',
    cliffTopHex: 0x6ca376,
    cliffSideHex: 0x3f644d,
    // Bioluminescent lavender-amethyst spore pool
    hazardLabel: 'Abismo de Esporas',
    hazardA: '#7a5cd6',
    hazardB: '#9577eb',
    hazardHi: 'rgba(225, 255, 245, 0.78)',
    hazardEmissive: 0x3b1f75,
    hazardRimHex: 0x689a72,
    // Vibrant mint-emerald foliage cones
    bushColor: 0x3da873,
    bushShades: [0x2d8058, 0x43b079, 0x6ad499],
    enemyCountRange: [6, 8],
    enemyPool: [
      { id: 'spore_melee', weight: 21 },
      { id: 'spore_archer', weight: 19 },
      { id: 'spore_thrower', weight: 15 },
      { id: 'spore_leaper', weight: 15 },
      { id: 'spore_elite_melee', weight: 8 },
      { id: 'spore_elite_archer', weight: 8 },
      { id: 'spore_elite_thrower', weight: 7 },
      { id: 'spore_elite_leaper', weight: 7 },
    ],
  },

  // ==================== PISO 2 (TIER 1) — OPCIÓN B: NECRÓPOLIS DE LAS ALMAS ====================
  {
    id: 'soul_necropolis',
    index: 1,
    tierIndex: 1,
    name: 'NECRÓPOLIS DE LAS ALMAS',
    shortName: 'Necrópolis',
    bossId: 'boss_thanatos',
    signatureTraps: ['cursed_tombstone', 'grave_hands'],
    waveDestructibleTraps: ['dart_totem', 'explosive_rune', 'cursed_tombstone'],
    totemPalette: { stone: 0x9aa6ba, dark: 0x454f63, accent: 0x5cf2c8 },
    skyHex: 0x1a1e30,
    fogHex: 0x1a1e30,
    ambientHex: 0xe2f0ff,
    hemiGroundHex: 0x525d78,
    sunHex: 0xedf7ff,
    // Moonlit cemetery slate flagstones (readable cool grey-blue contrast for spectral bullets)
    floorBase: '#8d99ae',
    floorAccent: '#828ea3',
    floorGrout: '#5d6980',
    floorDiamond: '#3c475c',
    // Beveled crypt walls with weathered iron-verdigris trim
    wallTopHex: 0x6b778f,
    wallSideHex: 0x434d63,
    wallTrimHex: 0x8ef5d4,
    wallTop: '#6b778f',
    wallBrick: '#434d63',
    wallTrim: '#8ef5d4',
    cliffTopHex: 0x616c82,
    cliffSideHex: 0x323a4d,
    // Eerie turquoise-emerald spectral mist chasm
    hazardLabel: 'Niebla Espectral',
    hazardA: '#248a78',
    hazardB: '#3ed4b0',
    hazardHi: 'rgba(220, 255, 244, 0.86)',
    hazardEmissive: 0x15594c,
    hazardRimHex: 0x58647a,
    // Withered twilight brambles & ghostly teal moss tips
    bushColor: 0x5a4c7a,
    bushShades: [0x3c3457, 0x5d4f82, 0x59b8a0],
    enemyCountRange: [6, 8],
    enemyPool: [
      { id: 'necro_melee', weight: 21 },
      { id: 'necro_archer', weight: 19 },
      { id: 'necro_thrower', weight: 15 },
      { id: 'necro_leaper', weight: 15 },
      { id: 'necro_elite_melee', weight: 8 },
      { id: 'necro_elite_archer', weight: 8 },
      { id: 'necro_elite_thrower', weight: 7 },
      { id: 'necro_elite_leaper', weight: 7 },
    ],
  },

  // ==================== PISO 3 (TIER 2) — OPCIÓN A: FORJA DE OBSIDIANA ABISAL ====================
  {
    id: 'obsidian_forge',
    index: 2,
    tierIndex: 2,
    name: 'FORJA DE OBSIDIANA ABISAL',
    shortName: 'Forja Abisal',
    bossId: 'boss_ignis',
    signatureTraps: ['magma_geyser', 'obsidian_saw'],
    waveDestructibleTraps: ['dart_totem', 'explosive_rune'],
    totemPalette: { stone: 0x5c4b59, dark: 0x322633, accent: 0xf27b3a },
    skyHex: 0x241a29,
    fogHex: 0x241a29,
    ambientHex: 0xffe4d6,
    hemiGroundHex: 0x7a4741,
    sunHex: 0xffe3b3,
    // Warm volcanic sandstone-slate tiles (bright enough for crisp readability!)
    floorBase: '#a88378',
    floorAccent: '#9d796f',
    floorGrout: '#765652',
    floorDiamond: '#4a2e38',
    // Beveled basalt & burnished bronze blocks
    wallTopHex: 0x7c6270,
    wallSideHex: 0x523f4d,
    wallTrimHex: 0xf29f58,
    wallTop: '#7c6270',
    wallBrick: '#523f4d',
    wallTrim: '#f29f58',
    cliffTopHex: 0x875f57,
    cliffSideHex: 0x4a2f38,
    // Vivid molten coral-amber magma basin
    hazardLabel: 'Río de Magma',
    hazardA: '#e8582a',
    hazardB: '#ff8a3d',
    hazardHi: 'rgba(255, 244, 175, 0.88)',
    hazardEmissive: 0xb33409,
    hazardRimHex: 0x6b4c54,
    // Warm copper-ember crystal/bramble tufts
    bushColor: 0xc25b3e,
    bushShades: [0x944130, 0xc25b3e, 0xe88754],
    enemyCountRange: [7, 10],
    enemyPool: [
      { id: 'forge_melee', weight: 18 },
      { id: 'forge_archer', weight: 16 },
      { id: 'forge_thrower', weight: 14 },
      { id: 'forge_leaper', weight: 14 },
      { id: 'forge_elite_melee', weight: 10 },
      { id: 'forge_elite_caster', weight: 10 },
      { id: 'forge_elite_thrower', weight: 9 },
      { id: 'forge_elite_leaper', weight: 9 },
    ],
  },

  // ==================== PISO 3 (TIER 2) — OPCIÓN B: NEXO CIBERNÉTICO ====================
  {
    id: 'cyber_nexus',
    index: 2,
    tierIndex: 2,
    name: 'NEXO CIBERNÉTICO',
    shortName: 'Nexo Cibernético',
    bossId: 'boss_omega',
    signatureTraps: ['dual_laser_turret', 'emp_mine'],
    waveDestructibleTraps: ['dart_totem', 'explosive_rune', 'dual_laser_turret', 'emp_mine'],
    totemPalette: { stone: 0x5c698c, dark: 0x2c344f, accent: 0xff4fd8 },
    skyHex: 0x121226,
    fogHex: 0x121226,
    ambientHex: 0xe8f2ff,
    hemiGroundHex: 0x524578,
    sunHex: 0xf0f8ff,
    // Futuristic brushed titanium-indigo circuit floor with luminous cyan grid & diamond nodes
    floorBase: '#687494',
    floorAccent: '#5e698a',
    floorGrout: '#3d88a8',
    floorDiamond: '#4ceeff',
    // Beveled cyber titanium armor walls with electric magenta accent
    wallTopHex: 0x4f5a7d,
    wallSideHex: 0x323957,
    wallTrimHex: 0xff4fd8,
    wallTop: '#4f5a7d',
    wallBrick: '#323957',
    wallTrim: '#ff4fd8',
    cliffTopHex: 0x475173,
    cliffSideHex: 0x242942,
    // Electric neon magenta-pink & cyan plasma reactor trench
    hazardLabel: 'Reactor de Plasma',
    hazardA: '#c4289b',
    hazardB: '#ff52cc',
    hazardHi: 'rgba(140, 250, 255, 0.90)',
    hazardEmissive: 0x8c1970,
    hazardRimHex: 0x465170,
    // Holographic cyber-prism cover clusters (cobalt, electric cyan, neon magenta)
    bushColor: 0x42c2e8,
    bushShades: [0x3c52a8, 0x3ec8e8, 0xe856c8],
    enemyCountRange: [7, 10],
    enemyPool: [
      { id: 'cyber_melee', weight: 18 },
      { id: 'cyber_archer', weight: 16 },
      { id: 'cyber_thrower', weight: 14 },
      { id: 'cyber_leaper', weight: 14 },
      { id: 'cyber_elite_melee', weight: 10 },
      { id: 'cyber_elite_caster', weight: 10 },
      { id: 'cyber_elite_thrower', weight: 9 },
      { id: 'cyber_elite_leaper', weight: 9 },
    ],
  },
];

// Grouped by Floor Tier (0 = Piso 1, 1 = Piso 2, 2 = Piso 3)
export const BIOME_TIERS = [
  ALL_BIOMES.filter((b) => b.tierIndex === 0),
  ALL_BIOMES.filter((b) => b.tierIndex === 1),
  ALL_BIOMES.filter((b) => b.tierIndex === 2),
];

// Active 3-tier route for the current run / current Infinite Tower cycle (mutated in-place by rollRunBiomes)
export const BIOMES = [
  BIOME_TIERS[0][0],
  BIOME_TIERS[1][0],
  BIOME_TIERS[2][0],
];

export function getBiomeById(id) {
  return ALL_BIOMES.find((b) => b.id === id) || null;
}

/**
 * Randomly selects 1 biome for each Floor Tier (2 x 2 x 2 = 8 possible routes)
 * and updates the active `BIOMES` array in-place.
 */
export function rollRunBiomes() {
  for (let tier = 0; tier < BIOME_TIERS.length; tier++) {
    const pool = BIOME_TIERS[tier];
    const chosen = pool[Math.floor(Math.random() * pool.length)];
    BIOMES[tier] = chosen;
  }
  return BIOMES.map((b) => b.id);
}

/**
 * Explicitly assigns the active biomes for Tiers 0..2 by biome ID (useful for deterministic QA & previews).
 */
export function setRunBiomes(biomeIds = []) {
  for (let tier = 0; tier < BIOME_TIERS.length; tier++) {
    const id = biomeIds[tier];
    if (!id) continue;
    const found = getBiomeById(id);
    if (found) BIOMES[tier] = found;
  }
  return BIOMES.map((b) => b.id);
}

/**
 * Resolves either a floor tier index (0, 1, 2 -> active rolled biome for that tier)
 * or a direct string biome ID (e.g. 'boreas_peaks', 'soul_necropolis', 'cyber_nexus').
 */
export function getBiome(indexOrId) {
  if (typeof indexOrId === 'string') {
    return getBiomeById(indexOrId) || BIOMES[0];
  }
  return BIOMES[Math.max(0, Math.min(BIOMES.length - 1, indexOrId))];
}

