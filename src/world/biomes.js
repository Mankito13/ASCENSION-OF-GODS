// 10 Distinct Mythic, Cosmic & Secret Biomes across 3 Standard Floor Tiers (+ Tier 4 Secret Crucible) for "ASCENSION OF GODS"
// Each standard floor tier (Piso 1, Piso 2, Piso 3) has 3 alternate realms (3 x 3 x 3 = 27 possible routes!)
// that roll randomly at the start of every run — and re-roll on every new cycle of the Infinite Tower!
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
    totemPalette: { stone: 0xf5edd9, dark: 0xb5a07a, accent: 0xffbe0b },
    skyHex: 0x2c6e9e,
    fogHex: 0x2c6e9e,
    ambientHex: 0xfffaf0,
    hemiGroundHex: 0xe6c88c,
    sunHex: 0xfff4d2,
    // Sunlit Carrara ivory-marble temple flagstones inlaid with gleaming Olympic sun-gold diamonds
    floorBase: '#f3ebd8',
    floorAccent: '#eae0c6',
    floorGrout: '#c9b48d',
    floorDiamond: '#e8a825',
    // Carved ivory temple marble walls with warm travertine shadow & Olympic gold cornice trim
    wallTopHex: 0xf7f1e3,
    wallSideHex: 0xcabaa0,
    wallTrimHex: 0xf2c14e,
    wallTop: '#f7f1e3',
    wallBrick: '#cabaa0',
    wallTrim: '#f2c14e',
    cliffTopHex: 0xe8dcc2,
    cliffSideHex: 0xa8987d,
    // Luminous Mediterranean sky-turquoise sacred reflection pool with gilded bronze-gold rim
    hazardLabel: 'Agua Sagrada',
    hazardA: '#2ca9c4',
    hazardB: '#48cae4',
    hazardHi: 'rgba(255, 252, 232, 0.90)',
    hazardEmissive: 0x165e73,
    hazardRimHex: 0xe5b245,
    // Mediterranean olive & sun-kissed golden laurel foliage cones
    bushColor: 0x459e5a,
    bushShades: [0x2e7d47, 0x4aa862, 0xe5c454],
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

  // ==================== PISO 1 (TIER 0) — OPCIÓN C: DUNAS Y PIRÁMIDES DE ANUBIS ====================
  {
    id: 'anubis_dunes',
    index: 0,
    tierIndex: 0,
    name: 'DUNAS Y PIRÁMIDES DE ANUBIS',
    shortName: 'Dunas de Anubis',
    bossId: 'boss_anubis',
    signatureTraps: ['scarab_obelisk', 'quicksand_vortex'],
    waveDestructibleTraps: ['dart_totem', 'explosive_rune', 'scarab_obelisk'],
    totemPalette: { stone: 0xe8c479, dark: 0x6e4722, accent: 0x38c9ff },
    skyHex: 0x2b1e36,
    fogHex: 0x2b1e36,
    ambientHex: 0xfff3d9,
    hemiGroundHex: 0xc98a47,
    sunHex: 0xffebb8,
    // Sun-baked pharaonic ochre sandstone tiles with lapis-turquoise diamond inlays
    floorBase: '#e8b366',
    floorAccent: '#dea554',
    floorGrout: '#b57834',
    floorDiamond: '#2889b0',
    // Carved golden sandstone pyramid walls trimmed with lapis-turquoise band
    wallTopHex: 0xd99b43,
    wallSideHex: 0x9e6424,
    wallTrimHex: 0x3cc7e8,
    wallTop: '#d99b43',
    wallBrick: '#9e6424',
    wallTrim: '#3cc7e8',
    cliffTopHex: 0xc78936,
    cliffSideHex: 0x7a471b,
    // Swirling golden desert quicksand basin
    hazardLabel: 'Arenas Movedizas',
    hazardA: '#c47c2e',
    hazardB: '#e3a552',
    hazardHi: 'rgba(255, 244, 198, 0.85)',
    hazardEmissive: 0x7a4310,
    hazardRimHex: 0xb87a35,
    // Desert oasis palm & golden-tipped agave clusters
    bushColor: 0x3e9e5c,
    bushShades: [0x297546, 0x42a862, 0xd6b858],
    enemyCountRange: [5, 7],
    enemyPool: [
      { id: 'desert_melee', weight: 24 },
      { id: 'desert_archer', weight: 20 },
      { id: 'desert_thrower', weight: 15 },
      { id: 'desert_leaper', weight: 15 },
      { id: 'desert_elite_melee', weight: 7 },
      { id: 'desert_elite_archer', weight: 7 },
      { id: 'desert_elite_thrower', weight: 6 },
      { id: 'desert_elite_leaper', weight: 6 },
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

  // ==================== PISO 2 (TIER 1) — OPCIÓN C: ABISMO DE ATLÁNTIDA ====================
  {
    id: 'atlantis_depths',
    index: 1,
    tierIndex: 1,
    name: 'ABISMO DE ATLÁNTIDA',
    shortName: 'Atlántida',
    bossId: 'boss_thalassos',
    signatureTraps: ['abyssal_pearl_turret', 'tidal_geyser'],
    waveDestructibleTraps: ['dart_totem', 'explosive_rune', 'abyssal_pearl_turret'],
    totemPalette: { stone: 0x62b8c9, dark: 0x1d4e66, accent: 0x63f5d0 },
    skyHex: 0x0d283d,
    fogHex: 0x0d283d,
    ambientHex: 0xe6fbff,
    hemiGroundHex: 0x2e758c,
    sunHex: 0xebfcff,
    // Sunken aquamarine-marble tiles inlaid with gleaming Atlantean gold diamonds
    floorBase: '#5bb4c4',
    floorAccent: '#4ea6b8',
    floorGrout: '#2d768c',
    floorDiamond: '#f2c14e',
    // Beveled sea-jade temple walls trimmed with bioluminescent aqua foam
    wallTopHex: 0x3b8ea5,
    wallSideHex: 0x1e5970,
    wallTrimHex: 0x63f5d0,
    wallTop: '#3b8ea5',
    wallBrick: '#1e5970',
    wallTrim: '#63f5d0',
    cliffTopHex: 0x2f768c,
    cliffSideHex: 0x133b4f,
    // Deep bioluminescent ocean trench
    hazardLabel: 'Fosa Abisal',
    hazardA: '#0d4e75',
    hazardB: '#1c86ba',
    hazardHi: 'rgba(182, 255, 250, 0.90)',
    hazardEmissive: 0x0b4c6e,
    hazardRimHex: 0x3b8ca3,
    // Vibrant underwater coral reef & anemone clusters (sea-teal, coral pink, amber-gold)
    bushColor: 0xff6b8b,
    bushShades: [0x249ea0, 0xff6b8b, 0xffb76b],
    enemyCountRange: [6, 8],
    enemyPool: [
      { id: 'atlantis_melee', weight: 21 },
      { id: 'atlantis_archer', weight: 19 },
      { id: 'atlantis_thrower', weight: 15 },
      { id: 'atlantis_leaper', weight: 15 },
      { id: 'atlantis_elite_melee', weight: 8 },
      { id: 'atlantis_elite_archer', weight: 8 },
      { id: 'atlantis_elite_thrower', weight: 7 },
      { id: 'atlantis_elite_leaper', weight: 7 },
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

  // ==================== PISO 3 (TIER 2) — OPCIÓN C: SANTUARIO DE LA LUNA CARMESÍ (JAPÓN MÍTICO) ====================
  {
    id: 'crimson_shrine',
    index: 2,
    tierIndex: 2,
    name: 'SANTUARIO DE LA LUNA CARMESÍ',
    shortName: 'Santuario Carmesí',
    bossId: 'boss_jade_lion',
    bossPool: ['boss_jade_lion', 'boss_imperial_dragon'],
    signatureTraps: ['kitsune_lantern', 'shuriken_seal'],
    waveDestructibleTraps: ['dart_totem', 'explosive_rune', 'kitsune_lantern'],
    totemPalette: { stone: 0x3b2c38, dark: 0x241926, accent: 0xf2c14e },
    skyHex: 0x1f1429,
    fogHex: 0x1f1429,
    ambientHex: 0xffeef2,
    hemiGroundHex: 0x6b4b5c,
    sunHex: 0xfff0d4,
    // Moonlit warm slate-ivory temple flagstones inlaid with vermilion lacquer diamonds
    floorBase: '#b8ad9e',
    floorAccent: '#aca091',
    floorGrout: '#7a6c66',
    floorDiamond: '#c83e4d',
    // Lacquered vermilion torii temple walls trimmed with imperial gold
    wallTopHex: 0xb83b4a,
    wallSideHex: 0x70202e,
    wallTrimHex: 0xf2c14e,
    wallTop: '#b83b4a',
    wallBrick: '#70202e',
    wallTrim: '#f2c14e',
    cliffTopHex: 0x5c3e4c,
    cliffSideHex: 0x2d1b2b,
    // Spirit-lit twilight jade-teal Koi Pond with sakura-gold ripples
    hazardLabel: 'Estanque Koi Espiritual',
    hazardA: '#1d6968',
    hazardB: '#2ea195',
    hazardHi: 'rgba(255, 210, 224, 0.90)',
    hazardEmissive: 0x12474a,
    hazardRimHex: 0x8f7a6d,
    // Fluffy Sakura cherry blossom & jade bamboo cover clusters
    bushColor: 0xf28db2,
    bushShades: [0x3da678, 0xf28db2, 0xffc4db],
    enemyCountRange: [7, 10],
    enemyPool: [
      { id: 'japan_melee', weight: 18 },
      { id: 'japan_archer', weight: 16 },
      { id: 'japan_thrower', weight: 14 },
      { id: 'japan_leaper', weight: 14 },
      { id: 'japan_elite_melee', weight: 10 },
      { id: 'japan_elite_caster', weight: 10 },
      { id: 'japan_elite_thrower', weight: 9 },
      { id: 'japan_elite_leaper', weight: 9 },
    ],
  },

  // ==================== PISO 4 (TIER 4 SECRETO) — EL CRISOL FRACTURADO ====================
  {
    id: 'unstable_crucible',
    index: 3,
    tierIndex: 3,
    isTier4: true,
    name: 'EL CRISOL FRACTURADO',
    shortName: 'Crisol Fracturado',
    bossId: 'boss_prisma_alchemos',
    minibossIds: ['miniboss_ignis_glacies', 'miniboss_veno_volt'],
    signatureTraps: ['rune_catalyst_pillar', 'elemental_flux_rift'],
    waveDestructibleTraps: [
      'rune_catalyst_pillar',
      'unstable_fire_rune',
      'unstable_ice_rune',
      'unstable_poison_rune',
      'unstable_thunder_rune',
    ],
    totemPalette: { stone: 0x3a4f54, dark: 0x19262c, accent: 0x3ef0be },
    skyHex: 0x0f1c24,
    fogHex: 0x0f1c24,
    ambientHex: 0xe6fff7,
    hemiGroundHex: 0x3d665b,
    sunHex: 0xfff4d4,
    // Obsidian-slate alchemical floor inlaid with emerald seams & Philosopher's gold diamonds
    floorBase: '#2c3c47',
    floorAccent: '#25343e',
    floorGrout: '#1d7567',
    floorDiamond: '#e8b648',
    // Ancient jade-obsidian beveled sanctuary walls trimmed with alchemical brass-gold
    wallTopHex: 0x2c5953,
    wallSideHex: 0x1b3738,
    wallTrimHex: 0xe8b648,
    wallTop: '#2c5953',
    wallBrick: '#1b3738',
    wallTrim: '#e8b648',
    cliffTopHex: 0x214542,
    cliffSideHex: 0x112529,
    // Iridescent unstable alchemical aether trench (emerald-turquoise + violet shimmer + gold sparkles)
    hazardLabel: 'Éter Inestable',
    hazardA: '#1ec4a4',
    hazardB: '#9e52ff',
    hazardHi: 'rgba(255, 240, 175, 0.92)',
    hazardEmissive: 0x176961,
    hazardRimHex: 0xd9a841,
    // Prismatic crystalline cover clusters (emerald, amethyst, philosopher's gold)
    bushColor: 0x3ef0be,
    bushShades: [0x26b394, 0x9e52ff, 0xffd15c],
    enemyCountRange: [8, 11],
    enemyPool: [
      { id: 'crucible_melee', weight: 15 },
      { id: 'crucible_archer', weight: 14 },
      { id: 'crucible_thrower', weight: 13 },
      { id: 'crucible_leaper', weight: 14 },
      { id: 'crucible_elite_melee', weight: 11 },
      { id: 'crucible_elite_caster', weight: 11 },
      { id: 'crucible_elite_thrower', weight: 11 },
      { id: 'crucible_elite_leaper', weight: 11 },
    ],
  },

  // ==================== PISO 4B (TIER 4 SECRETO — 4 MASCOTAS) — ISLAS DE LA FLOR CELESTIAL ====================
  {
    id: 'celestial_bloom',
    index: 3,
    tierIndex: 3,
    isTier4: true,
    isBloomTier4: true,
    name: 'ISLAS DE LA FLOR CELESTIAL',
    shortName: 'Flor Celestial',
    bossId: 'boss_withered_knight',
    minibossIds: ['miniboss_petal_colossus', 'miniboss_mycelium_titan'],
    signatureTraps: ['poison_mud_pool', 'electric_discharge_tower', 'electric_field_tower'],
    waveDestructibleTraps: ['electric_discharge_tower', 'electric_field_tower'],
    totemPalette: { stone: 0x8876b4, dark: 0x5c2345, accent: 0xf5c85b },
    // Luminous pastel rose-violet celestial sky with warm golden-blossom sunlight!
    skyHex: 0x3b2149,
    fogHex: 0x3b2149,
    ambientHex: 0xffeef6,
    hemiGroundHex: 0x885c87,
    sunHex: 0xfff3d4,
    // Square pastel pink (#F2A6C1) & coral pink (#E77C9F) flagstones with wine-red (#762B55) joints & golden (#F5C85B) inlays
    floorBase: '#f2a6c1',
    floorAccent: '#e77c9f',
    floorGrout: '#762b55',
    floorDiamond: '#f5c85b',
    // Violet stone platform borders (#8876B4), wine-plum bevels (#762B55), golden trim (#F5C85B)
    wallTopHex: 0x8876b4,
    wallSideHex: 0x762b55,
    wallTrimHex: 0xf5c85b,
    wallTop: '#8876b4',
    wallBrick: '#762b55',
    wallTrim: '#f5c85b',
    cliffTopHex: 0x6f5b9c,
    cliffSideHex: 0x4b1d3d,
    // Floating sky-cloud rose-amethyst abyss around the suspended islands
    hazardLabel: 'Abismo Celestial',
    hazardA: '#c83e83',
    hazardB: '#8876b4',
    hazardHi: 'rgba(255, 224, 150, 0.92)',
    hazardEmissive: 0x6b2254,
    hazardRimHex: 0xf5c85b,
    // Magic emerald foliage (#638C62) dotted with magenta & fuchsia blossom clusters (#C83E83, #E83F55)
    bushColor: 0x638c62,
    bushShades: [0x638c62, 0xc83e83, 0xe83f55, 0xf5c85b],
    enemyCountRange: [8, 11],
    enemyPool: [
      { id: 'bloom_crystal', weight: 15 },
      { id: 'bloom_shroom', weight: 14 },
      { id: 'bloom_golem', weight: 14 },
      { id: 'bloom_knight', weight: 14 },
      { id: 'bloom_elite_crystal', weight: 11 },
      { id: 'bloom_elite_shroom', weight: 11 },
      { id: 'bloom_elite_golem', weight: 10 },
      { id: 'bloom_elite_knight', weight: 11 },
    ],
  },
];

// Standard 3-tier routes (0 = Piso 1, 1 = Piso 2, 2 = Piso 3)
export const BIOME_TIERS = [
  ALL_BIOMES.filter((b) => b.tierIndex === 0),
  ALL_BIOMES.filter((b) => b.tierIndex === 1),
  ALL_BIOMES.filter((b) => b.tierIndex === 2),
];

// Tier 4 Secret Biome category (unlocked after clearing both Normal & Hard Campaign)
export const TIER4_BIOMES = ALL_BIOMES.filter((b) => b.tierIndex === 3);

// Active route for the current run / Infinite Tower cycle (0..2 rolled dynamically; 3 = Tier 4 Secret Biome!)
export const BIOMES = [
  BIOME_TIERS[0][0],
  BIOME_TIERS[1][0],
  BIOME_TIERS[2][0],
  TIER4_BIOMES[0],
];

export function getBiomeById(id) {
  return ALL_BIOMES.find((b) => b.id === id) || null;
}

/**
 * Randomly selects 1 biome for each standard Floor Tier (3 x 3 x 3 = 27 possible routes)
 * and rolls the active Tier 4 biome at slot 3. Updates the active `BIOMES` array in-place.
 */
export function rollRunBiomes({ crucibleUnlocked = true, bloomUnlocked = false } = {}) {
  for (let tier = 0; tier < BIOME_TIERS.length; tier++) {
    const pool = BIOME_TIERS[tier];
    const chosen = pool[Math.floor(Math.random() * pool.length)];
    BIOMES[tier] = chosen;
  }
  const t4Pool = [];
  if (crucibleUnlocked) {
    const c = getBiomeById('unstable_crucible');
    if (c) t4Pool.push(c);
  }
  if (bloomUnlocked) {
    const b = getBiomeById('celestial_bloom');
    if (b) t4Pool.push(b);
  }
  if (t4Pool.length > 0) {
    BIOMES[3] = t4Pool[Math.floor(Math.random() * t4Pool.length)];
  } else if (TIER4_BIOMES.length > 0) {
    BIOMES[3] = TIER4_BIOMES[0];
  }
  return BIOMES.slice(0, 3).map((b) => b.id);
}

/**
 * Explicitly assigns the active Tier 4 biome ('unstable_crucible' or 'celestial_bloom') when crossing a chosen Tier 4 portal.
 */
export function setTier4Biome(biomeId) {
  const found = getBiomeById(biomeId);
  if (found) {
    BIOMES[3] = found;
  }
  return BIOMES[3];
}

/**
 * Explicitly assigns the active biomes for Tiers 0..3 by biome ID (useful for deterministic QA & previews).
 */
export function setRunBiomes(biomeIds = []) {
  for (let tier = 0; tier < BIOME_TIERS.length; tier++) {
    const id = biomeIds[tier];
    if (!id) continue;
    const found = getBiomeById(id);
    if (found) BIOMES[tier] = found;
  }
  if (biomeIds[3]) {
    const t4 = getBiomeById(biomeIds[3]);
    if (t4) BIOMES[3] = t4;
  }
  return BIOMES.map((b) => b.id);
}

/**
 * Resolves either a floor tier index (0, 1, 2 -> standard rolled biome; 3 -> Tier 4 Secret Biome)
 * or a direct string biome ID (e.g. 'boreas_peaks', 'soul_necropolis', 'cyber_nexus', 'unstable_crucible').
 */
export function getBiome(indexOrId) {
  if (typeof indexOrId === 'string') {
    return getBiomeById(indexOrId) || BIOMES[0];
  }
  return BIOMES[Math.max(0, Math.min(BIOMES.length - 1, indexOrId))];
}

