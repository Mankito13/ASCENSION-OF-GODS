// Definitions & 5-Level Progression Curves for all 5 Original Playable Gods

export const GODS_DATA = {
  kronar: {
    id: 'kronar',
    name: 'KRONAR',
    role: 'Vanguardia de Piedra',
    icon: '🪨',
    accentColor: '#ff9f1c',
    primaryHex: 0xd9822b,
    secondaryHex: 0x5c677d,
    trimHex: 0xffd15c,
    auraHex: 0xffae2b,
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
    weaponLv5Desc: 'Forja Nv.5: Mazo de Basalto libera una onda sísmica frontal con aturdimiento extra.',
  },

  seleneira: {
    id: 'seleneira',
    name: 'SELENEIRA',
    role: 'Tiradora Astral',
    icon: '🏹',
    accentColor: '#4cc9f0',
    primaryHex: 0x3a86ff,
    secondaryHex: 0xd8f3ff,
    trimHex: 0x62efff,
    auraHex: 0x4ae3ff,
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
    weaponLv5Desc: 'Forja Nv.5: Arco de Luz Astral perfora enemigos y lanza 2 esquirlas estelares extra.',
  },

  vulkanox: {
    id: 'vulkanox',
    name: 'VULKANOX',
    role: 'Artillero de Brasas',
    icon: '🌋',
    accentColor: '#ff5a1f',
    primaryHex: 0xd9381e,
    secondaryHex: 0x3b2c35,
    trimHex: 0xffbe0b,
    auraHex: 0xff6b2b,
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
    weaponLv5Desc: 'Forja Nv.5: Lanzabrasas aumenta su explosión y se fragmenta en 3 minibombas ardientes.',
  },

  zephyrion: {
    id: 'zephyrion',
    name: 'ZEPHYRION',
    role: 'Cuchilla Veloz',
    icon: '🌪',
    accentColor: '#42f59b',
    primaryHex: 0x16c172,
    secondaryHex: 0x1e2f4d,
    trimHex: 0x80ffdb,
    auraHex: 0x42f59b,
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
    weaponLv5Desc: 'Forja Nv.5: Dagas de Viento disparan cortes ciclónicos a distancia con velocidad y crítico extra.',
  },

  sylvana: {
    id: 'sylvana',
    name: 'SYLVANA',
    role: 'Guardiana del Bosque',
    icon: '🌿',
    accentColor: '#7ae582',
    primaryHex: 0x38b000,
    secondaryHex: 0xf4a261,
    trimHex: 0xcaffbf,
    auraHex: 0x70e000,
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
    weaponLv5Desc: 'Forja Nv.5: Vara de Esporas rebota hasta 3 veces y regenera Escudo cada 5 impactos.',
  },
};

export const GOD_IDS = ['kronar', 'seleneira', 'vulkanox', 'zephyrion', 'sylvana'];

export function getGodStatsAtLevel(godId, level = 1) {
  const god = GODS_DATA[godId] || GODS_DATA.kronar;
  const idx = Math.max(0, Math.min(4, level - 1));
  return {
    ...god,
    level,
    stats: god.levels[idx],
    abilityUpgraded: level >= 4,
  };
}
