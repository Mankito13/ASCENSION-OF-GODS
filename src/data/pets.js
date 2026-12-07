// Pure data definitions for the 4 Mythic Companion Pets, 5-level upgrade curves,
// unique resting forms, and Lv.5 Mystical Sacred Tree awakening abilities.

export const PET_UNLOCK_COST = 1000;
export const PET_MAX_LEVEL = 5;
export const PET_UPGRADE_COSTS = {
  2: 120,
  3: 220,
  4: 360,
  5: 520,
};
export const PET_TREE_AWAKEN_COST = 600;

export const PET_IDS = ['pyrophoenix', 'aureowl', 'chelonio', 'cerberito'];

export const PETS_DATA = {
  pyrophoenix: {
    id: 'pyrophoenix',
    name: 'PIROFÉNIX',
    title: 'Polluelo de Brasas',
    icon: '🔥',
    role: 'Ofensiva Ligera · Fuego',
    element: 'fire',
    color: '#ff7b29',
    hex: 0xff7b29,
    boltHex: 0xff9f1c,
    flying: true,
    restIcon: '🥚',
    restFormName: 'Huevo de Brasas',
    restFormDesc: 'Al quedarse sin vida se encoge en un Huevo de Brasas incandescente hasta la siguiente sala.',
    attackName: 'Brasa Guiada',
    attackDesc: 'Lanza una bola de brasas explosiva al enemigo más cercano en área corta.',
    lv4Desc: 'Nv.4+: La explosión aplica 🔥 Quemadura (2.0s) y crece el radio.',
    passiveSummary: 'Remata enemigos a distancia con explosiones ígneas cada pocos segundos.',
    treeAbilityName: 'Eclosión Fénix',
    treeAbilityDesc:
      'Al entrar en modo descanso como Huevo de Brasas, explota en 4.2m infligiendo 58 de daño, empuje y 🔥 Quemadura (3.5s) a los enemigos cercanos.',
    quote: '«Un destello de ceniza y fuego que nunca se extingue del todo.»',
    levels: {
      hp: [3, 3, 4, 4, 5],
      damage: [12, 15, 18, 21, 25],
      cooldown: [5.5, 5.1, 4.7, 4.3, 3.8],
      range: [11.5, 12.0, 12.5, 13.0, 13.5],
      blastRadius: [1.5, 1.65, 1.8, 1.95, 2.15],
      appliesElement: [false, false, false, true, true],
    },
  },

  aureowl: {
    id: 'aureowl',
    name: 'AUREOBÚHO',
    title: 'Lechuza de Atenea',
    icon: '🦉',
    role: 'Utilidad · Precisión y Maná',
    element: 'thunder',
    color: '#4cc9f0',
    hex: 0x4cc9f0,
    boltHex: 0x63e6be,
    flying: true,
    restIcon: '🪶',
    restFormName: 'Nido de Plumas Rúnicas',
    restFormDesc: 'Al agotarse se acurruca dormido dentro de un Nido de Plumas Rúnicas hasta la siguiente sala.',
    attackName: 'Pluma Rúnica',
    attackDesc: 'Dispara una pluma veloz que restaura Maná (✦) al Dios cuando impacta.',
    lv4Desc: 'Nv.4+: Aplica +1 carga ⚡ Electrocución y amplía su recolección.',
    passiveSummary: 'Atrae automáticamente 🪙 Oro y ✦ Maná cercanos hacia tu Dios.',
    treeAbilityName: 'Lluvia de Sabiduría',
    treeAbilityDesc:
      'Al acurrucarse en su Nido Rúnico, libera un pulso arcano (4.8m) que restaura +35 ✦ Maná al Dios, recoge todo el Oro/Maná de la sala y aplica +2 ⚡ Electrocución.',
    quote: '«Sus ojos ven cada moneda, cristal y grieta en la armadura enemiga.»',
    levels: {
      hp: [3, 3, 4, 4, 5],
      damage: [10, 12, 14, 17, 20],
      cooldown: [6.0, 5.6, 5.1, 4.6, 4.1],
      range: [13.0, 13.5, 14.0, 14.5, 15.0],
      pickupRadius: [3.4, 3.9, 4.4, 4.9, 5.5],
      manaOnHit: [3, 4, 5, 6, 7],
      appliesElement: [false, false, false, true, true],
    },
  },

  chelonio: {
    id: 'chelonio',
    name: 'QUELONIO',
    title: 'Tortuga de Mármol',
    icon: '🐢',
    role: 'Defensa · Escarcha y Escudero',
    element: 'ice',
    color: '#63e6be',
    hex: 0x63e6be,
    boltHex: 0x7ef5ff,
    flying: false,
    restIcon: '🛡️',
    restFormName: 'Caparazón Sellado',
    restFormDesc: 'Al recibir demasiado castigo se retrae en su Caparazón Sellado de Mármol hasta la siguiente sala.',
    attackName: 'Pulso Glacial',
    attackDesc: 'Emite una onda corta que aleja con empuje a los enemigos pegados.',
    lv4Desc: 'Nv.4+: El pulso aplica +1 carga ❄️ Escarcha y bloquea proyectiles más rápido.',
    passiveSummary: 'Su caparazón intercepta y destruye 1 proyectil enemigo periódicamente.',
    treeAbilityName: 'Égida Glacial',
    treeAbilityDesc:
      'Al sellar su Caparazón, detona una nova helada (4.5m, 36 daño) con fuerte empuje que aplica +2 ❄️ Escarcha y restaura +1 Escudo al Dios.',
    quote: '«Lento en el paso, inquebrantable frente a la tormenta de proyectiles.»',
    levels: {
      hp: [3, 4, 4, 5, 5],
      damage: [10, 12, 14, 17, 20],
      cooldown: [6.2, 5.8, 5.3, 4.9, 4.4],
      range: [3.1, 3.3, 3.5, 3.8, 4.1],
      knockback: [2.2, 2.5, 2.8, 3.1, 3.5],
      blockCooldown: [14.0, 12.8, 11.5, 10.2, 9.0],
      appliesElement: [false, false, false, true, true],
    },
  },

  cerberito: {
    id: 'cerberito',
    name: 'CERBERITO',
    title: 'Cachorro Tricéfalo',
    icon: '🐺',
    role: 'Asalto Cuerpo a Cuerpo · Control',
    element: 'poison',
    color: '#c77dff',
    hex: 0xc77dff,
    boltHex: 0xff5a7a,
    flying: false,
    restIcon: '💤',
    restFormName: 'Siesta Tricéfala',
    restFormDesc: 'Al quedarse sin fuerzas se enrosca con sus 3 cabecitas dormidas en una siesta hasta la siguiente sala.',
    attackName: 'Mordida Triple',
    attackDesc: 'Arremete veloz contra un enemigo cercano mordiéndolo con empuje.',
    lv4Desc: 'Nv.4+: La mordida aturde 0.65s y aplica ☠️ Veneno breve (3.0s).',
    passiveSummary: 'Presiona enemigos cercanos con zarpazos rápidos cada pocos segundos.',
    treeAbilityName: 'Aullido del Inframundo',
    treeAbilityDesc:
      'Al enroscarse para descansar, lanza un aullido espectral (4.5m, 46 daño) que aturde 1.5s, empuja y da +22% velocidad y cadencia al Dios durante 3.5s.',
    quote: '«Tres cabezas para morder Titanes… y tres bocas para roncar después.»',
    levels: {
      hp: [3, 4, 4, 5, 5],
      damage: [14, 17, 20, 23, 27],
      cooldown: [4.9, 4.6, 4.2, 3.9, 3.5],
      range: [5.6, 6.1, 6.6, 7.1, 7.6],
      knockback: [1.8, 2.0, 2.3, 2.6, 2.9],
      appliesElement: [false, false, false, true, true],
    },
  },
};

export function getPetStatsAtLevel(petId, level = 1, treeAwakened = false) {
  const def = PETS_DATA[petId] || PETS_DATA.pyrophoenix;
  const idx = Math.max(0, Math.min(PET_MAX_LEVEL - 1, Math.floor(level) - 1));
  const lv = def.levels;
  return {
    id: def.id,
    name: def.name,
    title: def.title,
    icon: def.icon,
    role: def.role,
    color: def.color,
    hex: def.hex,
    boltHex: def.boltHex,
    flying: def.flying,
    level: idx + 1,
    treeAwakened: Boolean(treeAwakened),
    hp: lv.hp[idx],
    damage: lv.damage[idx],
    cooldown: lv.cooldown[idx],
    range: lv.range[idx],
    blastRadius: lv.blastRadius ? lv.blastRadius[idx] : 0,
    pickupRadius: lv.pickupRadius ? lv.pickupRadius[idx] : 0,
    manaOnHit: lv.manaOnHit ? lv.manaOnHit[idx] : 0,
    knockback: lv.knockback ? lv.knockback[idx] : 0,
    blockCooldown: lv.blockCooldown ? lv.blockCooldown[idx] : 0,
    appliesElement: Boolean(lv.appliesElement[idx]),
  };
}
