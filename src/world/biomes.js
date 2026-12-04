// 3 Distinct Mythic Biomes for "Incursión Divina"
// Unified flat low-poly pastel-vibrant aesthetic: warm diamond-grid tiles,
// beveled flat-top obstacles, bright recessed basins, and layered low-poly foliage cones.

export const BIOMES = [
  {
    id: 'olympus',
    index: 0,
    name: 'RUINAS DEL OLIMPO SOLAR',
    shortName: 'Olimpo Solar',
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
      { id: 'olympus_melee', weight: 40 },
      { id: 'olympus_archer', weight: 36 },
      { id: 'olympus_elite_melee', weight: 14 },
      { id: 'olympus_elite_archer', weight: 10 },
    ],
  },
  {
    id: 'sporewood',
    index: 1,
    name: 'BOSQUE DE ESPORAS ÉLFICAS',
    shortName: 'Bosque Élfico',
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
      { id: 'spore_melee', weight: 36 },
      { id: 'spore_archer', weight: 32 },
      { id: 'spore_elite_melee', weight: 17 },
      { id: 'spore_elite_archer', weight: 15 },
    ],
  },
  {
    id: 'obsidian_forge',
    index: 2,
    name: 'FORJA DE OBSIDIANA ABISAL',
    shortName: 'Forja Abisal',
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
      { id: 'forge_melee', weight: 32 },
      { id: 'forge_archer', weight: 28 },
      { id: 'forge_elite_melee', weight: 20 },
      { id: 'forge_elite_caster', weight: 20 },
    ],
  },
];

export function getBiome(index) {
  return BIOMES[Math.max(0, Math.min(BIOMES.length - 1, index))];
}
