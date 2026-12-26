// Structured Interactive Tutorial Data (Bilingual ES/EN + Adaptive PC / Mobile Controls)
// Used by the Pantheon Lobby onboarding guide (Aurora over Aurelius + 3D Pointer to Tutorial Portal)
// and the 8-room predetermined Playable Tutorial Dungeon.

import { isEnglish } from '../i18n/i18n.js';

export const TUTORIAL_COMPLETION_ESSENCE = 150;

export const TUTORIAL_SIGN_DEFS = {
  welcome_move: {
    icon: '🕹️',
    badgeEs: 'PASO 1 · CONTROLES',
    badgeEn: 'STEP 1 · CONTROLS',
    titleEs: 'MOVIMIENTO, DISPAROS Y HABILIDAD',
    titleEn: 'MOVEMENT, SHOOTING & ABILITY',
    bodyPcEs:
      'Muévete con [WASD], apunta con el Ratón y dispara con Clic Izquierdo. Pulsa [ESPACIO] para activar tu Habilidad Divina. ¡Rompe las cajas de práctica y cruza la puerta Norte!',
    bodyPcEn:
      'Move with [WASD], aim with the Mouse, and shoot with Left Click. Press [SPACE] to cast your Divine Ability. Break the practice crates and head through the North door!',
    bodyMobileEs:
      'Muévete con el Joystick Izquierdo, ataca o apunta con el Stick Derecho y activa tu Habilidad con el botón ⚡. ¡Destruye las cajas y cruza la puerta Norte!',
    bodyMobileEn:
      'Move with the Left Joystick, shoot/aim with the Right Stick, and cast your Ability with ⚡. Break the practice crates and go through the North door!',
    accent: '#ffd15c',
  },
  chests: {
    icon: '📦',
    badgeEs: 'PASO 2 · BOTÍN',
    badgeEn: 'STEP 2 · LOOT',
    titleEs: 'COFRES DEL TESORO',
    titleEn: 'TREASURE CHESTS',
    bodyPcEs:
      'Acércate a un cofre y pulsa [E] para abrirlo. Pueden soltar nuevas armas, pociones, maná o rarísimas Runas de Prueba para probar dioses bloqueados.',
    bodyPcEn:
      'Walk near a chest and press [E] to open it. Chests grant weapons, potions, mana, or rare Trial Runes to test locked Gods.',
    bodyMobileEs:
      'Acércate a un cofre y toca el botón ABRIR. Contienen armas, pociones, orbes de maná o rarísimas Runas de Prueba.',
    bodyMobileEn:
      'Approach a chest and tap OPEN. Chests drop new weapons, potions, mana orbs, or rare Trial Runes.',
    accent: '#f2c14e',
  },
  weapon_swap: {
    icon: '⚔️',
    badgeEs: 'PASO 2 · ARSENAL',
    badgeEn: 'STEP 2 · ARSENAL',
    titleEs: 'CAMBIAR DE ARMA Y MANÁ',
    titleEn: 'WEAPON SWAP & MANA',
    bodyPcEs:
      'Puedes llevar hasta 2 armas a la vez. Recoge armas del suelo con [E] y alterna entre tus 2 ranuras con [Q] o la Rueda del ratón. ¡Vigila el coste de Maná ✦ de cada arma!',
    bodyPcEn:
      'Carry up to 2 weapons at once. Pick up ground weapons with [E] and swap slots with [Q] or Mouse Wheel. Watch each weapon’s Mana ✦ cost!',
    bodyMobileEs:
      'Puedes equipar hasta 2 armas. Recoge armas con el botón EQUIPAR y cambia entre ellas con el botón ⇄. ¡Vigila el coste de Maná ✦ de cada disparo!',
    bodyMobileEn:
      'Hold up to 2 weapons. Pick up gear with EQUIP and switch slots with ⇄. Watch the Mana ✦ cost of heavy weapons!',
    accent: '#4cc9f0',
  },
  potions: {
    icon: '🧪',
    badgeEs: 'PASO 2 · RECUPERACIÓN',
    badgeEn: 'STEP 2 · RECOVERY',
    titleEs: 'POCIONES DE VIDA Y MANÁ',
    titleEn: 'HEALTH & MANA POTIONS',
    bodyPcEs:
      'Las pociones rojas restauran Vida ♥ y las violetas recargan Maná ✦. Acércate y pulsa [E] para beberlas — ¡prueba estas dos ahora mismo!',
    bodyPcEn:
      'Red potions restore Health ♥ and violet ones refill Mana ✦. Approach and press [E] to drink them — try both right now!',
    bodyMobileEs:
      'Las pociones rojas curan Vida ♥ y las violetas restauran Maná ✦. Acércate y toca USAR para beberlas — ¡pruébalas ahora!',
    bodyMobileEn:
      'Red potions heal HP ♥ and violet ones restore Mana ✦. Approach and tap USE to drink them — try both now!',
    accent: '#ff6b8b',
  },
  gold_statue: {
    icon: '🪙',
    badgeEs: 'PASO 3 · ECONOMÍA',
    badgeEn: 'STEP 3 · ECONOMY',
    titleEs: 'ESTATUA DE ORO',
    titleEn: 'GOLD STATUE',
    bodyPcEs:
      '¡Dispárale hasta destruirla! Soltará monedas de Oro 🪙 que se recogen al acercarte y sirven para comprar al Mercader. El oro solo dura en la incursión actual.',
    bodyPcEn:
      'Shoot it until it shatters! It showers Gold coins 🪙 to spend with the Dungeon Merchant. Gold only lasts for the current run.',
    bodyMobileEs:
      '¡Dispárale hasta romperla! Soltará monedas de Oro 🪙 para comprar objetos con el Mercader en las siguientes salas.',
    bodyMobileEn:
      'Attack it until it shatters! Collect the Gold coins 🪙 to spend at the Merchant ahead.',
    accent: '#ffd15c',
  },
  mana_crystal: {
    icon: '💎',
    badgeEs: 'PASO 4 · ENERGÍA',
    badgeEn: 'STEP 4 · ENERGY',
    titleEs: 'CRISTAL DE MANÁ',
    titleEn: 'MANA CRYSTAL',
    bodyPcEs:
      'Destruye los Cristales de Maná para liberar una ráfaga de orbes ✦ y recargar al máximo tus armas de energía, lanzacohetes y láseres.',
    bodyPcEn:
      'Shatter Mana Crystals to burst a shower of Mana orbs ✦ and refill your energy weapons, rockets, and lasers.',
    bodyMobileEs:
      'Rompe este Cristal de Maná para liberar orbes ✦ y recargar al instante tus armas más potentes.',
    bodyMobileEn:
      'Break this Mana Crystal to burst Mana orbs ✦ and recharge your heavy weapons.',
    accent: '#a57bff',
  },
  merchant: {
    icon: '🏺',
    badgeEs: 'PASO 5 · COMERCIO',
    badgeEn: 'STEP 5 · TRADE',
    titleEs: 'EL MERCADER DE LA MAZMORRA',
    titleEn: 'THE DUNGEON MERCHANT',
    bodyPcEs:
      'Gasta aquí el Oro 🪙 que ganaste de enemigos y Estatuas de Oro. Acércate a cualquier pedestal y pulsa [E] para comprar curaciones, armas o bendiciones.',
    bodyPcEn:
      'Spend the Gold 🪙 earned from enemies and Gold Statues here. Walk up to any pedestal and press [E] to buy heals, weapons, or blessings.',
    bodyMobileEs:
      'Gasta aquí el Oro 🪙 obtenido en la mazmorra. Acércate a un pedestal y toca TIENDA para comprar curaciones, armas o bendiciones.',
    bodyMobileEn:
      'Spend your run Gold 🪙 here. Walk to any pedestal and tap SHOP to buy heals, weapons, or blessings.',
    accent: '#f2c14e',
  },
  blood_altar: {
    icon: '🩸',
    badgeEs: 'PASO 6 · RIESGO',
    badgeEn: 'STEP 6 · RISK & REWARD',
    titleEs: 'ALTAR DE SANGRE',
    titleEn: 'BLOOD ALTAR',
    bodyPcEs:
      'Acércate y pulsa [E] para pactar: sacrificas 1 corazón de Vida Máxima a cambio de un arma poderosa y gran bono ofensivo. ¡Alto riesgo, alta recompensa!',
    bodyPcEn:
      'Press [E] to inspect: sacrifice 1 Max HP in exchange for a powerful weapon and major attack boost. High risk, high reward!',
    bodyMobileEs:
      'Acércate y toca ALTAR: puedes sacrificar 1 corazón de Vida Máxima a cambio de un arma poderosa y mayor daño. ¡Decide con cabeza!',
    bodyMobileEn:
      'Approach and tap ALTAR: trade 1 Max HP for a mighty weapon and damage boost. Choose wisely!',
    accent: '#ff4d6d',
  },
  relics_blessings: {
    icon: '✦',
    badgeEs: 'PASO 6 · RELIQUIAS',
    badgeEn: 'STEP 6 · RELICS',
    titleEs: 'RELIQUIAS Y BENDICIONES DIVINAS',
    titleEn: 'DIVINE RELICS & BLESSINGS',
    bodyPcEs:
      'Interactúa con [E] para elegir 1 de 3 Bendiciones permanentes durante toda tu partida (inmunidades, rebotes, daño elemental). ¡Puedes leerlas cuando quieras en el menú de Pausa!',
    bodyPcEn:
      'Interact with [E] to pick 1 of 3 permanent Blessings for your entire run (immunities, ricochet, elemental power). Read them anytime in the Pause menu!',
    bodyMobileEs:
      'Toca ALTAR para elegir 1 de 3 Bendiciones permanentes para toda la partida (inmunidades, rebotes y poder elemental). ¡Pruébalo ahora!',
    bodyMobileEn:
      'Tap ALTAR to pick 1 of 3 permanent run Blessings (immunities, ricochet, elemental boosts). Try it now!',
    accent: '#63e6be',
  },
  traps: {
    icon: '⚠️',
    badgeEs: 'PASO 7 · PELIGROS',
    badgeEn: 'STEP 7 · HAZARDS',
    titleEs: 'TRAMPAS Y RUNAS INESTABLES',
    titleEn: 'TRAPS & UNSTABLE RUNES',
    bodyPcEs:
      'Esquiva los pinchos del suelo. Muchas trampas (como el Tótem Lanzadardos) y las Runas Elementales pueden DESTRUIRSE disparándoles desde lejos — ¡incluso dañan a los enemigos cercanos!',
    bodyPcEn:
      'Dodge floor spikes. Many traps (like the Dart Totem) and Elemental Runes can be DESTROYED by shooting them from afar — they even blast nearby enemies!',
    bodyMobileEs:
      'Esquiva los pinchos del suelo. Puedes DESTRUIR Tótems y Runas Elementales disparándoles desde lejos para limpiar el camino o dañar enemigos.',
    bodyMobileEn:
      'Avoid floor spikes. Shoot Totems and Elemental Runes from a distance to destroy them or blast nearby foes!',
    accent: '#ff8a3d',
  },
  combat_trial: {
    icon: '⚔️',
    badgeEs: 'PASO 8 · PRUEBA FINAL',
    badgeEn: 'STEP 8 · FINAL TRIAL',
    titleEs: 'COMBATE REAL Y ESCUDO',
    titleEn: 'REAL COMBAT & SHIELD',
    bodyPcEs:
      'Las puertas se sellan al entrar. Derrota a los enemigos para abrir el Portal de Graduación. Tu Escudo azul 🛡️ se regenera solo tras 4s sin recibir daño — ¡úsalo a tu favor!',
    bodyPcEn:
      'Doors lock upon entry. Defeat all foes to open the Graduation Portal. Your blue Shield 🛡️ auto-regenerates after 4s without taking hits — use cover wisely!',
    bodyMobileEs:
      'Las puertas se cierran al entrar. Derrota a todos los enemigos para abrir el Portal de Graduación. Tu Escudo azul 🛡️ se regenera solo tras 4s sin recibir daño.',
    bodyMobileEn:
      'Doors lock on entry. Clear every enemy to open the Graduation Portal. Your blue Shield 🛡️ regenerates after 4s out of harm’s way!',
    accent: '#ff6b6b',
  },
};

export function getTutorialSignContent(signId, isTouch = false, isGamepad = false) {
  const def = TUTORIAL_SIGN_DEFS[signId];
  if (!def) return null;
  const en = isEnglish();
  let body = isTouch
    ? en
      ? def.bodyMobileEn
      : def.bodyMobileEs
    : en
    ? def.bodyPcEn
    : def.bodyPcEs;

  if (isGamepad) {
    body = (en ? def.bodyPcEn : def.bodyPcEs)
      .replace(/\[WASD\]/g, '[LS]')
      .replace(/\[SPACE\]/g, '[Y / LT]')
      .replace(/\[ESPACIO\]/g, '[Y / LT]')
      .replace(/Left Click/g, '[RT]')
      .replace(/Clic Izquierdo/g, '[RT]')
      .replace(/the Mouse/g, 'Right Stick [RS]')
      .replace(/el Ratón/g, 'Stick Derecho [RS]')
      .replace(/\[E\]/g, '[A]')
      .replace(/\[Q\] or Mouse Wheel/g, '[LB / RB]')
      .replace(/\[Q\] o la Rueda del ratón/g, '[LB / RB]');
  }

  return {
    id: signId,
    icon: def.icon,
    badge: en ? def.badgeEn : def.badgeEs,
    title: en ? def.titleEn : def.titleEs,
    body,
    accent: def.accent,
  };
}
