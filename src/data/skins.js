// Season I ("Eclipse del Olimpo") Divine Skins, Weapon Skins & Season Emblems Catalog
// - 2 Exclusive Battle Pass Skins for AURELIUS (Solar Eclipse Lv.1 + Crimson Eclipse Prestige Lv.30)
//   Strictly exclusive to Battle Pass T1 or Admin Panel Inbox Gift (never purchasable in regular shop).
// - 4 Store Skins themed to Season I ("Eclipse del Olimpo") for SELENEIRA, NYXARIO, VULKANOX & PETALIA
//   Purchasable with 200 Ambrosia Fragments (✦) OR Direct Real Money ($4.99 USD).
// - Every skin has Base + Ascended 3D form (Ascended visual phase selectable once the God is Ascended),
//   a dedicated Weapon Skin (toggleable in the Weapon Codex), and bespoke Ability/Combat VFX palettes!

export const SEASON_1_ID = 'season_1_eclipse';

export const EMBLEMS_DATA = {
  eclipse_t1: {
    id: 'eclipse_t1',
    seasonId: SEASON_1_ID,
    icon: '🌑',
    tag: 'T1',
    color: '#ffe07c',
    accent: '#c084fc',
    name: 'Testigo del Eclipse · T1',
    nameEn: 'Witness of the Eclipse · S1',
    desc: 'Emblema coleccionable exclusivo de la Temporada I: Eclipse del Olimpo. Nunca volverá a estar disponible.',
    descEn: 'Exclusive collectible Season I emblem: Eclipse of Olympus. Will never return once the season ends.',
  },
};

export const SKINS_DATA = {
  // ==================== BATTLE PASS T1 EXCLUSIVE #1 (LEVEL 1 PAID) ====================
  aurelius_eclipse_solar: {
    id: 'aurelius_eclipse_solar',
    godId: 'aurelius',
    seasonId: SEASON_1_ID,
    source: 'battle_pass', // Strictly exclusive: Battle Pass T1 or Admin Gift
    bpLevel: 1,
    rarity: 'mythic',
    costFragments: 0,
    sku: null,
    priceDisplay: null,
    name: 'Heraldo del Crepúsculo',
    nameEn: 'Herald of Twilight',
    subtitle: 'Temporada I · Exclusiva Pase Niv. 1',
    subtitleEn: 'Season I · Exclusive Pass Lv. 1',
    lore: 'Cuando el crepúsculo cubrió el Olimpo, Aurelius forjó su coraza de obsidiana, oro fundido y manto índigo real; al ascender, despliega alas serafinas crepusculares y la corona del eclipse.',
    loreEn: 'When twilight engulfed Olympus, Aurelius forged his armor from obsidian, molten gold, and a royal-indigo mantle; upon ascending, he unfurls twilight seraph wings and the eclipse crown.',
    weaponIds: ['starter_aurelius', 'starter_aurelius_lv5'],
    weaponSkinId: 'wskin_aurelius_eclipse_solar',
    weaponSkinName: 'Espadón-Cañón Llamarada Solar',
    weaponSkinNameEn: 'Solar-Flare Greatsword Cannon',
    themeColors: {
      bgTop: '#3a225c',
      bgBot: '#151024',
      accent: '#ffb347',
      secondary: '#d946ef',
    },
    palette: {
      armor: 0x342d40,
      armorLight: 0x483f57,
      armorDark: 0x201a2b,
      trim: 0xf5b841,
      trimBright: 0xffdb73,
      trimDeep: 0xd48b28,
      trimEmissive: 0xd98a1a,
      cape: 0x5547a6,
      capeInner: 0x382d78,
      visor: 0xffe37d,
      chin: 0xf4c7ae,
      halo: 0xffb838,
      haloInner: 0xd946ef,
      wing: 0x262033,
      wingEdge: 0xf7be4b,
      plasma: 0xd946ef,
      plasmaCore: 0xf8c4ff,
    },
    vfx: {
      primaryHex: 0xffb347,
      secondaryHex: 0xd946ef,
      coreHex: 0x241236,
      trailHex: 0xffa630,
      ringHex: 0xe879f9,
      projectileStyle: 'solar_comet',
      abilityNameTag: 'Furia del Crepúsculo',
      abilityNameTagEn: 'Twilight Fury',
    },
  },

  // ==================== BATTLE PASS T1 EXCLUSIVE #2 — PRESTIGE REDESIGN (LEVEL 30 PAID · PROPUESTA P1) ====================
  aurelius_eclipse_astral: {
    id: 'aurelius_eclipse_astral',
    godId: 'aurelius',
    seasonId: SEASON_1_ID,
    source: 'battle_pass', // Strictly exclusive: Battle Pass T1 Lv.30 Prestige or Admin Gift
    bpLevel: 30,
    isPrestige: true,
    rarity: 'mythic',
    costFragments: 0,
    sku: null,
    priceDisplay: null,
    name: 'Soberano de Porcelana y Rubí',
    nameEn: 'Sovereign of Porcelain & Ruby',
    subtitle: 'Temporada I · Edición Prestigio Niv. 30',
    subtitleEn: 'Season I · Prestige Edition Lv. 30',
    lore: 'Forjado en porcelana olímpica inmaculada, oro imperial y rubí cristalizado del Eclipse; al ascender despliega diez alas de cristal carmesí, su halo solar de siete puntas y la Espada-Bláster Corona Carmesí.',
    loreEn: 'Forged in immaculate Olympian porcelain, imperial gold, and crystallized Eclipse ruby; upon ascending he unfurls ten crimson crystal wings, his seven-spired solar halo, and the Crimson Corona Sword-Blaster.',
    weaponIds: ['starter_aurelius', 'starter_aurelius_lv5'],
    weaponSkinId: 'wskin_aurelius_eclipse_astral',
    weaponSkinName: 'Espada-Bláster Corona Carmesí',
    weaponSkinNameEn: 'Crimson Corona Sword-Blaster',
    themeColors: {
      bgTop: '#7a192c',
      bgBot: '#210e15',
      accent: '#f7cf78',
      secondary: '#ff4d6d',
    },
    palette: {
      porcelain: 0xfafbfd,
      porcelainShade: 0xe3e8f0,
      porcelainBright: 0xffffff,
      underSuit: 0x4f1526,
      gold: 0xefb842,
      goldBright: 0xffe696,
      goldDeep: 0xb87f1e,
      cape: 0xa61932,
      capeDeep: 0x741022,
      visorDark: 0x18101c,
      eyeGlow: 0xfff2b8,
      chin: 0xf4c8b8,
      ruby: 0xff2b4e,
      rubyBright: 0xff8ea6,
      rubyCore: 0xfff0f4,
      haloGold: 0xffd982,
      haloRose: 0xff617e,
    },
    vfx: {
      primaryHex: 0xff4d6d,
      secondaryHex: 0xf7cf78,
      coreHex: 0xffe8ec,
      trailHex: 0xff758f,
      ringHex: 0xffe296,
      projectileStyle: 'diamond_lance',
      abilityNameTag: 'Furia de la Corona Carmesí',
      abilityNameTagEn: 'Crimson Corona Fury',
    },
  },

  // ==================== STORE SKIN EXTRA (BUDGET EPIC TIER · $2.99 / 140 ✦): AURELIUS IMPERIAL ====================
  aurelius_eclipse_imperial: {
    id: 'aurelius_eclipse_imperial',
    godId: 'aurelius',
    seasonId: SEASON_1_ID,
    source: 'store',
    rarity: 'epic',
    costFragments: 140,
    sku: 'aog_skin_aurelius_eclipse_imperial',
    priceDisplay: '$2.99 USD',
    priceCents: 299,
    name: 'Emperador del Eclipse Imperial',
    nameEn: 'Emperor of the Imperial Eclipse',
    subtitle: 'Colección Eclipse del Olimpo · Edición Imperial',
    subtitleEn: 'Eclipse of Olympus Collection · Imperial Edition',
    lore: 'Armadura forjada en ónix imperial, laureles de oro champán y manto carmesí; al ascender comanda ocho hojas flotantes y la Hoja-Riel del Eclipse Imperial.',
    loreEn: 'Armor forged in imperial onyx, champagne-gold laurels, and a crimson mantle; upon ascending he commands eight levitating blades and the Imperial Eclipse Rail-Blade.',
    weaponIds: ['starter_aurelius', 'starter_aurelius_lv5'],
    weaponSkinId: 'wskin_aurelius_eclipse_imperial',
    weaponSkinName: 'Hoja-Riel del Eclipse Imperial',
    weaponSkinNameEn: 'Imperial Eclipse Rail-Blade',
    themeColors: {
      bgTop: '#5c1428',
      bgBot: '#150d16',
      accent: '#f2cf7e',
      secondary: '#ff3855',
    },
    palette: {
      armor: 0x2d2a38,
      armorLight: 0x454154,
      armorDark: 0x1b1824,
      trim: 0xeec86c,
      trimBright: 0xffe8a3,
      trimDeep: 0xc4923a,
      trimEmissive: 0x221426,
      cape: 0xb5243b,
      capeInner: 0x7a1426,
      visor: 0xff8552,
      halo: 0xffe08a,
      haloInner: 0xff3855,
      wing: 0xffe8a3,
      wingEdge: 0xff3855,
      ruby: 0xff3855,
      rubyCore: 0xffc8a8,
    },
    vfx: {
      primaryHex: 0xff3855,
      secondaryHex: 0xf2cf7e,
      coreHex: 0x1d0e18,
      trailHex: 0xff6b52,
      ringHex: 0xffe8a3,
      projectileStyle: 'imperial_lance',
      abilityNameTag: 'Furia del Trono Imperial',
      abilityNameTagEn: 'Imperial Throne Fury',
    },
  },

  // ==================== STORE SKIN #1: SELENEIRA (Concepto S1) ====================
  seleneira_eclipse: {
    id: 'seleneira_eclipse',
    godId: 'seleneira',
    seasonId: SEASON_1_ID,
    source: 'store',
    rarity: 'legendary',
    costFragments: 200,
    sku: 'aog_skin_seleneira_eclipse',
    priceDisplay: '$4.99 USD',
    priceCents: 499,
    name: 'Sacerdotisa de la Luna Negra',
    nameEn: 'Priestess of the Black Moon',
    subtitle: 'Colección Eclipse del Olimpo · T1',
    subtitleEn: 'Eclipse of Olympus Collection · S1',
    lore: 'Seleneira escuchó el silencio de la Luna Negra y tejió su manto estrellado bajo las siete fases del eclipse, empuñando una ballesta-arpón capaz de perforar el cielo con un haz de penumbra astral.',
    loreEn: 'Seleneira heard the whisper of the Black Moon and wove her starlit mantle beneath the seven phases of the eclipse, wielding a railbow crossbow that pierces the heavens with a beam of astral penumbra.',
    weaponIds: ['starter_seleneira', 'starter_seleneira_lv5'],
    weaponSkinId: 'wskin_seleneira_eclipse',
    weaponSkinName: 'Ballesta-Arpón de la Luna Negra',
    weaponSkinNameEn: 'Black Moon Railbow Crossbow',
    themeColors: {
      bgTop: '#261b4d',
      bgBot: '#0f0a21',
      accent: '#f5c451',
      secondary: '#c084fc',
    },
    palette: {
      robe: 0x352866,
      robeDeep: 0x221847,
      robeBright: 0x4c3a8c,
      obsidian: 0x17112b,
      trim: 0xf5c451,
      trimBright: 0xffe38f,
      trimDeep: 0xc9922b,
      amethyst: 0xc084fc,
      amethystBright: 0xe9d5ff,
      amethystDeep: 0x7e22ce,
      pouch: 0x70452b,
      pouchLight: 0x945f3e,
      skin: 0xf6cdc3,
      visorDark: 0x130e1e,
      eyes: 0xfff0a8,
      halo: 0xf5c451,
      trimEmissive: 0x7c3aed,
      moon: 0x18102e,
      moonRim: 0xffe38f,
    },
    vfx: {
      primaryHex: 0xc084fc,
      secondaryHex: 0xf5c451,
      coreHex: 0x1b0933,
      trailHex: 0xd8b4fe,
      ringHex: 0xffe38f,
      projectileStyle: 'crescent_bolt',
      beamStyle: 'black_moon',
      abilityNameTag: 'Haz de la Luna Negra',
      abilityNameTagEn: 'Black Moon Beam',
    },
  },

  // ==================== STORE SKIN #2: NYXARIO (Concepto N1) ====================
  nyxario_eclipse: {
    id: 'nyxario_eclipse',
    godId: 'nyxario',
    seasonId: SEASON_1_ID,
    source: 'store',
    rarity: 'legendary',
    costFragments: 200,
    sku: 'aog_skin_nyxario_eclipse',
    priceDisplay: '$4.99 USD',
    priceCents: 499,
    name: 'Asesino de la Corona Umbría',
    nameEn: 'Assassin of the Umbral Corona',
    subtitle: 'Colección Eclipse del Olimpo · T1',
    subtitleEn: 'Eclipse of Olympus Collection · S1',
    lore: 'Coronado por una media luna de eclipse con púas, Nyxario despliega alas de fuego umbrío magenta-oro y proyecta reflejos espectrales armados con sus Dagas Gemelas del Crepúsculo.',
    loreEn: 'Crowned by a spiked eclipse crescent, Nyxario unfurls wings of magenta-gold umbral fire and projects identical spectral reflections wielding his Twilight Twin Daggers.',
    weaponIds: ['starter_nyxario', 'starter_nyxario_lv5'],
    weaponSkinId: 'wskin_nyxario_eclipse',
    weaponSkinName: 'Dagas Gemelas del Crepúsculo',
    weaponSkinNameEn: 'Twilight Twin Daggers',
    themeColors: {
      bgTop: '#3a174d',
      bgBot: '#0d0919',
      accent: '#f5c451',
      secondary: '#ec4899',
    },
    palette: {
      hood: 0x463268,
      hoodLight: 0x5d4585,
      hoodDark: 0x2b1d45,
      cloak: 0x221736,
      armorDark: 0x140d22,
      scarf: 0x3b285c,
      trim: 0xf5c451,
      trimBright: 0xffe596,
      trimDeep: 0xc48b2d,
      magenta: 0xec4899,
      magentaBright: 0xff7bc4,
      magentaCore: 0xffd9f0,
      eyes: 0xff7bc4,
      eyeCore: 0xffeef8,
      aura: 0xec4899,
      wing: 0x1f1135,
      clonePrimary: 0xf472b6,
      cloneRim: 0xffdf80,
    },
    vfx: {
      primaryHex: 0xec4899,
      secondaryHex: 0xf5c451,
      coreHex: 0x1a0d2a,
      trailHex: 0xf472b6,
      ringHex: 0xffd9f0,
      projectileStyle: 'shadow_kunai',
      cloneStyle: 'umbral_corona',
      abilityNameTag: 'Reflejo de la Corona Umbría',
      abilityNameTagEn: 'Umbral Corona Reflection',
    },
  },

  // ==================== STORE SKIN #3: VULKANOX ====================
  vulkanox_eclipse: {
    id: 'vulkanox_eclipse',
    godId: 'vulkanox',
    seasonId: SEASON_1_ID,
    source: 'store',
    rarity: 'legendary',
    costFragments: 200,
    sku: 'aog_skin_vulkanox_eclipse',
    priceDisplay: '$4.99 USD',
    priceCents: 499,
    name: 'Titán de la Corona Solar',
    nameEn: 'Titan of the Solar Corona',
    subtitle: 'Colección Eclipse del Olimpo · T1',
    subtitleEn: 'Eclipse of Olympus Collection · S1',
    lore: 'Vulkanox forjó su armadura de basalto con fuego de la Corona Solar y suspendió cristales astrales del Eclipse en su espalda para desatar meteoros de sol negro.',
    loreEn: 'Vulkanox forged his basalt armor with Solar Corona fire and suspended astral Eclipse crystals behind his shoulders to unleash black-sun meteors.',
    weaponIds: ['starter_vulkanox', 'starter_vulkanox_lv5'],
    weaponSkinId: 'wskin_vulkanox_eclipse',
    weaponSkinName: 'Mortero de la Corona',
    weaponSkinNameEn: 'Solar Corona Mortar',
    themeColors: {
      bgTop: '#3c1e4a',
      bgBot: '#130c1c',
      accent: '#ffb347',
      secondary: '#a855f7',
    },
    palette: {
      body: 0x221b33,
      bodyLight: 0x342a4d,
      bodyDark: 0x130e1f,
      plates: 0x2c2242,
      lava: 0xff9224,
      lavaBright: 0xffcf54,
      lavaCore: 0xfff4c2,
      lavaSecondary: 0xa855f7,
      crystal: 0xa855f7,
      crystalBright: 0xd8b4fe,
      crystalCore: 0xf6ebff,
      trim: 0xf5c451,
      trimBright: 0xffe596,
      trimDeep: 0xc48b2d,
      eyes: 0xffb838,
      eyeCore: 0xfff3c4,
    },
    vfx: {
      primaryHex: 0xff9224,
      secondaryHex: 0xa855f7,
      coreHex: 0x160b24,
      trailHex: 0xffcf54,
      ringHex: 0xc084fc,
      bombStyle: 'solar_corona',
      abilityNameTag: 'Megabomba de la Corona',
      abilityNameTagEn: 'Corona Megabomb',
    },
  },

  // ==================== STORE SKIN #4: PETALIA (Concepto L3 · Paleta Eclipse) ====================
  petalia_eclipse: {
    id: 'petalia_eclipse',
    godId: 'petalia',
    seasonId: SEASON_1_ID,
    source: 'store',
    rarity: 'legendary',
    costFragments: 200,
    sku: 'aog_skin_petalia_eclipse',
    priceDisplay: '$4.99 USD',
    priceCents: 499,
    name: 'Hada Estelar del Eclipse',
    nameEn: 'Starlight Moth of the Eclipse',
    subtitle: 'Colección Eclipse del Olimpo · T1',
    subtitleEn: 'Eclipse of Olympus Collection · S1',
    lore: 'Envuelta en terciopelo estelar morado oscuro y filigrana de oro antiguo, Petalia despliega alas de polilla lunar vidriada y hace florecer prados de eclipses, lunas crecientes y estrellas.',
    loreEn: 'Cloaked in dark-purple starlit velvet and antique gold filigree, Petalia unfurls stained-glass lunar-moth wings and blooms meadows of eclipses, crescent moons, and starlight.',
    weaponIds: ['starter_petalia', 'starter_petalia_lv5'],
    weaponSkinId: 'wskin_petalia_eclipse',
    weaponSkinName: 'Arco del Eclipse Estelar',
    weaponSkinNameEn: 'Starlight Eclipse Bow',
    themeColors: {
      bgTop: '#321456',
      bgBot: '#0f071c',
      accent: '#f5c451',
      secondary: '#a855f7',
    },
    palette: {
      hood: 0x2a1448,
      hoodLight: 0x452472,
      hoodDark: 0x160928,
      gown: 0x251142,
      gownMid: 0x3e1e6a,
      gownAccent: 0x7c3aed,
      trim: 0xf5c451,
      trimBright: 0xffe799,
      trimDeep: 0xb87e20,
      skin: 0xf4c2c2,
      visor: 0x0d0719,
      eyes: 0xffe89e,
      eyeCore: 0xfffbe6,
      horn: 0xffe29a,
      hornBase: 0xc99335,
      blossom: 0x9333ea,
      blossomLight: 0xd8b4fe,
      blossomCore: 0xffe799,
      crystal: 0xa855f7,
      crystalBright: 0xe9d5ff,
      crystalCore: 0xfff8dc,
      wings: 0x8b35e8,
      wingsGold: 0xffe799,
    },
    vfx: {
      primaryHex: 0xa855f7,
      secondaryHex: 0xf5c451,
      coreHex: 0x160928,
      trailHex: 0xffe799,
      ringHex: 0xd8b4fe,
      projectileStyle: 'eclipse_star_arrow',
      zoneStyle: 'eclipse_starlight',
      abilityNameTag: 'Prado del Eclipse Estelar',
      abilityNameTagEn: 'Eclipse Starlight Meadow',
    },
  },
};

export const SKIN_IDS = Object.keys(SKINS_DATA);

export const WEAPON_SKINS_DATA = {};
for (const skin of Object.values(SKINS_DATA)) {
  if (skin.vfx) {
    if (skin.vfx.primary === undefined) skin.vfx.primary = skin.vfx.primaryHex;
    if (skin.vfx.secondary === undefined) skin.vfx.secondary = skin.vfx.secondaryHex;
    if (skin.vfx.trail === undefined) skin.vfx.trail = skin.vfx.trailHex;
  }
  if (skin.priceFragments === undefined) skin.priceFragments = skin.costFragments || 0;
  if (skin.directProductId === undefined) skin.directProductId = skin.sku || null;
  if (!skin.vfxNote) {
    skin.vfxNote = skin.vfx?.abilityNameTag
      ? `VFX: ${skin.vfx.abilityNameTag} · Arma: ${skin.weaponSkinName || ''}`
      : skin.subtitle;
    skin.vfxNoteEn = skin.vfx?.abilityNameTagEn
      ? `VFX: ${skin.vfx.abilityNameTagEn} · Weapon: ${skin.weaponSkinNameEn || ''}`
      : skin.subtitleEn;
  }
  if (!skin.weaponSkinId) continue;
  WEAPON_SKINS_DATA[skin.weaponSkinId] = {
    id: skin.weaponSkinId,
    skinId: skin.id,
    godId: skin.godId,
    weaponIds: [...skin.weaponIds],
    name: skin.weaponSkinName,
    nameEn: skin.weaponSkinNameEn,
    primaryHex: skin.vfx.primaryHex,
    secondaryHex: skin.vfx.secondaryHex,
    coreHex: skin.vfx.coreHex,
    source: skin.source,
    isPrestige: Boolean(skin.isPrestige),
  };
}

export function getSkinById(skinId) {
  return skinId ? SKINS_DATA[skinId] || null : null;
}

export function getSkinsForGod(godId) {
  return Object.values(SKINS_DATA).filter((s) => s.godId === godId);
}

export function getStoreSkins() {
  return Object.values(SKINS_DATA).filter((s) => s.source === 'store');
}

export function getBattlePassSkins() {
  return Object.values(SKINS_DATA).filter((s) => s.source === 'battle_pass');
}

export function getWeaponSkinsForWeapon(weaponId) {
  if (!weaponId) return [];
  return Object.values(WEAPON_SKINS_DATA).filter((ws) => ws.weaponIds.includes(weaponId));
}

export function getWeaponSkinById(weaponSkinId) {
  return weaponSkinId ? WEAPON_SKINS_DATA[weaponSkinId] || null : null;
}

export function getEmblemById(emblemId) {
  return emblemId ? EMBLEMS_DATA[emblemId] || null : null;
}

// ==================== SEASON I PET SKINS ("MASCOTAS DEL ECLIPSE") ====================
export const PET_SKINS_DATA = {
  pet_chelonio_eclipse_solar: {
    id: 'pet_chelonio_eclipse_solar',
    petId: 'chelonio',
    seasonId: SEASON_1_ID,
    source: 'battle_pass',
    bpTrack: 'free',
    bpLevel: 11,
    rarity: 'epic',
    name: 'Fortaleza del Eclipse Solar',
    nameEn: 'Solar Eclipse Fortress',
    subtitle: 'Temporada I · Pase Gratis Niv. 11',
    subtitleEn: 'Season I · Free Pass Lv. 11',
    restFormName: 'Cúpula Astrolabio del Eclipse',
    restFormNameEn: 'Eclipse Astrolabe Dome',
    abilityNameTag: 'Égida del Eclipse',
    abilityNameTagEn: 'Eclipse Aegis',
    lore: 'Caparazón de obsidiana y astrolabios dorados coronado por tres agujas amatista-ámbar bajo un anillo solar flotante. Al sellarse forma una bóveda impenetrable del Eclipse.',
    loreEn: 'Obsidian carapace inlaid with golden astrolabes and crowned by three amethyst-amber spires beneath a floating solar ring. Seals into an impenetrable Eclipse vault.',
    vfx: {
      primaryHex: 0xc084fc,
      secondaryHex: 0xf5c451,
      coreHex: 0x1f1830,
      ringHex: 0xffb347,
      style: 'chelonio_eclipse_solar',
    },
  },

  pet_cerberito_eclipse_twilight: {
    id: 'pet_cerberito_eclipse_twilight',
    petId: 'cerberito',
    seasonId: SEASON_1_ID,
    source: 'battle_pass',
    bpTrack: 'free',
    bpLevel: 27,
    rarity: 'epic',
    name: 'Cachorro del Eclipse Crepuscular',
    nameEn: 'Twilight Eclipse Pup',
    subtitle: 'Temporada I · Pase Gratis Niv. 27',
    subtitleEn: 'Season I · Free Pass Lv. 27',
    restFormName: 'Siesta del Eclipse Crepuscular',
    restFormNameEn: 'Twilight Eclipse Nap',
    abilityNameTag: 'Aullido Crepuscular',
    abilityNameTagEn: 'Twilight Howl',
    lore: 'Pelaje obsidiana, melena índigo real, collar de Sol Negro en oro fundido y cola de cristal en llamas amatista-ámbar. Su aullido crepuscular desata un mandala de eclipse.',
    loreEn: 'Obsidian coat, royal indigo mane, molten-gold Black Sun collar, and blazing amethyst-amber crystal tail. Its twilight howl unleashes an eclipse shockwave mandala.',
    vfx: {
      primaryHex: 0xc084fc,
      secondaryHex: 0xf5c451,
      coreHex: 0x25193d,
      ringHex: 0xe879f9,
      style: 'cerberito_eclipse_twilight',
    },
  },

  pet_cerberito_porcelain_ruby: {
    id: 'pet_cerberito_porcelain_ruby',
    petId: 'cerberito',
    seasonId: SEASON_1_ID,
    source: 'battle_pass',
    bpTrack: 'paid',
    bpLevel: 30,
    isPrestige: true,
    rarity: 'mythic',
    name: 'Sabueso de Porcelana y Rubí',
    nameEn: 'Porcelain & Ruby Hound',
    subtitle: 'Temporada I · Dúo Prestigio Niv. 30',
    subtitleEn: 'Season I · Prestige Duo Lv. 30',
    restFormName: 'Siesta Imperial de Rubí',
    restFormNameEn: 'Imperial Ruby Nap',
    abilityNameTag: 'Aullido de Rubí Imperial',
    abilityNameTagEn: 'Imperial Ruby Howl',
    lore: 'Compañero imperial a juego con Aurelius Soberano de Porcelana y Rubí: armadura de porcelana marfil, terciopelo borgoña, laureles dorados en sus tres cabezas y diamante rubí en la cola.',
    loreEn: 'Imperial companion matching Sovereign Aurelius of Porcelain & Ruby: ivory porcelain armor, burgundy velvet ruff, golden laurel crowns on all three heads, and a faceted ruby diamond tail.',
    vfx: {
      primaryHex: 0xff3b62,
      secondaryHex: 0xefb842,
      coreHex: 0xfafbfd,
      ringHex: 0xff4d6d,
      style: 'cerberito_porcelain_ruby',
    },
  },
};

export const PET_SKIN_IDS = Object.keys(PET_SKINS_DATA);

export function getPetSkinById(petSkinId) {
  return petSkinId ? PET_SKINS_DATA[petSkinId] || null : null;
}

export function getSkinsForPet(petId) {
  if (!petId) return [];
  return Object.values(PET_SKINS_DATA).filter((s) => s.petId === petId);
}

