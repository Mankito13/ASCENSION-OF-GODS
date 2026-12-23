// Definitions & 5-Level Progression Curves for all 10 Playable Gods (Free Starter AURELIUS + 9 Pantheon Gods)

export const GODS_DATA = {
  aurelius: {
    id: 'aurelius',
    name: 'AURELIUS',
    role: 'Heraldo del Alba',
    icon: '⚔️',
    accentColor: '#4da3ff',
    primaryHex: 0x3b82e6,
    secondaryHex: 0xe6edf5,
    trimHex: 0xffe066,
    auraHex: 0x62b4ff,
    levels: [
      { hp: 6, shield: 5, mana: 160, speed: 7.4, critBonus: 0.06, dualDuration: 4.5, abilityCd: 8.5 },
      { hp: 6, shield: 6, mana: 175, speed: 7.5, critBonus: 0.08, dualDuration: 4.8, abilityCd: 8.1 },
      { hp: 7, shield: 6, mana: 190, speed: 7.7, critBonus: 0.10, dualDuration: 5.1, abilityCd: 7.7 },
      { hp: 7, shield: 7, mana: 210, speed: 7.8, critBonus: 0.12, dualDuration: 6.0, abilityCd: 6.6 }, // Lv4 Ability Upgrade!
      { hp: 8, shield: 7, mana: 230, speed: 8.0, critBonus: 0.15, dualDuration: 6.2, abilityCd: 6.3 },
    ],
    ability: {
      name: 'Furia Dual',
      icon: '⚔️',
      manaCost: 30,
      desc: 'Durante 4.5s duplica los ataques y disparos de cualquier arma equipada (el segundo golpe cuesta 0 Maná).',
      lv4Desc: 'Nv.4: Dura 6.0s, recarga de 6.6s y otorga +10% velocidad mientras Furia Dual está activa.',
    },
    passive: {
      name: 'Templanza del Novato',
      desc: 'Al romperse tu Escudo a 0, obtienes +0.4s de invulnerabilidad extra y +15% velocidad durante 2.0s.',
    },
    weaponLv5Desc: 'Forja Nv.5 (3 ✦): Hoja Solar +★ dispara arcos solares gemelos perforantes con alto crítico.',
    ascension: {
      title: 'Campeón del Panteón',
      desc: 'Forma Suprema: Armadura solar paladina dorada, +2 Vida, +2 Escudo, +45 Maná, +7% Crít; Furia Dual dura 7.4s, emite ondas solares extra y restaura +1 Escudo al terminar.',
      abilitySummary: '👑 Forma Suprema: Furia Dual dura 7.4s (recarga 5.6s), emite ondas solares extra en cada ataque doble y restaura +1 Escudo al terminar.',
      hpBonus: 2,
      shieldBonus: 2,
      manaBonus: 45,
      speedBonus: 0.4,
      critBonus: 0.07,
      dualDurationBonus: 1.2,
      abilityCdDelta: -0.7,
    },
  },

  kronar: {
    id: 'kronar',
    name: 'KRONAR',
    role: 'Vanguardia de Piedra',
    icon: '🪨',
    accentColor: '#f2a541',
    primaryHex: 0xeb9c3f,
    secondaryHex: 0x384657,
    trimHex: 0xf7d778,
    auraHex: 0xf4b046,
    levels: [
      { hp: 6, shield: 6, mana: 120, speed: 6.3, critBonus: 0.04, abilityDmg: 65, abilityRadius: 3.4, abilityCd: 8.0, abilityStun: 1.4 },
      { hp: 7, shield: 6, mana: 130, speed: 6.5, critBonus: 0.06, abilityDmg: 75, abilityRadius: 3.6, abilityCd: 7.7, abilityStun: 1.5 },
      { hp: 7, shield: 7, mana: 145, speed: 6.7, critBonus: 0.08, abilityDmg: 86, abilityRadius: 3.8, abilityCd: 7.3, abilityStun: 1.6 },
      { hp: 8, shield: 7, mana: 155, speed: 6.8, critBonus: 0.09, abilityDmg: 112, abilityRadius: 4.8, abilityCd: 6.2, abilityStun: 2.2 }, // Lv4 Ability Upgrade!
      { hp: 9, shield: 8, mana: 170, speed: 7.0, critBonus: 0.11, abilityDmg: 124, abilityRadius: 5.0, abilityCd: 6.0, abilityStun: 2.3 },
    ],
    ability: {
      name: 'Salto de Impacto',
      icon: '☄',
      manaCost: 35,
      desc: 'Salta hacia el punto elegido, aplastando enemigos en área y aturdiéndolos.',
      lv4Desc: 'Nv.4: Gran radio sísmico, +30% daño, aturdimiento de 2.2s y recarga reducida a 6.2s.',
    },
    passive: {
      name: 'Piel de Basalto',
      desc: 'Por debajo del 50% de vida, 35% de mitigar impactos entrantes y el escudo regenera un 30% más rápido.',
    },
    weaponLv5Desc: 'Forja Nv.5 (3 ✦): Mazo de Basalto libera una onda sísmica frontal con aturdimiento extra.',
    ascension: {
      title: 'Titán Sísmico',
      desc: 'Forma Suprema: Armadura sísmica dorada, +2 Vida, +2 Escudo, +35 Maná, +6% Crít y Salto meteórico dorado.',
      hpBonus: 2,
      shieldBonus: 2,
      manaBonus: 35,
      speedBonus: 0.4,
      critBonus: 0.06,
      abilityDmgMult: 1.24,
      abilityRadiusBonus: 0.7,
      abilityCdDelta: -0.6,
      abilityStunBonus: 0.4,
    },
  },

  seleneira: {
    id: 'seleneira',
    name: 'SELENEIRA',
    role: 'Tiradora Astral',
    icon: '🏹',
    accentColor: '#b78cff',
    primaryHex: 0xb185f2,
    secondaryHex: 0x334052,
    trimHex: 0x6ae8cf,
    auraHex: 0xb78cff,
    levels: [
      { hp: 4, shield: 4, mana: 150, speed: 7.5, critBonus: 0.12, abilityDmg: 85, abilityWidth: 1.1, abilityCd: 7.5 },
      { hp: 4, shield: 5, mana: 165, speed: 7.7, critBonus: 0.15, abilityDmg: 96, abilityWidth: 1.15, abilityCd: 7.2 },
      { hp: 5, shield: 5, mana: 180, speed: 7.9, critBonus: 0.18, abilityDmg: 108, abilityWidth: 1.2, abilityCd: 6.8 },
      { hp: 5, shield: 6, mana: 195, speed: 8.0, critBonus: 0.20, abilityDmg: 145, abilityWidth: 1.75, abilityCd: 5.8 }, // Lv4 Ability Upgrade!
      { hp: 6, shield: 6, mana: 215, speed: 8.2, critBonus: 0.24, abilityDmg: 160, abilityWidth: 1.85, abilityCd: 5.5 },
    ],
    ability: {
      name: 'Haz Astral Perforante',
      icon: '✦',
      manaCost: 40,
      desc: 'Dispara un haz luminoso que atraviesa a todos los enemigos en línea recta.',
      lv4Desc: 'Nv.4: Haz más ancho, +35% daño, crítico garantizado al primer objetivo y recarga de 5.8s.',
    },
    passive: {
      name: 'Ojo Estelar',
      desc: 'Sus proyectiles ganan hasta +45% daño según distancia recorrida y revela enemigos ocultos en cobertura.',
    },
    weaponLv5Desc: 'Forja Nv.5 (2 ✦): Arco de Luz Astral perfora enemigos y lanza 2 esquirlas estelares extra.',
    ascension: {
      title: 'Emperatriz Astral',
      desc: 'Forma Suprema: Halo lunar dorado, +1 Vida, +2 Escudo, +45 Maná, +8% Crít y Haz Astral triple.',
      hpBonus: 1,
      shieldBonus: 2,
      manaBonus: 45,
      speedBonus: 0.5,
      critBonus: 0.08,
      abilityDmgMult: 1.25,
      abilityWidthBonus: 0.45,
      abilityCdDelta: -0.6,
    },
  },

  vulkanox: {
    id: 'vulkanox',
    name: 'VULKANOX',
    role: 'Artillero de Brasas',
    icon: '🌋',
    accentColor: '#f04e42',
    primaryHex: 0xe34539,
    secondaryHex: 0x2f2833,
    trimHex: 0xffa630,
    auraHex: 0xff5a36,
    levels: [
      { hp: 5, shield: 5, mana: 150, speed: 6.9, critBonus: 0.06, abilityDmg: 95, abilityRadius: 4.2, abilityCd: 9.0 },
      { hp: 6, shield: 5, mana: 165, speed: 7.0, critBonus: 0.08, abilityDmg: 108, abilityRadius: 4.5, abilityCd: 8.6 },
      { hp: 6, shield: 6, mana: 180, speed: 7.2, critBonus: 0.10, abilityDmg: 122, abilityRadius: 4.8, abilityCd: 8.2 },
      { hp: 6, shield: 7, mana: 195, speed: 7.3, critBonus: 0.12, abilityDmg: 158, abilityRadius: 5.8, abilityCd: 6.8 }, // Lv4 Ability Upgrade!
      { hp: 7, shield: 7, mana: 215, speed: 7.5, critBonus: 0.15, abilityDmg: 175, abilityRadius: 6.1, abilityCd: 6.5 },
    ],
    ability: {
      name: 'Megabomba Ígnea',
      icon: '💣',
      manaCost: 45,
      desc: 'Lanza una enorme bomba meteórica que destruye coberturas y arrasa en gran área.',
      lv4Desc: 'Nv.4: Explosión masiva (radio 5.8), caldera ardiente prolongada y recarga de 6.8s.',
    },
    passive: {
      name: 'Suelo Ardiente',
      desc: 'Todas sus explosiones dejan brasas incandescentes en el suelo que queman a los enemigos.',
    },
    weaponLv5Desc: 'Forja Nv.5 (4 ✦): Lanzabrasas aumenta su explosión y se fragmenta en 3 minibombas ardientes.',
    ascension: {
      title: 'Señor del Cataclismo',
      desc: 'Forma Suprema: Corona de magma y oro, +2 Vida, +2 Escudo, +45 Maná, +7% Crít y meteoros solares.',
      hpBonus: 2,
      shieldBonus: 2,
      manaBonus: 45,
      speedBonus: 0.4,
      critBonus: 0.07,
      abilityDmgMult: 1.25,
      abilityRadiusBonus: 0.8,
      abilityCdDelta: -0.7,
    },
  },

  zephyrion: {
    id: 'zephyrion',
    name: 'ZEPHYRION',
    role: 'Cuchilla Veloz',
    icon: '🌪',
    accentColor: '#a6e843',
    primaryHex: 0xa6e545,
    secondaryHex: 0x263547,
    trimHex: 0x68f0c2,
    auraHex: 0x8ef25c,
    levels: [
      { hp: 4, shield: 4, mana: 140, speed: 8.5, critBonus: 0.11, abilityDmg: 58, abilityDist: 6.4, abilityCd: 6.0, refundRatio: 0.5 },
      { hp: 4, shield: 5, mana: 155, speed: 8.7, critBonus: 0.14, abilityDmg: 66, abilityDist: 6.8, abilityCd: 5.7, refundRatio: 0.55 },
      { hp: 5, shield: 5, mana: 170, speed: 9.0, critBonus: 0.17, abilityDmg: 75, abilityDist: 7.2, abilityCd: 5.4, refundRatio: 0.6 },
      { hp: 5, shield: 6, mana: 185, speed: 9.2, critBonus: 0.20, abilityDmg: 96, abilityDist: 8.2, abilityCd: 4.5, refundRatio: 0.75 }, // Lv4 Ability Upgrade!
      { hp: 6, shield: 6, mana: 205, speed: 9.5, critBonus: 0.23, abilityDmg: 108, abilityDist: 8.6, abilityCd: 4.2, refundRatio: 0.8 },
    ],
    ability: {
      name: 'Embestida de Viento',
      icon: '⚡',
      manaCost: 30,
      desc: 'Dash invulnerable que atraviesa enemigos cortándolos; eliminar objetivos devuelve recarga.',
      lv4Desc: 'Nv.4: Mayor alcance, estela ciclónica, devuelve 75% recarga al matar y restaura +1 Escudo.',
    },
    passive: {
      name: 'Brisa Fugaz',
      desc: 'Gana +28% velocidad al cruzar arbustos/coberturas o durante 2s tras usar Embestida.',
    },
    weaponLv5Desc: 'Forja Nv.5 (2 ✦): Dagas de Viento disparan cortes ciclónicos a distancia con velocidad y crítico extra.',
    ascension: {
      title: 'Avatar de la Tormenta',
      desc: 'Forma Suprema: Alas de tormenta doradas, +1 Vida, +2 Escudo, +40 Maná, +0.7 Vel y embestida eléctrica.',
      hpBonus: 1,
      shieldBonus: 2,
      manaBonus: 40,
      speedBonus: 0.7,
      critBonus: 0.08,
      abilityDmgMult: 1.26,
      abilityDistBonus: 1.2,
      abilityCdDelta: -0.5,
    },
  },

  sylvana: {
    id: 'sylvana',
    name: 'SYLVANA',
    role: 'Guardiana del Bosque',
    icon: '🌿',
    accentColor: '#f28eb8',
    primaryHex: 0xf08ab5,
    secondaryHex: 0x4ea864,
    trimHex: 0xbef29c,
    auraHex: 0x7ae582,
    levels: [
      { hp: 5, shield: 4, mana: 190, speed: 7.1, critBonus: 0.06, treeDuration: 6.0, treeRadius: 4.0, abilityCd: 11.0, treePulseInterval: 1.6 },
      { hp: 5, shield: 5, mana: 210, speed: 7.2, critBonus: 0.08, treeDuration: 6.5, treeRadius: 4.3, abilityCd: 10.5, treePulseInterval: 1.5 },
      { hp: 6, shield: 5, mana: 230, speed: 7.4, critBonus: 0.10, treeDuration: 7.0, treeRadius: 4.6, abilityCd: 10.0, treePulseInterval: 1.4 },
      { hp: 6, shield: 6, mana: 250, speed: 7.5, critBonus: 0.12, treeDuration: 8.5, treeRadius: 5.5, abilityCd: 8.2, treePulseInterval: 1.15 }, // Lv4 Ability Upgrade!
      { hp: 7, shield: 6, mana: 280, speed: 7.7, critBonus: 0.14, treeDuration: 9.0, treeRadius: 5.8, abilityCd: 7.8, treePulseInterval: 1.1 },
    ],
    ability: {
      name: 'Árbol Sagrado',
      icon: '🌳',
      manaCost: 45,
      desc: 'Invoca un árbol luminoso que cura hits de vida y escudo en área y frena a enemigos.',
      lv4Desc: 'Nv.4: Dura 8.5s, área mayor, curación más rápida y lanza esporas guiadas contra enemigos.',
    },
    passive: {
      name: 'Savia Vital',
      desc: 'Pulso periódico cada 9s que restaura +1 de Escudo (y +1 de Vida cada 3 pulsos si está herida).',
    },
    weaponLv5Desc: 'Forja Nv.5 (2 ✦): Vara de Esporas rebota hasta 3 veces y regenera Escudo cada 5 impactos.',
    ascension: {
      title: 'Diosa del Árbol Eterno',
      desc: 'Forma Suprema: Corona de loto dorada, +2 Vida, +2 Escudo, +55 Maná y Árbol Eterno de flor dorada.',
      hpBonus: 2,
      shieldBonus: 2,
      manaBonus: 55,
      speedBonus: 0.4,
      critBonus: 0.06,
      treeDurationBonus: 2.0,
      treeRadiusBonus: 1.0,
      abilityCdDelta: -1.0,
      treePulseDelta: -0.15,
    },
  },

  aetherion: {
    id: 'aetherion',
    name: 'AETHERION',
    role: 'Señor del Trueno',
    icon: '⚡',
    accentColor: '#38c9ff',
    primaryHex: 0x38c9ff,
    secondaryHex: 0x203654,
    trimHex: 0xffe066,
    auraHex: 0x52d6ff,
    levels: [
      { hp: 5, shield: 5, mana: 165, speed: 7.2, critBonus: 0.08, abilityDmg: 72, abilityChains: 4, abilityChainRadius: 7.2, abilityStun: 0.7, abilityCd: 7.5 },
      { hp: 5, shield: 6, mana: 180, speed: 7.4, critBonus: 0.10, abilityDmg: 84, abilityChains: 5, abilityChainRadius: 7.6, abilityStun: 0.8, abilityCd: 7.1 },
      { hp: 6, shield: 6, mana: 195, speed: 7.6, critBonus: 0.12, abilityDmg: 96, abilityChains: 5, abilityChainRadius: 8.0, abilityStun: 0.9, abilityCd: 6.7 },
      { hp: 6, shield: 7, mana: 215, speed: 7.8, critBonus: 0.15, abilityDmg: 126, abilityChains: 7, abilityChainRadius: 9.0, abilityStun: 1.3, abilityCd: 5.7 }, // Lv4 Ability Upgrade!
      { hp: 7, shield: 7, mana: 235, speed: 8.0, critBonus: 0.18, abilityDmg: 140, abilityChains: 8, abilityChainRadius: 9.4, abilityStun: 1.4, abilityCd: 5.4 },
    ],
    ability: {
      name: 'Rayo Encadenado',
      icon: '⚡',
      manaCost: 38,
      desc: 'Lanza un rayo de alto voltaje que salta y se encadena entre múltiples enemigos aturdiéndolos.',
      lv4Desc: 'Nv.4: Encadena hasta 7 enemigos, mayor alcance de salto, aturdimiento de 1.3s y recarga de 5.7s.',
    },
    passive: {
      name: 'Carga Estática',
      desc: 'Cada 4 impactos eléctricos desata una sobrecarga en área (aturde 0.6s) y otorga +15% cadencia durante 3.5s.',
    },
    weaponLv5Desc: 'Forja Nv.5 (3 ✦): Orbe del Trueno amplía el área del rayo celestial y dispersa arcos hacia los enemigos más cercanos.',
    ascension: {
      title: 'Rey de la Tempestad',
      desc: 'Forma Suprema: Halo y alas de trueno doradas, +2 Vida, +2 Escudo, +50 Maná, +8% Crít y rayos celestiales dorados.',
      hpBonus: 2,
      shieldBonus: 2,
      manaBonus: 50,
      speedBonus: 0.5,
      critBonus: 0.08,
      abilityDmgMult: 1.25,
      abilityChainsBonus: 2,
      abilityChainRadiusBonus: 1.2,
      abilityStunBonus: 0.35,
      abilityCdDelta: -0.6,
    },
  },
  nyxario: {
    id: 'nyxario',
    name: 'NYXARIO',
    role: 'Tejedor de Sombras',
    icon: '🌘',
    accentColor: '#2ce8c2',
    primaryHex: 0x3b2d6b,
    secondaryHex: 0x1e2640,
    trimHex: 0x2ce8c2,
    auraHex: 0x2ce8c2,
    levels: [
      { hp: 4, shield: 4, mana: 175, speed: 7.4, critBonus: 0.08, cloneCount: 1, cloneHp: 3, cloneDuration: 11.0, cloneDmgMult: 0.5, abilityCd: 9.0 },
      { hp: 4, shield: 4, mana: 190, speed: 7.5, critBonus: 0.10, cloneCount: 1, cloneHp: 3, cloneDuration: 11.5, cloneDmgMult: 0.5, abilityCd: 8.7 },
      { hp: 5, shield: 4, mana: 205, speed: 7.7, critBonus: 0.12, cloneCount: 1, cloneHp: 3, cloneDuration: 12.0, cloneDmgMult: 0.5, abilityCd: 8.4 },
      { hp: 5, shield: 5, mana: 225, speed: 7.8, critBonus: 0.14, cloneCount: 2, cloneHp: 4, cloneDuration: 13.0, cloneDmgMult: 0.75, abilityCd: 7.5 }, // Lv4 Ability Upgrade!
      { hp: 6, shield: 5, mana: 245, speed: 8.0, critBonus: 0.17, cloneCount: 2, cloneHp: 4, cloneDuration: 13.5, cloneDmgMult: 0.75, abilityCd: 7.1 },
    ],
    ability: {
      name: 'Reflejo Umbrío',
      icon: '👥',
      manaCost: 42,
      desc: 'Invoca un clon de sombra autónomo con vida reducida que copia tu arma activa al 50% de daño (0 Maná) y te sigue entre salas del mismo piso.',
      lv4Desc: 'Nv.4: Invoca 2 clones (1 por cada arma equipada) con 4 ♥, 13.0s y 75% de daño sin gastar Maná; recarga de 7.5s.',
    },
    passive: {
      name: 'Eco del Velo',
      desc: 'Con clones activos ganas +12% velocidad y +10% cadencia. Al morir o expirar, cada clon detona en pulso umbrío y restaura +12 ✦ de Maná.',
    },
    weaponLv5Desc: 'Forja Nv.5 (3 ✦): Grimorio del Eclipse +★ dispara 5 esquirlas perforantes que aplican Marca Umbría (+20% daño de tus clones durante 4.5s).',
    ascension: {
      title: 'Soberano del Eclipse',
      desc: 'Forma Suprema: Corona del Eclipse dorada, +1 Vida, +2 Escudo, +45 Maná, +7% Crít y 2 clones dorados con 5 ♥ y 15.0s (75% daño, 0 Maná).',
      abilitySummary: '👑 Forma Suprema: 2 clones dorados (1 por arma) con 5 ♥, 15.0s, 75% de daño sin gastar Maná y recarga de 6.4s.',
      hpBonus: 1,
      shieldBonus: 2,
      manaBonus: 45,
      speedBonus: 0.4,
      critBonus: 0.07,
      cloneHpBonus: 1,
      cloneDurationBonus: 1.5,
      abilityCdDelta: -0.7,
    },
  },

  alchemion: {
    id: 'alchemion',
    name: 'ALCHEMION',
    role: 'Alquimista Rúnico',
    icon: '⚗️',
    accentColor: '#2bbf9f',
    primaryHex: 0x26b394,
    secondaryHex: 0x283645,
    trimHex: 0xe8b648,
    auraHex: 0x3ef0be,
    levels: [
      { hp: 5, shield: 4, mana: 170, speed: 7.3, critBonus: 0.07, runeCount: 1, runeLife: 5.5, runeDmgMult: 1.0, catalystBoost: 1.0, abilityCd: 8.2 },
      { hp: 5, shield: 5, mana: 185, speed: 7.5, critBonus: 0.09, runeCount: 1, runeLife: 5.5, runeDmgMult: 1.12, catalystBoost: 1.0, abilityCd: 7.9 },
      { hp: 6, shield: 5, mana: 200, speed: 7.7, critBonus: 0.11, runeCount: 1, runeLife: 5.8, runeDmgMult: 1.24, catalystBoost: 1.0, abilityCd: 7.5 },
      { hp: 6, shield: 6, mana: 220, speed: 7.8, critBonus: 0.13, runeCount: 2, runeLife: 6.0, runeDmgMult: 1.32, catalystBoost: 1.35, abilityCd: 6.5 }, // Lv4 Ability Upgrade!
      { hp: 7, shield: 6, mana: 240, speed: 8.0, critBonus: 0.15, runeCount: 2, runeLife: 6.2, runeDmgMult: 1.42, catalystBoost: 1.35, abilityCd: 6.2 },
    ],
    ability: {
      name: 'Runa Forjada',
      icon: '⚗️',
      manaCost: 38,
      desc: 'Mantén oprimida la habilidad para apuntar dónde caerán las Runas (suelta para lanzar). Arroja por los aires una Runa Inestable Alquímica aleatoria (🔥/❄️/☠️/⚡) que se planta al caer y es inmune para ti; dispárale para detonarla al instante (o estalla sola tras 5.5s).',
      lv4Desc: 'Nv.4: Muestra una 2ª runa aleatoria en el otro hombro y arroja ambas Runas simultáneamente; detonarlas con tus ataques amplifica +35% su daño y radio (recarga 6.5s).',
    },
    passive: {
      name: 'Catalizador Rúnico',
      desc: 'Eres inmune a tus propias Runas Forjadas (las salvajes sí te afectan). Enemigos con 2+ estados sufren +25% daño; cualquier Runa Inestable detonada te otorga +15 ✦ Maná y +18% velocidad (2.5s).',
    },
    weaponLv5Desc: 'Forja Nv.5 (3 ✦): Crisol Filosofal +★ cambia a un disparo doble recto (1 frasco de cada elemento en tus hombros) y al combinar 2 estados distintos detona Chispa de Transmutación (+45% daño extra y -0.4s recarga).',
    ascension: {
      title: 'Gran Arquimago del Crisol',
      desc: 'Forma Suprema: Corona de Piedra Filosofal con 4 cristales elementales, +1 Vida, +2 Escudo, +50 Maná, +7% Crít, arroja 2 Runas Supremas Sobrecargadas con Reacción en Cadena y +1 Escudo al matar con una runa.',
      abilitySummary: '👑 Forma Suprema: Arroja 2 Runas Supremas Sobrecargadas (8 pinchos de hielo / zonas ampliadas), +35% al detonarlas tú, Reacción en Cadena y +1 Escudo al matar.',
      hpBonus: 1,
      shieldBonus: 2,
      manaBonus: 50,
      speedBonus: 0.4,
      critBonus: 0.07,
      runeDmgMult: 1.2,
      abilityCdDelta: -0.6,
    },
  },

  hefaestion: {
    id: 'hefaestion',
    name: 'HEFAESTION',
    role: 'Maestro de Autómatas',
    icon: '⚙️',
    accentColor: '#e88b3a',
    primaryHex: 0xd97a2b,
    secondaryHex: 0x3b4858,
    trimHex: 0xf4c44e,
    auraHex: 0x45e8ff,
    levels: [
      { hp: 5, shield: 5, mana: 170, speed: 7.2, critBonus: 0.06, turretCount: 1, turretHp: 5, turretLife: 13.0, turretDmg: 18, turretFireRate: 2.3, turretRange: 11.5, turretHasRockets: false, turretRocketDmg: 0, turretRocketCd: 3.0, abilityCd: 9.0 },
      { hp: 5, shield: 6, mana: 185, speed: 7.4, critBonus: 0.08, turretCount: 1, turretHp: 6, turretLife: 14.0, turretDmg: 21, turretFireRate: 2.5, turretRange: 12.0, turretHasRockets: false, turretRocketDmg: 0, turretRocketCd: 3.0, abilityCd: 8.5 },
      { hp: 6, shield: 6, mana: 200, speed: 7.6, critBonus: 0.10, turretCount: 1, turretHp: 7, turretLife: 15.0, turretDmg: 24, turretFireRate: 2.7, turretRange: 12.5, turretHasRockets: false, turretRocketDmg: 0, turretRocketCd: 3.0, abilityCd: 8.0 },
      { hp: 6, shield: 7, mana: 220, speed: 7.7, critBonus: 0.12, turretCount: 1, turretHp: 8, turretLife: 16.5, turretDmg: 28, turretFireRate: 2.95, turretRange: 13.5, turretHasRockets: true, turretRocketDmg: 42, turretRocketCd: 2.8, abilityCd: 7.2 }, // Lv4 Ability Upgrade!
      { hp: 7, shield: 7, mana: 240, speed: 7.9, critBonus: 0.14, turretCount: 1, turretHp: 9, turretLife: 17.5, turretDmg: 32, turretFireRate: 3.15, turretRange: 14.0, turretHasRockets: true, turretRocketDmg: 48, turretRocketCd: 2.6, abilityCd: 6.8 },
    ],
    ability: {
      name: 'Torreta Celestial',
      icon: '⚙️',
      manaCost: 35,
      desc: 'Mantén oprimida para elegir dónde desplegar una Torreta Celestial autónoma (dispara plasma e intercepta balas). Dispárale con tu arma inicial para repararla y sobrecargarla.',
      lv4Desc: 'Nv.4: Suma Mini-Cohetes explosivos cada 2.8s, alcance 13.5m, +1 HP y recarga 7.2s.',
    },
    passive: {
      name: 'Sobremarcha Mecánica',
      desc: 'Con al menos 1 Torreta activa: +15% cadencia y Escudo 35% más rápido.',
    },
    weaponLv5Desc: 'Forja Nv.5 (3 ✦): Forjadora Automática +★ dispara 3 pernos perforantes; al golpear tus Torretas las repara (+2 HP), extiende duración y activa Sobremarcha (+50% cadencia).',
    ascension: {
      title: 'Arquitecto del Olimpo',
      desc: 'Forma Suprema: Exotraje dorado con astrolabio giratorio, +1 Vida, +2 Escudo, +50 Maná, +6% Crít, hasta 2 Torretas de Plasma Dorado perforantes que explotan (3.6m) al destruirse o expirar.',
      abilitySummary: '👑 Forma Suprema: Hasta 2 Torretas de Plasma Dorado (perforantes + mini-cohetes) con explosión de plasma (3.6m) al destruirse o expirar.',
      hpBonus: 1,
      shieldBonus: 2,
      manaBonus: 50,
      speedBonus: 0.35,
      critBonus: 0.06,
      turretCountBonus: 1,
      turretHpBonus: 2,
      turretLifeBonus: 2.5,
      turretDmgMult: 1.22,
      turretRocketDmgMult: 1.25,
      abilityCdDelta: -1.4,
    },
  },

  petalia: {
    id: 'petalia',
    name: 'PETALIA',
    role: 'Arquera de los Pétalos',
    icon: '🌸',
    accentColor: '#e83f55',
    primaryHex: 0xca345f,
    secondaryHex: 0xe88092,
    trimHex: 0xf6c26c,
    auraHex: 0xf07898,
    levels: [
      { hp: 5, shield: 5, mana: 175, speed: 7.5, critBonus: 0.08, abilityDmg: 54, seekerCount: 2, seekerDmg: 30, zoneDuration: 4.0, zoneRadius: 2.6, zoneTickDmg: 12, slowDuration: 2.6, abilityCd: 8.2 },
      { hp: 5, shield: 6, mana: 190, speed: 7.7, critBonus: 0.10, abilityDmg: 62, seekerCount: 2, seekerDmg: 35, zoneDuration: 4.3, zoneRadius: 2.8, zoneTickDmg: 14, slowDuration: 2.8, abilityCd: 7.7 },
      { hp: 6, shield: 6, mana: 205, speed: 7.9, critBonus: 0.12, abilityDmg: 70, seekerCount: 2, seekerDmg: 40, zoneDuration: 4.6, zoneRadius: 3.0, zoneTickDmg: 17, slowDuration: 3.0, abilityCd: 7.2 },
      { hp: 6, shield: 7, mana: 225, speed: 8.1, critBonus: 0.14, abilityDmg: 82, seekerCount: 3, seekerDmg: 48, zoneDuration: 5.2, zoneRadius: 3.3, zoneTickDmg: 21, slowDuration: 3.4, abilityCd: 6.4 }, // Lv4 Ability Upgrade!
      { hp: 7, shield: 7, mana: 245, speed: 8.3, critBonus: 0.16, abilityDmg: 94, seekerCount: 3, seekerDmg: 56, zoneDuration: 5.6, zoneRadius: 3.5, zoneTickDmg: 25, slowDuration: 3.7, abilityCd: 6.0 },
    ],
    ability: {
      name: 'Flecha de Floración',
      icon: '🌸',
      manaCost: 34,
      desc: 'Mantén pulsado para elegir dónde disparar la gran flecha mágica. Al impactar libera 2 flechas secundarias perseguidoras, ralentiza a los enemigos y florece un jardín mágico que daña durante 4s.',
      lv4Desc: 'Nv.4: Libera 3 flechas perseguidoras, amplía el jardín floral (3.3m · 5.2s) con mayor daño y recarga 6.4s.',
    },
    passive: {
      name: 'Brisa de Pétalos',
      desc: 'Los disparos cargados de Arco y los impactos de habilidad otorgan +18% velocidad y +10% Crítico durante 2.4s.',
    },
    weaponLv5Desc: 'Forja Nv.5 (3 ✦): Arco Flor Celestial +★ carga más rápido, perfora enemigos y al soltar cargado dispara 1 gran flecha solar + 2 flechas secundarias perseguidoras que florecen al impactar.',
    ascension: {
      title: 'Emperatriz de la Flor Celestial',
      desc: 'Forma Suprema: Armadura real de pétalos con cuernos dorados y halo rosado-dorado, +1 Vida, +2 Escudo, +50 Maná, +7% Crít, libera +4 flechas perseguidoras extra (8 total) y jardín floral ampliado con flores doradas que restaura +10 ✦ Maná.',
      abilitySummary: '👑 Forma Suprema: Mantén para apuntar la flecha floral que libera 8 flechas perseguidoras + jardín mágico ampliado con flores y destellos dorados (4.2m · 6.5s) y +10 ✦ Maná.',
      hpBonus: 1,
      shieldBonus: 2,
      manaBonus: 50,
      speedBonus: 0.4,
      critBonus: 0.07,
      abilityDmgMult: 1.24,
      seekerCountBonus: 5,
      zoneRadiusBonus: 0.7,
      zoneDurationBonus: 0.9,
      abilityCdDelta: -1.1,
    },
  },
};

export const GOD_IDS = [
  'aurelius',
  'kronar',
  'seleneira',
  'vulkanox',
  'zephyrion',
  'sylvana',
  'aetherion',
  'nyxario',
  'alchemion',
  'hefaestion',
  'petalia',
];

export function getGodStatsAtLevel(godId, level = 1, ascended = false) {
  const god = GODS_DATA[godId] || GODS_DATA.aurelius;
  const idx = Math.max(0, Math.min(4, level - 1));
  const baseStats = { ...god.levels[idx] };

  if (ascended && god.ascension) {
    const asc = god.ascension;
    baseStats.hp += asc.hpBonus || 0;
    baseStats.shield += asc.shieldBonus || 0;
    baseStats.mana += asc.manaBonus || 0;
    baseStats.speed = Number((baseStats.speed + (asc.speedBonus || 0)).toFixed(2));
    baseStats.critBonus = Number((baseStats.critBonus + (asc.critBonus || 0)).toFixed(3));
    if (baseStats.dualDuration !== undefined && asc.dualDurationBonus) {
      baseStats.dualDuration = Number((baseStats.dualDuration + asc.dualDurationBonus).toFixed(2));
    }
    if (baseStats.abilityDmg !== undefined && asc.abilityDmgMult) {
      baseStats.abilityDmg = Math.round(baseStats.abilityDmg * asc.abilityDmgMult);
    }
    if (baseStats.seekerDmg !== undefined && asc.abilityDmgMult) {
      baseStats.seekerDmg = Math.round(baseStats.seekerDmg * asc.abilityDmgMult);
    }
    if (baseStats.seekerCount !== undefined && asc.seekerCountBonus) {
      baseStats.seekerCount += asc.seekerCountBonus;
    }
    if (baseStats.zoneRadius !== undefined && asc.zoneRadiusBonus) {
      baseStats.zoneRadius = Number((baseStats.zoneRadius + asc.zoneRadiusBonus).toFixed(2));
    }
    if (baseStats.zoneDuration !== undefined && asc.zoneDurationBonus) {
      baseStats.zoneDuration = Number((baseStats.zoneDuration + asc.zoneDurationBonus).toFixed(2));
    }
    if (baseStats.zoneTickDmg !== undefined && asc.abilityDmgMult) {
      baseStats.zoneTickDmg = Math.round(baseStats.zoneTickDmg * asc.abilityDmgMult);
    }
    if (baseStats.runeDmgMult !== undefined && asc.runeDmgMult) {
      baseStats.runeDmgMult = Number((baseStats.runeDmgMult * asc.runeDmgMult).toFixed(2));
    }
    if (baseStats.turretCount !== undefined && asc.turretCountBonus) {
      baseStats.turretCount += asc.turretCountBonus;
    }
    if (baseStats.turretHp !== undefined && asc.turretHpBonus) {
      baseStats.turretHp += asc.turretHpBonus;
    }
    if (baseStats.turretLife !== undefined && asc.turretLifeBonus) {
      baseStats.turretLife = Number((baseStats.turretLife + asc.turretLifeBonus).toFixed(2));
    }
    if (baseStats.turretDmg !== undefined && asc.turretDmgMult) {
      baseStats.turretDmg = Math.round(baseStats.turretDmg * asc.turretDmgMult);
    }
    if (baseStats.turretRocketDmg !== undefined && asc.turretRocketDmgMult) {
      baseStats.turretRocketDmg = Math.round(baseStats.turretRocketDmg * asc.turretRocketDmgMult);
    }
    if (baseStats.abilityRadius !== undefined && asc.abilityRadiusBonus) {
      baseStats.abilityRadius = Number((baseStats.abilityRadius + asc.abilityRadiusBonus).toFixed(2));
    }
    if (baseStats.abilityWidth !== undefined && asc.abilityWidthBonus) {
      baseStats.abilityWidth = Number((baseStats.abilityWidth + asc.abilityWidthBonus).toFixed(2));
    }
    if (baseStats.abilityDist !== undefined && asc.abilityDistBonus) {
      baseStats.abilityDist = Number((baseStats.abilityDist + asc.abilityDistBonus).toFixed(2));
    }
    if (baseStats.abilityStun !== undefined && asc.abilityStunBonus) {
      baseStats.abilityStun = Number((baseStats.abilityStun + asc.abilityStunBonus).toFixed(2));
    }
    if (baseStats.abilityChains !== undefined && asc.abilityChainsBonus) {
      baseStats.abilityChains += asc.abilityChainsBonus;
    }
    if (baseStats.abilityChainRadius !== undefined && asc.abilityChainRadiusBonus) {
      baseStats.abilityChainRadius = Number((baseStats.abilityChainRadius + asc.abilityChainRadiusBonus).toFixed(2));
    }
    if (baseStats.treeDuration !== undefined && asc.treeDurationBonus) {
      baseStats.treeDuration = Number((baseStats.treeDuration + asc.treeDurationBonus).toFixed(2));
    }
    if (baseStats.treeRadius !== undefined && asc.treeRadiusBonus) {
      baseStats.treeRadius = Number((baseStats.treeRadius + asc.treeRadiusBonus).toFixed(2));
    }
    if (baseStats.treePulseInterval !== undefined && asc.treePulseDelta) {
      baseStats.treePulseInterval = Math.max(0.75, Number((baseStats.treePulseInterval + asc.treePulseDelta).toFixed(2)));
    }
    if (baseStats.cloneHp !== undefined && asc.cloneHpBonus) {
      baseStats.cloneHp += asc.cloneHpBonus;
    }
    if (baseStats.cloneDuration !== undefined && asc.cloneDurationBonus) {
      baseStats.cloneDuration = Number((baseStats.cloneDuration + asc.cloneDurationBonus).toFixed(2));
    }
    if (baseStats.abilityCd !== undefined && asc.abilityCdDelta) {
      baseStats.abilityCd = Math.max(2.5, Number((baseStats.abilityCd + asc.abilityCdDelta).toFixed(2)));
    }
  }

  return {
    ...god,
    role: ascended && god.ascension ? `${god.ascension.title} ★` : god.role,
    level,
    ascended: Boolean(ascended),
    stats: baseStats,
    abilityUpgraded: level >= 4,
  };
}
