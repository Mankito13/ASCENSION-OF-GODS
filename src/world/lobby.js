// 3D Playable Pantheon Lobby ("El Gran Salón del Panteón"):
// Built with the sunlit ivory marble (#f1e6cc), warm golden-sand courtyard (#e5bd72),
// Olympic gold trim (#f2c14e), fluted columns, braziers, laurel urns & mint crystals of the Sanctuary pedestal.
// Implements the arena interface used by Player & CombatSystem so weapons, abilities,
// Shadow Clones, Forged Runes, Training Golem & Prayer Statue ground weapons work natively inside the Lobby!

import * as THREE from 'three';
import { GODS_DATA, GOD_IDS } from '../data/gods.js';
import { PETS_DATA, PET_IDS } from '../data/pets.js';
import { getStarterWeapon, rollLobbyMerchantWeapons } from '../data/weapons.js';
import { RARITY_INFO, LOBBY_MERCHANT_PRICES } from '../core/constants.js';
import { PRIM, mergeParts } from '../core/geometry.js';
import { clamp, dist2D, damp } from '../core/math.js';
import { getRuneRingTexture } from '../core/textures.js';
import {
  animateGodHaloAndExtras,
  createWeaponPickupSkinAura,
  animateWeaponPickupSkinAura,
} from '../entities/skinModels.js';
import { animatePetSkinExtras } from '../entities/petSkinModels.js';
import {
  createGodModel,
  createWeaponMesh,
  createShadowCloneModel,
  createCelestialTurretModel,
  createOlympusColumnMesh,
  createBrokenColumnMesh,
  createTempleBrazierMesh,
  createLaurelUrnMesh,
  createCloudClusterMesh,
  createCrystalClusterMesh,
  createSacredTreeMesh,
  createPortalMesh,
  createMerchantNpcMesh,
  createSupremeForgerNpcMesh,
  createPrayerStatueMesh,
  createTrainingGolemMesh,
  createPantheonBoardMesh,
  createDifficultyPedestalMesh,
  createTowerObeliskMesh,
  createLobbyArchwayMesh,
  createLobbyBanquetTableMesh,
  createMerchantCounterMesh,
  createLockedGodStatueMesh,
  createPetModel,
  createLockedPetStatueMesh,
  createMysticalGardenTreeMesh,
  createPetGardenPondMesh,
  createGardenFloraClusterMesh,
  createPetSanctuaryPedestalMesh,
  createWeaponCodexLecternMesh,
  createWeaponForgeBenchMesh,
  createMerchantWeaponPedestalMesh,
  createShootingTargetMesh,
  createWeaponRackMesh,
  createToonMat,
  createVertexToonMat,
  addOutline,
  setHitFlash,
  INK_HEX,
} from '../entities/models.js';
import { createStatusVfxRig, updateStatusVfxRig, disposeStatusVfxRig } from '../entities/statusEffects.js';
import { t, getLanguage, locLobbySign, locRarity, locPet } from '../i18n/i18n.js';

// Thematic dispersed spots for the 5 Mythic Companion Pets inside the West Pet Garden Island
export const LOBBY_PET_SPOTS = {
  pyrophoenix: { x: -23.0, z: -5.4, facing: 0.45, color: '#ff7b29', hex: 0xff7b29 },
  aureowl: { x: -23.0, z: 5.5, facing: 2.55, color: '#4cc9f0', hex: 0x4cc9f0 },
  chelonio: { x: -32.2, z: 5.2, facing: -2.45, color: '#63e6be', hex: 0x63e6be },
  cerberito: { x: -32.2, z: -5.2, facing: -0.55, color: '#c77dff', hex: 0xc77dff },
  bichito: { x: -27.5, z: -6.3, facing: 0.08, color: '#d94899', hex: 0xd94899 },
};

// Thematic resting spots & dialogue lines for all 11 Gods (10 in Great Hall + Petalia hidden in the West Pet Garden!)
export const LOBBY_GOD_SPOTS = {
  aurelius: {
    x: 0.0,
    z: 4.4,
    facing: 0.0,
    quote: 'Todo mito comienza con un primer paso. ¡Vamos!',
    boltColor: 0xffe27a,
  },
  kronar: {
    x: -2.9,
    z: 0.85,
    facing: 0.45,
    quote: '¿Listo para partir piedra y titanes?',
    boltColor: 0xffb703,
  },
  seleneira: {
    x: 2.9,
    z: 0.85,
    facing: -0.45,
    quote: 'La luna guía cada flecha certera.',
    boltColor: 0x7ef5ff,
  },
  vulkanox: {
    x: -5.6,
    z: -2.4,
    facing: 0.35,
    quote: 'El fuego de la forja me llama al combate.',
    boltColor: 0xff5400,
  },
  zephyrion: {
    x: 0.0,
    z: -2.8,
    facing: 0.0,
    quote: 'Más veloz que el viento, directo al portal.',
    boltColor: 0x4ff0b8,
  },
  sylvana: {
    x: -10.3,
    z: 0.2,
    facing: 1.15,
    quote: 'El bosque sagrado vigila tus pasos.',
    boltColor: 0x56f07a,
  },
  aetherion: {
    x: 5.7,
    z: -2.4,
    facing: -0.4,
    quote: 'Que el trueno decida el destino de la run.',
    boltColor: 0x38d9ff,
  },
  nyxario: {
    x: -4.2,
    z: 5.2,
    facing: 0.2,
    quote: 'Mis sombras ya conocen el camino abajo.',
    boltColor: 0xc77dff,
  },
  alchemion: {
    x: 4.4,
    z: 5.2,
    facing: -0.25,
    quote: 'Cuidado con las runas... salvo las mías.',
    boltColor: 0x4ff0b8,
  },
  hefaestion: {
    x: 10.4,
    z: 4.5,
    facing: -0.95,
    quote: 'Mis torretas cubrirán tu espalda en el abismo.',
    boltColor: 0xf4a236,
  },
  petalia: {
    x: -33.6,
    z: 0.2,
    facing: 1.48,
    hiddenInGarden: true,
    quote: 'Mis pétalos danzan junto a las criaturas del jardín.',
    boltColor: 0xff70a6,
  },
};

export const MERCHANT_LOBBY_QUOTES = [
  '«¡Ahorra tus monedas 🪙 en la mazmorra, los precios suben en cada piso!»',
  '«Si encuentras Favor de Midas, te haré un 20% de descuento en mi tienda.»',
  '«¿Viste la Estatua de la Plegaria? A Nivel 5 puede invocar armas Legendarias.»',
  '«Cada vez que regreses al Salón traigo 2 armas nuevas en mis pedestales… ¡aprovéchalas!»',
  '«Recoge un arma en 10 incursiones distintas para revelar todos sus secretos en el Códice.»',
  '«El Forjador Supremo convierte tu arma inicial en una reliquia en Nivel 5.»',
  '«Vence Normal y Difícil para abrir el Crisol Tier 4… dicen que Alchemion aguarda allí.»',
  '«Escucha un secreto… si vences cualquiera de los reinos Tier 4 en Difícil —nunca en Normal—, a veces la fortuna abre un pasillo de obsidiana rodeado de oscuridad.»',
  '«Quienes han cruzado esa cámara oscura jura que en su altar reposa un Fragmento de Ambrosía ✦… y cuanto más cruel sea el Tormento que sobrevivas, más fácil es que el abismo te sonría.»',
];

function createLobbyFloorTexture() {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 512;
  const ctx = c.getContext('2d');
  // Warm sunlit golden-sand courtyard matching Sanctuary pedestal inlay (#e5bd72)
  ctx.fillStyle = '#e5bd72';
  ctx.fillRect(0, 0, 512, 512);

  // Subtle Olympic ashlar flagstone grid
  const step = 64;
  for (let y = 0; y < 512; y += step) {
    for (let x = 0; x < 512; x += step) {
      const alt = ((x / step + y / step) & 1) === 0;
      ctx.fillStyle = alt ? 'rgba(255, 245, 214, 0.14)' : 'rgba(176, 128, 56, 0.10)';
      ctx.fillRect(x + 2, y + 2, step - 4, step - 4);
      ctx.strokeStyle = 'rgba(130, 92, 42, 0.24)';
      ctx.lineWidth = 2;
      ctx.strokeRect(x + 1, y + 1, step - 2, step - 2);
    }
  }
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(4.5, 3.0);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createGardenFloorTexture() {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 512;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#4fb873';
  ctx.fillRect(0, 0, 512, 512);

  const step = 64;
  for (let y = 0; y < 512; y += step) {
    for (let x = 0; x < 512; x += step) {
      const alt = ((x / step + y / step) & 1) === 0;
      ctx.fillStyle = alt ? 'rgba(130, 238, 158, 0.22)' : 'rgba(34, 122, 68, 0.14)';
      ctx.fillRect(x + 2, y + 2, step - 4, step - 4);
      // Tiny sunlit clover & golden petal dots
      if (((x * 7 + y * 13) % 5) === 0) {
        ctx.fillStyle = 'rgba(255, 224, 120, 0.45)';
        ctx.fillRect(x + 18, y + 22, 5, 5);
      }
      if (((x * 11 + y * 3) % 7) === 0) {
        ctx.fillStyle = 'rgba(244, 143, 177, 0.42)';
        ctx.fillRect(x + 42, y + 36, 5, 5);
      }
    }
  }
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(3.4, 3.0);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createGalleryFloorTexture() {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 512;
  const ctx = c.getContext('2d');
  // Sunlit Olympus armory limestone & warm tactical slate flagstones
  ctx.fillStyle = '#c8c0ae';
  ctx.fillRect(0, 0, 512, 512);

  const step = 64;
  for (let y = 0; y < 512; y += step) {
    for (let x = 0; x < 512; x += step) {
      const alt = ((x / step + y / step) & 1) === 0;
      ctx.fillStyle = alt ? 'rgba(248, 241, 224, 0.26)' : 'rgba(72, 92, 114, 0.14)';
      ctx.fillRect(x + 2, y + 2, step - 4, step - 4);
      ctx.strokeStyle = 'rgba(78, 86, 98, 0.28)';
      ctx.lineWidth = 2;
      ctx.strokeRect(x + 1, y + 1, step - 2, step - 2);
      // Subtle brass corner rivets on armory flagstones
      ctx.fillStyle = 'rgba(242, 193, 78, 0.35)';
      ctx.fillRect(x + 6, y + 6, 4, 4);
    }
  }
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(3.4, 3.0);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

const OVERVIEW_LANDMARK_KEYS = new Set([
  'forger',
  'campaign',
  'tutorialPortal',
  'garden',
  'gardenLocked',
  'gallery',
  'galleryLocked',
]);

function createLobbySignTexture(text, accentColor = '#f2c14e', style = 'olympian', uiTheme = 'day') {
  const c = document.createElement('canvas');
  c.width = 440;
  c.height = 84;
  const ctx = c.getContext('2d');
  ctx.clearRect(0, 0, c.width, c.height);

  if (style === 'ethereal') {
    // Proposal C: Boxless Ethereal Carved Golden Typography (ZERO dark box or border!)
    const upper = String(text || '').toUpperCase();
    let fontSize = 36;
    ctx.font = `900 ${fontSize}px "Palatino Linotype", "Book Antiqua", Palatino, Georgia, serif`;
    while (fontSize > 22 && ctx.measureText(upper).width > 395) {
      fontSize -= 2;
      ctx.font = `900 ${fontSize}px "Palatino Linotype", "Book Antiqua", Palatino, Georgia, serif`;
    }
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.lineJoin = 'round';

    // Crisp carved obsidian-bronze outline + subtle golden glow
    ctx.save();
    ctx.shadowColor = 'rgba(10, 12, 22, 0.85)';
    ctx.shadowBlur = 12;
    ctx.shadowOffsetY = 4;
    ctx.strokeStyle = 'rgba(16, 14, 18, 0.96)';
    ctx.lineWidth = 8;
    ctx.strokeText(upper, 220, 44, 405);
    ctx.restore();

    const grad = ctx.createLinearGradient(0, 22, 0, 62);
    grad.addColorStop(0, '#fffdf2');
    grad.addColorStop(0.55, '#ffeab0');
    grad.addColorStop(1, '#f0b842');
    ctx.fillStyle = grad;
    ctx.fillText(upper, 220, 44, 405);

    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  }

  // Sleek Olympian Carved Plaque (adapts to Day Marble vs Night/Hybrid Obsidian)
  const isDay = uiTheme === 'day';
  const r = 18;
  const gradBg = ctx.createLinearGradient(0, 10, 0, 72);
  if (isDay) {
    gradBg.addColorStop(0, 'rgba(252, 245, 227, 0.95)');
    gradBg.addColorStop(1, 'rgba(232, 212, 168, 0.96)');
  } else {
    gradBg.addColorStop(0, 'rgba(22, 28, 50, 0.93)');
    gradBg.addColorStop(1, 'rgba(11, 14, 27, 0.96)');
  }

  ctx.fillStyle = gradBg;
  ctx.beginPath();
  ctx.roundRect(12, 10, 416, 62, r);
  ctx.fill();

  // Outer carved ink border
  ctx.strokeStyle = isDay ? '#21170e' : '#090c16';
  ctx.lineWidth = 5;
  ctx.stroke();

  // Inner metallic gold / bronze trim
  ctx.strokeStyle = isDay ? '#b57c2d' : accentColor || '#f2c14e';
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.roundRect(17, 15, 406, 52, r - 4);
  ctx.stroke();

  let fontSize = 23;
  ctx.font = `800 ${fontSize}px "Palatino Linotype", Georgia, system-ui, sans-serif`;
  while (fontSize > 15 && ctx.measureText(text).width > 374) {
    fontSize -= 1;
    ctx.font = `800 ${fontSize}px "Palatino Linotype", Georgia, system-ui, sans-serif`;
  }
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = isDay ? '#291c0f' : '#fff7e0';
  ctx.fillText(text, 220, 42, 374);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createLobbySignSprite(text, accentColor = '#f2c14e', style = 'olympian', uiTheme = 'day') {
  const tex = createLobbySignTexture(text, accentColor, style, uiTheme);
  const mat = new THREE.SpriteMaterial({ map: tex, transparent: true, depthTest: false });
  const sprite = new THREE.Sprite(mat);
  sprite.scale.set(style === 'ethereal' ? 4.2 : 3.7, style === 'ethereal' ? 0.8 : 0.68, 1);
  sprite.renderOrder = 10;
  return sprite;
}

function updateLobbySignSprite(sprite, text, accentColor = '#f2c14e', style = 'olympian', uiTheme = 'day') {
  if (!sprite?.material) return;
  const oldTex = sprite.material.map;
  sprite.material.map = createLobbySignTexture(text, accentColor, style, uiTheme);
  sprite.material.needsUpdate = true;
  if (oldTex && oldTex.dispose) oldTex.dispose();
}

/**
 * Indestructible Marble Training Golem inside the Lobby — supports all weapons, crits, knockback & 4 Elemental Statuses!
 */
class LobbyTrainingDummy {
  constructor(x, z, parentGroup) {
    this.homeX = x;
    this.homeZ = z;
    this.x = x;
    this.z = z;
    this.radius = 0.84;
    this.engageRadius = 5.6;
    this.alive = true;
    this.isTrainingDummy = true;
    this.maxHp = 99999;
    this.hp = 99999;
    this.def = {
      id: 'training_golem',
      name: 'Gólem de Pruebas',
      isElite: false,
      isBoss: false,
      knockbackResist: 0.25,
    };

    this.kbVx = 0;
    this.kbVz = 0;
    this.kbHopY = 0;
    this.kbHopVy = 0;
    this.wobble = 0;
    this.wobbleDirX = 0;
    this.wobbleDirZ = 1;
    this.hitFlashTimer = 0;

    // Unified 4 Elemental Statuses
    this.burnTimer = 0;
    this.burnTickAccum = 0;
    this.frostStacks = 0;
    this.frostDecayTimer = 0;
    this.freezeTimer = 0;
    this.freezeImmuneTimer = 0;
    this.poisonTimer = 0;
    this.poisonTickAccum = 0;
    this.shockStacks = 0;
    this.shockDecayTimer = 0;
    this.rootTimer = 0;
    this.rootImmuneTimer = 0;
    this.stunTimer = 0;
    this.slowTimer = 0;

    this.recentDamage = 0;
    this.dpsResetTimer = 0;

    this.mesh = createTrainingGolemMesh();
    this.mesh.position.set(x, 0, z);
    parentGroup.add(this.mesh);

    this.statusVfx = createStatusVfxRig(1.05);
    this.mesh.add(this.statusVfx.root);
  }

  takeDamage(amount, game = null) {
    const dmg = Math.max(1, Math.round(amount));
    this.hp = this.maxHp; // Indestructible!
    this.hitFlashTimer = 0.12;
    setHitFlash(this.mesh.userData.bodyGroup, true);
    this.wobble = Math.min(0.55, this.wobble + 0.34);
    this.recentDamage += dmg;
    this.dpsResetTimer = 3.2;
    if (game) {
      game.sound.playHit();
    }
    return false; // Never dies
  }

  applyKnockback(dirX, dirZ, distance, arena, game = null, opts = {}) {
    if (!this.alive || distance <= 0.05) return 0;
    const len = Math.hypot(dirX, dirZ) || 1;
    const nx = dirX / len;
    const nz = dirZ / len;
    const eff = distance * (1 - (this.def.knockbackResist || 0));
    this.kbVx += nx * eff * 5.2;
    this.kbVz += nz * eff * 5.2;
    this.wobbleDirX = nx;
    this.wobbleDirZ = nz;
    this.wobble = Math.min(0.65, this.wobble + 0.42);
    if (eff >= 1.5 && !opts.noHop) {
      this.kbHopVy = Math.max(this.kbHopVy, Math.min(8.5, 4.2 + eff * 0.75));
    }
    return eff;
  }

  applyStun(duration = 0.6) {
    this.stunTimer = Math.max(this.stunTimer, duration);
  }

  applySlow(duration = 1.5) {
    this.slowTimer = Math.max(this.slowTimer, duration);
  }

  applyBurn(duration = 3.5, game = null) {
    const was = this.burnTimer > 0;
    this.burnTimer = Math.max(this.burnTimer, duration);
    if (!was && game) {
      game.spawnFloatingText(this.x, 2.6, this.z, '🔥 QUEMADO', 'player-dmg');
    }
  }

  applyFrost(stacks = 1, { forceFreeze = false, freezeDuration = 2.2 } = {}, game = null) {
    if (this.freezeTimer > 0) return false;
    if (forceFreeze || (this.freezeImmuneTimer <= 0 && this.frostStacks + stacks >= 3)) {
      this.frostStacks = 0;
      this.freezeTimer = Math.max(this.freezeTimer, freezeDuration);
      this.freezeImmuneTimer = freezeDuration + 1.2;
      if (game) {
        game.sound.playFreeze();
        game.spawnFloatingText(this.x, 2.65, this.z, '🧊 ¡CONGELADO!', 'shield');
      }
      return true;
    }
    this.frostStacks = Math.min(2, this.frostStacks + stacks);
    this.frostDecayTimer = 4.5;
    if (game) game.spawnFloatingText(this.x, 2.45, this.z, `❄️ ${this.frostStacks}/3`, 'shield');
    return false;
  }

  applyPoison(duration = 5.5, game = null) {
    const was = this.poisonTimer > 0;
    this.poisonTimer = Math.max(this.poisonTimer, duration);
    if (!was && game) {
      game.sound.playPoison();
      game.spawnFloatingText(this.x, 2.6, this.z, '☠️ ENVENENADO', 'heal');
    }
  }

  applyShock(stacks = 1, { forceRoot = false, rootDuration = 2.0 } = {}, game = null) {
    if (this.rootTimer > 0) return false;
    if (forceRoot || (this.rootImmuneTimer <= 0 && this.shockStacks + stacks >= 4)) {
      this.shockStacks = 0;
      this.rootTimer = Math.max(this.rootTimer, rootDuration);
      this.rootImmuneTimer = rootDuration + 1.4;
      if (game) {
        game.sound.playRoot();
        game.spawnFloatingText(this.x, 2.65, this.z, '⚡ ¡ROOTEADO!', 'info');
      }
      return true;
    }
    this.shockStacks = Math.min(3, this.shockStacks + stacks);
    this.shockDecayTimer = 5.0;
    if (game) game.spawnFloatingText(this.x, 2.45, this.z, `⚡ ${this.shockStacks}/4`, 'info');
    return false;
  }

  clearStatuses() {
    this.burnTimer = 0;
    this.frostStacks = 0;
    this.freezeTimer = 0;
    this.poisonTimer = 0;
    this.shockStacks = 0;
    this.rootTimer = 0;
    this.stunTimer = 0;
    this.slowTimer = 0;
  }

  update(dt, time, arena, game) {
    if (this.hitFlashTimer > 0) {
      this.hitFlashTimer -= dt;
      if (this.hitFlashTimer <= 0) setHitFlash(this.mesh.userData.bodyGroup, false);
    }

    if (this.dpsResetTimer > 0) {
      this.dpsResetTimer -= dt;
      if (this.dpsResetTimer <= 0) this.recentDamage = 0;
    }

    // Knockback slide & airborne hop, then smooth elastic return to training ring center
    const spd = Math.hypot(this.kbVx, this.kbVz);
    if (spd > 0.08) {
      this.x += this.kbVx * dt;
      this.z += this.kbVz * dt;
      const dampF = Math.exp(-8.5 * dt);
      this.kbVx *= dampF;
      this.kbVz *= dampF;
      // Keep inside training corner safely
      this.x = clamp(this.x, this.homeX - 2.6, this.homeX + 2.6);
      this.z = clamp(this.z, this.homeZ - 2.4, this.homeZ + 2.4);
      if (arena) arena.resolveEntityCollision(this, this.radius);
    } else {
      this.kbVx = 0;
      this.kbVz = 0;
      this.x = damp(this.x, this.homeX, 3.2, dt);
      this.z = damp(this.z, this.homeZ, 3.2, dt);
    }

    if (this.kbHopY > 0 || this.kbHopVy > 0) {
      this.kbHopY += this.kbHopVy * dt;
      this.kbHopVy -= 24 * dt;
      if (this.kbHopY <= 0) {
        this.kbHopY = 0;
        this.kbHopVy = 0;
      }
    }

    // Status DoT ticks for live testing feedback
    if (this.burnTimer > 0) {
      this.burnTimer = Math.max(0, this.burnTimer - dt);
      this.burnTickAccum += dt;
      if (this.burnTickAccum >= 0.6) {
        this.burnTickAccum -= 0.6;
        if (game) game.spawnFloatingText(this.x, 2.3, this.z, '🔥 9', 'player-dmg');
      }
    } else {
      this.burnTickAccum = 0;
    }

    if (this.poisonTimer > 0) {
      this.poisonTimer = Math.max(0, this.poisonTimer - dt);
      this.poisonTickAccum += dt;
      if (this.poisonTickAccum >= 0.65) {
        this.poisonTickAccum -= 0.65;
        if (game) game.spawnFloatingText(this.x, 2.2, this.z, '☠️ 8', 'heal');
      }
    } else {
      this.poisonTickAccum = 0;
    }

    if (this.freezeTimer > 0) this.freezeTimer = Math.max(0, this.freezeTimer - dt);
    if (this.freezeImmuneTimer > 0) this.freezeImmuneTimer = Math.max(0, this.freezeImmuneTimer - dt);
    if (this.frostDecayTimer > 0) {
      this.frostDecayTimer -= dt;
      if (this.frostDecayTimer <= 0) this.frostStacks = 0;
    }

    if (this.rootTimer > 0) this.rootTimer = Math.max(0, this.rootTimer - dt);
    if (this.rootImmuneTimer > 0) this.rootImmuneTimer = Math.max(0, this.rootImmuneTimer - dt);
    if (this.shockDecayTimer > 0) {
      this.shockDecayTimer -= dt;
      if (this.shockDecayTimer <= 0) this.shockStacks = 0;
    }

    if (this.stunTimer > 0) this.stunTimer = Math.max(0, this.stunTimer - dt);
    if (this.slowTimer > 0) this.slowTimer = Math.max(0, this.slowTimer - dt);

    // Wobble physics & transform sync
    this.wobble = Math.max(0, this.wobble - dt * 2.1);
    const body = this.mesh.userData.bodyGroup;
    const sw = Math.sin(time * 24) * this.wobble;
    body.rotation.z = -this.wobbleDirX * sw * 0.55;
    body.rotation.x = this.wobbleDirZ * sw * 0.55;
    body.position.y = this.kbHopY;
    this.mesh.position.set(this.x, 0, this.z);

    if (this.mesh.userData.ring) {
      this.mesh.userData.ring.rotation.z = time * 0.35;
    }

    updateStatusVfxRig(this.statusVfx, this, dt, time);
  }
}

export class PantheonLobby {
  constructor(scene) {
    this.scene = scene;
    this.group = new THREE.Group();
    this.group.visible = false;
    this.scene.add(this.group);

    this.time = 0;
    // Playable floor bounds (inside the sunlit marble & golden-sand Olympic Hall)
    this.bounds = { minX: -14.1, maxX: 14.1, minZ: -8.3, maxZ: 8.3 };

    // Arena interface compatibility for Player & CombatSystem
    this.cols = 15;
    this.rows = 10;
    this.roomNode = null;
    this.crates = [];
    this.destructibleStructure = null;
    this.isBossRoom = false;
    this.groundWeapons = [];
    this.weaponSkinResolver = null;
    this.spawnChest = () => {};
    this.trapManager = {
      traps: [],
      getDestructibleTraps: () => [],
      damageTrap: () => false,
    };

    // Static collision obstacles (circles/boxes) & interactive stations
    this.colliders = [];
    this.godNpcs = new Map(); // godId -> { id, group, model, spot, hoverRing, hitMesh, key }
    this.petNpcs = new Map(); // petId -> { id, group, model, spot, stateKey, locked, equipped, phase }
    this.localizedSigns = []; // [{ sprite, key, accent, style, isLandmark }] for live ES <-> EN & theme 3D sign updates
    this.uiTheme = 'day';
    this.raycastMeshes = [];
    this.petRaycastMeshes = [];
    this.hoveredGodId = null;
    this.focusedGodId = null;
    this.hoveredPetId = null;
    this.focusedPetId = null;

    // Connected walkable zones: West Pet Garden <-> West Bridge <-> Central Great Hall <-> East Bridge <-> East Shooting Gallery!
    this.bridgeBounds = { minX: -20.0, maxX: -13.9, minZ: -1.35, maxZ: 1.95 };
    this.gardenBounds = { minX: -35.2, maxX: -19.6, minZ: -8.2, maxZ: 8.2 };
    this.eastBridgeBounds = { minX: 13.9, maxX: 20.0, minZ: -1.15, maxZ: 2.15 };
    this.galleryBounds = { minX: 19.6, maxX: 35.4, minZ: -8.2, maxZ: 8.2 };

    // Animated props & dynamic visual refs
    this.braziers = [];
    this.floatingCrystals = [];
    this.clouds = [];
    this.skyBolts = [];
    this.gardenFireflies = [];
    this.gardenTree = null;
    this.gardenPond = null;
    this.petSanctuaryPedestal = null;
    this.weaponCodexLectern = null;
    this.weaponForgeBench = null;
    this.merchantWares = []; // [{ index, x, z, weapon, cost, sold, pedestal, wMesh, sign, phase }]
    this.nyxClone = null;
    this.alchemionPropOrb = null;
    this.hefaestionPropTurret = null;

    // Key station references
    this.campaignPortal = null;
    this.difficultyPedestal = null;
    this.towerObelisk = null;
    this.towerObeliskUnlocked = null;
    this.forgerStation = null;
    this.prayerStatueAnchor = null;
    this.prayerStatueMesh = null;
    this.prayerStatueBuiltState = '';
    this.merchantNpc = null;
    this.storeStall = null;
    this.pantheonBoard = null;
    this.archGarden = null;
    this.archGallery = null;
    this.trainingDummy = null;
    this.galleryUnlocked = false;
    this.gardenUnlocked = false;
    this.tutorialCompleted = false;
    this.tutorialPortal = null;
    this.aureliusAurora = null;
    this.tutorialGuidePointer = null;
    this.tutorialPortalBeacon = null;

    // Forger forge-circle spot where Player stands during the anvil + bolt evolution cinematic
    this.forgeSpot = { x: -8.8, z: -3.2 };
    this.prayerDropSpot = { x: -8.5, z: 4.8 };
    this.campaignPortalPos = { x: 0.0, z: -7.55 };
    this.difficultyPedestalPos = { x: -4.2, z: -7.2 };
    this.towerObeliskPos = { x: 4.3, z: -7.2 };
    this.forgerPos = { x: -10.6, z: -5.3 };
    this.prayerStatuePos = { x: -11.0, z: 4.8 };
    this.boardPos = { x: 9.6, z: -7.1 };
    this.storeStallPos = { x: 10.6, z: -2.8 };
    this.gardenArchPos = { x: -14.6, z: 0.3 };
    this.galleryArchPos = { x: 14.6, z: 0.5 };
    this.gardenTreePos = { x: -27.6, z: 0.2 };
    this.petBoardPos = { x: -20.6, z: -1.9 };

    // Shooting Gallery Island stations (East Wing: Merchant + 2 Essence Weapon Pedestals, Codex Book, Forge Bench, Golem & Replayable Tutorial Portal!)
    this.merchantPos = { x: 22.8, z: -5.6 };
    this.merchantPedestalSpots = [
      { x: 21.0, z: -3.0 },
      { x: 24.6, z: -3.0 },
    ];
    this.merchantDropSpot = { x: 22.8, z: -1.1 };
    this.weaponCodexPos = { x: 22.4, z: 4.9 };
    this.forgeBenchPos = { x: 31.4, z: -5.4 };
    this.trainingDummyPos = { x: 31.4, z: 3.1 };
    this.tutorialPortalPos = { x: 30.8, z: 6.85 };

    this.gardenGroup = new THREE.Group();
    this.galleryGroup = new THREE.Group();

    this._buildArchitecture();
    this._buildStations();

    // Group West Pet Garden island (after its 4 connecting bridge meshes) into gardenGroup for fast culling
    const gardenStartIdx = this.group.children.length;
    this._buildPetGarden();
    const gardenMoved = this.group.children.slice(gardenStartIdx + 4);
    for (const ch of gardenMoved) this.gardenGroup.add(ch);
    this.group.add(this.gardenGroup);

    // Group East Shooting Gallery island (after its 4 connecting bridge meshes) + Training Dummy into galleryGroup
    const galleryStartIdx = this.group.children.length;
    this._buildShootingGallery();
    this._buildTrainingDummy();
    const galleryMoved = this.group.children.slice(galleryStartIdx + 4);
    for (const ch of galleryMoved) this.galleryGroup.add(ch);
    this.group.add(this.galleryGroup);

    this._optimizeLobbyShadowsAndMatrices();
  }

  /**
   * Mobile GPU optimization for the grand 3-island Pantheon Lobby:
   * 1) Cuts lobby shadow casters from ~174 down to ~20 primary landmarks (floor contact rings & ink outlines keep everything crisp).
   * 2) Freezes matrixAutoUpdate on static architecture, cliffs, bridges, floors, hedges & props.
   */
  _optimizeLobbyShadowsAndMatrices() {
    // Strip castShadow across all lobby decorative meshes first
    this.group.traverse((obj) => {
      if (obj.isMesh && obj.castShadow) {
        obj.castShadow = false;
      }
    });
    // Keep crisp hero shadows on key central landmarks only (~18-24 meshes total)
    const keepShadowRoots = [
      this.archGarden?.mesh,
      this.archGallery?.mesh,
      this.storeStall?.mesh,
      this.forgerStation?.mesh,
      this.campaignPortal?.mesh,
      this.difficultyPedestal?.mesh,
      this.towerObelisk?.mesh,
    ];
    let keptCount = 0;
    for (const root of keepShadowRoots) {
      if (!root) continue;
      root.traverse((obj) => {
        if (obj.isMesh && !obj.userData?.isOutline && !obj.material?.transparent && keptCount < 24) {
          obj.castShadow = true;
          keptCount++;
        }
      });
    }

    // Collect every dynamic/animated subtree so static architecture matrices can be frozen safely
    const dynamicSet = new Set([this.group, this.gardenGroup, this.galleryGroup]);
    const markDynamic = (node) => {
      if (!node) return;
      let cur = node;
      while (cur) {
        dynamicSet.add(cur);
        cur = cur.parent;
      }
      node.traverse?.((ch) => dynamicSet.add(ch));
    };

    markDynamic(this.storeStall?.mesh);
    for (const b of this.braziers) markDynamic(b.flame);
    for (const cl of this.clouds) markDynamic(cl.mesh);
    for (const cr of this.floatingCrystals) markDynamic(cr.mesh);
    markDynamic(this.gardenTree);
    markDynamic(this.petSanctuaryPedestal);
    for (const ff of this.gardenFireflies) markDynamic(ff.mesh);
    for (const a of this.merchantWareAnchors || []) markDynamic(a.anchor);
    markDynamic(this.trainingDummy?.group);
    markDynamic(this.campaignPortal?.mesh);
    markDynamic(this.difficultyPedestal?.mesh);
    markDynamic(this.towerObelisk?.mesh);
    markDynamic(this.forgerStation?.mesh);
    markDynamic(this.prayerStatueAnchor);
    markDynamic(this.pantheonBoard?.mesh);
    markDynamic(this.archGarden?.mesh);
    markDynamic(this.archGarden?.lockSigil);
    markDynamic(this.archGallery?.mesh);
    markDynamic(this.archGallery?.lockSigil);
    markDynamic(this.tutorialPortal?.mesh);
    markDynamic(this.aureliusAurora);
    markDynamic(this.tutorialGuidePointer);
    markDynamic(this.tutorialPortalBeacon);
    markDynamic(this.nyxClone?.root);
    markDynamic(this.hefaestionPropTurret?.root);

    this.group.updateMatrixWorld(true);
    this.group.traverse((obj) => {
      if (!dynamicSet.has(obj)) {
        obj.updateMatrix();
        obj.matrixAutoUpdate = false;
      }
    });
  }

  _buildArchitecture() {
    // 1) Grand Floating Chamfered Marble & Golden-Sand Olympus Hall Platform
    // Direct visual DNA from the Sanctuary Pedestal (ivory marble #f1e6cc + golden sand #e5bd72 + gold cornice #e6b95c)
    const rx = 16.4;
    const rz = 10.6;
    const ch = 2.4;
    const shape = new THREE.Shape();
    shape.moveTo(-rx + ch, -rz);
    shape.lineTo(rx - ch, -rz);
    shape.lineTo(rx, -rz + ch);
    shape.lineTo(rx, rz - ch);
    shape.lineTo(rx - ch, rz);
    shape.lineTo(-rx + ch, rz);
    shape.lineTo(-rx, rz - ch);
    shape.lineTo(-rx, -rz + ch);
    shape.closePath();

    const deckGeo = new THREE.ExtrudeGeometry(shape, {
      depth: 0.48,
      bevelEnabled: true,
      bevelThickness: 0.12,
      bevelSize: 0.12,
      bevelSegments: 1,
    });
    deckGeo.rotateX(Math.PI / 2);
    const marbleDeck = addOutline(new THREE.Mesh(deckGeo, createToonMat(0xf1e6cc)), 0.12, INK_HEX);
    marbleDeck.position.y = -0.10;
    marbleDeck.receiveShadow = true;
    this.group.add(marbleDeck);

    // Warm golden-sand tiled courtyard floor inlay
    const inlayShape = new THREE.Shape();
    const irx = 14.9;
    const irz = 9.2;
    const ich = 1.6;
    inlayShape.moveTo(-irx + ich, -irz);
    inlayShape.lineTo(irx - ich, -irz);
    inlayShape.lineTo(irx, -irz + ich);
    inlayShape.lineTo(irx, irz - ich);
    inlayShape.lineTo(irx - ich, irz);
    inlayShape.lineTo(-irx + ich, irz);
    inlayShape.lineTo(-irx, irz - ich);
    inlayShape.lineTo(-irx, -irz + ich);
    inlayShape.closePath();

    const inlayGeo = new THREE.ShapeGeometry(inlayShape);
    inlayGeo.rotateX(-Math.PI / 2);
    // Normalize UVs for clean tiling across the grand hall
    const uvAttr = inlayGeo.attributes.uv;
    for (let i = 0; i < uvAttr.count; i++) {
      uvAttr.setXY(i, (uvAttr.getX(i) + irx) / (irx * 2), (uvAttr.getY(i) + irz) / (irz * 2));
    }
    const floorTex = createLobbyFloorTexture();
    const inlayMat = new THREE.MeshToonMaterial({ map: floorTex });
    const inlay = new THREE.Mesh(inlayGeo, inlayMat);
    inlay.position.y = 0.025;
    inlay.receiveShadow = true;
    this.group.add(inlay);

    // Golden-ochre sculpted cornice & floating Acropolis cliff underside
    const corniceGeo = new THREE.ExtrudeGeometry(shape, { depth: 0.34, bevelEnabled: false });
    corniceGeo.rotateX(Math.PI / 2);
    corniceGeo.scale(0.988, 1.0, 0.985);
    const cornice = addOutline(new THREE.Mesh(corniceGeo, createToonMat(0xe6b95c)), 0.11, INK_HEX);
    cornice.position.y = -0.58;
    this.group.add(cornice);

    const cliffGeo = new THREE.ExtrudeGeometry(shape, {
      depth: 1.55,
      bevelEnabled: true,
      bevelThickness: 0.18,
      bevelSize: 0.1,
      bevelSegments: 1,
    });
    cliffGeo.rotateX(Math.PI / 2);
    cliffGeo.scale(0.94, 1.0, 0.93);
    const cliff = addOutline(new THREE.Mesh(cliffGeo, createToonMat(0x9e7d62)), 0.12, INK_HEX);
    cliff.position.y = -0.94;
    this.group.add(cliff);

    const bellyGeo = new THREE.ExtrudeGeometry(shape, { depth: 0.95, bevelEnabled: false });
    bellyGeo.rotateX(Math.PI / 2);
    bellyGeo.scale(0.80, 1.0, 0.78);
    const belly = addOutline(new THREE.Mesh(bellyGeo, createToonMat(0x6d5648)), 0.11, INK_HEX);
    belly.position.y = -2.48;
    this.group.add(belly);

    // 2) Central Stepped Marble & Gold Mosaic Medallion + Banquet Table (Soul Knight central hangout homage!)
    const mosaicOuter = new THREE.Mesh(
      new THREE.CylinderGeometry(4.35, 4.42, 0.04, 24),
      createToonMat(0xf5efe0)
    );
    mosaicOuter.position.set(0, 0.03, 0.75);
    mosaicOuter.receiveShadow = true;
    const mosaicGold = new THREE.Mesh(
      new THREE.CylinderGeometry(3.98, 4.02, 0.045, 24),
      createToonMat(0xf2c14e)
    );
    mosaicGold.position.set(0, 0.033, 0.75);
    const mosaicInner = new THREE.Mesh(
      new THREE.CylinderGeometry(3.66, 3.68, 0.05, 24),
      createToonMat(0xfaf5e8)
    );
    mosaicInner.position.set(0, 0.036, 0.75);
    mosaicInner.receiveShadow = true;
    this.group.add(mosaicOuter, mosaicGold, mosaicInner);

    // Central Banquet Table at (0, 0.75)
    const table = createLobbyBanquetTableMesh();
    table.position.set(0, 0.05, 0.75);
    this.group.add(table);
    this.colliders.push({ x: 0, z: 0.75, r: 1.72 });

    // Marble golden runner carpet leading North from central mosaic to Campaign Portal
    const carpet = new THREE.Mesh(new THREE.BoxGeometry(2.8, 0.035, 6.2), createToonMat(0xf5efe0));
    carpet.position.set(0, 0.03, -4.4);
    const carpetTrim = new THREE.Mesh(new THREE.BoxGeometry(3.15, 0.025, 6.3), createToonMat(0xf2c14e));
    carpetTrim.position.set(0, 0.024, -4.4);
    this.group.add(carpetTrim, carpet);

    // 3) Grand Northern Colonnade (fluted marble columns + golden architrave lintels)
    const northCols = [-13.2, -7.2, -2.55, 2.55, 7.2, 13.2];
    for (const cx of northCols) {
      const col = createOlympusColumnMesh(3.65);
      col.position.set(cx, 0.03, -9.25);
      this.group.add(col);
    }

    // Architrave lintels spanning pairs of northern columns (leaving clean crown over central portal)
    const lintelSpans = [
      { x: -10.2, w: 6.4 },
      { x: 0.0, w: 5.7 },
      { x: 10.2, w: 6.4 },
    ];
    for (const sp of lintelSpans) {
      const lParts = [
        { g: PRIM.box(), c: 0xf2e9d2, p: [0, 0, 0], s: [sp.w, 0.42, 0.96] },
        { g: PRIM.box(), c: 0xf2c14e, p: [0, 0.26, 0], s: [sp.w + 0.18, 0.14, 1.08] },
      ];
      const lintel = addOutline(new THREE.Mesh(mergeParts(lParts), createVertexToonMat()), 0.055, INK_HEX);
      lintel.position.set(sp.x, 3.86, -9.25);
      this.group.add(lintel);
    }

    // Decorative Southern Broken Columns, Laurel Urns, Temple Braziers & Floating Mint Crystals
    const brazierCoords = [
      [-2.3, -6.9],
      [2.3, -6.9],
      [-12.8, -5.6],
      [-7.8, -6.8],
      [-12.8, 7.2],
      [12.8, 7.2],
    ];
    brazierCoords.forEach(([bx, bz], idx) => {
      const br = createTempleBrazierMesh(0.84);
      br.position.set(bx, 0.03, bz);
      this.group.add(br);
      this.braziers.push({ flame: br.userData.flame, phase: idx * 1.1 });
      this.colliders.push({ x: bx, z: bz, r: 0.56 });
    });

    const urnCoords = [
      [-13.0, -2.0],
      [-13.0, 2.6],
      [13.0, 2.8],
      [-6.8, 7.8],
      [6.8, 7.8],
    ];
    for (const [ux, uz] of urnCoords) {
      const urn = createLaurelUrnMesh(0.95);
      urn.position.set(ux, 0.03, uz);
      this.group.add(urn);
      this.colliders.push({ x: ux, z: uz, r: 0.54 });
    }

    // Sylvana's lush garden corner tree & Nyxario's arcane books + Shadow Clone + Alchemion's potion stand
    const miniTree = createSacredTreeMesh(1.4, false);
    miniTree.scale.setScalar(0.54);
    miniTree.position.set(-12.2, 0.04, -0.5);
    this.group.add(miniTree);
    this.colliders.push({ x: -12.2, z: -0.5, r: 0.72 });

    // Arcane book stacks by Nyxario (-5.6, 6.2)
    const bookParts = [
      { g: PRIM.box(), c: 0x5c368a, p: [0, 0.14, 0], r: [0, 0.25, 0], s: [0.68, 0.22, 0.52] },
      { g: PRIM.box(), c: 0x8a4ec9, p: [0.02, 0.36, -0.02], r: [0, -0.15, 0], s: [0.62, 0.20, 0.48] },
      { g: PRIM.box(), c: 0xf2c14e, p: [0, 0.55, 0], r: [0, 0.1, 0], s: [0.56, 0.18, 0.44] },
      { g: PRIM.box(), c: 0x3b2c5c, p: [0.82, 0.12, 0.22], r: [0, -0.4, 0], s: [0.58, 0.18, 0.46] },
    ];
    const bookStack = addOutline(new THREE.Mesh(mergeParts(bookParts), createVertexToonMat()), 0.036, INK_HEX);
    bookStack.position.set(-5.7, 0.04, 6.25);
    this.group.add(bookStack);

    // Resting Shadow Clone beside Nyxario
    const nyxClone = createShadowCloneModel(getStarterWeapon('nyxario', false), false);
    nyxClone.root.position.set(-5.35, 0.04, 4.95);
    nyxClone.root.rotation.y = 0.55;
    nyxClone.root.scale.setScalar(0.84);
    if (nyxClone.hpBg) nyxClone.hpBg.visible = false;
    this.group.add(nyxClone.root);
    this.nyxClone = nyxClone;

    // Alchemion's little potion rack beside his spot (5.9, 6.1)
    const alchTableParts = [
      { g: PRIM.box(), c: 0xe6d7b8, p: [0, 0.42, 0], s: [1.35, 0.84, 0.72] },
      { g: PRIM.box(), c: 0xf2c14e, p: [0, 0.88, 0], s: [1.46, 0.12, 0.82] },
      { g: PRIM.octa(), c: 0xff5400, p: [-0.42, 1.12, 0], s: [0.16, 0.26, 0.16] },
      { g: PRIM.octa(), c: 0x7ef5ff, p: [-0.12, 1.14, 0.08], s: [0.16, 0.26, 0.16] },
      { g: PRIM.octa(), c: 0x56f07a, p: [0.18, 1.12, -0.06], s: [0.16, 0.26, 0.16] },
      { g: PRIM.octa(), c: 0x38d9ff, p: [0.46, 1.14, 0.04], s: [0.16, 0.26, 0.16] },
    ];
    const alchRack = addOutline(new THREE.Mesh(mergeParts(alchTableParts), createVertexToonMat()), 0.04, INK_HEX);
    alchRack.position.set(6.05, 0.04, 6.1);
    alchRack.rotation.y = -0.35;
    this.group.add(alchRack);
    this.colliders.push({ x: 6.05, z: 6.1, r: 0.72 });

    // Miniature resting Celestial Turret beside Hefaestion (11.65, 5.4)
    const hefTurret = createCelestialTurretModel(true, false);
    hefTurret.root.position.set(11.65, 0.04, 5.4);
    hefTurret.root.scale.setScalar(0.76);
    if (hefTurret.hpBg) hefTurret.hpBg.visible = false;
    this.group.add(hefTurret.root);
    this.colliders.push({ x: 11.65, z: 5.4, r: 0.62 });
    this.hefaestionPropTurret = hefTurret;

    // Broken columns & mint crystal clusters around hall perimeter
    const broken1 = createBrokenColumnMesh(1.38);
    broken1.position.set(-14.6, 0.04, 7.4);
    broken1.rotation.y = 0.4;
    const broken2 = createBrokenColumnMesh(1.48);
    broken2.position.set(14.6, 0.04, -7.2);
    broken2.rotation.y = -0.5;
    this.group.add(broken1, broken2);

    const crystalSpots = [
      [-1.35, -3.55, 0.68],
      [1.35, -3.55, 0.62],
      [6.9, -3.45, 0.72],
      [-7.2, 7.6, 0.75],
      [7.4, 7.6, 0.72],
    ];
    crystalSpots.forEach(([cx, cz, sc], idx) => {
      const cr = createCrystalClusterMesh(sc);
      cr.position.set(cx, 0.03, cz);
      this.group.add(cr);
      this.floatingCrystals.push({ mesh: cr, baseY: 0.03, phase: idx * 1.3 });
    });

    // Floating puffy Olympus clouds drifting gently around the floating Acropolis
    const cloudSpots = [
      [-18.8, -1.1, -6.5, 1.4],
      [19.2, -1.2, -5.8, 1.5],
      [-18.2, -1.4, 6.2, 1.3],
      [18.6, -1.2, 6.6, 1.45],
      [0.0, -1.5, -13.6, 1.6],
      [-8.5, -1.5, 12.6, 1.35],
      [9.2, -1.5, 12.8, 1.4],
    ];
    cloudSpots.forEach(([cx, cy, cz, sc], idx) => {
      const cl = createCloudClusterMesh(sc);
      cl.position.set(cx, cy, cz);
      this.group.add(cl);
      this.clouds.push({ mesh: cl, baseY: cy, baseX: cx, phase: idx * 0.9 });
    });
  }

  _makeStationSign(key, accentColor) {
    const isLandmark = OVERVIEW_LANDMARK_KEYS.has(key);
    const style = isLandmark ? 'ethereal' : 'olympian';
    const sprite = createLobbySignSprite(locLobbySign(key), accentColor, style, this.uiTheme);
    this.localizedSigns.push({ sprite, key, accent: accentColor, style, isLandmark });
    return sprite;
  }

  _setLocalizedSignKey(sprite, key, accentColor) {
    if (!sprite) return;
    const isLandmark = OVERVIEW_LANDMARK_KEYS.has(key);
    const style = isLandmark ? 'ethereal' : 'olympian';
    const entry = this.localizedSigns.find((e) => e.sprite === sprite);
    if (entry) {
      if (entry.key === key && entry.accent === accentColor && entry.style === style) return;
      entry.key = key;
      entry.accent = accentColor;
      entry.style = style;
      entry.isLandmark = isLandmark;
    }
    updateLobbySignSprite(sprite, locLobbySign(key), accentColor, style, this.uiTheme);
  }

  setUiTheme(theme = 'day', save = null) {
    const next = ['day', 'hybrid', 'night'].includes(theme) ? theme : 'day';
    if (this.uiTheme === next) return;
    this.uiTheme = next;
    this.refreshLocalizedSigns(save);
  }

  /**
   * Keeps the Panoramic Overview clean (Proposal C): shows ONLY the 4 ethereal landmark inscriptions
   * (Forjador, Incursión, Jardín, Galería) when unobstructed, hides them while zoomed onto a God/Pet,
   * and reveals secondary Olympian station plaques when walking in Roaming mode.
   */
  syncSignVisibility(lobbyPhase = 'overview', hasFocus = false) {
    const isOverview = lobbyPhase === 'overview';
    const hideAll = Boolean(hasFocus) || lobbyPhase === 'cinematic';
    for (const entry of this.localizedSigns) {
      if (!entry.sprite) continue;
      if (hideAll) {
        entry.sprite.visible = false;
      } else if (isOverview) {
        entry.sprite.visible = entry.isLandmark || (entry.key === 'startHere' && !this.tutorialCompleted);
      } else {
        // In roaming mode, keep tutorial starter hint synced with tutorial state
        if (entry.key === 'startHere') {
          entry.sprite.visible = !this.tutorialCompleted;
        } else {
          entry.sprite.visible = true;
        }
      }
    }
    for (const petEntry of this.petNpcs.values()) {
      if (petEntry?.sign) {
        petEntry.sign.visible = !hideAll && !isOverview;
      }
    }
    for (const ware of this.merchantWares || []) {
      if (ware?.sign) {
        ware.sign.visible = !hideAll && !isOverview;
      }
    }
  }

  refreshLocalizedSigns(save = null) {
    for (const entry of this.localizedSigns) {
      updateLobbySignSprite(entry.sprite, locLobbySign(entry.key), entry.accent, entry.style || 'olympian', this.uiTheme);
    }
    for (const ware of this.merchantWares || []) {
      if (!ware.sign) continue;
      if (ware.sold) {
        updateLobbySignSprite(ware.sign, locLobbySign('sold'), '#9aa4b2', 'olympian', this.uiTheme);
      } else {
        const rInfo = locRarity(ware.weapon?.rarity || 'common');
        updateLobbySignSprite(ware.sign, `◈ ${ware.cost} · ${rInfo.label}`, rInfo.color, 'olympian', this.uiTheme);
      }
    }
    if (save) {
      // Force pet sign rebuild so theme updates apply to pet plaques immediately
      for (const petEntry of this.petNpcs.values()) {
        if (petEntry) petEntry.stateKey = '__theme_refresh__';
      }
      this.syncAllPets(save);
    }
  }

  _buildStations() {
    // 1) Grand Campaign Ascension Portal (North Center)
    const portal = createPortalMesh('default');
    portal.position.set(this.campaignPortalPos.x, 0.04, this.campaignPortalPos.z);
    portal.scale.setScalar(1.16);
    this.group.add(portal);
    const pSign = this._makeStationSign('campaign', '#4ff0b8');
    pSign.position.set(this.campaignPortalPos.x, 3.85, this.campaignPortalPos.z);
    this.group.add(pSign);
    this.campaignPortal = { mesh: portal, sign: pSign, x: this.campaignPortalPos.x, z: this.campaignPortalPos.z };

    // 2) Difficulty & Torment Pedestal (Left of Campaign Portal)
    const diffPed = createDifficultyPedestalMesh('normal', 0);
    diffPed.position.set(this.difficultyPedestalPos.x, 0.03, this.difficultyPedestalPos.z);
    this.group.add(diffPed);
    const dSign = this._makeStationSign('difficulty', '#ffaa2b');
    dSign.position.set(this.difficultyPedestalPos.x, 3.35, this.difficultyPedestalPos.z);
    this.group.add(dSign);
    this.difficultyPedestal = {
      mesh: diffPed,
      sign: dSign,
      x: this.difficultyPedestalPos.x,
      z: this.difficultyPedestalPos.z,
    };
    this.colliders.push({ x: this.difficultyPedestalPos.x, z: this.difficultyPedestalPos.z, r: 0.95 });

    // 3) Infinite Tower Obelisk Portal (Right of Campaign Portal)
    this.towerObeliskAnchor = new THREE.Group();
    this.towerObeliskAnchor.position.set(this.towerObeliskPos.x, 0.03, this.towerObeliskPos.z);
    this.group.add(this.towerObeliskAnchor);
    const tSign = this._makeStationSign('tower', '#c77dff');
    tSign.position.set(this.towerObeliskPos.x, 4.15, this.towerObeliskPos.z);
    this.group.add(tSign);
    this.towerSign = tSign;
    this.colliders.push({ x: this.towerObeliskPos.x, z: this.towerObeliskPos.z, r: 1.05 });

    // 4) Supreme Forger Station ("Estación de Forja — El Forjador Supremo de los Dioses")
    const forger = createSupremeForgerNpcMesh();
    forger.position.set(this.forgerPos.x, 0.03, this.forgerPos.z);
    forger.rotation.y = 0.52;
    this.group.add(forger);
    const fSign = this._makeStationSign('forger', '#ffb703');
    fSign.position.set(this.forgerPos.x, 3.65, this.forgerPos.z);
    this.group.add(fSign);

    // Golden floor circle right in front of the anvil where the God stands during the Forging Cinematic!
    const forgeCircle = new THREE.Mesh(
      new THREE.PlaneGeometry(2.6, 2.6),
      new THREE.MeshBasicMaterial({
        map: getRuneRingTexture('#ffd15c'),
        transparent: true,
        opacity: 0.72,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      })
    );
    forgeCircle.rotation.x = -Math.PI / 2;
    forgeCircle.position.set(this.forgeSpot.x, 0.055, this.forgeSpot.z);
    this.group.add(forgeCircle);

    this.forgerStation = {
      mesh: forger,
      sign: fSign,
      forgeCircle,
      x: this.forgerPos.x,
      z: this.forgerPos.z,
    };
    this.colliders.push({ x: this.forgerPos.x, z: this.forgerPos.z, r: 1.85 });

    // 5) Evolving Prayer Statue ("Estatua de la Plegaria" — Unlock + 5 Upgrade Levels)
    this.prayerStatueAnchor = new THREE.Group();
    this.prayerStatueAnchor.position.set(this.prayerStatuePos.x, 0.03, this.prayerStatuePos.z);
    this.prayerStatueAnchor.rotation.y = 1.25;
    this.group.add(this.prayerStatueAnchor);
    const sSign = this._makeStationSign('prayer', '#63e6be');
    sSign.position.set(this.prayerStatuePos.x, 4.15, this.prayerStatuePos.z);
    this.group.add(sSign);
    this.prayerSign = sSign;
    this.colliders.push({ x: this.prayerStatuePos.x, z: this.prayerStatuePos.z, r: 1.48 });

    // 6) Pantheon Chronicles Notice Board (North-East)
    const board = createPantheonBoardMesh();
    board.position.set(this.boardPos.x, 0.03, this.boardPos.z);
    board.rotation.y = -0.22;
    this.group.add(board);
    const bSign = this._makeStationSign('chronicles', '#f2c14e');
    bSign.position.set(this.boardPos.x, 3.65, this.boardPos.z);
    this.group.add(bSign);
    this.pantheonBoard = { mesh: board, sign: bSign, x: this.boardPos.x, z: this.boardPos.z };
    this.colliders.push({ x: this.boardPos.x, z: this.boardPos.z, r: 1.25 });

    // 7) Pantheon Bazaar Physical Store Stall ("🛒 BAZAR DEL PANTEÓN" — East-North Terrace of Great Hall!)
    const bazaar = this._buildBazaarStallMesh();
    bazaar.position.set(this.storeStallPos.x, 0.03, this.storeStallPos.z);
    bazaar.rotation.y = -0.58;
    this.group.add(bazaar);
    const storeSign = this._makeStationSign('bazaar', '#ffd15c');
    storeSign.position.set(this.storeStallPos.x, 3.95, this.storeStallPos.z);
    this.group.add(storeSign);
    const storeHitBox = new THREE.Mesh(
      new THREE.CylinderGeometry(1.75, 1.75, 3.4, 8),
      new THREE.MeshBasicMaterial({ visible: false })
    );
    storeHitBox.position.set(this.storeStallPos.x, 1.7, this.storeStallPos.z);
    storeHitBox.userData.lobbyStationId = 'store';
    this.group.add(storeHitBox);
    this.storeStall = {
      mesh: bazaar,
      sign: storeSign,
      hitMesh: storeHitBox,
      x: this.storeStallPos.x,
      z: this.storeStallPos.z,
    };
    this.raycastMeshes.push(storeHitBox);
    this.colliders.push({ x: this.storeStallPos.x, z: this.storeStallPos.z, r: 1.55 });

    // 8) Clean Olympic Decor in the East Wing of the Great Hall (leading directly into the open Shooting Gallery!)
    const eastPathTrim = new THREE.Mesh(new THREE.BoxGeometry(7.6, 0.025, 2.7), createToonMat(0xf2c14e));
    eastPathTrim.position.set(10.1, 0.024, 0.5);
    const eastPath = new THREE.Mesh(new THREE.BoxGeometry(7.5, 0.035, 2.3), createToonMat(0xf5efe0));
    eastPath.position.set(10.1, 0.03, 0.5);
    this.group.add(eastPathTrim, eastPath);

    const eastUrn = createLaurelUrnMesh(1.0);
    eastUrn.position.set(13.2, 0.03, -6.2);
    this.group.add(eastUrn);
    this.colliders.push({ x: 13.2, z: -6.2, r: 0.56 });

    const eastBrazier = createTempleBrazierMesh(0.86);
    eastBrazier.position.set(11.6, 0.03, 5.2);
    this.group.add(eastBrazier);
    this.braziers.push({ flame: eastBrazier.userData.flame, phase: 4.6 });
    this.colliders.push({ x: 11.6, z: 5.2, r: 0.56 });

    const eastCrystal = createCrystalClusterMesh(0.76);
    eastCrystal.position.set(12.6, 0.03, -4.6);
    this.group.add(eastCrystal);
    this.floatingCrystals.push({ mesh: eastCrystal, baseY: 0.03, phase: 5.2 });

    // 8) Side Archways: West -> "Jardín de Mascotas" (Hard clear) / East -> "Sala de Armas" (1st Campaign win)
    const makeLockSigil = (hexColor) => {
      const sg = new THREE.Group();
      const ring = new THREE.Mesh(
        new THREE.TorusGeometry(0.68, 0.075, 8, 20),
        new THREE.MeshBasicMaterial({
          color: hexColor,
          transparent: true,
          opacity: 0.92,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
        })
      );
      const core = new THREE.Mesh(
        new THREE.OctahedronGeometry(0.32, 0),
        new THREE.MeshBasicMaterial({
          color: 0xffffff,
          transparent: true,
          opacity: 0.9,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
        })
      );
      sg.add(ring, core);
      sg.position.set(0, 2.05, 0);
      sg.userData = { ring, core };
      return sg;
    };

    const archW = createLobbyArchwayMesh('garden');
    archW.position.set(this.gardenArchPos.x, 0.03, this.gardenArchPos.z);
    archW.rotation.y = Math.PI / 2;
    const lockW = makeLockSigil(0x52f29b);
    archW.add(lockW);
    if (archW.userData?.veil) archW.userData.veil.visible = true;
    this.group.add(archW);
    const wSign = this._makeStationSign('gardenLocked', '#ffaa2b');
    wSign.position.set(this.gardenArchPos.x + 0.4, 4.45, this.gardenArchPos.z);
    wSign.scale.set(4.5, 0.72, 1);
    this.group.add(wSign);
    this.archGarden = { mesh: archW, sign: wSign, lockSigil: lockW, x: this.gardenArchPos.x, z: this.gardenArchPos.z };

    const archE = createLobbyArchwayMesh('gallery');
    archE.position.set(this.galleryArchPos.x, 0.03, this.galleryArchPos.z);
    archE.rotation.y = -Math.PI / 2;
    const lockE = makeLockSigil(0xf2c14e);
    archE.add(lockE);
    if (archE.userData?.veil) archE.userData.veil.visible = true;
    this.group.add(archE);
    const eSign = this._makeStationSign('galleryLocked', '#ffd15c');
    eSign.position.set(this.galleryArchPos.x - 0.4, 4.45, this.galleryArchPos.z);
    eSign.scale.set(4.5, 0.72, 1);
    this.group.add(eSign);
    this.archGallery = { mesh: archE, sign: eSign, lockSigil: lockE, x: this.galleryArchPos.x, z: this.galleryArchPos.z };

    // 9) Permanent Tutorial Portal at the South Entrance of the Great Hall (replayable anytime!)
    const tutPortalMesh = createPortalMesh('victory');
    tutPortalMesh.position.set(this.tutorialPortalPos.x, 0.04, this.tutorialPortalPos.z);
    tutPortalMesh.scale.setScalar(0.76);
    this.group.add(tutPortalMesh);
    const tutSign = this._makeStationSign('tutorial', '#ffe066');
    tutSign.position.set(this.tutorialPortalPos.x, 2.95, this.tutorialPortalPos.z);
    this.group.add(tutSign);
    const tutHitBox = new THREE.Mesh(
      new THREE.CylinderGeometry(1.45, 1.45, 3.0, 8),
      new THREE.MeshBasicMaterial({ visible: false })
    );
    tutHitBox.position.set(this.tutorialPortalPos.x, 1.5, this.tutorialPortalPos.z);
    tutHitBox.userData.lobbyStationId = 'tutorial';
    this.group.add(tutHitBox);
    this.raycastMeshes.push(tutHitBox);
    this.tutorialPortal = {
      mesh: tutPortalMesh,
      sign: tutSign,
      hitMesh: tutHitBox,
      x: this.tutorialPortalPos.x,
      z: this.tutorialPortalPos.z,
    };

    // 10) Resplendent 3D Aurora over AURELIUS (guides brand-new players before Tutorial completion!)
    this._buildTutorialVisualGuides();
  }

  _buildTutorialVisualGuides() {
    // A) Resplendent Golden-Cyan Aurora Pillar & Halo directly over Aurelius (0.0, 4.4)
    const aurSpot = LOBBY_GOD_SPOTS.aurelius;
    const aurora = new THREE.Group();
    aurora.position.set(aurSpot.x, 0.05, aurSpot.z);

    const innerBeam = new THREE.Mesh(
      new THREE.CylinderGeometry(0.95, 1.48, 6.2, 20, 1, true),
      new THREE.MeshBasicMaterial({
        color: 0xffe066,
        transparent: true,
        opacity: 0.28,
        side: THREE.DoubleSide,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      })
    );
    innerBeam.position.y = 3.1;

    const outerCurtain = new THREE.Mesh(
      new THREE.CylinderGeometry(1.42, 1.98, 5.4, 20, 1, true),
      new THREE.MeshBasicMaterial({
        color: 0x4cc9f0,
        transparent: true,
        opacity: 0.20,
        side: THREE.DoubleSide,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      })
    );
    outerCurtain.position.y = 2.7;

    const groundHalo = new THREE.Mesh(
      new THREE.PlaneGeometry(4.4, 4.4),
      new THREE.MeshBasicMaterial({
        map: getRuneRingTexture('#ffe066'),
        transparent: true,
        opacity: 0.92,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      })
    );
    groundHalo.rotation.x = -Math.PI / 2;
    groundHalo.position.y = 0.04;

    const haloRingA = new THREE.Mesh(
      new THREE.TorusGeometry(1.55, 0.06, 8, 28),
      new THREE.MeshBasicMaterial({
        color: 0xffe066,
        transparent: true,
        opacity: 0.85,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      })
    );
    haloRingA.position.y = 1.65;
    haloRingA.rotation.x = Math.PI * 0.42;

    const haloRingB = new THREE.Mesh(
      new THREE.TorusGeometry(1.85, 0.05, 8, 28),
      new THREE.MeshBasicMaterial({
        color: 0x63f5d0,
        transparent: true,
        opacity: 0.72,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      })
    );
    haloRingB.position.y = 2.35;
    haloRingB.rotation.x = -Math.PI * 0.38;

    const motes = new THREE.Group();
    const moteGeo = new THREE.OctahedronGeometry(0.11, 0);
    for (let i = 0; i < 10; i++) {
      const m = new THREE.Mesh(
        moteGeo,
        new THREE.MeshBasicMaterial({
          color: i % 2 === 0 ? 0xffe066 : 0x7ef5ff,
          transparent: true,
          opacity: 0.92,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
        })
      );
      const a = (i / 10) * Math.PI * 2;
      const r = 1.15 + (i % 3) * 0.25;
      m.position.set(Math.cos(a) * r, 0.5 + (i / 10) * 4.0, Math.sin(a) * r);
      m.userData = { angle: a, rad: r, phase: i * 0.62 };
      motes.add(m);
    }

    const startSign = this._makeStationSign('startHere', '#ffe066');
    startSign.position.set(0, 4.15, 0);
    startSign.scale.set(3.8, 0.68, 1);

    aurora.add(innerBeam, outerCurtain, groundHalo, haloRingA, haloRingB, motes, startSign);
    aurora.visible = false;
    this.group.add(aurora);
    this.aureliusAurora = {
      group: aurora,
      innerBeam,
      outerCurtain,
      groundHalo,
      haloRingA,
      haloRingB,
      motes,
      startSign,
    };

    // B) Glowing 3D Floor Guiding Arrow Pointer (points dynamically from Player toward the Tutorial Portal!)
    const ptrGroup = new THREE.Group();
    const arrowShape = new THREE.Shape();
    arrowShape.moveTo(0, 0.95);
    arrowShape.lineTo(0.68, -0.18);
    arrowShape.lineTo(0.28, -0.18);
    arrowShape.lineTo(0.28, -0.78);
    arrowShape.lineTo(-0.28, -0.78);
    arrowShape.lineTo(-0.28, -0.18);
    arrowShape.lineTo(-0.68, -0.18);
    arrowShape.closePath();
    const arrowGeo = new THREE.ExtrudeGeometry(arrowShape, { depth: 0.14, bevelEnabled: false });
    arrowGeo.rotateX(-Math.PI / 2);
    const ptrMain = addOutline(
      new THREE.Mesh(
        arrowGeo,
        new THREE.MeshBasicMaterial({
          color: 0xffd15c,
          transparent: true,
          opacity: 0.96,
        })
      ),
      0.06,
      INK_HEX
    );
    ptrMain.position.y = 0.08;
    const ptrRim = new THREE.Mesh(
      arrowGeo.clone(),
      new THREE.MeshBasicMaterial({
        color: 0x38d9f5,
        transparent: true,
        opacity: 0.65,
        depthWrite: false,
      })
    );
    ptrRim.scale.set(1.24, 0.7, 1.24);
    ptrRim.position.y = 0.0;
    ptrGroup.add(ptrRim, ptrMain);
    ptrGroup.visible = false;
    this.group.add(ptrGroup);
    this.tutorialGuidePointer = { group: ptrGroup, main: ptrMain, rim: ptrRim };

    // C) Radiant Aurora Beacon over the North Portal while guiding player into the Tutorial Dungeon
    const pBeacon = new THREE.Group();
    pBeacon.position.set(this.campaignPortalPos.x, 0.06, this.campaignPortalPos.z);
    const pbCyl = new THREE.Mesh(
      new THREE.CylinderGeometry(1.55, 2.05, 6.0, 20, 1, true),
      new THREE.MeshBasicMaterial({
        color: 0xffe066,
        transparent: true,
        opacity: 0.24,
        side: THREE.DoubleSide,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      })
    );
    pbCyl.position.y = 3.0;
    const pbRing = new THREE.Mesh(
      new THREE.PlaneGeometry(5.2, 5.2),
      new THREE.MeshBasicMaterial({
        map: getRuneRingTexture('#ffe066'),
        transparent: true,
        opacity: 0.85,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      })
    );
    pbRing.rotation.x = -Math.PI / 2;
    pbRing.position.y = 0.04;
    pBeacon.add(pbCyl, pbRing);
    pBeacon.visible = false;
    this.group.add(pBeacon);
    this.tutorialPortalBeacon = { group: pBeacon, cyl: pbCyl, ring: pbRing };
  }

  // ==================== WALKABLE 3D PET GARDEN ISLAND ("JARDÍN DE MASCOTAS") ====================
  _buildPetGarden() {
    // 1) Sunlit Marble & Gold Garden Bridge spanning from West Archway (-14.6) to Pet Garden Island (-19.6)
    const bridgeDeck = addOutline(
      new THREE.Mesh(new THREE.BoxGeometry(6.4, 0.48, 3.85), createToonMat(0xf1e6cc)),
      0.08,
      INK_HEX
    );
    bridgeDeck.position.set(-17.1, -0.22, 0.3);
    bridgeDeck.receiveShadow = true;
    const bridgeCarpet = new THREE.Mesh(new THREE.BoxGeometry(6.4, 0.04, 2.55), createToonMat(0xe5bd72));
    bridgeCarpet.position.set(-17.1, 0.035, 0.3);
    const bridgeRailN = addOutline(
      new THREE.Mesh(new THREE.BoxGeometry(5.6, 0.36, 0.28), createToonMat(0xf2c14e)),
      0.05,
      INK_HEX
    );
    bridgeRailN.position.set(-17.1, 0.20, -1.52);
    const bridgeRailS = addOutline(
      new THREE.Mesh(new THREE.BoxGeometry(5.6, 0.36, 0.28), createToonMat(0xf2c14e)),
      0.05,
      INK_HEX
    );
    bridgeRailS.position.set(-17.1, 0.20, 2.12);
    this.group.add(bridgeDeck, bridgeCarpet, bridgeRailN, bridgeRailS);

    // 2) Floating Chamfered Emerald & Ivory-Marble Pet Garden Island (centered at x = -27.4)
    const cx = -27.4;
    const rx = 9.4;
    const rz = 10.2;
    const ch = 2.2;
    const gShape = new THREE.Shape();
    gShape.moveTo(-rx + ch, -rz);
    gShape.lineTo(rx - ch, -rz);
    gShape.lineTo(rx, -rz + ch);
    gShape.lineTo(rx, rz - ch);
    gShape.lineTo(rx - ch, rz);
    gShape.lineTo(-rx + ch, rz);
    gShape.lineTo(-rx, rz - ch);
    gShape.lineTo(-rx, -rz + ch);
    gShape.closePath();

    const gDeckGeo = new THREE.ExtrudeGeometry(gShape, {
      depth: 0.48,
      bevelEnabled: true,
      bevelThickness: 0.12,
      bevelSize: 0.12,
      bevelSegments: 1,
    });
    gDeckGeo.rotateX(Math.PI / 2);
    const gDeck = addOutline(new THREE.Mesh(gDeckGeo, createToonMat(0xf1e6cc)), 0.11, INK_HEX);
    gDeck.position.set(cx, -0.10, 0);
    gDeck.receiveShadow = true;
    this.group.add(gDeck);

    // Lush sunlit emerald meadow inlay
    const mShape = new THREE.Shape();
    const mrx = 8.45;
    const mrz = 9.05;
    const mch = 1.65;
    mShape.moveTo(-mrx + mch, -mrz);
    mShape.lineTo(mrx - mch, -mrz);
    mShape.lineTo(mrx, -mrz + mch);
    mShape.lineTo(mrx, mrz - mch);
    mShape.lineTo(mrx - mch, mrz);
    mShape.lineTo(-mrx + mch, mrz);
    mShape.lineTo(-mrx, mrz - mch);
    mShape.lineTo(-mrx, -mrz + mch);
    mShape.closePath();
    const mGeo = new THREE.ShapeGeometry(mShape);
    mGeo.rotateX(-Math.PI / 2);
    const mUv = mGeo.attributes.uv;
    for (let i = 0; i < mUv.count; i++) {
      mUv.setXY(i, (mUv.getX(i) + mrx) / (mrx * 2), (mUv.getY(i) + mrz) / (mrz * 2));
    }
    const meadow = new THREE.Mesh(mGeo, new THREE.MeshToonMaterial({ map: createGardenFloorTexture() }));
    meadow.position.set(cx, 0.028, 0);
    meadow.receiveShadow = true;
    this.group.add(meadow);

    // Matching golden cornice + Acropolis rocky underside
    const gCornGeo = new THREE.ExtrudeGeometry(gShape, { depth: 0.34, bevelEnabled: false });
    gCornGeo.rotateX(Math.PI / 2);
    gCornGeo.scale(0.985, 1.0, 0.985);
    const gCorn = addOutline(new THREE.Mesh(gCornGeo, createToonMat(0xe6b95c)), 0.10, INK_HEX);
    gCorn.position.set(cx, -0.58, 0);
    this.group.add(gCorn);

    const gCliffGeo = new THREE.ExtrudeGeometry(gShape, {
      depth: 1.5,
      bevelEnabled: true,
      bevelThickness: 0.18,
      bevelSize: 0.1,
      bevelSegments: 1,
    });
    gCliffGeo.rotateX(Math.PI / 2);
    gCliffGeo.scale(0.93, 1.0, 0.92);
    const gCliff = addOutline(new THREE.Mesh(gCliffGeo, createToonMat(0x8e745c)), 0.11, INK_HEX);
    gCliff.position.set(cx, -0.94, 0);
    this.group.add(gCliff);

    // Stepping-stone marble paths connecting Bridge -> Mystical Tree -> 4 Dispersed Pet Spots
    const stones = [
      [-19.8, 0.3, 1.4],
      [-21.4, 0.3, 1.2],
      [-23.1, 0.3, 1.2],
      [-22.2, -2.2, 0.95],
      [-22.6, -3.7, 0.95],
      [-22.2, 2.8, 0.95],
      [-22.6, 4.1, 0.95],
      [-30.2, -2.8, 0.95],
      [-31.2, -4.0, 0.95],
      [-30.2, 2.8, 0.95],
      [-31.2, 4.0, 0.95],
      [-27.5, -3.5, 0.92],
      [-27.5, -4.9, 0.92],
      [-30.4, 0.2, 0.96],
      [-31.8, 0.2, 1.0],
    ];
    for (const [sx, sz, sr] of stones) {
      const st = new THREE.Mesh(
        new THREE.CylinderGeometry(sr * 0.72, sr * 0.78, 0.04, 8),
        createToonMat(0xf4ecd6)
      );
      st.position.set(sx, 0.038, sz);
      this.group.add(st);
    }

    // 2b) Petalia's Secret Celestial Bloom Glade (rose-marble dais + 6 inlaid golden petals on West edge of Garden!)
    const petaliaSpot = LOBBY_GOD_SPOTS.petalia;
    const gladeGroup = new THREE.Group();
    gladeGroup.position.set(petaliaSpot.x, 0.034, petaliaSpot.z);
    const gladeDais = addOutline(
      new THREE.Mesh(new THREE.CylinderGeometry(1.75, 1.92, 0.08, 12), createToonMat(0xf2a6c1)),
      0.04,
      INK_HEX
    );
    gladeDais.position.y = 0.04;
    const gladeRim = new THREE.Mesh(
      new THREE.RingGeometry(1.42, 1.66, 24),
      new THREE.MeshBasicMaterial({ color: 0xf5c85b, side: THREE.DoubleSide, transparent: true, opacity: 0.75, depthWrite: false })
    );
    gladeRim.rotation.x = -Math.PI / 2;
    gladeRim.position.y = 0.086;
    gladeGroup.add(gladeDais, gladeRim);
    // Decorative pastel-magenta blossoms framing the hidden goddess's glade
    for (let k = 0; k < 6; k++) {
      const a = (k / 6) * Math.PI * 2 + 0.5;
      const fx = Math.cos(a) * 1.92;
      const fz = Math.sin(a) * 1.92;
      if (fx > 1.0 && Math.abs(fz) < 1.1) continue; // Keep front approach completely open!
      const blossom = new THREE.Mesh(
        new THREE.IcosahedronGeometry(0.24, 0),
        createToonMat(k % 2 === 0 ? 0xe83f8c : 0xf5c85b, 0x762b55, 0.16)
      );
      blossom.position.set(fx, 0.22, fz);
      gladeGroup.add(blossom);
    }
    this.group.add(gladeGroup);

    // 3) Colossal Mystical Sacred Tree at the heart of the Pet Garden!
    const tree = createMysticalGardenTreeMesh();
    tree.position.set(this.gardenTreePos.x, 0.03, this.gardenTreePos.z);
    this.group.add(tree);
    this.gardenTree = tree;
    this.colliders.push({ x: this.gardenTreePos.x, z: this.gardenTreePos.z, r: 2.05 });

    const treeSign = this._makeStationSign('tree', '#63f0c8');
    treeSign.position.set(this.gardenTreePos.x, 7.1, this.gardenTreePos.z);
    this.group.add(treeSign);

    // 4) Pet Sanctuary Roster Pedestal at the Garden Entrance
    const ped = createPetSanctuaryPedestalMesh();
    ped.position.set(this.petBoardPos.x, 0.03, this.petBoardPos.z);
    ped.rotation.y = 0.55;
    this.group.add(ped);
    this.petSanctuaryPedestal = ped;
    this.colliders.push({ x: this.petBoardPos.x, z: this.petBoardPos.z, r: 0.85 });

    const pedSign = this._makeStationSign('pets', '#ffd15c');
    pedSign.position.set(this.petBoardPos.x, 2.85, this.petBoardPos.z);
    this.group.add(pedSign);

    // 5) Sparkling Turquoise Lotus Pond (beside Quelonio's garden spot)
    const pond = createPetGardenPondMesh();
    pond.position.set(-29.2, 0.04, 6.4);
    pond.scale.setScalar(0.86);
    this.group.add(pond);
    this.gardenPond = pond;

    // 6) Lush Flora Clusters, Flowerbeds, Mystical Lanterns & Floating Fireflies!
    const floraSpots = [
      [-19.8, -6.8, 1],
      [-25.4, -8.0, 0],
      [-29.6, -8.0, 2],
      [-34.6, -7.4, 3],
      [-35.1, -3.1, 1],
      [-35.1, 3.3, 2],
      [-27.4, 7.9, 1],
      [-19.8, 7.1, 0],
      [-20.2, 3.3, 3],
    ];
    floraSpots.forEach(([fx, fz, v]) => {
      const fl = createGardenFloraClusterMesh(v);
      fl.position.set(fx, 0.03, fz);
      fl.rotation.y = v * 1.1;
      this.group.add(fl);
    });

    // Floating mystical garden fireflies/magic motes
    const ffCols = [0x63f0c8, 0xffd15c, 0xf48fb1, 0x7ef5ff];
    for (let i = 0; i < 16; i++) {
      const mat = new THREE.MeshBasicMaterial({
        color: ffCols[i % ffCols.length],
        transparent: true,
        opacity: 0.85,
      });
      const ff = new THREE.Mesh(new THREE.OctahedronGeometry(0.11, 0), mat);
      const bx = -20.5 - ((i * 3.7) % 14.0);
      const bz = -6.8 + ((i * 5.3) % 13.6);
      const by = 1.2 + (i % 4) * 0.75;
      ff.position.set(bx, by, bz);
      this.group.add(ff);
      this.gardenFireflies.push({ mesh: ff, bx, by, bz, phase: i * 0.9 });
    }

    // Soft floating clouds framing the Garden Island
    const gClouds = [
      [-39.2, -1.6, -5.5, 1.35],
      [-38.8, -1.2, 6.8, 1.25],
      [-27.0, -2.0, -13.0, 1.4],
      [-26.5, -1.8, 13.2, 1.3],
    ];
    for (const [x, y, z, s] of gClouds) {
      const cl = createCloudClusterMesh(s);
      cl.position.set(x, y, z);
      this.group.add(cl);
      this.clouds.push({ mesh: cl, baseY: y, baseX: x, phase: Math.random() * 6.28 });
    }
  }

  // ==================== WALKABLE 3D SHOOTING GALLERY ISLAND ("GALERÍA DE TIRO Y ARMERÍA") ====================
  _buildShootingGallery() {
    // 1) Sunlit Marble & Gold East Bridge spanning from East Archway (14.6) to Shooting Gallery Island (19.6)
    const bridgeDeck = addOutline(
      new THREE.Mesh(new THREE.BoxGeometry(6.4, 0.48, 3.85), createToonMat(0xf1e6cc)),
      0.08,
      INK_HEX
    );
    bridgeDeck.position.set(17.1, -0.22, 0.5);
    bridgeDeck.receiveShadow = true;
    const bridgeCarpet = new THREE.Mesh(new THREE.BoxGeometry(6.4, 0.04, 2.55), createToonMat(0xe5bd72));
    bridgeCarpet.position.set(17.1, 0.035, 0.5);
    const bridgeRailN = addOutline(
      new THREE.Mesh(new THREE.BoxGeometry(5.6, 0.36, 0.28), createToonMat(0xf2c14e)),
      0.05,
      INK_HEX
    );
    bridgeRailN.position.set(17.1, 0.20, -1.32);
    const bridgeRailS = addOutline(
      new THREE.Mesh(new THREE.BoxGeometry(5.6, 0.36, 0.28), createToonMat(0xf2c14e)),
      0.05,
      INK_HEX
    );
    bridgeRailS.position.set(17.1, 0.20, 2.32);
    this.group.add(bridgeDeck, bridgeCarpet, bridgeRailN, bridgeRailS);

    // 2) Floating Chamfered Ivory-Marble & Armory Slate Shooting Gallery Island (centered at x = 27.5)
    const cx = 27.5;
    const rx = 9.4;
    const rz = 10.2;
    const ch = 2.2;
    const sShape = new THREE.Shape();
    sShape.moveTo(-rx + ch, -rz);
    sShape.lineTo(rx - ch, -rz);
    sShape.lineTo(rx, -rz + ch);
    sShape.lineTo(rx, rz - ch);
    sShape.lineTo(rx - ch, rz);
    sShape.lineTo(-rx + ch, rz);
    sShape.lineTo(-rx, rz - ch);
    sShape.lineTo(-rx, -rz + ch);
    sShape.closePath();

    const sDeckGeo = new THREE.ExtrudeGeometry(sShape, {
      depth: 0.48,
      bevelEnabled: true,
      bevelThickness: 0.12,
      bevelSize: 0.12,
      bevelSegments: 1,
    });
    sDeckGeo.rotateX(Math.PI / 2);
    const sDeck = addOutline(new THREE.Mesh(sDeckGeo, createToonMat(0xf1e6cc)), 0.11, INK_HEX);
    sDeck.position.set(cx, -0.10, 0);
    sDeck.receiveShadow = true;
    this.group.add(sDeck);

    // Sunlit limestone & tactical armory floor inlay
    const fShape = new THREE.Shape();
    const frx = 8.45;
    const frz = 9.05;
    const fch = 1.65;
    fShape.moveTo(-frx + fch, -frz);
    fShape.lineTo(frx - fch, -frz);
    fShape.lineTo(frx, -frz + fch);
    fShape.lineTo(frx, frz - fch);
    fShape.lineTo(frx - fch, frz);
    fShape.lineTo(-frx + fch, frz);
    fShape.lineTo(-frx, frz - fch);
    fShape.lineTo(-frx, -frz + fch);
    fShape.closePath();
    const fGeo = new THREE.ShapeGeometry(fShape);
    fGeo.rotateX(-Math.PI / 2);
    const fUv = fGeo.attributes.uv;
    for (let i = 0; i < fUv.count; i++) {
      fUv.setXY(i, (fUv.getX(i) + frx) / (frx * 2), (fUv.getY(i) + frz) / (frz * 2));
    }
    const galleryFloor = new THREE.Mesh(fGeo, new THREE.MeshToonMaterial({ map: createGalleryFloorTexture() }));
    galleryFloor.position.set(cx, 0.028, 0);
    galleryFloor.receiveShadow = true;
    this.group.add(galleryFloor);

    // Golden cornice & rocky Acropolis underside
    const sCornGeo = new THREE.ExtrudeGeometry(sShape, { depth: 0.34, bevelEnabled: false });
    sCornGeo.rotateX(Math.PI / 2);
    sCornGeo.scale(0.985, 1.0, 0.985);
    const sCorn = addOutline(new THREE.Mesh(sCornGeo, createToonMat(0xe6b95c)), 0.10, INK_HEX);
    sCorn.position.set(cx, -0.58, 0);
    this.group.add(sCorn);

    const sCliffGeo = new THREE.ExtrudeGeometry(sShape, {
      depth: 1.5,
      bevelEnabled: true,
      bevelThickness: 0.18,
      bevelSize: 0.1,
      bevelSegments: 1,
    });
    sCliffGeo.rotateX(Math.PI / 2);
    sCliffGeo.scale(0.93, 1.0, 0.92);
    const sCliff = addOutline(new THREE.Mesh(sCliffGeo, createToonMat(0x8a725d)), 0.11, INK_HEX);
    sCliff.position.set(cx, -0.94, 0);
    this.group.add(sCliff);

    // Golden-sand firing-range floor lane accent framing the Training Golem zone
    const rangeLane = new THREE.Mesh(new THREE.BoxGeometry(8.2, 0.028, 5.4), createToonMat(0xdfd3b8));
    rangeLane.position.set(30.8, 0.032, 3.1);
    const rangeLine = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.036, 5.2), createToonMat(0xff6b6b));
    rangeLine.position.set(27.2, 0.036, 3.1);
    const rangeBorderN = new THREE.Mesh(new THREE.BoxGeometry(8.2, 0.032, 0.12), createToonMat(0xf2c14e));
    rangeBorderN.position.set(30.8, 0.035, 0.45);
    const rangeBorderS = new THREE.Mesh(new THREE.BoxGeometry(8.2, 0.032, 0.12), createToonMat(0xf2c14e));
    rangeBorderS.position.set(30.8, 0.035, 5.75);
    this.group.add(rangeLane, rangeLine, rangeBorderN, rangeBorderS);

    // 3) Relocated Merchant of Olympus Counter & NPC (North-West of Gallery, facing South!)
    const counter = createMerchantCounterMesh();
    counter.position.set(this.merchantPos.x, 0.03, this.merchantPos.z);
    counter.rotation.y = 0;
    this.group.add(counter);

    const merchant = createMerchantNpcMesh();
    merchant.position.set(this.merchantPos.x, 0.03, this.merchantPos.z - 0.95);
    merchant.rotation.y = 0;
    this.group.add(merchant);

    const mSign = this._makeStationSign('merchant', '#ffd15c');
    mSign.position.set(this.merchantPos.x, 3.45, this.merchantPos.z - 0.4);
    this.group.add(mSign);
    this.merchantNpc = {
      counter,
      mesh: merchant,
      sign: mSign,
      x: this.merchantPos.x,
      z: this.merchantPos.z,
      quoteIdx: 0,
    };
    this.colliders.push({ x: this.merchantPos.x, z: this.merchantPos.z - 0.3, r: 1.55 });

    // 4) 2 Merchant Weapon Display Pedestals right in front of the Merchant Counter
    this.merchantWareAnchors = [];
    this.merchantPedestalSpots.forEach((spot, idx) => {
      const anchor = new THREE.Group();
      anchor.position.set(spot.x, 0.03, spot.z);
      this.group.add(anchor);
      this.merchantWareAnchors.push({ index: idx, x: spot.x, z: spot.z, anchor });
      this.colliders.push({ x: spot.x, z: spot.z, r: 0.78 });
    });

    // 5) Weapon Codex Lectern ("Libro / Códice de Armas" — South-West of Gallery)
    const codex = createWeaponCodexLecternMesh();
    codex.position.set(this.weaponCodexPos.x, 0.03, this.weaponCodexPos.z);
    codex.rotation.y = 0.48;
    this.group.add(codex);
    this.weaponCodexLectern = codex;
    this.colliders.push({ x: this.weaponCodexPos.x, z: this.weaponCodexPos.z, r: 1.05 });

    const cSign = this._makeStationSign('codex', '#ffd15c');
    cSign.position.set(this.weaponCodexPos.x, 3.25, this.weaponCodexPos.z);
    this.group.add(cSign);

    // 6) Weapon Forge Workbench ("Mesa de Forja · Próximamente" — North-East of Gallery)
    const forgeBench = createWeaponForgeBenchMesh();
    forgeBench.position.set(this.forgeBenchPos.x, 0.03, this.forgeBenchPos.z);
    forgeBench.rotation.y = 0;
    this.group.add(forgeBench);
    this.weaponForgeBench = forgeBench;
    this.colliders.push({ x: this.forgeBenchPos.x, z: this.forgeBenchPos.z, r: 1.65 });

    const fbSign = this._makeStationSign('forgeSoon', '#ffb703');
    fbSign.position.set(this.forgeBenchPos.x, 3.65, this.forgeBenchPos.z);
    this.group.add(fbSign);

    // 7) Shooting Range Bullseye Targets, Armory Weapon Racks, Braziers & Framing Clouds
    const targetSpots = [
      [34.6, 1.3, -Math.PI / 2 - 0.16],
      [34.6, 4.9, -Math.PI / 2 + 0.16],
    ];
    for (const [tx, tz, ry] of targetSpots) {
      const tgt = createShootingTargetMesh();
      tgt.position.set(tx, 0.03, tz);
      tgt.rotation.y = ry;
      this.group.add(tgt);
      this.colliders.push({ x: tx, z: tz, r: 0.62 });
    }

    const rack1 = createWeaponRackMesh();
    rack1.position.set(27.1, 0.03, -7.8);
    this.group.add(rack1);
    this.colliders.push({ x: 27.1, z: -7.8, r: 0.85 });

    const rack2 = createWeaponRackMesh();
    rack2.position.set(25.4, 0.03, 7.8);
    rack2.rotation.y = Math.PI;
    this.group.add(rack2);
    this.colliders.push({ x: 25.4, z: 7.8, r: 0.85 });

    const galleryBraziers = [
      [20.2, -7.2],
      [34.6, -7.2],
      [20.2, 7.2],
      [34.6, 7.2],
    ];
    galleryBraziers.forEach(([bx, bz], idx) => {
      const br = createTempleBrazierMesh(0.8);
      br.position.set(bx, 0.03, bz);
      this.group.add(br);
      this.braziers.push({ flame: br.userData.flame, phase: 2.1 + idx * 1.15 });
      this.colliders.push({ x: bx, z: bz, r: 0.54 });
    });

    const sClouds = [
      [39.4, -1.4, -5.6, 1.35],
      [39.0, -1.3, 6.4, 1.3],
      [27.5, -2.0, -13.0, 1.4],
      [27.8, -1.8, 13.2, 1.3],
    ];
    for (const [x, y, z, s] of sClouds) {
      const cl = createCloudClusterMesh(s);
      cl.position.set(x, y, z);
      this.group.add(cl);
      this.clouds.push({ mesh: cl, baseY: y, baseX: x, phase: Math.random() * 6.28 });
    }
  }

  setWeaponSkinResolver(fn) {
    this.weaponSkinResolver = typeof fn === 'function' ? fn : null;
  }

  /**
   * Refreshes the Merchant's 2 random rotating Essence weapons inside the Shooting Gallery.
   * Called each time the player enters the Pantheon Lobby!
   */
  refreshMerchantWares(save, forcedWeapons = null) {
    // Dispose any previous pedestal models cleanly
    for (const anchorEntry of this.merchantWareAnchors || []) {
      while (anchorEntry.anchor.children.length > 0) {
        const ch = anchorEntry.anchor.children[0];
        anchorEntry.anchor.remove(ch);
        this._disposeGroup(ch);
      }
    }
    this.merchantWares = [];

    const rolled =
      Array.isArray(forcedWeapons) && forcedWeapons.length > 0
        ? forcedWeapons.slice(0, 2).map((w) => ({ ...w }))
        : rollLobbyMerchantWeapons(save, 2);

    rolled.forEach((weapon, idx) => {
      const anchorEntry = this.merchantWareAnchors?.[idx];
      if (!anchorEntry || !weapon) return;
      const rInfo = locRarity(weapon.rarity || 'common');
      const cost = LOBBY_MERCHANT_PRICES[weapon.rarity] ?? LOBBY_MERCHANT_PRICES.common;
      const wSkinId =
        save?.getEquippedWeaponSkinId?.(weapon.id) ||
        (this.weaponSkinResolver ? this.weaponSkinResolver(weapon.id) : null) ||
        null;

      const pedestal = createMerchantWeaponPedestalMesh(rInfo.color);
      anchorEntry.anchor.add(pedestal);

      const wMesh = createWeaponMesh(weapon.id, weapon.color || rInfo.hex, weapon.type, weapon.rarity, wSkinId);
      wMesh.position.y = 1.42;
      wMesh.rotation.x = -0.22;
      wMesh.scale.setScalar(1.08);
      anchorEntry.anchor.add(wMesh);

      let skinAura = null;
      if (wSkinId) {
        skinAura = createWeaponPickupSkinAura(wSkinId, { isPedestal: true });
        if (skinAura) {
          skinAura.position.y = 1.42;
          anchorEntry.anchor.add(skinAura);
        }
      }

      const sign = createLobbySignSprite(`◈ ${cost} · ${rInfo.label}`, rInfo.color, 'olympian', this.uiTheme);
      sign.position.set(0, skinAura ? 2.86 : 2.45, 0);
      sign.scale.set(2.95, 0.54, 1);
      anchorEntry.anchor.add(sign);

      this.merchantWares.push({
        index: idx,
        x: anchorEntry.x,
        z: anchorEntry.z,
        anchor: anchorEntry.anchor,
        pedestal,
        wMesh,
        skinAura,
        weaponSkinId: wSkinId,
        sign,
        weapon,
        cost,
        sold: false,
        phase: idx * 2.4,
      });
    });
    return this.merchantWares;
  }

  markMerchantWareSold(index) {
    const ware = this.merchantWares[index];
    if (!ware || ware.sold) return false;
    ware.sold = true;
    if (ware.wMesh) {
      ware.anchor.remove(ware.wMesh);
      this._disposeGroup(ware.wMesh);
      ware.wMesh = null;
    }
    if (ware.skinAura) {
      ware.anchor.remove(ware.skinAura);
      this._disposeGroup(ware.skinAura);
      ware.skinAura = null;
    }
    if (ware.sign) {
      ware.anchor.remove(ware.sign);
      this._disposeGroup(ware.sign);
      const soldSign = createLobbySignSprite(locLobbySign('sold'), '#9aa4b2', 'olympian', this.uiTheme);
      soldSign.position.set(0, 2.25, 0);
      soldSign.scale.set(2.5, 0.46, 1);
      ware.anchor.add(soldSign);
      ware.sign = soldSign;
    }
    if (ware.pedestal?.userData?.ring?.material) {
      ware.pedestal.userData.ring.material.opacity = 0.18;
    }
    return true;
  }

  _buildTrainingDummy() {
    const pos = this.trainingDummyPos;
    this.trainingDummy = new LobbyTrainingDummy(pos.x, pos.z, this.group);
    const tSign = this._makeStationSign('dummy', '#ff6b6b');
    tSign.position.set(pos.x, 3.35, pos.z);
    this.group.add(tSign);
    this.trainingSign = tSign;
  }

  // ==================== SYNC PERSISTENT STATE (10 GODS, 4 PETS, STATUE, TOWER, DIFFICULTY, ISLAND LOCKS & TUTORIAL) ====================
  syncWithSave(save, activeRoamingGodId = null) {
    this.syncAllGods(save, activeRoamingGodId);
    this.syncAllPets(save);
    this.syncPrayerStatue(save);
    this.syncDifficultyVisuals(save);
    this.syncTowerObelisk(save);
    this.syncIslandLocksAndTutorial(save);
  }

  syncIslandLocksAndTutorial(save) {
    this.galleryUnlocked = Boolean(save?.isShootingGalleryUnlocked?.());
    this.gardenUnlocked = Boolean(save?.isPetGardenUnlocked?.());
    this.tutorialCompleted = Boolean(save?.isTutorialCompleted?.());

    if (this.archGallery) {
      if (this.archGallery.mesh?.userData?.veil) {
        this.archGallery.mesh.userData.veil.visible = !this.galleryUnlocked;
      }
      if (this.archGallery.lockSigil) {
        this.archGallery.lockSigil.visible = !this.galleryUnlocked;
      }
      if (this.archGallery.sign) {
        this._setLocalizedSignKey(
          this.archGallery.sign,
          this.galleryUnlocked ? 'gallery' : 'galleryLocked',
          this.galleryUnlocked ? '#4cc9f0' : '#ffd15c'
        );
        this.archGallery.sign.scale.set(this.galleryUnlocked ? 3.55 : 4.65, this.galleryUnlocked ? 0.64 : 0.72, 1);
      }
    }

    if (this.archGarden) {
      if (this.archGarden.mesh?.userData?.veil) {
        this.archGarden.mesh.userData.veil.visible = !this.gardenUnlocked;
      }
      if (this.archGarden.lockSigil) {
        this.archGarden.lockSigil.visible = !this.gardenUnlocked;
      }
      if (this.archGarden.sign) {
        this._setLocalizedSignKey(
          this.archGarden.sign,
          this.gardenUnlocked ? 'garden' : 'gardenLocked',
          this.gardenUnlocked ? '#52f29b' : '#ffaa2b'
        );
        this.archGarden.sign.scale.set(this.gardenUnlocked ? 3.55 : 4.65, this.gardenUnlocked ? 0.64 : 0.72, 1);
      }
    }

    // North portal displays "🎓 PORTAL TUTORIAL" until the player completes their first Tutorial!
    if (this.campaignPortal?.sign) {
      this._setLocalizedSignKey(
        this.campaignPortal.sign,
        this.tutorialCompleted ? 'campaign' : 'tutorialPortal',
        this.tutorialCompleted ? '#4ff0b8' : '#ffe066'
      );
    }
  }

  syncAllPets(save) {
    const selectedPetId = save.getSelectedPet ? save.getSelectedPet() : null;
    const lang = getLanguage();
    this.petRaycastMeshes.length = 0;

    for (const petId of PET_IDS) {
      const spot = LOBBY_PET_SPOTS[petId];
      const def = locPet(petId);
      if (!spot || !def) continue;

      const prog = save.getPetProgress(petId);
      const reqMet = save.isPetRequirementMet ? save.isPetRequirementMet(petId) : true;
      const equipped = prog.unlocked && selectedPetId === petId;
      const petSkinId = save.getEquippedPetSkinId ? save.getEquippedPetSkinId(petId) : null;
      const stateKey = `${lang}_${prog.unlocked ? 'U' : reqMet ? 'L' : 'G'}_${prog.level}_${prog.treeAwakened ? 1 : 0}_${equipped ? 'E' : 'I'}_${petSkinId || 'base'}`;

      let entry = this.petNpcs.get(petId);
      if (!entry || entry.stateKey !== stateKey) {
        if (entry) {
          (entry.group.parent || this.gardenGroup || this.group).remove(entry.group);
          this._disposeGroup(entry.group);
        }

        const wrap = new THREE.Group();
        wrap.position.set(spot.x, 0.03, spot.z);

        let model = null;
        if (!prog.unlocked) {
          // Dispersed stone statue awaiting lightning bolt awakening (1000 ◈)!
          model = { lockedStatue: true, group: createLockedPetStatueMesh(petId) };
          model.group.rotation.y = spot.facing;
          wrap.add(model.group);
        } else {
          // Awakened Garden marble terrace base
          const ped = new THREE.Mesh(
            new THREE.CylinderGeometry(0.84, 0.94, 0.16, 10),
            createToonMat(0xf1e6cc)
          );
          ped.position.y = 0.08;
          const ring = new THREE.Mesh(
            new THREE.PlaneGeometry(2.35, 2.35),
            new THREE.MeshBasicMaterial({
              map: getRuneRingTexture(equipped ? '#52f29b' : def.color),
              transparent: true,
              opacity: equipped ? 0.52 : 0.42,
              depthWrite: false,
              blending: THREE.AdditiveBlending,
            })
          );
          ring.rotation.x = -Math.PI / 2;
          ring.position.y = 0.05;
          wrap.add(ped, ring);

          if (!equipped) {
            model = createPetModel(petId, prog.level, prog.treeAwakened, petSkinId);
            model.root.position.y = 0.18;
            model.root.scale.setScalar(1.16);
            model.root.rotation.y = spot.facing;
            wrap.add(model.root);
          } else {
            model = { companionFollowing: true, ring };
          }
          model.ring = ring;
        }

        const labelText = !prog.unlocked
          ? !reqMet
            ? lang === 'en'
              ? `🔒 ${def.name} · Needs Petalia`
              : `🔒 ${def.name} · Req. Petalia`
            : `🔒 ${def.name} · 1000◈`
          : equipped
          ? `🐾 ${def.name} (${t('common.active')})`
          : `${def.icon} ${def.name} ${t('common.lvShort', { lv: prog.level })}${prog.treeAwakened ? ' 🌳' : ''}`;
        const sign = createLobbySignSprite(
          labelText,
          prog.unlocked ? def.color : !reqMet ? '#ff8fab' : '#a6b1c2',
          'olympian',
          this.uiTheme
        );
        sign.position.set(0, 2.35, 0);
        sign.scale.set(3.25, 0.59, 1);
        wrap.add(sign);

        // Generous clickable 3D hitbox directly over each Pet / Pet Statue for close-up inspection!
        const hitMesh = new THREE.Mesh(
          new THREE.CylinderGeometry(1.15, 1.15, 2.35, 10),
          new THREE.MeshBasicMaterial({ visible: false })
        );
        hitMesh.position.y = 1.1;
        hitMesh.userData.lobbyPetId = petId;
        wrap.add(hitMesh);

        wrap.traverse((obj) => {
          if (obj.isMesh) obj.castShadow = false;
        });
        (this.gardenGroup || this.group).add(wrap);
        entry = {
          id: petId,
          group: wrap,
          model,
          spot,
          sign,
          hitMesh,
          stateKey,
          unlocked: prog.unlocked,
          equipped,
          inspectTimer: 0,
          inspectDuration: 0.9,
          phase: Math.random() * 6.28,
        };
        this.petNpcs.set(petId, entry);
      }

      if (entry.hitMesh) {
        this.petRaycastMeshes.push(entry.hitMesh);
      }
    }
  }

  syncAllGods(save, activeRoamingGodId = null, keepStatueGodId = null) {
    this.raycastMeshes.length = 0;

    for (const godId of GOD_IDS) {
      const spot = LOBBY_GOD_SPOTS[godId];
      if (!spot) continue;
      const forceStatue = keepStatueGodId === godId;
      const unlocked = !forceStatue && save.isGodUnlocked(godId);
      const unlockSt = save.getGodUnlockStatus ? save.getGodUnlockStatus(godId) : { taskMet: true, canPurchase: false };
      const readyState = forceStatue || unlockSt.canPurchase
        ? 'ready_to_buy'
        : unlockSt.taskMet
        ? 'task_met'
        : 'task_locked';
      const prog = save.getGodProgress(godId);
      const skinId = save.getEquippedSkinId ? save.getEquippedSkinId(godId) : null;
      const visualAsc = save.getEffectiveVisualAscended ? save.getEffectiveVisualAscended(godId) : Boolean(prog.ascended);
      const wDefPreview = getStarterWeapon(godId, prog.weaponUpgraded);
      const wSkinId = save.getEquippedWeaponSkinId ? save.getEquippedWeaponSkinId(wDefPreview.id) : null;
      const stateKey = `${unlocked ? 'U' : readyState}_${prog.level}_${prog.weaponUpgraded ? 1 : 0}_${visualAsc ? 1 : 0}_${skinId || 'base'}_${wSkinId || 'base'}`;

      let entry = this.godNpcs.get(godId);
      if (!entry || entry.stateKey !== stateKey) {
        if (entry) {
          this.group.remove(entry.group);
          this._disposeGroup(entry.group);
        }

        const wrap = new THREE.Group();
        wrap.position.set(spot.x, 0.04, spot.z);

        let model = null;
        if (!unlocked) {
          const baseW = getStarterWeapon(godId, false);
          const sealCol =
            readyState === 'ready_to_buy'
              ? '#ffe57f'
              : readyState === 'task_met'
              ? '#ffd15c'
              : godId === 'petalia'
              ? '#ff70a6'
              : godId === 'alchemion'
              ? '#9e52ff'
              : '#8ea0b8';
          const statue = createLockedGodStatueMesh(godId, sealCol, baseW, readyState);
          statue.rotation.y = spot.facing;
          wrap.add(statue);
          model = { group: statue, root: statue, lockedStatue: true };
        } else {
          model = createGodModel(godId, visualAsc, skinId);
          model.root.rotation.y = spot.facing;
          // Equip visual starter weapon (base, Lv.5 forged, or equipped Weapon Skin!) in right hand!
          const wDef = getStarterWeapon(godId, prog.weaponUpgraded);
          const wMesh = createWeaponMesh(wDef.id, wDef.color, wDef.type, wDef.rarity, wSkinId);
          if (godId === 'nyxario' && (wSkinId === 'wskin_nyxario_eclipse' || skinId === 'nyxario_eclipse')) {
            wMesh.rotation.set(0.16, 0.36, 0.08);
          }
          model.weaponPivot.add(wMesh);
          if (
            godId === 'nyxario' &&
            model.offhandWeaponPivot &&
            (wSkinId === 'wskin_nyxario_eclipse' || (skinId === 'nyxario_eclipse' && visualAsc))
          ) {
            const offMesh = createWeaponMesh(wDef.id, wDef.color, wDef.type, wDef.rarity, wSkinId);
            offMesh.rotation.set(0.16, -0.36, -0.08);
            model.offhandWeaponPivot.add(offMesh);
            model.offhandWeaponPivot.visible = true;
          }
          if (godId === 'alchemion' && model.runeOrbGroup2) {
            model.runeOrbGroup2.visible = prog.level >= 4;
          }
          wrap.add(model.root);
        }

        // Subtle golden hover/selection disc under each god (or gold/violet seal ring for locked statues)
        const hoverRing = new THREE.Mesh(
          new THREE.PlaneGeometry(2.5, 2.5),
          new THREE.MeshBasicMaterial({
            map: getRuneRingTexture(
              unlocked ? '#ffd15c' : readyState === 'ready_to_buy' ? '#ffe57f' : readyState === 'task_met' ? '#ffd15c' : '#9e52ff'
            ),
            transparent: true,
            opacity: readyState === 'ready_to_buy' && !unlocked ? 0.42 : 0.25,
            depthWrite: false,
            blending: THREE.AdditiveBlending,
          })
        );
        hoverRing.rotation.x = -Math.PI / 2;
        hoverRing.position.y = 0.03;
        wrap.add(hoverRing);

        // Generous invisible cylinder hitbox for reliable 3D click selection in panoramic overview!
        const hitMesh = new THREE.Mesh(
          new THREE.CylinderGeometry(1.05, 1.05, 2.75, 10),
          new THREE.MeshBasicMaterial({ visible: false })
        );
        hitMesh.position.y = 1.35;
        hitMesh.userData.lobbyGodId = godId;
        wrap.add(hitMesh);

        wrap.traverse((obj) => {
          if (obj.isMesh) obj.castShadow = false;
        });
        this.group.add(wrap);
        entry = {
          id: godId,
          group: wrap,
          model,
          spot,
          hoverRing,
          hitMesh,
          stateKey,
          unlocked,
          readyState,
          readyToBuy: !unlocked && readyState === 'ready_to_buy',
          accentHex: GODS_DATA[godId]?.auraHex || GODS_DATA[godId]?.primaryHex || 0xffd15c,
          particleTimer: (GOD_IDS.indexOf(godId) % 5) * 0.09,
          shakeIntensity: 0,
          statueInspectTimer: 0,
          awakenCelebrateTimer: 0,
          greetTimer: 0,
          greetDuration: 0.62,
          phase: GOD_IDS.indexOf(godId) * 0.85,
        };
        this.godNpcs.set(godId, entry);
      }

      // Hide the NPC when the player is actively controlling this God in roaming mode!
      const isRoamingThis = activeRoamingGodId === godId;
      entry.group.visible = !isRoamingThis;
      if (!isRoamingThis) {
        this.raycastMeshes.push(entry.hitMesh);
      }
    }

    // Re-register clickable 3D Lobby station hitboxes (Pantheon Bazaar & Shooting Gallery Tutorial Portal)
    if (this.storeStall?.hitMesh) {
      this.raycastMeshes.push(this.storeStall.hitMesh);
    }
    if (this.tutorialPortal?.hitMesh && save.isShootingGalleryUnlocked?.()) {
      this.raycastMeshes.push(this.tutorialPortal.hitMesh);
    }

    // Companion props in the Hall only materialize once their master God has been awakened!
    const nyxVisible = keepStatueGodId !== 'nyxario' && save.isGodUnlocked('nyxario');
    const nyxProg = save.getGodProgress('nyxario');
    const nyxSkinId = save.getEquippedSkinId ? save.getEquippedSkinId('nyxario') : null;
    const nyxVisualAsc = save.getEffectiveVisualAscended
      ? save.getEffectiveVisualAscended('nyxario')
      : Boolean(nyxProg.ascended);
    const nyxWDef = getStarterWeapon('nyxario', nyxProg.weaponUpgraded);
    const nyxWSkinId = save.getEquippedWeaponSkinId ? save.getEquippedWeaponSkinId(nyxWDef.id) : null;
    const nyxCloneKey = `${nyxProg.weaponUpgraded ? 1 : 0}_${nyxVisualAsc ? 1 : 0}_${nyxSkinId || 'base'}_${nyxWSkinId || 'base'}`;

    if (this._nyxCloneStateKey !== nyxCloneKey) {
      if (this.nyxClone?.root) {
        this.group.remove(this.nyxClone.root);
        this._disposeGroup(this.nyxClone.root);
      }
      const nextClone = createShadowCloneModel(nyxWDef, nyxVisualAsc, nyxSkinId, nyxWSkinId);
      nextClone.root.position.set(-5.35, 0.04, 4.95);
      nextClone.root.rotation.y = 0.55;
      nextClone.root.scale.setScalar(0.84);
      if (nextClone.hpBg) nextClone.hpBg.visible = false;
      nextClone.root.traverse((obj) => {
        if (obj.isMesh) obj.castShadow = false;
      });
      this.group.add(nextClone.root);
      this.nyxClone = nextClone;
      this._nyxCloneStateKey = nyxCloneKey;
    }
    if (this.nyxClone?.root) {
      this.nyxClone.root.visible = nyxVisible;
    }
    if (this.hefaestionPropTurret?.root) {
      this.hefaestionPropTurret.root.visible = keepStatueGodId !== 'hefaestion' && save.isGodUnlocked('hefaestion');
    }
  }

  setStatueShake(godId, intensity = 0) {
    const entry = this.godNpcs.get(godId);
    if (!entry) return;
    entry.shakeIntensity = intensity;
    if (intensity <= 0 && entry.model?.group?.userData?.statueRoot) {
      entry.model.group.userData.statueRoot.position.x = 0;
      entry.model.group.userData.statueRoot.position.z = 0;
    }
  }

  triggerGodCelebrate(godId, duration = 0.72) {
    const entry = this.godNpcs.get(godId);
    if (entry) entry.awakenCelebrateTimer = duration;
  }

  triggerGodGreet(godId, duration = 0.62) {
    const entry = this.godNpcs.get(godId);
    if (!entry) return;
    if (entry.unlocked) {
      entry.greetDuration = duration;
      entry.greetTimer = duration;
    } else {
      entry.statueInspectTimer = 0.55;
    }
  }

  triggerPetInspectAnim(petId, duration = 0.90) {
    const entry = this.petNpcs.get(petId);
    if (!entry) return;
    entry.inspectDuration = duration;
    entry.inspectTimer = duration;
  }

  syncPrayerStatue(save) {
    const st = save.getPrayerStatueState();
    const key = `${st.unlocked ? 'U' : 'L'}_${st.level}`;
    if (this.prayerStatueBuiltState === key && this.prayerStatueMesh) return;
    this.prayerStatueBuiltState = key;

    if (this.prayerStatueMesh) {
      this.prayerStatueAnchor.remove(this.prayerStatueMesh);
      this._disposeGroup(this.prayerStatueMesh);
    }
    this.prayerStatueMesh = createPrayerStatueMesh(st.unlocked, st.level);
    this.prayerStatueAnchor.add(this.prayerStatueMesh);
  }

  syncTowerObelisk(save) {
    const unlocked = save.hasAnyAscendedGod();
    if (this.towerObeliskUnlocked === unlocked && this.towerObelisk) return;
    this.towerObeliskUnlocked = unlocked;
    if (this.towerObelisk) {
      this.towerObeliskAnchor.remove(this.towerObelisk);
      this._disposeGroup(this.towerObelisk);
    }
    this.towerObelisk = createTowerObeliskMesh(unlocked);
    this.towerObeliskAnchor.add(this.towerObelisk);
  }

  syncDifficultyVisuals(save) {
    const diff = save.data.difficulty || 'normal';
    const torment = save.getEffectiveTormentLevel();
    if (this.difficultyPedestal?.mesh?.userData?.applyDifficultyVisual) {
      this.difficultyPedestal.mesh.userData.applyDifficultyVisual(diff, torment);
    }
    // Tint hall braziers subtly to mirror Difficulty / Torment atmosphere!
    const flameHex = torment > 0 ? 0xff3b6b : diff === 'hard' ? 0xff6200 : 0xff9f1c;
    for (const b of this.braziers) {
      if (b.flame?.material) {
        b.flame.material.color.setHex(flameHex);
      }
    }
  }

  // ==================== GROUND WEAPONS (PRAYER STATUE DROPS) ====================
  spawnGroundWeapon(weapon, x = this.prayerDropSpot.x, z = this.prayerDropSpot.z) {
    if (!weapon) return null;
    const rInfo = RARITY_INFO[weapon.rarity] || RARITY_INFO.common;
    const g = new THREE.Group();
    g.position.set(x, 0.04, z);
    const wSkinId = this.weaponSkinResolver ? this.weaponSkinResolver(weapon.id) : null;

    const ring = new THREE.Mesh(
      new THREE.PlaneGeometry(2.15, 2.15),
      new THREE.MeshBasicMaterial({
        map: getRuneRingTexture(rInfo.color),
        transparent: true,
        opacity: wSkinId ? 0.34 : 0.9,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      })
    );
    ring.rotation.x = -Math.PI / 2;
    ring.position.y = 0.04;
    g.add(ring);

    const wMesh = createWeaponMesh(weapon.id, weapon.color || rInfo.hex, weapon.type, weapon.rarity, wSkinId);
    wMesh.position.y = 0.85;
    wMesh.rotation.x = -0.35;
    wMesh.scale.setScalar(1.15);
    g.add(wMesh);

    let skinAura = null;
    if (wSkinId) {
      skinAura = createWeaponPickupSkinAura(wSkinId, { isPedestal: false });
      if (skinAura) g.add(skinAura);
    }

    this.group.add(g);
    const rec = {
      weapon: { ...weapon },
      x,
      z,
      mesh: g,
      wMesh,
      ring,
      skinAura,
      weaponSkinId: wSkinId,
      phase: Math.random() * 6.28,
    };
    this.groundWeapons.push(rec);
    return rec;
  }

  refreshGroundWeaponVisuals() {
    // Re-sync Lobby ground weapons if player changed an equipped Weapon Skin in the Codex or Stele!
    for (const gw of this.groundWeapons) {
      if (!gw?.weapon || !gw.mesh) continue;
      const nextSkinId = this.weaponSkinResolver ? this.weaponSkinResolver(gw.weapon.id) : null;
      if (nextSkinId === (gw.weaponSkinId || null)) continue;
      const rInfo = RARITY_INFO[gw.weapon.rarity] || RARITY_INFO.common;
      if (gw.wMesh) {
        gw.mesh.remove(gw.wMesh);
        this._disposeGroup(gw.wMesh);
      }
      if (gw.skinAura) {
        gw.mesh.remove(gw.skinAura);
        this._disposeGroup(gw.skinAura);
        gw.skinAura = null;
      }
      const wMesh = createWeaponMesh(
        gw.weapon.id,
        gw.weapon.color || rInfo.hex,
        gw.weapon.type,
        gw.weapon.rarity,
        nextSkinId
      );
      wMesh.position.y = 0.85;
      wMesh.rotation.x = -0.35;
      wMesh.scale.setScalar(1.15);
      gw.mesh.add(wMesh);
      gw.wMesh = wMesh;
      if (nextSkinId) {
        gw.skinAura = createWeaponPickupSkinAura(nextSkinId, { isPedestal: false });
        if (gw.skinAura) gw.mesh.add(gw.skinAura);
      }
      if (gw.ring?.material) gw.ring.material.opacity = nextSkinId ? 0.34 : 0.9;
      gw.weaponSkinId = nextSkinId;
    }

    // Re-sync unsold Merchant pedestal weapons in Shooting Gallery as well
    for (const ware of this.merchantWares || []) {
      if (!ware || ware.sold || !ware.weapon || !ware.anchor) continue;
      const nextSkinId = this.weaponSkinResolver ? this.weaponSkinResolver(ware.weapon.id) : null;
      if (nextSkinId === (ware.weaponSkinId || null)) continue;
      const rInfo = locRarity(ware.weapon.rarity || 'common');
      if (ware.wMesh) {
        ware.anchor.remove(ware.wMesh);
        this._disposeGroup(ware.wMesh);
      }
      if (ware.skinAura) {
        ware.anchor.remove(ware.skinAura);
        this._disposeGroup(ware.skinAura);
        ware.skinAura = null;
      }
      const wMesh = createWeaponMesh(
        ware.weapon.id,
        ware.weapon.color || rInfo.hex,
        ware.weapon.type,
        ware.weapon.rarity,
        nextSkinId
      );
      wMesh.position.y = 1.42;
      wMesh.rotation.x = -0.22;
      wMesh.scale.setScalar(1.08);
      ware.anchor.add(wMesh);
      ware.wMesh = wMesh;
      if (nextSkinId) {
        ware.skinAura = createWeaponPickupSkinAura(nextSkinId, { isPedestal: true });
        if (ware.skinAura) {
          ware.skinAura.position.y = 1.42;
          ware.anchor.add(ware.skinAura);
        }
      }
      if (ware.sign) ware.sign.position.y = ware.skinAura ? 2.86 : 2.45;
      ware.weaponSkinId = nextSkinId;
    }
  }

  removeGroundWeapon(gw) {
    const idx = this.groundWeapons.indexOf(gw);
    if (idx !== -1) this.groundWeapons.splice(idx, 1);
    if (gw?.mesh) {
      this.group.remove(gw.mesh);
      this._disposeGroup(gw.mesh);
    }
  }

  clearGroundWeapons() {
    for (const gw of this.groundWeapons) {
      this.group.remove(gw.mesh);
      this._disposeGroup(gw.mesh);
    }
    this.groundWeapons.length = 0;
  }

  clearStarterGroundWeapons() {
    for (let i = this.groundWeapons.length - 1; i >= 0; i--) {
      const gw = this.groundWeapons[i];
      const w = gw?.weapon;
      if (w && (w.isStarter || w.rarity === 'starter' || String(w.id || '').startsWith('starter_'))) {
        this.removeGroundWeapon(gw);
      }
    }
  }

  // ==================== SKY LIGHTNING BOLT VFX (FORGER EVOLUTION & PRAYER STATUE) ====================
  spawnSkyBolt(x, z, colorHex = 0xffd15c, scale = 1.0) {
    const g = new THREE.Group();
    g.position.set(x, 0.05, z);

    // Tall incandescent sky-pillar beam
    const core = new THREE.Mesh(
      new THREE.CylinderGeometry(0.28 * scale, 0.44 * scale, 18, 10),
      new THREE.MeshBasicMaterial({
        color: 0xffffff,
        transparent: true,
        opacity: 0.96,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      })
    );
    core.position.y = 9.0;

    const outer = new THREE.Mesh(
      new THREE.CylinderGeometry(0.75 * scale, 1.12 * scale, 18, 10),
      new THREE.MeshBasicMaterial({
        color: colorHex,
        transparent: true,
        opacity: 0.62,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      })
    );
    outer.position.y = 9.0;

    // Jagged crackling bolt shards wrapping the pillar
    const hexStr = `#${colorHex.toString(16).padStart(6, '0')}`;
    const ring = new THREE.Mesh(
      new THREE.PlaneGeometry(5.6 * scale, 5.6 * scale),
      new THREE.MeshBasicMaterial({
        map: getRuneRingTexture(hexStr),
        transparent: true,
        opacity: 0.95,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      })
    );
    ring.rotation.x = -Math.PI / 2;
    ring.position.y = 0.08;

    g.add(outer, core, ring);
    this.group.add(g);
    this.skyBolts.push({ mesh: g, core, outer, ring, life: 0.78, maxLife: 0.78, scale });
  }

  // ==================== FORGER HAMMER POSE CONTROL ====================
  setForgerHammerPose(angleRad) {
    const piv = this.forgerStation?.mesh?.userData?.hammerArmPivot;
    if (piv) piv.rotation.x = angleRad;
  }

  getForgerAnvilWorldPos() {
    if (!this.forgerStation) return { x: this.forgerPos.x, y: 1.3, z: this.forgerPos.z };
    const local = this.forgerStation.mesh.userData.anvilPosLocal.clone();
    this.forgerStation.mesh.updateMatrixWorld(true);
    local.applyMatrix4(this.forgerStation.mesh.matrixWorld);
    return { x: local.x, y: local.y, z: local.z };
  }

  // ==================== ARENA COLLISION & LOS INTERFACE ====================
  resolveEntityCollision(entity, radius = 0.6) {
    const hb = this.bounds;
    const wbb = this.bridgeBounds;
    const gb = this.gardenBounds;
    const ebb = this.eastBridgeBounds;
    const sb = this.galleryBounds;
    const r = Math.min(radius, 0.72);

    const hallMinX = hb.minX + r;
    const hallMaxX = hb.maxX - r;
    const hallMinZ = hb.minZ + r;
    const hallMaxZ = hb.maxZ - r;

    const gardenMinX = gb.minX + r;
    const gardenMaxX = gb.maxX - r;
    const gardenMinZ = gb.minZ + r;
    const gardenMaxZ = gb.maxZ - r;

    const galleryMinX = sb.minX + r;
    const galleryMaxX = sb.maxX - r;
    const galleryMinZ = sb.minZ + r;
    const galleryMaxZ = sb.maxZ - r;

    const wBridgeMinZ = wbb.minZ + r * 0.65;
    const wBridgeMaxZ = wbb.maxZ - r * 0.65;
    const inWestDoorZ = entity.z >= wBridgeMinZ && entity.z <= wBridgeMaxZ;

    const eBridgeMinZ = ebb.minZ + r * 0.65;
    const eBridgeMaxZ = ebb.maxZ - r * 0.65;
    const inEastDoorZ = entity.z >= eBridgeMinZ && entity.z <= eBridgeMaxZ;

    if (entity.x >= hallMinX && entity.x <= hallMaxX) {
      // Main Great Hall
      entity.z = clamp(entity.z, hallMinZ, hallMaxZ);
    } else if (entity.x < hallMinX && !this.gardenUnlocked) {
      // West Pet Garden bridge sealed until Campaign is cleared on HARD difficulty!
      entity.x = hallMinX;
      entity.z = clamp(entity.z, hallMinZ, hallMaxZ);
    } else if (entity.x > hallMaxX && !this.galleryUnlocked) {
      // East Shooting Gallery bridge sealed until Campaign is cleared for the first time!
      entity.x = hallMaxX;
      entity.z = clamp(entity.z, hallMinZ, hallMaxZ);
    } else if (entity.x <= gardenMaxX) {
      // West Floating Pet Garden Island
      entity.x = Math.max(entity.x, gardenMinX);
      entity.z = clamp(entity.z, gardenMinZ, gardenMaxZ);
    } else if (entity.x < hallMinX) {
      // West Bridge corridor (Great Hall <-> Pet Garden)
      if (inWestDoorZ) {
        entity.z = clamp(entity.z, wBridgeMinZ, wBridgeMaxZ);
      } else {
        const midW = (hallMinX + gardenMaxX) * 0.5;
        if (entity.x >= midW) {
          entity.x = hallMinX;
          entity.z = clamp(entity.z, hallMinZ, hallMaxZ);
        } else {
          entity.x = gardenMaxX;
          entity.z = clamp(entity.z, gardenMinZ, gardenMaxZ);
        }
      }
    } else if (entity.x >= galleryMinX) {
      // East Floating Shooting Gallery Island
      entity.x = Math.min(entity.x, galleryMaxX);
      entity.z = clamp(entity.z, galleryMinZ, galleryMaxZ);
    } else {
      // East Bridge corridor (Great Hall <-> Shooting Gallery)
      if (inEastDoorZ) {
        entity.z = clamp(entity.z, eBridgeMinZ, eBridgeMaxZ);
      } else {
        const midE = (hallMaxX + galleryMinX) * 0.5;
        if (entity.x <= midE) {
          entity.x = hallMaxX;
          entity.z = clamp(entity.z, hallMinZ, hallMaxZ);
        } else {
          entity.x = galleryMinX;
          entity.z = clamp(entity.z, galleryMinZ, galleryMaxZ);
        }
      }
    }

    for (const c of this.colliders) {
      const dx = entity.x - c.x;
      const dz = entity.z - c.z;
      const minD = c.r + radius;
      const d2 = dx * dx + dz * dz;
      if (d2 < minD * minD) {
        const d = Math.sqrt(d2) || 0.001;
        entity.x = c.x + (dx / d) * minD;
        entity.z = c.z + (dz / d) * minD;
      }
    }
  }

  checkProjectileWallHit(x, z, radius = 0.16) {
    const hb = this.bounds;
    const wbb = this.bridgeBounds;
    const gb = this.gardenBounds;
    const ebb = this.eastBridgeBounds;
    const sb = this.galleryBounds;
    const inHall =
      x > hb.minX + radius && x < hb.maxX - radius && z > hb.minZ + radius && z < hb.maxZ - radius;
    const inWBridge =
      x >= wbb.minX && x <= wbb.maxX && z > wbb.minZ + radius && z < wbb.maxZ - radius;
    const inGarden =
      x > gb.minX + radius && x < gb.maxX - radius && z > gb.minZ + radius && z < gb.maxZ - radius;
    const inEBridge =
      x >= ebb.minX && x <= ebb.maxX && z > ebb.minZ + radius && z < ebb.maxZ - radius;
    const inGallery =
      x > sb.minX + radius && x < sb.maxX - radius && z > sb.minZ + radius && z < sb.maxZ - radius;
    return !(inHall || inWBridge || inGarden || inEBridge || inGallery);
  }

  projectileHitsWall(x, z, radius = 0.16) {
    return this.checkProjectileWallHit(x, z, radius);
  }

  isInsideBush() {
    return false;
  }

  isPointInBush() {
    return false;
  }

  hasLineOfSight() {
    return true;
  }

  // ==================== UPDATE ANIMATIONS ====================
  _buildBazaarStallMesh() {
    const g = new THREE.Group();
    // Carved marble + gold counter, corner columns, and striped turquoise-and-gold mythic canopy awning!
    const stallParts = [
      // Stepped stone carpet plinth
      { g: PRIM.box(), c: 0x265461, p: [0, 0.05, 0.15], s: [3.1, 0.10, 2.4] },
      { g: PRIM.box(), c: 0xf2c14e, p: [0, 0.09, 0.15], s: [2.9, 0.05, 2.2] },
      // Marble counter desk + gold apron trim + velvet runner
      { g: PRIM.box(), c: 0xf1e6cc, p: [0, 0.58, 0.65], s: [2.56, 0.96, 0.72] },
      { g: PRIM.box(), c: 0xf2c14e, p: [0, 1.09, 0.65], s: [2.74, 0.14, 0.86] },
      { g: PRIM.box(), c: 0x26858f, p: [0, 0.60, 1.02], s: [0.92, 0.76, 0.08] },
      { g: PRIM.octa(), c: 0xffe27a, p: [0, 0.62, 1.09], s: [0.32, 0.42, 0.12] },
      // Twin gilded display chests on left & right of counter
      { g: PRIM.box(), c: 0x7c4a26, p: [-0.95, 1.32, 0.66], s: [0.56, 0.34, 0.44] },
      { g: PRIM.box(), c: 0xf2c14e, p: [-0.95, 1.44, 0.66], s: [0.60, 0.10, 0.48] },
      { g: PRIM.box(), c: 0x28b896, p: [0.95, 1.32, 0.66], s: [0.52, 0.34, 0.42] },
      { g: PRIM.box(), c: 0xffe27a, p: [0.95, 1.44, 0.66], s: [0.56, 0.10, 0.46] },
      // 4 carved pillars holding the canopy
      { g: PRIM.cyl(6), c: 0xe6dcc2, p: [-1.22, 1.48, 0.85], s: [0.22, 2.65, 0.22] },
      { g: PRIM.cyl(6), c: 0xe6dcc2, p: [1.22, 1.48, 0.85], s: [0.22, 2.65, 0.22] },
      { g: PRIM.cyl(6), c: 0xe6dcc2, p: [-1.22, 1.48, -0.78], s: [0.22, 2.65, 0.22] },
      { g: PRIM.cyl(6), c: 0xe6dcc2, p: [1.22, 1.48, -0.78], s: [0.22, 2.65, 0.22] },
      // Striped pitched turquoise & gold awning roof!
      { g: PRIM.box(), c: 0x1e8f9e, p: [-0.96, 2.86, 0.08], r: [0.22, 0, 0], s: [0.76, 0.18, 2.35] },
      { g: PRIM.box(), c: 0xf2c14e, p: [-0.32, 2.86, 0.08], r: [0.22, 0, 0], s: [0.56, 0.19, 2.35] },
      { g: PRIM.box(), c: 0x1e8f9e, p: [0.32, 2.86, 0.08], r: [0.22, 0, 0], s: [0.56, 0.18, 2.35] },
      { g: PRIM.box(), c: 0xf2c14e, p: [0.96, 2.86, 0.08], r: [0.22, 0, 0], s: [0.76, 0.19, 2.35] },
      // Roof finial crest
      { g: PRIM.box(), c: 0xffe27a, p: [0, 3.12, -0.25], s: [2.72, 0.16, 0.22] },
      { g: PRIM.octa(), c: 0x63f5d0, p: [0, 3.42, -0.25], s: [0.34, 0.44, 0.34] },
    ];
    const stallMesh = addOutline(new THREE.Mesh(mergeParts(stallParts), createVertexToonMat()), 0.044, INK_HEX);
    stallMesh.castShadow = true;
    stallMesh.receiveShadow = true;
    g.add(stallMesh);

    // Friendly Pantheon Treasurer NPC standing behind counter!
    const keeperParts = [
      { g: PRIM.box(), c: 0x206875, p: [0, 0.78, -0.18], s: [0.84, 0.88, 0.56] },
      { g: PRIM.box(), c: 0xf2c14e, p: [0, 0.94, 0.12], s: [0.76, 0.22, 0.10] },
      { g: PRIM.ico1(), c: 0xf6e6c5, p: [0, 1.46, -0.18], s: [0.86, 0.80, 0.82] },
      // Dark navy visor + glowing cream eyes
      { g: PRIM.box(), c: 0x1d2633, p: [0, 1.44, 0.22], s: [0.58, 0.28, 0.14] },
      { g: PRIM.box(), c: 0xfff3c8, p: [-0.14, 1.44, 0.30], s: [0.11, 0.11, 0.05] },
      { g: PRIM.box(), c: 0xfff3c8, p: [0.14, 1.44, 0.30], s: [0.11, 0.11, 0.05] },
      // Merchant golden turban/crown with turquoise gem
      { g: PRIM.cyl(8, 0.52, 0.56), c: 0xf2c14e, p: [0, 1.88, -0.18], s: [0.96, 0.28, 0.96] },
      { g: PRIM.octa(), c: 0x63f5d0, p: [0, 1.94, 0.32], s: [0.22, 0.28, 0.16] },
    ];
    const keeper = addOutline(new THREE.Mesh(mergeParts(keeperParts), createVertexToonMat()), 0.04, INK_HEX);
    g.add(keeper);

    // Floating spinning Essence Diamond Emblem hovering over center of counter!
    const gem = addOutline(
      new THREE.Mesh(PRIM.octa(), createToonMat(0x63f5d0, 0x2ce8c2, 0.42)),
      0.036,
      INK_HEX
    );
    gem.scale.set(0.56, 0.82, 0.56);
    gem.position.set(0, 1.72, 0.66);
    g.add(gem);

    // Interactive golden rune ring on the floor in front of the Bazaar
    const ring = new THREE.Mesh(
      new THREE.PlaneGeometry(3.4, 3.4),
      new THREE.MeshBasicMaterial({
        map: getRuneRingTexture('#ffd15c'),
        transparent: true,
        opacity: 0.62,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      })
    );
    ring.rotation.x = -Math.PI / 2;
    ring.position.set(0, 0.055, 0.95);
    g.add(ring);

    g.userData = { keeper, gem, ring };
    return g;
  }

  update(dt, game, isForgerCinematic = false) {
    this.time += dt;
    const t = this.time;

    // Island visibility culling: keep bridges connected in overview; during roaming, cull the far opposite wing (>25m away)
    if (this.gardenGroup && this.galleryGroup) {
      if (game?.lobbyPhase === 'roaming' && game.player) {
        const px = game.player.x;
        this.gardenGroup.visible = px < 14.0;
        this.galleryGroup.visible = px > -14.0;
      } else {
        this.gardenGroup.visible = true;
        this.galleryGroup.visible = true;
      }
    }

    // 0) Animate Pantheon Bazaar Stall (hovering Essence diamond + gentle keeper bob + floor ring!)
    if (this.storeStall?.mesh?.userData) {
      const su = this.storeStall.mesh.userData;
      if (su.gem) {
        su.gem.rotation.y = t * 1.85;
        su.gem.position.y = 1.72 + Math.sin(t * 3.1) * 0.11;
      }
      if (su.keeper) {
        su.keeper.position.y = Math.sin(t * 2.4 + 0.6) * 0.035;
      }
      if (su.ring) {
        su.ring.rotation.z = t * 0.65;
      }
    }

    // 1) Flicker braziers
    for (const b of this.braziers) {
      if (!b.flame) continue;
      const s = 0.88 + Math.sin(t * 11 + b.phase) * 0.16;
      b.flame.scale.set(0.95 + Math.cos(t * 9 + b.phase) * 0.08, s, 0.95);
      b.flame.rotation.y = t * 1.4 + b.phase;
    }

    // 2) Drift clouds & bob floating crystals
    for (const cl of this.clouds) {
      cl.mesh.position.y = cl.baseY + Math.sin(t * 0.65 + cl.phase) * 0.22;
      cl.mesh.position.x = cl.baseX + Math.sin(t * 0.25 + cl.phase) * 0.35;
    }
    for (const cr of this.floatingCrystals) {
      cr.mesh.position.y = cr.baseY + Math.sin(t * 1.9 + cr.phase) * 0.06;
    }

    // 2B) Animate Pet Garden Mystical Sacred Tree, Fireflies, Pedestal & 4 Dispersed Pets/Statues (only while Garden visible!)
    if (!this.gardenGroup || this.gardenGroup.visible) {
      if (this.gardenTree?.userData) {
        const tu = this.gardenTree.userData;
        if (tu.auraRing) tu.auraRing.rotation.z = t * 0.42;
        if (tu.orbitGroup) tu.orbitGroup.rotation.y = t * 0.55;
        if (tu.crownHalo) tu.crownHalo.rotation.z = -t * 0.75;
        if (tu.orbs) {
          for (const o of tu.orbs) {
            o.position.y = o.userData.baseY + Math.sin(t * 2.2 + o.userData.phase) * 0.28;
            o.rotation.y = t * 2.4;
          }
        }
      }
      if (this.petSanctuaryPedestal?.userData?.ring) {
        this.petSanctuaryPedestal.userData.ring.rotation.z = -t * 0.65;
      }
      for (const ff of this.gardenFireflies) {
        ff.mesh.position.x = ff.bx + Math.sin(t * 0.9 + ff.phase) * 0.65;
        ff.mesh.position.y = ff.by + Math.sin(t * 1.8 + ff.phase * 1.3) * 0.35;
        ff.mesh.position.z = ff.bz + Math.cos(t * 0.8 + ff.phase) * 0.65;
        ff.mesh.rotation.y = t * 2.5;
      }
    }
    for (const pEntry of this.petNpcs.values()) {
      const pm = pEntry.model;
      if (!pm) continue;
      const isFocused = this.focusedPetId === pEntry.id;
      const isHovered = this.hoveredPetId === pEntry.id || isFocused;
      if (pEntry.sign) pEntry.sign.visible = !isFocused;
      let inspectU = 0;
      let inspecting = false;
      if (pEntry.inspectTimer > 0) {
        pEntry.inspectTimer = Math.max(0, pEntry.inspectTimer - dt);
        inspectU = 1 - pEntry.inspectTimer / Math.max(0.01, pEntry.inspectDuration || 0.9);
        inspecting = true;
      }

      if (pm.lockedStatue) {
        const su = pm.group?.userData || {};
        if (su.sealRing) {
          su.sealRing.rotation.z = -t * (isHovered ? 1.55 : 0.55);
          su.sealRing.material.opacity = isHovered ? 0.88 : 0.46;
          const sc = inspecting
            ? 1.08 + Math.sin(inspectU * Math.PI) * 0.24
            : isHovered
            ? 1.1 + Math.sin(t * 5.2) * 0.05
            : 1.0;
          su.sealRing.scale.setScalar(sc);
        }
        const targetRot = isFocused ? 0.14 : pEntry.spot.facing;
        pm.group.rotation.y = damp(pm.group.rotation.y, targetRot, 7.5, dt);
        if (su.statueRoot) {
          if (inspecting) {
            const amp = Math.sin(inspectU * Math.PI) * 0.055;
            su.statueRoot.position.x = Math.sin(t * 46) * amp;
            su.statueRoot.position.z = Math.cos(t * 40) * amp;
            su.statueRoot.position.y = 0.42 + Math.sin(inspectU * Math.PI) * 0.12;
          } else {
            su.statueRoot.position.x = damp(su.statueRoot.position.x, 0, 12, dt);
            su.statueRoot.position.z = damp(su.statueRoot.position.z, 0, 12, dt);
            su.statueRoot.position.y = damp(su.statueRoot.position.y, 0.42, 12, dt);
          }
        }
      } else {
        if (pm.ring) {
          pm.ring.rotation.z = t * (isHovered ? 1.65 : 0.55);
          pm.ring.material.opacity = isHovered ? 0.88 : pEntry.equipped ? 0.52 : 0.42;
          const rsc = inspecting ? 1.12 + Math.sin(inspectU * Math.PI) * 0.2 : isHovered ? 1.08 : 1.0;
          pm.ring.scale.setScalar(rsc);
        }
        if (pm.root) {
          const baseRot = isFocused ? 0.16 : pEntry.spot.facing;
          const spinAdd = inspecting ? Math.sin(inspectU * Math.PI * 2) * 0.55 : 0;
          pm.root.rotation.y = damp(pm.root.rotation.y, baseRot + spinAdd, 9.0, dt);
        }
        if (pm.bodyGroup) {
          const fly = PETS_DATA[pEntry.id]?.flying;
          const isBichito = pEntry.id === 'bichito';
          const hopY = inspecting ? Math.sin(inspectU * Math.PI) * 0.56 : 0;
          const idleBichitoHop = isBichito ? Math.pow(Math.max(0, Math.sin(t * 2.4 + pEntry.phase)), 8) * 0.22 : 0;
          pm.bodyGroup.position.y =
            (fly
              ? 0.24 + Math.sin(t * 3.8 + pEntry.phase) * 0.11
              : isBichito
              ? idleBichitoHop
              : Math.sin(t * 2.6 + pEntry.phase) * 0.04) + hopY;
        }
        if (pm.wingL && pm.wingR) {
          const fl = Math.sin(t * (inspecting ? 20 : 9.5) + pEntry.phase) * (inspecting ? 0.72 : 0.48);
          pm.wingL.rotation.z = fl;
          pm.wingR.rotation.z = -fl;
        }
        if (pm.tailPivot) {
          pm.tailPivot.rotation.y = Math.sin(t * (inspecting ? 22 : 6.5) + pEntry.phase) * (inspecting ? 0.85 : 0.5);
        }
        if (pm.antennaL && pm.antennaR) {
          const aF = inspecting ? 18 : 4.8;
          pm.antennaL.rotation.x = Math.sin(t * aF + pEntry.phase) * (inspecting ? 0.34 : 0.16);
          pm.antennaL.rotation.z = Math.cos(t * (aF * 0.78) + pEntry.phase) * 0.12;
          pm.antennaR.rotation.x = Math.cos(t * (aF * 0.92) + pEntry.phase + 0.8) * (inspecting ? 0.34 : 0.16);
          pm.antennaR.rotation.z = -Math.sin(t * (aF * 0.72) + pEntry.phase + 0.5) * 0.12;
        }
        if (pm.legSetA && pm.legSetB) {
          const lw = inspecting ? Math.sin(t * 24) * 0.34 : Math.sin(t * 4.2 + pEntry.phase) * 0.09;
          pm.legSetA.rotation.x = lw * 0.55;
          pm.legSetA.position.y = Math.max(0, lw) * 0.14;
          pm.legSetB.rotation.x = -lw * 0.55;
          pm.legSetB.position.y = Math.max(0, -lw) * 0.14;
        }
        animatePetSkinExtras(pm, dt, t, { excited: inspecting, resting: false });
      }
    }

    // 3) Animate Portals, Difficulty Pedestal, Tower Obelisk, Prayer Statue, Lock Sigils & Tutorial Guides
    if (this.campaignPortal?.mesh?.userData?.vortex) {
      this.campaignPortal.mesh.userData.vortex.rotation.z = t * 1.8;
    }
    if (this.tutorialPortal?.mesh?.userData?.vortex) {
      this.tutorialPortal.mesh.userData.vortex.rotation.z = -t * 2.1;
      if (this.tutorialPortal.mesh.userData.floorGlow) {
        this.tutorialPortal.mesh.userData.floorGlow.rotation.z = t * 1.3;
      }
    }
    for (const arch of [this.archGarden, this.archGallery]) {
      if (arch?.lockSigil?.visible) {
        arch.lockSigil.userData.ring.rotation.z = t * 1.4;
        arch.lockSigil.userData.core.rotation.y = t * 2.4;
        arch.lockSigil.position.y = 2.05 + Math.sin(t * 3.0) * 0.14;
      }
    }
    const needsTutorialGuide = !this.tutorialCompleted && !isForgerCinematic;
    if (this.aureliusAurora) {
      const showAurora = needsTutorialGuide && game?.lobbyPhase === 'overview' && !game?.lobbyInspectedGodId;
      this.aureliusAurora.group.visible = showAurora;
      if (showAurora) {
        const au = this.aureliusAurora;
        au.innerBeam.rotation.y = t * 0.55;
        au.outerCurtain.rotation.y = -t * 0.38;
        au.innerBeam.material.opacity = 0.24 + Math.sin(t * 3.6) * 0.08;
        au.outerCurtain.material.opacity = 0.16 + Math.cos(t * 2.8) * 0.06;
        au.groundHalo.rotation.z = t * 0.85;
        au.haloRingA.rotation.z = t * 1.65;
        au.haloRingB.rotation.z = -t * 1.35;
        au.startSign.position.y = 4.15 + Math.sin(t * 3.4) * 0.18;
        for (const m of au.motes.children) {
          const ph = m.userData.phase || 0;
          const cyc = (t * 0.45 + ph * 0.18) % 1.0;
          const ang = (m.userData.angle || 0) + t * 0.7;
          const rad = (m.userData.rad || 1.2) * (1 - cyc * 0.28);
          m.position.set(Math.cos(ang) * rad, 0.45 + cyc * 4.5, Math.sin(ang) * rad);
          m.rotation.y = t * 3.2;
          m.scale.setScalar(0.55 + Math.sin(cyc * Math.PI) * 0.65);
        }
      }
    }
    if (this.tutorialPortalBeacon) {
      const showPortalGuide = needsTutorialGuide && game?.lobbyPhase === 'roaming' && !game?.lobbyInspectedGodId;
      this.tutorialPortalBeacon.group.visible = showPortalGuide;
      if (showPortalGuide) {
        this.tutorialPortalBeacon.cyl.rotation.y = t * 0.65;
        this.tutorialPortalBeacon.cyl.material.opacity = 0.20 + Math.sin(t * 4.0) * 0.08;
        this.tutorialPortalBeacon.ring.rotation.z = -t * 1.1;
      }
    }
    if (this.tutorialGuidePointer) {
      const showPtr =
        needsTutorialGuide &&
        game?.lobbyPhase === 'roaming' &&
        !game?.lobbyInspectedGodId &&
        Boolean(game?.player?.group?.visible);
      this.tutorialGuidePointer.group.visible = showPtr;
      if (showPtr) {
        const px = game.player.x;
        const pz = game.player.z;
        const dx = this.campaignPortalPos.x - px;
        const dz = this.campaignPortalPos.z - pz;
        const d = Math.hypot(dx, dz) || 1;
        if (d < 2.2) {
          this.tutorialGuidePointer.group.visible = false;
        } else {
          const nx = dx / d;
          const nz = dz / d;
          const bob = 1.92 + Math.sin(t * 5.8) * 0.22;
          const hoverY = 1.32 + Math.sin(t * 5.2) * 0.08;
          this.tutorialGuidePointer.group.position.set(px + nx * bob, hoverY, pz + nz * bob);
          this.tutorialGuidePointer.group.rotation.y = Math.atan2(-nx, -nz);
          const pulse = 0.88 + Math.sin(t * 6.5) * 0.12;
          this.tutorialGuidePointer.main.material.opacity = pulse;
        }
      }
    }
    if (this.difficultyPedestal?.mesh?.userData?.flame) {
      const du = this.difficultyPedestal.mesh.userData;
      du.flame.position.y = 2.18 + Math.sin(t * 3.8) * 0.08;
      du.flame.rotation.y = t * 2.1;
      if (du.halo) du.halo.rotation.z = -t * 1.6;
      if (du.glow) du.glow.rotation.z = t * 0.4;
    }
    if (this.towerObelisk?.userData?.vortex) {
      this.towerObelisk.userData.vortex.rotation.z = -t * 1.5;
      this.towerObelisk.userData.vortex.rotation.y = Math.sin(t * 1.2) * 0.35;
    }
    if (this.prayerStatueMesh?.userData) {
      const pu = this.prayerStatueMesh.userData;
      if (pu.relic) {
        pu.relic.position.y = 2.38 + Math.sin(t * 2.6) * 0.10;
        pu.relic.rotation.y = t * 1.7;
      }
      if (pu.ringA) pu.ringA.rotation.z = t * 1.1;
      if (pu.ringB) pu.ringB.rotation.z = -t * 1.35;
      if (pu.solarHalo) pu.solarHalo.rotation.z = t * 0.9;
      if (pu.glow) pu.glow.rotation.z = t * 0.35;
      if (pu.flames) {
        pu.flames.forEach((f, idx) => {
          if (f) f.scale.y = 0.85 + Math.sin(t * 11 + idx * 2) * 0.16;
        });
      }
    }

    // 4) Forger gentle idle hammer sway (when NOT in evolution cinematic)
    if (this.forgerStation && !isForgerCinematic) {
      const piv = this.forgerStation.mesh.userData.hammerArmPivot;
      if (piv) piv.rotation.x = -0.35 + Math.sin(t * 2.4) * 0.12;
      if (this.forgerStation.forgeCircle) this.forgerStation.forgeCircle.rotation.z = t * 0.55;
      if (this.forgerStation.mesh.userData.glow) this.forgerStation.mesh.userData.glow.rotation.z = -t * 0.3;
    }

    // 5) Merchant gentle bob + Shooting Gallery Codex, Forge Bench & Rotating Merchant Pedestal Wares!
    if (this.merchantNpc?.mesh) {
      this.merchantNpc.mesh.position.y = 0.03 + Math.sin(t * 2.2) * 0.03;
    }
    if (this.weaponCodexLectern?.userData) {
      const cu = this.weaponCodexLectern.userData;
      if (cu.emblem) {
        cu.emblem.position.y = 2.02 + Math.sin(t * 2.8) * 0.09;
        cu.emblem.rotation.y = t * 1.9;
      }
      if (cu.ring) cu.ring.rotation.z = t * 0.55;
    }
    if (this.weaponForgeBench?.userData) {
      const fu = this.weaponForgeBench.userData;
      if (fu.holo) {
        fu.holo.position.y = 1.92 + Math.sin(t * 2.4 + 0.8) * 0.08;
        fu.holo.rotation.y = -t * 1.6;
        fu.holo.rotation.x = t * 0.7;
      }
      if (fu.ring) fu.ring.rotation.z = -t * 0.4;
    }
    for (const ware of this.merchantWares) {
      if (ware.pedestal?.userData?.ring) {
        ware.pedestal.userData.ring.rotation.z = t * (ware.sold ? 0.25 : 0.85) + ware.phase;
      }
      if (!ware.sold && ware.wMesh) {
        ware.wMesh.rotation.y = t * 1.65 + ware.phase;
        ware.wMesh.position.y = 1.42 + Math.sin(t * 2.9 + ware.phase) * 0.10;
      }
      if (!ware.sold && ware.skinAura) {
        animateWeaponPickupSkinAura(ware.skinAura, dt, t, ware.phase);
      }
    }

    // 6) Animate all visible God NPCs & Statues in their Pantheon spots
    for (const entry of this.godNpcs.values()) {
      if (!entry.group.visible) continue;
      const isHovered = this.hoveredGodId === entry.id || this.focusedGodId === entry.id;
      if (entry.hoverRing) {
        entry.hoverRing.rotation.z = t * (isHovered ? 1.8 : entry.readyToBuy ? 0.95 : 0.45);
        entry.hoverRing.material.opacity = isHovered ? 0.92 : entry.readyToBuy ? 0.56 : 0.26;
        const sc = isHovered
          ? 1.15 + Math.sin(t * 6) * 0.06
          : entry.readyToBuy
          ? 1.04 + Math.sin(t * 4.2 + entry.phase) * 0.06
          : 1.0;
        entry.hoverRing.scale.setScalar(sc);
      }
      if (entry.model.lockedStatue) {
        const su = entry.model.group.userData || {};
        if (su.sealRing) {
          su.sealRing.rotation.z = -t * (entry.readyToBuy ? 1.15 : 0.55);
        }
        if (su.innerRing) {
          su.innerRing.rotation.z = t * 1.48;
          const isc = 0.96 + Math.sin(t * 4.6 + entry.phase) * 0.06;
          su.innerRing.scale.setScalar(isc);
        }
        if (su.lightPillar) {
          su.lightPillar.material.opacity = 0.14 + Math.sin(t * 3.8 + entry.phase) * 0.07;
          const psc = 0.96 + Math.sin(t * 3.0 + entry.phase) * 0.05;
          su.lightPillar.scale.set(psc, 1.0, psc);
        }
        if (su.readyOrbs) {
          su.readyOrbs.rotation.y = t * 1.65;
          for (const orb of su.readyOrbs.children) {
            const ph = orb.userData.phase || 0;
            const cycle = ((t * 0.62 + ph * 0.2) % 1.0);
            orb.position.y = 0.55 + cycle * 2.35;
            const fade = Math.sin(cycle * Math.PI);
            orb.scale.setScalar(0.55 + fade * 0.65);
            orb.rotation.y = t * 3.2;
            orb.rotation.x = t * 2.1;
          }
        }
        // Distinctive rising divine sparkles on statues that are READY TO PURCHASE RIGHT NOW!
        if (entry.readyToBuy && game?.combat && !isForgerCinematic) {
          entry.particleTimer -= dt;
          if (entry.particleTimer <= 0) {
            entry.particleTimer = 0.26 + Math.random() * 0.14;
            const ang = Math.random() * Math.PI * 2;
            const rad = 0.55 + Math.random() * 0.55;
            const px = entry.spot.x + Math.cos(ang) * rad;
            const pz = entry.spot.z + Math.sin(ang) * rad;
            const col = Math.random() < 0.68 ? entry.accentHex : 0xffe57f;
            game.combat.spawnParticles(px, 0.55 + Math.random() * 0.65, pz, col, 1, 1.5, 0.72);
          }
        }
        // Pre-lightning tension tremor during Awakening Cinematic OR subtle mystical inspect rumble!
        if (entry.statueInspectTimer > 0) {
          entry.statueInspectTimer = Math.max(0, entry.statueInspectTimer - dt);
        }
        if (entry.model.root) {
          const targetRot = this.focusedGodId === entry.id ? 0.12 : entry.spot.facing;
          entry.model.root.rotation.y = damp(entry.model.root.rotation.y, targetRot, 7.0, dt);
        }
        if (entry.shakeIntensity > 0 && su.statueRoot) {
          su.statueRoot.position.x = (Math.random() - 0.5) * entry.shakeIntensity;
          su.statueRoot.position.z = (Math.random() - 0.5) * entry.shakeIntensity;
        } else if (entry.statueInspectTimer > 0 && su.statueRoot) {
          const u = 1 - entry.statueInspectTimer / 0.55;
          const amp = Math.sin(u * Math.PI) * 0.045;
          su.statueRoot.position.x = Math.sin(t * 44) * amp;
          su.statueRoot.position.z = Math.cos(t * 38) * amp;
        } else if (su.statueRoot) {
          su.statueRoot.position.x = damp(su.statueRoot.position.x, 0, 14, dt);
          su.statueRoot.position.z = damp(su.statueRoot.position.z, 0, 14, dt);
        }
      } else {
        let celebArcY = 0;
        let greetWiggle = 0;
        if (entry.awakenCelebrateTimer > 0) {
          entry.awakenCelebrateTimer = Math.max(0, entry.awakenCelebrateTimer - dt);
          const p = 1 - entry.awakenCelebrateTimer / 0.72;
          celebArcY = Math.sin(Math.min(1, p) * Math.PI) * 0.85;
        }
        if (entry.greetTimer > 0) {
          entry.greetTimer = Math.max(0, entry.greetTimer - dt);
          const p = 1 - entry.greetTimer / Math.max(0.01, entry.greetDuration || 0.62);
          celebArcY = Math.max(celebArcY, Math.sin(p * Math.PI) * 0.34);
          greetWiggle = Math.sin(p * Math.PI * 2) * 0.22;
        }
        if (entry.model.root) {
          const targetRot = this.focusedGodId === entry.id ? 0.12 : entry.spot.facing;
          entry.model.root.rotation.y = damp(entry.model.root.rotation.y, targetRot + greetWiggle, 8.0, dt);
        }
        if (entry.model.bodyGroup) {
          entry.model.bodyGroup.position.y = celebArcY + Math.sin(t * 2.6 + entry.phase) * 0.045;
        }
        animateGodHaloAndExtras(entry.model, dt, t, {
          excitedWings: entry.greetTimer > 0,
          phase: entry.phase,
        });
        if (entry.model.runeOrbGroup) {
          entry.model.runeOrbGroup.rotation.y = t * 2.2;
          entry.model.runeOrbGroup.position.y = 1.98 + Math.sin(t * 3.1) * 0.07;
        }
        if (entry.model.runeOrbGroup2 && entry.model.runeOrbGroup2.visible) {
          entry.model.runeOrbGroup2.rotation.y = -t * 2.4;
          entry.model.runeOrbGroup2.position.y = 1.98 + Math.cos(t * 3.1) * 0.07;
        }
      }
    }

    if (this.nyxClone?.bodyGroup && this.nyxClone.root?.visible) {
      this.nyxClone.bodyGroup.position.y = Math.sin(t * 3.2 + 1.1) * 0.05;
      animateGodHaloAndExtras(this.nyxClone, dt, t, { phase: 1.1 });
    }
    if (this.hefaestionPropTurret?.headGroup) {
      this.hefaestionPropTurret.headGroup.rotation.y = -0.95 + Math.sin(t * 1.15) * 0.55;
    }

    // 7) Animate ground weapons dropped by Prayer Statue
    for (const gw of this.groundWeapons) {
      gw.wMesh.rotation.y = t * 1.8 + gw.phase;
      gw.wMesh.position.y = 0.86 + Math.sin(t * 3.2 + gw.phase) * 0.12;
      gw.ring.rotation.z = -t * 0.9;
      if (gw.skinAura) {
        animateWeaponPickupSkinAura(gw.skinAura, dt, t, gw.phase);
      }
    }

    // 8) Update Training Golem (only while Shooting Gallery island is visible!)
    if (this.trainingDummy && (!this.galleryGroup || this.galleryGroup.visible)) {
      this.trainingDummy.update(dt, t, this, game);
    }

    // 9) Update transient Sky Lightning Bolts
    for (let i = this.skyBolts.length - 1; i >= 0; i--) {
      const sb = this.skyBolts[i];
      sb.life -= dt;
      const ratio = Math.max(0, sb.life / sb.maxLife);
      sb.core.material.opacity = ratio * 0.96;
      sb.outer.material.opacity = ratio * 0.65;
      sb.core.scale.set(0.5 + ratio * 0.7, 1, 0.5 + ratio * 0.7);
      sb.outer.scale.set(0.6 + (1 - ratio) * 0.9, 1, 0.6 + (1 - ratio) * 0.9);
      sb.ring.material.opacity = ratio;
      sb.ring.scale.setScalar(1.0 + (1 - ratio) * 0.7);
      sb.ring.rotation.z += dt * 4.2;
      if (sb.life <= 0) {
        this.group.remove(sb.mesh);
        this._disposeGroup(sb.mesh);
        this.skyBolts.splice(i, 1);
      }
    }
  }

  _disposeGroup(obj) {
    obj.traverse((child) => {
      if (child.isMesh || child.isSprite) {
        if (child.material && !Array.isArray(child.material)) {
          if (child.material.userData?.shared) return;
          if (child.material.map && child.isSprite) child.material.map.dispose?.();
          child.material.dispose?.();
        }
      }
    });
  }
}
