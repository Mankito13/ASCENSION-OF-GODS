// Procedural Low-Poly Faceted Cartoon / Mythic 3D Models
// Flat-shaded faceted geometry, uniform gap-free dark navy outlines (#1b2633),
// chunky chibi proportions with iconic dark visor + warm cream eyes.

import * as THREE from 'three';
import {
  getToonGradientMap,
  getRuneRingTexture,
  getFootRingTexture,
  getBlessingIconTexture,
} from '../core/textures.js';
import {
  PRIM,
  mergeParts,
  cachedMergeParts,
  ensureOutlineNormals,
  cachedGeometry,
  disposeObjectResources,
} from '../core/geometry.js';
import { GODS_DATA } from '../data/gods.js';
import { createSkinGodModel, createSkinWeaponMesh, applySkinSpectralCloneStyle } from './skinModels.js';
import { createSkinPetModel } from './petSkinModels.js';
import { getSkinById } from '../data/skins.js';

export const INK_HEX = 0x1b2633;
const VISOR_HEX = 0x1d2633;
const EYE_CREAM_HEX = 0xfff3c8;
const BOOT_LEATHER_HEX = 0x7e5336;
const DARK_NAVY_HEX = 0x263342;

const OUTLINE_MAT_CACHE = new Map();
const VERTEX_TOON_MAT_CACHE = new Map();
const SPECTRAL_CLONE_MAT_CACHE = new Map();
const MODEL_QUALITY_FLAGS = {
  enemyCastShadow: true,
};

/**
 * Configures runtime model shadow casting based on active graphics quality profile
 * (on mobile/medium/low, enemies rely on their crisp ground disc shadow instead of dynamic shadow maps).
 */
export function setModelQualityFlags({ enemyCastShadow = true } = {}) {
  MODEL_QUALITY_FLAGS.enemyCastShadow = Boolean(enemyCastShadow);
}

const FLASH_MAT = new THREE.MeshBasicMaterial({
  color: 0xffffff,
});
FLASH_MAT.userData.shared = true;

const EYE_MAT = new THREE.MeshBasicMaterial({
  color: EYE_CREAM_HEX,
});
EYE_MAT.userData.shared = true;

const BORE_MAT = new THREE.MeshBasicMaterial({
  color: 0x121922,
});
BORE_MAT.userData.shared = true;

const HP_BG_MAT = new THREE.MeshBasicMaterial({ color: INK_HEX, side: THREE.DoubleSide });
HP_BG_MAT.userData.shared = true;
const HP_TRACK_MAT = new THREE.MeshBasicMaterial({ color: 0x2f3b49, side: THREE.DoubleSide });
HP_TRACK_MAT.userData.shared = true;
const HP_FILL_NORMAL_MAT = new THREE.MeshBasicMaterial({ color: 0xff5a5f, side: THREE.DoubleSide });
HP_FILL_NORMAL_MAT.userData.shared = true;
const HP_FILL_ELITE_MAT = new THREE.MeshBasicMaterial({ color: 0xffbe3b, side: THREE.DoubleSide });
HP_FILL_ELITE_MAT.userData.shared = true;

let _sharedEnemyFootMat = null;
function getSharedEnemyFootMat() {
  if (!_sharedEnemyFootMat) {
    _sharedEnemyFootMat = new THREE.MeshBasicMaterial({
      map: getFootRingTexture('#f06458', '#1b2633'),
      transparent: true,
      opacity: 0.78,
      depthWrite: false,
    });
    _sharedEnemyFootMat.userData.shared = true;
  }
  return _sharedEnemyFootMat;
}

function getSpectralCloneMat(ascended = false, skinId = null) {
  const key = `${ascended ? 'asc' : 'base'}_${skinId || 'default'}`;
  let mat = SPECTRAL_CLONE_MAT_CACHE.get(key);
  if (!mat) {
    const skinVfx = skinId ? getSkinById(skinId)?.vfx : null;
    const tintHex = skinVfx ? skinVfx.primary : ascended ? 0xffe27a : 0x52ffd8;
    const emissiveHex = skinVfx ? skinVfx.secondary : ascended ? 0xffc83b : 0x2ce8c2;
    const baseCol = new THREE.Color(0xffffff).lerp(new THREE.Color(tintHex), ascended ? 0.36 : 0.44);
    mat = new THREE.MeshToonMaterial({
      color: baseCol,
      vertexColors: true,
      gradientMap: getToonGradientMap(),
      emissive: emissiveHex,
      emissiveIntensity: ascended ? 0.44 : 0.38,
      flatShading: true,
      transparent: true,
      opacity: ascended ? 0.86 : 0.80,
    });
    mat.userData.shared = true;
    SPECTRAL_CLONE_MAT_CACHE.set(key, mat);
  }
  return mat;
}

/**
 * Returns a cached uniform-extrusion inverted-hull outline ShaderMaterial.
 * Extrudes vertices along smooth welded `outlineNormal` so even sharp boxes & cones
 * render with zero corner gaps and crisp constant ink thickness.
 */
export function getOutlineMaterial(thickness = 0.048, colorHex = INK_HEX) {
  const key = `${thickness.toFixed(4)}_${colorHex}`;
  let mat = OUTLINE_MAT_CACHE.get(key);
  if (!mat) {
    mat = new THREE.ShaderMaterial({
      uniforms: {
        uThickness: { value: thickness },
        uColor: { value: new THREE.Color(colorHex) },
      },
      vertexShader: /* glsl */ `
        attribute vec3 outlineNormal;
        uniform float uThickness;
        void main() {
          vec3 pos = position + outlineNormal * uThickness;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(pos, 1.0);
        }
      `,
      fragmentShader: /* glsl */ `
        uniform vec3 uColor;
        void main() {
          gl_FragColor = vec4(uColor, 1.0);
        }
      `,
      side: THREE.BackSide,
      depthWrite: true,
    });
    mat.userData.shared = true;
    OUTLINE_MAT_CACHE.set(key, mat);
  }
  return mat;
}

/**
 * Creates a crisp flat-shaded toon material (faceted low-poly look).
 */
export function createToonMat(color, emissive = 0x000000, emissiveIntensity = 0) {
  return new THREE.MeshToonMaterial({
    color,
    gradientMap: getToonGradientMap(),
    emissive,
    emissiveIntensity,
    flatShading: true,
  });
}

/**
 * Returns a cached flat-shaded vertex-colored toon material for merged multi-part meshes.
 * Shared across all instances with matching emissive parameters (0 material allocations per spawn!).
 */
export function createVertexToonMat(emissive = 0x000000, emissiveIntensity = 0) {
  const key = `${emissive}_${Number(emissiveIntensity).toFixed(3)}`;
  let mat = VERTEX_TOON_MAT_CACHE.get(key);
  if (!mat) {
    mat = new THREE.MeshToonMaterial({
      color: 0xffffff,
      vertexColors: true,
      gradientMap: getToonGradientMap(),
      emissive,
      emissiveIntensity,
      flatShading: true,
    });
    mat.userData.shared = true;
    VERTEX_TOON_MAT_CACHE.set(key, mat);
  }
  return mat;
}

/**
 * Adds a gap-free uniform-thickness dark navy outline shell as a child of `mesh`.
 * Supports both direct world-unit thickness (e.g. 0.048) and legacy scale factors (> 0.5).
 */
export function addOutline(mesh, thickness = 0.048, colorHex = INK_HEX) {
  const worldThick = thickness > 0.5 ? Math.max(0.028, (thickness - 1.0) * 0.72) : thickness;
  ensureOutlineNormals(mesh.geometry);
  const outline = new THREE.Mesh(mesh.geometry, getOutlineMaterial(worldThick, colorHex));
  outline.userData.isOutline = true;
  outline.castShadow = false;
  outline.receiveShadow = false;
  mesh.add(outline);
  return mesh;
}

/**
 * Helper: builds a merged vertex-colored faceted mesh with an optional uniform outline.
 * Automatically reuses cached GPU BufferGeometry & shared vertex toon material across spawns!
 */
function buildPartMesh(parts, thickness = 0.046, castShadow = true, emissive = 0x000000, emissiveIntensity = 0) {
  const geo = cachedMergeParts(parts);
  const mat = createVertexToonMat(emissive, emissiveIntensity);
  const mesh = new THREE.Mesh(geo, mat);
  mesh.castShadow = castShadow;
  mesh.receiveShadow = true;
  if (thickness > 0) addOutline(mesh, thickness);
  return mesh;
}

/**
 * Builds the signature chunky dark navy visor box + glowing warm cream square eyes.
 */
function buildVisorGroup(y, z, width = 0.64, height = 0.34, eyeScale = 1.0, eyeCount = 2) {
  const g = new THREE.Group();
  g.position.set(0, y, z);

  const visorMesh = buildPartMesh(
    [{ g: PRIM.box(), c: VISOR_HEX, s: [width, height, 0.24] }],
    0.036,
    false
  );
  g.add(visorMesh);

  const eyeGeo = cachedGeometry('visor_eye_box', () => new THREE.BoxGeometry(1, 1, 1));
  const ew = 0.13 * eyeScale;
  const eh = 0.175 * eyeScale;
  const ed = 0.06;

  if (eyeCount === 3) {
    const xs = [-width * 0.28, 0, width * 0.28];
    for (const ex of xs) {
      const eye = new THREE.Mesh(eyeGeo, EYE_MAT);
      eye.scale.set(ew * 0.85, eh * 0.9, ed);
      eye.position.set(ex, 0.01, 0.125);
      eye.userData.noFlash = true;
      g.add(eye);
    }
  } else {
    const sep = width * 0.24;
    for (const side of [-1, 1]) {
      const eye = new THREE.Mesh(eyeGeo, EYE_MAT);
      eye.scale.set(ew, eh, ed);
      eye.position.set(side * sep, 0.01, 0.125);
      eye.userData.noFlash = true;
      g.add(eye);
    }
  }
  return g;
}

/**
 * Toggles pure white hit-flash across all non-outline meshes inside a group.
 */
export function setHitFlash(group, active) {
  group.traverse((obj) => {
    if (!obj.isMesh || obj.userData.isOutline || obj.userData.noFlash) return;
    if (active) {
      if (!obj.userData.origMat) obj.userData.origMat = obj.material;
      obj.material = FLASH_MAT;
    } else if (obj.userData.origMat) {
      obj.material = obj.userData.origMat;
    }
  });
}

// ==================== CHUNKY LOW-POLY WEAPONS ====================

/**
 * Creates a distinct chunky stylized low-poly 3D weapon mesh for holding in hand.
 * Starter weapons forged to Level 5 (`*_lv5`) transform into ornate Divine Evolved models!
 * Faces along +Z (matching aim direction).
 */
export function createWeaponMesh(weaponId, colorHex = 0xf5c85b, weaponType = null, rarity = null, weaponSkinId = null) {
  const isEvolved = typeof weaponId === 'string' && weaponId.endsWith('_lv5');
  if (weaponSkinId) {
    const skinned = createSkinWeaponMesh(weaponSkinId, isEvolved);
    if (skinned) return skinned;
  }
  const g = new THREE.Group();
  const darkMetal = 0x2d3a49;
  const obsidian = 0x2c2530;
  const wood = 0x7c4f2b;
  const gold = 0xf4c85a;
  const brightGold = 0xffe27a;
  const cream = 0xf6e7c1;

  if (weaponId === 'starter_kronar_lv5') {
    // EVOLVED Nv.5 KRONAR — Martillo Sísmico Divino: giant gilded warhammer with seismic cores & crown spikes
    const parts = [
      { g: PRIM.cyl(8), c: obsidian, p: [0, 0, 0.28], r: [Math.PI / 2, 0, 0], s: [0.18, 1.32, 0.18] },
      { g: PRIM.octa(), c: brightGold, p: [0, 0, -0.34], s: [0.26, 0.26, 0.26] },
      { g: PRIM.cyl(6), c: gold, p: [0, 0, 0.56], r: [Math.PI / 2, 0, 0], s: [0.28, 0.16, 0.28] },
      // Massive double-headed basalt & gold warhammer block
      { g: PRIM.box(), c: darkMetal, p: [0, 0, 0.94], s: [0.86, 0.56, 0.56] },
      { g: PRIM.box(), c: gold, p: [0, 0, 0.94], s: [0.92, 0.36, 0.42] },
      { g: PRIM.box(), c: 0xeb9c3f, p: [0, 0, 0.94], s: [0.30, 0.62, 0.62] },
      // Glowing seismic strike plates on both hammer faces + front impact crest
      { g: PRIM.bevelBox(), c: brightGold, p: [-0.46, 0, 0.94], r: [0, 0, Math.PI / 2], s: [0.44, 0.12, 0.44] },
      { g: PRIM.bevelBox(), c: brightGold, p: [0.46, 0, 0.94], r: [0, 0, Math.PI / 2], s: [0.44, 0.12, 0.44] },
      { g: PRIM.octa(), c: cream, p: [0, 0, 1.28], s: [0.34, 0.34, 0.28] },
      // Top golden crown spikes
      { g: PRIM.cone(4), c: brightGold, p: [-0.26, 0.42, 0.94], s: [0.20, 0.34, 0.20] },
      { g: PRIM.cone(4), c: brightGold, p: [0.26, 0.42, 0.94], s: [0.20, 0.34, 0.20] },
      { g: PRIM.cone(4), c: cream, p: [0, 0.48, 0.94], s: [0.22, 0.42, 0.22] },
    ];
    g.add(buildPartMesh(parts, 0.044, true, 0xffae2b, 0.14));
  } else if (weaponId === 'starter_seleneira_lv5') {
    // EVOLVED Nv.5 SELENEIRA — Arpón Estelar Supremo: gilded twin-crescent celestial railbow + floating star prism
    const parts = [
      { g: PRIM.box(), c: darkMetal, p: [0, 0.04, 0.48], s: [0.28, 0.30, 1.40] },
      { g: PRIM.box(), c: gold, p: [0, 0.04, 0.56], s: [0.32, 0.14, 1.05] },
      // Radiant starlight lance barrel tip
      { g: PRIM.cone(4), c: 0x9cfaff, p: [0, 0.04, 1.34], r: [Math.PI / 2, Math.PI / 4, 0], s: [0.30, 0.48, 0.30] },
      // Sweeping twin crescent bow-wings (golden base + luminous aqua tips!)
      { g: PRIM.box(), c: gold, p: [-0.34, 0.04, 0.80], r: [0, 0.46, 0], s: [0.46, 0.14, 0.16] },
      { g: PRIM.box(), c: gold, p: [0.34, 0.04, 0.80], r: [0, -0.46, 0], s: [0.46, 0.14, 0.16] },
      { g: PRIM.cone(4), c: 0x7ef5ff, p: [-0.62, 0.04, 0.58], r: [-Math.PI / 2, 0, 0.65], s: [0.18, 0.52, 0.16] },
      { g: PRIM.cone(4), c: 0x7ef5ff, p: [0.62, 0.04, 0.58], r: [-Math.PI / 2, 0, -0.65], s: [0.18, 0.52, 0.16] },
      // Elevated starlight crystal rail sight
      { g: PRIM.box(), c: gold, p: [0, 0.24, 0.38], s: [0.14, 0.14, 0.44] },
      { g: PRIM.octa(), c: cream, p: [0, 0.40, 0.42], s: [0.24, 0.26, 0.36] },
      { g: PRIM.box(), c: darkMetal, p: [0, -0.15, 0.04], s: [0.24, 0.26, 0.32] },
    ];
    g.add(buildPartMesh(parts, 0.042, true, 0x6ae8ff, 0.16));
  } else if (weaponId === 'starter_vulkanox_lv5') {
    // EVOLVED Nv.5 VULKANOX — Cañón Volcánico Cataclismo: armored crimson-gold siege mortar with spiked magma crown
    const parts = [
      { g: PRIM.cyl(10, 0.56, 0.50), c: obsidian, p: [0, 0, 0.26], r: [Math.PI / 2, 0, 0], s: [0.74, 0.84, 0.74] },
      { g: PRIM.cyl(10, 0.58, 0.52), c: 0xd9382e, p: [0, 0, 0.40], r: [Math.PI / 2, 0, 0], s: [0.78, 0.30, 0.78] },
      // Flared golden-magma crown muzzle ring
      { g: PRIM.cyl(10, 0.62, 0.54), c: gold, p: [0, 0, 0.74], r: [Math.PI / 2, 0, 0], s: [0.84, 0.28, 0.84] },
      { g: PRIM.cyl(10, 0.54, 0.54), c: 0xff6b2b, p: [0, 0, 0.84], r: [Math.PI / 2, 0, 0], s: [0.76, 0.12, 0.76] },
      // 4 spiked obsidian & ember heat-vent fins around the barrel
      { g: PRIM.cone(4), c: 0xff8c2b, p: [0, 0.44, 0.64], r: [0.35, 0, 0], s: [0.20, 0.38, 0.24] },
      { g: PRIM.cone(4), c: 0xff8c2b, p: [0, -0.44, 0.64], r: [-0.35, 0, Math.PI], s: [0.20, 0.38, 0.24] },
      { g: PRIM.cone(4), c: 0xff8c2b, p: [0.44, 0, 0.64], r: [0, 0, -Math.PI / 2], s: [0.20, 0.38, 0.24] },
      { g: PRIM.cone(4), c: 0xff8c2b, p: [-0.44, 0, 0.64], r: [0, 0, Math.PI / 2], s: [0.20, 0.38, 0.24] },
      // Twin dorsal glowing magma canisters
      { g: PRIM.cyl(6), c: 0xffa630, p: [-0.20, 0.36, 0.16], r: [Math.PI / 2, 0, 0], s: [0.18, 0.48, 0.18] },
      { g: PRIM.cyl(6), c: 0xffa630, p: [0.20, 0.36, 0.16], r: [Math.PI / 2, 0, 0], s: [0.18, 0.48, 0.18] },
    ];
    g.add(buildPartMesh(parts, 0.044, true, 0xff5a1f, 0.16));
    const bore = new THREE.Mesh(
      cachedGeometry('cannon_bore_lv5', () => new THREE.CylinderGeometry(0.27, 0.27, 0.09, 10)),
      BORE_MAT
    );
    bore.rotation.x = Math.PI / 2;
    bore.position.set(0, 0, 0.89);
    bore.userData.noFlash = true;
    g.add(bore);
  } else if (weaponId === 'starter_zephyrion_lv5') {
    // EVOLVED Nv.5 ZEPHYRION — Doble Filo Ciclónico: twin-pronged emerald & gold cyclone blade with storm crystal
    const parts = [
      { g: PRIM.box(), c: darkMetal, p: [0, 0, 0.06], s: [0.22, 0.24, 0.40] },
      // Winged golden storm crossguard
      { g: PRIM.box(), c: gold, p: [0, 0, 0.30], s: [0.58, 0.18, 0.16] },
      { g: PRIM.cone(4), c: brightGold, p: [-0.34, 0, 0.38], r: [0, 0, 0.75], s: [0.16, 0.36, 0.14] },
      { g: PRIM.cone(4), c: brightGold, p: [0.34, 0, 0.38], r: [0, 0, -0.75], s: [0.16, 0.36, 0.14] },
      { g: PRIM.octa(), c: cream, p: [0, 0.06, 0.34], s: [0.22, 0.22, 0.22] },
      // Long razor-emerald primary blade + swept golden-lime secondary dorsal edge!
      { g: PRIM.cone(4), c: 0x6dffcc, p: [0, 0, 0.96], r: [Math.PI / 2, Math.PI / 4, 0], s: [0.46, 1.28, 0.20] },
      { g: PRIM.cone(4), c: 0xc2ff5e, p: [0.16, 0.08, 0.78], r: [Math.PI / 2 - 0.12, Math.PI / 4, -0.25], s: [0.24, 0.88, 0.14] },
      { g: PRIM.box(), c: cream, p: [0, 0, 0.68], s: [0.12, 0.10, 0.68] },
    ];
    g.add(buildPartMesh(parts, 0.042, true, 0x42f59b, 0.16));
  } else if (weaponId === 'starter_sylvana_lv5') {
    // EVOLVED Nv.5 SYLVANA — Cetro del Árbol Sagrado: gilded ancient scepter with blooming lotus petals & glowing crystal halo
    const parts = [
      { g: PRIM.cyl(8), c: 0x6e4226, p: [0, 0, 0.34], r: [Math.PI / 2, 0, 0], s: [0.16, 1.32, 0.16] },
      { g: PRIM.cyl(6), c: gold, p: [0, 0, 0.12], r: [Math.PI / 2, 0, 0], s: [0.24, 0.14, 0.24] },
      { g: PRIM.cyl(6), c: gold, p: [0, 0, 0.84], r: [Math.PI / 2, 0, 0], s: [0.34, 0.18, 0.34] },
      // 4 Blooming emerald & blossom-pink petal prongs cradling the sacred lotus orb
      { g: PRIM.cone(4), c: 0x52c46b, p: [0, 0.26, 1.06], r: [0.7, 0, 0], s: [0.22, 0.46, 0.18] },
      { g: PRIM.cone(4), c: 0x52c46b, p: [0, -0.26, 1.06], r: [Math.PI - 0.7, 0, 0], s: [0.22, 0.46, 0.18] },
      { g: PRIM.cone(4), c: 0xf48fb8, p: [0.26, 0, 1.06], r: [0, 0, -0.85], s: [0.20, 0.44, 0.18] },
      { g: PRIM.cone(4), c: 0xf48fb8, p: [-0.26, 0, 1.06], r: [0, 0, 0.85], s: [0.20, 0.44, 0.18] },
      // Huge radiant crystal lotus orb + golden halo ring!
      { g: PRIM.ico1(), c: 0x7eff9b, p: [0, 0, 1.24], s: [0.56, 0.56, 0.56] },
      { g: PRIM.torus(10, 0.12), c: brightGold, p: [0, 0, 1.24], r: [0.4, 0.5, 0], s: [0.76, 0.76, 0.76] },
    ];
    g.add(buildPartMesh(parts, 0.042, true, 0x62f285, 0.18));
  } else if (weaponId === 'starter_aetherion_lv5') {
    // EVOLVED Nv.5 AETHERION — Orbe del Relámpago +★: radiant storm-gold orb inside dual crossed gyroscope rings & 3 lightning prongs
    const parts = [
      // Sculpted storm-navy & gold channeler gauntlet cuff
      { g: PRIM.cyl(6), c: darkMetal, p: [0, 0, 0.08], r: [Math.PI / 2, 0, 0], s: [0.30, 0.34, 0.30] },
      { g: PRIM.cyl(6), c: gold, p: [0, 0, 0.28], r: [Math.PI / 2, 0, 0], s: [0.36, 0.12, 0.36] },
      // Radiant sky-electric storm core
      { g: PRIM.ico1(), c: 0x62e5ff, p: [0, 0.04, 0.86], s: [0.56, 0.56, 0.56] },
      { g: PRIM.octa(), c: 0xffffff, p: [0, 0.04, 0.86], s: [0.36, 0.44, 0.36] },
      // Dual crossed golden storm gyroscope rings
      { g: PRIM.torus(10, 0.10), c: brightGold, p: [0, 0.04, 0.86], r: [0.55, 0.45, 0], s: [0.84, 0.84, 0.84] },
      { g: PRIM.torus(10, 0.08), c: gold, p: [0, 0.04, 0.86], r: [-0.65, 0.52, 0.4], s: [0.96, 0.96, 0.96] },
      // 3 Jagged thunderbolt emitter prongs framing the orb
      { g: PRIM.cone(4), c: brightGold, p: [0, 0.38, 1.18], r: [Math.PI / 2 - 0.35, 0, 0], s: [0.18, 0.58, 0.16] },
      { g: PRIM.cone(4), c: brightGold, p: [-0.34, -0.18, 1.16], r: [Math.PI / 2 + 0.25, 0, 0.45], s: [0.18, 0.54, 0.16] },
      { g: PRIM.cone(4), c: brightGold, p: [0.34, -0.18, 1.16], r: [Math.PI / 2 + 0.25, 0, -0.45], s: [0.18, 0.54, 0.16] },
    ];
    g.add(buildPartMesh(parts, 0.04, true, 0x52d6ff, 0.32));
  } else if (weaponId === 'starter_nyxario_lv5') {
    // EVOLVED Nv.5 NYXARIO — Grimorio del Eclipse +★: open gilded eclipse tome + 5 orbiting turquoise-gold shadow shards
    const indigo = 0x3b2d6b;
    const teal = 0x52ffd8;
    const parts = [
      // Open tilted mystic grimoire spine & splayed obsidian-gold covers
      { g: PRIM.box(), c: gold, p: [0, 0.04, 0.36], r: [0.35, 0, 0], s: [0.16, 0.14, 0.56] },
      { g: PRIM.box(), c: indigo, p: [-0.24, 0.10, 0.36], r: [0.35, 0, -0.32], s: [0.42, 0.09, 0.54] },
      { g: PRIM.box(), c: indigo, p: [0.24, 0.10, 0.36], r: [0.35, 0, 0.32], s: [0.42, 0.09, 0.54] },
      // Glowing inscribed pages & golden eclipse clasp
      { g: PRIM.box(), c: cream, p: [-0.22, 0.16, 0.38], r: [0.35, 0, -0.30], s: [0.34, 0.06, 0.44] },
      { g: PRIM.box(), c: cream, p: [0.22, 0.16, 0.38], r: [0.35, 0, 0.30], s: [0.34, 0.06, 0.44] },
      { g: PRIM.torus(10, 0.11), c: brightGold, p: [0, 0.34, 0.56], r: [0.45, 0, 0], s: [0.44, 0.44, 0.44] },
      { g: PRIM.octa(), c: teal, p: [0, 0.34, 0.56], s: [0.22, 0.26, 0.22] },
      // 5 Fanned levitating shadow-eclipse shard blades hovering forward!
      { g: PRIM.cone(4), c: teal, p: [0, 0.12, 1.08], r: [Math.PI / 2, Math.PI / 4, 0], s: [0.20, 0.56, 0.14] },
      { g: PRIM.cone(4), c: brightGold, p: [-0.26, 0.14, 0.98], r: [Math.PI / 2, Math.PI / 4, 0.24], s: [0.16, 0.48, 0.12] },
      { g: PRIM.cone(4), c: brightGold, p: [0.26, 0.14, 0.98], r: [Math.PI / 2, Math.PI / 4, -0.24], s: [0.16, 0.48, 0.12] },
      { g: PRIM.cone(4), c: teal, p: [-0.46, 0.10, 0.82], r: [Math.PI / 2, Math.PI / 4, 0.48], s: [0.14, 0.42, 0.11] },
      { g: PRIM.cone(4), c: teal, p: [0.46, 0.10, 0.82], r: [Math.PI / 2, Math.PI / 4, -0.48], s: [0.14, 0.42, 0.11] },
    ];
    g.add(buildPartMesh(parts, 0.038, true, 0x2ce8c2, 0.28));
  } else if (weaponId === 'starter_nyxario') {
    // BASE NYXARIO — Fragmentos del Velo: shadow-indigo channeler focus fanning 3 turquoise mirror blades
    const indigo = 0x3b2d6b;
    const teal = 0x2ce8c2;
    const violet = 0x9b7bf2;
    const parts = [
      { g: PRIM.cyl(6), c: indigo, p: [0, 0, 0.14], r: [Math.PI / 2, 0, 0], s: [0.26, 0.34, 0.26] },
      { g: PRIM.octa(), c: teal, p: [0, 0.04, 0.48], s: [0.28, 0.30, 0.28] },
      { g: PRIM.torus(8, 0.10), c: violet, p: [0, 0.04, 0.48], r: [Math.PI / 2, 0, 0], s: [0.46, 0.46, 0.46] },
      // 3 Floating spectral shadow blades fanned forward
      { g: PRIM.cone(4), c: teal, p: [0, 0.06, 0.98], r: [Math.PI / 2, Math.PI / 4, 0], s: [0.18, 0.50, 0.12] },
      { g: PRIM.cone(4), c: violet, p: [-0.28, 0.04, 0.86], r: [Math.PI / 2, Math.PI / 4, 0.32], s: [0.16, 0.44, 0.11] },
      { g: PRIM.cone(4), c: violet, p: [0.28, 0.04, 0.86], r: [Math.PI / 2, Math.PI / 4, -0.32], s: [0.16, 0.44, 0.11] },
    ];
    g.add(buildPartMesh(parts, 0.038, true, 0x2ce8c2, 0.24));
  } else if (weaponId === 'starter_alchemion_lv5') {
    // EVOLVED Nv.5 ALCHEMION — Crisol Filosofal +★: gilded crucible emitter + Philosopher's Stone + 4 elemental gems!
    const emerald = 0x26b394;
    const brass = 0xd99b2e;
    const parts = [
      // Gilded crucible chassis & handle
      { g: PRIM.cyl(6), c: DARK_NAVY_HEX, p: [0, 0, 0.16], r: [Math.PI / 2, 0, 0], s: [0.26, 0.40, 0.26] },
      { g: PRIM.cyl(8, 0.36, 0.28), c: brass, p: [0, 0.04, 0.56], r: [Math.PI / 2, 0, 0], s: [0.46, 0.44, 0.46] },
      { g: PRIM.cyl(8, 0.44, 0.36), c: brightGold, p: [0, 0.04, 0.86], r: [Math.PI / 2, 0, 0], s: [0.54, 0.24, 0.54] },
      // Levitating Philosopher's Stone prism + dual golden transmutation rings
      { g: PRIM.octa(), c: 0xffd15c, p: [0, 0.06, 1.16], s: [0.34, 0.38, 0.34] },
      { g: PRIM.torus(10, 0.10), c: emerald, p: [0, 0.06, 1.06], r: [0.3, 0, 0], s: [0.58, 0.58, 0.58] },
      // 4 Elemental Rune Micro-Crystals framing the crucible mouth (Fire, Ice, Poison, Thunder!)
      { g: PRIM.octa(), c: 0xff5400, p: [0, 0.36, 0.96], s: [0.16, 0.18, 0.16] },
      { g: PRIM.octa(), c: 0x7ef5ff, p: [0.34, 0.06, 0.96], s: [0.16, 0.18, 0.16] },
      { g: PRIM.octa(), c: 0x56f07a, p: [0, -0.24, 0.96], s: [0.16, 0.18, 0.16] },
      { g: PRIM.octa(), c: 0xffe57f, p: [-0.34, 0.06, 0.96], s: [0.16, 0.18, 0.16] },
    ];
    g.add(buildPartMesh(parts, 0.038, true, 0xffd15c, 0.30));
  } else if (weaponId === 'starter_alchemion') {
    // BASE ALCHEMION — Vial Destilador: brass-rimmed glass distillation launcher + luminous emerald flask
    const emerald = 0x3ef0be;
    const brass = 0xe8b648;
    const parts = [
      { g: PRIM.cyl(6), c: DARK_NAVY_HEX, p: [0, -0.02, 0.18], r: [Math.PI / 2, 0, 0], s: [0.22, 0.42, 0.22] },
      { g: PRIM.cyl(7, 0.26, 0.34), c: brass, p: [0, 0.02, 0.54], r: [Math.PI / 2, 0, 0], s: [0.40, 0.36, 0.40] },
      // Glowing faceted alchemy bulb + pouring spout
      { g: PRIM.dodeca(), c: emerald, p: [0, 0.06, 0.90], s: [0.44, 0.44, 0.44] },
      { g: PRIM.torus(8, 0.10), c: brass, p: [0, 0.06, 0.90], r: [Math.PI / 2, 0, 0], s: [0.50, 0.50, 0.50] },
      { g: PRIM.cone(6), c: 0xffe066, p: [0, 0.06, 1.20], r: [Math.PI / 2, 0, 0], s: [0.20, 0.28, 0.20] },
    ];
    g.add(buildPartMesh(parts, 0.038, true, 0x3ef0be, 0.24));
  } else if (weaponId === 'starter_hefaestion_lv5') {
    // EVOLVED Nv.5 HEFAESTION — Forjadora Automática +★: gilded tri-barrel plasma rivet-forger with brass gear drum & wrench claws!
    const copper = 0xd97a2b;
    const iron = 0x3b4858;
    const cyan = 0x45e8ff;
    const parts = [
      // Reinforced grip & gunmetal chassis
      { g: PRIM.box(), c: DARK_NAVY_HEX, p: [0, -0.10, 0.14], r: [0.22, 0, 0], s: [0.20, 0.32, 0.22] },
      { g: PRIM.box(), c: iron, p: [0, 0.06, 0.48], s: [0.34, 0.28, 0.68] },
      { g: PRIM.box(), c: brightGold, p: [0, 0.19, 0.52], s: [0.38, 0.10, 0.58] },
      // Brass side gear drum + luminous cyan plasma core!
      { g: PRIM.cyl(8), c: copper, p: [0, 0.02, 0.44], r: [0, 0, Math.PI / 2], s: [0.30, 0.44, 0.30] },
      { g: PRIM.torus(8, 0.12), c: brightGold, p: [0, 0.06, 0.78], s: [0.36, 0.36, 0.30] },
      { g: PRIM.octa(), c: cyan, p: [0, 0.10, 0.56], s: [0.22, 0.22, 0.30] },
      // Tri-barrel plasma rivet emitters
      { g: PRIM.cyl(8), c: iron, p: [-0.11, 0.12, 1.00], r: [Math.PI / 2, 0, 0], s: [0.11, 0.46, 0.11] },
      { g: PRIM.cyl(8), c: iron, p: [0.11, 0.12, 1.00], r: [Math.PI / 2, 0, 0], s: [0.11, 0.46, 0.11] },
      { g: PRIM.cyl(8), c: brightGold, p: [0, 0.01, 1.06], r: [Math.PI / 2, 0, 0], s: [0.13, 0.52, 0.13] },
      // Iconic golden wrench-claw arc prongs at muzzle
      { g: PRIM.box(), c: brightGold, p: [-0.20, 0.06, 1.18], r: [0, 0.25, 0], s: [0.09, 0.14, 0.32] },
      { g: PRIM.box(), c: brightGold, p: [0.20, 0.06, 1.18], r: [0, -0.25, 0], s: [0.09, 0.14, 0.32] },
      { g: PRIM.ico0(), c: cyan, p: [0, 0.06, 1.24], s: [0.16, 0.16, 0.16] },
    ];
    g.add(buildPartMesh(parts, 0.038, true, 0x45e8ff, 0.28));
  } else if (weaponId === 'starter_hefaestion') {
    // BASE HEFAESTION — Llave de Engranajes: copper-iron plasma wrench-blaster with glowing cyan arc coil!
    const copper = 0xd97a2b;
    const iron = 0x3b4858;
    const brass = 0xf4c44e;
    const cyan = 0x45e8ff;
    const parts = [
      // Heavy tool grip & copper shaft
      { g: PRIM.box(), c: DARK_NAVY_HEX, p: [0, -0.06, 0.14], r: [0.18, 0, 0], s: [0.18, 0.28, 0.22] },
      { g: PRIM.box(), c: iron, p: [0, 0.05, 0.48], s: [0.24, 0.22, 0.62] },
      { g: PRIM.cyl(8), c: copper, p: [0, 0.06, 0.48], r: [0, 0, Math.PI / 2], s: [0.24, 0.32, 0.24] },
      // Brass hexagonal open-jaw wrench head with cyan plasma spark coil inside!
      { g: PRIM.box(), c: brass, p: [0, 0.06, 0.86], s: [0.40, 0.18, 0.22] },
      { g: PRIM.box(), c: brass, p: [-0.18, 0.06, 1.08], r: [0, 0.14, 0], s: [0.12, 0.18, 0.34] },
      { g: PRIM.box(), c: brass, p: [0.18, 0.06, 1.08], r: [0, -0.14, 0], s: [0.12, 0.18, 0.34] },
      { g: PRIM.octa(), c: cyan, p: [0, 0.06, 1.04], s: [0.19, 0.19, 0.22] },
    ];
    g.add(buildPartMesh(parts, 0.038, true, 0x45e8ff, 0.22));
  } else if (weaponId === 'starter_aurelius_lv5') {
    // EVOLVED Nv.5 AURELIUS — Hoja Solar +★: radiant golden paladin sun-blade blaster with twin solar edge fins & bright core!
    const azure = 0x3b82e6;
    const ivory = 0xf4f7fc;
    const parts = [
      // Golden hilt & winged paladin crossguard
      { g: PRIM.cyl(6), c: DARK_NAVY_HEX, p: [0, 0, 0.14], r: [Math.PI / 2, 0, 0], s: [0.18, 0.42, 0.18] },
      { g: PRIM.octa(), c: brightGold, p: [0, 0, -0.10], s: [0.22, 0.22, 0.22] },
      { g: PRIM.box(), c: brightGold, p: [0, 0.02, 0.38], s: [0.76, 0.16, 0.18] },
      { g: PRIM.cone(4), c: azure, p: [-0.38, 0.02, 0.44], r: [Math.PI / 2, 0, 0.35], s: [0.14, 0.28, 0.14] },
      { g: PRIM.cone(4), c: azure, p: [0.38, 0.02, 0.44], r: [Math.PI / 2, 0, -0.35], s: [0.14, 0.28, 0.14] },
      // Broad radiant solar blade split around luminous white-gold energy core
      { g: PRIM.box(), c: ivory, p: [-0.11, 0.02, 0.88], s: [0.12, 0.10, 0.90] },
      { g: PRIM.box(), c: ivory, p: [0.11, 0.02, 0.88], s: [0.12, 0.10, 0.90] },
      { g: PRIM.box(), c: brightGold, p: [0, 0.02, 0.84], s: [0.11, 0.14, 0.82] },
      { g: PRIM.cone(4), c: brightGold, p: [0, 0.02, 1.50], r: [Math.PI / 2, Math.PI / 4, 0], s: [0.38, 0.48, 0.16] },
      { g: PRIM.octa(), c: 0xfff8cc, p: [0, 0.04, 0.56], s: [0.22, 0.22, 0.24] },
    ];
    g.add(buildPartMesh(parts, 0.038, true, 0xffe066, 0.32));
  } else if (weaponId === 'starter_aurelius') {
    // BASE AURELIUS — Espada-Bláster del Alba: noble ivory-silver & royal-blue dawn knight blaster-blade with golden sun guard!
    const azure = 0x3b82e6;
    const steel = 0xdce6f2;
    const parts = [
      // Knightly grip & golden crossguard
      { g: PRIM.box(), c: DARK_NAVY_HEX, p: [0, -0.06, 0.12], r: [0.16, 0, 0], s: [0.17, 0.28, 0.22] },
      { g: PRIM.box(), c: gold, p: [0, 0.04, 0.34], s: [0.56, 0.15, 0.15] },
      // Dawn-steel & azure energy barrel-blade
      { g: PRIM.box(), c: azure, p: [0, 0.04, 0.64], s: [0.24, 0.18, 0.56] },
      { g: PRIM.cone(4), c: steel, p: [0, 0.04, 1.12], r: [Math.PI / 2, Math.PI / 4, 0], s: [0.30, 0.68, 0.16] },
      { g: PRIM.octa(), c: 0xffe57f, p: [0, 0.06, 0.88], s: [0.17, 0.17, 0.22] },
    ];
    g.add(buildPartMesh(parts, 0.038, true, 0x62b4ff, 0.20));
  } else if (weaponType === 'pistol') {
    // Pistola (`pistol`): Compact Tactical Sidearm / Revolver / Desert Eagle / Dual Gold Eagles
    const isHigh = rarity === 'epic' || rarity === 'legendary';
    const gunMetal = 0x27313d;
    const grip = 0x1c222b;
    const isDual = weaponId === 'fw_dual_beretta_gold';
    const parts = isDual
      ? [
          // Twin golden-accent tactical sidearms side-by-side!
          { g: PRIM.box(), c: colorHex, p: [-0.18, 0.08, 0.42], s: [0.14, 0.17, 0.66] },
          { g: PRIM.box(), c: gunMetal, p: [-0.18, 0.01, 0.36], s: [0.13, 0.09, 0.56] },
          { g: PRIM.box(), c: grip, p: [-0.18, -0.14, 0.14], r: [0.22, 0, 0], s: [0.12, 0.26, 0.18] },
          { g: PRIM.box(), c: colorHex, p: [0.18, 0.08, 0.42], s: [0.14, 0.17, 0.66] },
          { g: PRIM.box(), c: gunMetal, p: [0.18, 0.01, 0.36], s: [0.13, 0.09, 0.56] },
          { g: PRIM.box(), c: grip, p: [0.18, -0.14, 0.14], r: [0.22, 0, 0], s: [0.12, 0.26, 0.18] },
          { g: PRIM.box(), c: brightGold, p: [-0.18, 0.18, 0.66], s: [0.06, 0.06, 0.08] },
          { g: PRIM.box(), c: brightGold, p: [0.18, 0.18, 0.66], s: [0.06, 0.06, 0.08] },
        ]
      : [
          { g: PRIM.box(), c: colorHex, p: [0, 0.10, 0.44], s: [0.19, 0.20, 0.78] },
          { g: PRIM.box(), c: gunMetal, p: [0, -0.02, 0.34], s: [0.17, 0.11, 0.64] },
          { g: PRIM.box(), c: grip, p: [0, -0.18, 0.10], r: [0.26, 0, 0], s: [0.16, 0.32, 0.22] },
          { g: PRIM.cyl(8), c: gunMetal, p: [0, 0.11, 0.88], r: [Math.PI / 2, 0, 0], s: [0.12, 0.18, 0.12] },
          { g: PRIM.box(), c: isHigh ? brightGold : cream, p: [0, 0.22, 0.74], s: [0.07, 0.07, 0.10] },
        ];
    if (weaponId === 'fw_revolver_357') {
      parts.push({ g: PRIM.cyl(8), c: darkMetal, p: [0, 0.06, 0.36], r: [Math.PI / 2, 0, 0], s: [0.27, 0.28, 0.27] });
    }
    g.add(buildPartMesh(parts, 0.038));
  } else if (weaponType === 'smg') {
    // SMG / Ametralladora (`smg`): Compact Submachine Gun or Rotary Vulcan Minigun
    const isVulcan = weaponId === 'fw_minigun_vulcan';
    const gunMetal = 0x26313f;
    const grip = 0x1b212a;
    const parts = isVulcan
      ? [
          // Heavy multi-barrel rotary Vulcan minigun with ammo drum!
          { g: PRIM.box(), c: gunMetal, p: [0, 0.04, 0.24], s: [0.40, 0.38, 0.56] },
          { g: PRIM.cyl(8), c: colorHex, p: [0, -0.22, 0.22], r: [0, 0, Math.PI / 2], s: [0.34, 0.34, 0.34] },
          { g: PRIM.cyl(6), c: darkMetal, p: [-0.11, 0.12, 0.88], r: [Math.PI / 2, 0, 0], s: [0.10, 0.92, 0.10] },
          { g: PRIM.cyl(6), c: darkMetal, p: [0.11, 0.12, 0.88], r: [Math.PI / 2, 0, 0], s: [0.10, 0.92, 0.10] },
          { g: PRIM.cyl(6), c: darkMetal, p: [0, -0.05, 0.88], r: [Math.PI / 2, 0, 0], s: [0.10, 0.92, 0.10] },
          { g: PRIM.cyl(8), c: brightGold, p: [0, 0.05, 0.72], r: [Math.PI / 2, 0, 0], s: [0.34, 0.14, 0.34] },
          { g: PRIM.cyl(8), c: colorHex, p: [0, 0.05, 1.18], r: [Math.PI / 2, 0, 0], s: [0.34, 0.14, 0.34] },
          { g: PRIM.box(), c: grip, p: [0, 0.30, 0.30], s: [0.24, 0.08, 0.36] },
        ]
      : [
          { g: PRIM.box(), c: gunMetal, p: [0, 0.06, 0.38], s: [0.22, 0.24, 0.82] },
          { g: PRIM.box(), c: colorHex, p: [0, 0.12, 0.44], s: [0.25, 0.12, 0.62] },
          { g: PRIM.box(), c: grip, p: [0, -0.15, 0.12], r: [0.20, 0, 0], s: [0.16, 0.28, 0.20] },
          // Extended vertical/angled SMG stick magazine
          { g: PRIM.box(), c: darkMetal, p: [0, -0.24, 0.56], r: [-0.18, 0, 0], s: [0.13, 0.42, 0.18] },
          { g: PRIM.cyl(8), c: darkMetal, p: [0, 0.07, 0.92], r: [Math.PI / 2, 0, 0], s: [0.12, 0.34, 0.12] },
          { g: PRIM.box(), c: grip, p: [0, 0.04, -0.14], s: [0.14, 0.22, 0.28] },
        ];
    g.add(buildPartMesh(parts, 0.038));
  } else if (weaponType === 'rifle') {
    // Rifle de Asalto (`rifle`): Full Tactical Assault Carbine with stock, curved mag & reflex optic
    const isHigh = rarity === 'epic' || rarity === 'legendary';
    const gunMetal = 0x263240;
    const grip = 0x1c232d;
    const stockCol = weaponId === 'fw_rifle_ak47' ? wood : grip;
    const parts = [
      { g: PRIM.box(), c: stockCol, p: [0, 0.00, -0.18], s: [0.18, 0.26, 0.40] },
      { g: PRIM.box(), c: gunMetal, p: [0, 0.06, 0.36], s: [0.22, 0.24, 0.82] },
      { g: PRIM.box(), c: colorHex, p: [0, 0.08, 0.68], s: [0.24, 0.18, 0.48] },
      { g: PRIM.box(), c: grip, p: [0, -0.16, 0.14], r: [0.24, 0, 0], s: [0.15, 0.28, 0.18] },
      { g: PRIM.box(), c: darkMetal, p: [0, -0.22, 0.52], r: [-0.26, 0, 0], s: [0.14, 0.38, 0.20] },
      { g: PRIM.cyl(8), c: gunMetal, p: [0, 0.08, 1.14], r: [Math.PI / 2, 0, 0], s: [0.11, 0.52, 0.11] },
      // Reflex tactical optic on top rail
      { g: PRIM.box(), c: isHigh ? brightGold : darkMetal, p: [0, 0.24, 0.34], s: [0.16, 0.14, 0.30] },
      { g: PRIM.box(), c: colorHex, p: [0, 0.24, 0.50], s: [0.11, 0.09, 0.06] },
    ];
    g.add(buildPartMesh(parts, 0.038));
  } else if (weaponType === 'sniper') {
    // Rifle de Francotirador (`sniper`): Extra-Long Precision Barrel, Heavy Muzzle Brake, Scope & Bipod
    const isHigh = rarity === 'epic' || rarity === 'legendary';
    const gunMetal = 0x222c38;
    const stockCol = weaponId === 'fw_sniper_bolt' ? 0x526157 : 0x1c232d;
    const parts = [
      { g: PRIM.box(), c: stockCol, p: [0, -0.02, -0.22], s: [0.18, 0.26, 0.46] },
      { g: PRIM.box(), c: gunMetal, p: [0, 0.05, 0.36], s: [0.22, 0.22, 0.84] },
      { g: PRIM.box(), c: colorHex, p: [0, 0.07, 0.52], s: [0.25, 0.14, 0.54] },
      // Extra-long precision barrel + boxy .50 cal muzzle brake
      { g: PRIM.cyl(8), c: darkMetal, p: [0, 0.08, 1.24], r: [Math.PI / 2, 0, 0], s: [0.11, 1.05, 0.11] },
      { g: PRIM.box(), c: isHigh ? brightGold : colorHex, p: [0, 0.08, 1.76], s: [0.22, 0.16, 0.22] },
      // Elevated telescopic sniper scope with glowing lens
      { g: PRIM.cyl(8), c: gunMetal, p: [0, 0.28, 0.42], r: [Math.PI / 2, 0, 0], s: [0.16, 0.66, 0.16] },
      { g: PRIM.cyl(8), c: colorHex, p: [0, 0.28, 0.76], r: [Math.PI / 2, 0, 0], s: [0.20, 0.10, 0.20] },
      // Folded front tactical bipod legs
      { g: PRIM.box(), c: darkMetal, p: [-0.14, -0.14, 1.06], r: [0.35, 0, 0.35], s: [0.07, 0.34, 0.07] },
      { g: PRIM.box(), c: darkMetal, p: [0.14, -0.14, 1.06], r: [0.35, 0, -0.35], s: [0.07, 0.34, 0.07] },
      { g: PRIM.box(), c: darkMetal, p: [0, -0.18, 0.42], s: [0.14, 0.24, 0.22] },
    ];
    g.add(buildPartMesh(parts, 0.038));
  } else if (weaponType === 'shotgun') {
    // Escopeta (`shotgun`): Chunky Pump/Combat Shotgun with Heavy Barrel + Under-Barrel Tube & Forend
    const isHigh = rarity === 'epic' || rarity === 'legendary';
    const gunMetal = 0x26313e;
    const stockCol = weaponId === 'fw_shotgun_pump' ? wood : 0x1e2530;
    const parts = [
      { g: PRIM.box(), c: stockCol, p: [0, -0.04, -0.16], r: [0.12, 0, 0], s: [0.20, 0.24, 0.46] },
      { g: PRIM.box(), c: gunMetal, p: [0, 0.06, 0.34], s: [0.26, 0.26, 0.66] },
      // Heavy upper barrel + under-barrel shell tube
      { g: PRIM.cyl(8), c: darkMetal, p: [0, 0.12, 0.94], r: [Math.PI / 2, 0, 0], s: [0.16, 0.74, 0.16] },
      { g: PRIM.cyl(8), c: gunMetal, p: [0, -0.02, 0.88], r: [Math.PI / 2, 0, 0], s: [0.14, 0.62, 0.14] },
      // Chunky pump-action forend grip in rarity color
      { g: PRIM.box(), c: colorHex, p: [0, -0.02, 0.86], s: [0.28, 0.20, 0.42] },
      { g: PRIM.box(), c: isHigh ? brightGold : cream, p: [0, 0.21, 0.44], s: [0.14, 0.07, 0.34] },
    ];
    if (weaponId === 'fw_shotgun_aa12') {
      parts.push({ g: PRIM.cyl(8), c: darkMetal, p: [0, -0.22, 0.42], r: [0, 0, Math.PI / 2], s: [0.34, 0.22, 0.34] });
    }
    g.add(buildPartMesh(parts, 0.04));
  } else if (weaponType === 'rocket_launcher') {
    // Lanzacohetes (`rocket_launcher`): Thick Tubular Launcher + Rear Exhaust + Protruding Warhead Cone!
    const isHigh = rarity === 'epic' || rarity === 'legendary';
    const tubeCol = weaponId === 'fw_rocket_rpg' ? 0x4f6d47 : 0x2b3645;
    const parts = [
      // Heavy tubular launcher barrel + rear flared exhaust vent
      { g: PRIM.cyl(10, 0.50, 0.50), c: tubeCol, p: [0, 0.08, 0.44], r: [Math.PI / 2, 0, 0], s: [0.46, 1.32, 0.46] },
      { g: PRIM.cyl(10, 0.60, 0.48), c: darkMetal, p: [0, 0.08, -0.24], r: [Math.PI / 2, 0, 0], s: [0.54, 0.26, 0.54] },
      { g: PRIM.cyl(10, 0.56, 0.52), c: isHigh ? brightGold : colorHex, p: [0, 0.08, 0.96], r: [Math.PI / 2, 0, 0], s: [0.54, 0.20, 0.54] },
      // Protruding warhead cone peeking out the muzzle!
      { g: PRIM.cone(8), c: colorHex, p: [0, 0.08, 1.24], r: [Math.PI / 2, 0, 0], s: [0.42, 0.46, 0.42] },
      { g: PRIM.cone(6), c: 0xff5400, p: [0, 0.08, 1.44], r: [Math.PI / 2, 0, 0], s: [0.22, 0.22, 0.22] },
      // Pistol grip & side optical sight
      { g: PRIM.box(), c: obsidian, p: [0, -0.20, 0.22], r: [0.18, 0, 0], s: [0.16, 0.30, 0.20] },
      { g: PRIM.box(), c: darkMetal, p: [0.26, 0.16, 0.46], s: [0.16, 0.18, 0.32] },
    ];
    g.add(buildPartMesh(parts, 0.042));
  } else if (weaponType === 'laser_gun') {
    // Rifle Láser (`laser_gun`): Sleek Angular Tactical Laser Rifle with Glowing Energy Cell & Focusing Emitter
    const isHigh = rarity === 'epic' || rarity === 'legendary';
    const chassis = 0x263344;
    const parts = [
      { g: PRIM.box(), c: chassis, p: [0, 0.02, -0.14], s: [0.18, 0.24, 0.36] },
      { g: PRIM.box(), c: chassis, p: [0, 0.06, 0.44], s: [0.26, 0.26, 0.96] },
      // Glowing energy battery cell on top & side cooling fins
      { g: PRIM.cyl(8), c: colorHex, p: [0, 0.24, 0.34], r: [Math.PI / 2, 0, 0], s: [0.18, 0.46, 0.18] },
      { g: PRIM.box(), c: colorHex, p: [-0.16, 0.06, 0.68], s: [0.08, 0.14, 0.48] },
      { g: PRIM.box(), c: colorHex, p: [0.16, 0.06, 0.68], s: [0.08, 0.14, 0.48] },
      // Tapered focusing laser emitter nozzle
      { g: PRIM.cyl(8, 0.34, 0.50), c: isHigh ? brightGold : darkMetal, p: [0, 0.06, 1.06], r: [Math.PI / 2, 0, 0], s: [0.28, 0.32, 0.28] },
      { g: PRIM.octa(), c: cream, p: [0, 0.06, 1.24], s: [0.20, 0.20, 0.22] },
      { g: PRIM.box(), c: obsidian, p: [0, -0.16, 0.14], r: [0.22, 0, 0], s: [0.15, 0.28, 0.18] },
    ];
    g.add(buildPartMesh(parts, 0.038, true, colorHex, isHigh ? 0.32 : 0.24));
  } else if (weaponType === 'railgun') {
    // Cañón de Riel (`railgun`): Massive Twin Parallel Electromagnetic Rails + Rear Capacitor Block + Glowing Plasma Core
    const isHigh = rarity === 'epic' || rarity === 'legendary';
    const chassis = 0x202b38;
    const parts = [
      // Heavy rear capacitor housing
      { g: PRIM.box(), c: chassis, p: [0, 0.04, 0.16], s: [0.38, 0.38, 0.72] },
      { g: PRIM.box(), c: isHigh ? brightGold : darkMetal, p: [0, 0.26, 0.18], s: [0.28, 0.14, 0.50] },
      // Twin long parallel magnetic accelerator rails (upper/lower or left/right)
      { g: PRIM.box(), c: darkMetal, p: [-0.19, 0.05, 1.04], s: [0.13, 0.24, 1.18] },
      { g: PRIM.box(), c: darkMetal, p: [0.19, 0.05, 1.04], s: [0.13, 0.24, 1.18] },
      // Glowing electromagnetic coils & central plasma accelerator strip!
      { g: PRIM.box(), c: colorHex, p: [0, 0.05, 1.02], s: [0.14, 0.12, 1.08] },
      { g: PRIM.box(), c: isHigh ? brightGold : colorHex, p: [-0.24, 0.05, 0.78], s: [0.08, 0.14, 0.18] },
      { g: PRIM.box(), c: isHigh ? brightGold : colorHex, p: [0.24, 0.05, 0.78], s: [0.08, 0.14, 0.18] },
      { g: PRIM.box(), c: isHigh ? brightGold : colorHex, p: [-0.24, 0.05, 1.26], s: [0.08, 0.14, 0.18] },
      { g: PRIM.box(), c: isHigh ? brightGold : colorHex, p: [0.24, 0.05, 1.26], s: [0.08, 0.14, 0.18] },
      { g: PRIM.octa(), c: cream, p: [0, 0.05, 1.56], s: [0.20, 0.20, 0.24] },
    ];
    g.add(buildPartMesh(parts, 0.04, true, colorHex, isHigh ? 0.34 : 0.26));
  } else if (weaponId.includes('aetherion') || weaponType === 'lightning_strike') {
    // Rayo Celestial (`lightning_strike`): floating electric storm orb ringed by tilted golden band & spark prongs
    const isHigh = rarity === 'epic' || rarity === 'legendary';
    const parts = [
      { g: PRIM.cyl(6), c: darkMetal, p: [0, 0, 0.08], r: [Math.PI / 2, 0, 0], s: [0.26, 0.30, 0.26] },
      { g: PRIM.cyl(6), c: isHigh ? brightGold : gold, p: [0, 0, 0.26], r: [Math.PI / 2, 0, 0], s: [0.32, 0.10, 0.32] },
      { g: PRIM.ico1(), c: colorHex, p: [0, 0.04, 0.78], s: [0.48, 0.48, 0.48] },
      { g: PRIM.torus(10, 0.10), c: isHigh ? brightGold : gold, p: [0, 0.04, 0.78], r: [0.65, 0.35, 0], s: [0.72, 0.72, 0.72] },
      { g: PRIM.octa(), c: brightGold, p: [-0.38, 0.04, 0.86], s: [0.16, 0.26, 0.16] },
      { g: PRIM.octa(), c: brightGold, p: [0.38, 0.04, 0.86], s: [0.16, 0.26, 0.16] },
    ];
    if (isHigh) {
      parts.push({ g: PRIM.torus(10, 0.08), c: cream, p: [0, 0.04, 0.78], r: [-0.6, 0.45, 0.3], s: [0.88, 0.88, 0.88] });
    }
    g.add(buildPartMesh(parts, 0.04, true, colorHex, isHigh ? 0.28 : 0.22));
  } else if (weaponId.includes('kronar') || weaponId.includes('halberd') || weaponType === 'melee_cone') {
    // Pesada (`melee_cone`): Chunky Heavy Warhammer / Halberd / Greataxe
    const isHigh = rarity === 'epic' || rarity === 'legendary';
    const parts = [
      { g: PRIM.cyl(8), c: isHigh ? obsidian : wood, p: [0, 0, 0.26], r: [Math.PI / 2, 0, 0], s: [0.16, 1.22, 0.16] },
      { g: PRIM.box(), c: darkMetal, p: [0, 0, 0.86], s: [0.74, 0.50, 0.50] },
      { g: PRIM.box(), c: colorHex, p: [0, 0, 0.86], s: [0.80, 0.36, 0.36] },
      { g: PRIM.box(), c: isHigh ? brightGold : gold, p: [0, 0, 0.86], s: [0.24, 0.54, 0.54] },
      { g: PRIM.bevelBox(), c: cream, p: [0, 0, 1.13], r: [Math.PI / 2, 0, 0], s: [0.44, 0.10, 0.44] },
    ];
    if (isHigh) {
      parts.push({ g: PRIM.cone(4), c: brightGold, p: [0, 0.42, 0.86], s: [0.22, 0.36, 0.22] });
    }
    g.add(buildPartMesh(parts, 0.042));
  } else if (weaponType === 'beam') {
    // Haz Láser (`beam`): Twin-prong Celestial Prism Rail-Cannon
    const isHigh = rarity === 'epic' || rarity === 'legendary';
    const parts = [
      { g: PRIM.box(), c: darkMetal, p: [0, 0.02, 0.36], s: [0.30, 0.30, 0.96] },
      { g: PRIM.box(), c: isHigh ? brightGold : gold, p: [-0.20, 0.04, 0.92], s: [0.10, 0.16, 0.72] },
      { g: PRIM.box(), c: isHigh ? brightGold : gold, p: [0.20, 0.04, 0.92], s: [0.10, 0.16, 0.72] },
      { g: PRIM.octa(), c: colorHex, p: [0, 0.04, 0.96], s: [0.26, 0.26, 0.54] },
      { g: PRIM.octa(), c: cream, p: [0, 0.26, 0.44], s: [0.20, 0.22, 0.30] },
    ];
    g.add(buildPartMesh(parts, 0.04, true, colorHex, isHigh ? 0.28 : 0.18));
  } else if (weaponType === 'spore_bounce' && !weaponId.includes('sylvana')) {
    // Rebote (`spore_bounce`): Glowing Floating Chakram / Pantheon Ring
    const isHigh = rarity === 'epic' || rarity === 'legendary';
    const parts = [
      { g: PRIM.box(), c: darkMetal, p: [0, 0, 0.10], s: [0.20, 0.20, 0.32] },
      { g: PRIM.torus(12, 0.16), c: colorHex, p: [0, 0.04, 0.78], r: [Math.PI / 2, 0, 0], s: [0.78, 0.78, 0.78] },
      { g: PRIM.torus(10, 0.09), c: isHigh ? brightGold : gold, p: [0, 0.04, 0.78], r: [Math.PI / 2, 0, 0], s: [0.56, 0.56, 0.56] },
      { g: PRIM.octa(), c: cream, p: [0, 0.04, 0.78], s: [0.26, 0.26, 0.26] },
    ];
    g.add(buildPartMesh(parts, 0.04, true, colorHex, isHigh ? 0.24 : 0.15));
  } else if (weaponType === 'spread') {
    // Abanico (`spread`): Wide Multi-Barrel Fan Crossbow / Mystic Scepter
    const isHigh = rarity === 'epic' || rarity === 'legendary';
    const parts = [
      { g: PRIM.box(), c: darkMetal, p: [0, 0.02, 0.34], s: [0.24, 0.26, 0.96] },
      { g: PRIM.box(), c: isHigh ? brightGold : gold, p: [0, 0.04, 0.78], s: [0.84, 0.16, 0.20] },
      { g: PRIM.cone(4), c: colorHex, p: [-0.34, 0.04, 0.98], r: [Math.PI / 2, 0, 0.28], s: [0.18, 0.42, 0.18] },
      { g: PRIM.cone(4), c: colorHex, p: [0, 0.04, 1.04], r: [Math.PI / 2, 0, 0], s: [0.20, 0.46, 0.20] },
      { g: PRIM.cone(4), c: colorHex, p: [0.34, 0.04, 0.98], r: [Math.PI / 2, 0, -0.28], s: [0.18, 0.42, 0.18] },
    ];
    g.add(buildPartMesh(parts, 0.04));
  } else if (weaponType === 'bow') {
    // Arco (`bow`): Curved Geometric Bow with Upper/Lower Limbs, Grip, Decorative Blossoms, String & Retractable Arrow!
    const isHigh = rarity === 'epic' || rarity === 'legendary';
    const isFloral =
      weaponId.includes('petalia') ||
      weaponId.includes('petal') ||
      weaponId.includes('seraph');
    const limbCol = isFloral ? 0xd92e68 : weaponId.includes('thorn') ? 0x762b55 : weaponId.includes('cypress') ? 0x9b653c : colorHex;
    const limbAccent = isFloral ? 0xe83f55 : isHigh ? brightGold : gold;
    const trimCol = isFloral ? 0xf6c26c : isHigh ? brightGold : gold;
    const fletchCol = isFloral ? 0xec5f87 : weaponId.includes('thorn') ? 0x56f07a : weaponId.includes('cypress') ? 0x8be28b : colorHex;
    const shaftCol = isFloral ? 0x754251 : 0x5e3e2c;
    const tipCol = isFloral ? 0xf8c971 : isHigh ? brightGold : 0xeef5fc;

    // Curved vertical bow frame (oriented facing +Z, limbs sweeping up/down along Y and slightly back along -Z)
    const isEvolvedFloral =
      isFloral && (weaponId.includes('lv5') || weaponId.includes('seraph') || rarity === 'legendary');
    const bowParts = [
      // Central grip body (Cuerpo)
      { g: PRIM.box(), c: trimCol, p: [0, 0, 0.44], s: [0.16, 0.34, 0.16] },
      { g: PRIM.box(), c: limbCol, p: [0, 0, 0.50], s: [0.18, 0.18, 0.10] },
      // Upper limb (Pala Superior) — sculpted recurve segments with golden outer spine
      { g: PRIM.box(), c: limbCol, p: [0, 0.32, 0.40], r: [-0.26, 0, 0], s: [0.14, 0.40, 0.13] },
      { g: PRIM.box(), c: trimCol, p: [0, 0.32, 0.46], r: [-0.26, 0, 0], s: [0.10, 0.36, 0.06] },
      { g: PRIM.box(), c: limbAccent, p: [0, 0.64, 0.24], r: [-0.64, 0, 0], s: [0.12, 0.38, 0.11] },
      { g: PRIM.box(), c: trimCol, p: [0, 0.80, 0.12], r: [-0.30, 0, 0], s: [0.13, 0.20, 0.14] },
      // Lower limb (Pala Inferior) — mirrored recurve
      { g: PRIM.box(), c: limbCol, p: [0, -0.32, 0.40], r: [0.26, 0, 0], s: [0.14, 0.40, 0.13] },
      { g: PRIM.box(), c: trimCol, p: [0, -0.32, 0.46], r: [0.26, 0, 0], s: [0.10, 0.36, 0.06] },
      { g: PRIM.box(), c: limbAccent, p: [0, -0.64, 0.24], r: [0.64, 0, 0], s: [0.12, 0.38, 0.11] },
      { g: PRIM.box(), c: trimCol, p: [0, -0.80, 0.12], r: [0.30, 0, 0], s: [0.13, 0.20, 0.14] },
    ];
    if (isFloral) {
      // Sculpted blooming 5-petal coral-crimson flowers with golden centers perched on the bow limbs (matching image.png & image_2.png!)
      const addBowFlower = (fy, fz, col) => {
        for (let k = 0; k < 5; k++) {
          const fa = (k / 5) * Math.PI * 2;
          bowParts.push({
            g: PRIM.octa(),
            c: col,
            p: [0.09 + Math.cos(fa) * 0.04, fy + Math.sin(fa) * 0.10, fz + Math.cos(fa) * 0.09],
            s: [0.065, 0.095, 0.095],
          });
        }
        bowParts.push({ g: PRIM.octa(), c: 0xffdf6b, p: [0.12, fy, fz], s: [0.085, 0.085, 0.085] });
      };
      addBowFlower(0.42, 0.40, 0xe83b5d);
      addBowFlower(-0.42, 0.40, 0xd42258);
      if (isEvolvedFloral) {
        // Subtle turquoise-emerald vine accents matching Ascended Petalia's bow in image_2.png!
        bowParts.push(
          { g: PRIM.box(), c: 0x35d6b8, p: [0.04, 0.20, 0.44], r: [-0.22, 0, 0.35], s: [0.08, 0.24, 0.07] },
          { g: PRIM.box(), c: 0x35d6b8, p: [0.04, -0.20, 0.44], r: [0.22, 0, -0.35], s: [0.08, 0.24, 0.07] }
        );
      }
    }
    const bowMesh = buildPartMesh(bowParts, 0.036, true, isFloral ? 0xf07898 : colorHex, isHigh ? 0.22 : 0.12);
    g.add(bowMesh);

    // Bowstring (Cuerda) spanning upper & lower nock tips
    const stringMat = new THREE.MeshBasicMaterial({ color: 0xfff3d6 });
    const stringTop = new THREE.Mesh(cachedGeometry('bow_str_seg', () => new THREE.CylinderGeometry(0.02, 0.02, 0.78, 5)), stringMat);
    stringTop.position.set(0, 0.39, 0.12);
    const stringBot = new THREE.Mesh(cachedGeometry('bow_str_seg', () => new THREE.CylinderGeometry(0.02, 0.02, 0.78, 5)), stringMat);
    stringBot.position.set(0, -0.39, 0.12);
    g.add(stringTop, stringBot);

    // Nocked arrow group (slides backward along -Z and glows brighter as the player charges the bow!)
    const arrowGroup = new THREE.Group();
    arrowGroup.position.set(0, 0, 0.46);
    const arrowParts = [
      // Shaft (Tubo #754251)
      { g: PRIM.cyl(6), c: shaftCol, p: [0, 0, 0.06], r: [Math.PI / 2, 0, 0], s: [0.065, 0.96, 0.065] },
      // Fletching feathers (Pluma #ec5f87)
      { g: PRIM.box(), c: fletchCol, p: [0, 0.075, -0.32], r: [0.32, 0, 0], s: [0.035, 0.12, 0.22] },
      { g: PRIM.box(), c: fletchCol, p: [0, -0.075, -0.32], r: [-0.32, 0, 0], s: [0.035, 0.12, 0.22] },
      { g: PRIM.box(), c: fletchCol, p: [0.075, 0, -0.32], r: [0, -0.32, 0], s: [0.12, 0.035, 0.22] },
      { g: PRIM.box(), c: fletchCol, p: [-0.075, 0, -0.32], r: [0, 0.32, 0], s: [0.12, 0.035, 0.22] },
      // Golden diamond arrowhead (Punta #f8c971)
      { g: PRIM.cone(4), c: tipCol, p: [0, 0, 0.62], r: [Math.PI / 2, Math.PI / 4, 0], s: [0.19, 0.28, 0.19] },
    ];
    arrowGroup.add(buildPartMesh(arrowParts, 0.024, false, tipCol, 0.16));

    // Charge-ready glowing tip crystal (scales up from 0 -> 1 as bow charges!)
    const tipGlowMat = new THREE.MeshBasicMaterial({
      color: isFloral ? 0xff9ec4 : tipCol,
      transparent: true,
      opacity: 0,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const tipGlow = new THREE.Mesh(PRIM.octa(), tipGlowMat);
    tipGlow.position.set(0, 0, 0.68);
    tipGlow.scale.setScalar(0.28);
    arrowGroup.add(tipGlow);
    g.add(arrowGroup);

    g.userData.isBow = true;
    g.userData.bowArrow = arrowGroup;
    g.userData.bowStringTop = stringTop;
    g.userData.bowStringBot = stringBot;
    g.userData.bowTipGlow = tipGlow;
    g.userData.bowTipGlowMat = tipGlowMat;
  } else if (weaponId.includes('seleneira') || weaponId.includes('bow') || weaponId.includes('repeater') || weaponType === 'projectile') {
    // Precisión (`projectile`): Sleek Celestial Light-Harpoon / Bow / Javelin
    const isHigh = rarity === 'epic' || rarity === 'legendary';
    const parts = [
      { g: PRIM.box(), c: darkMetal, p: [0, 0.04, 0.44], s: [0.26, 0.28, 1.24] },
      { g: PRIM.cone(4), c: colorHex, p: [0, 0.04, 1.20], r: [Math.PI / 2, Math.PI / 4, 0], s: [0.26, 0.42, 0.26] },
      { g: PRIM.box(), c: isHigh ? brightGold : colorHex, p: [0, 0.22, 0.34], s: [0.20, 0.16, 0.48] },
      { g: PRIM.box(), c: colorHex, p: [-0.24, 0.04, 0.72], r: [0, 0.30, 0], s: [0.28, 0.12, 0.14] },
      { g: PRIM.box(), c: colorHex, p: [0.24, 0.04, 0.72], r: [0, -0.30, 0], s: [0.28, 0.12, 0.14] },
      { g: PRIM.box(), c: darkMetal, p: [0, -0.14, 0.04], s: [0.24, 0.26, 0.30] },
    ];
    g.add(buildPartMesh(parts, 0.04));
  } else if (weaponId.includes('vulkanox') || weaponId.includes('mortar') || weaponId.includes('nova') || weaponType === 'parabolic_bomb') {
    // Mortero (`parabolic_bomb`): Chunky Arm-Mounted Siege Mortar Cannon
    const isHigh = rarity === 'epic' || rarity === 'legendary';
    const parts = [
      { g: PRIM.cyl(10, 0.52, 0.48), c: obsidian, p: [0, 0, 0.24], r: [Math.PI / 2, 0, 0], s: [0.64, 0.72, 0.64] },
      { g: PRIM.cyl(10, 0.52, 0.52), c: 0xd93e34, p: [0, 0, 0.42], r: [Math.PI / 2, 0, 0], s: [0.68, 0.22, 0.68] },
      { g: PRIM.cyl(10, 0.52, 0.52), c: colorHex, p: [0, 0, 0.64], r: [Math.PI / 2, 0, 0], s: [0.72, 0.26, 0.72] },
      { g: PRIM.box(), c: isHigh ? brightGold : gold, p: [0, 0.28, 0.26], s: [0.24, 0.12, 0.46] },
    ];
    g.add(buildPartMesh(parts, 0.044));
    const bore = new THREE.Mesh(
      cachedGeometry('cannon_bore', () => new THREE.CylinderGeometry(0.22, 0.22, 0.08, 10)),
      BORE_MAT
    );
    bore.rotation.x = Math.PI / 2;
    bore.position.set(0, 0, 0.76);
    bore.userData.noFlash = true;
    g.add(bore);
  } else if (weaponId.includes('zephyrion') || weaponId.includes('scythe') || weaponId.includes('frost_fan') || weaponType === 'melee_fan') {
    // Hoja Rápida (`melee_fan`): Sleek Twin Wind-Cutter Blade / Katana / Scythe
    const isHigh = rarity === 'epic' || rarity === 'legendary';
    const parts = [
      { g: PRIM.box(), c: darkMetal, p: [0, 0, 0.08], s: [0.22, 0.24, 0.38] },
      { g: PRIM.box(), c: isHigh ? brightGold : gold, p: [0, 0, 0.30], s: [0.46, 0.16, 0.14] },
      { g: PRIM.cone(4), c: colorHex, p: [0, 0, 0.86], r: [Math.PI / 2, Math.PI / 4, 0], s: [0.40, 1.12, 0.20] },
      { g: PRIM.box(), c: cream, p: [0, 0, 0.60], s: [0.12, 0.10, 0.56] },
    ];
    g.add(buildPartMesh(parts, 0.042));
  } else {
    // Chunky Mythic Crystal Staff / Spore Rod
    const parts = [
      { g: PRIM.cyl(8), c: wood, p: [0, 0, 0.32], r: [Math.PI / 2, 0, 0], s: [0.14, 1.18, 0.14] },
      { g: PRIM.cyl(6), c: gold, p: [0, 0, 0.86], r: [Math.PI / 2, 0, 0], s: [0.28, 0.16, 0.28] },
      { g: PRIM.ico0(), c: colorHex, p: [0, 0, 1.10], s: [0.46, 0.46, 0.46] },
      { g: PRIM.octa(), c: cream, p: [0, 0.20, 1.06], s: [0.18, 0.22, 0.18] },
    ];
    g.add(buildPartMesh(parts, 0.04));
  }

  g.userData.isEvolved = isEvolved;
  return g;
}

// ==================== 5 PLAYABLE CHUNKY MYTHIC GODS ====================

/**
 * Builds a chunky low-poly faceted 3D model for any of the 5 Playable Gods.
 * When `ascended === true` (unlocked after forging Lv.5 weapon), transforms into the God's
 * Supreme Ascended Form matching their evolved Lv.5 weapon + floating animated `ascendedHalo`.
 * Preserves exact animation interface: { root, bodyGroup, weaponPivot, leftLeg, rightLeg, auraRing, shadowBlob, ascendedHalo }
 */
export function createGodModel(godId, ascended = false, skinId = null) {
  if (skinId) {
    const skinModel = createSkinGodModel(godId, Boolean(ascended), skinId);
    if (skinModel) return skinModel;
  }
  const data = GODS_DATA[godId] || GODS_DATA.kronar;
  const root = new THREE.Group();
  const gold = 0xf4c85a;
  const brightGold = 0xffe57f;
  const cream = 0xf8f0d8;

  // Crisp flat sticker foot disc (golden ring when Ascended!)
  const footMat = new THREE.MeshBasicMaterial({
    map: getFootRingTexture(ascended ? '#ffe07d' : '#f6e7c1', '#1b2633'),
    transparent: true,
    opacity: 0.94,
    depthWrite: false,
  });
  const shadowBlob = new THREE.Mesh(
    cachedGeometry('god_foot_disc', () => new THREE.PlaneGeometry(1.48, 1.48)),
    footMat
  );
  shadowBlob.rotation.x = -Math.PI / 2;
  shadowBlob.position.y = 0.035;
  shadowBlob.userData.noFlash = true;
  root.add(shadowBlob);

  // Glowing Ability-Ready Dashed Rune Ring outside the foot disc
  const auraMat = new THREE.MeshBasicMaterial({
    map: getRuneRingTexture(ascended ? '#ffe07d' : data.accentColor),
    transparent: true,
    opacity: 0.92,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
  const auraRing = new THREE.Mesh(
    cachedGeometry('god_aura_plane', () => new THREE.PlaneGeometry(2.25, 2.25)),
    auraMat
  );
  auraRing.rotation.x = -Math.PI / 2;
  auraRing.position.y = 0.055;
  auraRing.userData.noFlash = true;
  root.add(auraRing);

  const bodyGroup = new THREE.Group();
  root.add(bodyGroup);

  const pri = data.primaryHex;
  const sec = data.secondaryHex;
  const trim = data.trimHex;
  const bootCol = ascended
    ? gold
    : godId === 'petalia'
    ? 0xab604c
    : godId === 'seleneira'
    ? 0x876246
    : godId === 'sylvana'
    ? 0x6f4a32
    : BOOT_LEATHER_HEX;

  // Chunky stubby boots & dark legs (custom dainty chibi fairy-boots for Petalia; gilded trim when Ascended!)
  const buildBootLeg = (side) => {
    const legPivot = new THREE.Group();
    if (godId === 'petalia') {
      if (ascended) {
        // Ascended Petalia boots (image_2.png): rose-plum armored legs + bold faceted golden boots!
        legPivot.position.set(side * 0.21, 0.36, 0);
        const legParts = [
          { g: PRIM.box(), c: 0x9c3d62, p: [0, -0.05, 0.0], s: [0.25, 0.24, 0.27] },
          { g: PRIM.box(), c: 0xf7c548, p: [0, -0.22, 0.05], s: [0.29, 0.19, 0.38] },
          { g: PRIM.box(), c: 0xffe58f, p: [0, -0.18, 0.20], s: [0.22, 0.11, 0.12] },
          { g: PRIM.box(), c: 0xc22552, p: [0, -0.12, 0.03], s: [0.28, 0.07, 0.30] },
        ];
        legPivot.add(buildPartMesh(legParts, 0.038));
      } else {
        // Base Petalia boots (image.png): slender pale-pink legs + crimson ankle boots with golden sole & cuff!
        legPivot.position.set(side * 0.19, 0.42, 0);
        const legParts = [
          { g: PRIM.box(), c: 0xf7b0c0, p: [0, -0.07, 0.0], s: [0.22, 0.34, 0.23] },
          { g: PRIM.box(), c: 0xc42250, p: [0, -0.28, 0.03], s: [0.26, 0.18, 0.33] },
          { g: PRIM.box(), c: 0xf7c548, p: [0, -0.36, 0.04], s: [0.27, 0.06, 0.35] },
          { g: PRIM.box(), c: 0xf7c548, p: [0, -0.21, 0.15], s: [0.16, 0.08, 0.10] },
        ];
        legPivot.add(buildPartMesh(legParts, 0.036));
      }
      return legPivot;
    }
    legPivot.position.set(side * 0.25, 0.34, 0);
    const legParts = [
      { g: PRIM.box(), c: DARK_NAVY_HEX, p: [0, -0.06, 0.0], s: [0.34, 0.26, 0.38] },
      { g: PRIM.box(), c: bootCol, p: [0, -0.24, 0.05], s: [0.36, 0.18, 0.46] },
    ];
    if (ascended) {
      legParts.push({ g: PRIM.box(), c: brightGold, p: [0, -0.14, 0.18], s: [0.24, 0.10, 0.16] });
    }
    legPivot.add(buildPartMesh(legParts, 0.044));
    return legPivot;
  };
  const leftLeg = buildBootLeg(-1);
  const rightLeg = buildBootLeg(1);
  bodyGroup.add(leftLeg, rightLeg);

  let ascendedHalo = null;
  let runeOrbGroup = null;
  let runeOrbGroup2 = null;
  let dualFuryAura = null;
  let fairyWingL = null;
  let fairyWingR = null;

  // Chunky compact torso + left armored arm + distinct faceted mythic head (Base vs Supreme Ascended!)
  if (godId === 'kronar') {
    if (ascended) {
      // ASCENDED KRONAR — TITÁN SÍSMICO: gilded basalt armor, spiked seismic pauldrons, triple Spartan war-crown & golden halo
      const torso = buildPartMesh(
        [
          { g: PRIM.box(), c: DARK_NAVY_HEX, p: [0, 0.56, 0], s: [0.96, 0.34, 0.72] },
          { g: PRIM.box(), c: gold, p: [0, 0.82, 0.02], s: [0.94, 0.46, 0.70] },
          { g: PRIM.box(), c: pri, p: [0, 0.82, 0.04], s: [0.76, 0.36, 0.72] },
          { g: PRIM.octa(), c: brightGold, p: [0, 0.84, 0.40], s: [0.34, 0.34, 0.18] },
          { g: PRIM.box(), c: brightGold, p: [0, 0.62, 0.38], s: [0.38, 0.16, 0.10] },
          // Massive spiked golden-basalt pauldrons matching his Lv.5 seismic warhammer!
          { g: PRIM.dodeca(), c: gold, p: [-0.62, 0.94, 0], s: [0.56, 0.52, 0.56] },
          { g: PRIM.dodeca(), c: gold, p: [0.62, 0.94, 0], s: [0.56, 0.52, 0.56] },
          { g: PRIM.cone(4), c: brightGold, p: [-0.72, 1.28, 0], r: [0, 0, 0.32], s: [0.22, 0.40, 0.22] },
          { g: PRIM.cone(4), c: brightGold, p: [0.72, 1.28, 0], r: [0, 0, -0.32], s: [0.22, 0.40, 0.22] },
          // Gilded left siege gauntlet
          { g: PRIM.box(), c: DARK_NAVY_HEX, p: [-0.58, 0.66, 0.18], s: [0.32, 0.36, 0.40] },
          { g: PRIM.box(), c: gold, p: [-0.58, 0.68, 0.36], s: [0.34, 0.22, 0.14] },
        ],
        0.048,
        true,
        0xffae2b,
        0.1
      );
      const head = buildPartMesh(
        [
          { g: PRIM.ico1(), c: 0x2e3b4e, p: [0, 1.46, -0.02], s: [1.16, 1.06, 1.10] },
          { g: PRIM.box(), c: gold, p: [0, 1.64, 0.24], s: [0.90, 0.26, 0.68] },
          { g: PRIM.box(), c: pri, p: [0, 1.16, 0.14], s: [0.78, 0.20, 0.66] },
          // Spiked golden Spartan war-crown crest!
          { g: PRIM.box(), c: brightGold, p: [0, 2.08, -0.04], s: [0.24, 0.42, 0.92] },
          { g: PRIM.cone(4), c: cream, p: [0, 2.38, 0.24], s: [0.22, 0.38, 0.24] },
          { g: PRIM.cone(4), c: brightGold, p: [0, 2.34, -0.10], s: [0.20, 0.34, 0.24] },
          { g: PRIM.cone(4), c: pri, p: [0, 2.24, -0.40], r: [-0.35, 0, 0], s: [0.20, 0.32, 0.24] },
          // Side golden helm wings
          { g: PRIM.cone(4), c: gold, p: [-0.58, 1.64, 0.0], r: [0, 0, 0.72], s: [0.20, 0.44, 0.22] },
          { g: PRIM.cone(4), c: gold, p: [0.58, 1.64, 0.0], r: [0, 0, -0.72], s: [0.20, 0.44, 0.22] },
        ],
        0.05,
        true,
        0xffae2b,
        0.12
      );
      const visor = buildVisorGroup(1.39, 0.47, 0.70, 0.35);
      ascendedHalo = new THREE.Group();
      ascendedHalo.position.set(0, 1.38, -0.58);
      ascendedHalo.add(
        buildPartMesh(
          [
            { g: PRIM.torus(10, 0.10), c: brightGold, s: [1.55, 1.55, 1.55] },
            { g: PRIM.octa(), c: cream, p: [0, 0.80, 0], s: [0.26, 0.30, 0.26] },
            { g: PRIM.octa(), c: pri, p: [0.80, 0, 0], s: [0.24, 0.24, 0.24] },
            { g: PRIM.octa(), c: pri, p: [-0.80, 0, 0], s: [0.24, 0.24, 0.24] },
            { g: PRIM.octa(), c: cream, p: [0, -0.80, 0], s: [0.24, 0.28, 0.24] },
          ],
          0.036,
          false,
          0xffbe3b,
          0.25
        )
      );
      bodyGroup.add(torso, head, visor, ascendedHalo);
    } else {
      const torso = buildPartMesh(
        [
          { g: PRIM.box(), c: DARK_NAVY_HEX, p: [0, 0.56, 0], s: [0.92, 0.34, 0.68] },
          { g: PRIM.box(), c: pri, p: [0, 0.80, 0.02], s: [0.88, 0.42, 0.66] },
          { g: PRIM.box(), c: trim, p: [0, 0.64, 0.35], s: [0.30, 0.16, 0.08] },
          { g: PRIM.dodeca(), c: pri, p: [-0.58, 0.92, 0], s: [0.48, 0.46, 0.48] },
          { g: PRIM.dodeca(), c: pri, p: [0.58, 0.92, 0], s: [0.48, 0.46, 0.48] },
          { g: PRIM.box(), c: DARK_NAVY_HEX, p: [-0.56, 0.66, 0.18], s: [0.30, 0.34, 0.38] },
        ],
        0.048
      );
      const head = buildPartMesh(
        [
          { g: PRIM.ico1(), c: sec, p: [0, 1.44, -0.02], s: [1.14, 1.04, 1.08] },
          { g: PRIM.box(), c: pri, p: [0, 1.62, 0.24], s: [0.86, 0.24, 0.66] },
          { g: PRIM.box(), c: pri, p: [0, 1.16, 0.14], s: [0.74, 0.18, 0.64] },
          { g: PRIM.box(), c: trim, p: [0, 2.04, -0.04], s: [0.22, 0.38, 0.84] },
          { g: PRIM.box(), c: pri, p: [0, 1.88, -0.44], s: [0.20, 0.30, 0.22] },
        ],
        0.05
      );
      const visor = buildVisorGroup(1.38, 0.46, 0.68, 0.34);
      bodyGroup.add(torso, head, visor);
    }
  } else if (godId === 'seleneira') {
    if (ascended) {
      // ASCENDED SELENEIRA — EMPERATRIZ ASTRAL: royal ivory-amethyst & gilded starlight armor, golden crescent crown & floating wing prisms
      const torso = buildPartMesh(
        [
          { g: PRIM.box(), c: DARK_NAVY_HEX, p: [0, 0.56, 0], s: [0.86, 0.34, 0.64] },
          { g: PRIM.cyl(8, 0.46, 0.50), c: 0xc8a4ff, p: [0, 0.80, 0], s: [0.92, 0.44, 0.68] },
          { g: PRIM.box(), c: gold, p: [0, 0.90, 0.32], s: [0.48, 0.16, 0.12] },
          { g: PRIM.octa(), c: 0x8ef7ff, p: [0, 0.86, 0.38], s: [0.22, 0.26, 0.14] },
          // Flowing gilded royal starlight cloak
          { g: PRIM.box(), c: 0x8356cc, p: [0, 0.72, -0.40], r: [0.30, 0, 0], s: [0.76, 0.54, 0.12] },
          { g: PRIM.box(), c: gold, p: [0, 0.48, -0.48], r: [0.30, 0, 0], s: [0.78, 0.10, 0.14] },
          // Gilded shoulders & left arm
          { g: PRIM.box(), c: DARK_NAVY_HEX, p: [-0.54, 0.72, 0.14], s: [0.26, 0.38, 0.32] },
          { g: PRIM.ico0(), c: gold, p: [-0.50, 0.94, 0], s: [0.34, 0.32, 0.34] },
          { g: PRIM.ico0(), c: gold, p: [0.50, 0.90, -0.02], s: [0.38, 0.34, 0.38] },
        ],
        0.046,
        true,
        0x8a6bff,
        0.1
      );
      const head = buildPartMesh(
        [
          { g: PRIM.ico1(), c: 0xc298ff, p: [0, 1.44, -0.02], s: [1.16, 1.06, 1.08] },
          { g: PRIM.box(), c: gold, p: [0, 1.15, 0.25], s: [0.76, 0.18, 0.44] },
          // Taller royal golden-rimmed celestial ear-horns!
          { g: PRIM.cone(4), c: 0xb185f2, p: [-0.32, 2.12, -0.02], r: [0, 0, 0.18], s: [0.38, 0.86, 0.30] },
          { g: PRIM.cone(4), c: 0xb185f2, p: [0.32, 2.12, -0.02], r: [0, 0, -0.18], s: [0.38, 0.86, 0.30] },
          { g: PRIM.cone(4), c: brightGold, p: [-0.31, 2.08, 0.09], r: [0, 0, 0.18], s: [0.18, 0.56, 0.12] },
          { g: PRIM.cone(4), c: brightGold, p: [0.31, 2.08, 0.09], r: [0, 0, -0.18], s: [0.18, 0.56, 0.12] },
          // Radiant golden-aqua crescent lunar diadem
          { g: PRIM.torus(10, 0.12, Math.PI * 1.25), c: brightGold, p: [0, 2.04, 0.22], r: [0.25, 0, Math.PI * 0.87], s: [0.62, 0.62, 0.62] },
          { g: PRIM.octa(), c: 0x8ef7ff, p: [0, 2.08, 0.26], s: [0.28, 0.34, 0.20] },
        ],
        0.048,
        true,
        0x78e6ff,
        0.12
      );
      const visor = buildVisorGroup(1.38, 0.47, 0.68, 0.34);
      ascendedHalo = new THREE.Group();
      ascendedHalo.position.set(0, 1.48, -0.58);
      ascendedHalo.add(
        buildPartMesh(
          [
            { g: PRIM.torus(12, 0.08), c: brightGold, s: [1.50, 1.50, 1.50] },
            // Twin swept astral prism wing blades
            { g: PRIM.cone(4), c: 0x7ef5ff, p: [-0.95, 0.22, 0], r: [0, 0, 0.85], s: [0.24, 0.86, 0.16] },
            { g: PRIM.cone(4), c: 0x7ef5ff, p: [0.95, 0.22, 0], r: [0, 0, -0.85], s: [0.24, 0.86, 0.16] },
            { g: PRIM.octa(), c: cream, p: [0, 0.82, 0], s: [0.24, 0.30, 0.20] },
          ],
          0.036,
          false,
          0x6ae8ff,
          0.26
        )
      );
      bodyGroup.add(torso, head, visor, ascendedHalo);
    } else {
      const torso = buildPartMesh(
        [
          { g: PRIM.box(), c: DARK_NAVY_HEX, p: [0, 0.56, 0], s: [0.84, 0.34, 0.62] },
          { g: PRIM.cyl(8, 0.44, 0.48), c: pri, p: [0, 0.80, 0], s: [0.88, 0.42, 0.66] },
          { g: PRIM.box(), c: trim, p: [0, 0.86, 0.31], s: [0.36, 0.14, 0.10] },
          { g: PRIM.box(), c: 0x8b62cc, p: [0, 0.72, -0.36], r: [0.26, 0, 0], s: [0.64, 0.46, 0.12] },
          { g: PRIM.box(), c: DARK_NAVY_HEX, p: [-0.52, 0.72, 0.14], s: [0.26, 0.38, 0.32] },
          { g: PRIM.ico0(), c: pri, p: [0.46, 0.82, -0.02], s: [0.34, 0.34, 0.34] },
        ],
        0.046
      );
      const head = buildPartMesh(
        [
          { g: PRIM.ico1(), c: pri, p: [0, 1.42, -0.02], s: [1.14, 1.06, 1.08] },
          { g: PRIM.box(), c: 0x875ec9, p: [0, 1.15, 0.24], s: [0.72, 0.18, 0.42] },
          { g: PRIM.cone(4), c: pri, p: [-0.30, 2.04, -0.02], r: [0, 0, 0.16], s: [0.34, 0.72, 0.28] },
          { g: PRIM.cone(4), c: pri, p: [0.30, 2.04, -0.02], r: [0, 0, -0.16], s: [0.34, 0.72, 0.28] },
          { g: PRIM.cone(4), c: 0xf7dfc2, p: [-0.29, 2.00, 0.08], r: [0, 0, 0.16], s: [0.16, 0.46, 0.12] },
          { g: PRIM.cone(4), c: 0xf7dfc2, p: [0.29, 2.00, 0.08], r: [0, 0, -0.16], s: [0.16, 0.46, 0.12] },
          { g: PRIM.octa(), c: trim, p: [0, 1.98, 0.24], s: [0.22, 0.26, 0.16] },
        ],
        0.048
      );
      const visor = buildVisorGroup(1.38, 0.46, 0.66, 0.34);
      bodyGroup.add(torso, head, visor);
    }
  } else if (godId === 'vulkanox') {
    if (ascended) {
      // ASCENDED VULKANOX — SEÑOR DEL CATACLISMO: volcanic obsidian + crimson-gold magma plating, huge swept golden demon-forge horns & roaring solar-magma crown!
      const torso = buildPartMesh(
        [
          { g: PRIM.box(), c: DARK_NAVY_HEX, p: [0, 0.56, 0], s: [0.94, 0.34, 0.70] },
          { g: PRIM.cyl(8, 0.50, 0.52), c: 0xd9352b, p: [0, 0.84, 0], s: [0.96, 0.46, 0.74] },
          // Molten golden-white furnace chest core
          { g: PRIM.octa(), c: brightGold, p: [0, 0.84, 0.38], s: [0.38, 0.36, 0.18] },
          { g: PRIM.box(), c: gold, p: [0, 0.66, 0.36], s: [0.64, 0.12, 0.10] },
          // Twin volcanic magma reactor chimneys on back
          { g: PRIM.cyl(8, 0.42, 0.48), c: sec, p: [-0.24, 0.90, -0.46], s: [0.42, 0.64, 0.42] },
          { g: PRIM.cyl(8, 0.42, 0.48), c: sec, p: [0.24, 0.90, -0.46], s: [0.42, 0.64, 0.42] },
          { g: PRIM.cone(5), c: trim, p: [-0.24, 1.32, -0.46], s: [0.28, 0.38, 0.28] },
          { g: PRIM.cone(5), c: trim, p: [0.24, 1.32, -0.46], s: [0.28, 0.38, 0.28] },
          // Spiked crimson-gold left shoulder & fist
          { g: PRIM.box(), c: sec, p: [-0.56, 0.72, 0.18], s: [0.32, 0.38, 0.38] },
          { g: PRIM.box(), c: gold, p: [-0.56, 0.96, 0.04], s: [0.36, 0.20, 0.38] },
          { g: PRIM.cone(4), c: trim, p: [-0.66, 1.18, 0.04], r: [0, 0, 0.35], s: [0.20, 0.34, 0.20] },
        ],
        0.048,
        true,
        0xff4d1f,
        0.12
      );
      const head = buildPartMesh(
        [
          { g: PRIM.ico1(), c: sec, p: [0, 1.48, -0.02], s: [1.16, 1.06, 1.10] },
          { g: PRIM.box(), c: pri, p: [0, 1.60, 0.24], s: [0.88, 0.24, 0.66] },
          { g: PRIM.box(), c: gold, p: [0, 1.72, 0.28], s: [0.78, 0.10, 0.56] },
          { g: PRIM.box(), c: pri, p: [0, 1.18, 0.04], s: [0.94, 0.26, 0.86] },
          // Gilded volcanic crown chimney + blazing roaring 3-tier solar flame!
          { g: PRIM.cyl(6, 0.50, 0.58), c: gold, p: [0, 2.02, -0.04], s: [0.36, 0.26, 0.36] },
          { g: PRIM.ico0(), c: 0xff6229, p: [0, 2.24, -0.04], s: [0.46, 0.44, 0.46] },
          { g: PRIM.cone(5), c: trim, p: [0, 2.48, -0.04], s: [0.36, 0.44, 0.36] },
          { g: PRIM.cone(4), c: brightGold, p: [0, 2.66, -0.04], s: [0.20, 0.28, 0.20] },
          // Massive swept volcanic crimson-gold forge horns!
          { g: PRIM.cone(5), c: gold, p: [-0.58, 1.84, 0.04], r: [0, 0, 0.58], s: [0.28, 0.64, 0.28] },
          { g: PRIM.cone(5), c: gold, p: [0.58, 1.84, 0.04], r: [0, 0, -0.58], s: [0.28, 0.64, 0.28] },
        ],
        0.048,
        true,
        0xff6b2b,
        0.14
      );
      const visor = buildVisorGroup(1.38, 0.47, 0.70, 0.35);
      ascendedHalo = new THREE.Group();
      ascendedHalo.position.set(0, 1.44, -0.60);
      ascendedHalo.add(
        buildPartMesh(
          [
            { g: PRIM.torus(10, 0.11), c: 0xff6b2b, s: [1.56, 1.56, 1.56] },
            { g: PRIM.cone(4), c: brightGold, p: [0, 0.88, 0], s: [0.24, 0.40, 0.20] },
            { g: PRIM.cone(4), c: brightGold, p: [0.76, 0.44, 0], r: [0, 0, -1.05], s: [0.22, 0.36, 0.20] },
            { g: PRIM.cone(4), c: brightGold, p: [-0.76, 0.44, 0], r: [0, 0, 1.05], s: [0.22, 0.36, 0.20] },
            { g: PRIM.cone(4), c: pri, p: [0.76, -0.44, 0], r: [0, 0, -2.1], s: [0.22, 0.36, 0.20] },
            { g: PRIM.cone(4), c: pri, p: [-0.76, -0.44, 0], r: [0, 0, 2.1], s: [0.22, 0.36, 0.20] },
          ],
          0.036,
          false,
          0xff5a1f,
          0.28
        )
      );
      bodyGroup.add(torso, head, visor, ascendedHalo);
    } else {
      const torso = buildPartMesh(
        [
          { g: PRIM.box(), c: DARK_NAVY_HEX, p: [0, 0.56, 0], s: [0.90, 0.34, 0.68] },
          { g: PRIM.cyl(8, 0.48, 0.50), c: pri, p: [0, 0.82, 0], s: [0.92, 0.44, 0.72] },
          { g: PRIM.box(), c: trim, p: [0, 0.82, 0.34], s: [0.34, 0.22, 0.10] },
          { g: PRIM.cyl(8, 0.45, 0.50), c: sec, p: [0, 0.86, -0.44], s: [0.56, 0.58, 0.46] },
          { g: PRIM.ico0(), c: trim, p: [0, 1.18, -0.44], s: [0.32, 0.32, 0.32] },
          { g: PRIM.box(), c: sec, p: [-0.54, 0.72, 0.18], s: [0.30, 0.36, 0.36] },
          { g: PRIM.box(), c: pri, p: [-0.52, 0.92, 0.04], s: [0.30, 0.16, 0.32] },
        ],
        0.048
      );
      const head = buildPartMesh(
        [
          { g: PRIM.ico1(), c: sec, p: [0, 1.48, -0.02], s: [1.14, 1.04, 1.08] },
          { g: PRIM.box(), c: pri, p: [0, 1.58, 0.24], s: [0.84, 0.22, 0.64] },
          { g: PRIM.box(), c: pri, p: [0, 1.18, 0.04], s: [0.92, 0.24, 0.84] },
          { g: PRIM.cyl(6, 0.45, 0.55), c: 0xd99238, p: [0, 2.02, -0.04], r: [0.1, 0, -0.18], s: [0.26, 0.24, 0.26] },
          { g: PRIM.ico0(), c: trim, p: [0.06, 2.22, -0.04], s: [0.36, 0.36, 0.36] },
          { g: PRIM.cone(5), c: 0xffe066, p: [0.08, 2.44, -0.04], s: [0.22, 0.26, 0.22] },
          { g: PRIM.cone(5), c: trim, p: [-0.50, 1.74, 0.04], r: [0, 0, 0.72], s: [0.22, 0.38, 0.22] },
          { g: PRIM.cone(5), c: trim, p: [0.50, 1.74, 0.04], r: [0, 0, -0.72], s: [0.22, 0.38, 0.22] },
        ],
        0.048
      );
      const visor = buildVisorGroup(1.38, 0.46, 0.68, 0.35);
      bodyGroup.add(torso, head, visor);
    }
  } else if (godId === 'zephyrion') {
    if (ascended) {
      // ASCENDED ZEPHYRION — AVATAR DE LA TORMENTA: gilded storm-emerald plating, huge swept golden-mint wings & electric crown!
      const torso = buildPartMesh(
        [
          { g: PRIM.box(), c: DARK_NAVY_HEX, p: [0, 0.56, 0], s: [0.84, 0.34, 0.62] },
          { g: PRIM.box(), c: sec, p: [0, 0.82, 0], s: [0.84, 0.42, 0.60] },
          { g: PRIM.box(), c: gold, p: [0, 0.84, 0.29], s: [0.56, 0.24, 0.12] },
          { g: PRIM.octa(), c: 0x72ffd0, p: [0, 0.84, 0.36], s: [0.24, 0.26, 0.14] },
          // Swept gilded storm scarves
          { g: PRIM.box(), c: brightGold, p: [-0.18, 0.96, -0.56], r: [0.42, -0.22, 0], s: [0.24, 0.12, 0.78] },
          { g: PRIM.box(), c: trim, p: [0.20, 0.90, -0.64], r: [0.32, 0.22, 0], s: [0.22, 0.11, 0.82] },
          // Gilded left storm gauntlet
          { g: PRIM.box(), c: DARK_NAVY_HEX, p: [-0.52, 0.72, 0.14], s: [0.28, 0.34, 0.34] },
          { g: PRIM.box(), c: gold, p: [-0.52, 0.90, 0.10], s: [0.30, 0.14, 0.30] },
        ],
        0.046,
        true,
        0x42f59b,
        0.1
      );
      const head = buildPartMesh(
        [
          { g: PRIM.ico1(), c: 0xb6f552, p: [0, 1.44, -0.02], s: [1.12, 1.04, 1.06] },
          { g: PRIM.box(), c: gold, p: [0, 1.62, 0.22], s: [0.80, 0.14, 0.56] },
          // Double-layered swept golden & emerald helm storm-wings!
          { g: PRIM.cone(4), c: brightGold, p: [-0.64, 1.72, -0.16], r: [-0.6, 0, 0.92], s: [0.32, 0.88, 0.18] },
          { g: PRIM.cone(4), c: brightGold, p: [0.64, 1.72, -0.16], r: [-0.6, 0, -0.92], s: [0.32, 0.88, 0.18] },
          { g: PRIM.cone(4), c: trim, p: [-0.58, 1.50, -0.22], r: [-0.5, 0, 1.15], s: [0.24, 0.72, 0.16] },
          { g: PRIM.cone(4), c: trim, p: [0.58, 1.50, -0.22], r: [-0.5, 0, -1.15], s: [0.24, 0.72, 0.16] },
          // Radiant golden thunderbolt crest
          { g: PRIM.cone(4), c: brightGold, p: [0, 2.12, -0.02], r: [-0.25, 0, 0], s: [0.30, 0.64, 0.44] },
        ],
        0.048,
        true,
        0x68f0c2,
        0.12
      );
      const visor = buildVisorGroup(1.36, 0.46, 0.68, 0.34);
      ascendedHalo = new THREE.Group();
      ascendedHalo.position.set(0, 1.32, -0.58);
      ascendedHalo.add(
        buildPartMesh(
          [
            { g: PRIM.torus(10, 0.08), c: 0x72ffd0, s: [1.44, 1.44, 1.44] },
            // Back cyclone energy wings!
            { g: PRIM.cone(4), c: brightGold, p: [-0.98, 0.18, 0], r: [0, 0, 1.15], s: [0.26, 0.94, 0.16] },
            { g: PRIM.cone(4), c: brightGold, p: [0.98, 0.18, 0], r: [0, 0, -1.15], s: [0.26, 0.94, 0.16] },
          ],
          0.036,
          false,
          0x42f59b,
          0.26
        )
      );
      bodyGroup.add(torso, head, visor, ascendedHalo);
    } else {
      const torso = buildPartMesh(
        [
          { g: PRIM.box(), c: DARK_NAVY_HEX, p: [0, 0.56, 0], s: [0.82, 0.34, 0.60] },
          { g: PRIM.box(), c: sec, p: [0, 0.80, 0], s: [0.80, 0.40, 0.58] },
          { g: PRIM.box(), c: pri, p: [0, 0.82, 0.28], s: [0.46, 0.22, 0.12] },
          { g: PRIM.box(), c: trim, p: [-0.14, 0.94, -0.52], r: [0.42, -0.18, 0], s: [0.24, 0.12, 0.64] },
          { g: PRIM.box(), c: pri, p: [0.16, 0.88, -0.58], r: [0.32, 0.2, 0], s: [0.22, 0.11, 0.70] },
          { g: PRIM.box(), c: DARK_NAVY_HEX, p: [-0.50, 0.72, 0.14], s: [0.26, 0.32, 0.32] },
        ],
        0.046
      );
      const head = buildPartMesh(
        [
          { g: PRIM.ico1(), c: pri, p: [0, 1.42, -0.02], s: [1.10, 1.02, 1.04] },
          { g: PRIM.cone(4), c: trim, p: [-0.58, 1.62, -0.18], r: [-0.65, 0, 0.95], s: [0.28, 0.72, 0.18] },
          { g: PRIM.cone(4), c: trim, p: [0.58, 1.62, -0.18], r: [-0.65, 0, -0.95], s: [0.28, 0.72, 0.18] },
          { g: PRIM.cone(4), c: 0xf7e87c, p: [0, 2.02, -0.04], r: [-0.3, 0, 0], s: [0.24, 0.46, 0.42] },
        ],
        0.048
      );
      const visor = buildVisorGroup(1.36, 0.45, 0.66, 0.33);
      bodyGroup.add(torso, head, visor);
    }
  } else if (godId === 'aetherion') {
    const alabaster = 0xf2f6fc;
    const skyBlue = 0x38c9ff;
    const stormBlue = 0x203654;
    if (ascended) {
      // ASCENDED AETHERION — REY DE LA TEMPESTAD: gilded Olympic storm armor, sweeping golden-cyan thunder wings, radiant storm crown & spinning thunder halo!
      const torso = buildPartMesh(
        [
          { g: PRIM.box(), c: stormBlue, p: [0, 0.56, 0], s: [0.92, 0.34, 0.68] },
          { g: PRIM.box(), c: alabaster, p: [0, 0.84, 0], s: [0.88, 0.44, 0.64] },
          // Gilded Olympic chest plate & storm core
          { g: PRIM.box(), c: gold, p: [0, 0.84, 0.28], s: [0.64, 0.34, 0.14] },
          { g: PRIM.octa(), c: skyBlue, p: [0, 0.86, 0.36], s: [0.24, 0.32, 0.14] },
          // Sculpted golden thunder pauldrons
          { g: PRIM.box(), c: gold, p: [-0.58, 0.94, 0], r: [0, 0, 0.24], s: [0.36, 0.28, 0.48] },
          { g: PRIM.box(), c: gold, p: [0.58, 0.94, 0], r: [0, 0, -0.24], s: [0.36, 0.28, 0.48] },
          { g: PRIM.cone(4), c: skyBlue, p: [-0.66, 1.16, 0], r: [0, 0, 0.52], s: [0.20, 0.42, 0.18] },
          { g: PRIM.cone(4), c: skyBlue, p: [0.66, 1.16, 0], r: [0, 0, -0.52], s: [0.20, 0.42, 0.18] },
          // Sweeping stylized golden & electric-blue thunderbolt wings!
          { g: PRIM.box(), c: brightGold, p: [-0.74, 1.24, -0.44], r: [0.18, 0.32, 0.68], s: [0.92, 0.22, 0.14] },
          { g: PRIM.box(), c: skyBlue, p: [-0.66, 0.96, -0.46], r: [0.18, 0.28, 0.46], s: [0.76, 0.18, 0.12] },
          { g: PRIM.box(), c: brightGold, p: [0.74, 1.24, -0.44], r: [0.18, -0.32, -0.68], s: [0.92, 0.22, 0.14] },
          { g: PRIM.box(), c: skyBlue, p: [0.66, 0.96, -0.46], r: [0.18, -0.28, -0.46], s: [0.76, 0.18, 0.12] },
          // Royal storm cape & left arm
          { g: PRIM.box(), c: stormBlue, p: [0, 0.72, -0.38], r: [0.16, 0, 0], s: [0.76, 0.72, 0.12] },
          { g: PRIM.box(), c: DARK_NAVY_HEX, p: [-0.54, 0.70, 0.14], s: [0.28, 0.34, 0.34] },
        ],
        0.046,
        true,
        0x52d6ff,
        0.14
      );
      const head = buildPartMesh(
        [
          { g: PRIM.ico1(), c: alabaster, p: [0, 1.44, -0.02], s: [1.14, 1.04, 1.06] },
          // Sculpted storm-silver Olympic mane & Zeus-inspired cloud-crest beard
          { g: PRIM.box(), c: 0xdce8f8, p: [0, 1.08, 0.34], s: [0.60, 0.24, 0.26] },
          { g: PRIM.cone(4), c: 0xdce8f8, p: [0, 0.92, 0.38], r: [Math.PI, 0, 0], s: [0.46, 0.30, 0.22] },
          // Majestic triple-spike golden thunder crown
          { g: PRIM.cyl(8, 0.56, 0.56), c: gold, p: [0, 1.88, -0.02], s: [0.96, 0.22, 0.94] },
          { g: PRIM.cone(4), c: brightGold, p: [0, 2.24, 0.06], s: [0.34, 0.62, 0.24] },
          { g: PRIM.cone(4), c: brightGold, p: [-0.46, 2.12, 0.04], r: [0, 0, 0.45], s: [0.24, 0.54, 0.20] },
          { g: PRIM.cone(4), c: brightGold, p: [0.46, 2.12, 0.04], r: [0, 0, -0.45], s: [0.24, 0.54, 0.20] },
          // Levitating electric storm diamond above crown
          { g: PRIM.octa(), c: skyBlue, p: [0, 2.52, 0.06], s: [0.28, 0.38, 0.28] },
        ],
        0.048,
        true,
        0xffe57f,
        0.16
      );
      const visor = buildVisorGroup(1.38, 0.46, 0.66, 0.34);
      ascendedHalo = new THREE.Group();
      ascendedHalo.position.set(0, 1.54, -0.62);
      ascendedHalo.add(
        buildPartMesh(
          [
            { g: PRIM.torus(10, 0.095), c: brightGold, s: [1.62, 1.62, 1.62] },
            { g: PRIM.octa(), c: skyBlue, p: [0, 0.84, 0], s: [0.26, 0.40, 0.22] },
            { g: PRIM.octa(), c: skyBlue, p: [0, -0.84, 0], s: [0.26, 0.40, 0.22] },
            { g: PRIM.octa(), c: brightGold, p: [0.84, 0, 0], s: [0.40, 0.26, 0.22] },
            { g: PRIM.octa(), c: brightGold, p: [-0.84, 0, 0], s: [0.40, 0.26, 0.22] },
          ],
          0.036,
          false,
          0x52d6ff,
          0.32
        )
      );
      bodyGroup.add(torso, head, visor, ascendedHalo);
    } else {
      // BASE AETHERION — SEÑOR DEL TRUENO: alabaster Olympic tunic, storm-navy cuirass, golden sash, sky-blue thunder pauldrons & laurel-bolt crown
      const torso = buildPartMesh(
        [
          { g: PRIM.box(), c: stormBlue, p: [0, 0.56, 0], s: [0.88, 0.34, 0.64] },
          { g: PRIM.box(), c: alabaster, p: [0, 0.82, 0], s: [0.84, 0.42, 0.60] },
          // Diagonal golden Olympic sash + electric bolt buckle
          { g: PRIM.box(), c: gold, p: [0, 0.82, 0.28], r: [0, 0, -0.45], s: [0.74, 0.16, 0.10] },
          { g: PRIM.octa(), c: skyBlue, p: [0, 0.84, 0.34], s: [0.22, 0.28, 0.12] },
          // Sky-blue storm pauldrons with gold pins
          { g: PRIM.box(), c: skyBlue, p: [-0.54, 0.90, 0], r: [0, 0, 0.2], s: [0.32, 0.24, 0.44] },
          { g: PRIM.box(), c: skyBlue, p: [0.54, 0.90, 0], r: [0, 0, -0.2], s: [0.32, 0.24, 0.44] },
          // Storm-blue royal cape & left arm
          { g: PRIM.box(), c: stormBlue, p: [0, 0.72, -0.36], r: [0.16, 0, 0], s: [0.72, 0.68, 0.12] },
          { g: PRIM.box(), c: DARK_NAVY_HEX, p: [-0.52, 0.70, 0.14], s: [0.26, 0.34, 0.32] },
        ],
        0.046
      );
      const head = buildPartMesh(
        [
          { g: PRIM.ico1(), c: alabaster, p: [0, 1.42, -0.02], s: [1.12, 1.02, 1.04] },
          // Stylized cloud-silver Zeus beard chin
          { g: PRIM.box(), c: 0xdce8f8, p: [0, 1.08, 0.32], s: [0.54, 0.22, 0.24] },
          { g: PRIM.cone(4), c: 0xdce8f8, p: [0, 0.94, 0.36], r: [Math.PI, 0, 0], s: [0.40, 0.24, 0.20] },
          // Golden laurel thunder crown + twin electric horns
          { g: PRIM.cyl(8, 0.54, 0.54), c: gold, p: [0, 1.84, -0.02], s: [0.92, 0.18, 0.90] },
          { g: PRIM.cone(4), c: skyBlue, p: [-0.42, 2.04, 0.04], r: [0, 0, 0.42], s: [0.22, 0.48, 0.18] },
          { g: PRIM.cone(4), c: skyBlue, p: [0.42, 2.04, 0.04], r: [0, 0, -0.42], s: [0.22, 0.48, 0.18] },
          { g: PRIM.octa(), c: brightGold, p: [0, 2.06, 0.34], s: [0.22, 0.28, 0.16] },
        ],
        0.048
      );
      const visor = buildVisorGroup(1.36, 0.46, 0.64, 0.33);
      bodyGroup.add(torso, head, visor);
    }
  } else if (godId === 'nyxario') {
    const indigo = 0x3b2d6b;
    const royalIndigo = 0x4b3688;
    const shadowSlate = 0x1e2640;
    const veilTeal = 0x2ce8c2;
    const softViolet = 0x9b7bf2;
    if (ascended) {
      // ASCENDED NYXARIO — SOBERANO DEL ECLIPSE: royal eclipse-indigo & gilded mantle, radiant eclipse crown & rotating mirror-eclipse halo!
      const torso = buildPartMesh(
        [
          { g: PRIM.box(), c: shadowSlate, p: [0, 0.56, 0], s: [0.84, 0.34, 0.62] },
          { g: PRIM.cyl(8, 0.44, 0.50), c: royalIndigo, p: [0, 0.82, 0], s: [0.88, 0.46, 0.64] },
          // Gilded eclipse chest sigil & turquoise mirror core
          { g: PRIM.box(), c: gold, p: [0, 0.86, 0.28], s: [0.56, 0.28, 0.12] },
          { g: PRIM.octa(), c: veilTeal, p: [0, 0.86, 0.36], s: [0.22, 0.30, 0.14] },
          // Winged gilded eclipse pauldrons
          { g: PRIM.box(), c: gold, p: [-0.54, 0.94, 0], r: [0, 0, 0.32], s: [0.34, 0.22, 0.44] },
          { g: PRIM.box(), c: gold, p: [0.54, 0.94, 0], r: [0, 0, -0.32], s: [0.34, 0.22, 0.44] },
          { g: PRIM.cone(4), c: veilTeal, p: [-0.66, 1.14, -0.02], r: [0, 0, 0.62], s: [0.18, 0.42, 0.16] },
          { g: PRIM.cone(4), c: veilTeal, p: [0.66, 1.14, -0.02], r: [0, 0, -0.62], s: [0.18, 0.42, 0.16] },
          // Twin floating royal eclipse cloak ribbons swept behind
          { g: PRIM.box(), c: indigo, p: [-0.22, 0.78, -0.52], r: [0.38, -0.18, 0], s: [0.28, 0.12, 0.82] },
          { g: PRIM.box(), c: indigo, p: [0.22, 0.74, -0.56], r: [0.32, 0.18, 0], s: [0.28, 0.12, 0.86] },
          { g: PRIM.box(), c: brightGold, p: [-0.24, 0.68, -0.84], r: [0.38, -0.18, 0], s: [0.26, 0.10, 0.18] },
          { g: PRIM.box(), c: veilTeal, p: [0.24, 0.64, -0.88], r: [0.32, 0.18, 0], s: [0.26, 0.10, 0.18] },
          // Left armored gauntlet
          { g: PRIM.box(), c: DARK_NAVY_HEX, p: [-0.50, 0.70, 0.14], s: [0.26, 0.34, 0.32] },
          { g: PRIM.box(), c: gold, p: [-0.50, 0.72, 0.28], s: [0.28, 0.14, 0.12] },
        ],
        0.046,
        true,
        0x2ce8c2,
        0.15
      );
      const head = buildPartMesh(
        [
          // Deep royal hooded eclipse cowl
          { g: PRIM.ico1(), c: royalIndigo, p: [0, 1.44, -0.04], s: [1.18, 1.08, 1.14] },
          { g: PRIM.cone(5), c: indigo, p: [0, 1.66, -0.46], r: [-0.95, 0, 0], s: [0.68, 0.82, 0.62] },
          // Gilded hood trim framing the shadow visor
          { g: PRIM.box(), c: brightGold, p: [0, 1.76, 0.26], s: [0.84, 0.14, 0.44] },
          { g: PRIM.box(), c: gold, p: [0, 1.14, 0.22], s: [0.74, 0.14, 0.44] },
          // Majestic Golden Eclipse Crown + levitating turquoise eclipse core!
          { g: PRIM.torus(10, 0.13, Math.PI * 1.35), c: brightGold, p: [0, 2.18, 0.08], r: [0.18, 0, Math.PI * 0.82], s: [0.74, 0.74, 0.74] },
          { g: PRIM.octa(), c: veilTeal, p: [0, 2.24, 0.10], s: [0.30, 0.38, 0.26] },
          { g: PRIM.cone(4), c: brightGold, p: [-0.46, 2.04, 0.04], r: [0, 0, 0.42], s: [0.20, 0.48, 0.18] },
          { g: PRIM.cone(4), c: brightGold, p: [0.46, 2.04, 0.04], r: [0, 0, -0.42], s: [0.20, 0.48, 0.18] },
        ],
        0.048,
        true,
        0xffe57f,
        0.16
      );
      const visor = buildVisorGroup(1.38, 0.47, 0.66, 0.34);
      ascendedHalo = new THREE.Group();
      ascendedHalo.position.set(0, 1.48, -0.62);
      ascendedHalo.add(
        buildPartMesh(
          [
            { g: PRIM.torus(12, 0.095), c: brightGold, s: [1.58, 1.58, 1.58] },
            { g: PRIM.torus(10, 0.055), c: veilTeal, s: [1.26, 1.26, 1.26] },
            { g: PRIM.octa(), c: veilTeal, p: [0, 0.82, 0], s: [0.26, 0.36, 0.22] },
            { g: PRIM.octa(), c: veilTeal, p: [0, -0.82, 0], s: [0.26, 0.36, 0.22] },
            { g: PRIM.octa(), c: brightGold, p: [0.82, 0, 0], s: [0.36, 0.26, 0.22] },
            { g: PRIM.octa(), c: brightGold, p: [-0.82, 0, 0], s: [0.36, 0.26, 0.22] },
          ],
          0.036,
          false,
          0x2ce8c2,
          0.32
        )
      );
      bodyGroup.add(torso, head, visor, ascendedHalo);
    } else {
      // BASE NYXARIO — TEJEDOR DE SOMBRAS: hooded obsidian-indigo summoner coat, glowing turquoise veil crest & shadow scarf tails
      const torso = buildPartMesh(
        [
          { g: PRIM.box(), c: shadowSlate, p: [0, 0.56, 0], s: [0.82, 0.34, 0.60] },
          { g: PRIM.cyl(8, 0.42, 0.48), c: indigo, p: [0, 0.80, 0], s: [0.84, 0.44, 0.62] },
          // Luminous turquoise veil diamond & silver-violet mantle trim
          { g: PRIM.box(), c: softViolet, p: [0, 0.88, 0.26], s: [0.46, 0.14, 0.10] },
          { g: PRIM.octa(), c: veilTeal, p: [0, 0.84, 0.33], s: [0.20, 0.26, 0.12] },
          // Angled mystic hood-mantle pauldrons
          { g: PRIM.box(), c: indigo, p: [-0.50, 0.90, 0], r: [0, 0, 0.26], s: [0.30, 0.20, 0.42] },
          { g: PRIM.box(), c: indigo, p: [0.50, 0.90, 0], r: [0, 0, -0.26], s: [0.30, 0.20, 0.42] },
          // Twin floating shadow scarf ribbons
          { g: PRIM.box(), c: softViolet, p: [-0.18, 0.80, -0.48], r: [0.38, -0.16, 0], s: [0.22, 0.11, 0.72] },
          { g: PRIM.box(), c: veilTeal, p: [0.20, 0.74, -0.54], r: [0.30, 0.18, 0], s: [0.20, 0.10, 0.76] },
          // Left hand
          { g: PRIM.box(), c: DARK_NAVY_HEX, p: [-0.48, 0.70, 0.14], s: [0.24, 0.32, 0.30] },
        ],
        0.046,
        true,
        0x2ce8c2,
        0.08
      );
      const head = buildPartMesh(
        [
          // Pointed hooded cowl framing dark visor
          { g: PRIM.ico1(), c: indigo, p: [0, 1.42, -0.04], s: [1.14, 1.04, 1.12] },
          { g: PRIM.cone(5), c: shadowSlate, p: [0, 1.62, -0.44], r: [-0.92, 0, 0], s: [0.62, 0.74, 0.56] },
          { g: PRIM.box(), c: veilTeal, p: [0, 1.72, 0.24], s: [0.76, 0.12, 0.38] },
          // Floating turquoise eclipse-mirror crest atop hood
          { g: PRIM.torus(8, 0.11, Math.PI * 1.25), c: softViolet, p: [0, 2.08, 0.12], r: [0.2, 0, Math.PI * 0.87], s: [0.54, 0.54, 0.54] },
          { g: PRIM.octa(), c: veilTeal, p: [0, 2.12, 0.14], s: [0.24, 0.30, 0.20] },
        ],
        0.048,
        true,
        0x2ce8c2,
        0.12
      );
      const visor = buildVisorGroup(1.36, 0.46, 0.64, 0.33);
      bodyGroup.add(torso, head, visor);
    }
  } else if (godId === 'alchemion') {
    const emerald = 0x26b394;
    const deepJade = 0x1a7f6b;
    const slate = 0x283645;
    const brass = 0xe8b648;
    const amberLens = 0xffd15c;

    if (ascended) {
      // ASCENDED ALCHEMION — GRAN ARQUIMAGO DEL CRISOL: gilded emerald-gold archmage coat, Philosopher's Stone crown,
      // glowing brass alchemist goggles, & rotating golden transmutation halo with ALL 4 Elemental Rune Crystals!
      const torso = buildPartMesh(
        [
          { g: PRIM.box(), c: slate, p: [0, 0.56, 0], s: [0.86, 0.34, 0.64] },
          { g: PRIM.cyl(8, 0.44, 0.52), c: emerald, p: [0, 0.82, 0], s: [0.92, 0.46, 0.68] },
          // Gilded belt & Philosopher's Stone chest medallion
          { g: PRIM.box(), c: brightGold, p: [0, 0.62, 0.32], s: [0.68, 0.14, 0.12] },
          { g: PRIM.octa(), c: 0xff5400, p: [0, 0.86, 0.37], s: [0.24, 0.32, 0.14] },
          // Diagonal gilded bandolier vials (Fire, Ice, Poison, Thunder!)
          { g: PRIM.cyl(6), c: 0xff6b2b, p: [-0.26, 0.90, 0.33], r: [0, 0, -0.35], s: [0.11, 0.22, 0.11] },
          { g: PRIM.cyl(6), c: 0x7ef5ff, p: [0.26, 0.90, 0.33], r: [0, 0, 0.35], s: [0.11, 0.22, 0.11] },
          // Gilded archmage mantle pauldrons
          { g: PRIM.box(), c: gold, p: [-0.55, 0.96, 0], r: [0, 0, 0.30], s: [0.36, 0.24, 0.46] },
          { g: PRIM.box(), c: gold, p: [0.55, 0.96, 0], r: [0, 0, -0.30], s: [0.36, 0.24, 0.46] },
          { g: PRIM.octa(), c: 0x3ef0be, p: [-0.66, 1.12, 0], s: [0.18, 0.24, 0.18] },
          { g: PRIM.octa(), c: 0x3ef0be, p: [0.66, 1.12, 0], s: [0.18, 0.24, 0.18] },
          // Gilded back crucible tank
          { g: PRIM.cyl(8, 0.30, 0.34), c: brass, p: [0, 0.82, -0.44], s: [0.56, 0.56, 0.44] },
          { g: PRIM.octa(), c: 0x3ef0be, p: [0, 1.16, -0.44], s: [0.30, 0.32, 0.30] },
          // Left armored alchemist gauntlet
          { g: PRIM.box(), c: DARK_NAVY_HEX, p: [-0.52, 0.70, 0.14], s: [0.26, 0.34, 0.32] },
          { g: PRIM.box(), c: gold, p: [-0.52, 0.72, 0.28], s: [0.28, 0.14, 0.12] },
        ],
        0.046,
        true,
        0x3ef0be,
        0.16
      );
      const head = buildPartMesh(
        [
          { g: PRIM.ico1(), c: deepJade, p: [0, 1.42, -0.02], s: [1.14, 1.04, 1.10] },
          // Wide gilded archmage hat brim + tall pointed scholar cap
          { g: PRIM.cyl(8, 0.72, 0.78), c: emerald, p: [0, 1.78, -0.04], s: [1.28, 0.14, 1.24] },
          { g: PRIM.cyl(8, 0.54, 0.58), c: brightGold, p: [0, 1.88, -0.04], s: [0.88, 0.12, 0.88] },
          { g: PRIM.cone(6), c: deepJade, p: [0, 2.22, -0.14], r: [-0.26, 0, 0], s: [0.68, 0.72, 0.68] },
          // Radiant brass alchemist goggles perched on brow
          { g: PRIM.torus(8, 0.18), c: brightGold, p: [-0.22, 1.66, 0.48], s: [0.28, 0.28, 0.26] },
          { g: PRIM.torus(8, 0.18), c: brightGold, p: [0.22, 1.66, 0.48], s: [0.28, 0.28, 0.26] },
          { g: PRIM.cyl(6), c: 0x3ef0be, p: [-0.22, 1.66, 0.52], r: [Math.PI / 2, 0, 0], s: [0.20, 0.08, 0.20] },
          { g: PRIM.cyl(6), c: 0x3ef0be, p: [0.22, 1.66, 0.52], r: [Math.PI / 2, 0, 0], s: [0.20, 0.08, 0.20] },
          // Philosopher's Stone crown crest atop the brim!
          { g: PRIM.cone(4), c: brightGold, p: [-0.42, 2.08, 0.14], r: [0.15, 0, 0.35], s: [0.18, 0.44, 0.18] },
          { g: PRIM.cone(4), c: brightGold, p: [0.42, 2.08, 0.14], r: [0.15, 0, -0.35], s: [0.18, 0.44, 0.18] },
          { g: PRIM.octa(), c: 0xffd15c, p: [0, 2.26, 0.22], s: [0.30, 0.38, 0.26] },
        ],
        0.048,
        true,
        0xffe57f,
        0.18
      );
      const visor = buildVisorGroup(1.36, 0.47, 0.66, 0.34);

      // Rotating Alchemical Transmutation Halo carrying ALL 4 Elemental Unstable Rune Crystals!
      ascendedHalo = new THREE.Group();
      ascendedHalo.position.set(0, 1.50, -0.64);
      ascendedHalo.add(
        buildPartMesh(
          [
            { g: PRIM.torus(12, 0.095), c: brightGold, s: [1.62, 1.62, 1.62] },
            { g: PRIM.torus(8, 0.05), c: 0x3ef0be, s: [1.22, 1.22, 1.22] },
            // 4 Elemental Crystals: Fire (top), Ice (right), Poison (bottom), Thunder (left)
            { g: PRIM.octa(), c: 0xff5400, p: [0, 0.84, 0], s: [0.28, 0.38, 0.24] },
            { g: PRIM.octa(), c: 0x7ef5ff, p: [0.84, 0, 0], s: [0.38, 0.28, 0.24] },
            { g: PRIM.dodeca(), c: 0x56f07a, p: [0, -0.84, 0], s: [0.30, 0.30, 0.26] },
            { g: PRIM.octa(), c: 0xffe57f, p: [-0.84, 0, 0], s: [0.38, 0.28, 0.24] },
          ],
          0.036,
          false,
          0x3ef0be,
          0.34
        )
      );
      bodyGroup.add(torso, head, visor, ascendedHalo);
    } else {
      // BASE ALCHEMION — ALQUIMISTA RÚNICO: emerald-jade coat, brass goggles, chest vials, back alembic & live shoulder crystal!
      const torso = buildPartMesh(
        [
          { g: PRIM.box(), c: slate, p: [0, 0.56, 0], s: [0.84, 0.34, 0.62] },
          { g: PRIM.cyl(8, 0.42, 0.50), c: emerald, p: [0, 0.80, 0], s: [0.88, 0.44, 0.64] },
          // Brass belt & 3 colorful alchemy reagent vials across the chest
          { g: PRIM.box(), c: brass, p: [0, 0.62, 0.30], s: [0.64, 0.12, 0.10] },
          { g: PRIM.cyl(6), c: 0xff6b2b, p: [-0.22, 0.86, 0.32], r: [0, 0, -0.22], s: [0.10, 0.20, 0.10] },
          { g: PRIM.cyl(6), c: 0x7ef5ff, p: [0.0, 0.88, 0.34], s: [0.10, 0.22, 0.10] },
          { g: PRIM.cyl(6), c: 0x56f07a, p: [0.22, 0.86, 0.32], r: [0, 0, 0.22], s: [0.10, 0.20, 0.10] },
          // Brass-trimmed scholar shoulder pads
          { g: PRIM.box(), c: deepJade, p: [-0.50, 0.90, 0], r: [0, 0, 0.24], s: [0.30, 0.20, 0.42] },
          { g: PRIM.box(), c: deepJade, p: [0.50, 0.90, 0], r: [0, 0, -0.24], s: [0.30, 0.20, 0.42] },
          // Glass alembic flask pack on back
          { g: PRIM.cyl(7, 0.26, 0.32), c: brass, p: [0, 0.78, -0.42], s: [0.50, 0.48, 0.40] },
          { g: PRIM.dodeca(), c: 0x3ef0be, p: [0, 1.06, -0.42], s: [0.34, 0.34, 0.34] },
          // Left hand
          { g: PRIM.box(), c: DARK_NAVY_HEX, p: [-0.48, 0.70, 0.14], s: [0.24, 0.32, 0.30] },
        ],
        0.046,
        true,
        0x3ef0be,
        0.10
      );
      const head = buildPartMesh(
        [
          { g: PRIM.ico1(), c: deepJade, p: [0, 1.40, -0.02], s: [1.12, 1.02, 1.08] },
          // Alchemist brimmed scholar hat + brass buckle band
          { g: PRIM.cyl(8, 0.68, 0.74), c: emerald, p: [0, 1.74, -0.04], s: [1.20, 0.13, 1.16] },
          { g: PRIM.cyl(8, 0.50, 0.54), c: brass, p: [0, 1.84, -0.04], s: [0.82, 0.11, 0.82] },
          { g: PRIM.cone(6), c: deepJade, p: [0, 2.16, -0.14], r: [-0.28, 0, 0], s: [0.64, 0.66, 0.64] },
          // Iconic brass alchemist goggles with glowing amber lenses!
          { g: PRIM.torus(8, 0.18), c: brass, p: [-0.22, 1.64, 0.46], s: [0.27, 0.27, 0.24] },
          { g: PRIM.torus(8, 0.18), c: brass, p: [0.22, 1.64, 0.46], s: [0.27, 0.27, 0.24] },
          { g: PRIM.cyl(6), c: amberLens, p: [-0.22, 1.64, 0.50], r: [Math.PI / 2, 0, 0], s: [0.19, 0.08, 0.19] },
          { g: PRIM.cyl(6), c: amberLens, p: [0.22, 1.64, 0.50], r: [Math.PI / 2, 0, 0], s: [0.19, 0.08, 0.19] },
        ],
        0.048,
        true,
        0x3ef0be,
        0.12
      );
      const visor = buildVisorGroup(1.36, 0.46, 0.64, 0.33);
      bodyGroup.add(torso, head, visor);
    }

    // Live floating Elemental Rune Indicator hovering over Alchemion's left shoulder!
    // Dynamically recolored in Player._updateVisuals to show the currently loaded random Rune (🔥/❄️/☠️/⚡).
    runeOrbGroup = new THREE.Group();
    const crystalMat = new THREE.MeshBasicMaterial({ color: 0xff5400 });
    const crystal = addOutline(new THREE.Mesh(new THREE.OctahedronGeometry(0.24, 0), crystalMat), 0.028, INK_HEX);
    const orbRingMat = new THREE.MeshBasicMaterial({ color: 0xffe066 });
    const orbRing = addOutline(new THREE.Mesh(new THREE.TorusGeometry(0.32, 0.036, 5, 10), orbRingMat), 0.018, INK_HEX);
    orbRing.rotation.x = Math.PI / 3;
    runeOrbGroup.add(crystal, orbRing);
    runeOrbGroup.position.set(-0.98, 1.48, 0.28);
    runeOrbGroup.userData.baseY = 1.48;
    runeOrbGroup.userData.crystalMat = crystalMat;
    runeOrbGroup.userData.ringMat = orbRingMat;
    runeOrbGroup.userData.ring = orbRing;
    bodyGroup.add(runeOrbGroup);

    // Second floating Elemental Rune Indicator hovering over Alchemion's right shoulder (unlocked at Lv.4+ ability upgrade!)
    runeOrbGroup2 = new THREE.Group();
    const crystalMat2 = new THREE.MeshBasicMaterial({ color: 0x7ef5ff });
    const crystal2 = addOutline(new THREE.Mesh(new THREE.OctahedronGeometry(0.24, 0), crystalMat2), 0.028, INK_HEX);
    const orbRingMat2 = new THREE.MeshBasicMaterial({ color: 0xd9fbff });
    const orbRing2 = addOutline(new THREE.Mesh(new THREE.TorusGeometry(0.32, 0.036, 5, 10), orbRingMat2), 0.018, INK_HEX);
    orbRing2.rotation.x = Math.PI / 3;
    runeOrbGroup2.add(crystal2, orbRing2);
    runeOrbGroup2.position.set(0.98, 1.48, 0.28);
    runeOrbGroup2.userData.baseY = 1.48;
    runeOrbGroup2.userData.crystalMat = crystalMat2;
    runeOrbGroup2.userData.ringMat = orbRingMat2;
    runeOrbGroup2.userData.ring = orbRing2;
    runeOrbGroup2.visible = false;
    bodyGroup.add(runeOrbGroup2);
  } else if (godId === 'hefaestion') {
    const copper = 0xd97a2b;
    const bronze = 0xa8581d;
    const iron = 0x3b4858;
    const brass = 0xf4c44e;
    const cyan = 0x45e8ff;

    if (ascended) {
      // ASCENDED HEFAESTION — ARQUITECTO DEL OLIMPO: gilded grand-artificer exosuit, twin turbine plasma pack,
      // radiant crowned engineer helm, glowing cyan arc-core & rotating Golden Celestial Astrolabe Gear Halo!
      const torso = buildPartMesh(
        [
          { g: PRIM.box(), c: iron, p: [0, 0.56, 0], s: [0.92, 0.36, 0.68] },
          { g: PRIM.box(), c: copper, p: [0, 0.84, 0], s: [0.98, 0.44, 0.70] },
          // Gilded chestplate & glowing cyan arc reactor core!
          { g: PRIM.box(), c: brightGold, p: [0, 0.64, 0.34], s: [0.76, 0.14, 0.12] },
          { g: PRIM.torus(10, 0.16), c: brightGold, p: [0, 0.88, 0.37], s: [0.30, 0.30, 0.20] },
          { g: PRIM.octa(), c: cyan, p: [0, 0.88, 0.39], s: [0.22, 0.22, 0.16] },
          // Heavy gilded artificer pauldrons with brass gear crests
          { g: PRIM.box(), c: brightGold, p: [-0.62, 0.98, 0], r: [0, 0, 0.22], s: [0.40, 0.30, 0.52] },
          { g: PRIM.box(), c: brightGold, p: [0.62, 0.98, 0], r: [0, 0, -0.22], s: [0.40, 0.30, 0.52] },
          { g: PRIM.cyl(8), c: cyan, p: [-0.74, 1.04, 0], r: [0, 0, Math.PI / 2], s: [0.24, 0.10, 0.24] },
          { g: PRIM.cyl(8), c: cyan, p: [0.74, 1.04, 0], r: [0, 0, Math.PI / 2], s: [0.24, 0.10, 0.24] },
          // Twin golden turbine plasma pack on back!
          { g: PRIM.box(), c: iron, p: [0, 0.86, -0.44], s: [0.70, 0.56, 0.36] },
          { g: PRIM.cyl(8), c: brightGold, p: [-0.26, 1.02, -0.50], s: [0.24, 0.62, 0.24] },
          { g: PRIM.cyl(8), c: brightGold, p: [0.26, 1.02, -0.50], s: [0.24, 0.62, 0.24] },
          { g: PRIM.cone(6), c: cyan, p: [-0.26, 1.38, -0.50], s: [0.16, 0.22, 0.16] },
          { g: PRIM.cone(6), c: cyan, p: [0.26, 1.38, -0.50], s: [0.16, 0.22, 0.16] },
          // Left armored gauntlet
          { g: PRIM.box(), c: iron, p: [-0.56, 0.70, 0.14], s: [0.28, 0.36, 0.34] },
          { g: PRIM.box(), c: brightGold, p: [-0.56, 0.74, 0.29], s: [0.30, 0.14, 0.12] },
        ],
        0.046,
        true,
        0x45e8ff,
        0.16
      );
      const head = buildPartMesh(
        [
          { g: PRIM.ico1(), c: copper, p: [0, 1.44, -0.02], s: [1.16, 1.06, 1.12] },
          // Grand gilded weld-helmet dome + central golden gear mohawk crest
          { g: PRIM.cyl(8, 0.60, 0.66), c: brightGold, p: [0, 1.72, -0.04], s: [1.12, 0.26, 1.10] },
          { g: PRIM.box(), c: brightGold, p: [0, 2.02, -0.04], s: [0.18, 0.44, 0.88] },
          { g: PRIM.octa(), c: cyan, p: [0, 2.26, 0.18], s: [0.24, 0.30, 0.24] },
          // Radiant brass-cyan twin engineer goggles perched on brow!
          { g: PRIM.torus(8, 0.19), c: brightGold, p: [-0.23, 1.66, 0.49], s: [0.28, 0.28, 0.24] },
          { g: PRIM.torus(8, 0.19), c: brightGold, p: [0.23, 1.66, 0.49], s: [0.28, 0.28, 0.24] },
          { g: PRIM.cyl(6), c: cyan, p: [-0.23, 1.66, 0.53], r: [Math.PI / 2, 0, 0], s: [0.21, 0.08, 0.21] },
          { g: PRIM.cyl(6), c: cyan, p: [0.23, 1.66, 0.53], r: [Math.PI / 2, 0, 0], s: [0.21, 0.08, 0.21] },
          // Side brass ear-pistons
          { g: PRIM.cyl(6), c: iron, p: [-0.62, 1.46, 0], r: [0, 0, Math.PI / 2], s: [0.24, 0.16, 0.24] },
          { g: PRIM.cyl(6), c: iron, p: [0.62, 1.46, 0], r: [0, 0, Math.PI / 2], s: [0.24, 0.16, 0.24] },
        ],
        0.048,
        true,
        0xffe57f,
        0.18
      );
      const visor = buildVisorGroup(1.36, 0.48, 0.68, 0.34);

      // Rotating Golden Celestial Astrolabe Gear Halo!
      ascendedHalo = new THREE.Group();
      ascendedHalo.position.set(0, 1.54, -0.66);
      const gearParts = [
        { g: PRIM.torus(12, 0.095), c: brightGold, s: [1.62, 1.62, 1.62] },
        { g: PRIM.torus(8, 0.055), c: cyan, s: [1.14, 1.14, 1.14] },
      ];
      for (let t = 0; t < 8; t++) {
        const ang = (t / 8) * Math.PI * 2;
        gearParts.push({
          g: PRIM.box(),
          c: t % 2 === 0 ? brightGold : copper,
          p: [Math.cos(ang) * 0.90, Math.sin(ang) * 0.90, 0],
          r: [0, 0, ang],
          s: [0.22, 0.16, 0.14],
        });
      }
      ascendedHalo.add(buildPartMesh(gearParts, 0.036, false, 0x45e8ff, 0.30));
      bodyGroup.add(torso, head, visor, ascendedHalo);
    } else {
      // BASE HEFAESTION — MAESTRO DE AUTÓMATAS: forged bronze & gunmetal engineer armor,
      // glowing cyan arc chest core, twin brass exhaust steam-pack & engineer goggles!
      const torso = buildPartMesh(
        [
          { g: PRIM.box(), c: iron, p: [0, 0.56, 0], s: [0.88, 0.34, 0.64] },
          { g: PRIM.box(), c: copper, p: [0, 0.82, 0], s: [0.92, 0.42, 0.66] },
          // Leather-brass toolbelt & cyan chest core
          { g: PRIM.box(), c: brass, p: [0, 0.62, 0.32], s: [0.70, 0.13, 0.10] },
          { g: PRIM.torus(8, 0.16), c: brass, p: [0, 0.86, 0.35], s: [0.25, 0.25, 0.16] },
          { g: PRIM.octa(), c: cyan, p: [0, 0.86, 0.37], s: [0.18, 0.18, 0.14] },
          // Asymmetric sturdy bronze-iron engineer pauldrons
          { g: PRIM.box(), c: bronze, p: [-0.56, 0.94, 0], r: [0, 0, 0.20], s: [0.34, 0.26, 0.46] },
          { g: PRIM.box(), c: brass, p: [0.56, 0.94, 0], r: [0, 0, -0.20], s: [0.34, 0.26, 0.46] },
          // Back steam-gear generator pack with twin brass pipes
          { g: PRIM.box(), c: iron, p: [0, 0.82, -0.42], s: [0.60, 0.50, 0.34] },
          { g: PRIM.cyl(6), c: brass, p: [-0.20, 1.06, -0.44], s: [0.16, 0.46, 0.16] },
          { g: PRIM.cyl(6), c: brass, p: [0.20, 1.06, -0.44], s: [0.16, 0.46, 0.16] },
          { g: PRIM.cyl(8), c: cyan, p: [0, 0.86, -0.58], s: [0.22, 0.34, 0.14] },
          // Left heavy glove
          { g: PRIM.box(), c: DARK_NAVY_HEX, p: [-0.52, 0.70, 0.14], s: [0.26, 0.34, 0.32] },
        ],
        0.046,
        true,
        0x45e8ff,
        0.10
      );
      const head = buildPartMesh(
        [
          { g: PRIM.ico1(), c: bronze, p: [0, 1.42, -0.02], s: [1.14, 1.02, 1.08] },
          // Rounded bronze engineer hard-cap + brass ridge
          { g: PRIM.cyl(8, 0.56, 0.62), c: copper, p: [0, 1.70, -0.04], s: [1.08, 0.24, 1.06] },
          { g: PRIM.box(), c: brass, p: [0, 1.90, -0.04], s: [0.16, 0.22, 0.78] },
          // Flip-up brass engineer goggles with glowing cyan lenses!
          { g: PRIM.torus(8, 0.18), c: brass, p: [-0.22, 1.64, 0.47], s: [0.26, 0.26, 0.22] },
          { g: PRIM.torus(8, 0.18), c: brass, p: [0.22, 1.64, 0.47], s: [0.26, 0.26, 0.22] },
          { g: PRIM.cyl(6), c: cyan, p: [-0.22, 1.64, 0.51], r: [Math.PI / 2, 0, 0], s: [0.19, 0.08, 0.19] },
          { g: PRIM.cyl(6), c: cyan, p: [0.22, 1.64, 0.51], r: [Math.PI / 2, 0, 0], s: [0.19, 0.08, 0.19] },
          // Side brass bolts
          { g: PRIM.cyl(6), c: iron, p: [-0.58, 1.44, 0], r: [0, 0, Math.PI / 2], s: [0.20, 0.14, 0.20] },
          { g: PRIM.cyl(6), c: iron, p: [0.58, 1.44, 0], r: [0, 0, Math.PI / 2], s: [0.20, 0.14, 0.20] },
        ],
        0.048,
        true,
        0xf4c44e,
        0.10
      );
      const visor = buildVisorGroup(1.36, 0.46, 0.64, 0.33);
      bodyGroup.add(torso, head, visor);
    }
  } else if (godId === 'aurelius') {
    const azure = 0x3b82e6;
    const royalBlue = 0x245bb5;
    const silverPlate = 0xe8eff8;
    const dawnSteel = 0xc2d0e2;

    if (ascended) {
      // ASCENDED AURELIUS — CAMPEÓN DEL PANTEÓN: radiant golden-ivory paladin plate, winged gold pauldrons,
      // royal azure cape with gold hem, winged sunburst helm-crown & rotating Solar Sunburst Halo!
      const torso = buildPartMesh(
        [
          { g: PRIM.box(), c: royalBlue, p: [0, 0.56, 0], s: [0.90, 0.36, 0.66] },
          { g: PRIM.box(), c: silverPlate, p: [0, 0.84, 0], s: [0.96, 0.44, 0.68] },
          // Gilded paladin breastplate sunburst emblem & belt
          { g: PRIM.box(), c: brightGold, p: [0, 0.62, 0.33], s: [0.76, 0.14, 0.12] },
          { g: PRIM.octa(), c: brightGold, p: [0, 0.88, 0.37], s: [0.28, 0.34, 0.14] },
          { g: PRIM.octa(), c: azure, p: [0, 0.88, 0.41], s: [0.16, 0.22, 0.10] },
          // Winged gilded paladin pauldrons
          { g: PRIM.box(), c: brightGold, p: [-0.60, 0.96, 0], r: [0, 0, 0.28], s: [0.38, 0.26, 0.50] },
          { g: PRIM.box(), c: brightGold, p: [0.60, 0.96, 0], r: [0, 0, -0.28], s: [0.38, 0.26, 0.50] },
          { g: PRIM.cone(4), c: silverPlate, p: [-0.74, 1.18, -0.04], r: [0, 0, 0.62], s: [0.20, 0.46, 0.18] },
          { g: PRIM.cone(4), c: silverPlate, p: [0.74, 1.18, -0.04], r: [0, 0, -0.62], s: [0.20, 0.46, 0.18] },
          // Flowing royal azure & gold heroic cape
          { g: PRIM.box(), c: azure, p: [0, 0.72, -0.40], r: [0.20, 0, 0], s: [0.80, 0.78, 0.12] },
          { g: PRIM.box(), c: brightGold, p: [0, 0.34, -0.48], r: [0.20, 0, 0], s: [0.82, 0.14, 0.13] },
          // Left paladin gauntlet
          { g: PRIM.box(), c: silverPlate, p: [-0.54, 0.70, 0.14], s: [0.28, 0.34, 0.34] },
          { g: PRIM.box(), c: brightGold, p: [-0.54, 0.74, 0.29], s: [0.30, 0.14, 0.12] },
        ],
        0.046,
        true,
        0xffe57f,
        0.18
      );
      const head = buildPartMesh(
        [
          { g: PRIM.ico1(), c: silverPlate, p: [0, 1.44, -0.02], s: [1.16, 1.06, 1.12] },
          // Gilded knight crown band & winged brow crest
          { g: PRIM.cyl(8, 0.58, 0.62), c: brightGold, p: [0, 1.76, -0.02], s: [1.06, 0.22, 1.04] },
          { g: PRIM.cone(4), c: brightGold, p: [-0.54, 1.98, 0.02], r: [0, 0, 0.58], s: [0.22, 0.52, 0.18] },
          { g: PRIM.cone(4), c: brightGold, p: [0.54, 1.98, 0.02], r: [0, 0, -0.58], s: [0.22, 0.52, 0.18] },
          // Radiant sweeping azure-and-gold hero plume!
          { g: PRIM.box(), c: brightGold, p: [0, 2.02, -0.06], s: [0.20, 0.34, 0.76] },
          { g: PRIM.cone(5), c: azure, p: [0, 2.16, -0.34], r: [-0.65, 0, 0], s: [0.34, 0.78, 0.32] },
          { g: PRIM.octa(), c: brightGold, p: [0, 2.04, 0.42], s: [0.20, 0.28, 0.16] },
        ],
        0.048,
        true,
        0xffe57f,
        0.18
      );
      const visor = buildVisorGroup(1.36, 0.47, 0.66, 0.34);

      // Rotating Golden Solar Sunburst Halo behind Aurelius!
      ascendedHalo = new THREE.Group();
      ascendedHalo.position.set(0, 1.52, -0.66);
      const sunParts = [
        { g: PRIM.torus(12, 0.095), c: brightGold, s: [1.62, 1.62, 1.62] },
        { g: PRIM.torus(8, 0.05), c: azure, s: [1.14, 1.14, 1.14] },
      ];
      for (let r = 0; r < 8; r++) {
        const ang = (r / 8) * Math.PI * 2;
        sunParts.push({
          g: PRIM.cone(4),
          c: r % 2 === 0 ? brightGold : 0xfff3b0,
          p: [Math.cos(ang) * 0.96, Math.sin(ang) * 0.96, 0],
          r: [0, 0, ang - Math.PI / 2],
          s: [0.20, 0.36, 0.14],
        });
      }
      ascendedHalo.add(buildPartMesh(sunParts, 0.036, false, 0xffe57f, 0.34));
      bodyGroup.add(torso, head, visor, ascendedHalo);
    } else {
      // BASE AURELIUS — HERALDO DEL ALBA: classic noble knight armor in ivory-silver & royal dawn-blue,
      // golden sun chest emblem, heroic blue cape & plumed knight helm!
      const torso = buildPartMesh(
        [
          { g: PRIM.box(), c: royalBlue, p: [0, 0.56, 0], s: [0.86, 0.34, 0.62] },
          { g: PRIM.box(), c: silverPlate, p: [0, 0.82, 0], s: [0.90, 0.42, 0.64] },
          // Royal-blue tabard strip & golden sun emblem on chest
          { g: PRIM.box(), c: azure, p: [0, 0.68, 0.31], s: [0.34, 0.42, 0.08] },
          { g: PRIM.box(), c: gold, p: [0, 0.62, 0.32], s: [0.68, 0.11, 0.09] },
          { g: PRIM.octa(), c: brightGold, p: [0, 0.86, 0.36], s: [0.22, 0.26, 0.12] },
          // Classic rounded knight pauldrons with gold rim
          { g: PRIM.box(), c: dawnSteel, p: [-0.54, 0.92, 0], r: [0, 0, 0.22], s: [0.34, 0.24, 0.44] },
          { g: PRIM.box(), c: dawnSteel, p: [0.54, 0.92, 0], r: [0, 0, -0.22], s: [0.34, 0.24, 0.44] },
          { g: PRIM.box(), c: gold, p: [-0.54, 1.03, 0], r: [0, 0, 0.22], s: [0.30, 0.07, 0.40] },
          { g: PRIM.box(), c: gold, p: [0.54, 1.03, 0], r: [0, 0, -0.22], s: [0.30, 0.07, 0.40] },
          // Flowing dawn-blue heroic cape
          { g: PRIM.box(), c: azure, p: [0, 0.72, -0.37], r: [0.18, 0, 0], s: [0.74, 0.72, 0.11] },
          // Left armored gauntlet
          { g: PRIM.box(), c: DARK_NAVY_HEX, p: [-0.50, 0.70, 0.14], s: [0.26, 0.34, 0.32] },
        ],
        0.046
      );
      const head = buildPartMesh(
        [
          { g: PRIM.ico1(), c: silverPlate, p: [0, 1.42, -0.02], s: [1.14, 1.02, 1.08] },
          // Classic knight helmet brow trim & golden crest holder
          { g: PRIM.cyl(8, 0.56, 0.60), c: dawnSteel, p: [0, 1.72, -0.03], s: [1.04, 0.20, 1.02] },
          { g: PRIM.box(), c: gold, p: [0, 1.88, 0.02], s: [0.16, 0.22, 0.70] },
          // Iconic vibrant royal-blue knight plume flowing back!
          { g: PRIM.cone(5), c: azure, p: [0, 2.04, -0.28], r: [-0.72, 0, 0], s: [0.30, 0.70, 0.28] },
          { g: PRIM.octa(), c: brightGold, p: [0, 1.84, 0.42], s: [0.18, 0.24, 0.14] },
        ],
        0.048
      );
      const visor = buildVisorGroup(1.36, 0.46, 0.64, 0.33);
      bodyGroup.add(torso, head, visor);
    }

    // Active-Ability 3D Battle Aura for Aurelius "Furia Dual" (blazing golden-solar overdrive when Ascended!)
    dualFuryAura = new THREE.Group();
    dualFuryAura.visible = false;
    dualFuryAura.userData.noFlash = true;
    const primaryAuraHex = ascended ? 0xffcb3b : 0x5ec8ff;
    const accentAuraHex = ascended ? 0x62e8ff : 0xffe57f;

    const ringGround = new THREE.Mesh(
      cachedGeometry('aurelius_fury_ring_outer', () => new THREE.RingGeometry(0.96, 1.50, 20)),
      new THREE.MeshBasicMaterial({
        color: primaryAuraHex,
        transparent: true,
        opacity: ascended ? 0.78 : 0.62,
        side: THREE.DoubleSide,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      })
    );
    ringGround.rotation.x = -Math.PI / 2;
    ringGround.position.y = 0.085;
    ringGround.userData.noFlash = true;

    const ringInner = new THREE.Mesh(
      cachedGeometry('aurelius_fury_ring_inner', () => new THREE.RingGeometry(0.62, 0.90, 16)),
      new THREE.MeshBasicMaterial({
        color: accentAuraHex,
        transparent: true,
        opacity: ascended ? 0.68 : 0.52,
        side: THREE.DoubleSide,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      })
    );
    ringInner.rotation.x = -Math.PI / 2;
    ringInner.position.y = 0.095;
    ringInner.userData.noFlash = true;

    const auraShell = new THREE.Mesh(
      cachedGeometry('aurelius_fury_veil', () => new THREE.CylinderGeometry(1.16, 0.86, 2.05, 10, 1, true)),
      new THREE.MeshBasicMaterial({
        color: primaryAuraHex,
        transparent: true,
        opacity: ascended ? 0.24 : 0.16,
        side: THREE.DoubleSide,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      })
    );
    auraShell.position.y = 1.05;
    auraShell.userData.noFlash = true;

    const orbitRingA = new THREE.Mesh(
      cachedGeometry('aurelius_fury_orbit', () => new THREE.TorusGeometry(1.14, 0.056, 6, 22)),
      new THREE.MeshBasicMaterial({
        color: primaryAuraHex,
        transparent: true,
        opacity: ascended ? 0.88 : 0.70,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      })
    );
    orbitRingA.position.y = 0.96;
    orbitRingA.rotation.x = Math.PI / 2.8;
    orbitRingA.userData.noFlash = true;

    let orbitRingB = null;
    let shardGroup = null;
    if (ascended) {
      orbitRingB = new THREE.Mesh(
        cachedGeometry('aurelius_fury_orbit_b', () => new THREE.TorusGeometry(1.24, 0.048, 6, 22)),
        new THREE.MeshBasicMaterial({
          color: accentAuraHex,
          transparent: true,
          opacity: 0.82,
          depthWrite: false,
          blending: THREE.AdditiveBlending,
        })
      );
      orbitRingB.position.y = 1.04;
      orbitRingB.rotation.x = -Math.PI / 2.6;
      orbitRingB.rotation.y = Math.PI / 4;
      orbitRingB.userData.noFlash = true;

      shardGroup = new THREE.Group();
      shardGroup.position.y = 1.12;
      shardGroup.userData.noFlash = true;
      const shardGeo = cachedGeometry('aurelius_fury_shard', () => new THREE.OctahedronGeometry(0.16, 0));
      const shardMat = new THREE.MeshBasicMaterial({
        color: 0xfff3b0,
        transparent: true,
        opacity: 0.92,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      });
      for (let i = 0; i < 4; i++) {
        const ang = (i / 4) * Math.PI * 2;
        const sh = new THREE.Mesh(shardGeo, shardMat);
        sh.position.set(Math.cos(ang) * 1.24, (i % 2 === 0 ? 0.24 : -0.16), Math.sin(ang) * 1.24);
        sh.scale.set(0.75, 1.45, 0.75);
        sh.userData.noFlash = true;
        shardGroup.add(sh);
      }
      dualFuryAura.add(orbitRingB, shardGroup);
    }

    const flares = [];
    const flareCount = ascended ? 6 : 4;
    const flareGeo = cachedGeometry('aurelius_fury_flare', () => new THREE.ConeGeometry(0.18, 0.96, 4));
    for (let i = 0; i < flareCount; i++) {
      const ang = (i / flareCount) * Math.PI * 2;
      const fm = new THREE.Mesh(
        flareGeo,
        new THREE.MeshBasicMaterial({
          color: i % 2 === 0 ? primaryAuraHex : accentAuraHex,
          transparent: true,
          opacity: ascended ? 0.56 : 0.40,
          depthWrite: false,
          blending: THREE.AdditiveBlending,
        })
      );
      const rad = ascended ? 1.02 : 0.92;
      fm.position.set(Math.cos(ang) * rad, 0.72, Math.sin(ang) * rad);
      fm.userData.baseAngle = ang;
      fm.userData.baseRad = rad;
      fm.userData.phase = i * 1.15;
      fm.userData.noFlash = true;
      dualFuryAura.add(fm);
      flares.push(fm);
    }

    dualFuryAura.add(ringGround, ringInner, auraShell, orbitRingA);
    dualFuryAura.userData = {
      noFlash: true,
      ascended,
      ringGround,
      ringInner,
      auraShell,
      orbitRingA,
      orbitRingB,
      shardGroup,
      flares,
    };
    root.add(dualFuryAura);
  } else if (godId === 'petalia') {
    // High-detail sculpted low-poly PETALIA — faithful to reference sheets (Base + Supreme Ascension)!
    const skin = 0xf7b0c0;
    const hair = 0xee7a9c;
    const hairShade = 0xd65e84;
    const blush = 0xe85a82;
    const dress = 0xc92452;
    const dressDeep = 0x9c1842;
    const beltGold = 0xf7c548;
    const goldHi = 0xffe485;
    const roseGold = 0xf49880;
    const petalCrimson = 0xdc2858;
    const petalFuchsia = 0xe6387c;
    const petalOrange = 0xf26a3d;
    const leafMain = 0x86ad42;
    const leafShade = 0x527330;
    const quiverRed = 0x861f40;
    const arrowFletch = 0xf05c8c;
    const arrowShaft = 0x6f3e4d;
    const arrowTip = 0xf8cc68;
    const gemTurq = 0x28d6b8;
    const gemTurqHi = 0x8afcf0;
    const haloPink = 0xff78b8;
    const haloPinkHi = 0xffb8dc;

    // Cached custom beveled low-poly extruded shapes (counter-clockwise winding for gap-free outlines!)
    const extrudeCentered = (key, pts, depth = 0.08, bevel = 0.026) =>
      cachedGeometry(key, () => {
        const shape = new THREE.Shape();
        shape.moveTo(pts[0][0], pts[0][1]);
        for (let i = 1; i < pts.length; i++) shape.lineTo(pts[i][0], pts[i][1]);
        shape.closePath();
        const geo = new THREE.ExtrudeGeometry(shape, {
          depth,
          bevelEnabled: bevel > 0,
          bevelThickness: bevel,
          bevelSize: bevel * 0.82,
          bevelSegments: 1,
          curveSegments: 3,
        });
        geo.translate(0, 0, -depth * 0.5);
        return geo;
      });
    const mirrorPts = (pts) => pts.map(([x, y]) => [-x, y]).reverse();

    // 1) Broad faceted origami hat petal (for Base Petalia's iconic 6-petal flower hat!)
    const hatPetalGeo = extrudeCentered(
      'petalia_hat_petal_v2',
      [
        [0, 0.0],
        [0.24, 0.16],
        [0.27, 0.44],
        [0.10, 0.62],
        [-0.10, 0.62],
        [-0.27, 0.44],
        [-0.24, 0.16],
      ],
      0.11,
      0.036
    );

    // 2) Sharp faceted diamond-lotus petal (for skirt petals, leaves, elf ears, Ascended 10-petal crown & floating petals!)
    const sharpPetalGeo = extrudeCentered(
      'petalia_sharp_petal_v2',
      [
        [0, 0.0],
        [0.17, 0.19],
        [0.11, 0.44],
        [0, 0.60],
        [-0.11, 0.44],
        [-0.17, 0.19],
      ],
      0.075,
      0.024
    );

    // 3) 4-point faceted golden sparkle star (orbiting Ascended Petalia!)
    const star4Geo = extrudeCentered(
      'petalia_star4_v2',
      [
        [0, 0.24],
        [0.065, 0.065],
        [0.24, 0],
        [0.065, -0.065],
        [0, -0.24],
        [-0.065, -0.065],
        [-0.24, 0],
        [-0.065, 0.065],
      ],
      0.04,
      0.014
    );

    // 4) Broad butterfly-diamond fairy wing shapes (Base Petalia — matching image.png!)
    const baseUpR = [
      [0.0, 0.0],
      [0.44, -0.08],
      [0.98, 0.26],
      [1.08, 0.54],
      [0.62, 0.46],
      [0.14, 0.16],
    ];
    const baseUpInR = [
      [0.14, 0.04],
      [0.46, 0.00],
      [0.86, 0.26],
      [0.92, 0.44],
      [0.58, 0.38],
      [0.20, 0.14],
    ];
    const baseLoR = [
      [0.0, 0.0],
      [0.36, -0.44],
      [0.74, -0.50],
      [0.68, -0.20],
      [0.28, -0.02],
    ];
    const baseLoInR = [
      [0.12, -0.06],
      [0.36, -0.36],
      [0.62, -0.41],
      [0.57, -0.20],
      [0.26, -0.06],
    ];

    // 5) Dramatic 3-blade sweeping fairy-empress wings (Ascended Petalia — matching image_2.png!)
    const ascBladeTopR = [
      [0.0, 0.02],
      [0.54, 0.04],
      [1.22, 0.62],
      [1.36, 0.94],
      [0.76, 0.68],
      [0.16, 0.22],
    ];
    const ascBladeTopInR = [
      [0.14, 0.08],
      [0.54, 0.12],
      [1.06, 0.56],
      [1.16, 0.78],
      [0.70, 0.58],
      [0.22, 0.20],
    ];
    const ascBladeMidR = [
      [0.02, -0.04],
      [0.54, -0.22],
      [1.08, -0.02],
      [1.00, 0.22],
      [0.48, 0.10],
    ];
    const ascBladeMidInR = [
      [0.14, -0.04],
      [0.52, -0.15],
      [0.92, -0.01],
      [0.86, 0.15],
      [0.44, 0.06],
    ];
    const ascBladeLoR = [
      [0.0, -0.08],
      [0.36, -0.56],
      [0.84, -0.64],
      [0.74, -0.32],
      [0.28, -0.10],
    ];
    const ascBladeLoInR = [
      [0.12, -0.12],
      [0.38, -0.46],
      [0.70, -0.52],
      [0.62, -0.30],
      [0.26, -0.12],
    ];

    // 6) Sweeping celestial crescent mantle arch behind Ascended Petalia (rose-pink + molten gold!)
    const crescentOuterPts = [
      [-0.22, 1.06],
      [0.14, 1.02],
      [0.56, 0.80],
      [0.84, 0.42],
      [0.90, -0.06],
      [0.74, -0.50],
      [0.44, -0.82],
      [0.24, -0.74],
      [0.48, -0.44],
      [0.58, -0.06],
      [0.52, 0.34],
      [0.30, 0.64],
      [-0.02, 0.82],
      [-0.30, 0.90],
    ];
    const crescentArchGeo = extrudeCentered('petalia_crescent_arch_v2', crescentOuterPts, 0.14, 0.036);

    // Helper: builds sculpted fairy wings for Base (4-blade butterfly diamond) OR Ascended (6-blade fairy-empress)!
    const buildFairyWingSide = (side, isSupreme) => {
      const wg = new THREE.Group();
      const sKey = side > 0 ? 'R' : 'L';
      const ptsFor = (pts) => (side > 0 ? pts : mirrorPts(pts));

      if (isSupreme) {
        const gTop = extrudeCentered(`petalia_aw_top_${sKey}`, ptsFor(ascBladeTopR), 0.055, 0.018);
        const gTopIn = extrudeCentered(`petalia_aw_topIn_${sKey}`, ptsFor(ascBladeTopInR), 0.075, 0.012);
        const gMid = extrudeCentered(`petalia_aw_mid_${sKey}`, ptsFor(ascBladeMidR), 0.05, 0.016);
        const gMidIn = extrudeCentered(`petalia_aw_midIn_${sKey}`, ptsFor(ascBladeMidInR), 0.068, 0.012);
        const gLo = extrudeCentered(`petalia_aw_lo_${sKey}`, ptsFor(ascBladeLoR), 0.05, 0.016);
        const gLoIn = extrudeCentered(`petalia_aw_loIn_${sKey}`, ptsFor(ascBladeLoInR), 0.068, 0.012);

        const goldFrame = buildPartMesh(
          [
            { g: gTop, c: beltGold, p: [0, 0.04, 0], r: [0.06, -side * 0.24, 0] },
            { g: gMid, c: beltGold, p: [0, -0.02, -0.03], r: [0.02, -side * 0.30, 0] },
            { g: gLo, c: beltGold, p: [0, -0.06, -0.05], r: [-0.06, -side * 0.26, 0] },
          ],
          0.026,
          true,
          beltGold,
          0.22
        );
        const pinkPanes = new THREE.Mesh(
          mergeParts([
            { g: gTopIn, c: 0xe63e8c, p: [0, 0.04, 0.005], r: [0.06, -side * 0.24, 0] },
            { g: gMidIn, c: 0xf46cb0, p: [0, -0.02, -0.025], r: [0.02, -side * 0.30, 0] },
            { g: gLoIn, c: 0xd92e78, p: [0, -0.06, -0.045], r: [-0.06, -side * 0.26, 0] },
          ]),
          new THREE.MeshToonMaterial({
            color: 0xffffff,
            vertexColors: true,
            gradientMap: getToonGradientMap(),
            emissive: 0xe63e8c,
            emissiveIntensity: 0.32,
            transparent: true,
            opacity: 0.90,
            flatShading: true,
          })
        );
        wg.add(goldFrame, pinkPanes);
        wg.position.set(side * 0.18, 0.88, -0.30);
      } else {
        const gUp = extrudeCentered(`petalia_bw_up_${sKey}`, ptsFor(baseUpR), 0.05, 0.016);
        const gUpIn = extrudeCentered(`petalia_bw_upIn_${sKey}`, ptsFor(baseUpInR), 0.068, 0.010);
        const gLo = extrudeCentered(`petalia_bw_lo_${sKey}`, ptsFor(baseLoR), 0.045, 0.014);
        const gLoIn = extrudeCentered(`petalia_bw_loIn_${sKey}`, ptsFor(baseLoInR), 0.062, 0.010);

        const goldFrame = buildPartMesh(
          [
            { g: gUp, c: beltGold, p: [0, 0.04, 0], r: [0.06, -side * 0.24, 0] },
            { g: gLo, c: beltGold, p: [0, -0.02, -0.02], r: [-0.05, -side * 0.20, 0] },
          ],
          0.024,
          true,
          beltGold,
          0.16
        );
        const pinkPanes = new THREE.Mesh(
          mergeParts([
            { g: gUpIn, c: 0xff94c2, p: [0, 0.04, 0.004], r: [0.06, -side * 0.24, 0] },
            { g: gLoIn, c: 0xffb3c8, p: [0, -0.02, -0.016], r: [-0.05, -side * 0.20, 0] },
          ]),
          new THREE.MeshToonMaterial({
            color: 0xffffff,
            vertexColors: true,
            gradientMap: getToonGradientMap(),
            emissive: 0xff82b2,
            emissiveIntensity: 0.24,
            transparent: true,
            opacity: 0.82,
            flatShading: true,
          })
        );
        wg.add(goldFrame, pinkPanes);
        wg.position.set(side * 0.16, 0.88, -0.26);
      }
      return wg;
    };

    // Diagonal crimson-gold back quiver holding 3 golden-tipped pink-fletched arrows (exact to image.png top-right!)
    const quiverParts = [
      { g: PRIM.box(), c: quiverRed, p: [0.05, 0.86, -0.44], r: [-0.14, 0, -0.42], s: [0.28, 0.56, 0.18] },
      { g: PRIM.box(), c: beltGold, p: [0.16, 1.11, -0.48], r: [-0.14, 0, -0.42], s: [0.32, 0.075, 0.21] },
      { g: PRIM.box(), c: beltGold, p: [-0.05, 0.62, -0.41], r: [-0.14, 0, -0.42], s: [0.30, 0.07, 0.20] },
      { g: PRIM.box(), c: beltGold, p: [0.0, 0.88, -0.30], r: [0, 0, -0.56], s: [0.68, 0.065, 0.065] },
      { g: PRIM.cyl(5), c: arrowShaft, p: [0.13, 1.24, -0.50], r: [-0.14, 0, -0.42], s: [0.05, 0.30, 0.05] },
      { g: PRIM.cyl(5), c: arrowShaft, p: [0.22, 1.22, -0.50], r: [-0.14, 0, -0.42], s: [0.055, 0.36, 0.055] },
      { g: PRIM.cyl(5), c: arrowShaft, p: [0.30, 1.16, -0.49], r: [-0.14, 0, -0.42], s: [0.05, 0.28, 0.05] },
      { g: PRIM.box(), c: arrowFletch, p: [0.19, 1.35, -0.52], r: [-0.14, 0, -0.42], s: [0.11, 0.14, 0.065] },
      { g: PRIM.box(), c: arrowFletch, p: [0.28, 1.37, -0.52], r: [-0.14, 0, -0.42], s: [0.12, 0.16, 0.07] },
      { g: PRIM.box(), c: arrowFletch, p: [0.36, 1.27, -0.51], r: [-0.14, 0, -0.42], s: [0.11, 0.14, 0.065] },
      { g: PRIM.octa(), c: arrowTip, p: [0.31, 1.44, -0.53], s: [0.065, 0.085, 0.065] },
    ];

    if (ascended) {
      // ==================== ASCENDED PETALIA — EMPERATRIZ DE LA FLOR CELESTIAL (exact image_2.png + Rose-Pink & Gold Halo!) ====================
      // Double-tiered sharp overlapping crimson & rose-gold armored lotus petal skirt!
      const ascSkirtParts = [];
      for (let i = 0; i < 8; i++) {
        const a = (i / 8) * Math.PI * 2 + 0.18;
        const sx = Math.sin(a) * 0.34;
        const sz = Math.cos(a) * 0.29;
        ascSkirtParts.push({
          g: sharpPetalGeo,
          c: i % 2 === 0 ? petalCrimson : dressDeep,
          p: [sx, 0.72, sz],
          r: [Math.PI - Math.cos(a) * 0.38, a, -Math.sin(a) * 0.38],
          s: [1.05, 0.94, 0.95],
        });
      }
      for (let i = 0; i < 6; i++) {
        const a = (i / 6) * Math.PI * 2 + 0.52;
        const sx = Math.sin(a) * 0.36;
        const sz = Math.cos(a) * 0.31;
        ascSkirtParts.push({
          g: sharpPetalGeo,
          c: i % 2 === 0 ? roseGold : petalFuchsia,
          p: [sx, 0.84, sz],
          r: [Math.PI - Math.cos(a) * 0.56, a, -Math.sin(a) * 0.56],
          s: [0.82, 0.72, 0.85],
        });
      }

      // Blooming layered rose-gold petal pauldrons + iconic Left-Shoulder Circular Gold Medallion with Turquoise Gemstone (prominent in front of bow, exact image_2.png!)
      const leftMedallionParts = [
        // Layered rose-gold & crimson lotus petals framing the big shoulder medallion!
        { g: sharpPetalGeo, c: roseGold, p: [0.42, 0.92, 0.18], r: [0.22, 0.20, -1.08], s: [0.85, 0.82, 0.85] },
        { g: sharpPetalGeo, c: beltGold, p: [0.44, 1.00, 0.08], r: [-0.08, 0.18, -0.72], s: [0.82, 0.78, 0.82] },
        { g: sharpPetalGeo, c: roseGold, p: [0.40, 0.82, 0.22], r: [0.35, 0.20, -1.52], s: [0.80, 0.78, 0.80] },
        { g: sharpPetalGeo, c: petalCrimson, p: [0.40, 0.74, 0.12], r: [0.15, 0.18, -2.02], s: [0.76, 0.74, 0.76] },
        // Prominent golden circular medallion frame + faceted turquoise-emerald center gem cleanly visible in front of bow!
        { g: PRIM.cyl(10, 0.25, 0.27), c: beltGold, p: [0.35, 0.90, 0.35], r: [Math.PI / 2 - 0.14, 0.16, 0], s: [1.0, 0.14, 1.0] },
        { g: PRIM.cyl(10, 0.17, 0.18), c: gemTurq, p: [0.36, 0.90, 0.40], r: [Math.PI / 2 - 0.14, 0.16, 0], s: [1.0, 0.14, 1.0] },
        { g: PRIM.octa(), c: gemTurqHi, p: [0.37, 0.92, 0.45], s: [0.12, 0.12, 0.08] },
      ];

      const torso = buildPartMesh(
        [
          // Armored crimson-magenta lotus corset
          { g: PRIM.cyl(8, 0.32, 0.42), c: dress, p: [0, 0.80, 0], s: [0.95, 0.56, 0.78] },
          // Gleaming golden diamond chestplate centerpiece + turquoise waist gem
          { g: PRIM.octa(), c: beltGold, p: [0, 0.88, 0.30], s: [0.24, 0.30, 0.14] },
          { g: PRIM.octa(), c: goldHi, p: [0, 0.90, 0.34], s: [0.14, 0.18, 0.08] },
          { g: PRIM.box(), c: roseGold, p: [0, 0.68, 0.03], s: [0.68, 0.11, 0.56] },
          { g: PRIM.octa(), c: gemTurq, p: [0, 0.68, 0.32], s: [0.11, 0.12, 0.09] },
          // Right shoulder layered gold & crimson petal pauldron
          { g: sharpPetalGeo, c: beltGold, p: [-0.36, 0.96, 0.06], r: [0.14, -0.25, 0.92], s: [0.78, 0.76, 0.80] },
          { g: sharpPetalGeo, c: roseGold, p: [-0.38, 0.84, 0.10], r: [0.22, -0.20, 1.38], s: [0.72, 0.72, 0.76] },
          { g: PRIM.box(), c: dressDeep, p: [-0.38, 0.74, 0.12], r: [0, 0, -0.28], s: [0.18, 0.26, 0.18] },
          ...leftMedallionParts,
          ...ascSkirtParts,
          ...quiverParts,
        ],
        0.038,
        true,
        0xff78b8,
        0.14
      );

      // Royal Crimson Hood + Lush 10-Petal Crimson Lotus Crown + Twin Tall Golden Horns + Golden Brow Tiara (image_2.png!)
      const crownPetalParts = [];
      // Front-upper fan of tall sharp crimson lotus petals rising boldly behind the twin horns!
      const fanAngles = [-0.88, -0.52, -0.18, 0.18, 0.52, 0.88];
      fanAngles.forEach((fa, idx) => {
        crownPetalParts.push({
          g: sharpPetalGeo,
          c: idx % 2 === 0 ? petalCrimson : dressDeep,
          p: [Math.sin(fa) * 0.42, 1.72 + Math.cos(fa) * 0.14, 0.02 - Math.abs(fa) * 0.08],
          r: [-0.14, -fa * 0.35, -fa * 0.88],
          s: [1.05, 1.08 + (idx === 2 || idx === 3 ? 0.16 : 0), 1.0],
        });
      });
      // Back & crown-top volume petals so the lotus crown looks lush & sculpted from 360 degrees!
      for (let i = 0; i < 6; i++) {
        const a = (i / 6) * Math.PI * 2 + 0.35;
        crownPetalParts.push({
          g: sharpPetalGeo,
          c: i % 2 === 0 ? petalFuchsia : petalCrimson,
          p: [Math.cos(a) * 0.36, 1.76, Math.sin(a) * 0.32 - 0.06],
          r: [Math.sin(a) * 0.52 - 0.12, -a, -Math.cos(a) * 0.52],
          s: [0.95, 0.96, 0.95],
        });
      }

      const head = buildPartMesh(
        [
          // Sleek deep-crimson hooded cowl wrapping head cleanly (image_2.png!)
          { g: PRIM.box(), c: dress, p: [0, 1.44, -0.02], s: [0.90, 0.78, 0.82] },
          { g: PRIM.ico1(), c: dressDeep, p: [0, 1.54, -0.12], s: [0.88, 0.76, 0.74] },
          // Cute pale-pink chin peeking warmly beneath the dark visor!
          { g: PRIM.box(), c: skin, p: [0, 1.15, 0.24], s: [0.64, 0.16, 0.38] },
          // Faceted golden brow tiara resting cleanly above visor
          { g: PRIM.box(), c: beltGold, p: [0, 1.74, 0.36], s: [0.76, 0.13, 0.18] },
          { g: PRIM.octa(), c: goldHi, p: [0, 1.76, 0.44], s: [0.16, 0.18, 0.10] },
          // Twin tall faceted golden guardian horns rising dramatically through the crimson lotus crown!
          { g: PRIM.box(), c: beltGold, p: [-0.25, 2.04, 0.14], r: [-0.08, 0.12, 0.16], s: [0.16, 0.54, 0.18] },
          { g: PRIM.cone(4), c: goldHi, p: [-0.29, 2.36, 0.12], r: [-0.08, 0.12, 0.18], s: [0.17, 0.24, 0.18] },
          { g: PRIM.box(), c: beltGold, p: [0.25, 2.04, 0.14], r: [-0.08, -0.12, -0.16], s: [0.16, 0.54, 0.18] },
          { g: PRIM.cone(4), c: goldHi, p: [0.29, 2.36, 0.12], r: [-0.08, -0.12, -0.18], s: [0.17, 0.24, 0.18] },
          // Golden lotus heart nestled between the horns
          { g: PRIM.octa(), c: goldHi, p: [0, 1.96, 0.14], s: [0.24, 0.24, 0.22] },
          ...crownPetalParts,
        ],
        0.042,
        true,
        0xff82b8,
        0.14
      );
      const visor = buildVisorGroup(1.42, 0.41, 0.66, 0.34);

      // Sweeping Rose-Pink & Molten Gold Celestial Crescent Arch curving neatly over her crown & right shoulder!
      const crescentMantle = buildPartMesh(
        [
          { g: crescentArchGeo, c: haloPink, p: [0.12, 1.50, -0.50], r: [0.06, -0.10, 0.06], s: [1.04, 1.04, 0.96] },
          { g: crescentArchGeo, c: beltGold, p: [0.12, 1.50, -0.54], r: [0.06, -0.10, 0.06], s: [1.12, 1.12, 0.70] },
          { g: crescentArchGeo, c: haloPinkHi, p: [0.14, 1.51, -0.47], r: [0.06, -0.10, 0.06], s: [0.88, 0.88, 0.82] },
        ],
        0.030,
        false,
        haloPink,
        0.44
      );

      // Orbiting Rose-Gold Halo + Floating Crimson Diamond Petals & 4-Point Golden Star Sparkles (image_2.png!)
      ascendedHalo = new THREE.Group();
      ascendedHalo.position.set(0, 1.48, -0.56);
      ascendedHalo.add(
        buildPartMesh(
          [
            { g: PRIM.torus(14, 0.052), c: beltGold, s: [1.28, 1.28, 1.28] },
            { g: PRIM.torus(14, 0.036), c: haloPink, p: [0, 0, 0.03], s: [1.12, 1.12, 1.12] },
            // 4 floating sculpted deep-crimson crystal petals
            { g: sharpPetalGeo, c: petalCrimson, p: [-1.10, 0.52, 0.14], r: [0.12, 0.25, 0.55], s: [0.66, 0.66, 0.66] },
            { g: sharpPetalGeo, c: petalCrimson, p: [1.12, 0.40, 0.12], r: [0.10, -0.25, -0.62], s: [0.66, 0.66, 0.66] },
            { g: sharpPetalGeo, c: petalFuchsia, p: [-1.02, -0.48, 0.10], r: [-0.10, 0.2, 2.35], s: [0.56, 0.56, 0.56] },
            { g: sharpPetalGeo, c: petalFuchsia, p: [1.04, -0.46, 0.10], r: [-0.10, -0.2, -2.35], s: [0.56, 0.56, 0.56] },
            // 4 crisp golden 4-point sparkle stars!
            { g: star4Geo, c: goldHi, p: [0, 0.92, 0.08], s: [0.92, 0.92, 0.92] },
            { g: star4Geo, c: goldHi, p: [-0.90, 0.02, 0.10], s: [0.84, 0.84, 0.84] },
            { g: star4Geo, c: goldHi, p: [0.90, -0.04, 0.10], s: [0.84, 0.84, 0.84] },
            { g: star4Geo, c: haloPinkHi, p: [0, -0.88, 0.08], s: [0.76, 0.76, 0.76] },
          ],
          0.026,
          false,
          beltGold,
          0.38
        )
      );

      fairyWingL = buildFairyWingSide(-1, true);
      fairyWingR = buildFairyWingSide(1, true);
      bodyGroup.add(torso, head, visor, crescentMantle, fairyWingL, fairyWingR, ascendedHalo);
    } else {
      // ==================== BASE PETALIA — ARQUERA DE LOS PÉTALOS (exact image.png!) ====================
      // Slender pointed petal skirt with crisp gleaming golden trim borders!
      const baseSkirtParts = [];
      for (let i = 0; i < 6; i++) {
        const a = (i / 6) * Math.PI * 2 + Math.PI / 6;
        const sx = Math.sin(a) * 0.28;
        const sz = Math.cos(a) * 0.24;
        // Golden border trim slightly behind/larger than each crimson skirt petal!
        baseSkirtParts.push({
          g: sharpPetalGeo,
          c: beltGold,
          p: [sx * 0.98, 0.78, sz * 0.98],
          r: [Math.PI - Math.cos(a) * 0.42, a, -Math.sin(a) * 0.42],
          s: [1.06, 0.98, 0.72],
        });
        baseSkirtParts.push({
          g: sharpPetalGeo,
          c: i % 2 === 0 ? dress : petalCrimson,
          p: [sx * 1.05, 0.79, sz * 1.05],
          r: [Math.PI - Math.cos(a) * 0.42, a, -Math.sin(a) * 0.42],
          s: [0.88, 0.86, 0.96],
        });
      }

      const torso = buildPartMesh(
        [
          // Graceful slender crimson tunic bodice + pale-pink collarbone & golden V-collar gem
          { g: PRIM.cyl(8, 0.25, 0.34), c: dress, p: [0, 0.90, 0], s: [0.96, 0.46, 0.76] },
          { g: PRIM.box(), c: skin, p: [0, 1.09, 0.02], s: [0.50, 0.14, 0.38] },
          { g: PRIM.octa(), c: beltGold, p: [0, 1.02, 0.23], s: [0.16, 0.14, 0.08] },
          // Golden waist belt with central diamond clasp!
          { g: PRIM.box(), c: beltGold, p: [0, 0.74, 0.02], s: [0.58, 0.10, 0.46] },
          { g: PRIM.octa(), c: goldHi, p: [0, 0.74, 0.26], s: [0.17, 0.17, 0.09] },
          // Slender pale-pink left arm angled gracefully outward with crimson-gold bracer cuff (image.png!)
          { g: PRIM.box(), c: skin, p: [-0.36, 0.88, 0.05], r: [0.06, 0, -0.34], s: [0.16, 0.42, 0.16] },
          { g: PRIM.box(), c: dress, p: [-0.39, 0.82, 0.06], r: [0.06, 0, -0.34], s: [0.18, 0.14, 0.18] },
          { g: PRIM.box(), c: beltGold, p: [-0.41, 0.76, 0.06], r: [0.06, 0, -0.34], s: [0.19, 0.05, 0.19] },
          // Right upper arm sleeve stub joining bow pivot cleanly
          { g: PRIM.box(), c: skin, p: [0.35, 0.92, 0.06], r: [0.14, 0, 0.34], s: [0.16, 0.30, 0.16] },
          { g: PRIM.box(), c: dress, p: [0.37, 0.86, 0.08], r: [0.14, 0, 0.34], s: [0.18, 0.12, 0.18] },
          ...baseSkirtParts,
          ...quiverParts,
        ],
        0.036,
        true,
        0xf07898,
        0.08
      );

      // HUGE Iconic 6-Petal Low-Poly Origami Flower Hat (mounted on a forward-tilted crown group so ALL 6 bold petals & gold hex center face the viewer proudly like image.png!)
      const flowerCrownGroup = new THREE.Group();
      flowerCrownGroup.position.set(0, 1.98, 0.04);
      flowerCrownGroup.rotation.x = 0.44;
      const hatParts = [
        // Prominent faceted golden-yellow hexagonal center dome!
        { g: PRIM.cyl(6, 0.29, 0.37), c: 0xe39b38, p: [0, 0.06, 0], s: [1.0, 0.18, 1.0] },
        { g: PRIM.cyl(6, 0.21, 0.30), c: beltGold, p: [0, 0.17, 0], s: [1.0, 0.16, 1.0] },
        { g: PRIM.ico0(), c: goldHi, p: [0, 0.24, 0], s: [0.24, 0.12, 0.24] },
      ];
      const baseHatPalette = [petalCrimson, petalOrange, petalCrimson, petalOrange, petalCrimson, petalOrange];
      for (let i = 0; i < 6; i++) {
        const a = (i / 6) * Math.PI * 2 + Math.PI / 6;
        // Build petals in local flat blossom plane (cupping gently upward like a sculpted origami bloom!)
        hatParts.push({
          g: hatPetalGeo,
          c: baseHatPalette[i],
          p: [Math.cos(a) * 0.20, 0.06, Math.sin(a) * 0.20],
          r: [Math.PI / 2 - 0.18, 0, -a + Math.PI / 2],
          s: [1.22, 1.24, 1.12],
        });
      }
      // 2 crisp olive-lime diamond leaves tucked neatly underneath the left & right blossom petals!
      hatParts.push(
        { g: sharpPetalGeo, c: leafMain, p: [-0.42, -0.06, 0.04], r: [Math.PI / 2 + 0.12, 0, 1.48], s: [1.05, 0.94, 0.92] },
        { g: sharpPetalGeo, c: leafMain, p: [0.42, -0.06, 0.04], r: [Math.PI / 2 + 0.12, 0, -1.48], s: [1.05, 0.94, 0.92] },
        { g: sharpPetalGeo, c: leafShade, p: [-0.38, -0.10, -0.22], r: [Math.PI / 2 + 0.18, 0, 2.05], s: [0.88, 0.78, 0.82] },
        { g: sharpPetalGeo, c: leafShade, p: [0.38, -0.10, -0.22], r: [Math.PI / 2 + 0.18, 0, -2.05], s: [0.88, 0.78, 0.82] }
      );
      flowerCrownGroup.add(buildPartMesh(hatParts, 0.04, true, 0xff9ec4, 0.08));

      const head = buildPartMesh(
        [
          // Clean pale-pink chibi face
          { g: PRIM.box(), c: skin, p: [0, 1.48, 0.02], s: [0.80, 0.72, 0.72] },
          // Sleek pink hair cap + thick hanging side hair locks framing the visor & cheeks (image.png!)
          { g: PRIM.box(), c: hair, p: [0, 1.54, -0.14], s: [0.88, 0.72, 0.56] },
          { g: PRIM.box(), c: hair, p: [0, 1.78, 0.20], s: [0.86, 0.20, 0.42] },
          { g: PRIM.box(), c: hair, p: [-0.40, 1.44, 0.22], r: [0, 0, 0.08], s: [0.18, 0.64, 0.34] },
          { g: PRIM.box(), c: hair, p: [0.40, 1.44, 0.22], r: [0, 0, -0.08], s: [0.18, 0.64, 0.34] },
          { g: PRIM.box(), c: hairShade, p: [-0.39, 1.16, 0.16], r: [0, 0, 0.16], s: [0.14, 0.18, 0.26] },
          { g: PRIM.box(), c: hairShade, p: [0.39, 1.16, 0.16], r: [0, 0, -0.16], s: [0.14, 0.18, 0.26] },
          // Rosy pink cheek blushes right under outer corners of visor
          { g: PRIM.box(), c: blush, p: [-0.24, 1.24, 0.38], s: [0.14, 0.085, 0.05] },
          { g: PRIM.box(), c: blush, p: [0.24, 1.24, 0.38], s: [0.14, 0.085, 0.05] },
          // Sharp horizontal pointed fairy/elf ears with rosy inner crease (image.png!)
          { g: sharpPetalGeo, c: skin, p: [-0.46, 1.48, 0.02], r: [0.05, 0.10, 1.46], s: [0.92, 0.88, 0.88] },
          { g: sharpPetalGeo, c: hairShade, p: [-0.48, 1.48, 0.07], r: [0.05, 0.10, 1.46], s: [0.54, 0.54, 0.54] },
          { g: sharpPetalGeo, c: skin, p: [0.46, 1.48, 0.02], r: [0.05, -0.10, -1.46], s: [0.92, 0.88, 0.88] },
          { g: sharpPetalGeo, c: hairShade, p: [0.48, 1.48, 0.07], r: [0.05, -0.10, -1.46], s: [0.54, 0.54, 0.54] },
        ],
        0.04,
        true,
        0xff9ec4,
        0.07
      );
      // Iconic sleek dark visor band + two warm glowing cream rectangular eyes (exact image.png!)
      const visor = buildVisorGroup(1.46, 0.37, 0.62, 0.29);

      fairyWingL = buildFairyWingSide(-1, false);
      fairyWingR = buildFairyWingSide(1, false);
      bodyGroup.add(torso, head, flowerCrownGroup, visor, fairyWingL, fairyWingR);
    }
  } else {
    if (ascended) {
      // ASCENDED SYLVANA — DIOSA DEL ÁRBOL ETERNO: gilded floral-lotus gown, blooming crown of pink & gold petals + orbiting golden halo!
      const torso = buildPartMesh(
        [
          { g: PRIM.box(), c: DARK_NAVY_HEX, p: [0, 0.56, 0], s: [0.86, 0.34, 0.64] },
          { g: PRIM.cyl(8, 0.46, 0.54), c: 0x52c46b, p: [0, 0.80, 0], s: [0.94, 0.46, 0.72] },
          // Gilded lotus petal collar mantle
          { g: PRIM.cyl(6, 0.58, 0.44), c: gold, p: [0, 0.98, 0], s: [0.98, 0.20, 0.80] },
          { g: PRIM.octa(), c: 0xf698c0, p: [0, 0.88, 0.36], s: [0.24, 0.26, 0.14] },
          { g: PRIM.box(), c: DARK_NAVY_HEX, p: [-0.54, 0.70, 0.14], s: [0.26, 0.34, 0.32] },
          { g: PRIM.cone(4), c: 0xf48fb8, p: [-0.56, 0.96, 0.04], r: [0, 0, 0.75], s: [0.26, 0.40, 0.22] },
        ],
        0.046,
        true,
        0x62f285,
        0.1
      );
      const head = buildPartMesh(
        [
          { g: PRIM.ico1(), c: 0xf799c0, p: [0, 1.44, -0.02], s: [1.16, 1.06, 1.08] },
          // Regal blooming lotus-and-gold guardian crown!
          { g: PRIM.cone(6), c: 0x52c46b, p: [0, 1.98, -0.02], s: [1.02, 0.48, 0.96] },
          { g: PRIM.cone(4), c: brightGold, p: [-0.54, 1.90, 0.04], r: [0, 0, 0.78], s: [0.32, 0.60, 0.22] },
          { g: PRIM.cone(4), c: brightGold, p: [0.54, 1.90, 0.04], r: [0, 0, -0.78], s: [0.32, 0.60, 0.22] },
          { g: PRIM.cone(4), c: 0xf48fb8, p: [0, 2.02, 0.34], r: [0.45, 0, 0], s: [0.28, 0.44, 0.20] },
          // Luminous golden-emerald lotus crystal atop crown
          { g: PRIM.octa(), c: brightGold, p: [0, 2.34, 0.02], s: [0.38, 0.42, 0.38] },
        ],
        0.048,
        true,
        0x7eff9b,
        0.12
      );
      const visor = buildVisorGroup(1.36, 0.47, 0.66, 0.34);
      ascendedHalo = new THREE.Group();
      ascendedHalo.position.set(0, 1.48, -0.58);
      ascendedHalo.add(
        buildPartMesh(
          [
            { g: PRIM.torus(10, 0.09), c: brightGold, s: [1.54, 1.54, 1.54] },
            { g: PRIM.ico0(), c: 0xf799c0, p: [0, 0.80, 0], s: [0.28, 0.28, 0.28] },
            { g: PRIM.ico0(), c: 0x7eff9b, p: [0.76, 0.16, 0], s: [0.24, 0.24, 0.24] },
            { g: PRIM.ico0(), c: 0x7eff9b, p: [-0.76, 0.16, 0], s: [0.24, 0.24, 0.24] },
            { g: PRIM.ico0(), c: brightGold, p: [0, -0.78, 0], s: [0.24, 0.24, 0.24] },
          ],
          0.036,
          false,
          0x7ae582,
          0.26
        )
      );
      bodyGroup.add(torso, head, visor, ascendedHalo);
    } else {
      const torso = buildPartMesh(
        [
          { g: PRIM.box(), c: DARK_NAVY_HEX, p: [0, 0.56, 0], s: [0.84, 0.34, 0.62] },
          { g: PRIM.cyl(8, 0.44, 0.52), c: sec, p: [0, 0.78, 0], s: [0.90, 0.44, 0.70] },
          { g: PRIM.cyl(6, 0.54, 0.42), c: trim, p: [0, 0.96, 0], s: [0.92, 0.18, 0.76] },
          { g: PRIM.box(), c: DARK_NAVY_HEX, p: [-0.52, 0.70, 0.14], s: [0.26, 0.34, 0.32] },
        ],
        0.046
      );
      const head = buildPartMesh(
        [
          { g: PRIM.ico1(), c: pri, p: [0, 1.42, -0.02], s: [1.14, 1.04, 1.08] },
          { g: PRIM.cone(6), c: sec, p: [0, 1.94, -0.02], s: [0.92, 0.42, 0.88] },
          { g: PRIM.cone(4), c: trim, p: [-0.46, 1.82, 0.04], r: [0, 0, 0.85], s: [0.28, 0.48, 0.20] },
          { g: PRIM.cone(4), c: trim, p: [0.46, 1.82, 0.04], r: [0, 0, -0.85], s: [0.28, 0.48, 0.20] },
          { g: PRIM.ico0(), c: 0xffd166, p: [0, 2.20, 0.02], s: [0.30, 0.28, 0.30] },
        ],
        0.048
      );
      const visor = buildVisorGroup(1.36, 0.46, 0.64, 0.33);
      bodyGroup.add(torso, head, visor);
    }
  }

  // Overhead electric paralysis emblem (⚡ — visible when paralyzed/rooted by Electric Towers or Shock!)
  const paralysisIcon = new THREE.Group();
  paralysisIcon.position.set(0, 2.75, 0);
  paralysisIcon.visible = false;
  paralysisIcon.userData.noFlash = true;
  const boltParts = [
    { g: PRIM.box(), c: 0xff66c4, p: [0.06, 0.18, 0], r: [0, 0, -0.42], s: [0.14, 0.36, 0.10] },
    { g: PRIM.box(), c: 0xffe45e, p: [0.0, 0.0, 0], r: [0, 0, 0.36], s: [0.26, 0.13, 0.10] },
    { g: PRIM.box(), c: 0xd07cff, p: [-0.06, -0.18, 0], r: [0, 0, -0.42], s: [0.14, 0.36, 0.10] },
  ];
  const boltMesh = buildPartMesh(boltParts, 0.022, false, 0xff66c4, 0.65);
  boltMesh.userData.noFlash = true;
  paralysisIcon.add(boltMesh);
  root.add(paralysisIcon);

  // Primary weapon pivot firmly seated on right side/hip
  const weaponPivot = new THREE.Group();
  if (godId === 'petalia') {
    weaponPivot.position.set(0.49, 0.84, 0.16);
  } else {
    weaponPivot.position.set(0.56, 0.74, 0.15);
  }
  bodyGroup.add(weaponPivot);

  // Secondary offhand weapon pivot (opposite hand — materialized dynamically during Aurelius "Furia Dual"!)
  const offhandWeaponPivot = new THREE.Group();
  offhandWeaponPivot.position.set(-0.56, 0.74, 0.15);
  offhandWeaponPivot.visible = false;
  bodyGroup.add(offhandWeaponPivot);

  return {
    root,
    bodyGroup,
    weaponPivot,
    offhandWeaponPivot,
    leftLeg,
    rightLeg,
    auraRing,
    shadowBlob,
    ascendedHalo,
    runeOrbGroup,
    runeOrbGroup2,
    dualFuryAura,
    fairyWingL,
    fairyWingR,
    paralysisIcon,
  };
}

/**
 * Builds an autonomous spectral Shadow Clone of Nyxario carrying a spectral copy of `weapon`.
 * Features translucent turquoise (base) or golden-eclipse (Ascended) shading, bright allied outline,
 * glowing ground rune ring, and a compact overhead HP + remaining Duration billboard bar.
 */
export function createShadowCloneModel(weapon, ascended = false, skinId = null, weaponSkinId = null) {
  const model = createGodModel('nyxario', ascended, skinId);
  const skinVfx = skinId ? getSkinById(skinId)?.vfx : null;
  const outlineHex = skinVfx ? skinVfx.secondary : ascended ? 0xffe27a : 0x2ce8c2;
  const ringColorCss = skinVfx
    ? `#${(skinVfx.secondary || 0xf5c451).toString(16).padStart(6, '0')}`
    : ascended
      ? '#ffe27a'
      : '#2ce8c2';

  // Mount a spectral copy of the weapon being duplicated by this clone
  if (weapon) {
    const wMesh = createWeaponMesh(weapon.id, weapon.color, weapon.type, weapon.rarity, weaponSkinId);
    const isNyxDagger =
      weaponSkinId === 'wskin_nyxario_eclipse' || weapon.id === 'starter_nyxario' || weapon.id === 'starter_nyxario_lv5';
    if (skinId === 'nyxario_eclipse' && isNyxDagger) {
      wMesh.rotation.set(0.14, 0.36, 0.08);
    }
    model.weaponPivot.add(wMesh);
    if (
      skinId === 'nyxario_eclipse' &&
      model.offhandWeaponPivot &&
      isNyxDagger &&
      (ascended || weaponSkinId === 'wskin_nyxario_eclipse')
    ) {
      const offMesh = createWeaponMesh(weapon.id, weapon.color, weapon.type, weapon.rarity, weaponSkinId);
      offMesh.rotation.set(0.14, -0.36, -0.08);
      model.offhandWeaponPivot.add(offMesh);
      model.offhandWeaponPivot.visible = true;
    }
  }

  // Convert Nyxario body & copied weapon into unmistakable luminous translucent shadow form
  if (skinId && applySkinSpectralCloneStyle(model, ascended, skinId)) {
    // Bespoke 1-to-1 skin Spectral Shadow Clone style applied cleanly by skinModels.js!
  } else {
    const spectralMat = getSpectralCloneMat(ascended, skinId);
    const tintHex = skinVfx ? skinVfx.primary : ascended ? 0xffe27a : 0x52ffd8;
    const emissiveHex = skinVfx ? skinVfx.secondary : ascended ? 0xffc83b : 0x2ce8c2;
    const tintCol = new THREE.Color(tintHex);
    model.bodyGroup.traverse((child) => {
      if (!child.isMesh) return;
      if (child.userData.isOutline || child.material?.userData?.isOutline) {
        child.material = getOutlineMaterial(0.04, outlineHex);
        return;
      }
      if (child.userData.noFlash || child.material === EYE_MAT || child.material === BORE_MAT) return;
      if (child.material && child.material.vertexColors) {
        child.material = spectralMat;
      } else if (child.material && child.material.color) {
        const m = child.material.clone();
        m.color.lerp(tintCol, ascended ? 0.36 : 0.44);
        if (m.emissive) {
          m.emissive.setHex(emissiveHex);
          m.emissiveIntensity = Math.max(m.emissiveIntensity || 0, ascended ? 0.42 : 0.36);
        }
        m.transparent = true;
        m.opacity = Math.min(m.opacity ?? 1, ascended ? 0.86 : 0.80);
        child.material = m;
      }
    });
  }

  // Slightly sleeker silhouette (94%) + distinct allied turquoise/gold/eclipse foot ring
  model.bodyGroup.scale.setScalar(0.94);
  if (model.shadowBlob?.material) {
    model.shadowBlob.material.map = getFootRingTexture(ringColorCss, '#1b2633');
    model.shadowBlob.material.opacity = 0.85;
    model.shadowBlob.material.needsUpdate = true;
  }
  model.auraRing.visible = true;
  model.auraRing.scale.setScalar(0.84);

  // Compact overhead Clone HP bar + slim Duration timer bar underneath
  const hpBg = new THREE.Mesh(
    new THREE.PlaneGeometry(0.98, 0.24),
    new THREE.MeshBasicMaterial({ color: INK_HEX, side: THREE.DoubleSide })
  );
  hpBg.position.set(0, ascended ? 2.75 : 2.55, 0);
  hpBg.userData.noFlash = true;

  const hpFill = new THREE.Mesh(
    new THREE.PlaneGeometry(0.88, 0.105),
    new THREE.MeshBasicMaterial({ color: skinVfx ? skinVfx.secondary : ascended ? 0xffe27a : 0x2ce8c2, side: THREE.DoubleSide })
  );
  hpFill.position.set(0, 0.042, 0.01);
  hpFill.userData.noFlash = true;

  const durFill = new THREE.Mesh(
    new THREE.PlaneGeometry(0.88, 0.055),
    new THREE.MeshBasicMaterial({ color: skinVfx ? skinVfx.primary : ascended ? 0x52ffd8 : 0xb78cff, side: THREE.DoubleSide })
  );
  durFill.position.set(0, -0.062, 0.01);
  durFill.userData.noFlash = true;

  hpBg.add(hpFill, durFill);
  model.root.add(hpBg);

  return {
    ...model,
    hpBg,
    hpFill,
    durFill,
  };
}

/**
 * Builds Hefaestion's autonomous 3D Celestial Turret ("Torreta Celestial"):
 * - Sturdy 3-legged bronze/gold tripod pedestal + glowing allied foot ring & Overcharge pulse ring
 * - Independently rotating `headGroup` facing +Z with twin recoiling barrels & glowing targeting optic
 * - Lv.4+ adds a top-mounted Brass Mini-Rocket Pod; Ascended adds Golden Plasma Rails & spinning Gear Halo
 * - Overhead mini HP bar + remaining lifetime bar
 */
export function createCelestialTurretModel(upgraded = false, ascended = false) {
  const root = new THREE.Group();
  const bodyGroup = new THREE.Group();
  root.add(bodyGroup);

  const copper = ascended ? 0xe09638 : 0xd97a2b;
  const iron = 0x3b4858;
  const brass = ascended ? 0xffe27a : 0xf4c44e;
  const cyan = 0x45e8ff;
  const rocketRed = 0xff5a2c;

  // Allied foot shadow ring (distinct copper-cyan or radiant Olympic gold when Ascended)
  const footRing = new THREE.Mesh(
    new THREE.PlaneGeometry(1.75, 1.75),
    new THREE.MeshBasicMaterial({
      map: getFootRingTexture(ascended ? '#ffe27a' : '#45e8ff', '#1b2633'),
      transparent: true,
      opacity: 0.9,
      depthWrite: false,
    })
  );
  footRing.rotation.x = -Math.PI / 2;
  footRing.position.y = 0.03;
  footRing.userData.noFlash = true;
  root.add(footRing);

  // Overcharge ring (lights up bright electric cyan-gold when Hefaestion repairs/supercharges the turret!)
  const overchargeRing = new THREE.Mesh(
    new THREE.RingGeometry(0.76, 0.94, 24),
    new THREE.MeshBasicMaterial({
      color: 0x45e8ff,
      transparent: true,
      opacity: 0.88,
      side: THREE.DoubleSide,
      depthWrite: false,
    })
  );
  overchargeRing.rotation.x = -Math.PI / 2;
  overchargeRing.position.y = 0.06;
  overchargeRing.visible = false;
  overchargeRing.userData.noFlash = true;
  root.add(overchargeRing);

  // Sturdy 3-legged tripod pedestal + central hydraulic column
  const baseParts = [
    { g: PRIM.cyl(8, 0.42, 0.50), c: iron, p: [0, 0.20, 0], s: [0.82, 0.24, 0.82] },
    { g: PRIM.cyl(8, 0.26, 0.32), c: brass, p: [0, 0.56, 0], s: [0.56, 0.62, 0.56] },
    { g: PRIM.torus(10, 0.14), c: ascended ? 0xffe27a : copper, p: [0, 0.86, 0], r: [Math.PI / 2, 0, 0], s: [0.52, 0.52, 0.34] },
  ];
  for (let i = 0; i < 3; i++) {
    const a = (i / 3) * Math.PI * 2 + Math.PI / 6;
    const lx = Math.cos(a) * 0.48;
    const lz = Math.sin(a) * 0.48;
    baseParts.push(
      { g: PRIM.box(), c: iron, p: [lx * 0.8, 0.30, lz * 0.8], r: [0, -a, 0], s: [0.62, 0.16, 0.20] },
      { g: PRIM.box(), c: brass, p: [lx * 1.15, 0.12, lz * 1.15], r: [0, -a, 0], s: [0.28, 0.22, 0.28] }
    );
  }
  const tripod = buildPartMesh(baseParts, 0.04, ascended, 0xffe27a, ascended ? 0.14 : 0);
  bodyGroup.add(tripod);

  // Independently rotating Turret Head (points along +Z!)
  const headGroup = new THREE.Group();
  headGroup.position.set(0, 1.06, 0);
  bodyGroup.add(headGroup);

  const headParts = [
    // Armored turret housing & cheek plates
    { g: PRIM.box(), c: copper, p: [0, 0.08, -0.04], s: [0.74, 0.46, 0.78] },
    { g: PRIM.box(), c: brass, p: [0, 0.30, -0.06], s: [0.64, 0.12, 0.68] },
    { g: PRIM.box(), c: iron, p: [-0.40, 0.08, -0.02], s: [0.14, 0.36, 0.62] },
    { g: PRIM.box(), c: iron, p: [0.40, 0.08, -0.02], s: [0.14, 0.36, 0.62] },
    // Glowing front targeting optic eye
    { g: PRIM.cyl(8), c: DARK_NAVY_HEX, p: [0, 0.14, 0.36], r: [Math.PI / 2, 0, 0], s: [0.28, 0.12, 0.28] },
    { g: PRIM.ico0(), c: ascended ? 0xffe57f : cyan, p: [0, 0.14, 0.41], s: [0.22, 0.22, 0.16] },
    // Rear glowing power core cylinder
    { g: PRIM.cyl(8), c: cyan, p: [0, 0.10, -0.46], s: [0.24, 0.36, 0.24] },
  ];

  if (upgraded || ascended) {
    // Lv.4+ Top-mounted Brass Mini-Rocket Pod with twin warhead tips!
    headParts.push(
      { g: PRIM.box(), c: iron, p: [0, 0.48, -0.08], s: [0.54, 0.26, 0.46] },
      { g: PRIM.box(), c: brass, p: [0, 0.61, -0.08], s: [0.58, 0.08, 0.48] },
      { g: PRIM.cyl(6), c: rocketRed, p: [-0.14, 0.48, 0.18], r: [Math.PI / 2, 0, 0], s: [0.14, 0.20, 0.14] },
      { g: PRIM.cyl(6), c: rocketRed, p: [0.14, 0.48, 0.18], r: [Math.PI / 2, 0, 0], s: [0.14, 0.20, 0.14] }
    );
  }

  const headMesh = buildPartMesh(headParts, 0.04, true, ascended ? 0xffe57f : cyan, ascended ? 0.18 : 0.10);
  headGroup.add(headMesh);

  // Twin Recoiling Cannon Barrels (animated backward on each shot!)
  const barrelGroup = new THREE.Group();
  const barrelParts = [
    { g: PRIM.cyl(8), c: iron, p: [-0.24, 0.02, 0.62], r: [Math.PI / 2, 0, 0], s: [0.14, 0.68, 0.14] },
    { g: PRIM.cyl(8), c: iron, p: [0.24, 0.02, 0.62], r: [Math.PI / 2, 0, 0], s: [0.14, 0.68, 0.14] },
    { g: PRIM.cyl(8), c: brass, p: [-0.24, 0.02, 0.90], r: [Math.PI / 2, 0, 0], s: [0.18, 0.16, 0.18] },
    { g: PRIM.cyl(8), c: brass, p: [0.24, 0.02, 0.90], r: [Math.PI / 2, 0, 0], s: [0.18, 0.16, 0.18] },
  ];
  if (ascended) {
    // Gilded plasma accelerator rails flanking the twin cannons!
    barrelParts.push(
      { g: PRIM.box(), c: 0xffe27a, p: [-0.36, 0.02, 0.64], s: [0.06, 0.12, 0.68] },
      { g: PRIM.box(), c: 0xffe27a, p: [0.36, 0.02, 0.64], s: [0.06, 0.12, 0.68] },
      { g: PRIM.octa(), c: cyan, p: [0, 0.02, 0.84], s: [0.16, 0.16, 0.24] }
    );
  }
  barrelGroup.add(buildPartMesh(barrelParts, 0.032, ascended, 0x45e8ff, ascended ? 0.24 : 0));
  headGroup.add(barrelGroup);

  // Ascended spinning Golden Gear Halo behind turret head!
  let gearHalo = null;
  if (ascended) {
    gearHalo = new THREE.Group();
    gearHalo.position.set(0, 0.22, -0.58);
    const haloParts = [{ g: PRIM.torus(10, 0.10), c: 0xffe27a, s: [0.86, 0.86, 0.86] }];
    for (let t = 0; t < 6; t++) {
      const a = (t / 6) * Math.PI * 2;
      haloParts.push({
        g: PRIM.box(),
        c: t % 2 === 0 ? 0xffe27a : 0x45e8ff,
        p: [Math.cos(a) * 0.48, Math.sin(a) * 0.48, 0],
        r: [0, 0, a],
        s: [0.14, 0.10, 0.10],
      });
    }
    gearHalo.add(buildPartMesh(haloParts, 0.028, false, 0xffe27a, 0.28));
    headGroup.add(gearHalo);
  }

  // Compact overhead HP bar + slim Duration bar
  const hpBg = new THREE.Mesh(
    new THREE.PlaneGeometry(1.04, 0.24),
    new THREE.MeshBasicMaterial({ color: INK_HEX, side: THREE.DoubleSide })
  );
  hpBg.position.set(0, upgraded || ascended ? 2.18 : 1.95, 0);
  hpBg.userData.noFlash = true;

  const hpFill = new THREE.Mesh(
    new THREE.PlaneGeometry(0.94, 0.105),
    new THREE.MeshBasicMaterial({ color: ascended ? 0xffe27a : 0x45e8ff, side: THREE.DoubleSide })
  );
  hpFill.position.set(0, 0.042, 0.01);
  hpFill.userData.noFlash = true;

  const durFill = new THREE.Mesh(
    new THREE.PlaneGeometry(0.94, 0.055),
    new THREE.MeshBasicMaterial({ color: 0xf4a236, side: THREE.DoubleSide })
  );
  durFill.position.set(0, -0.062, 0.01);
  durFill.userData.noFlash = true;

  hpBg.add(hpFill, durFill);
  root.add(hpBg);

  return {
    root,
    bodyGroup,
    headGroup,
    barrelGroup,
    gearHalo,
    footRing,
    overchargeRing,
    hpBg,
    hpFill,
    durFill,
  };
}

// ==================== CHUNKY LOW-POLY ENEMIES ====================

/**
 * Builds chunky stylized low-poly enemies (melee, archer, elite) with crisp silhouette,
 * dark navy visor + bright eyes, tinted ground ring, telegraph ring, and slim outlined HP bar.
 */
function buildEmbeddedRuneCore(element, overcharged = false) {
  const isPrismatic = element === 'prismatic';
  const pal =
    element === 'ice'
      ? { core: 0x7ef5ff, ring: 0xd9fbff }
      : element === 'poison'
      ? { core: 0x56f07a, ring: 0xc77dff }
      : element === 'thunder'
      ? { core: 0x38d9ff, ring: 0xffe57f }
      : isPrismatic
      ? { core: 0x3ef0be, ring: 0xffd15c }
      : { core: 0xff5400, ring: 0xffe066 };

  const grp = new THREE.Group();
  const sMult = overcharged ? 1.18 : 1.0;

  let crystal;
  if (isPrismatic) {
    const crystalMat = new THREE.MeshBasicMaterial({ color: pal.core });
    crystal = addOutline(
      new THREE.Mesh(new THREE.OctahedronGeometry(0.32 * sMult, 0), crystalMat),
      0.032,
      INK_HEX
    );
    grp.userData.crystalMat = crystalMat;
    grp.userData.prismatic = true;
  } else {
    const crystalParts =
      element === 'ice'
        ? [
            { g: PRIM.octa(), c: pal.core, p: [0, 0, 0], s: [0.34 * sMult, 0.50 * sMult, 0.34 * sMult] },
            { g: PRIM.cone(4), c: pal.ring, p: [0, 0.24 * sMult, 0], s: [0.18 * sMult, 0.28 * sMult, 0.18 * sMult] },
          ]
        : element === 'poison'
        ? [
            { g: PRIM.dodeca(), c: pal.core, p: [0, 0, 0], s: [0.36 * sMult, 0.36 * sMult, 0.36 * sMult] },
            { g: PRIM.ico1(), c: pal.ring, p: [0.16 * sMult, 0.14 * sMult, 0], s: [0.16 * sMult, 0.16 * sMult, 0.16 * sMult] },
          ]
        : element === 'thunder'
        ? [
            { g: PRIM.octa(), c: pal.core, p: [0, 0, 0], s: [0.30 * sMult, 0.54 * sMult, 0.30 * sMult] },
            { g: PRIM.box(), c: pal.ring, p: [0, 0, 0], r: [0, 0, Math.PI / 4], s: [0.14 * sMult, 0.48 * sMult, 0.14 * sMult] },
          ]
        : [
            { g: PRIM.octa(), c: pal.core, p: [0, 0, 0], s: [0.36 * sMult, 0.48 * sMult, 0.36 * sMult] },
            { g: PRIM.cone(5), c: pal.ring, p: [0, 0.22 * sMult, 0], s: [0.22 * sMult, 0.32 * sMult, 0.22 * sMult] },
          ];
    crystal = buildPartMesh(crystalParts, 0.032, true, pal.core, overcharged ? 0.62 : 0.45);
  }

  const ringMat = new THREE.MeshBasicMaterial({ color: pal.ring });
  const ring = addOutline(
    new THREE.Mesh(new THREE.TorusGeometry(overcharged ? 0.40 : 0.36, 0.048, 5, 10), ringMat),
    0.022,
    INK_HEX
  );
  ring.rotation.x = Math.PI / 3;
  grp.add(crystal, ring);
  grp.userData.ring = ring;
  grp.userData.ringMat = ringMat;

  // Overcharged Elite Rune-Bearers feature a second perpendicular golden halo ring!
  if (overcharged) {
    const ring2Mat = new THREE.MeshBasicMaterial({ color: 0xffd15c });
    const ring2 = addOutline(new THREE.Mesh(new THREE.TorusGeometry(0.49, 0.044, 5, 12), ring2Mat), 0.022, INK_HEX);
    ring2.rotation.set(Math.PI / 2, Math.PI / 4, 0);
    grp.add(ring2);
    grp.userData.ring2 = ring2;
    grp.userData.overcharged = true;
  }

  return grp;
}

export function createEnemyModel(enemyDef) {
  const root = new THREE.Group();
  const scale = enemyDef.scale || 1.0;

  // Flat sticker enemy ground disc (warm coral-red ring with dark ink rim — shared GPU material!)
  const shadow = new THREE.Mesh(
    cachedGeometry('enemy_foot_disc', () => new THREE.PlaneGeometry(1.26, 1.26)),
    getSharedEnemyFootMat()
  );
  shadow.scale.setScalar(scale);
  shadow.rotation.x = -Math.PI / 2;
  shadow.position.y = 0.032;
  shadow.userData.noFlash = true;
  root.add(shadow);

  const body = new THREE.Group();
  body.scale.setScalar(scale);
  root.add(body);

  const pri = enemyDef.color;
  const acc = enemyDef.accent;
  const theme = enemyDef.theme || 'classic';
  const isArcher = enemyDef.category === 'archer' || enemyDef.behavior === 'archer';
  const isThrower = enemyDef.category === 'thrower' || enemyDef.behavior === 'thrower';
  const isLeaper = enemyDef.category === 'leaper' || enemyDef.behavior === 'leaper';
  let runeCoreGroup = null;
  let heldOrb = null;

  if (theme === 'bloom') {
    const kind = enemyDef.bloomKind || (isArcher ? 'crystal' : isThrower ? 'shroom' : isLeaper ? 'golem' : 'knight');
    const isEl = Boolean(enemyDef.isElite);
    const goldHex = 0xf5c85b;

    if (kind === 'crystal') {
      // CRISTAL ERRANTE: Floating violet geometric crystal body, luminous eyes & orbiting prism ring!
      const crystalParts = [
        { g: PRIM.octa(), c: pri, p: [0, 1.08, 0], s: [0.88, 1.32, 0.82] },
        { g: PRIM.octa(), c: 0xb794f4, p: [0, 1.08, 0.08], s: [0.62, 0.92, 0.62] },
        { g: PRIM.cone(4), c: acc, p: [-0.48, 1.18, -0.08], r: [0, 0, 0.55], s: [0.24, 0.56, 0.24] },
        { g: PRIM.cone(4), c: acc, p: [0.48, 1.18, -0.08], r: [0, 0, -0.55], s: [0.24, 0.56, 0.24] },
        { g: PRIM.torus(8, 0.07), c: isEl ? goldHex : 0xff9ef7, p: [0, 0.98, 0], r: [Math.PI / 2 + 0.35, 0.2, 0], s: [1.18, 1.18, 1.18] },
      ];
      if (isEl) {
        crystalParts.push({ g: PRIM.octa(), c: goldHex, p: [0, 1.88, 0], s: [0.34, 0.42, 0.34] });
      }
      body.add(buildPartMesh(crystalParts, 0.04, true, 0xc084fc, isEl ? 0.36 : 0.24));
      const visor = buildVisorGroup(1.08, 0.34, 0.48, 0.24, 0.82);
      body.add(visor);
    } else if (kind === 'shroom') {
      // HONGUITO VENENOSO: Small pale stem body, fuchsia cap with bright yellow spots & toxic spore orb!
      const shroomParts = [
        { g: PRIM.box(), c: 0xd9c2b2, p: [-0.16, 0.14, 0.02], s: [0.20, 0.24, 0.24] },
        { g: PRIM.box(), c: 0xd9c2b2, p: [0.16, 0.14, 0.02], s: [0.20, 0.24, 0.24] },
        { g: PRIM.cyl(8, 0.30, 0.38), c: 0xf7e4d4, p: [0, 0.52, 0], s: [0.88, 0.58, 0.84] },
        // Fuchsia mushroom cap (#C83E83) with bright yellow spots (#F5C85B)!
        { g: PRIM.cyl(10, 0.42, 0.68), c: pri, p: [0, 1.02, 0], s: [1.34, 0.46, 1.30] },
        { g: PRIM.ico1(), c: pri, p: [0, 1.24, 0], s: [1.12, 0.52, 1.08] },
        { g: PRIM.ico0(), c: acc, p: [0, 1.44, 0.28], s: [0.26, 0.16, 0.24] },
        { g: PRIM.ico0(), c: acc, p: [-0.44, 1.18, 0.26], s: [0.24, 0.18, 0.24] },
        { g: PRIM.ico0(), c: acc, p: [0.44, 1.18, 0.22], s: [0.24, 0.18, 0.24] },
        { g: PRIM.ico0(), c: acc, p: [-0.36, 1.24, -0.34], s: [0.24, 0.18, 0.24] },
        { g: PRIM.ico0(), c: acc, p: [0.34, 1.22, -0.34], s: [0.22, 0.18, 0.22] },
        { g: PRIM.ico0(), c: 0x5ef07a, p: [0, 0.80, -0.34], s: [0.26, 0.22, 0.26] },
      ];
      if (isEl) {
        shroomParts.push({ g: PRIM.torus(8, 0.08), c: goldHex, p: [0, 1.54, 0], r: [Math.PI / 2, 0, 0], s: [0.68, 0.68, 0.68] });
      }
      body.add(buildPartMesh(shroomParts, 0.04, true, 0xc83e83, isEl ? 0.16 : 0.08));
      const visor = buildVisorGroup(0.58, 0.34, 0.46, 0.22, 0.78);
      heldOrb = new THREE.Group();
      heldOrb.position.set(0.46, 0.82, 0.28);
      heldOrb.add(
        buildPartMesh(
          [
            { g: PRIM.dodeca(), c: 0x5ef07a, s: [0.42, 0.42, 0.42] },
            { g: PRIM.ico0(), c: 0xc83e83, p: [0, 0.18, 0.10], s: [0.16, 0.16, 0.16] },
          ],
          0.028,
          true,
          0x5ef07a,
          0.42
        )
      );
      body.add(visor, heldOrb);
    } else if (kind === 'golem') {
      // GÓLEM CON PETALITOS: Square head protected by floral plates, wide rectangular torso, heavy arms, pink & violet armor!
      const golemParts = [
        // Heavy violet-stone boots
        { g: PRIM.box(), c: 0x5d4785, p: [-0.30, 0.18, 0], s: [0.36, 0.34, 0.44] },
        { g: PRIM.box(), c: 0x5d4785, p: [0.30, 0.18, 0], s: [0.36, 0.34, 0.44] },
        // Wide rectangular armored torso (pink #E77C9F + violet #8876B4)
        { g: PRIM.box(), c: pri, p: [0, 0.74, 0], s: [1.14, 0.82, 0.78] },
        { g: PRIM.box(), c: acc, p: [0, 0.76, 0.36], s: [0.78, 0.56, 0.16] },
        { g: PRIM.octa(), c: goldHex, p: [0, 0.78, 0.47], s: [0.24, 0.30, 0.14] },
        // Large heavy armored arms & colossal fists
        { g: PRIM.box(), c: acc, p: [-0.80, 0.88, 0.04], r: [0, 0, 0.14], s: [0.42, 0.54, 0.48] },
        { g: PRIM.box(), c: acc, p: [0.80, 0.88, 0.04], r: [0, 0, -0.14], s: [0.42, 0.54, 0.48] },
        { g: PRIM.box(), c: pri, p: [-0.88, 0.44, 0.14], s: [0.46, 0.48, 0.52] },
        { g: PRIM.box(), c: pri, p: [0.88, 0.44, 0.14], s: [0.46, 0.48, 0.52] },
        // Square armored head surrounded by geometric petal plates!
        { g: PRIM.box(), c: acc, p: [0, 1.44, 0.02], s: [0.76, 0.64, 0.72] },
        { g: PRIM.box(), c: 0xf2a6c1, p: [0, 1.82, 0.04], r: [0.25, 0, 0], s: [0.44, 0.24, 0.26] },
        { g: PRIM.box(), c: 0xd92e68, p: [-0.46, 1.56, 0.06], r: [0, 0, 0.42], s: [0.28, 0.46, 0.28] },
        { g: PRIM.box(), c: 0xd92e68, p: [0.46, 1.56, 0.06], r: [0, 0, -0.42], s: [0.28, 0.46, 0.28] },
        { g: PRIM.box(), c: 0xf2a6c1, p: [-0.30, 1.80, -0.10], r: [-0.2, 0, 0.35], s: [0.34, 0.26, 0.24] },
        { g: PRIM.box(), c: 0xf2a6c1, p: [0.30, 1.80, -0.10], r: [-0.2, 0, -0.35], s: [0.34, 0.26, 0.24] },
        { g: PRIM.box(), c: 0x638c62, p: [-0.56, 1.24, 0.04], r: [0, 0, 0.7], s: [0.26, 0.16, 0.24] },
        { g: PRIM.box(), c: 0x638c62, p: [0.56, 1.24, 0.04], r: [0, 0, -0.7], s: [0.26, 0.16, 0.24] },
      ];
      if (isEl) {
        golemParts.push({ g: PRIM.octa(), c: goldHex, p: [0, 2.04, 0.06], s: [0.30, 0.34, 0.26] });
      }
      body.add(buildPartMesh(golemParts, 0.044, true, 0xe77c9f, isEl ? 0.18 : 0.08));
      const visor = buildVisorGroup(1.42, 0.36, 0.56, 0.26, 0.90);
      body.add(visor);
    } else {
      // GUARDIÁN MARCHITO ("Lo mismo de arriba pero diferente"): Cubic helmet + withered flower, wine-red rectangular armor, spiked square pauldrons & geometric leaf-shaped sword!
      const knightParts = [
        // Armored wine-red legs
        { g: PRIM.box(), c: 0x451633, p: [-0.22, 0.18, 0], s: [0.28, 0.34, 0.36] },
        { g: PRIM.box(), c: 0x451633, p: [0.22, 0.18, 0], s: [0.28, 0.34, 0.36] },
        // Rectangular wine-red armor torso (#762B55)
        { g: PRIM.box(), c: pri, p: [0, 0.72, 0], s: [0.92, 0.78, 0.64] },
        { g: PRIM.box(), c: goldHex, p: [0, 0.54, 0.04], s: [0.96, 0.12, 0.68] },
        { g: PRIM.octa(), c: 0xc83e83, p: [0, 0.82, 0.35], s: [0.22, 0.28, 0.12] },
        // Square pauldrons with prominent spikes!
        { g: PRIM.box(), c: pri, p: [-0.64, 0.94, 0], s: [0.40, 0.34, 0.48] },
        { g: PRIM.box(), c: pri, p: [0.64, 0.94, 0], s: [0.40, 0.34, 0.48] },
        { g: PRIM.cone(4), c: goldHex, p: [-0.74, 1.22, 0], r: [0, 0, 0.35], s: [0.16, 0.32, 0.16] },
        { g: PRIM.cone(4), c: goldHex, p: [0.74, 1.22, 0], r: [0, 0, -0.35], s: [0.16, 0.32, 0.16] },
        { g: PRIM.cone(4), c: 0xd92e68, p: [-0.88, 0.98, 0], r: [0, 0, Math.PI / 2], s: [0.14, 0.26, 0.14] },
        { g: PRIM.cone(4), c: 0xd92e68, p: [0.88, 0.98, 0], r: [0, 0, -Math.PI / 2], s: [0.14, 0.26, 0.14] },
        // Cubic helmet with a drooping withered flower atop it!
        { g: PRIM.box(), c: pri, p: [0, 1.44, 0], s: [0.80, 0.72, 0.78] },
        { g: PRIM.box(), c: 0x451633, p: [0, 1.76, 0], s: [0.84, 0.10, 0.82] },
        // Withered flower stem & drooping dusky petals
        { g: PRIM.cyl(5), c: 0x506239, p: [0.06, 1.96, 0.04], r: [0.22, 0, -0.38], s: [0.08, 0.36, 0.08] },
        { g: PRIM.cone(5), c: 0x9e325c, p: [0.20, 2.02, 0.12], r: [0.85, 0, -0.65], s: [0.34, 0.32, 0.34] },
        { g: PRIM.octa(), c: 0xdd8e55, p: [0.24, 1.98, 0.18], s: [0.14, 0.14, 0.14] },
        // Geometric leaf-shaped blade held in right hand!
        { g: PRIM.box(), c: goldHex, p: [0.64, 0.64, 0.28], s: [0.16, 0.16, 0.28] },
        { g: PRIM.box(), c: goldHex, p: [0.64, 0.64, 0.44], s: [0.36, 0.12, 0.10] },
        { g: PRIM.octa(), c: isEl ? 0xff5a7a : 0x638c62, p: [0.64, 0.64, 0.96], s: [0.34, 0.14, 1.04] },
        { g: PRIM.box(), c: goldHex, p: [0.64, 0.66, 0.92], s: [0.06, 0.16, 0.86] },
      ];
      body.add(buildPartMesh(knightParts, 0.044, true, 0xc83e83, isEl ? 0.22 : 0.10));
      const visor = buildVisorGroup(1.42, 0.38, 0.56, 0.26, 0.90);
      body.add(visor);
    }
  } else if (isThrower) {
    // Stocky mortar / grenadier silhouette + raised glowing thrown projectile (`heldOrb`)
    const feet = buildPartMesh(
      theme === 'cyber'
        ? [
            { g: PRIM.cyl(6), c: 0x222940, p: [0, 0.16, 0], s: [0.68, 0.18, 0.68] },
            { g: PRIM.cyl(6), c: acc, p: [0, 0.06, 0], s: [0.46, 0.10, 0.46] },
          ]
        : [
            { g: PRIM.box(), c: DARK_NAVY_HEX, p: [-0.22, 0.14, 0.02], s: [0.28, 0.24, 0.36] },
            { g: PRIM.box(), c: DARK_NAVY_HEX, p: [0.22, 0.14, 0.02], s: [0.28, 0.24, 0.36] },
          ],
      0.038
    );
    body.add(feet);

    if (enemyDef.id.startsWith('olympus_')) {
      const torso = buildPartMesh(
        [
          { g: PRIM.cyl(7, 0.42, 0.50), c: pri, p: [0, 0.56, 0], s: [0.84, 0.58, 0.72] },
          { g: PRIM.box(), c: acc, p: [0, 0.40, 0], s: [0.86, 0.14, 0.72] },
          // Amphora pack on back
          { g: PRIM.cyl(7, 0.24, 0.34), c: 0xc4602d, p: [0, 0.72, -0.40], s: [0.56, 0.54, 0.56] },
          { g: PRIM.cyl(6), c: acc, p: [0, 1.02, -0.40], s: [0.26, 0.16, 0.26] },
        ],
        0.042
      );
      const head = buildPartMesh(
        [
          { g: PRIM.ico1(), c: pri, p: [0, 1.16, 0], s: [0.90, 0.84, 0.86] },
          { g: PRIM.torus(8, 0.14), c: acc, p: [0, 1.46, 0], r: [Math.PI / 2, 0, 0], s: [0.68, 0.68, 0.68] },
        ],
        0.042
      );
      const visor = buildVisorGroup(1.13, 0.38, 0.54, 0.26, 0.85);
      heldOrb = new THREE.Group();
      heldOrb.position.set(0.52, 1.06, 0.28);
      const jar = buildPartMesh(
        [
          { g: PRIM.cyl(7, 0.22, 0.32), c: 0xff6b2b, p: [0, 0, 0], s: [0.46, 0.48, 0.46] },
          { g: PRIM.octa(), c: 0xffe066, p: [0, 0.28, 0], s: [0.24, 0.26, 0.24] },
        ],
        0.032,
        true,
        0xff7b29,
        0.38
      );
      heldOrb.add(jar);
      body.add(torso, head, visor, heldOrb);
    } else if (enemyDef.id.startsWith('boreas_')) {
      const torso = buildPartMesh(
        [
          { g: PRIM.box(), c: pri, p: [0, 0.58, 0], s: [0.88, 0.60, 0.70] },
          { g: PRIM.box(), c: 0xeaf8ff, p: [0, 0.84, 0], s: [0.94, 0.16, 0.74] },
          // Ice hail mortar crate on back
          { g: PRIM.box(), c: 0x1d4f8a, p: [0, 0.74, -0.44], s: [0.62, 0.56, 0.44] },
          { g: PRIM.octa(), c: acc, p: [-0.14, 1.08, -0.44], s: [0.24, 0.28, 0.24] },
          { g: PRIM.octa(), c: 0xd9fbff, p: [0.16, 1.06, -0.42], s: [0.22, 0.26, 0.22] },
        ],
        0.042
      );
      const head = buildPartMesh(
        [
          { g: PRIM.ico1(), c: pri, p: [0, 1.18, 0], s: [0.92, 0.84, 0.88] },
          { g: PRIM.box(), c: 0xeaf8ff, p: [0, 1.54, 0], s: [0.74, 0.18, 0.68] },
        ],
        0.042
      );
      const visor = buildVisorGroup(1.14, 0.39, 0.56, 0.26, 0.86);
      heldOrb = new THREE.Group();
      heldOrb.position.set(0.54, 1.06, 0.30);
      const hail = buildPartMesh(
        [
          { g: PRIM.octa(), c: 0x7ef5ff, p: [0, 0, 0], s: [0.48, 0.50, 0.48] },
          { g: PRIM.cone(4), c: 0xe6fbff, p: [0, 0.26, 0], s: [0.24, 0.26, 0.24] },
        ],
        0.032,
        true,
        0x7ef5ff,
        0.35
      );
      heldOrb.add(hail);
      body.add(torso, head, visor, heldOrb);
    } else if (enemyDef.id.startsWith('spore_')) {
      // Wide Mushroom Mortar Cap with glowing toxic mortar crater!
      const torso = buildPartMesh(
        [
          { g: PRIM.cyl(7, 0.38, 0.48), c: 0xd9d2b8, p: [0, 0.56, 0], s: [0.76, 0.64, 0.72] },
          { g: PRIM.dodeca(), c: pri, p: [0, 0.74, -0.36], s: [0.54, 0.46, 0.46] },
        ],
        0.042
      );
      const cap = buildPartMesh(
        [
          { g: PRIM.cyl(8, 0.62, 0.78), c: pri, p: [0, 1.24, 0], s: [1.18, 0.46, 1.18] },
          { g: PRIM.cyl(7, 0.42, 0.36), c: acc, p: [0, 1.50, 0], s: [0.68, 0.16, 0.68] },
          { g: PRIM.ico1(), c: acc, p: [-0.46, 1.30, 0.34], s: [0.20, 0.16, 0.20] },
          { g: PRIM.ico1(), c: 0xc77dff, p: [0.46, 1.28, -0.26], s: [0.22, 0.16, 0.22] },
        ],
        0.044
      );
      const visor = buildVisorGroup(0.84, 0.38, 0.54, 0.24, 0.85);
      heldOrb = new THREE.Group();
      heldOrb.position.set(0.0, enemyDef.isElite ? 1.92 : 1.72, 0.12);
      const bulb = buildPartMesh(
        [
          { g: PRIM.dodeca(), c: 0x56f07a, p: [0, 0, 0], s: [0.44, 0.44, 0.44] },
          { g: PRIM.ico1(), c: 0xc77dff, p: [0.16, 0.14, 0.10], s: [0.18, 0.18, 0.18] },
        ],
        0.032,
        true,
        0x56f07a,
        0.42
      );
      heldOrb.add(bulb);
      body.add(torso, cap, visor, heldOrb);
    } else if (enemyDef.id.startsWith('necro_')) {
      const bone = 0xe8e1cf;
      const torso = buildPartMesh(
        [
          { g: PRIM.cyl(7, 0.38, 0.56), c: pri, p: [0, 0.56, 0], s: [0.84, 0.64, 0.72] },
          { g: PRIM.box(), c: bone, p: [-0.48, 0.82, 0], r: [0, 0, 0.25], s: [0.28, 0.22, 0.42] },
          { g: PRIM.box(), c: bone, p: [0.48, 0.82, 0], r: [0, 0, -0.25], s: [0.28, 0.22, 0.42] },
          // Cage of skulls on back
          { g: PRIM.box(), c: 0x262938, p: [0, 0.78, -0.44], s: [0.56, 0.52, 0.40] },
          { g: PRIM.ico1(), c: bone, p: [0, 1.06, -0.44], s: [0.34, 0.30, 0.32] },
        ],
        0.042
      );
      const head = buildPartMesh(
        [
          { g: PRIM.ico1(), c: pri, p: [0, 1.18, 0], s: [0.92, 0.86, 0.88] },
          { g: PRIM.cone(5), c: pri, p: [0, 1.66, -0.08], r: [-0.30, 0, 0], s: [0.76, 0.58, 0.76] },
        ],
        0.044
      );
      const visor = buildVisorGroup(1.14, 0.38, 0.54, 0.26, 0.85);
      heldOrb = new THREE.Group();
      heldOrb.position.set(0.54, 1.08, 0.30);
      const skull = buildPartMesh(
        [
          { g: PRIM.ico1(), c: bone, p: [0, 0.04, 0], s: [0.42, 0.40, 0.42] },
          { g: PRIM.box(), c: bone, p: [0, -0.14, 0.12], s: [0.24, 0.14, 0.20] },
          { g: PRIM.cone(4), c: acc, p: [0, 0.30, 0], s: [0.24, 0.28, 0.24] },
        ],
        0.032,
        true,
        acc,
        0.38
      );
      heldOrb.add(skull);
      body.add(torso, head, visor, heldOrb);
    } else if (enemyDef.id.startsWith('forge_')) {
      const torso = buildPartMesh(
        [
          { g: PRIM.box(), c: pri, p: [0, 0.60, 0], s: [0.92, 0.64, 0.74] },
          { g: PRIM.box(), c: 0x2b2d42, p: [0, 0.42, 0], s: [0.94, 0.18, 0.76] },
          // Molten furnace cauldron on back
          { g: PRIM.cyl(7, 0.34, 0.42), c: 0x2b2d42, p: [0, 0.86, -0.44], s: [0.68, 0.62, 0.62] },
          { g: PRIM.cyl(7, 0.26, 0.26), c: 0xff5400, p: [0, 1.18, -0.44], s: [0.54, 0.14, 0.54] },
        ],
        0.042
      );
      const head = buildPartMesh(
        [
          { g: PRIM.box(), c: 0x2b2d42, p: [0, 1.20, 0], s: [0.88, 0.76, 0.84] },
          { g: PRIM.cyl(5), c: 0x2b2d42, p: [-0.30, 1.66, -0.04], s: [0.16, 0.34, 0.16] },
          { g: PRIM.cyl(5), c: 0x2b2d42, p: [0.30, 1.66, -0.04], s: [0.16, 0.34, 0.16] },
        ],
        0.044
      );
      const visor = buildVisorGroup(1.18, 0.41, 0.62, 0.26, 0.86);
      heldOrb = new THREE.Group();
      heldOrb.position.set(0.56, 1.10, 0.32);
      const magma = buildPartMesh(
        [
          { g: PRIM.dodeca(), c: 0xff5400, p: [0, 0, 0], s: [0.48, 0.48, 0.48] },
          { g: PRIM.octa(), c: 0xffe066, p: [0, 0.14, 0.12], s: [0.24, 0.24, 0.24] },
        ],
        0.032,
        true,
        0xff5400,
        0.45
      );
      heldOrb.add(magma);
      body.add(torso, head, visor, heldOrb);
    } else if (enemyDef.id.startsWith('crucible_')) {
      // Mortero Rúnico / Artillero del Crisol: obsidian-jade alchemical cauldron thrower with floating prismatic mortar flask!
      const brass = 0xe8b648;
      const torso = buildPartMesh(
        [
          { g: PRIM.cyl(8, 0.44, 0.52), c: pri, p: [0, 0.58, 0], s: [0.90, 0.60, 0.78] },
          { g: PRIM.box(), c: brass, p: [0, 0.40, 0], s: [0.92, 0.14, 0.78] },
          { g: PRIM.cyl(8, 0.34, 0.42), c: 0x1b3338, p: [0, 0.76, -0.44], s: [0.64, 0.62, 0.58] },
          { g: PRIM.torus(8, 0.12), c: brass, p: [0, 1.04, -0.44], r: [Math.PI / 2, 0, 0], s: [0.46, 0.46, 0.46] },
          { g: PRIM.octa(), c: 0x3ef0be, p: [0, 1.18, -0.44], s: [0.26, 0.28, 0.26] },
        ],
        0.042
      );
      const head = buildPartMesh(
        [
          { g: PRIM.ico1(), c: pri, p: [0, 1.18, 0], s: [0.90, 0.80, 0.86] },
          { g: PRIM.cone(6), c: 0x1f4d48, p: [0, 1.56, 0], s: [1.10, 0.46, 1.04] },
          { g: PRIM.torus(8, 0.10), c: brass, p: [0, 1.44, 0], r: [Math.PI / 2, 0, 0], s: [0.66, 0.66, 0.66] },
        ],
        0.042
      );
      const visor = buildVisorGroup(1.14, 0.39, 0.56, 0.25, 0.85);
      heldOrb = new THREE.Group();
      heldOrb.position.set(0.56, 1.08, 0.28);
      const vial = buildPartMesh(
        [
          { g: PRIM.octa(), c: 0x3ef0be, p: [0, 0, 0], s: [0.46, 0.48, 0.46] },
          { g: PRIM.torus(8, 0.12), c: brass, p: [0, 0, 0], r: [Math.PI / 3, 0, 0], s: [0.46, 0.46, 0.46] },
        ],
        0.032,
        true,
        0x3ef0be,
        0.42
      );
      heldOrb.add(vial);
      body.add(torso, head, visor, heldOrb);
    } else if (enemyDef.id.startsWith('desert_')) {
      // Lanzador de Urnas / Catapulta de Arena: pharaonic linen-gold wrap, sandstone back urn & blazing oil urn heldOrb!
      const gold = 0xf2c14e;
      const lapis = 0x2889b0;
      const torso = buildPartMesh(
        [
          { g: PRIM.cyl(7, 0.42, 0.52), c: pri, p: [0, 0.56, 0], s: [0.84, 0.60, 0.72] },
          { g: PRIM.box(), c: gold, p: [0, 0.80, 0], s: [0.90, 0.14, 0.74] },
          { g: PRIM.box(), c: lapis, p: [0, 0.42, 0], s: [0.86, 0.14, 0.72] },
          // Painted desert urn strapped to back
          { g: PRIM.cyl(7, 0.24, 0.36), c: 0xd99b43, p: [0, 0.74, -0.42], s: [0.58, 0.58, 0.58] },
          { g: PRIM.torus(8, 0.12), c: lapis, p: [0, 0.78, -0.42], r: [Math.PI / 2, 0, 0], s: [0.46, 0.46, 0.46] },
        ],
        0.042
      );
      const head = buildPartMesh(
        [
          { g: PRIM.ico1(), c: 0xe8c479, p: [0, 1.16, 0], s: [0.88, 0.82, 0.86] },
          // Striped pharaonic nemes headcloth wings
          { g: PRIM.box(), c: lapis, p: [-0.46, 1.06, -0.06], r: [0, 0, 0.26], s: [0.22, 0.62, 0.46] },
          { g: PRIM.box(), c: lapis, p: [0.46, 1.06, -0.06], r: [0, 0, -0.26], s: [0.22, 0.62, 0.46] },
          { g: PRIM.box(), c: gold, p: [0, 1.50, 0.04], s: [0.76, 0.18, 0.68] },
        ],
        0.042
      );
      const visor = buildVisorGroup(1.13, 0.39, 0.54, 0.25, 0.85);
      heldOrb = new THREE.Group();
      heldOrb.position.set(0.54, 1.08, 0.30);
      const oilUrn = buildPartMesh(
        [
          { g: PRIM.cyl(7, 0.22, 0.32), c: 0xff6b2b, p: [0, 0, 0], s: [0.46, 0.50, 0.46] },
          { g: PRIM.cone(5), c: 0xffe066, p: [0, 0.32, 0], s: [0.28, 0.32, 0.28] },
        ],
        0.032,
        true,
        0xff7b29,
        0.42
      );
      heldOrb.add(oilUrn);
      body.add(torso, head, visor, heldOrb);
    } else if (enemyDef.id.startsWith('atlantis_')) {
      // Mago de Medusas / Leviatán Mortero: coral-plated deep sea caster with floating glowing jellyfish heldOrb!
      const torso = buildPartMesh(
        [
          { g: PRIM.cyl(7, 0.40, 0.56), c: pri, p: [0, 0.56, 0], s: [0.84, 0.62, 0.72] },
          { g: PRIM.cone(4), c: 0x63f5d0, p: [-0.48, 0.86, 0], r: [0, 0, 0.48], s: [0.24, 0.44, 0.36] },
          { g: PRIM.cone(4), c: 0x63f5d0, p: [0.48, 0.86, 0], r: [0, 0, -0.48], s: [0.24, 0.44, 0.36] },
          // Coral backpack reef
          { g: PRIM.cone(5), c: 0xff6b8b, p: [-0.14, 0.92, -0.42], r: [-0.35, 0, 0.25], s: [0.24, 0.52, 0.24] },
          { g: PRIM.cone(5), c: 0xffb76b, p: [0.18, 0.88, -0.40], r: [-0.35, 0, -0.25], s: [0.22, 0.46, 0.22] },
        ],
        0.042
      );
      const head = buildPartMesh(
        [
          { g: PRIM.ico1(), c: pri, p: [0, 1.18, 0], s: [0.90, 0.84, 0.86] },
          { g: PRIM.cone(5), c: acc, p: [0, 1.62, -0.04], r: [-0.25, 0, 0], s: [0.56, 0.52, 0.68] },
        ],
        0.042
      );
      const visor = buildVisorGroup(1.14, 0.39, 0.54, 0.26, 0.85);
      heldOrb = new THREE.Group();
      heldOrb.position.set(0.54, 1.10, 0.30);
      const jelly = buildPartMesh(
        [
          { g: PRIM.ico1(), c: 0x63f5d0, p: [0, 0.08, 0], s: [0.48, 0.36, 0.48] },
          { g: PRIM.cyl(5), c: 0xff75a0, p: [-0.12, -0.18, 0], s: [0.08, 0.30, 0.08] },
          { g: PRIM.cyl(5), c: 0xff75a0, p: [0.12, -0.18, 0], s: [0.08, 0.30, 0.08] },
        ],
        0.032,
        true,
        0x63f5d0,
        0.44
      );
      heldOrb.add(jelly);
      body.add(torso, head, visor, heldOrb);
    } else if (enemyDef.id.startsWith('japan_')) {
      // Tengu Bombardero / Gran Tengu de Tormenta: crimson Tengu mask nose, feathered dark wings, golden yamabushi pillbox cap & ember bomb!
      const gold = 0xf2c14e;
      const torso = buildPartMesh(
        [
          { g: PRIM.cyl(7, 0.42, 0.52), c: 0xebe3d5, p: [0, 0.56, 0], s: [0.84, 0.60, 0.72] },
          { g: PRIM.box(), c: pri, p: [0, 0.64, 0.06], s: [0.86, 0.44, 0.66] },
          { g: PRIM.box(), c: gold, p: [0, 0.42, 0], s: [0.88, 0.14, 0.70] },
          // Sweeping dark raven-tengu wings on back!
          { g: PRIM.cone(4), c: 0x241926, p: [-0.56, 0.94, -0.34], r: [-0.55, 0, 0.68], s: [0.28, 0.92, 0.16] },
          { g: PRIM.cone(4), c: 0x241926, p: [0.56, 0.94, -0.34], r: [-0.55, 0, -0.68], s: [0.28, 0.92, 0.16] },
        ],
        0.042
      );
      const head = buildPartMesh(
        [
          { g: PRIM.ico1(), c: pri, p: [0, 1.18, 0], s: [0.88, 0.82, 0.86] },
          // Iconic long red Tengu mask nose + tiny tokin cap!
          { g: PRIM.cone(5), c: 0xd93644, p: [0, 1.08, 0.54], r: [Math.PI / 2, 0, 0], s: [0.22, 0.44, 0.22] },
          { g: PRIM.cyl(6), c: 0x241926, p: [0, 1.62, 0.08], s: [0.34, 0.24, 0.34] },
          { g: PRIM.torus(6, 0.12), c: gold, p: [0, 1.54, 0.08], r: [Math.PI / 2, 0, 0], s: [0.36, 0.36, 0.36] },
        ],
        0.042
      );
      const visor = buildVisorGroup(1.18, 0.39, 0.54, 0.24, 0.84);
      heldOrb = new THREE.Group();
      heldOrb.position.set(0.54, 1.08, 0.30);
      const powderBomb = buildPartMesh(
        [
          { g: PRIM.ico1(), c: 0x241926, p: [0, 0, 0], s: [0.46, 0.46, 0.46] },
          { g: PRIM.octa(), c: 0xff6b2b, p: [0, 0.28, 0], s: [0.26, 0.30, 0.26] },
        ],
        0.032,
        true,
        0xff5a36,
        0.44
      );
      heldOrb.add(powderBomb);
      body.add(torso, head, visor, heldOrb);
    } else {
      // cyber_thrower / cyber_elite_thrower: hovering armored mortar drone + twin plasma tubes
      const titanium = 0x525e85;
      const torso = buildPartMesh(
        [
          { g: PRIM.cyl(8, 0.48, 0.56), c: pri, p: [0, 0.62, 0], s: [0.96, 0.58, 0.90] },
          { g: PRIM.cyl(6), c: titanium, p: [-0.52, 0.86, -0.08], r: [0.35, 0, 0], s: [0.26, 0.56, 0.26] },
          { g: PRIM.cyl(6), c: titanium, p: [0.52, 0.86, -0.08], r: [0.35, 0, 0], s: [0.26, 0.56, 0.26] },
          { g: PRIM.box(), c: acc, p: [0, 0.62, 0.42], s: [0.48, 0.16, 0.10] },
        ],
        0.042
      );
      const head = buildPartMesh(
        [
          { g: PRIM.ico1(), c: titanium, p: [0, 1.18, 0], s: [0.84, 0.68, 0.82] },
          { g: PRIM.torus(8, 0.12), c: acc, p: [0, 1.48, 0], r: [Math.PI / 2, 0, 0], s: [0.54, 0.54, 0.54] },
        ],
        0.042
      );
      const visor = buildVisorGroup(1.16, 0.40, 0.62, 0.24, 0.84);
      heldOrb = new THREE.Group();
      heldOrb.position.set(0, enemyDef.isElite ? 1.94 : 1.66, 0.10);
      const plasma = buildPartMesh(
        [
          { g: PRIM.octa(), c: 0x38d9ff, p: [0, 0, 0], s: [0.42, 0.42, 0.42] },
          { g: PRIM.torus(8, 0.12), c: 0xff4fd8, p: [0, 0, 0], r: [Math.PI / 3, 0, 0], s: [0.46, 0.46, 0.46] },
        ],
        0.032,
        true,
        0x38d9ff,
        0.42
      );
      heldOrb.add(plasma);
      body.add(torso, head, visor, heldOrb);
    }

    // Elite Siege Captain shoulder pauldrons / spore-rim crest for all 6 Elite Throwers
    if (enemyDef.isElite) {
      const eliteArmor = enemyDef.id.startsWith('spore_')
        ? buildPartMesh(
            [
              { g: PRIM.cone(4), c: 0xffd15c, p: [-0.54, 1.46, 0.18], r: [0.25, 0, 0.55], s: [0.20, 0.34, 0.20] },
              { g: PRIM.cone(4), c: 0xffd15c, p: [0.54, 1.46, 0.18], r: [0.25, 0, -0.55], s: [0.20, 0.34, 0.20] },
              { g: PRIM.cone(4), c: 0xc77dff, p: [0, 1.48, -0.52], r: [-0.45, 0, 0], s: [0.22, 0.34, 0.22] },
            ],
            0.036
          )
        : buildPartMesh(
            [
              { g: PRIM.box(), c: 0xffd15c, p: [-0.56, 0.84, 0], r: [0, 0, 0.28], s: [0.30, 0.22, 0.52] },
              { g: PRIM.box(), c: 0xffd15c, p: [0.56, 0.84, 0], r: [0, 0, -0.28], s: [0.30, 0.22, 0.52] },
              { g: PRIM.cone(4), c: acc, p: [-0.66, 1.00, 0], r: [0, 0, 0.42], s: [0.16, 0.28, 0.16] },
              { g: PRIM.cone(4), c: acc, p: [0.66, 1.00, 0], r: [0, 0, -0.42], s: [0.16, 0.28, 0.16] },
            ],
            0.036
          );
      body.add(eliteArmor);
    }
  } else if (isLeaper) {
    // Distinct long-jump leaper silhouettes per biome (+ Overcharged dual-ring Unstable Rune Core on Elite Rune-Bearers!)
    const overcharged = Boolean(enemyDef.unstableRuneOvercharged);
    if (enemyDef.id.startsWith('crucible_')) {
      // Portarruna Prismático / Soberano Prismático: obsidian-emerald alchemical jumper with brass spring greaves + live shifting Prismatic Rune Core!
      const brass = 0xe8b648;
      const sprinter = buildPartMesh(
        [
          { g: PRIM.box(), c: 0x16262e, p: [-0.26, 0.22, -0.04], r: [0.26, 0, 0], s: [0.24, 0.42, 0.30] },
          { g: PRIM.box(), c: 0x16262e, p: [0.26, 0.22, -0.04], r: [0.26, 0, 0], s: [0.24, 0.42, 0.30] },
          { g: PRIM.cone(4), c: brass, p: [-0.42, 0.30, -0.18], r: [-0.5, 0, 0.4], s: [0.18, 0.40, 0.18] },
          { g: PRIM.cone(4), c: brass, p: [0.42, 0.30, -0.18], r: [-0.5, 0, -0.4], s: [0.18, 0.40, 0.18] },
          { g: PRIM.box(), c: pri, p: [0, 0.66, 0.06], r: [0.22, 0, 0], s: [0.88, 0.56, 0.64] },
          { g: PRIM.octa(), c: brass, p: [0, 0.68, 0.40], s: [0.26, 0.28, 0.14] },
          { g: PRIM.ico1(), c: pri, p: [0, 1.16, 0.12], s: [0.88, 0.78, 0.84] },
          { g: PRIM.cone(4), c: acc, p: [-0.36, 1.56, 0.06], r: [0.2, 0, 0.4], s: [0.20, 0.46, 0.20] },
          { g: PRIM.cone(4), c: acc, p: [0.36, 1.56, 0.06], r: [0.2, 0, -0.4], s: [0.20, 0.46, 0.20] },
        ],
        0.042
      );
      const visor = buildVisorGroup(1.16, 0.48, 0.58, 0.25, 0.86);
      runeCoreGroup = buildEmbeddedRuneCore('prismatic', overcharged);
      runeCoreGroup.position.set(0, 1.52, -0.34);
      body.add(sprinter, visor, runeCoreGroup);
    } else if (enemyDef.id.startsWith('olympus_')) {
      // Sátiro Acróbata / Campeón Sátiro Alado: springy hooved legs, golden winged greaves, curved horns & short spear
      const legs = buildPartMesh(
        [
          { g: PRIM.box(), c: 0x6b3e26, p: [-0.22, 0.22, -0.06], r: [0.25, 0, 0], s: [0.22, 0.40, 0.26] },
          { g: PRIM.box(), c: 0x6b3e26, p: [0.22, 0.22, -0.06], r: [0.25, 0, 0], s: [0.22, 0.40, 0.26] },
          // Golden winged greaves
          { g: PRIM.cone(4), c: acc, p: [-0.36, 0.28, -0.14], r: [-0.5, 0, 0.45], s: [0.16, 0.36, 0.16] },
          { g: PRIM.cone(4), c: acc, p: [0.36, 0.28, -0.14], r: [-0.5, 0, -0.45], s: [0.16, 0.36, 0.16] },
        ],
        0.038
      );
      const torso = buildPartMesh(
        [
          { g: PRIM.box(), c: pri, p: [0, 0.66, 0.06], r: [0.22, 0, 0], s: [0.76, 0.54, 0.56] },
          { g: PRIM.box(), c: acc, p: [0, 0.72, 0.34], s: [0.42, 0.16, 0.10] },
        ],
        0.042
      );
      const head = buildPartMesh(
        [
          { g: PRIM.ico1(), c: pri, p: [0, 1.18, 0.10], s: [0.86, 0.80, 0.84] },
          // Curved satyr horns
          { g: PRIM.cone(5), c: acc, p: [-0.34, 1.58, -0.04], r: [-0.45, 0, 0.52], s: [0.20, 0.48, 0.20] },
          { g: PRIM.cone(5), c: acc, p: [0.34, 1.58, -0.04], r: [-0.45, 0, -0.52], s: [0.20, 0.48, 0.20] },
        ],
        0.042
      );
      const visor = buildVisorGroup(1.16, 0.46, 0.54, 0.26, 0.84);
      const spear = buildPartMesh(
        [
          { g: PRIM.cyl(5), c: 0x7a4f2b, p: [0.48, 0.66, 0.34], r: [Math.PI / 2, 0, 0], s: [0.10, 0.96, 0.10] },
          { g: PRIM.cone(4), c: acc, p: [0.48, 0.66, 0.90], r: [Math.PI / 2, 0, 0], s: [0.24, 0.40, 0.24] },
        ],
        0.034
      );
      body.add(legs, torso, head, visor, spear);
      if (enemyDef.isElite) {
        // Golden solar wings for Campeón Sátiro Alado!
        const wings = buildPartMesh(
          [
            { g: PRIM.cone(4), c: 0xffd15c, p: [-0.48, 0.96, -0.32], r: [-0.65, 0, 0.62], s: [0.26, 0.86, 0.14] },
            { g: PRIM.cone(4), c: 0xffd15c, p: [0.48, 0.96, -0.32], r: [-0.65, 0, -0.62], s: [0.26, 0.86, 0.14] },
            { g: PRIM.cone(4), c: 0xfff3b0, p: [-0.34, 0.78, -0.36], r: [-0.45, 0, 0.42], s: [0.20, 0.60, 0.12] },
            { g: PRIM.cone(4), c: 0xfff3b0, p: [0.34, 0.78, -0.36], r: [-0.45, 0, -0.42], s: [0.20, 0.60, 0.12] },
          ],
          0.036
        );
        body.add(wings);
      }
    } else if (enemyDef.id.startsWith('boreas_')) {
      // Yeti Cristalino / Titán Yeti Portarruna: hulking pale-ice beast + glowing ❄️ Ice Unstable Rune on back!
      const yetiBody = buildPartMesh(
        [
          { g: PRIM.box(), c: 0x4b87bd, p: [-0.28, 0.18, 0.04], s: [0.30, 0.32, 0.38] },
          { g: PRIM.box(), c: 0x4b87bd, p: [0.28, 0.18, 0.04], s: [0.30, 0.32, 0.38] },
          { g: PRIM.dodeca(), c: pri, p: [0, 0.72, 0.04], s: [1.02, 0.78, 0.86] },
          // Broad leaping fists
          { g: PRIM.box(), c: 0x8cc9f0, p: [-0.62, 0.48, 0.26], s: [0.34, 0.42, 0.36] },
          { g: PRIM.box(), c: 0x8cc9f0, p: [0.62, 0.48, 0.26], s: [0.34, 0.42, 0.36] },
          // Horns
          { g: PRIM.cone(4), c: acc, p: [-0.36, 1.44, 0.06], r: [0, 0, 0.48], s: [0.22, 0.42, 0.22] },
          { g: PRIM.cone(4), c: acc, p: [0.36, 1.44, 0.06], r: [0, 0, -0.48], s: [0.22, 0.42, 0.22] },
        ],
        0.044
      );
      const head = buildPartMesh(
        [{ g: PRIM.ico1(), c: pri, p: [0, 1.18, 0.18], s: [0.84, 0.76, 0.78] }],
        0.042
      );
      const visor = buildVisorGroup(1.16, 0.54, 0.54, 0.26, 0.82);
      runeCoreGroup = buildEmbeddedRuneCore('ice', overcharged);
      runeCoreGroup.position.set(0, 1.24, -0.34);
      body.add(yetiBody, head, visor, runeCoreGroup);
    } else if (enemyDef.id.startsWith('spore_')) {
      // Sapo de Esporas / Rey Sapo Micelial: unmistakable wide low-poly frog/toad + ☠️ Poison Rune on back!
      const toad = buildPartMesh(
        [
          // Squat wide amphibian body
          { g: PRIM.dodeca(), c: pri, p: [0, 0.52, 0.04], s: [1.04, 0.62, 0.96] },
          { g: PRIM.box(), c: 0xb7f279, p: [0, 0.34, 0.24], s: [0.76, 0.22, 0.64] },
          // Huge folded springy frog hind legs!
          { g: PRIM.box(), c: 0x1d6342, p: [-0.58, 0.34, -0.22], r: [0.42, 0, 0.22], s: [0.34, 0.52, 0.52] },
          { g: PRIM.box(), c: 0x1d6342, p: [0.58, 0.34, -0.22], r: [0.42, 0, -0.22], s: [0.34, 0.52, 0.52] },
          { g: PRIM.box(), c: acc, p: [-0.62, 0.10, -0.06], s: [0.34, 0.12, 0.42] },
          { g: PRIM.box(), c: acc, p: [0.62, 0.10, -0.06], s: [0.34, 0.12, 0.42] },
          // Front stubby forelegs
          { g: PRIM.box(), c: 0x1d6342, p: [-0.36, 0.20, 0.46], s: [0.22, 0.32, 0.24] },
          { g: PRIM.box(), c: 0x1d6342, p: [0.36, 0.20, 0.46], s: [0.22, 0.32, 0.24] },
          // Bulging frog eye bumps on top!
          { g: PRIM.ico1(), c: 0xfff066, p: [-0.30, 0.94, 0.38], s: [0.30, 0.28, 0.30] },
          { g: PRIM.ico1(), c: 0xfff066, p: [0.30, 0.94, 0.38], s: [0.30, 0.28, 0.30] },
          { g: PRIM.box(), c: INK_HEX, p: [-0.30, 0.96, 0.52], s: [0.12, 0.12, 0.08] },
          { g: PRIM.box(), c: INK_HEX, p: [0.30, 0.96, 0.52], s: [0.12, 0.12, 0.08] },
        ],
        0.044
      );
      runeCoreGroup = buildEmbeddedRuneCore('poison', overcharged);
      runeCoreGroup.position.set(0, 1.08, -0.18);
      body.add(toad, runeCoreGroup);
    } else if (enemyDef.id.startsWith('necro_')) {
      // Sabueso Espectral / Alfa Espectral de la Cripta: sleek 4-legged skeletal crypt hound with glowing cyan jaws & spine!
      const bone = 0xe8e1cf;
      const hound = buildPartMesh(
        [
          // 4 bony sprint legs
          { g: PRIM.box(), c: bone, p: [-0.28, 0.26, 0.40], s: [0.16, 0.48, 0.18] },
          { g: PRIM.box(), c: bone, p: [0.28, 0.26, 0.40], s: [0.16, 0.48, 0.18] },
          { g: PRIM.box(), c: bone, p: [-0.30, 0.28, -0.44], r: [0.28, 0, 0], s: [0.18, 0.52, 0.22] },
          { g: PRIM.box(), c: bone, p: [0.30, 0.28, -0.44], r: [0.28, 0, 0], s: [0.18, 0.52, 0.22] },
          // Elongated ribcage torso + dark spectral core
          { g: PRIM.box(), c: 0x2a2d40, p: [0, 0.62, 0], s: [0.58, 0.42, 1.08] },
          { g: PRIM.box(), c: bone, p: [0, 0.68, 0.24], s: [0.64, 0.12, 0.12] },
          { g: PRIM.box(), c: bone, p: [0, 0.68, 0.00], s: [0.62, 0.12, 0.12] },
          { g: PRIM.box(), c: bone, p: [0, 0.68, -0.24], s: [0.58, 0.12, 0.12] },
          // Spectral spine spikes + tail flame
          { g: PRIM.cone(4), c: acc, p: [0, 0.96, 0.12], s: [0.18, 0.34, 0.22] },
          { g: PRIM.cone(4), c: acc, p: [0, 0.92, -0.18], s: [0.16, 0.30, 0.20] },
          { g: PRIM.cone(4), c: acc, p: [0, 0.84, -0.66], r: [-0.8, 0, 0], s: [0.22, 0.48, 0.22] },
          // Hound skull + glowing jaws
          { g: PRIM.box(), c: bone, p: [0, 0.84, 0.66], s: [0.52, 0.42, 0.60] },
          { g: PRIM.box(), c: acc, p: [0, 0.72, 0.84], s: [0.36, 0.12, 0.30] },
          { g: PRIM.cone(4), c: bone, p: [-0.22, 1.12, 0.50], r: [-0.3, 0, 0.25], s: [0.14, 0.28, 0.14] },
          { g: PRIM.cone(4), c: bone, p: [0.22, 1.12, 0.50], r: [-0.3, 0, -0.25], s: [0.14, 0.28, 0.14] },
        ],
        0.04
      );
      const visor = buildVisorGroup(0.88, 0.94, 0.44, 0.18, 0.78);
      body.add(hound, visor);
      if (enemyDef.isElite) {
        // Alpha spectral bone pauldrons & glowing dorsal mane!
        const alphaCrest = buildPartMesh(
          [
            { g: PRIM.cone(4), c: 0xffd15c, p: [-0.38, 0.84, 0.26], r: [0.2, 0, 0.55], s: [0.18, 0.36, 0.18] },
            { g: PRIM.cone(4), c: 0xffd15c, p: [0.38, 0.84, 0.26], r: [0.2, 0, -0.55], s: [0.18, 0.36, 0.18] },
            { g: PRIM.cone(4), c: acc, p: [0, 1.06, -0.02], s: [0.20, 0.42, 0.24] },
          ],
          0.036
        );
        body.add(alphaCrest);
      }
    } else if (enemyDef.id.startsWith('forge_')) {
      // Diablillo Volcánico / Señor Diablillo Abisal: horned obsidian imp with magma claws + glowing 🔥 Fire Unstable Rune!
      const imp = buildPartMesh(
        [
          { g: PRIM.box(), c: 0x241624, p: [-0.24, 0.20, -0.04], r: [0.25, 0, 0], s: [0.24, 0.38, 0.28] },
          { g: PRIM.box(), c: 0x241624, p: [0.24, 0.20, -0.04], r: [0.25, 0, 0], s: [0.24, 0.38, 0.28] },
          { g: PRIM.box(), c: pri, p: [0, 0.64, 0.06], r: [0.24, 0, 0], s: [0.84, 0.56, 0.62] },
          // Glowing magma claws
          { g: PRIM.cone(4), c: acc, p: [-0.54, 0.52, 0.36], r: [Math.PI / 2, 0, 0.2], s: [0.22, 0.48, 0.22] },
          { g: PRIM.cone(4), c: acc, p: [0.54, 0.52, 0.36], r: [Math.PI / 2, 0, -0.2], s: [0.22, 0.48, 0.22] },
          // Imp horns + jagged obsidian ears
          { g: PRIM.ico1(), c: pri, p: [0, 1.12, 0.12], s: [0.88, 0.80, 0.84] },
          { g: PRIM.cone(4), c: 0xff5400, p: [-0.34, 1.56, 0.08], r: [0.25, 0, 0.42], s: [0.22, 0.52, 0.22] },
          { g: PRIM.cone(4), c: 0xff5400, p: [0.34, 1.56, 0.08], r: [0.25, 0, -0.42], s: [0.22, 0.52, 0.22] },
        ],
        0.042
      );
      const visor = buildVisorGroup(1.12, 0.48, 0.56, 0.26, 0.86);
      runeCoreGroup = buildEmbeddedRuneCore('fire', overcharged);
      runeCoreGroup.position.set(0, 1.18, -0.34);
      body.add(imp, visor, runeCoreGroup);
    } else if (enemyDef.id.startsWith('desert_')) {
      if (enemyDef.isElite) {
        // Campeón Anubita: obsidian jackal-eared champion + gilded nemes + overcharged 🔥 Fire Rune!
        const gold = 0xf2c14e;
        const lapis = 0x2889b0;
        const anubite = buildPartMesh(
          [
            { g: PRIM.box(), c: 0x1a1829, p: [-0.26, 0.22, -0.04], r: [0.25, 0, 0], s: [0.24, 0.42, 0.28] },
            { g: PRIM.box(), c: 0x1a1829, p: [0.26, 0.22, -0.04], r: [0.25, 0, 0], s: [0.24, 0.42, 0.28] },
            { g: PRIM.box(), c: pri, p: [0, 0.66, 0.06], r: [0.22, 0, 0], s: [0.86, 0.56, 0.62] },
            { g: PRIM.box(), c: gold, p: [0, 0.80, 0.16], s: [0.90, 0.18, 0.56] },
            { g: PRIM.box(), c: lapis, p: [0, 0.62, 0.38], s: [0.44, 0.18, 0.10] },
            // Jackal head + tall pointed obsidian jackal ears
            { g: PRIM.ico1(), c: pri, p: [0, 1.16, 0.12], s: [0.84, 0.78, 0.88] },
            { g: PRIM.box(), c: pri, p: [0, 1.06, 0.52], s: [0.36, 0.26, 0.34] },
            { g: PRIM.cone(4), c: pri, p: [-0.28, 1.72, 0.02], r: [-0.15, 0, 0.14], s: [0.20, 0.62, 0.18] },
            { g: PRIM.cone(4), c: pri, p: [0.28, 1.72, 0.02], r: [-0.15, 0, -0.14], s: [0.20, 0.62, 0.18] },
            { g: PRIM.box(), c: gold, p: [-0.46, 1.08, 0.02], r: [0, 0, 0.24], s: [0.18, 0.58, 0.38] },
            { g: PRIM.box(), c: gold, p: [0.46, 1.08, 0.02], r: [0, 0, -0.24], s: [0.18, 0.58, 0.38] },
          ],
          0.042
        );
        const visor = buildVisorGroup(1.16, 0.52, 0.54, 0.24, 0.86);
        runeCoreGroup = buildEmbeddedRuneCore('fire', overcharged);
        runeCoreGroup.position.set(0, 1.48, -0.36);
        body.add(anubite, visor, runeCoreGroup);
      } else {
        // Escarabajo Saltador: armored lapis-gold scarab beetle with splayed wing shells & solar horn!
        const gold = 0xf2c14e;
        const scarab = buildPartMesh(
          [
            { g: PRIM.dodeca(), c: pri, p: [0, 0.54, 0.02], s: [0.98, 0.60, 1.04] },
            { g: PRIM.box(), c: gold, p: [-0.46, 0.68, -0.10], r: [0.15, 0.22, 0.35], s: [0.38, 0.24, 0.88] },
            { g: PRIM.box(), c: gold, p: [0.46, 0.68, -0.10], r: [0.15, -0.22, -0.35], s: [0.38, 0.24, 0.88] },
            // 6 sturdy beetle legs
            { g: PRIM.box(), c: 0x1a2633, p: [-0.56, 0.20, 0.28], r: [0, 0, 0.35], s: [0.30, 0.14, 0.16] },
            { g: PRIM.box(), c: 0x1a2633, p: [0.56, 0.20, 0.28], r: [0, 0, -0.35], s: [0.30, 0.14, 0.16] },
            { g: PRIM.box(), c: 0x1a2633, p: [-0.58, 0.22, -0.22], r: [0, 0, 0.35], s: [0.32, 0.14, 0.16] },
            { g: PRIM.box(), c: 0x1a2633, p: [0.58, 0.22, -0.22], r: [0, 0, -0.35], s: [0.32, 0.14, 0.16] },
            // Solar mandibles & glowing forehead gem
            { g: PRIM.cone(4), c: gold, p: [-0.24, 0.56, 0.66], r: [Math.PI / 2 - 0.2, 0, 0.25], s: [0.18, 0.44, 0.18] },
            { g: PRIM.cone(4), c: gold, p: [0.24, 0.56, 0.66], r: [Math.PI / 2 - 0.2, 0, -0.25], s: [0.18, 0.44, 0.18] },
            { g: PRIM.octa(), c: 0x38c9ff, p: [0, 0.90, 0.26], s: [0.30, 0.28, 0.30] },
          ],
          0.042
        );
        const visor = buildVisorGroup(0.62, 0.54, 0.48, 0.20, 0.82);
        body.add(scarab, visor);
      }
    } else if (enemyDef.id.startsWith('atlantis_')) {
      if (enemyDef.isElite) {
        // Campeón Tritón Abisal: gilded sea-fin warrior + Overcharged ❄️ Ice Rune!
        const gold = 0xf2c14e;
        const triton = buildPartMesh(
          [
            { g: PRIM.box(), c: 0x0e3447, p: [-0.26, 0.22, -0.04], r: [0.25, 0, 0], s: [0.24, 0.42, 0.28] },
            { g: PRIM.box(), c: 0x0e3447, p: [0.26, 0.22, -0.04], r: [0.25, 0, 0], s: [0.24, 0.42, 0.28] },
            { g: PRIM.box(), c: pri, p: [0, 0.66, 0.06], r: [0.22, 0, 0], s: [0.88, 0.56, 0.62] },
            { g: PRIM.cone(4), c: 0x63f5d0, p: [-0.54, 0.88, 0.04], r: [0, 0, 0.55], s: [0.24, 0.56, 0.32] },
            { g: PRIM.cone(4), c: 0x63f5d0, p: [0.54, 0.88, 0.04], r: [0, 0, -0.55], s: [0.24, 0.56, 0.32] },
            { g: PRIM.ico1(), c: pri, p: [0, 1.18, 0.10], s: [0.86, 0.80, 0.84] },
            { g: PRIM.cone(4), c: gold, p: [0, 1.66, 0.06], s: [0.24, 0.56, 0.52] },
          ],
          0.042
        );
        const visor = buildVisorGroup(1.16, 0.48, 0.56, 0.24, 0.86);
        runeCoreGroup = buildEmbeddedRuneCore('ice', overcharged);
        runeCoreGroup.position.set(0, 1.48, -0.36);
        body.add(triton, visor, runeCoreGroup);
      } else {
        // Cazador Mantarraya: sleek wide-winged aquatic Manta Ray diver with bioluminescent aqua stripes!
        const manta = buildPartMesh(
          [
            { g: PRIM.dodeca(), c: pri, p: [0, 0.58, 0.06], s: [0.96, 0.44, 1.04] },
            // Wide sweeping triangular manta ray pectoral wings!
            { g: PRIM.cone(3), c: pri, p: [-0.82, 0.56, 0.04], r: [0, 0, Math.PI / 2 - 0.14], s: [0.40, 1.05, 0.88] },
            { g: PRIM.cone(3), c: pri, p: [0.82, 0.56, 0.04], r: [0, 0, -Math.PI / 2 + 0.14], s: [0.40, 1.05, 0.88] },
            { g: PRIM.box(), c: acc, p: [-0.56, 0.68, 0.12], r: [0, 0.22, 0.12], s: [0.64, 0.08, 0.18] },
            { g: PRIM.box(), c: acc, p: [0.56, 0.68, 0.12], r: [0, -0.22, -0.12], s: [0.64, 0.08, 0.18] },
            // Whipping tail spine behind
            { g: PRIM.cone(4), c: 0x0e384d, p: [0, 0.52, -0.78], r: [-Math.PI / 2 + 0.18, 0, 0], s: [0.22, 0.84, 0.22] },
            // Cephalic manta horns in front
            { g: PRIM.cone(4), c: acc, p: [-0.26, 0.62, 0.64], r: [Math.PI / 2, 0, 0.22], s: [0.16, 0.36, 0.16] },
            { g: PRIM.cone(4), c: acc, p: [0.26, 0.62, 0.64], r: [Math.PI / 2, 0, -0.22], s: [0.16, 0.36, 0.16] },
          ],
          0.042
        );
        const visor = buildVisorGroup(0.68, 0.54, 0.48, 0.20, 0.82);
        body.add(manta, visor);
      }
    } else if (enemyDef.id.startsWith('japan_')) {
      // Shinobi Sombra / Kunoichi Sakura: agile midnight ninja with fluttering scarf, dual kunai & (for Elite) Overcharged 🔥 Fire Rune!
      const steel = 0xdbe6ef;
      const shinobi = buildPartMesh(
        [
          { g: PRIM.box(), c: 0x181324, p: [-0.24, 0.22, -0.04], r: [0.26, 0, 0], s: [0.22, 0.42, 0.26] },
          { g: PRIM.box(), c: 0x181324, p: [0.24, 0.22, -0.04], r: [0.26, 0, 0], s: [0.22, 0.42, 0.26] },
          { g: PRIM.box(), c: pri, p: [0, 0.66, 0.06], r: [0.24, 0, 0], s: [0.78, 0.54, 0.56] },
          // Fluttering crimson/sakura shinobi scarf & trailing ribbon!
          { g: PRIM.torus(8, 0.14), c: acc, p: [0, 0.94, 0.06], r: [Math.PI / 2, 0, 0], s: [0.58, 0.58, 0.58] },
          { g: PRIM.box(), c: acc, p: [0, 0.82, -0.52], r: [0.42, 0, 0], s: [0.26, 0.12, 0.72] },
          // Dual steel kunai blades held forward
          { g: PRIM.cone(4), c: steel, p: [-0.50, 0.58, 0.44], r: [Math.PI / 2, 0, 0.18], s: [0.16, 0.56, 0.12] },
          { g: PRIM.cone(4), c: steel, p: [0.50, 0.58, 0.44], r: [Math.PI / 2, 0, -0.18], s: [0.16, 0.56, 0.12] },
          // Hooded shinobi head + steel forehead hitai-ate plate
          { g: PRIM.ico1(), c: pri, p: [0, 1.18, 0.10], s: [0.84, 0.78, 0.82] },
          { g: PRIM.box(), c: steel, p: [0, 1.38, 0.46], s: [0.46, 0.14, 0.10] },
        ],
        0.042
      );
      const visor = buildVisorGroup(1.16, 0.48, 0.54, 0.24, 0.84);
      if (enemyDef.unstableRune) {
        runeCoreGroup = buildEmbeddedRuneCore(enemyDef.unstableRune, overcharged);
        runeCoreGroup.position.set(0, 1.50, -0.36);
        body.add(shinobi, visor, runeCoreGroup);
      } else {
        body.add(shinobi, visor);
      }
    } else {
      // cyber_leaper / cyber_elite_leaper: sleek cyber-jumper with twin jump-jet thrusters + ⚡ Thunder Rune!
      const titanium = 0x525e85;
      const bot = buildPartMesh(
        [
          // Articulated cyber jump-legs + thruster nozzles
          { g: PRIM.box(), c: 0x222940, p: [-0.26, 0.22, -0.04], r: [0.25, 0, 0], s: [0.24, 0.42, 0.30] },
          { g: PRIM.box(), c: 0x222940, p: [0.26, 0.22, -0.04], r: [0.25, 0, 0], s: [0.24, 0.42, 0.30] },
          { g: PRIM.cone(6), c: 0x38d9ff, p: [-0.46, 0.54, -0.34], r: [Math.PI + 0.35, 0, 0], s: [0.20, 0.44, 0.20] },
          { g: PRIM.cone(6), c: 0x38d9ff, p: [0.46, 0.54, -0.34], r: [Math.PI + 0.35, 0, 0], s: [0.20, 0.44, 0.20] },
          // Sleek crouched chest chassis
          { g: PRIM.box(), c: pri, p: [0, 0.66, 0.06], r: [0.22, 0, 0], s: [0.84, 0.54, 0.62] },
          { g: PRIM.box(), c: titanium, p: [-0.50, 0.82, 0.04], r: [0, 0, 0.35], s: [0.28, 0.24, 0.48] },
          { g: PRIM.box(), c: titanium, p: [0.50, 0.82, 0.04], r: [0, 0, -0.35], s: [0.28, 0.24, 0.48] },
          // Angular visor head + twin volt fins
          { g: PRIM.box(), c: pri, p: [0, 1.16, 0.10], s: [0.84, 0.70, 0.78] },
          { g: PRIM.cone(4), c: acc, p: [-0.36, 1.56, 0.02], r: [-0.35, 0, 0.32], s: [0.16, 0.44, 0.16] },
          { g: PRIM.cone(4), c: acc, p: [0.36, 1.56, 0.02], r: [-0.35, 0, -0.32], s: [0.16, 0.44, 0.16] },
        ],
        0.042
      );
      const visor = buildVisorGroup(1.16, 0.48, 0.60, 0.24, 0.84);
      runeCoreGroup = buildEmbeddedRuneCore('thunder', overcharged);
      runeCoreGroup.position.set(0, 1.54, -0.34);
      body.add(bot, visor, runeCoreGroup);
    }
  } else {
    // Stubby chunky feet (hover thruster/wisps feel for cyber & undead casters)
    const feet = buildPartMesh(
      theme === 'cyber'
        ? [
            { g: PRIM.box(), c: 0x222940, p: [-0.22, 0.14, 0.02], s: [0.24, 0.22, 0.36] },
            { g: PRIM.box(), c: 0x222940, p: [0.22, 0.14, 0.02], s: [0.24, 0.22, 0.36] },
            { g: PRIM.box(), c: acc, p: [-0.22, 0.06, -0.14], s: [0.16, 0.08, 0.10] },
            { g: PRIM.box(), c: acc, p: [0.22, 0.06, -0.14], s: [0.16, 0.08, 0.10] },
          ]
        : [
            { g: PRIM.box(), c: DARK_NAVY_HEX, p: [-0.20, 0.14, 0.02], s: [0.26, 0.24, 0.34] },
            { g: PRIM.box(), c: DARK_NAVY_HEX, p: [0.20, 0.14, 0.02], s: [0.26, 0.24, 0.34] },
          ],
      0.038
    );
    body.add(feet);

    if (theme === 'frost') {
      if (isArcher) {
        // Cazador de Escarcha / Criomante Boreal: fur-trimmed icy cloak + crystal frost spikes + ice-shard bow/staff
        const torso = buildPartMesh(
          [
            { g: PRIM.cyl(7, 0.42, 0.50), c: pri, p: [0, 0.56, 0], s: [0.80, 0.58, 0.66] },
            { g: PRIM.box(), c: 0xe6f7ff, p: [0, 0.80, 0], s: [0.88, 0.16, 0.72] },
            { g: PRIM.cone(4), c: acc, p: [-0.22, 0.96, -0.34], r: [-0.3, 0, 0.25], s: [0.22, 0.44, 0.22] },
            { g: PRIM.cone(4), c: acc, p: [0.22, 0.96, -0.34], r: [-0.3, 0, -0.25], s: [0.22, 0.44, 0.22] },
          ],
          0.042
        );
        const head = buildPartMesh(
          [
            { g: PRIM.ico1(), c: pri, p: [0, 1.18, 0], s: [0.92, 0.86, 0.88] },
            { g: PRIM.cone(5), c: acc, p: [0, 1.66, -0.04], r: [-0.15, 0, 0], s: [0.58, 0.54, 0.58] },
          ],
          0.044
        );
        const visor = buildVisorGroup(1.13, 0.38, 0.54, 0.28, 0.85);
        const frostWeapon = buildPartMesh(
          [
            { g: PRIM.cyl(5), c: DARK_NAVY_HEX, p: [0.46, 0.68, 0.28], r: [Math.PI / 2, 0, 0], s: [0.14, 0.74, 0.14] },
            { g: PRIM.octa(), c: acc, p: [0.46, 0.70, 0.72], s: [0.34, 0.38, 0.34] },
          ],
          0.036,
          true,
          acc,
          0.22
        );
        body.add(torso, head, visor, frostWeapon);
      } else {
        // Guerrero Glacial / Coloso de Hielo: angular frost-plated armor + spiky glacier shoulder & ice-axe
        const torso = buildPartMesh(
          [
            { g: PRIM.box(), c: pri, p: [0, 0.58, 0], s: [0.84, 0.58, 0.64] },
            { g: PRIM.box(), c: DARK_NAVY_HEX, p: [0, 0.40, 0], s: [0.86, 0.16, 0.66] },
            { g: PRIM.octa(), c: acc, p: [0, 0.66, 0.33], s: [0.32, 0.32, 0.16] },
            { g: PRIM.cone(4), c: acc, p: [-0.52, 0.88, 0], r: [0, 0, 0.52], s: [0.28, 0.48, 0.28] },
            { g: PRIM.cone(4), c: acc, p: [0.52, 0.88, 0], r: [0, 0, -0.52], s: [0.28, 0.48, 0.28] },
          ],
          0.042
        );
        const head = buildPartMesh(
          [
            { g: PRIM.ico1(), c: pri, p: [0, 1.18, 0], s: [0.96, 0.88, 0.92] },
            { g: PRIM.cone(4), c: acc, p: [0, 1.68, 0], s: [0.32, 0.44, 0.48] },
          ],
          0.044
        );
        const visor = buildVisorGroup(1.14, 0.39, 0.58, 0.28, 0.88);
        const iceBlade = buildPartMesh(
          [
            { g: PRIM.box(), c: DARK_NAVY_HEX, p: [0.52, 0.62, 0.16], s: [0.14, 0.16, 0.38] },
            { g: PRIM.cone(4), c: acc, p: [0.52, 0.66, 0.72], r: [Math.PI / 2, Math.PI / 4, 0], s: [0.34, 0.86, 0.22] },
          ],
          0.036,
          true,
          acc,
          0.18
        );
        body.add(torso, head, visor, iceBlade);
      }
    } else if (theme === 'undead') {
      const bone = 0xe8e1cf;
      if (isArcher) {
        // Espectro de Linterna / Nigromante de Hueso: tattered crypt robe + pointed hood + floating ghost lantern
        const torso = buildPartMesh(
          [
            { g: PRIM.cyl(7, 0.36, 0.56), c: pri, p: [0, 0.56, 0], s: [0.80, 0.64, 0.70] },
            { g: PRIM.box(), c: bone, p: [0, 0.66, 0.30], s: [0.36, 0.10, 0.08] },
            { g: PRIM.box(), c: bone, p: [0, 0.52, 0.30], s: [0.28, 0.09, 0.08] },
          ],
          0.042
        );
        const head = buildPartMesh(
          [
            { g: PRIM.ico1(), c: pri, p: [0, 1.18, 0], s: [0.94, 0.88, 0.90] },
            { g: PRIM.cone(5), c: pri, p: [0, 1.66, -0.10], r: [-0.36, 0, 0], s: [0.76, 0.62, 0.76] },
            { g: PRIM.octa(), c: acc, p: [0, 1.48, 0.38], s: [0.20, 0.22, 0.14] },
          ],
          0.044
        );
        const visor = buildVisorGroup(1.13, 0.38, 0.54, 0.28, 0.85);
        const lanternStaff = buildPartMesh(
          [
            { g: PRIM.cyl(6), c: 0x3b3248, p: [0.48, 0.68, 0.30], r: [Math.PI / 2, 0, 0], s: [0.12, 0.82, 0.12] },
            { g: PRIM.octa(), c: acc, p: [0.48, 0.72, 0.74], s: [0.34, 0.42, 0.34] },
          ],
          0.036,
          true,
          acc,
          0.32
        );
        body.add(torso, head, visor, lanternStaff);
      } else {
        // Esqueleto Segador / Caballero de Cripta: bone ribcage + skull helm + spectral scythe!
        const torso = buildPartMesh(
          [
            { g: PRIM.box(), c: 0x2c3042, p: [0, 0.58, 0], s: [0.74, 0.56, 0.56] },
            { g: PRIM.box(), c: bone, p: [0, 0.70, 0.28], s: [0.56, 0.10, 0.10] },
            { g: PRIM.box(), c: bone, p: [0, 0.54, 0.28], s: [0.48, 0.10, 0.10] },
            { g: PRIM.box(), c: bone, p: [0, 0.62, 0.26], s: [0.14, 0.40, 0.10] },
            { g: PRIM.dodeca(), c: pri, p: [-0.46, 0.80, 0], s: [0.34, 0.32, 0.34] },
            { g: PRIM.dodeca(), c: pri, p: [0.46, 0.80, 0], s: [0.34, 0.32, 0.34] },
          ],
          0.042
        );
        const head = buildPartMesh(
          [
            { g: PRIM.ico1(), c: pri, p: [0, 1.18, 0], s: [0.94, 0.88, 0.90] },
            { g: PRIM.box(), c: bone, p: [0, 0.94, 0.26], s: [0.52, 0.16, 0.32] },
            { g: PRIM.cone(4), c: acc, p: [0, 1.64, -0.02], s: [0.24, 0.36, 0.42] },
          ],
          0.044
        );
        const visor = buildVisorGroup(1.15, 0.39, 0.58, 0.28, 0.88);
        const scythe = buildPartMesh(
          [
            { g: PRIM.cyl(6), c: 0x3b3248, p: [0.52, 0.62, 0.38], r: [Math.PI / 2, 0, 0], s: [0.12, 0.96, 0.12] },
            { g: PRIM.cone(4), c: acc, p: [0.28, 0.66, 0.86], r: [0, 0, Math.PI / 2 + 0.22], s: [0.26, 0.68, 0.16] },
          ],
          0.036,
          true,
          acc,
          0.24
        );
        body.add(torso, head, visor, scythe);
      }
    } else if (theme === 'cyber') {
      const titanium = 0x525e85;
      if (isArcher) {
        // Centinela Láser / Núcleo Cibernético: sleek cyber-chassis + neon floating ring + twin-rail laser blaster
        const torso = buildPartMesh(
          [
            { g: PRIM.box(), c: pri, p: [0, 0.58, 0], s: [0.80, 0.56, 0.62] },
            { g: PRIM.box(), c: titanium, p: [0, 0.72, 0.02], s: [0.86, 0.22, 0.66] },
            { g: PRIM.octa(), c: acc, p: [0, 0.60, 0.34], s: [0.28, 0.28, 0.14] },
            { g: PRIM.torus(8, 0.10), c: acc, p: [0, 0.82, -0.44], s: [0.64, 0.64, 0.64] },
          ],
          0.042,
          true,
          acc,
          0.16
        );
        const head = buildPartMesh(
          [
            { g: PRIM.box(), c: pri, p: [0, 1.18, 0], s: [0.86, 0.74, 0.82] },
            { g: PRIM.box(), c: acc, p: [-0.46, 1.38, 0], s: [0.09, 0.44, 0.14] },
            { g: PRIM.box(), c: acc, p: [0.46, 1.38, 0], s: [0.09, 0.44, 0.14] },
          ],
          0.044
        );
        const visor = buildVisorGroup(1.16, 0.40, 0.64, 0.26, 0.82);
        const railGun = buildPartMesh(
          [
            { g: PRIM.box(), c: titanium, p: [0.48, 0.66, 0.34], s: [0.22, 0.22, 0.74] },
            { g: PRIM.box(), c: acc, p: [0.48, 0.68, 0.68], s: [0.14, 0.12, 0.42] },
          ],
          0.036,
          true,
          acc,
          0.26
        );
        body.add(torso, head, visor, railGun);
      } else {
        // Dron Cuchilla / Mecha Ejecutor: angular exo-armor + neon energy blade + cyber shoulder fins
        const torso = buildPartMesh(
          [
            { g: PRIM.box(), c: pri, p: [0, 0.60, 0], s: [0.86, 0.58, 0.64] },
            { g: PRIM.box(), c: titanium, p: [-0.52, 0.82, 0], r: [0, 0, 0.28], s: [0.34, 0.28, 0.56] },
            { g: PRIM.box(), c: titanium, p: [0.52, 0.82, 0], r: [0, 0, -0.28], s: [0.34, 0.28, 0.56] },
            { g: PRIM.box(), c: acc, p: [0, 0.64, 0.34], s: [0.44, 0.16, 0.10] },
          ],
          0.042
        );
        const head = buildPartMesh(
          [
            { g: PRIM.box(), c: pri, p: [0, 1.20, 0], s: [0.90, 0.76, 0.84] },
            { g: PRIM.cone(4), c: acc, p: [0, 1.66, -0.06], r: [-0.35, 0, 0], s: [0.22, 0.46, 0.52] },
          ],
          0.044
        );
        const visor = buildVisorGroup(1.18, 0.41, 0.66, 0.26, 0.86);
        const plasmaBlade = buildPartMesh(
          [
            { g: PRIM.box(), c: titanium, p: [0.54, 0.64, 0.16], s: [0.18, 0.20, 0.38] },
            { g: PRIM.cone(4), c: acc, p: [0.54, 0.64, 0.76], r: [Math.PI / 2, Math.PI / 4, 0], s: [0.26, 0.94, 0.16] },
          ],
          0.036,
          true,
          acc,
          0.3
        );
        body.add(torso, head, visor, plasmaBlade);
      }
    } else if (theme === 'crucible') {
      const brass = 0xe8b648;
      if (isArcher || enemyDef.behavior === 'elite_caster') {
        // Destilador Arcano / Alquimista Corrupto: alchemical scholar cloak + elemental vial core + glowing rune staff!
        const torso = buildPartMesh(
          [
            { g: PRIM.cyl(7, 0.40, 0.52), c: pri, p: [0, 0.58, 0], s: [0.84, 0.62, 0.70] },
            { g: PRIM.box(), c: brass, p: [0, 0.42, 0.34], s: [0.58, 0.12, 0.10] },
            { g: PRIM.octa(), c: 0x3ef0be, p: [0, 0.66, 0.36], s: [0.22, 0.26, 0.14] },
            { g: PRIM.cyl(6), c: 0x1b3338, p: [0, 0.72, -0.38], s: [0.42, 0.52, 0.38] },
          ],
          0.042
        );
        const head = buildPartMesh(
          [
            { g: PRIM.ico1(), c: pri, p: [0, 1.18, 0], s: [0.88, 0.82, 0.84] },
            { g: PRIM.cone(6), c: 0x26b394, p: [0, 1.62, -0.02], s: [1.14, 0.56, 1.08] },
            { g: PRIM.torus(8, 0.09), c: brass, p: [0, 1.46, 0], r: [Math.PI / 2, 0, 0], s: [0.64, 0.64, 0.64] },
          ],
          0.044
        );
        const visor = buildVisorGroup(1.14, 0.39, 0.54, 0.25, 0.84);
        const staff = buildPartMesh(
          [
            { g: PRIM.cyl(6), c: brass, p: [0.52, 0.86, 0.32], r: [0.2, 0, 0], s: [0.11, 1.24, 0.11] },
            { g: PRIM.octa(), c: acc, p: [0.52, 1.52, 0.44], s: [0.30, 0.36, 0.30] },
          ],
          0.034
        );
        body.add(torso, head, visor, staff);
      } else {
        // Homúnculo de Crisol / Gólem de Crisol Dorado: faceted obsidian-jade alchemical construct with golden crucible core & blade!
        const torso = buildPartMesh(
          [
            { g: PRIM.box(), c: pri, p: [0, 0.60, 0], s: [0.94, 0.64, 0.72] },
            { g: PRIM.box(), c: brass, p: [-0.54, 0.80, 0], s: [0.28, 0.26, 0.46] },
            { g: PRIM.box(), c: brass, p: [0.54, 0.80, 0], s: [0.28, 0.26, 0.46] },
            { g: PRIM.octa(), c: 0x3ef0be, p: [0, 0.64, 0.38], s: [0.28, 0.30, 0.16] },
          ],
          0.042
        );
        const head = buildPartMesh(
          [
            { g: PRIM.ico1(), c: pri, p: [0, 1.18, 0], s: [0.94, 0.84, 0.88] },
            { g: PRIM.cone(4), c: brass, p: [-0.34, 1.54, 0.04], r: [0, 0, 0.38], s: [0.18, 0.38, 0.18] },
            { g: PRIM.cone(4), c: brass, p: [0.34, 1.54, 0.04], r: [0, 0, -0.38], s: [0.18, 0.38, 0.18] },
            { g: PRIM.octa(), c: acc, p: [0, 1.58, 0.14], s: [0.22, 0.26, 0.22] },
          ],
          0.044
        );
        const visor = buildVisorGroup(1.16, 0.40, 0.58, 0.27, 0.88);
        const blade = buildPartMesh(
          [
            { g: PRIM.box(), c: DARK_NAVY_HEX, p: [0.54, 0.64, 0.18], s: [0.14, 0.16, 0.34] },
            { g: PRIM.octa(), c: acc, p: [0.54, 0.68, 0.68], r: [Math.PI / 2, 0, 0], s: [0.24, 0.78, 0.24] },
          ],
          0.036
        );
        body.add(torso, head, visor, blade);
      }
    } else if (theme === 'desert') {
      const gold = 0xf2c14e;
      const lapis = 0x2889b0;
      if (isArcher) {
        // Arquero del Nilo / Sacerdote de Ra: striped gold-lapis nemes headdress + sun-disk bow/staff!
        const torso = buildPartMesh(
          [
            { g: PRIM.cyl(7, 0.40, 0.52), c: pri, p: [0, 0.56, 0], s: [0.80, 0.60, 0.68] },
            { g: PRIM.box(), c: gold, p: [0, 0.80, 0.02], s: [0.88, 0.16, 0.70] },
            { g: PRIM.box(), c: lapis, p: [0, 0.42, 0], s: [0.82, 0.14, 0.66] },
          ],
          0.042
        );
        const head = buildPartMesh(
          [
            { g: PRIM.ico1(), c: 0xd99b43, p: [0, 1.16, 0], s: [0.88, 0.82, 0.86] },
            { g: PRIM.box(), c: lapis, p: [-0.46, 1.06, -0.04], r: [0, 0, 0.24], s: [0.22, 0.62, 0.46] },
            { g: PRIM.box(), c: lapis, p: [0.46, 1.06, -0.04], r: [0, 0, -0.24], s: [0.22, 0.62, 0.46] },
            { g: PRIM.box(), c: gold, p: [0, 1.52, 0.04], s: [0.80, 0.18, 0.70] },
            // Solar sun-disk crest atop priest headdress
            { g: PRIM.cyl(8), c: acc, p: [0, 1.82, 0.04], r: [Math.PI / 2, 0, 0], s: [0.42, 0.12, 0.42] },
          ],
          0.044
        );
        const visor = buildVisorGroup(1.13, 0.39, 0.54, 0.26, 0.85);
        const sunStaff = buildPartMesh(
          [
            { g: PRIM.cyl(6), c: gold, p: [0.48, 0.76, 0.30], r: [Math.PI / 2 - 0.25, 0, 0], s: [0.12, 0.96, 0.12] },
            { g: PRIM.octa(), c: acc, p: [0.48, 0.90, 0.76], s: [0.34, 0.38, 0.34] },
          ],
          0.036,
          true,
          acc,
          0.26
        );
        body.add(torso, head, visor, sunStaff);
      } else {
        // Guardián Chacal / Coloso Esfinge: obsidian jackal-eared pharaoh guard + curved golden khopesh + lapis buckler!
        const torso = buildPartMesh(
          [
            { g: PRIM.box(), c: pri, p: [0, 0.58, 0], s: [0.84, 0.58, 0.64] },
            { g: PRIM.box(), c: gold, p: [0, 0.80, 0.02], s: [0.92, 0.18, 0.68] },
            { g: PRIM.box(), c: lapis, p: [0, 0.40, 0], s: [0.86, 0.16, 0.66] },
            { g: PRIM.cyl(6), c: gold, p: [-0.50, 0.62, 0.16], r: [0, 0, Math.PI / 2], s: [0.48, 0.14, 0.48] },
            { g: PRIM.octa(), c: lapis, p: [-0.56, 0.62, 0.16], s: [0.14, 0.22, 0.22] },
          ],
          0.042
        );
        const head = buildPartMesh(
          [
            { g: PRIM.ico1(), c: pri, p: [0, 1.18, 0], s: [0.92, 0.84, 0.90] },
            // Tall pointed jackal ears + gold nemes flaps
            { g: PRIM.cone(4), c: pri, p: [-0.28, 1.76, -0.02], r: [-0.14, 0, 0.12], s: [0.22, 0.66, 0.20] },
            { g: PRIM.cone(4), c: pri, p: [0.28, 1.76, -0.02], r: [-0.14, 0, -0.12], s: [0.22, 0.66, 0.20] },
            { g: PRIM.box(), c: gold, p: [-0.48, 1.08, -0.04], r: [0, 0, 0.22], s: [0.18, 0.56, 0.42] },
            { g: PRIM.box(), c: gold, p: [0.48, 1.08, -0.04], r: [0, 0, -0.22], s: [0.18, 0.56, 0.42] },
          ],
          0.044
        );
        const visor = buildVisorGroup(1.15, 0.41, 0.56, 0.26, 0.88);
        // Curved golden Egyptian khopesh blade!
        const khopesh = buildPartMesh(
          [
            { g: PRIM.box(), c: DARK_NAVY_HEX, p: [0.52, 0.62, 0.16], s: [0.14, 0.16, 0.34] },
            { g: PRIM.box(), c: gold, p: [0.52, 0.64, 0.56], s: [0.14, 0.24, 0.54] },
            { g: PRIM.cone(4), c: acc, p: [0.42, 0.66, 0.88], r: [Math.PI / 2, 0, 0.55], s: [0.24, 0.46, 0.16] },
          ],
          0.036
        );
        body.add(torso, head, visor, khopesh);
      }
    } else if (theme === 'atlantis') {
      const gold = 0xf2c14e;
      if (isArcher) {
        // Sirena de Coral / Oráculo de Perlas: coral fin crown + sea-jade mantle + luminous pearl orb staff!
        const torso = buildPartMesh(
          [
            { g: PRIM.cyl(7, 0.38, 0.56), c: pri, p: [0, 0.56, 0], s: [0.80, 0.62, 0.68] },
            { g: PRIM.box(), c: gold, p: [0, 0.78, 0.02], s: [0.86, 0.14, 0.68] },
            { g: PRIM.cone(4), c: acc, p: [-0.46, 0.84, -0.08], r: [-0.25, 0, 0.52], s: [0.20, 0.44, 0.30] },
            { g: PRIM.cone(4), c: acc, p: [0.46, 0.84, -0.08], r: [-0.25, 0, -0.52], s: [0.20, 0.44, 0.30] },
          ],
          0.042
        );
        const head = buildPartMesh(
          [
            { g: PRIM.ico1(), c: pri, p: [0, 1.18, 0], s: [0.90, 0.84, 0.86] },
            // Coral tiara spikes
            { g: PRIM.cone(4), c: 0xff6b8b, p: [-0.28, 1.64, 0.06], r: [0, 0, 0.38], s: [0.18, 0.46, 0.18] },
            { g: PRIM.cone(4), c: 0xff6b8b, p: [0.28, 1.64, 0.06], r: [0, 0, -0.38], s: [0.18, 0.46, 0.18] },
            { g: PRIM.octa(), c: acc, p: [0, 1.72, 0.12], s: [0.24, 0.28, 0.24] },
          ],
          0.044
        );
        const visor = buildVisorGroup(1.14, 0.39, 0.54, 0.26, 0.85);
        const pearlStaff = buildPartMesh(
          [
            { g: PRIM.cyl(6), c: gold, p: [0.48, 0.68, 0.30], r: [Math.PI / 2, 0, 0], s: [0.12, 0.86, 0.12] },
            { g: PRIM.ico1(), c: 0x8ef7ff, p: [0.48, 0.70, 0.78], s: [0.36, 0.36, 0.36] },
          ],
          0.036,
          true,
          0x63f5d0,
          0.28
        );
        body.add(torso, head, visor, pearlStaff);
      } else {
        // Tritón Lancero / Coloso de Coral: aquamarine finned helm + coral-gold pauldrons + three-pronged golden trident!
        const torso = buildPartMesh(
          [
            { g: PRIM.box(), c: pri, p: [0, 0.58, 0], s: [0.84, 0.58, 0.64] },
            { g: PRIM.box(), c: gold, p: [0, 0.42, 0], s: [0.86, 0.14, 0.66] },
            { g: PRIM.cone(4), c: 0xff6b8b, p: [-0.52, 0.86, 0], r: [0, 0, 0.48], s: [0.26, 0.46, 0.34] },
            { g: PRIM.cone(4), c: 0xff6b8b, p: [0.52, 0.86, 0], r: [0, 0, -0.48], s: [0.26, 0.46, 0.34] },
          ],
          0.042
        );
        const head = buildPartMesh(
          [
            { g: PRIM.ico1(), c: pri, p: [0, 1.18, 0], s: [0.94, 0.86, 0.88] },
            // Dorsal ocean fin crest atop helmet
            { g: PRIM.cone(4), c: 0x63f5d0, p: [0, 1.66, -0.04], r: [-0.24, 0, 0], s: [0.22, 0.52, 0.62] },
          ],
          0.044
        );
        const visor = buildVisorGroup(1.15, 0.40, 0.58, 0.27, 0.88);
        // Three-pronged golden Atlantean trident!
        const trident = buildPartMesh(
          [
            { g: PRIM.cyl(6), c: gold, p: [0.52, 0.64, 0.34], r: [Math.PI / 2, 0, 0], s: [0.12, 0.96, 0.12] },
            { g: PRIM.box(), c: gold, p: [0.52, 0.64, 0.80], s: [0.46, 0.12, 0.12] },
            { g: PRIM.cone(4), c: 0x63f5d0, p: [0.52, 0.64, 1.04], r: [Math.PI / 2, 0, 0], s: [0.16, 0.42, 0.16] },
            { g: PRIM.cone(4), c: gold, p: [0.34, 0.64, 0.98], r: [Math.PI / 2, 0, 0], s: [0.12, 0.32, 0.12] },
            { g: PRIM.cone(4), c: gold, p: [0.70, 0.64, 0.98], r: [Math.PI / 2, 0, 0], s: [0.12, 0.32, 0.12] },
          ],
          0.034,
          true,
          0x63f5d0,
          0.2
        );
        body.add(torso, head, visor, trident);
      }
    } else if (theme === 'japan') {
      const gold = 0xf2c14e;
      const steel = 0xeef5fc;
      if (isArcher) {
        // Arquero Yumi / Onmyōji de Talismanes: wide straw kasa / tall eboshi spirit cap + yumi bow or glowing ofuda talisman staff!
        const isCaster = Boolean(enemyDef.ringBurstCount);
        const torso = buildPartMesh(
          [
            { g: PRIM.cyl(7, 0.40, 0.56), c: pri, p: [0, 0.56, 0], s: [0.84, 0.62, 0.70] },
            { g: PRIM.box(), c: acc, p: [0, 0.44, 0], s: [0.86, 0.16, 0.72] },
            { g: PRIM.box(), c: gold, p: [0, 0.66, 0.34], s: [0.26, 0.44, 0.08] },
          ],
          0.042
        );
        const head = buildPartMesh(
          isCaster
            ? [
                { g: PRIM.ico1(), c: pri, p: [0, 1.18, 0], s: [0.88, 0.82, 0.86] },
                // Tall lacquered black-and-gold Onmyōji eboshi hat + floating ofuda talisman!
                { g: PRIM.box(), c: 0x241926, p: [0, 1.72, -0.04], r: [-0.14, 0, 0], s: [0.44, 0.68, 0.48] },
                { g: PRIM.box(), c: gold, p: [0, 1.54, 0.22], s: [0.46, 0.12, 0.10] },
              ]
            : [
                { g: PRIM.ico1(), c: pri, p: [0, 1.16, 0], s: [0.88, 0.80, 0.84] },
                // Iconic wide conical Japanese Kasa bamboo hat!
                { g: PRIM.cone(8), c: 0xd9b36c, p: [0, 1.62, 0], s: [1.56, 0.46, 1.56] },
                { g: PRIM.cyl(8), c: acc, p: [0, 1.46, 0], s: [0.86, 0.10, 0.86] },
              ],
          0.044
        );
        const visor = buildVisorGroup(1.13, 0.39, 0.54, 0.25, 0.85);
        const weapon = isCaster
          ? buildPartMesh(
              [
                { g: PRIM.cyl(6), c: 0x3b2c38, p: [0.50, 0.84, 0.32], r: [0.22, 0, 0], s: [0.11, 1.18, 0.11] },
                { g: PRIM.box(), c: 0x63f5d0, p: [0.50, 1.44, 0.44], s: [0.28, 0.42, 0.08] },
                { g: PRIM.box(), c: gold, p: [0.50, 1.44, 0.48], s: [0.16, 0.22, 0.06] },
              ],
              0.034,
              true,
              0x63f5d0,
              0.3
            )
          : buildPartMesh(
              [
                // Tall asymmetrical Japanese Yumi longbow!
                { g: PRIM.cyl(6), c: 0x6b3a24, p: [0.50, 0.78, 0.42], s: [0.10, 1.32, 0.10] },
                { g: PRIM.box(), c: acc, p: [0.50, 0.70, 0.56], s: [0.10, 0.10, 0.64] },
              ],
              0.034
            );
        body.add(torso, head, visor, weapon);
      } else {
        // Ronin Ashigaru / Shōgun Carmesí: lacquered samurai dō armor + kabuto helmet with sweeping golden kuwagata crescent horns + katana!
        const torso = buildPartMesh(
          [
            { g: PRIM.box(), c: pri, p: [0, 0.58, 0], s: [0.86, 0.58, 0.64] },
            { g: PRIM.box(), c: 0x241926, p: [0, 0.40, 0], s: [0.90, 0.16, 0.68] },
            // Layered samurai sode shoulder plates!
            { g: PRIM.box(), c: pri, p: [-0.54, 0.76, 0], r: [0, 0, 0.24], s: [0.28, 0.40, 0.52] },
            { g: PRIM.box(), c: pri, p: [0.54, 0.76, 0], r: [0, 0, -0.24], s: [0.28, 0.40, 0.52] },
            { g: PRIM.box(), c: gold, p: [-0.56, 0.88, 0], r: [0, 0, 0.24], s: [0.30, 0.10, 0.54] },
            { g: PRIM.box(), c: gold, p: [0.56, 0.88, 0], r: [0, 0, -0.24], s: [0.30, 0.10, 0.54] },
          ],
          0.042
        );
        const head = buildPartMesh(
          [
            { g: PRIM.ico1(), c: 0x241926, p: [0, 1.18, 0], s: [0.92, 0.84, 0.88] },
            // Samurai kabuto dome & flared neck guard (shikoro)
            { g: PRIM.cyl(8, 0.58, 0.48), c: pri, p: [0, 1.38, -0.06], s: [1.14, 0.36, 1.14] },
            // Iconic sweeping golden crescent Kuwagata horns on kabuto front!
            { g: PRIM.cone(4), c: gold, p: [-0.34, 1.78, 0.28], r: [0.18, 0, 0.46], s: [0.18, 0.62, 0.14] },
            { g: PRIM.cone(4), c: gold, p: [0.34, 1.78, 0.28], r: [0.18, 0, -0.46], s: [0.18, 0.62, 0.14] },
            { g: PRIM.cyl(6), c: gold, p: [0, 1.56, 0.42], r: [Math.PI / 2, 0, 0], s: [0.22, 0.08, 0.22] },
          ],
          0.044
        );
        const visor = buildVisorGroup(1.14, 0.40, 0.58, 0.26, 0.88);
        // Gleaming long samurai Katana with golden tsuba handguard!
        const katana = buildPartMesh(
          [
            { g: PRIM.cyl(5), c: 0x241926, p: [0.54, 0.62, 0.10], r: [Math.PI / 2, 0, 0], s: [0.10, 0.32, 0.10] },
            { g: PRIM.cyl(8), c: gold, p: [0.54, 0.62, 0.28], r: [Math.PI / 2, 0, 0], s: [0.26, 0.08, 0.26] },
            { g: PRIM.box(), c: steel, p: [0.54, 0.65, 0.78], s: [0.09, 0.16, 0.96] },
          ],
          0.034
        );
        body.add(torso, head, visor, katana);
      }
    } else if (theme === 'olympus') {
      const marble = 0xf4ecd8;
      const marbleShade = 0xd6c7a8;
      const gold = 0xf2c14e;
      const sunHi = 0xfff3b0;
      const bronze = 0xb8732a;
      if (isArcher) {
        // Arquero del Olimpo / Tirador Helios: sunlit Greek chiton + Apollo laurel-sunburst crown + golden reflex bow!
        const torso = buildPartMesh(
          [
            { g: PRIM.cyl(7, 0.40, 0.50), c: pri, p: [0, 0.56, 0], s: [0.80, 0.60, 0.66] },
            // Diagonal Olympic golden sash across chiton & belted waist
            { g: PRIM.box(), c: gold, p: [0, 0.40, 0], s: [0.82, 0.14, 0.64] },
            { g: PRIM.box(), c: acc, p: [0, 0.62, 0.30], r: [0, 0, -0.58], s: [0.16, 0.58, 0.10] },
            // Marble-and-gold shoulder clasp
            { g: PRIM.octa(), c: marble, p: [-0.36, 0.80, 0.16], s: [0.22, 0.22, 0.22] },
            { g: PRIM.octa(), c: gold, p: [0.36, 0.80, 0.16], s: [0.22, 0.22, 0.22] },
            // Golden quiver of solar arrows on back
            { g: PRIM.cyl(6), c: bronze, p: [-0.14, 0.72, -0.36], r: [0.22, 0, 0.32], s: [0.22, 0.54, 0.22] },
            { g: PRIM.cone(4), c: sunHi, p: [-0.20, 1.02, -0.40], s: [0.24, 0.20, 0.24] },
            ...(enemyDef.isElite
              ? [
                  // Tirador Helios: radiant golden sunburst halo ring mounted behind shoulders!
                  { g: PRIM.torus(10, 0.10), c: gold, p: [0, 1.18, -0.40], s: [0.98, 0.98, 0.38] },
                  { g: PRIM.cone(4), c: sunHi, p: [0, 1.72, -0.40], s: [0.18, 0.34, 0.14] },
                  { g: PRIM.cone(4), c: sunHi, p: [-0.52, 1.44, -0.40], r: [0, 0, 0.78], s: [0.16, 0.30, 0.14] },
                  { g: PRIM.cone(4), c: sunHi, p: [0.52, 1.44, -0.40], r: [0, 0, -0.78], s: [0.16, 0.30, 0.14] },
                ]
              : []),
          ],
          0.042
        );
        const head = buildPartMesh(
          [
            { g: PRIM.ico1(), c: pri, p: [0, 1.16, 0], s: [0.92, 0.86, 0.88] },
            // Golden Olympic laurel-sunburst diadem & crest rays
            { g: PRIM.torus(8, 0.12), c: gold, p: [0, 1.46, 0], r: [Math.PI / 2, 0, 0], s: [0.92, 0.92, 0.92] },
            { g: PRIM.cone(4), c: sunHi, p: [0, 1.74, 0.10], r: [0.18, 0, 0], s: [0.20, 0.42, 0.18] },
            { g: PRIM.cone(4), c: gold, p: [-0.30, 1.66, 0.04], r: [0.12, 0, 0.45], s: [0.16, 0.34, 0.16] },
            { g: PRIM.cone(4), c: gold, p: [0.30, 1.66, 0.04], r: [0.12, 0, -0.45], s: [0.16, 0.34, 0.16] },
          ],
          0.044
        );
        const visor = buildVisorGroup(1.12, 0.38, 0.54, 0.28, 0.86);
        // Sweeping Golden Olympic Reflex Bow + glowing solar arrow
        const bow = buildPartMesh(
          [
            { g: PRIM.box(), c: bronze, p: [0.46, 0.66, 0.28], s: [0.14, 0.16, 0.58] },
            { g: PRIM.box(), c: gold, p: [0.46, 0.66, 0.52], r: [0, 0.26, 0], s: [0.38, 0.11, 0.12] },
            { g: PRIM.box(), c: gold, p: [0.46, 0.66, 0.52], r: [0, -0.26, 0], s: [0.38, 0.11, 0.12] },
            { g: PRIM.cone(4), c: sunHi, p: [0.46, 0.68, 0.74], r: [Math.PI / 2, 0, 0], s: [0.16, 0.32, 0.16] },
          ],
          0.036
        );
        body.add(torso, head, visor, bow);
      } else {
        // Hoplita Solar / Guardián de Mármol: Corinthian plumed bronze/marble helm, embossed sunburst Aspis shield & Dory spear!
        const isMarbleGuard = enemyDef.isElite;
        const armorBase = isMarbleGuard ? marble : pri;
        const plumeCol = isMarbleGuard ? pri : gold;
        const torso = buildPartMesh(
          [
            { g: PRIM.box(), c: armorBase, p: [0, 0.58, 0], s: [0.84, 0.58, 0.62] },
            // Greek pteruges skirt trim & golden belt
            { g: PRIM.box(), c: isMarbleGuard ? pri : bronze, p: [0, 0.38, 0], s: [0.86, 0.18, 0.64] },
            { g: PRIM.box(), c: gold, p: [0, 0.48, 0], s: [0.88, 0.10, 0.66] },
            // Sunburst medallion on chest cuirass
            { g: PRIM.octa(), c: gold, p: [0, 0.68, 0.32], s: [0.28, 0.28, 0.14] },
            // Classical sculpted pauldrons (carved ivory marble on Guardián de Mármol, golden bronze on Hoplita!)
            { g: PRIM.box(), c: isMarbleGuard ? marbleShade : gold, p: [-0.52, 0.78, 0], r: [0, 0, 0.22], s: [0.26, 0.28, 0.48] },
            { g: PRIM.box(), c: isMarbleGuard ? marbleShade : gold, p: [0.52, 0.78, 0], r: [0, 0, -0.22], s: [0.26, 0.28, 0.48] },
            // Iconic round Greek Aspis Hoplite Shield with golden rim & sunburst boss!
            { g: PRIM.cyl(10), c: gold, p: [-0.54, 0.64, 0.16], r: [0, 0, Math.PI / 2], s: [0.68, 0.14, 0.68] },
            { g: PRIM.cyl(10), c: pri, p: [-0.59, 0.64, 0.16], r: [0, 0, Math.PI / 2], s: [0.50, 0.10, 0.50] },
            { g: PRIM.octa(), c: sunHi, p: [-0.65, 0.64, 0.16], s: [0.14, 0.24, 0.24] },
          ],
          0.042
        );
        const head = buildPartMesh(
          [
            // Corinthian helmet dome (bronze-crimson for Hoplita, gleaming ivory marble for Guardián de Mármol)
            { g: PRIM.ico1(), c: isMarbleGuard ? marble : pri, p: [0, 1.18, 0], s: [0.96, 0.88, 0.92] },
            // Golden brow band
            { g: PRIM.box(), c: gold, p: [0, 1.38, 0.32], s: [0.72, 0.12, 0.26] },
            // Sweeping tall Spartan Corinthian horsehair crest plume!
            { g: PRIM.box(), c: gold, p: [0, 1.62, -0.02], s: [0.16, 0.22, 0.52] },
            { g: PRIM.box(), c: plumeCol, p: [0, 1.78, -0.08], r: [-0.14, 0, 0], s: [0.20, 0.28, 0.84] },
            { g: PRIM.box(), c: acc, p: [0, 1.60, -0.52], r: [-0.55, 0, 0], s: [0.18, 0.38, 0.20] },
          ],
          0.044
        );
        const visor = buildVisorGroup(1.14, 0.39, 0.58, 0.28, 0.88);
        // Gleaming Greek Dory Solar Spear!
        const spear = buildPartMesh(
          [
            { g: PRIM.cyl(5), c: bronze, p: [0.54, 0.64, 0.18], r: [Math.PI / 2, 0, 0], s: [0.10, 0.92, 0.10] },
            { g: PRIM.cyl(6), c: gold, p: [0.54, 0.64, 0.64], r: [Math.PI / 2, 0, 0], s: [0.18, 0.12, 0.18] },
            { g: PRIM.cone(4), c: sunHi, p: [0.54, 0.64, 0.92], r: [Math.PI / 2, 0, 0], s: [0.22, 0.52, 0.22] },
          ],
          0.036
        );
        body.add(torso, head, visor, spear);
      }
    } else if (isArcher) {
      // Chunky Hooded Ranger + Oversized Crossbow/Bow
      const torso = buildPartMesh(
        [
          { g: PRIM.cyl(7, 0.40, 0.48), c: pri, p: [0, 0.56, 0], s: [0.76, 0.58, 0.64] },
          { g: PRIM.box(), c: DARK_NAVY_HEX, p: [0, 0.42, 0], s: [0.74, 0.16, 0.58] },
          // Quiver on back
          { g: PRIM.cyl(6), c: 0x7e5336, p: [-0.14, 0.72, -0.36], r: [0.2, 0, 0.3], s: [0.22, 0.52, 0.22] },
          { g: PRIM.cone(4), c: acc, p: [-0.20, 1.00, -0.40], s: [0.22, 0.18, 0.22] },
        ],
        0.042
      );
      const head = buildPartMesh(
        [
          { g: PRIM.ico1(), c: pri, p: [0, 1.16, 0], s: [0.92, 0.86, 0.88] },
          { g: PRIM.cone(6), c: acc, p: [0, 1.62, -0.06], r: [-0.22, 0, 0], s: [0.68, 0.48, 0.68] },
        ],
        0.044
      );
      const visor = buildVisorGroup(1.12, 0.38, 0.54, 0.28, 0.85);
      const bow = buildPartMesh(
        [
          { g: PRIM.box(), c: DARK_NAVY_HEX, p: [0.46, 0.66, 0.30], s: [0.16, 0.18, 0.66] },
          { g: PRIM.box(), c: acc, p: [0.46, 0.66, 0.54], s: [0.62, 0.12, 0.14] },
        ],
        0.036
      );
      body.add(torso, head, visor, bow);
    } else {
      // Chunky Armored Melee Sentinel + Heavy Axe/Blade
      const torso = buildPartMesh(
        [
          { g: PRIM.box(), c: pri, p: [0, 0.58, 0], s: [0.80, 0.56, 0.60] },
          { g: PRIM.box(), c: DARK_NAVY_HEX, p: [0, 0.40, 0], s: [0.82, 0.18, 0.62] },
          { g: PRIM.box(), c: acc, p: [0, 0.66, 0.30], s: [0.40, 0.22, 0.10] },
          // Small buckler on left arm
          { g: PRIM.cyl(6), c: acc, p: [-0.48, 0.62, 0.16], r: [0, 0, Math.PI / 2], s: [0.44, 0.14, 0.44] },
        ],
        0.042
      );
      const head = buildPartMesh(
        [
          { g: PRIM.ico1(), c: pri, p: [0, 1.18, 0], s: [0.96, 0.88, 0.92] },
          { g: PRIM.box(), c: acc, p: [0, 1.62, 0], s: [0.18, 0.28, 0.64] },
        ],
        0.044
      );
      const visor = buildVisorGroup(1.14, 0.39, 0.58, 0.28, 0.88);
      const blade = buildPartMesh(
        [
          { g: PRIM.box(), c: DARK_NAVY_HEX, p: [0.52, 0.62, 0.18], s: [0.14, 0.16, 0.34] },
          { g: PRIM.box(), c: acc, p: [0.52, 0.66, 0.64], s: [0.18, 0.28, 0.72] },
        ],
        0.036
      );
      body.add(torso, head, visor, blade);
    }
  }

  // Elite golden faceted crown horns (fitted cleanly to frog, quadruped hound, & overhead-orb silhouettes)
  if (enemyDef.isElite) {
    let crownParts;
    if (enemyDef.id === 'spore_elite_leaper') {
      // Rey Sapo Micelial: royal frog crown perched right between its bulging eyes!
      crownParts = [
        { g: PRIM.cone(4), c: 0xffd15c, p: [-0.22, 1.12, 0.30], r: [0.15, 0, 0.32], s: [0.18, 0.34, 0.18] },
        { g: PRIM.cone(4), c: 0xffd15c, p: [0.22, 1.12, 0.30], r: [0.15, 0, -0.32], s: [0.18, 0.34, 0.18] },
        { g: PRIM.octa(), c: 0xfff3c8, p: [0, 1.24, 0.34], s: [0.22, 0.24, 0.22] },
      ];
    } else if (enemyDef.id === 'necro_elite_leaper') {
      // Alfa Espectral de la Cripta: crown mounted atop the forward hound skull!
      crownParts = [
        { g: PRIM.cone(4), c: 0xffd15c, p: [-0.22, 1.26, 0.62], r: [0.18, 0, 0.32], s: [0.18, 0.36, 0.18] },
        { g: PRIM.cone(4), c: 0xffd15c, p: [0.22, 1.26, 0.62], r: [0.18, 0, -0.32], s: [0.18, 0.36, 0.18] },
        { g: PRIM.octa(), c: 0xfff3c8, p: [0, 1.38, 0.68], s: [0.22, 0.24, 0.22] },
      ];
    } else if (enemyDef.id === 'spore_elite_thrower' || enemyDef.id === 'cyber_elite_thrower') {
      // Wide crown framing the overhead floating mortar orb cleanly without clipping
      crownParts = [
        { g: PRIM.cone(4), c: 0xffd15c, p: [-0.42, 1.64, 0.08], r: [0, 0, 0.42], s: [0.20, 0.38, 0.20] },
        { g: PRIM.cone(4), c: 0xffd15c, p: [0.42, 1.64, 0.08], r: [0, 0, -0.42], s: [0.20, 0.38, 0.20] },
        { g: PRIM.octa(), c: 0xfff3c8, p: [0, 1.64, 0.34], s: [0.22, 0.24, 0.22] },
      ];
    } else {
      crownParts = [
        { g: PRIM.cone(4), c: 0xffd15c, p: [-0.30, 1.72, 0.04], r: [0, 0, 0.35], s: [0.22, 0.40, 0.22] },
        { g: PRIM.cone(4), c: 0xffd15c, p: [0.30, 1.72, 0.04], r: [0, 0, -0.35], s: [0.22, 0.40, 0.22] },
        { g: PRIM.octa(), c: 0xfff3c8, p: [0, 1.84, 0.08], s: [0.24, 0.26, 0.24] },
      ];
    }
    const crown = buildPartMesh(crownParts, 0.036);
    body.add(crown);
  }

  // Telegraph attack windup ring (coral-red)
  const teleMat = new THREE.MeshBasicMaterial({
    color: 0xff3b54,
    transparent: true,
    opacity: 0,
    depthWrite: false,
  });
  const telegraphRing = new THREE.Mesh(
    cachedGeometry('enemy_tele_ring', () => new THREE.RingGeometry(0.62, 0.88, 24)),
    teleMat
  );
  telegraphRing.scale.setScalar(scale);
  telegraphRing.rotation.x = -Math.PI / 2;
  telegraphRing.position.y = 0.065;
  telegraphRing.userData.noFlash = true;
  root.add(telegraphRing);

  // Seleneira passive cover-detection ring
  const detectMat = new THREE.MeshBasicMaterial({
    color: 0x6ae8cf,
    transparent: true,
    opacity: 0,
    depthWrite: false,
  });
  const detectRing = new THREE.Mesh(
    cachedGeometry('enemy_detect_ring', () => new THREE.RingGeometry(0.84, 1.0, 20)),
    detectMat
  );
  detectRing.scale.setScalar(scale);
  detectRing.rotation.x = -Math.PI / 2;
  detectRing.position.y = 0.085;
  detectRing.userData.noFlash = true;
  root.add(detectRing);

  // Crisp outlined overhead HP bar (keeps exact width math for enemiesAI.js with cached geometries & shared materials!)
  const sKey = scale.toFixed(2);
  const hpBg = new THREE.Mesh(
    cachedGeometry(`enemy_hp_bg_${sKey}`, () => new THREE.PlaneGeometry(1.14 * scale, 0.17)),
    HP_BG_MAT
  );
  hpBg.position.set(0, 2.02 * scale, 0);
  hpBg.userData.noFlash = true;

  const hpTrack = new THREE.Mesh(
    cachedGeometry(`enemy_hp_track_${sKey}`, () => new THREE.PlaneGeometry(1.04 * scale, 0.10)),
    HP_TRACK_MAT
  );
  hpTrack.position.z = 0.005;
  hpTrack.userData.noFlash = true;
  hpBg.add(hpTrack);

  const hpFill = new THREE.Mesh(
    cachedGeometry(`enemy_hp_fill_${sKey}`, () => new THREE.PlaneGeometry(1.02 * scale, 0.095)),
    enemyDef.isElite ? HP_FILL_ELITE_MAT : HP_FILL_NORMAL_MAT
  );
  hpFill.position.z = 0.012;
  hpFill.userData.noFlash = true;
  hpBg.add(hpFill);
  root.add(hpBg);

  if (!MODEL_QUALITY_FLAGS.enemyCastShadow) {
    body.traverse((obj) => {
      if (obj.isMesh) obj.castShadow = false;
    });
  }

  return { root, body, shadow, telegraphRing, detectRing, hpBg, hpFill, runeCoreGroup, heldOrb };
}

const PREWARMED_ENEMY_IDS = new Set();

/**
 * Pre-builds and caches merged GPU geometries + shared materials for a biome's enemy pool
 * during floor/room transitions so enemy waves spawn in <0.5ms with zero first-wave frame spikes.
 */
export function prewarmEnemyTemplates(enemyDefs = []) {
  for (const def of enemyDefs) {
    if (!def || !def.id || PREWARMED_ENEMY_IDS.has(def.id)) continue;
    PREWARMED_ENEMY_IDS.add(def.id);
    const tmp = createEnemyModel(def);
    disposeObjectResources(tmp.root);
  }
}

// ==================== 6 TOWERING CHUNKY LOW-POLY BOSSES ====================

/**
 * Builds 6 unique towering chunky low-poly Boss models (1 per biome) with flat facets,
 * dark navy outlines, dark visors + glowing cream eyes, and orbiting relics.
 */
export function createBossModel(bossDef) {
  const root = new THREE.Group();
  const body = new THREE.Group();
  root.add(body);

  // Crisp giant ground ring under boss
  const footMat = new THREE.MeshBasicMaterial({
    map: getFootRingTexture('#ff6b57', '#1b2633'),
    transparent: true,
    opacity: 0.82,
    depthWrite: false,
  });
  const shadow = new THREE.Mesh(new THREE.PlaneGeometry(bossDef.radius * 2.35, bossDef.radius * 2.35), footMat);
  shadow.rotation.x = -Math.PI / 2;
  shadow.position.y = 0.04;
  shadow.userData.noFlash = true;
  root.add(shadow);

  const orbiters = new THREE.Group();
  body.add(orbiters);

  let dragonSegments = null;
  let dragonPearl = null;

  const pri = bossDef.primaryHex;
  const sec = bossDef.secondaryHex;
  const acc = bossDef.accentHex;

  if (bossDef.id === 'boss_helios') {
    // HELIOS-REX: Chunky Golden Solar Colossus with spiked sun halo & 3-eyed visor
    const torso = buildPartMesh(
      [
        { g: PRIM.box(), c: DARK_NAVY_HEX, p: [-0.65, 0.35, 0], s: [0.68, 0.62, 0.80] },
        { g: PRIM.box(), c: DARK_NAVY_HEX, p: [0.65, 0.35, 0], s: [0.68, 0.62, 0.80] },
        { g: PRIM.cyl(8, 0.50, 0.56), c: pri, p: [0, 1.35, 0], s: [2.10, 1.50, 1.75] },
        { g: PRIM.box(), c: sec, p: [0, 1.40, 0.82], s: [1.10, 0.82, 0.30] },
        { g: PRIM.dodeca(), c: sec, p: [-1.35, 1.85, 0], s: [0.95, 0.90, 0.95] },
        { g: PRIM.dodeca(), c: sec, p: [1.35, 1.85, 0], s: [0.95, 0.90, 0.95] },
      ],
      0.075
    );
    const head = buildPartMesh(
      [
        { g: PRIM.ico1(), c: pri, p: [0, 2.75, 0], s: [1.95, 1.72, 1.82] },
        // Spiky solar crown rays
        ...[0, 1, 2, 3, 4, 5].map((i) => {
          const a = (i / 6) * Math.PI * 2;
          return {
            g: PRIM.cone(4),
            c: i % 2 === 0 ? acc : sec,
            p: [Math.cos(a) * 0.85, 3.65, Math.sin(a) * 0.85],
            r: [Math.sin(a) * 0.45, 0, -Math.cos(a) * 0.45],
            s: [0.36, 0.88, 0.36],
          };
        }),
      ],
      0.075
    );
    const visor = buildVisorGroup(2.70, 0.86, 1.25, 0.52, 1.35, 3);
    body.add(torso, head, visor);

    // Orbiting sun crystals
    for (let i = 0; i < 4; i++) {
      const a = (i / 4) * Math.PI * 2;
      const orb = buildPartMesh([{ g: PRIM.octa(), c: i % 2 === 0 ? acc : sec, s: [0.68, 0.84, 0.68] }], 0.055);
      orb.position.set(Math.cos(a) * 2.2, 2.0, Math.sin(a) * 2.2);
      orbiters.add(orb);
    }
  } else if (bossDef.id === 'boss_boreas') {
    // BÓREAS-KRON: Towering Glacier Ice Titan with jagged crystal shoulders, frosted ice-crown & orbiting glacial shards
    const torso = buildPartMesh(
      [
        { g: PRIM.box(), c: sec, p: [-0.68, 0.36, 0], s: [0.72, 0.64, 0.82] },
        { g: PRIM.box(), c: sec, p: [0.68, 0.36, 0], s: [0.72, 0.64, 0.82] },
        { g: PRIM.cyl(6, 0.56, 0.48), c: pri, p: [0, 1.42, 0], s: [2.20, 1.56, 1.80] },
        // Glowing frost heart core on chest
        { g: PRIM.octa(), c: acc, p: [0, 1.48, 0.88], s: [0.92, 1.08, 0.42] },
        // Massive jagged glacier pauldrons
        { g: PRIM.cone(5), c: acc, p: [-1.42, 2.18, 0], r: [0, 0, 0.42], s: [0.82, 1.45, 0.82] },
        { g: PRIM.cone(5), c: acc, p: [1.42, 2.18, 0], r: [0, 0, -0.42], s: [0.82, 1.45, 0.82] },
        { g: PRIM.dodeca(), c: sec, p: [-1.26, 1.66, 0], s: [0.92, 0.84, 0.92] },
        { g: PRIM.dodeca(), c: sec, p: [1.26, 1.66, 0], s: [0.92, 0.84, 0.92] },
      ],
      0.075,
      true,
      0x4cc9f0,
      0.12
    );
    const head = buildPartMesh(
      [
        { g: PRIM.ico1(), c: pri, p: [0, 2.82, 0], s: [1.94, 1.66, 1.80] },
        // Jagged 5-spire winter glacier crown
        { g: PRIM.cone(4), c: acc, p: [0, 3.92, 0.12], s: [0.48, 1.25, 0.48] },
        { g: PRIM.cone(4), c: acc, p: [-0.66, 3.72, 0.04], r: [0, 0, 0.32], s: [0.38, 0.98, 0.38] },
        { g: PRIM.cone(4), c: acc, p: [0.66, 3.72, 0.04], r: [0, 0, -0.32], s: [0.38, 0.98, 0.38] },
        { g: PRIM.cone(4), c: sec, p: [-0.95, 3.36, -0.18], r: [-0.25, 0, 0.58], s: [0.34, 0.84, 0.34] },
        { g: PRIM.cone(4), c: sec, p: [0.95, 3.36, -0.18], r: [-0.25, 0, -0.58], s: [0.34, 0.84, 0.34] },
      ],
      0.075,
      true,
      0x72efdd,
      0.1
    );
    const visor = buildVisorGroup(2.74, 0.86, 1.24, 0.50, 1.35, 3);
    body.add(torso, head, visor);

    // 4 Orbiting jagged ice prism crystals
    for (let i = 0; i < 4; i++) {
      const a = (i / 4) * Math.PI * 2;
      const iceShard = buildPartMesh(
        [{ g: PRIM.cone(4), c: i % 2 === 0 ? acc : pri, s: [0.62, 1.18, 0.62] }],
        0.055,
        true,
        0x6ce8ff,
        0.2
      );
      iceShard.position.set(Math.cos(a) * 2.3, 2.05, Math.sin(a) * 2.3);
      orbiters.add(iceShard);
    }
  } else if (bossDef.id === 'boss_mycelia') {
    // MYCELIA: Giant Chunky Lavender & Emerald Spore Empress with pleated mushroom cap
    const torso = buildPartMesh(
      [
        { g: PRIM.cyl(8, 0.46, 0.62), c: 0xefe3c8, p: [0, 1.10, 0], s: [1.95, 1.85, 1.85] },
        { g: PRIM.cyl(8, 0.56, 0.44), c: pri, p: [0, 1.80, 0], s: [2.15, 0.42, 2.05] },
      ],
      0.075
    );
    const cap = buildPartMesh(
      [
        { g: PRIM.cone(8), c: sec, p: [0, 2.95, 0], s: [3.45, 1.45, 3.45] },
        { g: PRIM.cyl(8, 0.54, 0.54), c: acc, p: [0, 2.28, 0], s: [3.10, 0.24, 3.10] },
        // Cute chunky pastel mushroom cap spots
        ...[0, 1, 2, 3, 4].map((i) => {
          const a = (i / 5) * Math.PI * 2;
          return {
            g: PRIM.ico0(),
            c: acc,
            p: [Math.cos(a) * 1.05, 2.90, Math.sin(a) * 1.05],
            s: [0.52, 0.36, 0.52],
          };
        }),
      ],
      0.078
    );
    const visor = buildVisorGroup(1.42, 0.88, 1.15, 0.50, 1.35, 2);
    body.add(torso, cap, visor);

    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2;
      const spore = buildPartMesh([{ g: PRIM.ico0(), c: i % 2 === 0 ? acc : pri, s: [0.56, 0.56, 0.56] }], 0.05);
      spore.position.set(Math.cos(a) * 2.25, 1.85, Math.sin(a) * 2.25);
      orbiters.add(spore);
    }
  } else if (bossDef.id === 'boss_thanatos') {
    // THANATOS-REX: Spectral Crypt Reaper Sovereign with floating funerary mantle, bone ribcage, horned hood & 5 soul lanterns
    const bone = 0xeae3d2;
    const torso = buildPartMesh(
      [
        // Floating tattered crypt cloak (no heavy boots — hovers eerily!)
        { g: PRIM.cyl(8, 0.44, 0.72), c: pri, p: [0, 1.24, 0], s: [2.15, 1.88, 1.92] },
        // Ivory bone ribcage plates + glowing turquoise soul core
        { g: PRIM.box(), c: bone, p: [0, 1.66, 0.84], s: [1.26, 0.20, 0.22] },
        { g: PRIM.box(), c: bone, p: [0, 1.32, 0.88], s: [1.08, 0.18, 0.22] },
        { g: PRIM.box(), c: bone, p: [0, 1.00, 0.90], s: [0.88, 0.18, 0.22] },
        { g: PRIM.octa(), c: sec, p: [0, 1.46, 0.94], s: [0.76, 0.92, 0.40] },
        // Sweeping crypt-iron spiked pauldrons
        { g: PRIM.cone(5), c: bone, p: [-1.44, 2.04, 0], r: [0, 0, 0.65], s: [0.74, 1.18, 0.74] },
        { g: PRIM.cone(5), c: bone, p: [1.44, 2.04, 0], r: [0, 0, -0.65], s: [0.74, 1.18, 0.74] },
      ],
      0.076,
      true,
      0x45e8be,
      0.14
    );
    const head = buildPartMesh(
      [
        { g: PRIM.ico1(), c: pri, p: [0, 2.78, -0.04], s: [2.04, 1.72, 1.96] },
        // Pointed gothic reaper hood cowl + curved ivory bone horns
        { g: PRIM.cone(6), c: pri, p: [0, 3.74, -0.26], r: [-0.42, 0, 0], s: [1.56, 1.24, 1.56] },
        { g: PRIM.cone(5), c: bone, p: [-0.98, 3.48, 0.12], r: [0.18, 0, 0.56], s: [0.46, 1.28, 0.46] },
        { g: PRIM.cone(5), c: bone, p: [0.98, 3.48, 0.12], r: [0.18, 0, -0.56], s: [0.46, 1.28, 0.46] },
        { g: PRIM.octa(), c: sec, p: [0, 3.46, 0.66], s: [0.42, 0.52, 0.30] },
      ],
      0.076,
      true,
      0x5cf2c8,
      0.16
    );
    const visor = buildVisorGroup(2.70, 0.88, 1.22, 0.50, 1.38, 2);
    body.add(torso, head, visor);

    // 5 Orbiting spectral soul lanterns
    for (let i = 0; i < 5; i++) {
      const a = (i / 5) * Math.PI * 2;
      const lantern = buildPartMesh(
        [
          { g: PRIM.octa(), c: i % 2 === 0 ? sec : acc, s: [0.60, 0.78, 0.60] },
          { g: PRIM.box(), c: bone, p: [0, 0.44, 0], s: [0.42, 0.14, 0.42] },
        ],
        0.052,
        true,
        0x45e8be,
        0.28
      );
      lantern.position.set(Math.cos(a) * 2.38, 1.95, Math.sin(a) * 2.38);
      orbiters.add(lantern);
    }
  } else if (bossDef.id === 'boss_omega') {
    // OMEGA-PRIME: Floating Cyber-Titan Architect with titanium exo-wings, neon magenta reactor core & 4 plasma drones
    const titanium = 0x5c6991;
    const torso = buildPartMesh(
      [
        // Hovering angular exo-chassis (hover jets underneath)
        { g: PRIM.box(), c: pri, p: [0, 1.50, 0], s: [2.25, 1.66, 1.72] },
        { g: PRIM.box(), c: titanium, p: [0, 1.96, 0.04], s: [2.42, 0.42, 1.82] },
        { g: PRIM.cyl(6), c: acc, p: [-0.62, 0.56, 0], s: [0.62, 0.36, 0.62] },
        { g: PRIM.cyl(6), c: acc, p: [0.62, 0.56, 0], s: [0.62, 0.36, 0.62] },
        // Glowing neon magenta plasma reactor core
        { g: PRIM.octa(), c: sec, p: [0, 1.48, 0.92], s: [1.02, 1.06, 0.48] },
        { g: PRIM.torus(10, 0.11), c: acc, p: [0, 1.48, 0.90], s: [1.28, 1.28, 1.28] },
        // Sweeping cybernetic thruster exo-wings
        { g: PRIM.box(), c: titanium, p: [-1.85, 2.08, -0.22], r: [0, -0.25, 0.44], s: [1.45, 0.46, 0.36] },
        { g: PRIM.box(), c: titanium, p: [1.85, 2.08, -0.22], r: [0, 0.25, -0.44], s: [1.45, 0.46, 0.36] },
        { g: PRIM.cone(4), c: sec, p: [-2.42, 2.48, -0.30], r: [0, 0, 0.72], s: [0.46, 1.38, 0.28] },
        { g: PRIM.cone(4), c: sec, p: [2.42, 2.48, -0.30], r: [0, 0, -0.72], s: [0.46, 1.38, 0.28] },
      ],
      0.076,
      true,
      0xff4fd8,
      0.16
    );
    const head = buildPartMesh(
      [
        { g: PRIM.box(), c: pri, p: [0, 2.94, 0], s: [1.88, 1.38, 1.72] },
        { g: PRIM.box(), c: titanium, p: [0, 3.62, -0.05], s: [1.56, 0.28, 1.48] },
        // Twin cyber blade-antennas & central cyan holographic crown prism
        { g: PRIM.box(), c: acc, p: [-1.06, 3.48, 0], r: [0, 0, 0.22], s: [0.22, 1.18, 0.32] },
        { g: PRIM.box(), c: acc, p: [1.06, 3.48, 0], r: [0, 0, -0.22], s: [0.22, 1.18, 0.32] },
        { g: PRIM.octa(), c: sec, p: [0, 4.02, 0.16], s: [0.54, 0.64, 0.54] },
      ],
      0.076,
      true,
      0x4ceeff,
      0.18
    );
    const visor = buildVisorGroup(2.90, 0.88, 1.42, 0.48, 1.35, 3);
    body.add(torso, head, visor);

    // 4 Orbiting holographic plasma drones
    for (let i = 0; i < 4; i++) {
      const a = (i / 4) * Math.PI * 2;
      const drone = buildPartMesh(
        [
          { g: PRIM.box(), c: titanium, s: [0.68, 0.52, 0.68] },
          { g: PRIM.octa(), c: i % 2 === 0 ? acc : sec, p: [0, 0.42, 0], s: [0.44, 0.44, 0.44] },
        ],
        0.052,
        true,
        i % 2 === 0 ? 0x4ceeff : 0xff4fd8,
        0.3
      );
      drone.position.set(Math.cos(a) * 2.55, 2.1, Math.sin(a) * 2.55);
      orbiters.add(drone);
    }
  } else if (bossDef.id === 'miniboss_ignis_glacies') {
    // MINIBOSS 4-1: IGNIS-GLACIES (Split Twin-Element Colossus: Left Molten Fire / Right Sapphire Glacier!)
    const fireMain = 0xff5400;
    const fireGlow = 0xffe066;
    const iceMain = 0x38c9ff;
    const iceGlow = 0xd9fbff;
    const torso = buildPartMesh(
      [
        { g: PRIM.box(), c: 0x521810, p: [-0.62, 0.36, 0], s: [0.64, 0.64, 0.76] },
        { g: PRIM.box(), c: 0x164266, p: [0.62, 0.36, 0], s: [0.64, 0.64, 0.76] },
        { g: PRIM.box(), c: fireMain, p: [-0.54, 1.38, 0], s: [1.06, 1.46, 1.44] },
        { g: PRIM.box(), c: iceMain, p: [0.54, 1.38, 0], s: [1.06, 1.46, 1.44] },
        { g: PRIM.box(), c: 0xe8b648, p: [0, 1.38, 0.72], s: [0.22, 1.42, 0.18] },
        { g: PRIM.octa(), c: fireGlow, p: [-0.48, 1.46, 0.78], s: [0.42, 0.44, 0.24] },
        { g: PRIM.octa(), c: iceGlow, p: [0.48, 1.46, 0.78], s: [0.42, 0.44, 0.24] },
        { g: PRIM.dodeca(), c: 0xc42814, p: [-1.36, 1.88, 0], s: [0.92, 0.88, 0.92] },
        { g: PRIM.cone(5), c: fireGlow, p: [-1.52, 2.46, 0], r: [0, 0, 0.32], s: [0.44, 0.72, 0.44] },
        { g: PRIM.octa(), c: 0x1d6ea8, p: [1.36, 1.88, 0], s: [0.94, 0.96, 0.94] },
        { g: PRIM.cone(4), c: iceGlow, p: [1.52, 2.48, 0], r: [0, 0, -0.32], s: [0.42, 0.78, 0.42] },
      ],
      0.072
    );
    const head = buildPartMesh(
      [
        { g: PRIM.box(), c: fireMain, p: [-0.46, 2.74, 0], s: [0.94, 1.34, 1.48] },
        { g: PRIM.box(), c: iceMain, p: [0.46, 2.74, 0], s: [0.94, 1.34, 1.48] },
        { g: PRIM.cone(5), c: fireGlow, p: [-0.88, 3.68, 0.04], r: [0, 0, 0.48], s: [0.48, 1.18, 0.48] },
        { g: PRIM.cone(4), c: iceGlow, p: [0.88, 3.68, 0.04], r: [0, 0, -0.48], s: [0.46, 1.24, 0.46] },
        { g: PRIM.octa(), c: 0xe8b648, p: [0, 3.56, 0.22], s: [0.44, 0.56, 0.44] },
      ],
      0.074
    );
    const visor = buildVisorGroup(2.70, 0.78, 1.24, 0.48, 1.32, 2);
    body.add(torso, head, visor);

    for (let i = 0; i < 4; i++) {
      const a = (i / 4) * Math.PI * 2;
      const isFire = i % 2 === 0;
      const shard = buildPartMesh(
        [
          { g: PRIM.octa(), c: isFire ? fireMain : iceMain, s: [0.56, 0.88, 0.56] },
          { g: PRIM.torus(8, 0.12), c: isFire ? fireGlow : iceGlow, r: [Math.PI / 3, 0, 0], s: [0.68, 0.68, 0.68] },
        ],
        0.048
      );
      shard.position.set(Math.cos(a) * 2.45, 2.0, Math.sin(a) * 2.45);
      orbiters.add(shard);
    }
  } else if (bossDef.id === 'miniboss_veno_volt') {
    // MINIBOSS 4-2: VENO-VOLT (Levitating Bio-Electric Chimera: Poison Vats + Twin Brass Tesla Coils!)
    const poisonMain = 0x3bd66a;
    const violet = 0x9d4edd;
    const voltCyan = 0x38d9ff;
    const brass = 0xe8b648;
    const torso = buildPartMesh(
      [
        { g: PRIM.cone(7), c: 0x261a3b, p: [0, 0.65, 0], r: [Math.PI, 0, 0], s: [1.55, 1.05, 1.55] },
        { g: PRIM.cyl(8, 0.48, 0.56), c: 0x1c4738, p: [0, 1.50, 0], s: [1.85, 1.24, 1.50] },
        { g: PRIM.dodeca(), c: poisonMain, p: [0, 1.54, 0.72], s: [0.76, 0.76, 0.44] },
        { g: PRIM.torus(8, 0.12), c: brass, p: [0, 1.54, 0.78], s: [0.84, 0.84, 0.42] },
        { g: PRIM.cyl(7), c: poisonMain, p: [-1.25, 1.92, 0.08], s: [0.66, 0.96, 0.66] },
        { g: PRIM.cyl(7), c: brass, p: [-1.25, 2.44, 0.08], s: [0.74, 0.16, 0.74] },
        { g: PRIM.cyl(7), c: violet, p: [1.25, 1.92, 0.08], s: [0.66, 0.96, 0.66] },
        { g: PRIM.cyl(7), c: brass, p: [1.25, 2.44, 0.08], s: [0.74, 0.16, 0.74] },
        { g: PRIM.cyl(6), c: brass, p: [-0.95, 2.86, -0.52], r: [-0.18, 0, 0.18], s: [0.24, 1.48, 0.24] },
        { g: PRIM.torus(8, 0.14), c: voltCyan, p: [-1.06, 3.24, -0.60], r: [Math.PI / 2, 0, 0], s: [0.56, 0.56, 0.56] },
        { g: PRIM.octa(), c: 0xffe57f, p: [-1.14, 3.64, -0.64], s: [0.36, 0.42, 0.36] },
        { g: PRIM.cyl(6), c: brass, p: [0.95, 2.86, -0.52], r: [-0.18, 0, -0.18], s: [0.24, 1.48, 0.24] },
        { g: PRIM.torus(8, 0.14), c: voltCyan, p: [1.06, 3.24, -0.60], r: [Math.PI / 2, 0, 0], s: [0.56, 0.56, 0.56] },
        { g: PRIM.octa(), c: 0xffe57f, p: [1.14, 3.64, -0.64], s: [0.36, 0.42, 0.36] },
      ],
      0.072
    );
    const head = buildPartMesh(
      [
        { g: PRIM.ico1(), c: 0x2a1e47, p: [0, 2.74, 0.06], s: [1.72, 1.42, 1.62] },
        { g: PRIM.cone(5), c: voltCyan, p: [0, 3.64, 0.06], s: [0.64, 0.94, 0.64] },
        { g: PRIM.ico0(), c: poisonMain, p: [-0.52, 3.36, 0.14], s: [0.42, 0.42, 0.42] },
        { g: PRIM.ico0(), c: poisonMain, p: [0.52, 3.36, 0.14], s: [0.42, 0.42, 0.42] },
      ],
      0.074
    );
    const visor = buildVisorGroup(2.70, 0.84, 1.24, 0.46, 1.32, 3);
    body.add(torso, head, visor);

    for (let i = 0; i < 4; i++) {
      const a = (i / 4) * Math.PI * 2;
      const isPoison = i % 2 === 0;
      const orb = buildPartMesh(
        [
          { g: isPoison ? PRIM.dodeca() : PRIM.octa(), c: isPoison ? poisonMain : voltCyan, s: [0.58, 0.66, 0.58] },
          { g: PRIM.torus(8, 0.12), c: isPoison ? violet : 0xffe57f, r: [Math.PI / 3, 0, 0], s: [0.68, 0.68, 0.68] },
        ],
        0.048
      );
      orb.position.set(Math.cos(a) * 2.5, 2.05, Math.sin(a) * 2.5);
      orbiters.add(orb);
    }
  } else if (bossDef.id === 'boss_prisma_alchemos') {
    // FINAL BOSS 4-3: PRISMA-ALCHEMOS (Colossal Gilded Philosopher's Stone Arch-Construct + 4 Orbiting Elemental Monoliths!)
    const jade = 0x1e6b5e;
    const gold = 0xe8b648;
    const brightGold = 0xffe57f;
    const obsidian = 0x1a2633;
    const torso = buildPartMesh(
      [
        { g: PRIM.cone(8), c: obsidian, p: [0, 0.72, 0], r: [Math.PI, 0, 0], s: [1.75, 1.15, 1.75] },
        { g: PRIM.torus(10, 0.12), c: gold, p: [0, 0.96, 0], r: [Math.PI / 2, 0, 0], s: [1.85, 1.85, 1.85] },
        { g: PRIM.cyl(8, 0.52, 0.60), c: jade, p: [0, 1.66, 0], s: [2.20, 1.48, 1.80] },
        { g: PRIM.box(), c: gold, p: [0, 1.68, 0.88], s: [1.30, 0.96, 0.24] },
        { g: PRIM.octa(), c: 0x3ef0be, p: [0, 1.68, 1.04], s: [0.68, 0.78, 0.34] },
        { g: PRIM.octa(), c: brightGold, p: [0, 1.68, 1.16], s: [0.36, 0.42, 0.22] },
        { g: PRIM.box(), c: gold, p: [-1.62, 2.06, 0.12], r: [0, 0, 0.28], s: [0.88, 0.76, 1.05] },
        { g: PRIM.box(), c: gold, p: [1.62, 2.06, 0.12], r: [0, 0, -0.28], s: [0.88, 0.76, 1.05] },
        { g: PRIM.cone(4), c: 0x3ef0be, p: [-2.05, 2.52, 0.12], r: [0, 0, 0.55], s: [0.46, 0.92, 0.46] },
        { g: PRIM.cone(4), c: 0x3ef0be, p: [2.05, 2.52, 0.12], r: [0, 0, -0.55], s: [0.46, 0.92, 0.46] },
        { g: PRIM.torus(12, 0.09), c: brightGold, p: [0, 2.56, -0.96], s: [2.95, 2.95, 2.95] },
      ],
      0.078
    );
    const head = buildPartMesh(
      [
        { g: PRIM.ico1(), c: obsidian, p: [0, 3.04, 0], s: [1.92, 1.56, 1.78] },
        { g: PRIM.cone(4), c: gold, p: [0, 4.18, 0], s: [1.46, 1.44, 1.46] },
        { g: PRIM.octa(), c: brightGold, p: [0, 4.96, 0], s: [0.56, 0.68, 0.56] },
        { g: PRIM.cone(4), c: brightGold, p: [-0.94, 3.74, 0.12], r: [0, 0, 0.48], s: [0.44, 0.98, 0.44] },
        { g: PRIM.cone(4), c: brightGold, p: [0.94, 3.74, 0.12], r: [0, 0, -0.48], s: [0.44, 0.98, 0.44] },
      ],
      0.08
    );
    const visor = buildVisorGroup(2.96, 0.88, 1.38, 0.52, 1.42, 3);
    body.add(torso, head, visor);

    const elemMonoliths = [
      { core: 0xff5400, ring: 0xffe066, geo: PRIM.octa() },
      { core: 0x7ef5ff, ring: 0xd9fbff, geo: PRIM.octa() },
      { core: 0x56f07a, ring: 0xc77dff, geo: PRIM.dodeca() },
      { core: 0x38d9ff, ring: 0xffe57f, geo: PRIM.octa() },
    ];
    for (let i = 0; i < 4; i++) {
      const a = (i / 4) * Math.PI * 2;
      const em = elemMonoliths[i];
      const mono = buildPartMesh(
        [
          { g: em.geo, c: em.core, s: [0.68, 0.92, 0.68] },
          { g: PRIM.torus(8, 0.12), c: em.ring, r: [Math.PI / 3, 0, 0], s: [0.84, 0.84, 0.84] },
          { g: PRIM.torus(8, 0.10), c: brightGold, r: [Math.PI / 2, Math.PI / 4, 0], s: [0.98, 0.98, 0.98] },
        ],
        0.052
      );
      mono.position.set(Math.cos(a) * 2.85, 2.25, Math.sin(a) * 2.85);
      orbiters.add(mono);
    }
  } else if (bossDef.id === 'boss_anubis') {
    // ANUBIS-KHEP, Faraón de las Dunas: Obsidian-and-Gold Jackal Pharaoh with striped lapis-gold nemes, Sun-Disk crown & 4 orbiting golden mini-pyramids!
    const gold = 0xf2c14e;
    const brightGold = 0xffe57f;
    const lapis = 0x2889b0;
    const obsidian = 0x222036;
    const torso = buildPartMesh(
      [
        { g: PRIM.box(), c: obsidian, p: [-0.64, 0.36, 0], s: [0.68, 0.64, 0.80] },
        { g: PRIM.box(), c: obsidian, p: [0.64, 0.36, 0], s: [0.68, 0.64, 0.80] },
        { g: PRIM.cyl(8, 0.48, 0.56), c: obsidian, p: [0, 1.40, 0], s: [2.10, 1.56, 1.72] },
        // Broad pharaonic gold-lapis pectoral collar + glowing Ankh chest seal
        { g: PRIM.cyl(8, 0.66, 0.58), c: gold, p: [0, 1.92, 0.04], s: [2.25, 0.36, 1.85] },
        { g: PRIM.cyl(8, 0.62, 0.54), c: lapis, p: [0, 1.70, 0.06], s: [2.16, 0.22, 1.78] },
        { g: PRIM.box(), c: brightGold, p: [0, 1.32, 0.88], s: [0.24, 0.78, 0.16] },
        { g: PRIM.box(), c: brightGold, p: [0, 1.52, 0.88], s: [0.66, 0.20, 0.16] },
        { g: PRIM.torus(8, 0.14), c: acc, p: [0, 1.82, 0.90], s: [0.36, 0.42, 0.36] },
        // Stepped golden sandstone pauldrons
        { g: PRIM.box(), c: gold, p: [-1.42, 1.98, 0], r: [0, 0, 0.24], s: [0.88, 0.66, 1.02] },
        { g: PRIM.box(), c: gold, p: [1.42, 1.98, 0], r: [0, 0, -0.24], s: [0.88, 0.66, 1.02] },
        { g: PRIM.cone(4), c: acc, p: [-1.62, 2.52, 0], r: [0, 0, 0.36], s: [0.46, 0.68, 0.46] },
        { g: PRIM.cone(4), c: acc, p: [1.62, 2.52, 0], r: [0, 0, -0.36], s: [0.46, 0.68, 0.46] },
      ],
      0.075
    );
    const head = buildPartMesh(
      [
        // Sculpted obsidian jackal head + projecting snout
        { g: PRIM.ico1(), c: obsidian, p: [0, 2.86, 0], s: [1.72, 1.52, 1.78] },
        { g: PRIM.box(), c: obsidian, p: [0, 2.66, 0.94], s: [0.78, 0.56, 0.74] },
        // Sweeping striped gold & lapis pharaonic Nemes headdress wings!
        { g: PRIM.box(), c: gold, p: [-1.14, 2.56, -0.06], r: [0, 0, 0.24], s: [0.48, 1.48, 0.94] },
        { g: PRIM.box(), c: gold, p: [1.14, 2.56, -0.06], r: [0, 0, -0.24], s: [0.48, 1.48, 0.94] },
        { g: PRIM.box(), c: lapis, p: [-1.18, 2.68, 0.02], r: [0, 0, 0.24], s: [0.52, 0.28, 0.98] },
        { g: PRIM.box(), c: lapis, p: [1.18, 2.68, 0.02], r: [0, 0, -0.24], s: [0.52, 0.28, 0.98] },
        // Towering pointed Anubis jackal ears
        { g: PRIM.cone(4), c: obsidian, p: [-0.56, 4.10, -0.04], r: [-0.14, 0, 0.14], s: [0.46, 1.56, 0.42] },
        { g: PRIM.cone(4), c: obsidian, p: [0.56, 4.10, -0.04], r: [-0.14, 0, -0.14], s: [0.46, 1.56, 0.42] },
        { g: PRIM.cone(4), c: gold, p: [-0.56, 4.02, 0.14], r: [-0.14, 0, 0.14], s: [0.22, 1.05, 0.16] },
        { g: PRIM.cone(4), c: gold, p: [0.56, 4.02, 0.14], r: [-0.14, 0, -0.14], s: [0.22, 1.05, 0.16] },
        // Blazing Sun-Disk crown suspended between jackal ears!
        { g: PRIM.cyl(10), c: brightGold, p: [0, 4.08, 0.12], r: [Math.PI / 2, 0, 0], s: [0.96, 0.26, 0.96] },
        { g: PRIM.octa(), c: acc, p: [0, 3.50, 0.72], s: [0.36, 0.42, 0.24] },
      ],
      0.075,
      true,
      0xffb740,
      0.12
    );
    const visor = buildVisorGroup(2.82, 0.88, 1.18, 0.46, 1.32, 2);
    body.add(torso, head, visor);

    // 4 Orbiting Golden Mini-Pyramids with glowing lapis capstones!
    for (let i = 0; i < 4; i++) {
      const a = (i / 4) * Math.PI * 2;
      const pyr = buildPartMesh(
        [
          { g: PRIM.cone(4), c: gold, p: [0, 0, 0], r: [0, Math.PI / 4, 0], s: [0.76, 0.84, 0.76] },
          { g: PRIM.cone(4), c: acc, p: [0, 0.34, 0], r: [0, Math.PI / 4, 0], s: [0.34, 0.34, 0.34] },
        ],
        0.048,
        true,
        0xffc83b,
        0.22
      );
      pyr.position.set(Math.cos(a) * 2.45, 2.05, Math.sin(a) * 2.45);
      orbiters.add(pyr);
    }
  } else if (bossDef.id === 'boss_thalassos') {
    // THALASSOS-KRAKEN, Señor de Atlántida: Deep-Sea Kraken Sea-King with sweeping bioluminescent tentacles, coral shoulders, trident crown & 5 Abyssal Pearls!
    const gold = 0xf2c14e;
    const coral = 0xff6b8b;
    const aqua = 0x63f5d0;
    const tentacleParts = [];
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2;
      const tx = Math.cos(a) * 1.18;
      const tz = Math.sin(a) * 1.18;
      tentacleParts.push(
        {
          g: PRIM.cone(6),
          c: i % 2 === 0 ? pri : 0x114f69,
          p: [tx, 0.44, tz],
          r: [Math.sin(a) * 0.82, -a, -Math.cos(a) * 0.82],
          s: [0.64, 1.56, 0.64],
        },
        {
          g: PRIM.ico0(),
          c: aqua,
          p: [Math.cos(a) * 1.62, 0.24, Math.sin(a) * 1.62],
          s: [0.34, 0.28, 0.34],
        }
      );
    }
    const torso = buildPartMesh(
      [
        ...tentacleParts,
        { g: PRIM.cyl(8, 0.56, 0.68), c: pri, p: [0, 1.52, 0], s: [2.25, 1.64, 1.88] },
        // Glowing golden Atlantean Trident chest plate + bioluminescent core
        { g: PRIM.box(), c: gold, p: [0, 1.54, 0.92], s: [0.22, 1.05, 0.18] },
        { g: PRIM.box(), c: gold, p: [0, 1.72, 0.92], s: [0.96, 0.18, 0.18] },
        { g: PRIM.cone(4), c: aqua, p: [0, 2.08, 0.96], s: [0.34, 0.52, 0.24] },
        { g: PRIM.cone(4), c: gold, p: [-0.46, 1.98, 0.94], s: [0.22, 0.42, 0.18] },
        { g: PRIM.cone(4), c: gold, p: [0.46, 1.98, 0.94], s: [0.22, 0.42, 0.18] },
        // Vibrant coral reef spiked pauldrons!
        { g: PRIM.dodeca(), c: coral, p: [-1.42, 2.02, 0], s: [0.98, 0.88, 0.94] },
        { g: PRIM.dodeca(), c: coral, p: [1.42, 2.02, 0], s: [0.98, 0.88, 0.94] },
        { g: PRIM.cone(5), c: 0xffb76b, p: [-1.72, 2.58, 0.10], r: [0, 0, 0.45], s: [0.44, 0.96, 0.44] },
        { g: PRIM.cone(5), c: 0xffb76b, p: [1.72, 2.58, 0.10], r: [0, 0, -0.45], s: [0.44, 0.96, 0.44] },
      ],
      0.076,
      true,
      0x1c86ba,
      0.14
    );
    const head = buildPartMesh(
      [
        { g: PRIM.ico1(), c: pri, p: [0, 2.94, 0], s: [1.94, 1.64, 1.82] },
        // Sweeping kraken cheek-fins
        { g: PRIM.cone(4), c: aqua, p: [-1.14, 2.82, -0.06], r: [0, 0, 0.95], s: [0.42, 1.05, 0.34] },
        { g: PRIM.cone(4), c: aqua, p: [1.14, 2.82, -0.06], r: [0, 0, -0.95], s: [0.42, 1.05, 0.34] },
        // Tall gilded Atlantean Trident Crown!
        { g: PRIM.torus(8, 0.12), c: gold, p: [0, 3.62, 0], r: [Math.PI / 2, 0, 0], s: [1.45, 1.45, 1.45] },
        { g: PRIM.cone(4), c: gold, p: [0, 4.30, 0.16], s: [0.46, 1.38, 0.46] },
        { g: PRIM.cone(4), c: gold, p: [-0.68, 4.00, 0.12], r: [0, 0, 0.32], s: [0.34, 1.02, 0.34] },
        { g: PRIM.cone(4), c: gold, p: [0.68, 4.00, 0.12], r: [0, 0, -0.32], s: [0.34, 1.02, 0.34] },
        { g: PRIM.ico1(), c: 0xd6fbff, p: [0, 3.84, 0.44], s: [0.46, 0.46, 0.46] },
      ],
      0.076,
      true,
      aqua,
      0.16
    );
    const visor = buildVisorGroup(2.86, 0.88, 1.28, 0.50, 1.36, 3);
    body.add(torso, head, visor);

    // 5 Orbiting Luminous Abyssal Pearls framed in golden Atlantean rings!
    for (let i = 0; i < 5; i++) {
      const a = (i / 5) * Math.PI * 2;
      const pearl = buildPartMesh(
        [
          { g: PRIM.ico1(), c: i % 2 === 0 ? 0x8ef7ff : aqua, s: [0.62, 0.62, 0.62] },
          { g: PRIM.torus(8, 0.11), c: gold, r: [Math.PI / 3, 0, 0], s: [0.76, 0.76, 0.76] },
        ],
        0.048,
        true,
        aqua,
        0.3
      );
      pearl.position.set(Math.cos(a) * 2.65, 2.05, Math.sin(a) * 2.65);
      orbiters.add(pearl);
    }
  } else if (bossDef.id === 'boss_jade_lion') {
    // KOMAINU-JADE, León Guardián: Colossal Faceted Emerald-Jade Guardian Lion with blazing 10-spike sculptural golden mane, crimson temple collar, muscular jade paws & 4 orbiting Jade Seals!
    const jade = 0x28b87a;
    const jadeDark = 0x16704c;
    const jadeGlow = 0x7effc4;
    const gold = 0xf2c14e;
    const brightGold = 0xffe57f;
    const crimson = 0xc83e4d;

    const maneParts = [];
    // 10 radiant sculptural golden lion-mane spikes encircling the Komainu head!
    for (let i = 0; i < 10; i++) {
      const a = (i / 10) * Math.PI * 2;
      maneParts.push({
        g: PRIM.cone(4),
        c: i % 2 === 0 ? gold : brightGold,
        p: [Math.cos(a) * 1.18, 2.94 + Math.sin(a) * 0.98, 0.10],
        r: [0, 0, a - Math.PI / 2],
        s: [0.56, 1.04, 0.48],
      });
    }

    const torso = buildPartMesh(
      [
        // Massive planted emerald-jade lion paws & golden claws!
        { g: PRIM.box(), c: jadeDark, p: [-0.88, 0.42, 0.42], s: [0.84, 0.78, 1.06] },
        { g: PRIM.box(), c: jadeDark, p: [0.88, 0.42, 0.42], s: [0.84, 0.78, 1.06] },
        { g: PRIM.cone(4), c: brightGold, p: [-1.06, 0.24, 1.02], r: [Math.PI / 2, 0, 0], s: [0.22, 0.44, 0.22] },
        { g: PRIM.cone(4), c: brightGold, p: [-0.70, 0.24, 1.02], r: [Math.PI / 2, 0, 0], s: [0.22, 0.44, 0.22] },
        { g: PRIM.cone(4), c: brightGold, p: [0.70, 0.24, 1.02], r: [Math.PI / 2, 0, 0], s: [0.22, 0.44, 0.22] },
        { g: PRIM.cone(4), c: brightGold, p: [1.06, 0.24, 1.02], r: [Math.PI / 2, 0, 0], s: [0.22, 0.44, 0.22] },
        // Muscular carved jade guardian lion chest & haunches
        { g: PRIM.dodeca(), c: jade, p: [0, 1.48, 0.14], s: [2.46, 1.64, 2.10] },
        { g: PRIM.dodeca(), c: jadeDark, p: [0, 1.18, -0.78], s: [1.86, 1.24, 1.54] },
        // Crimson shrine collar + golden temple bell & prayer beads!
        { g: PRIM.torus(10, 0.14), c: crimson, p: [0, 2.18, 0.26], r: [Math.PI / 2 + 0.22, 0, 0], s: [1.66, 1.66, 1.66] },
        { g: PRIM.ico1(), c: brightGold, p: [0, 1.88, 1.26], s: [0.64, 0.64, 0.64] },
        // Massive golden-trimmed lion shoulder crests
        { g: PRIM.dodeca(), c: jade, p: [-1.42, 1.92, 0.24], s: [1.02, 0.94, 1.02] },
        { g: PRIM.dodeca(), c: jade, p: [1.42, 1.92, 0.24], s: [1.02, 0.94, 1.02] },
        { g: PRIM.cone(4), c: gold, p: [-1.66, 2.46, 0.24], r: [0, 0, 0.42], s: [0.48, 0.82, 0.48] },
        { g: PRIM.cone(4), c: gold, p: [1.66, 2.46, 0.24], r: [0, 0, -0.42], s: [0.48, 0.82, 0.48] },
        // Sweeping curled Komainu flame-jade tail behind!
        { g: PRIM.cyl(6), c: jade, p: [0, 1.72, -1.58], r: [-0.62, 0, 0], s: [0.56, 1.38, 0.56] },
        { g: PRIM.ico0(), c: gold, p: [0, 2.52, -1.96], s: [0.88, 0.96, 0.88] },
        { g: PRIM.cone(5), c: jadeGlow, p: [0, 3.16, -2.02], s: [0.54, 0.94, 0.54] },
      ],
      0.078,
      true,
      0x28b87a,
      0.16
    );
    const head = buildPartMesh(
      [
        ...maneParts,
        // Majestic lion cranium, wide snout, fangs & tufted guardian ears!
        { g: PRIM.ico1(), c: jade, p: [0, 2.94, 0.34], s: [1.88, 1.62, 1.76] },
        { g: PRIM.box(), c: jade, p: [0, 2.62, 1.18], s: [1.14, 0.64, 0.72] },
        { g: PRIM.box(), c: crimson, p: [0, 2.40, 1.24], s: [0.76, 0.22, 0.52] },
        { g: PRIM.cone(4), c: 0xfff8e6, p: [-0.30, 2.46, 1.48], r: [Math.PI, 0, 0], s: [0.18, 0.36, 0.18] },
        { g: PRIM.cone(4), c: 0xfff8e6, p: [0.30, 2.46, 1.48], r: [Math.PI, 0, 0], s: [0.18, 0.36, 0.18] },
        // Fierce tufted lion ears & jade forehead jewel
        { g: PRIM.cone(4), c: jadeDark, p: [-0.78, 3.84, 0.32], r: [0, 0, 0.32], s: [0.42, 0.72, 0.38] },
        { g: PRIM.cone(4), c: jadeDark, p: [0.78, 3.84, 0.32], r: [0, 0, -0.32], s: [0.42, 0.72, 0.38] },
        { g: PRIM.octa(), c: jadeGlow, p: [0, 3.44, 1.18], s: [0.44, 0.52, 0.28] },
      ],
      0.078,
      true,
      jadeGlow,
      0.14
    );
    const visor = buildVisorGroup(2.96, 1.16, 1.26, 0.46, 1.38, 2);
    body.add(torso, head, visor);

    // 4 Orbiting Glowing Jade Spirit Seals (Magatama / Shrine Tablets)!
    for (let i = 0; i < 4; i++) {
      const a = (i / 4) * Math.PI * 2;
      const seal = buildPartMesh(
        [
          { g: PRIM.octa(), c: i % 2 === 0 ? jadeGlow : jade, s: [0.64, 0.92, 0.42] },
          { g: PRIM.torus(8, 0.11), c: gold, r: [Math.PI / 3, 0, 0], s: [0.78, 0.78, 0.78] },
        ],
        0.048,
        true,
        jadeGlow,
        0.32
      );
      seal.position.set(Math.cos(a) * 2.75, 2.1, Math.sin(a) * 2.75);
      orbiters.add(seal);
    }
  } else if (bossDef.id === 'boss_imperial_dragon') {
    // RYŪJIN-KAZE, Dragón Imperial: Floating Eastern Serpentine Crimson-Lacquer & Imperial-Gold Dragon with golden antlers, whiskers, 6 undulating body segments (`dragonSegments`) & glowing orbiting `dragonPearl`!
    const crimson = 0xc82b3d;
    const deepCrimson = 0x7d1828;
    const gold = 0xf2c14e;
    const brightGold = 0xffe57f;
    const aqua = 0x63f5d0;

    // Coiled upright chest & majestic horned Eastern Dragon Head!
    const headAndNeck = buildPartMesh(
      [
        // Upright crimson-gold scaled chest & coiled shoulders
        { g: PRIM.cyl(8, 0.62, 0.74), c: crimson, p: [0, 1.56, 0.16], s: [1.85, 1.52, 1.72] },
        { g: PRIM.box(), c: gold, p: [0, 1.54, 0.96], s: [0.96, 1.36, 0.24] },
        { g: PRIM.box(), c: deepCrimson, p: [0, 1.88, 1.02], s: [0.98, 0.14, 0.26] },
        { g: PRIM.box(), c: deepCrimson, p: [0, 1.46, 1.02], s: [0.98, 0.14, 0.26] },
        // Four-clawed gilded dragon foreclaws grasping celestial wind!
        { g: PRIM.box(), c: crimson, p: [-1.24, 1.62, 0.62], r: [0.3, -0.35, 0.25], s: [0.64, 0.56, 0.88] },
        { g: PRIM.box(), c: crimson, p: [1.24, 1.62, 0.62], r: [0.3, 0.35, -0.25], s: [0.64, 0.56, 0.88] },
        { g: PRIM.cone(4), c: brightGold, p: [-1.32, 1.48, 1.18], r: [Math.PI / 2, 0, 0], s: [0.22, 0.48, 0.22] },
        { g: PRIM.cone(4), c: brightGold, p: [1.32, 1.48, 1.18], r: [Math.PI / 2, 0, 0], s: [0.22, 0.48, 0.22] },
        // Majestic Eastern Dragon Head & elongated fierce snout!
        { g: PRIM.ico1(), c: crimson, p: [0, 2.94, 0.32], s: [1.76, 1.42, 1.94] },
        { g: PRIM.box(), c: crimson, p: [0, 2.74, 1.42], s: [1.06, 0.64, 1.06] },
        { g: PRIM.box(), c: gold, p: [0, 2.44, 1.38], s: [0.92, 0.22, 0.94] },
        // Gleaming dragon fangs
        { g: PRIM.cone(4), c: 0xfff8e6, p: [-0.34, 2.52, 1.82], r: [Math.PI, 0, 0], s: [0.16, 0.38, 0.16] },
        { g: PRIM.cone(4), c: 0xfff8e6, p: [0.34, 2.52, 1.82], r: [Math.PI, 0, 0], s: [0.16, 0.38, 0.16] },
        // Long sweeping golden Eastern Dragon Whiskers!
        { g: PRIM.box(), c: brightGold, p: [-1.18, 2.66, 1.56], r: [0, -0.32, -0.24], s: [1.52, 0.14, 0.14] },
        { g: PRIM.box(), c: brightGold, p: [1.18, 2.66, 1.56], r: [0, 0.32, 0.24], s: [1.52, 0.14, 0.14] },
        // Branching Imperial Golden Dragon Antlers & glowing turquoise dorsal crown!
        { g: PRIM.cone(5), c: gold, p: [-0.62, 4.18, -0.02], r: [-0.42, 0, 0.32], s: [0.34, 1.72, 0.34] },
        { g: PRIM.cone(5), c: gold, p: [0.62, 4.18, -0.02], r: [-0.42, 0, -0.32], s: [0.34, 1.72, 0.34] },
        { g: PRIM.cone(4), c: brightGold, p: [-0.94, 4.38, 0.16], r: [-0.2, 0, 0.72], s: [0.22, 0.76, 0.22] },
        { g: PRIM.cone(4), c: brightGold, p: [0.94, 4.38, 0.16], r: [-0.2, 0, -0.72], s: [0.22, 0.76, 0.22] },
        { g: PRIM.cone(4), c: aqua, p: [0, 3.74, 0.44], r: [-0.25, 0, 0], s: [0.42, 0.92, 0.62] },
        { g: PRIM.cone(4), c: aqua, p: [0, 3.36, -0.34], r: [-0.55, 0, 0], s: [0.36, 0.84, 0.56] },
      ],
      0.076,
      true,
      0xc82b3d,
      0.16
    );
    const visor = buildVisorGroup(3.04, 1.24, 1.24, 0.42, 1.38, 2);
    body.add(headAndNeck, visor);

    // Articulated Undulating Serpentine Dragon Tail Segments (`dragonSegments`) animated in bossAI.js!
    dragonSegments = [];
    for (let s = 0; s < 6; s++) {
      const t = s / 5;
      const segScale = 1.0 - t * 0.52;
      const segGroup = new THREE.Group();
      const segParts = [
        { g: PRIM.dodeca(), c: s % 2 === 0 ? crimson : deepCrimson, p: [0, 0, 0], s: [1.34 * segScale, 1.12 * segScale, 1.26 * segScale] },
        { g: PRIM.box(), c: gold, p: [0, -0.38 * segScale, 0], s: [0.84 * segScale, 0.26 * segScale, 0.94 * segScale] },
        // Glowing turquoise crystal dorsal ridge fin!
        { g: PRIM.cone(4), c: s === 5 ? brightGold : aqua, p: [0, 0.78 * segScale, -0.04], r: [-0.35, 0, 0], s: [0.36 * segScale, 0.92 * segScale, 0.52 * segScale] },
      ];
      if (s === 5) {
        // Blazing golden tail-flame fan at tip of serpentine dragon tail!
        segParts.push({ g: PRIM.cone(5), c: crimson, p: [0, 0.16, -0.78], r: [-Math.PI / 2, 0, 0], s: [0.76, 1.28, 0.54] });
      }
      const segMesh = buildPartMesh(segParts, 0.056, true, aqua, 0.14);
      segGroup.add(segMesh);
      segGroup.userData.baseZ = -1.15 - s * 0.82;
      segGroup.userData.baseY = 1.35 + Math.sin(s * 0.9) * 0.48 + t * 0.65;
      segGroup.userData.index = s;
      segGroup.position.set(Math.sin(s * 0.95) * 0.68, segGroup.userData.baseY, segGroup.userData.baseZ);
      body.add(segGroup);
      dragonSegments.push(segGroup);
    }

    // Luminous Floating Imperial Dragon Pearl (`dragonPearl`) orbiting in front/around the dragon!
    dragonPearl = buildPartMesh(
      [
        { g: PRIM.ico1(), c: 0xd6fbff, s: [0.82, 0.82, 0.82] },
        { g: PRIM.torus(10, 0.10), c: brightGold, r: [Math.PI / 3, 0, 0], s: [1.14, 1.14, 1.14] },
        { g: PRIM.torus(10, 0.08), c: aqua, r: [-Math.PI / 3, Math.PI / 4, 0], s: [1.28, 1.28, 1.28] },
      ],
      0.048,
      true,
      aqua,
      0.48
    );
    dragonPearl.position.set(0, 2.35, 2.35);
    body.add(dragonPearl);

    // 4 Orbiting Celestial Golden Cloud-Orbs
    for (let i = 0; i < 4; i++) {
      const a = (i / 4) * Math.PI * 2;
      const orb = buildPartMesh(
        [
          { g: PRIM.ico0(), c: i % 2 === 0 ? brightGold : aqua, s: [0.56, 0.56, 0.56] },
          { g: PRIM.torus(8, 0.10), c: crimson, r: [Math.PI / 2, 0, 0], s: [0.68, 0.68, 0.68] },
        ],
        0.046,
        true,
        gold,
        0.28
      );
      orb.position.set(Math.cos(a) * 2.85, 2.25, Math.sin(a) * 2.85);
      orbiters.add(orb);
    }
  } else if (bossDef.id === 'miniboss_petal_colossus') {
    // COLOSO DE PÉTALOS (Minijefe 4-1): Monumental colossal Petal Golem with double floral head plates, massive prismatic fists & 4 orbiting petal shields!
    const rose = 0xe77c9f;
    const violet = 0x8876b4;
    const fuchsia = 0xc83e83;
    const gold = 0xf5c85b;
    const leaf = 0x638c62;

    const torso = buildPartMesh(
      [
        { g: PRIM.box(), c: 0x5c4484, p: [-0.72, 0.42, 0], s: [0.82, 0.78, 0.96] },
        { g: PRIM.box(), c: 0x5c4484, p: [0.72, 0.42, 0], s: [0.82, 0.78, 0.96] },
        // Wide rectangular colossal torso
        { g: PRIM.box(), c: rose, p: [0, 1.56, 0], s: [2.56, 1.84, 1.72] },
        { g: PRIM.box(), c: violet, p: [0, 1.58, 0.78], s: [1.72, 1.24, 0.34] },
        { g: PRIM.octa(), c: gold, p: [0, 1.62, 1.04], s: [0.58, 0.74, 0.32] },
        // Colossal prismatic arms & pounding fists
        { g: PRIM.box(), c: violet, p: [-1.72, 1.84, 0.08], r: [0, 0, 0.16], s: [0.92, 1.22, 1.04] },
        { g: PRIM.box(), c: violet, p: [1.72, 1.84, 0.08], r: [0, 0, -0.16], s: [0.92, 1.22, 1.04] },
        { g: PRIM.box(), c: rose, p: [-1.92, 0.88, 0.28], s: [1.02, 1.04, 1.12] },
        { g: PRIM.box(), c: rose, p: [1.92, 0.88, 0.28], s: [1.02, 1.04, 1.12] },
        { g: PRIM.box(), c: gold, p: [-1.92, 0.62, 0.78], s: [0.86, 0.26, 0.28] },
        { g: PRIM.box(), c: gold, p: [1.92, 0.62, 0.78], s: [0.86, 0.26, 0.28] },
      ],
      0.075,
      true,
      rose,
      0.12
    );

    const headParts = [
      { g: PRIM.box(), c: violet, p: [0, 2.98, 0.06], s: [1.66, 1.38, 1.54] },
      { g: PRIM.octa(), c: gold, p: [0, 4.18, 0.14], s: [0.54, 0.66, 0.44] },
    ];
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      headParts.push({
        g: PRIM.box(),
        c: i % 2 === 0 ? fuchsia : 0xf2a6c1,
        p: [Math.cos(a) * 1.14, 3.35, Math.sin(a) * 1.02],
        r: [Math.sin(a) * 0.35, -a, -Math.cos(a) * 0.42],
        s: [0.56, 0.82, 0.34],
      });
    }
    headParts.push(
      { g: PRIM.box(), c: leaf, p: [-1.18, 2.52, 0.08], r: [0, 0, 0.65], s: [0.58, 0.32, 0.52] },
      { g: PRIM.box(), c: leaf, p: [1.18, 2.52, 0.08], r: [0, 0, -0.65], s: [0.58, 0.32, 0.52] }
    );
    const head = buildPartMesh(headParts, 0.075, true, 0xf2a6c1, 0.14);
    const visor = buildVisorGroup(2.94, 0.82, 1.18, 0.48, 1.35, 2);
    body.add(torso, head, visor);

    for (let i = 0; i < 4; i++) {
      const a = (i / 4) * Math.PI * 2;
      const sh = buildPartMesh(
        [
          { g: PRIM.box(), c: i % 2 === 0 ? fuchsia : rose, s: [0.76, 1.06, 0.24] },
          { g: PRIM.octa(), c: gold, p: [0, 0, 0.16], s: [0.34, 0.44, 0.16] },
        ],
        0.048,
        true,
        fuchsia,
        0.22
      );
      sh.position.set(Math.cos(a) * 2.55, 1.85, Math.sin(a) * 2.55);
      orbiters.add(sh);
    }
  } else if (bossDef.id === 'miniboss_mycelium_titan') {
    // SOBERANO MICELIO (Minijefe 4-2): Giant toxic fuchsia & golden-spotted Mushroom Monarch with glowing spore gills & 4 orbiting toxic spore pods!
    const cap = 0xc83e83;
    const spot = 0xf5c85b;
    const stem = 0xf5e2d4;
    const poison = 0x5ef07a;
    const plum = 0x762b55;

    const torso = buildPartMesh(
      [
        { g: PRIM.cyl(10, 0.68, 0.92), c: stem, p: [0, 0.96, 0], s: [2.05, 1.88, 1.98] },
        { g: PRIM.torus(10, 0.14), c: poison, p: [0, 1.66, 0], r: [Math.PI / 2, 0, 0], s: [1.85, 1.85, 1.85] },
        { g: PRIM.box(), c: plum, p: [-1.18, 1.04, 0.18], r: [0, 0, 0.36], s: [0.64, 0.96, 0.64] },
        { g: PRIM.box(), c: plum, p: [1.18, 1.04, 0.18], r: [0, 0, -0.36], s: [0.64, 0.96, 0.64] },
      ],
      0.075,
      true,
      poison,
      0.12
    );

    const capParts = [
      { g: PRIM.cyl(12, 0.85, 1.56), c: cap, p: [0, 2.38, 0], s: [2.20, 1.06, 2.15] },
      { g: PRIM.ico1(), c: cap, p: [0, 2.98, 0], s: [2.65, 1.15, 2.58] },
      // Secondary royal mini-cap crown on top
      { g: PRIM.cyl(10, 0.45, 0.78), c: 0xd92e68, p: [0, 3.68, 0], s: [1.55, 0.54, 1.52] },
      { g: PRIM.octa(), c: spot, p: [0, 4.18, 0], s: [0.46, 0.58, 0.46] },
    ];
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      capParts.push({
        g: PRIM.ico0(),
        c: spot,
        p: [Math.cos(a) * 1.18, 2.66 + (i % 2) * 0.24, Math.sin(a) * 1.16],
        s: [0.48, 0.34, 0.48],
      });
    }
    const head = buildPartMesh(capParts, 0.075, true, cap, 0.16);
    const visor = buildVisorGroup(1.38, 0.86, 1.16, 0.46, 1.32, 3);
    body.add(torso, head, visor);

    for (let i = 0; i < 4; i++) {
      const a = (i / 4) * Math.PI * 2;
      const orb = buildPartMesh(
        [
          { g: PRIM.dodeca(), c: poison, s: [0.76, 0.76, 0.76] },
          { g: PRIM.ico0(), c: cap, p: [0, 0.28, 0.18], s: [0.30, 0.30, 0.30] },
        ],
        0.048,
        true,
        poison,
        0.38
      );
      orb.position.set(Math.cos(a) * 2.52, 2.1, Math.sin(a) * 2.52);
      orbiters.add(orb);
    }
  } else if (bossDef.id === 'boss_withered_knight') {
    // JEFE FINAL — CABALLERO DE LA FLOR MARCHITA (EXACT PDF Page 6 anatomy!):
    // Large cubic head, crown of rectangular petals & gold diamonds, burgundy block armor,
    // wide compact torso, large prismatic arms, yellow diamond chest crystal, geometric petal cape & violet-crimson aura!
    const burgundy = 0x762b55;
    const deepWine = 0x4b1838;
    const crimson = 0xc83e83;
    const violet = 0x8876b4;
    const gold = 0xf5c85b;
    const yellowGem = 0xffe047;

    // Geometric petal cape fanning behind his broad back
    const capeParts = [];
    for (let i = -2; i <= 2; i++) {
      capeParts.push({
        g: PRIM.box(),
        c: i === 0 ? deepWine : Math.abs(i) === 1 ? burgundy : violet,
        p: [i * 0.46, 1.35 - Math.abs(i) * 0.10, -1.04 - Math.abs(i) * 0.08],
        r: [0.22, i * 0.18, i * 0.08],
        s: [0.58, 1.72 - Math.abs(i) * 0.18, 0.16],
      });
      capeParts.push({
        g: PRIM.octa(),
        c: gold,
        p: [i * 0.48, 0.56 - Math.abs(i) * 0.08, -1.24],
        s: [0.24, 0.30, 0.14],
      });
    }

    const torso = buildPartMesh(
      [
        // Armored block boots
        { g: PRIM.box(), c: deepWine, p: [-0.66, 0.42, 0], s: [0.76, 0.78, 0.90] },
        { g: PRIM.box(), c: deepWine, p: [0.66, 0.42, 0], s: [0.76, 0.78, 0.90] },
        { g: PRIM.box(), c: gold, p: [-0.66, 0.58, 0.40], s: [0.56, 0.18, 0.20] },
        { g: PRIM.box(), c: gold, p: [0.66, 0.58, 0.40], s: [0.56, 0.18, 0.20] },
        // Wide compact burgundy block armor torso
        { g: PRIM.box(), c: burgundy, p: [0, 1.54, 0], s: [2.42, 1.78, 1.66] },
        { g: PRIM.box(), c: deepWine, p: [0, 1.02, 0.06], s: [2.52, 0.42, 1.72] },
        { g: PRIM.box(), c: gold, p: [0, 1.14, 0.84], s: [2.10, 0.16, 0.16] },
        // Yellow diamond crystal embedded squarely in the chest!
        { g: PRIM.box(), c: gold, p: [0, 1.68, 0.84], r: [0, 0, Math.PI / 4], s: [0.74, 0.74, 0.18] },
        { g: PRIM.octa(), c: yellowGem, p: [0, 1.68, 0.94], s: [0.62, 0.86, 0.34] },
        // Large arms constructed out of stacked geometric prisms!
        { g: PRIM.box(), c: burgundy, p: [-1.62, 1.98, 0.06], s: [0.96, 0.86, 1.06] },
        { g: PRIM.box(), c: burgundy, p: [1.62, 1.98, 0.06], s: [0.96, 0.86, 1.06] },
        { g: PRIM.cone(4), c: gold, p: [-1.86, 2.58, 0.06], r: [0, 0, 0.32], s: [0.44, 0.68, 0.44] },
        { g: PRIM.cone(4), c: gold, p: [1.86, 2.58, 0.06], r: [0, 0, -0.32], s: [0.44, 0.68, 0.44] },
        { g: PRIM.cyl(6, 0.46, 0.56), c: violet, p: [-1.82, 1.12, 0.18], s: [0.96, 1.06, 0.96] },
        { g: PRIM.cyl(6, 0.46, 0.56), c: violet, p: [1.82, 1.12, 0.18], s: [0.96, 1.06, 0.96] },
        // Massive geometric withered thorn-greatsword on right prism-arm
        { g: PRIM.box(), c: gold, p: [1.82, 0.98, 1.04], s: [0.72, 0.24, 0.24] },
        { g: PRIM.octa(), c: crimson, p: [1.82, 0.98, 2.04], s: [0.64, 0.28, 1.96] },
        { g: PRIM.box(), c: yellowGem, p: [1.82, 1.02, 1.88], s: [0.14, 0.32, 1.48] },
        // Geometric petal cape behind back
        ...capeParts,
      ],
      0.08,
      true,
      0xb048ff,
      0.16
    );

    // Large cubic head crowned with rectangular petals & golden diamonds!
    const crownParts = [
      { g: PRIM.box(), c: burgundy, p: [0, 3.06, 0.04], s: [1.82, 1.48, 1.68] },
      { g: PRIM.box(), c: deepWine, p: [0, 3.74, 0.04], s: [1.90, 0.22, 1.76] },
    ];
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      const cx = Math.cos(a) * 0.98;
      const cz = Math.sin(a) * 0.92;
      crownParts.push(
        // Rectangular petal slabs
        {
          g: PRIM.box(),
          c: i % 2 === 0 ? crimson : violet,
          p: [cx, 4.12, cz + 0.04],
          r: [Math.sin(a) * 0.22, -a, -Math.cos(a) * 0.22],
          s: [0.46, 0.72, 0.20],
        },
        // Golden diamond rhombi alternating between petals!
        {
          g: PRIM.octa(),
          c: gold,
          p: [Math.cos(a + Math.PI / 8) * 1.04, 4.24, Math.sin(a + Math.PI / 8) * 0.98 + 0.04],
          s: [0.34, 0.56, 0.24],
        }
      );
    }
    crownParts.push({ g: PRIM.octa(), c: yellowGem, p: [0, 4.42, 0.76], s: [0.42, 0.62, 0.28] });

    const head = buildPartMesh(crownParts, 0.08, true, 0xe83f55, 0.18);
    const visor = buildVisorGroup(3.04, 0.88, 1.24, 0.50, 1.38, 2);

    // Violet & crimson ground aura rings emphasizing the Knight's dark floral presence!
    const auraMesh = new THREE.Mesh(
      new THREE.RingGeometry(1.9, 2.75, 28),
      new THREE.MeshBasicMaterial({
        color: 0xc83e83,
        transparent: true,
        opacity: 0.48,
        side: THREE.DoubleSide,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      })
    );
    auraMesh.rotation.x = -Math.PI / 2;
    auraMesh.position.y = 0.08;
    auraMesh.userData.noFlash = true;
    body.add(torso, head, visor, auraMesh);

    // 4 Orbiting Violet-Crimson Thorny Petal Prisms
    for (let i = 0; i < 4; i++) {
      const a = (i / 4) * Math.PI * 2;
      const orb = buildPartMesh(
        [
          { g: PRIM.cone(4), c: i % 2 === 0 ? crimson : violet, p: [0, 0.34, 0], s: [0.48, 0.92, 0.36] },
          { g: PRIM.cone(4), c: deepWine, p: [0, -0.34, 0], r: [Math.PI, 0, 0], s: [0.44, 0.78, 0.34] },
          { g: PRIM.octa(), c: yellowGem, p: [0, 0, 0.20], s: [0.28, 0.38, 0.20] },
        ],
        0.048,
        true,
        0xc83e83,
        0.32
      );
      orb.position.set(Math.cos(a) * 2.65, 2.15, Math.sin(a) * 2.65);
      orbiters.add(orb);
    }
  } else {
    // IGNIS-VORTEX: Giant Chunky Obsidian Forge Titan with massive horns & blazing furnace core
    const torso = buildPartMesh(
      [
        { g: PRIM.box(), c: DARK_NAVY_HEX, p: [-0.72, 0.38, 0], s: [0.76, 0.68, 0.86] },
        { g: PRIM.box(), c: DARK_NAVY_HEX, p: [0.72, 0.38, 0], s: [0.76, 0.68, 0.86] },
        { g: PRIM.box(), c: pri, p: [0, 1.45, 0], s: [2.35, 1.72, 1.75] },
        { g: PRIM.octa(), c: acc, p: [0, 1.48, 0.90], s: [1.05, 1.12, 0.45] },
        { g: PRIM.box(), c: sec, p: [-1.52, 1.85, 0.15], s: [0.82, 0.92, 0.96] },
        { g: PRIM.box(), c: sec, p: [1.52, 1.85, 0.15], s: [0.82, 0.92, 0.96] },
      ],
      0.08
    );
    const head = buildPartMesh(
      [
        { g: PRIM.ico1(), c: pri, p: [0, 2.90, 0], s: [2.00, 1.65, 1.85] },
        { g: PRIM.cone(5), c: sec, p: [-1.05, 3.65, 0.05], r: [0, 0, 0.56], s: [0.58, 1.45, 0.58] },
        { g: PRIM.cone(5), c: sec, p: [1.05, 3.65, 0.05], r: [0, 0, -0.56], s: [0.58, 1.45, 0.58] },
        { g: PRIM.box(), c: acc, p: [0, 3.55, 0.35], s: [0.52, 0.36, 0.52] },
      ],
      0.08
    );
    const visor = buildVisorGroup(2.85, 0.86, 1.32, 0.54, 1.4, 3);
    body.add(torso, head, visor);

    for (let i = 0; i < 3; i++) {
      const a = (i / 3) * Math.PI * 2;
      const shard = buildPartMesh(
        [
          { g: PRIM.box(), c: pri, s: [0.64, 1.15, 0.42] },
          { g: PRIM.box(), c: acc, p: [0, 0, 0.22], s: [0.34, 0.65, 0.10] },
        ],
        0.055
      );
      shard.position.set(Math.cos(a) * 2.45, 2.0, Math.sin(a) * 2.45);
      orbiters.add(shard);
    }
  }

  return { root, body, orbiters, dragonSegments, dragonPearl };
}

// ==================== ICONIC LOW-POLY PROPS & INTERACTABLES ====================

/**
 * Iconic Chunky Wooden Destructible Crate (matches reference Images 1–4!).
 * Warm wood box + tan-gold vertical corner posts & trim + bold single diagonal brace + crisp navy outline.
 */
export function createCrateMesh(scale = 1.0) {
  const geo = cachedGeometry('prop_chunky_crate_v2', () => {
    const wood = 0x9b5a2d;
    const woodTop = 0xb56d38;
    const trim = 0xdeb058;
    const parts = [
      // Main wooden cube body
      { g: PRIM.box(), c: wood, p: [0, 0, 0], s: [1.34, 1.30, 1.34] },
      // Slightly brighter flat top panel inset
      { g: PRIM.box(), c: woodTop, p: [0, 0.63, 0], s: [1.14, 0.08, 1.14] },
      // 4 vertical warm-tan corner edge bands
      { g: PRIM.box(), c: trim, p: [-0.63, 0, 0.63], s: [0.16, 1.34, 0.16] },
      { g: PRIM.box(), c: trim, p: [0.63, 0, 0.63], s: [0.16, 1.34, 0.16] },
      { g: PRIM.box(), c: trim, p: [-0.63, 0, -0.63], s: [0.16, 1.34, 0.16] },
      { g: PRIM.box(), c: trim, p: [0.63, 0, -0.63], s: [0.16, 1.34, 0.16] },
      // Mid horizontal band across front/back/sides
      { g: PRIM.box(), c: trim, p: [0, 0.04, 0], s: [1.40, 0.14, 1.40] },
      // Bottom rim
      { g: PRIM.box(), c: trim, p: [0, -0.59, 0], s: [1.40, 0.14, 1.40] },
      // Signature diagonal wooden brace across front & back lower panel
      { g: PRIM.box(), c: trim, p: [0, -0.26, 0.66], r: [0, 0, 0.58], s: [1.22, 0.15, 0.10] },
      { g: PRIM.box(), c: trim, p: [0, -0.26, -0.66], r: [0, 0, -0.58], s: [1.22, 0.15, 0.10] },
      // Side diagonal braces
      { g: PRIM.box(), c: trim, p: [0.66, -0.26, 0], r: [0.58, 0, 0], s: [0.10, 0.15, 1.22] },
      { g: PRIM.box(), c: trim, p: [-0.66, -0.26, 0], r: [-0.58, 0, 0], s: [0.10, 0.15, 1.22] },
    ];
    return mergeParts(parts);
  });

  const mat = createVertexToonMat();
  const mesh = new THREE.Mesh(geo, mat);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  if (scale !== 1.0) mesh.scale.setScalar(scale);
  addOutline(mesh, 0.052);
  return mesh;
}

/**
 * Interactive Chunky Treasure Chest with hinged lid & golden trim.
 */
export function createChestMesh() {
  const g = new THREE.Group();
  const wood = 0x995729;
  const gold = 0xf4c85a;

  const base = buildPartMesh(
    [
      { g: PRIM.box(), c: wood, p: [0, 0.38, 0], s: [1.38, 0.72, 0.96] },
      { g: PRIM.box(), c: gold, p: [-0.66, 0.38, 0], s: [0.14, 0.76, 1.02] },
      { g: PRIM.box(), c: gold, p: [0.66, 0.38, 0], s: [0.14, 0.76, 1.02] },
      { g: PRIM.box(), c: gold, p: [0, 0.68, 0.49], s: [0.28, 0.28, 0.14] },
    ],
    0.048
  );

  // Hinged lid group at back edge so rotation.x = -1.1 opens cleanly!
  const lid = new THREE.Group();
  lid.position.set(0, 0.74, -0.46);
  const lidMesh = buildPartMesh(
    [
      { g: PRIM.box(), c: 0xb66d36, p: [0, 0.18, 0.46], s: [1.44, 0.34, 1.00] },
      { g: PRIM.box(), c: gold, p: [-0.68, 0.18, 0.46], s: [0.16, 0.38, 1.04] },
      { g: PRIM.box(), c: gold, p: [0.68, 0.18, 0.46], s: [0.16, 0.38, 1.04] },
      { g: PRIM.box(), c: gold, p: [0, 0.34, 0.46], s: [1.46, 0.09, 0.24] },
    ],
    0.046
  );
  lid.add(lidMesh);

  const glow = new THREE.Mesh(
    new THREE.PlaneGeometry(2.15, 2.15),
    new THREE.MeshBasicMaterial({
      map: getRuneRingTexture('#f4c85a'),
      transparent: true,
      opacity: 0.78,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    })
  );
  glow.rotation.x = -Math.PI / 2;
  glow.position.y = 0.05;

  g.add(base, lid, glow);
  g.userData.lid = lid;
  g.userData.glow = glow;
  return g;
}

/**
 * Ornate Crimson & Gold Boss Chest (100% guarantees a high-tier Weapon!).
 */
export function createBossChestMesh() {
  const g = new THREE.Group();
  const crimson = 0xa8323e;
  const gold = 0xf7c948;
  const gem = 0x63e6be;

  const base = buildPartMesh(
    [
      { g: PRIM.box(), c: crimson, p: [0, 0.48, 0], s: [1.74, 0.90, 1.20] },
      { g: PRIM.box(), c: gold, p: [-0.82, 0.48, 0], s: [0.18, 0.94, 1.26] },
      { g: PRIM.box(), c: gold, p: [0.82, 0.48, 0], s: [0.18, 0.94, 1.26] },
      { g: PRIM.box(), c: gold, p: [0, 0.10, 0], s: [1.80, 0.18, 1.26] },
      { g: PRIM.octa(), c: gem, p: [0, 0.84, 0.66], s: [0.42, 0.46, 0.26] },
    ],
    0.056
  );

  const lid = new THREE.Group();
  lid.position.set(0, 0.92, -0.58);
  const lidMesh = buildPartMesh(
    [
      { g: PRIM.box(), c: gold, p: [0, 0.24, 0.58], s: [1.84, 0.44, 1.26] },
      { g: PRIM.box(), c: crimson, p: [0, 0.28, 0.58], s: [1.46, 0.36, 1.18] },
      { g: PRIM.box(), c: gold, p: [0, 0.46, 0.58], s: [1.86, 0.12, 0.34] },
    ],
    0.054
  );
  lid.add(lidMesh);

  const glow = new THREE.Mesh(
    new THREE.PlaneGeometry(2.95, 2.95),
    new THREE.MeshBasicMaterial({
      map: getRuneRingTexture('#f7c948'),
      transparent: true,
      opacity: 0.92,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    })
  );
  glow.rotation.x = -Math.PI / 2;
  glow.position.y = 0.06;

  g.add(base, lid, glow);
  g.userData.lid = lid;
  g.userData.glow = glow;
  return g;
}

/**
 * Collectible Chunky 3D Potion Flask ('hp' = Coral-Ruby, 'mana' = Violet-Mint).
 */
export function createPotionMesh(kind = 'hp') {
  const g = new THREE.Group();
  const isHp = kind === 'hp';
  const liquidColor = isHp ? 0xff5a68 : 0x8f75ff;
  const ringColor = isHp ? '#ff5a68' : '#9c82ff';

  const flask = buildPartMesh(
    [
      { g: PRIM.ico1(), c: liquidColor, p: [0, 0.38, 0], s: [0.68, 0.64, 0.68] },
      { g: PRIM.cyl(6), c: 0xeef7f5, p: [0, 0.74, 0], s: [0.28, 0.24, 0.28] },
      { g: PRIM.cyl(6), c: 0xd49d64, p: [0, 0.92, 0], s: [0.24, 0.16, 0.24] },
    ],
    0.042,
    true,
    liquidColor,
    0.18
  );

  const glow = new THREE.Mesh(
    new THREE.PlaneGeometry(1.45, 1.45),
    new THREE.MeshBasicMaterial({
      map: getFootRingTexture(ringColor, '#1b2633'),
      transparent: true,
      opacity: 0.85,
      depthWrite: false,
    })
  );
  glow.rotation.x = -Math.PI / 2;
  glow.position.y = 0.05;

  g.add(flask, glow);
  g.userData.flask = flask;
  g.userData.glow = glow;
  return g;
}

/**
 * Chunky Faceted Mythic Portal Arch + Glowing Vortex & Ground Basin (inspired by arena centerpiece!).
 * Supports variants:
 *  - 'default': Teal-gold mythic level portal
 *  - 'victory': Radiant Golden Ascension Portal (3-3 Normal/Hard Victory choice)
 *  - 'tier4':   Unstable Crucible Rift Portal (emerald-violet-gold vortex + 4 orbiting elemental rune crystals 🔥❄️☠️⚡!)
 */
export function createPortalMesh(variant = 'default') {
  const g = new THREE.Group();
  const isVictory = variant === 'victory';
  const isTier4 = variant === 'tier4';
  const isBloomTier4 = variant === 'bloom_tier4';

  const archHex = isVictory ? 0xd49c35 : isBloomTier4 ? 0x762b55 : isTier4 ? 0x1d4d47 : 0x3b4d5e;
  const studHex = isVictory ? 0xfff099 : isBloomTier4 ? 0xf5c85b : isTier4 ? 0xc77dff : 0xf4c85a;
  const vortexHex = isVictory ? 0xffd15c : isBloomTier4 ? 0xf2a6c1 : isTier4 ? 0x3ef0be : 0x63e6be;
  const runeStr = isVictory ? '#ffd15c' : isBloomTier4 ? '#e83f8c' : isTier4 ? '#c77dff' : '#63e6be';

  const ringParts = [
    { g: PRIM.cyl(10, 0.50, 0.54), c: isBloomTier4 ? 0x5c2345 : DARK_NAVY_HEX, p: [0, 0.14, 0], s: [3.2, 0.28, 3.2] },
    { g: PRIM.torus(10, 0.14), c: archHex, p: [0, 1.45, 0], s: [2.65, 2.65, 2.65] },
    // 6 studs around base rim
    ...[0, 1, 2, 3, 4, 5].map((i) => {
      const a = (i / 6) * Math.PI * 2;
      return {
        g: PRIM.box(),
        c: studHex,
        p: [Math.cos(a) * 1.48, 0.26, Math.sin(a) * 1.48],
        r: [0, -a, 0],
        s: [0.24, 0.20, 0.34],
      };
    }),
  ];
  if (isVictory) {
    // Golden victory laurel crown atop the Ascension Portal
    ringParts.push({ g: PRIM.octa(), c: 0xfff3b0, p: [0, 2.98, 0], s: [0.46, 0.58, 0.46] });
  } else if (isBloomTier4) {
    // Sculpted 6-petal Celestial Bloom floral crest atop the Rose-Gold Tier 4 Portal!
    ringParts.push({ g: PRIM.octa(), c: 0xf6ce7b, p: [0, 3.04, 0.08], s: [0.36, 0.36, 0.26] });
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2;
      ringParts.push({
        g: PRIM.ico0(),
        c: i % 2 === 0 ? 0xe83f55 : 0xd92e68,
        p: [Math.cos(a) * 0.38, 3.04 + Math.sin(a) * 0.34, 0.04],
        s: [0.34, 0.34, 0.22],
      });
    }
  } else if (isTier4) {
    // Gilded Philosopher's prism crest atop the Unstable Crucible Rift
    ringParts.push({ g: PRIM.cone(4), c: 0xe8b648, p: [0, 2.96, 0], s: [0.64, 0.72, 0.64] });
  }
  const arch = buildPartMesh(ringParts, 0.058);

  const vortexMat = new THREE.MeshBasicMaterial({
    color: vortexHex,
    transparent: true,
    opacity: 0.86,
    side: THREE.DoubleSide,
  });
  const vortex = new THREE.Mesh(new THREE.CircleGeometry(1.12, 12), vortexMat);
  vortex.position.y = 1.45;

  if (isBloomTier4) {
    const innerBloom = new THREE.Mesh(
      new THREE.CircleGeometry(0.68, 12),
      new THREE.MeshBasicMaterial({ color: 0xc83e83, transparent: true, opacity: 0.84, side: THREE.DoubleSide })
    );
    innerBloom.position.z = 0.02;
    vortex.add(innerBloom);

    // 6 orbiting rose-gold petals around the Celestial Bloom Tier 4 Portal!
    const orbitGroup = new THREE.Group();
    orbitGroup.position.y = 1.45;
    const pCols = [0xe83f55, 0xf5c85b, 0xd92e68, 0xf2a6c1, 0xf0783e, 0x8876b4];
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2;
      const pet = addOutline(
        new THREE.Mesh(new THREE.OctahedronGeometry(0.22, 0), new THREE.MeshBasicMaterial({ color: pCols[i] })),
        0.022,
        INK_HEX
      );
      pet.scale.set(0.85, 1.35, 0.65);
      pet.position.set(Math.cos(a) * 1.66, Math.sin(a) * 1.38, 0.16);
      orbitGroup.add(pet);
    }
    g.add(orbitGroup);
    g.userData.orbitGroup = orbitGroup;
  } else if (isTier4) {
    const innerRift = new THREE.Mesh(
      new THREE.CircleGeometry(0.68, 10),
      new THREE.MeshBasicMaterial({ color: 0x9e52ff, transparent: true, opacity: 0.82, side: THREE.DoubleSide })
    );
    innerRift.position.z = 0.02;
    vortex.add(innerRift);

    // 4 miniature orbiting elemental crystals (🔥❄️☠️⚡) around the Tier 4 Rift arch!
    const orbitGroup = new THREE.Group();
    orbitGroup.position.y = 1.45;
    const rCols = [0xff5400, 0x7ef5ff, 0x56f07a, 0x38d9ff];
    for (let i = 0; i < 4; i++) {
      const a = (i / 4) * Math.PI * 2;
      const cr = addOutline(
        new THREE.Mesh(new THREE.OctahedronGeometry(0.24, 0), new THREE.MeshBasicMaterial({ color: rCols[i] })),
        0.024,
        INK_HEX
      );
      cr.position.set(Math.cos(a) * 1.65, Math.sin(a) * 1.35, 0.16);
      orbitGroup.add(cr);
    }
    g.add(orbitGroup);
    g.userData.orbitGroup = orbitGroup;
  }

  const floorGlow = new THREE.Mesh(
    new THREE.PlaneGeometry(3.2, 3.2),
    new THREE.MeshBasicMaterial({
      map: getRuneRingTexture(runeStr),
      transparent: true,
      opacity: 0.92,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    })
  );
  floorGlow.rotation.x = -Math.PI / 2;
  floorGlow.position.y = 0.30;

  g.add(arch, vortex, floorGlow);
  g.userData.vortex = vortex;
  g.userData.floorGlow = floorGlow;
  g.userData.variant = variant;
  return g;
}

/**
 * Sylvana's Sacred Tree summon: chunky low-poly trunk + layered faceted foliage cones + healing aura.
 * When `ascended === true`, transforms into the Golden-Blossom Eternal World-Tree with a floating golden crown halo!
 */
export function createSacredTreeMesh(radius = 4.0, ascended = false) {
  const g = new THREE.Group();
  const treeParts = ascended
    ? [
        { g: PRIM.cyl(7, 0.40, 0.60), c: 0xf0e3c2, p: [0, 0.90, 0], s: [0.76, 1.80, 0.76] },
        { g: PRIM.cyl(7, 0.46, 0.46), c: 0xf4c85a, p: [0, 0.95, 0], s: [0.80, 0.22, 0.80] },
        { g: PRIM.cone(6), c: 0x4bc26d, p: [0, 1.88, 0], s: [2.42, 1.42, 2.42] },
        { g: PRIM.cone(6), c: 0xf48fb8, p: [0, 2.58, 0], r: [0, 0.5, 0], s: [1.88, 1.24, 1.88] },
        { g: PRIM.cone(6), c: 0xffe27a, p: [0, 3.22, 0], s: [1.18, 0.96, 1.18] },
        { g: PRIM.octa(), c: 0xfff5c2, p: [0, 3.82, 0], s: [0.44, 0.48, 0.44] },
        { g: PRIM.ico0(), c: 0xffd166, p: [0.82, 2.08, 0.50], s: [0.38, 0.38, 0.38] },
        { g: PRIM.ico0(), c: 0x7eff9b, p: [-0.68, 2.52, 0.44], s: [0.34, 0.34, 0.34] },
        { g: PRIM.ico0(), c: 0xf799c0, p: [0.22, 2.95, -0.58], s: [0.34, 0.34, 0.34] },
      ]
    : [
        { g: PRIM.cyl(7, 0.36, 0.55), c: 0x875432, p: [0, 0.80, 0], s: [0.70, 1.60, 0.70] },
        { g: PRIM.cone(6), c: 0x3e8f52, p: [0, 1.75, 0], s: [2.15, 1.35, 2.15] },
        { g: PRIM.cone(6), c: 0x58b86b, p: [0, 2.38, 0], r: [0, 0.5, 0], s: [1.65, 1.15, 1.65] },
        { g: PRIM.cone(6), c: 0x84df8c, p: [0, 2.95, 0], s: [1.05, 0.85, 1.05] },
        { g: PRIM.ico0(), c: 0xf494bc, p: [0.68, 1.95, 0.45], s: [0.34, 0.34, 0.34] },
        { g: PRIM.ico0(), c: 0xffd166, p: [-0.55, 2.35, 0.35], s: [0.30, 0.30, 0.30] },
      ];

  const tree = buildPartMesh(treeParts, 0.056, true, ascended ? 0xffe066 : 0x000000, ascended ? 0.14 : 0);

  let halo = null;
  if (ascended) {
    halo = buildPartMesh(
      [{ g: PRIM.torus(10, 0.10), c: 0xffe27a, r: [Math.PI / 2, 0, 0], s: [2.1, 2.1, 2.1] }],
      0.04,
      false,
      0xffd15c,
      0.32
    );
    halo.position.y = 3.25;
    g.add(halo);
  }

  const aura = new THREE.Mesh(
    new THREE.PlaneGeometry(radius * 2, radius * 2),
    new THREE.MeshBasicMaterial({
      map: getRuneRingTexture(ascended ? '#ffe07d' : '#63e6be'),
      transparent: true,
      opacity: ascended ? 0.88 : 0.78,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    })
  );
  aura.rotation.x = -Math.PI / 2;
  aura.position.y = 0.08;

  g.add(tree, aura);
  g.userData.aura = aura;
  g.userData.halo = halo;
  return g;
}

/**
 * Low-poly stylized cactus / desert-temple succulent with coral flower bud (used in Sanctuary diorama & Olympus details).
 */
export function createStylizedPlantMesh(scale = 1.0) {
  const geo = cachedGeometry('prop_stylized_plant', () => {
    const green = 0x3f986d;
    const greenLight = 0x51ae7f;
    const bud = 0xf27652;
    return mergeParts([
      { g: PRIM.cyl(7, 0.46, 0.52), c: green, p: [0, 0.85, 0], s: [0.76, 1.65, 0.76] },
      { g: PRIM.ico1(), c: greenLight, p: [0, 1.65, 0], s: [0.70, 0.52, 0.70] },
      // Left upturned arm
      { g: PRIM.cyl(6, 0.45, 0.48), c: green, p: [-0.54, 0.92, 0.04], r: [0, 0, 0.62], s: [0.42, 0.82, 0.42] },
      { g: PRIM.ico0(), c: greenLight, p: [-0.78, 1.24, 0.04], s: [0.40, 0.38, 0.40] },
      // Right upturned arm
      { g: PRIM.cyl(6, 0.45, 0.48), c: green, p: [0.52, 1.08, -0.04], r: [0, 0, -0.58], s: [0.38, 0.74, 0.38] },
      { g: PRIM.ico0(), c: greenLight, p: [0.72, 1.38, -0.04], s: [0.36, 0.34, 0.36] },
      // Cute coral blossom on crown
      { g: PRIM.ico0(), c: bud, p: [0, 1.96, 0], s: [0.36, 0.28, 0.36] },
    ]);
  });
  const mesh = new THREE.Mesh(geo, createVertexToonMat());
  mesh.scale.setScalar(scale);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  addOutline(mesh, 0.046);
  return mesh;
}

/**
 * Faceted mint-aqua crystal cluster (signature foreground diorama prop from Images 1–3!).
 */
export function createCrystalClusterMesh(scale = 1.0) {
  const geo = cachedGeometry('prop_mint_crystal', () => {
    const mintA = 0x5ae6bc;
    const mintB = 0x35c49e;
    const mintHi = 0x9cf7db;
    return mergeParts([
      { g: PRIM.cyl(5, 0.12, 0.48), c: mintA, p: [0, 0.56, 0], s: [0.56, 1.15, 0.56] },
      { g: PRIM.cyl(5, 0.14, 0.46), c: mintB, p: [-0.30, 0.36, 0.16], r: [0.18, 0.4, 0.34], s: [0.40, 0.76, 0.40] },
      { g: PRIM.cyl(5, 0.14, 0.46), c: mintHi, p: [0.28, 0.30, -0.10], r: [-0.15, 0.2, -0.38], s: [0.34, 0.64, 0.34] },
    ]);
  });
  const mesh = new THREE.Mesh(geo, createVertexToonMat(0x28b896, 0.22));
  mesh.scale.setScalar(scale);
  mesh.castShadow = true;
  addOutline(mesh, 0.042);
  return mesh;
}

// ==================== MYTHIC OLYMPUS SANCTUARY PROPS ====================

/**
 * Fluted Greek/Olympus marble column with stepped plinth & gilded capital (low-poly faceted + dark navy outline).
 */
export function createOlympusColumnMesh(height = 3.5) {
  const marble = 0xf2e9d2;
  const marbleShade = 0xdccca8;
  const gold = 0xf2c14e;
  const shaftH = Math.max(1.2, height - 0.76);
  const parts = [
    // Stepped marble base plinth
    { g: PRIM.box(), c: marbleShade, p: [0, 0.14, 0], s: [0.96, 0.28, 0.96] },
    { g: PRIM.cyl(8, 0.52, 0.56), c: marble, p: [0, 0.34, 0], s: [0.80, 0.16, 0.80] },
    // Fluted 8-sided marble column shaft
    { g: PRIM.cyl(8, 0.44, 0.48), c: marble, p: [0, 0.42 + shaftH * 0.5, 0], s: [0.72, shaftH, 0.72] },
    // Decorative golden neck collar
    { g: PRIM.cyl(8, 0.52, 0.48), c: gold, p: [0, 0.42 + shaftH + 0.07, 0], s: [0.80, 0.14, 0.80] },
    // Ornate Greek capital & top abacus slab
    { g: PRIM.box(), c: gold, p: [0, 0.42 + shaftH + 0.22, 0], s: [0.98, 0.16, 0.98] },
    { g: PRIM.box(), c: marble, p: [0, 0.42 + shaftH + 0.36, 0], s: [1.08, 0.16, 1.08] },
  ];
  return buildPartMesh(parts, 0.056);
}

/**
 * Chunky fractured marble ruin column stump (adds classic Olympus Acropolis storytelling!).
 */
export function createBrokenColumnMesh(height = 1.55) {
  const marble = 0xf0e6cc;
  const marbleShade = 0xd9c8a4;
  const gold = 0xf2c14e;
  const parts = [
    { g: PRIM.box(), c: marbleShade, p: [0, 0.14, 0], s: [0.94, 0.28, 0.94] },
    { g: PRIM.cyl(8, 0.50, 0.54), c: gold, p: [0, 0.32, 0], s: [0.78, 0.12, 0.78] },
    { g: PRIM.cyl(8, 0.46, 0.48), c: marble, p: [0, 0.38 + (height - 0.5) * 0.5, 0], s: [0.72, height - 0.5, 0.72] },
    // Slanted jagged broken marble crown
    { g: PRIM.cyl(7, 0.36, 0.45), c: marbleShade, p: [-0.06, height - 0.04, 0.04], r: [0.22, 0.3, -0.32], s: [0.66, 0.34, 0.66] },
  ];
  return buildPartMesh(parts, 0.054);
}

/**
 * Sacred Olympus Golden Fire Brazier on a marble altar stand, with animated faceted flame reference.
 */
export function createTempleBrazierMesh(scale = 1.0) {
  const g = new THREE.Group();
  const base = buildPartMesh(
    [
      { g: PRIM.box(), c: 0xf4eee0, p: [0, 0.14, 0], s: [0.94, 0.28, 0.94] },
      { g: PRIM.cyl(6, 0.38, 0.48), c: 0xe6dcc4, p: [0, 0.50, 0], s: [0.68, 0.46, 0.68] },
      { g: PRIM.cyl(8, 0.58, 0.34), c: 0x33404f, p: [0, 0.88, 0], s: [0.98, 0.36, 0.98] },
      { g: PRIM.torus(8, 0.13), c: 0xf2c14e, p: [0, 1.04, 0], r: [Math.PI / 2, 0, 0], s: [0.98, 0.98, 0.98] },
    ],
    0.046
  );

  const flame = buildPartMesh(
    [
      { g: PRIM.ico0(), c: 0xff7b29, p: [0, 0.20, 0], s: [0.56, 0.62, 0.56] },
      { g: PRIM.cone(5), c: 0xffc845, p: [0, 0.54, 0], s: [0.42, 0.58, 0.42] },
      { g: PRIM.octa(), c: 0xfff2a6, p: [0, 0.36, 0.08], s: [0.26, 0.34, 0.26] },
    ],
    0.038,
    false,
    0xff8424,
    0.35
  );
  flame.position.y = 0.98;

  g.add(base, flame);
  g.scale.setScalar(scale);
  g.userData.flame = flame;
  return g;
}

/**
 * Ornate Marble & Gold Olympus Laurel Urn holding layered low-poly olive/laurel foliage cones.
 */
export function createLaurelUrnMesh(scale = 1.0) {
  const geo = cachedGeometry('prop_olympus_laurel_urn', () => {
    return mergeParts([
      { g: PRIM.cyl(8, 0.44, 0.32), c: 0xf0e6cc, p: [0, 0.34, 0], s: [0.84, 0.68, 0.84] },
      { g: PRIM.torus(8, 0.14), c: 0xf2c14e, p: [0, 0.66, 0], r: [Math.PI / 2, 0, 0], s: [0.82, 0.82, 0.82] },
      // Lush layered olive-laurel low-poly shrub cones
      { g: PRIM.cone(5), c: 0x3f8f5a, p: [0, 1.06, 0], s: [0.92, 0.92, 0.92] },
      { g: PRIM.cone(5), c: 0x55b06e, p: [-0.26, 0.94, 0.16], r: [0.12, 0.4, 0.22], s: [0.64, 0.72, 0.64] },
      { g: PRIM.cone(5), c: 0x67c47a, p: [0.24, 0.98, -0.10], r: [-0.1, 0.8, -0.22], s: [0.62, 0.76, 0.62] },
      // Golden laurel berries
      { g: PRIM.ico0(), c: 0xf4c85a, p: [0, 1.54, 0], s: [0.22, 0.22, 0.22] },
      { g: PRIM.ico0(), c: 0xf4c85a, p: [0.28, 1.15, 0.22], s: [0.16, 0.16, 0.16] },
    ]);
  });
  const mesh = new THREE.Mesh(geo, createVertexToonMat());
  mesh.scale.setScalar(scale);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  addOutline(mesh, 0.044);
  return mesh;
}

/**
 * Chunky faceted low-poly cloud cluster drifting beside the floating Olympus island!
 */
export function createCloudClusterMesh(scale = 1.0) {
  const geo = cachedGeometry('prop_olympus_cloud', () => {
    const white = 0xfaf5e8;
    const soft = 0xddebe8;
    return mergeParts([
      { g: PRIM.ico1(), c: white, p: [0, 0.12, 0], s: [1.35, 0.78, 0.98] },
      { g: PRIM.ico1(), c: white, p: [-0.68, -0.02, 0.08], s: [0.95, 0.62, 0.82] },
      { g: PRIM.ico1(), c: soft, p: [0.72, -0.05, -0.06], s: [0.92, 0.58, 0.80] },
      { g: PRIM.ico0(), c: soft, p: [0.10, -0.20, 0.14], s: [1.10, 0.44, 0.76] },
    ]);
  });
  const mesh = new THREE.Mesh(geo, createVertexToonMat());
  mesh.scale.setScalar(scale);
  addOutline(mesh, 0.056);
  return mesh;
}

// ==================== SPECIAL ROOMS & BLESSING ALTAR PROPS ====================

/**
 * Chunky low-poly Mythic Merchant NPC ("Mercader del Olimpo") with hooded teal-gold cloak,
 * winged golden helm, dark visor + cream eyes, and glowing lantern staff.
 */
export function createMerchantNpcMesh() {
  const g = new THREE.Group();
  const bodyGroup = new THREE.Group();

  const parts = [
    // Cloak robe body
    { g: PRIM.cyl(7, 0.42, 0.62), c: 0x266b73, p: [0, 0.62, 0], s: [1.12, 1.24, 1.04] },
    // Golden sash & trim
    { g: PRIM.box(), c: 0xf4c85a, p: [0, 0.66, 0.34], s: [0.24, 0.96, 0.12] },
    { g: PRIM.cyl(7, 0.56, 0.56), c: 0xf4c85a, p: [0, 0.98, 0], s: [0.92, 0.16, 0.88] },
    // Big backpack of mythic wares behind shoulders
    { g: PRIM.box(), c: 0x8f5636, p: [0, 0.95, -0.52], s: [0.88, 0.86, 0.46] },
    { g: PRIM.cyl(6), c: 0xf4c85a, p: [0, 1.44, -0.52], r: [0, 0, Math.PI / 2], s: [0.34, 0.86, 0.34] },
    // Hooded chibi head
    { g: PRIM.box(), c: 0x1e565e, p: [0, 1.48, 0], s: [0.88, 0.80, 0.84] },
    // Dark visor + bright cream friendly eyes
    { g: PRIM.box(), c: 0x18202c, p: [0, 1.46, 0.41], s: [0.64, 0.36, 0.08] },
    { g: PRIM.box(), c: 0xfff4cc, p: [-0.14, 1.47, 0.46], s: [0.14, 0.18, 0.05] },
    { g: PRIM.box(), c: 0xfff4cc, p: [0.14, 1.47, 0.46], s: [0.14, 0.18, 0.05] },
    // Winged Hermes golden merchant cap
    { g: PRIM.cyl(6, 0.35, 0.52), c: 0xf4c85a, p: [0, 1.96, 0], s: [0.96, 0.24, 0.92] },
    { g: PRIM.cone(4), c: 0xfff2c2, p: [-0.56, 2.04, 0], r: [0, 0, 0.95], s: [0.22, 0.52, 0.16] },
    { g: PRIM.cone(4), c: 0xfff2c2, p: [0.56, 2.04, 0], r: [0, 0, -0.95], s: [0.22, 0.52, 0.16] },
    // Lantern staff on right side
    { g: PRIM.cyl(6), c: 0x8f5636, p: [0.76, 1.05, 0.24], s: [0.14, 2.1, 0.14] },
    { g: PRIM.octa(), c: 0x63e6be, p: [0.76, 2.18, 0.24], s: [0.42, 0.50, 0.42] },
  ];

  const mesh = buildPartMesh(parts, 0.052);
  bodyGroup.add(mesh);

  const rug = new THREE.Mesh(
    new THREE.PlaneGeometry(3.2, 1.9),
    new THREE.MeshBasicMaterial({ color: 0x9c3248, side: THREE.DoubleSide })
  );
  rug.rotation.x = -Math.PI / 2;
  rug.position.set(0, 0.04, 0.65);

  const rugTrim = new THREE.Mesh(
    new THREE.RingGeometry(1.1, 1.32, 24),
    new THREE.MeshBasicMaterial({
      map: getFootRingTexture('#f4c85a', '#1b2633'),
      transparent: true,
      opacity: 0.9,
      depthWrite: false,
    })
  );
  rugTrim.rotation.x = -Math.PI / 2;
  rugTrim.position.set(0, 0.06, 0);

  g.add(bodyGroup, rug, rugTrim);
  g.userData.body = bodyGroup;
  return g;
}

/**
 * Floating Golden Blessing Orb (displayed on Shop pedestals or Blessing shrines).
 */
export function createBlessingOrbMesh() {
  const parts = [
    { g: PRIM.octa(), c: 0x63e6be, p: [0, 0, 0], s: [0.62, 0.78, 0.62] },
    { g: PRIM.torus(8, 0.12), c: 0xffe066, p: [0, 0, 0], r: [Math.PI / 3, 0, 0], s: [0.88, 0.88, 0.88] },
  ];
  return buildPartMesh(parts, 0.042, true, 0x63e6be, 0.3);
}

/**
 * Marble & Gold Display Pedestal for the Merchant's items in SHOP rooms.
 */
export function createShopPedestalMesh(accentColor = '#ffd15c') {
  const g = new THREE.Group();
  const baseParts = [
    { g: PRIM.cyl(8, 0.56, 0.62), c: 0xdccca8, p: [0, 0.14, 0], s: [1.32, 0.28, 1.32] },
    { g: PRIM.cyl(8, 0.44, 0.48), c: 0xf2e9d2, p: [0, 0.54, 0], s: [0.96, 0.58, 0.96] },
    { g: PRIM.cyl(8, 0.54, 0.50), c: 0xf4c85a, p: [0, 0.88, 0], s: [1.14, 0.14, 1.14] },
  ];
  const plinth = buildPartMesh(baseParts, 0.048);

  const glow = new THREE.Mesh(
    new THREE.PlaneGeometry(2.1, 2.1),
    new THREE.MeshBasicMaterial({
      map: getFootRingTexture(accentColor, '#1b2633'),
      transparent: true,
      opacity: 0.88,
      depthWrite: false,
    })
  );
  glow.rotation.x = -Math.PI / 2;
  glow.position.y = 0.055;

  const itemAnchor = new THREE.Group();
  itemAnchor.position.y = 1.48;

  g.add(plinth, glow, itemAnchor);
  g.userData.glow = glow;
  g.userData.itemAnchor = itemAnchor;
  return g;
}

/**
 * Divine Blessing Altar ("Altar de Bendiciones") spawning on cleared Portal floors & after Bosses.
 */
export function createBlessingAltarMesh() {
  const g = new THREE.Group();
  const baseParts = [
    { g: PRIM.cyl(8, 0.60, 0.68), c: 0xe6d8b5, p: [0, 0.16, 0], s: [1.56, 0.32, 1.56] },
    { g: PRIM.cyl(8, 0.42, 0.50), c: 0xf5efe0, p: [0, 0.64, 0], s: [1.02, 0.68, 1.02] },
    { g: PRIM.cyl(8, 0.56, 0.46), c: 0xf4c85a, p: [0, 1.04, 0], s: [1.26, 0.16, 1.26] },
  ];
  const base = buildPartMesh(baseParts, 0.052);

  const crystalMat = createToonMat(0x63e6be, 0x2ec99b, 0.5);
  const crystal = addOutline(new THREE.Mesh(PRIM.octa(), crystalMat), 0.045, INK_HEX);
  crystal.scale.set(0.62, 0.92, 0.62);
  crystal.position.y = 1.82;

  const halo = buildPartMesh(
    [{ g: PRIM.torus(10, 0.10), c: 0xffe066, r: [Math.PI / 2, 0, 0], s: [1.22, 1.22, 1.22] }],
    0.038,
    false,
    0xffd15c,
    0.35
  );
  halo.position.y = 1.82;

  const glow = new THREE.Mesh(
    new THREE.PlaneGeometry(3.2, 3.2),
    new THREE.MeshBasicMaterial({
      map: getRuneRingTexture('#63e6be'),
      transparent: true,
      opacity: 0.92,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    })
  );
  glow.rotation.x = -Math.PI / 2;
  glow.position.y = 0.07;

  g.add(base, crystal, halo, glow);
  g.userData.crystal = crystal;
  g.userData.halo = halo;
  g.userData.glow = glow;
  return g;
}

/**
 * Dramatic Crimson-Obsidian Risk Altar ("Altar de Riesgo") in ALTAR special rooms.
 */
export function createRiskAltarMesh() {
  const g = new THREE.Group();
  const baseParts = [
    // Stepped obsidian dais
    { g: PRIM.cyl(8, 0.64, 0.72), c: 0x2d2438, p: [0, 0.18, 0], s: [1.92, 0.36, 1.92] },
    { g: PRIM.cyl(8, 0.48, 0.56), c: 0x453554, p: [0, 0.68, 0], s: [1.26, 0.72, 1.26] },
    // Crimson-gold offering chalice rim
    { g: PRIM.cyl(8, 0.62, 0.44), c: 0xc93b4b, p: [0, 1.12, 0], s: [1.46, 0.24, 1.46] },
    { g: PRIM.cyl(8, 0.46, 0.46), c: 0xffd15c, p: [0, 1.24, 0], s: [1.14, 0.08, 1.14] },
    // Two jagged ritual horns flanking the bowl
    { g: PRIM.cone(4), c: 0x2d2438, p: [-0.88, 1.38, 0], r: [0, 0, 0.36], s: [0.34, 0.96, 0.34] },
    { g: PRIM.cone(4), c: 0x2d2438, p: [0.88, 1.38, 0], r: [0, 0, -0.36], s: [0.34, 0.96, 0.34] },
  ];
  const base = buildPartMesh(baseParts, 0.056);

  const crystalMat = createToonMat(0xff4d6d, 0xd61c4e, 0.55);
  const crystal = addOutline(new THREE.Mesh(PRIM.octa(), crystalMat), 0.048, INK_HEX);
  crystal.scale.set(0.68, 0.98, 0.68);
  crystal.position.y = 1.96;

  const glow = new THREE.Mesh(
    new THREE.PlaneGeometry(3.8, 3.8),
    new THREE.MeshBasicMaterial({
      map: getRuneRingTexture('#ff4d6d'),
      transparent: true,
      opacity: 0.88,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    })
  );
  glow.rotation.x = -Math.PI / 2;
  glow.position.y = 0.07;

  g.add(base, crystal, glow);
  g.userData.crystal = crystal;
  g.userData.glow = glow;
  return g;
}

/**
 * Floating Single-Blessing Icon Medallion (shown on Merchant pedestal when a single random blessing rolls!).
 * Displays the exact blessing's icon sticker inside a gilded spinning halo so the player immediately sees what it is.
 */
export function createBlessingIconPlaqueMesh(blessingDef) {
  const g = new THREE.Group();
  const accentStr = blessingDef?.accentColor || '#63e6be';
  const accentNum = Number.parseInt(accentStr.replace('#', ''), 16) || 0x63e6be;

  // Spinning horizontal gilded-accent halo orbiting beneath the icon sticker (no sprite clipping!)
  const halo = buildPartMesh(
    [{ g: PRIM.torus(10, 0.11), c: accentNum, r: [Math.PI / 2, 0, 0], s: [0.96, 0.96, 0.96] }],
    0.036,
    false,
    accentNum,
    0.35
  );
  halo.position.y = -0.26;

  // Camera-facing crisp sticker sprite showing the exact single Blessing's icon clearly unobstructed!
  const tex = getBlessingIconTexture(blessingDef?.id || 'blessing', blessingDef?.icon || '✦', accentStr);
  const spriteMat = new THREE.SpriteMaterial({ map: tex, transparent: true });
  const sprite = new THREE.Sprite(spriteMat);
  sprite.scale.set(1.14, 1.14, 1.14);
  sprite.position.y = 0.24;
  sprite.renderOrder = 2;

  g.add(halo, sprite);
  g.userData.halo = halo;
  return g;
}

/**
 * Dramatic Crimson Blood-Challenge Arena Floor Seal ("Desafío de Sangre") for CHALLENGE special rooms.
 */
export function createBloodChallengeSealMesh() {
  const g = new THREE.Group();

  // Giant glowing crimson rune circle in the center of the arena
  const outerGlow = new THREE.Mesh(
    new THREE.PlaneGeometry(6.8, 6.8),
    new THREE.MeshBasicMaterial({
      map: getRuneRingTexture('#ff3b5c'),
      transparent: true,
      opacity: 0.78,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    })
  );
  outerGlow.rotation.x = -Math.PI / 2;
  outerGlow.position.y = 0.06;

  // Inner sharp crimson-gold octagon arena disc
  const innerDisc = new THREE.Mesh(
    new THREE.RingGeometry(1.65, 2.05, 8),
    new THREE.MeshBasicMaterial({
      color: 0xff5a68,
      transparent: true,
      opacity: 0.52,
      side: THREE.DoubleSide,
      depthWrite: false,
    })
  );
  innerDisc.rotation.x = -Math.PI / 2;
  innerDisc.position.y = 0.07;

  // 4 short spiked obsidian ritual braziers placed safely in outer diagonal corners (non-blocking center!)
  const pillarOffsets = [
    [-5.8, -3.6],
    [5.8, -3.6],
    [-5.8, 3.6],
    [5.8, 3.6],
  ];
  const flames = [];
  for (const [px, pz] of pillarOffsets) {
    const pGroup = new THREE.Group();
    const stand = buildPartMesh(
      [
        { g: PRIM.cyl(6, 0.5, 0.6), c: 0x2a1f30, p: [0, 0.25, 0], s: [0.95, 0.5, 0.95] },
        { g: PRIM.cyl(6, 0.42, 0.48), c: 0x8f2238, p: [0, 0.68, 0], s: [0.76, 0.42, 0.76] },
        { g: PRIM.torus(6, 0.12), c: 0xf4c85a, p: [0, 0.92, 0], r: [Math.PI / 2, 0, 0], s: [0.84, 0.84, 0.84] },
      ],
      0.044
    );
    const flame = buildPartMesh(
      [{ g: PRIM.cone(5), c: 0xff4d6d, p: [0, 0.34, 0], s: [0.46, 0.72, 0.46] }],
      0.036,
      false,
      0xff2a55,
      0.55
    );
    flame.position.y = 0.92;
    pGroup.add(stand, flame);
    pGroup.position.set(px, 0, pz);
    g.add(pGroup);
    flames.push(flame);
  }

  g.add(outerGlow, innerDisc);
  g.userData.outerGlow = outerGlow;
  g.userData.innerDisc = innerDisc;
  g.userData.flames = flames;
  g.userData.pillarCoords = pillarOffsets;
  return g;
}

/**
 * Golden-Amber Elite & Traps Chamber Seal ("Cámara de Élites") for ELITE_TRAP special rooms.
 * Distinct amber-gold hazard rune + 4 bronze spiked corner beacons so it reads unmistakably from Blood Challenge.
 */
export function createEliteChamberSealMesh() {
  const g = new THREE.Group();

  const outerGlow = new THREE.Mesh(
    new THREE.PlaneGeometry(6.2, 6.2),
    new THREE.MeshBasicMaterial({
      map: getRuneRingTexture('#ffaa2b'),
      transparent: true,
      opacity: 0.80,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    })
  );
  outerGlow.rotation.x = -Math.PI / 2;
  outerGlow.position.y = 0.06;

  const innerDisc = new THREE.Mesh(
    new THREE.RingGeometry(1.45, 1.88, 6),
    new THREE.MeshBasicMaterial({
      color: 0xffd15c,
      transparent: true,
      opacity: 0.56,
      side: THREE.DoubleSide,
      depthWrite: false,
    })
  );
  innerDisc.rotation.x = -Math.PI / 2;
  innerDisc.position.y = 0.07;

  // 4 outer bronze-gold elite warning beacons near room corners (leaves arena floor open for dense traps!)
  const pillarOffsets = [
    [-6.8, -4.4],
    [6.8, -4.4],
    [-6.8, 4.4],
    [6.8, 4.4],
  ];
  const flames = [];
  for (const [px, pz] of pillarOffsets) {
    const pGroup = new THREE.Group();
    const stand = buildPartMesh(
      [
        { g: PRIM.box(), c: 0x3b2d24, p: [0, 0.24, 0], s: [0.92, 0.48, 0.92] },
        { g: PRIM.cyl(4, 0.44, 0.54), c: 0xb56d22, p: [0, 0.68, 0], s: [0.76, 0.44, 0.76] },
        { g: PRIM.box(), c: 0xf4c85a, p: [0, 0.94, 0], s: [0.84, 0.14, 0.84] },
      ],
      0.044
    );
    const crownGem = buildPartMesh(
      [{ g: PRIM.octa(), c: 0xffbe3b, p: [0, 0.36, 0], s: [0.44, 0.62, 0.44] }],
      0.036,
      false,
      0xff9f1c,
      0.55
    );
    crownGem.position.y = 0.96;
    pGroup.add(stand, crownGem);
    pGroup.position.set(px, 0, pz);
    g.add(pGroup);
    flames.push(crownGem);
  }

  g.add(outerGlow, innerDisc);
  g.userData.outerGlow = outerGlow;
  g.userData.innerDisc = innerDisc;
  g.userData.flames = flames;
  g.userData.pillarCoords = pillarOffsets;
  return g;
}

/**
 * Helper: Floating HP Bar above destructible room structures (Mana Crystal / Gold Statue).
 */
function createStructureHpBar(yOffset = 3.25, fillHex = 0xa57bff) {
  const hpBg = new THREE.Mesh(
    new THREE.PlaneGeometry(1.75, 0.24),
    new THREE.MeshBasicMaterial({ color: INK_HEX, side: THREE.DoubleSide })
  );
  hpBg.position.set(0, yOffset, 0);
  const hpFill = new THREE.Mesh(
    new THREE.PlaneGeometry(1.62, 0.145),
    new THREE.MeshBasicMaterial({ color: fillHex, side: THREE.DoubleSide })
  );
  hpFill.position.set(0, 0, 0.012);
  hpBg.add(hpFill);
  hpBg.visible = false;
  return { hpBg, hpFill };
}

/**
 * Destructible Arcane Mana Crystal Spire ("Estructura de Maná") for MANA_ROOM special rooms.
 * Shatters when destroyed to drop 80–180 Mana points!
 */
export function createManaStructureMesh() {
  const g = new THREE.Group();

  // Persistent carved marble & indigo pedestal base (remains as shattered stub after destruction)
  const baseParts = [
    { g: PRIM.cyl(8, 0.72, 0.80), c: 0xd9d2e8, p: [0, 0.18, 0], s: [2.15, 0.36, 2.15] },
    { g: PRIM.cyl(8, 0.56, 0.64), c: 0x3b2c5c, p: [0, 0.50, 0], s: [1.56, 0.32, 1.56] },
    { g: PRIM.torus(8, 0.11), c: 0xb78cff, p: [0, 0.68, 0], r: [Math.PI / 2, 0, 0], s: [1.52, 1.52, 1.52] },
  ];
  const base = buildPartMesh(baseParts, 0.056);

  // Destructible upper crystal cluster (central towering spire + 4 angled flank crystals)
  const body = new THREE.Group();
  const crystalParts = [
    { g: PRIM.octa(), c: 0x9c6bff, p: [0, 1.72, 0], s: [0.95, 1.95, 0.95] },
    { g: PRIM.octa(), c: 0xc29cff, p: [0, 2.08, 0], s: [0.56, 1.15, 0.56] },
    { g: PRIM.octa(), c: 0x7b4ce0, p: [-0.66, 1.24, 0.24], r: [0.22, 0, 0.42], s: [0.46, 1.05, 0.46] },
    { g: PRIM.octa(), c: 0x8d5cf5, p: [0.66, 1.28, -0.22], r: [-0.22, 0, -0.40], s: [0.48, 1.10, 0.48] },
    { g: PRIM.octa(), c: 0x6f40d4, p: [0.18, 1.18, 0.64], r: [0.44, 0, -0.14], s: [0.42, 0.95, 0.42] },
    { g: PRIM.octa(), c: 0xae82ff, p: [-0.22, 1.22, -0.62], r: [-0.42, 0, 0.16], s: [0.44, 1.02, 0.44] },
  ];
  const cluster = buildPartMesh(crystalParts, 0.054, true, 0x7a42f4, 0.42);
  body.add(cluster);

  // 3 hovering orbital mana shards
  const shards = new THREE.Group();
  shards.position.y = 1.95;
  for (let i = 0; i < 3; i++) {
    const a = (i / 3) * Math.PI * 2;
    const sh = buildPartMesh(
      [{ g: PRIM.octa(), c: 0xdac2ff, s: [0.28, 0.52, 0.28] }],
      0.036,
      false,
      0xa57bff,
      0.5
    );
    sh.position.set(Math.cos(a) * 1.28, (i % 2) * 0.28, Math.sin(a) * 1.28);
    shards.add(sh);
  }

  // Luminous arcane violet floor rune ring
  const glow = new THREE.Mesh(
    new THREE.PlaneGeometry(4.2, 4.2),
    new THREE.MeshBasicMaterial({
      map: getRuneRingTexture('#b78cff'),
      transparent: true,
      opacity: 0.92,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    })
  );
  glow.rotation.x = -Math.PI / 2;
  glow.position.y = 0.065;

  const { hpBg, hpFill } = createStructureHpBar(3.65, 0xb78cff);

  g.add(base, body, shards, glow, hpBg);
  g.userData.body = body;
  g.userData.shards = shards;
  g.userData.glow = glow;
  g.userData.hpBg = hpBg;
  g.userData.hpFill = hpFill;
  return g;
}

/**
 * Destructible Golden Deity Statue ("Estatua de Oro") for GOLD_ROOM special rooms.
 * Shatters when destroyed to drop 20–50 Run Gold Coins!
 */
export function createGoldStatueMesh() {
  const g = new THREE.Group();

  // Persistent stepped marble-and-bronze plinth (stays as fractured base after destruction)
  const baseParts = [
    { g: PRIM.box(), c: 0xeadcc0, p: [0, 0.20, 0], s: [2.16, 0.40, 2.16] },
    { g: PRIM.box(), c: 0xd8c39b, p: [0, 0.54, 0], s: [1.68, 0.28, 1.68] },
    { g: PRIM.box(), c: 0xc9962c, p: [0, 0.72, 0], s: [1.46, 0.12, 1.46] },
  ];
  const base = buildPartMesh(baseParts, 0.056);

  // Destructible gleaming golden low-poly deity idol with laurel crown, wings & held sun-coin orb
  const body = new THREE.Group();
  const statueParts = [
    // Draped golden robe pedestal lower body
    { g: PRIM.cyl(6, 0.44, 0.56), c: 0xf4c430, p: [0, 1.24, 0], s: [1.18, 0.96, 1.02] },
    // Sculpted torso & chest armor
    { g: PRIM.box(), c: 0xffd659, p: [0, 1.94, 0], s: [1.02, 0.78, 0.64] },
    // Broad golden pauldrons
    { g: PRIM.box(), c: 0xe6a825, p: [-0.66, 2.12, 0], r: [0, 0, 0.25], s: [0.46, 0.34, 0.56] },
    { g: PRIM.box(), c: 0xe6a825, p: [0.66, 2.12, 0], r: [0, 0, -0.25], s: [0.46, 0.34, 0.56] },
    // Raised stylized golden wings framing the idol
    { g: PRIM.box(), c: 0xffe07d, p: [-0.94, 2.18, -0.24], r: [0, 0.28, 0.42], s: [0.82, 1.05, 0.16] },
    { g: PRIM.box(), c: 0xffe07d, p: [0.94, 2.18, -0.24], r: [0, -0.28, -0.42], s: [0.82, 1.05, 0.16] },
    // Sculpted head & radiant crown
    { g: PRIM.box(), c: 0xffdc70, p: [0, 2.62, 0.02], s: [0.58, 0.56, 0.56] },
    { g: PRIM.cone(4), c: 0xfff0a0, p: [0, 3.08, 0.02], s: [0.42, 0.44, 0.42] },
    { g: PRIM.cone(4), c: 0xf4c430, p: [-0.26, 2.98, 0.02], r: [0, 0, 0.38], s: [0.24, 0.34, 0.24] },
    { g: PRIM.cone(4), c: 0xf4c430, p: [0.26, 2.98, 0.02], r: [0, 0, -0.38], s: [0.24, 0.34, 0.24] },
    // Gleaming golden coin-orb held in front
    { g: PRIM.octa(), c: 0xfff5b8, p: [0, 1.88, 0.52], s: [0.42, 0.42, 0.28] },
  ];
  const idol = buildPartMesh(statueParts, 0.052, true, 0xd4961a, 0.32);
  body.add(idol);

  // Spinning golden halo behind the idol's crown
  const halo = buildPartMesh(
    [{ g: PRIM.torus(10, 0.095), c: 0xffe57f, r: [0, 0, 0], s: [1.18, 1.18, 1.18] }],
    0.036,
    false,
    0xffd15c,
    0.45
  );
  halo.position.set(0, 2.64, -0.22);

  // Warm golden floor rune ring
  const glow = new THREE.Mesh(
    new THREE.PlaneGeometry(4.2, 4.2),
    new THREE.MeshBasicMaterial({
      map: getRuneRingTexture('#ffd15c'),
      transparent: true,
      opacity: 0.92,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    })
  );
  glow.rotation.x = -Math.PI / 2;
  glow.position.y = 0.065;

  const { hpBg, hpFill } = createStructureHpBar(4.18, 0xffd15c);

  g.add(base, body, halo, glow, hpBg);
  g.userData.body = body;
  g.userData.halo = halo;
  g.userData.glow = glow;
  g.userData.hpBg = hpBg;
  g.userData.hpFill = hpFill;
  return g;
}

// =========================================================================
// ==================== PANTHEON LOBBY 3D MODELS ===========================
// =========================================================================

/**
 * El Forjador Supremo de los Dioses (Supreme Forger NPC + Runic Anvil + Articulated Hammer Pivot).
 * During weapon forge & Supreme Ascension cinematics, `hammerArmPivot` swings overhead and slams the anvil!
 */
export function createSupremeForgerNpcMesh() {
  const g = new THREE.Group();

  // Stepped marble-and-obsidian forge dais
  const daisParts = [
    { g: PRIM.cyl(8, 2.35, 2.52), c: 0xf1e6cc, p: [0, 0.14, 0], s: [1, 0.28, 1] },
    { g: PRIM.cyl(8, 2.08, 2.22), c: 0xe6b95c, p: [0, 0.30, 0], s: [1, 0.12, 1] },
    { g: PRIM.cyl(8, 1.92, 1.98), c: 0x3a3238, p: [0, 0.37, 0], s: [1, 0.06, 1] },
  ];
  const dais = buildPartMesh(daisParts, 0.058);

  // Heavy Runic Olympic Anvil placed in front of the Forger (z = +0.86)
  const anvilParts = [
    { g: PRIM.box(), c: 0x2e2a33, p: [0, 0.56, 0.86], s: [0.96, 0.26, 0.62] },
    { g: PRIM.box(), c: 0x45414f, p: [0, 0.84, 0.86], s: [0.64, 0.34, 0.44] },
    { g: PRIM.box(), c: 0x5c5769, p: [0, 1.12, 0.86], s: [1.34, 0.28, 0.62] },
    // Horn of the anvil pointing right (+X)
    { g: PRIM.cone(4), c: 0x726c82, p: [0.92, 1.12, 0.86], r: [0, 0, -Math.PI / 2], s: [0.28, 0.56, 0.34] },
    // Golden forge rune inlay on top of the anvil
    { g: PRIM.box(), c: 0xffb703, p: [0, 1.27, 0.86], s: [0.76, 0.05, 0.34] },
  ];
  const anvil = buildPartMesh(anvilParts, 0.048, true, 0xff8c24, 0.18);

  // Glowing ember forge basin behind-left of the Forger
  const embersParts = [
    { g: PRIM.cyl(6, 0.58, 0.68), c: 0x4c3f44, p: [-1.42, 0.62, -0.52], s: [1, 0.68, 1] },
    { g: PRIM.cyl(6, 0.64, 0.60), c: 0xf2c14e, p: [-1.42, 0.98, -0.52], s: [1, 0.14, 1] },
    { g: PRIM.octa(), c: 0xff5400, p: [-1.42, 1.16, -0.52], s: [0.46, 0.32, 0.46] },
    { g: PRIM.octa(), c: 0xffe066, p: [-1.42, 1.32, -0.52], s: [0.26, 0.28, 0.26] },
  ];
  const embers = buildPartMesh(embersParts, 0.045, true, 0xff6200, 0.55);

  // Bulky Supreme Forger God standing at (0, 0.4, -0.32) facing forward (+Z toward anvil)
  const forgerBody = new THREE.Group();
  forgerBody.position.set(0, 0.40, -0.32);

  const bodyParts = [
    // Sturdy bronze-armored boots
    { g: PRIM.box(), c: 0x3b3036, p: [-0.30, 0.22, 0], s: [0.36, 0.42, 0.44] },
    { g: PRIM.box(), c: 0x3b3036, p: [0.30, 0.22, 0], s: [0.36, 0.42, 0.44] },
    // Heavy leather-and-gold smithing apron
    { g: PRIM.box(), c: 0x8f3f2c, p: [0, 0.68, 0.08], s: [0.98, 0.72, 0.64] },
    { g: PRIM.box(), c: 0xf2c14e, p: [0, 0.96, 0.12], s: [1.04, 0.16, 0.66] },
    // Massive broad chest armor
    { g: PRIM.box(), c: 0x564d5c, p: [0, 1.28, 0], s: [1.22, 0.76, 0.72] },
    // Molten-gold forge crest on chest
    { g: PRIM.octa(), c: 0xffb703, p: [0, 1.30, 0.38], s: [0.26, 0.30, 0.14] },
    // Massive anvil-shaped pauldrons
    { g: PRIM.box(), c: 0xf2c14e, p: [-0.78, 1.50, 0], r: [0, 0, 0.22], s: [0.54, 0.40, 0.68] },
    { g: PRIM.box(), c: 0xf2c14e, p: [0.78, 1.50, 0], r: [0, 0, -0.22], s: [0.54, 0.40, 0.68] },
    // Left arm holding forge tongs
    { g: PRIM.box(), c: 0x6e5c64, p: [-0.74, 1.06, 0.18], r: [-0.4, 0, 0.1], s: [0.34, 0.62, 0.34] },
    // Head + horned golden smith crown + glowing visor + braided fire-bronze beard
    { g: PRIM.box(), c: 0x3a323b, p: [0, 1.94, 0], s: [0.76, 0.64, 0.70] },
    { g: PRIM.box(), c: 0xf2c14e, p: [0, 2.28, 0], s: [0.84, 0.22, 0.76] },
    { g: PRIM.cone(4), c: 0xffd15c, p: [-0.38, 2.52, 0], r: [0, 0, 0.32], s: [0.18, 0.36, 0.18] },
    { g: PRIM.cone(4), c: 0xffd15c, p: [0.38, 2.52, 0], r: [0, 0, -0.32], s: [0.18, 0.36, 0.18] },
    // Glowing forge-fire eyes
    { g: PRIM.box(), c: 0xffb703, p: [-0.16, 1.96, 0.36], s: [0.16, 0.12, 0.05] },
    { g: PRIM.box(), c: 0xffb703, p: [0.16, 1.96, 0.36], s: [0.16, 0.12, 0.05] },
    // Sculpted molten-bronze beard
    { g: PRIM.cone(5), c: 0xd96b27, p: [0, 1.58, 0.34], r: [Math.PI, 0, 0], s: [0.46, 0.56, 0.24] },
  ];
  const forgerMesh = buildPartMesh(bodyParts, 0.052);
  forgerBody.add(forgerMesh);

  // Articulated Right Arm + Colossal Golden-Obsidian Forge Hammer
  const hammerArmPivot = new THREE.Group();
  hammerArmPivot.position.set(0.76, 1.44, 0.06);
  const hammerParts = [
    // Arm
    { g: PRIM.box(), c: 0x6e5c64, p: [0.02, -0.26, 0.18], r: [-0.6, 0, 0], s: [0.34, 0.62, 0.34] },
    // Long gilded hammer haft
    { g: PRIM.cyl(6, 0.075, 0.085), c: 0x8f4e27, p: [0.02, -0.18, 0.86], r: [Math.PI / 2, 0, 0], s: [1, 1.48, 1] },
    // Massive glowing hammer head
    { g: PRIM.box(), c: 0x3b3544, p: [0.02, -0.18, 1.56], s: [0.58, 0.78, 0.56] },
    { g: PRIM.box(), c: 0xffb703, p: [0.02, -0.18, 1.56], s: [0.64, 0.22, 0.62] },
    { g: PRIM.box(), c: 0xff6200, p: [0.02, -0.58, 1.56], s: [0.44, 0.08, 0.44] },
  ];
  const hammerMesh = buildPartMesh(hammerParts, 0.044, true, 0xff9f1c, 0.28);
  hammerArmPivot.add(hammerMesh);
  forgerBody.add(hammerArmPivot);

  // Floor forge halo ring
  const glow = new THREE.Mesh(
    new THREE.PlaneGeometry(5.8, 5.8),
    new THREE.MeshBasicMaterial({
      map: getRuneRingTexture('#ffaa2b'),
      transparent: true,
      opacity: 0.72,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    })
  );
  glow.rotation.x = -Math.PI / 2;
  glow.position.y = 0.055;

  g.add(dais, anvil, embers, forgerBody, glow);
  g.userData.forgerBody = forgerBody;
  g.userData.hammerArmPivot = hammerArmPivot;
  g.userData.anvilPosLocal = new THREE.Vector3(0, 1.28, 0.86);
  g.userData.glow = glow;
  return g;
}

/**
 * Evolving Prayer Statue ("Estatua de la Plegaria") for the Pantheon Lobby.
 * Visually evolves from Locked (cracked stone) -> Lv.0 Base (ivory marble) -> Lv.1 (gold trim + braziers)
 * -> Lv.2 (mint crystals) -> Lv.3 (floating celestial sword/orb) -> Lv.4 (twin rune rings) -> Lv.5 (full solar halo!).
 */
export function createPrayerStatueMesh(unlocked = false, level = 0) {
  const g = new THREE.Group();
  const lvl = unlocked ? Math.max(0, Math.min(5, Math.floor(level || 0))) : -1;

  const marbleMain = unlocked ? 0xf5efe0 : 0x7f8896;
  const marbleShade = unlocked ? 0xe5d6b7 : 0x626b78;
  const goldTrim = unlocked && lvl >= 1 ? 0xf2c14e : unlocked ? 0xd9c291 : 0x525a66;

  // Stepped Olympus plinth
  const baseParts = [
    { g: PRIM.cyl(8, 1.72, 1.88), c: marbleMain, p: [0, 0.16, 0], s: [1, 0.32, 1] },
    { g: PRIM.cyl(8, 1.38, 1.48), c: goldTrim, p: [0, 0.38, 0], s: [1, 0.16, 1] },
    { g: PRIM.box(), c: marbleShade, p: [0, 0.68, 0], s: [1.46, 0.46, 1.46] },
  ];
  const base = buildPartMesh(baseParts, 0.056);
  g.add(base);

  // Guardian deity statue holding offering hands forward
  const statueParts = [
    // Robed lower pedestal column
    { g: PRIM.cyl(6, 0.44, 0.56), c: marbleMain, p: [0, 1.36, 0], s: [1.14, 0.96, 1.02] },
    // Torso & draped cape
    { g: PRIM.box(), c: marbleMain, p: [0, 2.06, 0], s: [0.96, 0.74, 0.62] },
    { g: PRIM.box(), c: goldTrim, p: [0, 2.08, 0.33], s: [0.34, 0.64, 0.06] },
    // Extended offering arms holding an altar tray forward (+Z)
    { g: PRIM.box(), c: marbleShade, p: [-0.56, 1.98, 0.28], r: [-0.35, 0.2, 0], s: [0.28, 0.30, 0.68] },
    { g: PRIM.box(), c: marbleShade, p: [0.56, 1.98, 0.28], r: [-0.35, -0.2, 0], s: [0.28, 0.30, 0.68] },
    // Pauldrons & wings (bigger & more majestic as level climbs!)
    { g: PRIM.box(), c: goldTrim, p: [-0.64, 2.28, 0], r: [0, 0, 0.22], s: [0.42, 0.28, 0.46] },
    { g: PRIM.box(), c: goldTrim, p: [0.64, 2.28, 0], r: [0, 0, -0.22], s: [0.42, 0.28, 0.46] },
    { g: PRIM.box(), c: unlocked && lvl >= 1 ? 0xfff3c4 : marbleShade, p: [-0.90, 2.26, -0.26], r: [0, 0.3, 0.38], s: [0.74 + Math.max(0, lvl) * 0.05, 0.96 + Math.max(0, lvl) * 0.06, 0.16] },
    { g: PRIM.box(), c: unlocked && lvl >= 1 ? 0xfff3c4 : marbleShade, p: [0.90, 2.26, -0.26], r: [0, -0.3, -0.38], s: [0.74 + Math.max(0, lvl) * 0.05, 0.96 + Math.max(0, lvl) * 0.06, 0.16] },
    // Sculpted head & Olympic diadem
    { g: PRIM.box(), c: marbleMain, p: [0, 2.74, 0.02], s: [0.58, 0.56, 0.56] },
    { g: PRIM.cone(4), c: goldTrim, p: [0, 3.16, 0.02], s: [0.36, 0.40, 0.36] },
  ];
  const statue = buildPartMesh(statueParts, 0.052);
  g.add(statue);

  // Level 1+: Twin mini golden braziers flanking the plinth
  const flames = [];
  if (unlocked && lvl >= 1) {
    for (const sx of [-1.25, 1.25]) {
      const br = createTempleBrazierMesh(0.58);
      br.position.set(sx, 0.04, 0.92);
      g.add(br);
      flames.push(br.userData.flame);
    }
  }

  // Level 2+: Glowing mint celestial crystal inlays on plinth corners
  if (unlocked && lvl >= 2) {
    const crysParts = [
      { g: PRIM.cone(5), c: 0x4ff0b8, p: [-0.88, 0.64, 0.62], r: [0.15, 0, 0.28], s: [0.22, 0.58, 0.22] },
      { g: PRIM.cone(5), c: 0x4ff0b8, p: [0.88, 0.64, 0.62], r: [0.15, 0, -0.28], s: [0.22, 0.58, 0.22] },
      { g: PRIM.cone(5), c: 0x7ef5ff, p: [-0.72, 0.58, -0.72], r: [-0.15, 0, 0.22], s: [0.18, 0.48, 0.18] },
      { g: PRIM.cone(5), c: 0x7ef5ff, p: [0.72, 0.58, -0.72], r: [-0.15, 0, -0.22], s: [0.18, 0.48, 0.18] },
    ];
    g.add(buildPartMesh(crysParts, 0.036, true, 0x2cd9a2, 0.5));
  }

  // Level 3+: Floating celestial blade-orb hovering above the statue's offering hands
  let relic = null;
  if (unlocked && lvl >= 3) {
    const relicParts = [
      { g: PRIM.octa(), c: lvl >= 5 ? 0xffd15c : 0x7ef5ff, p: [0, 0, 0], s: [0.34, 0.48, 0.34] },
      { g: PRIM.box(), c: 0xffffff, p: [0, 0.38, 0], s: [0.12, 0.56, 0.08] },
      { g: PRIM.box(), c: 0xf2c14e, p: [0, 0.12, 0], s: [0.42, 0.10, 0.12] },
    ];
    relic = buildPartMesh(relicParts, 0.034, true, lvl >= 5 ? 0xffae00 : 0x38d9ff, 0.65);
    relic.position.set(0, 2.38, 0.68);
    g.add(relic);
  }

  // Level 4+: Twin counter-rotating runic rings
  let ringA = null;
  let ringB = null;
  if (unlocked && lvl >= 4) {
    ringA = buildPartMesh(
      [{ g: PRIM.torus(12, 0.075), c: 0x63e6be, s: [1.32, 1.32, 1.32] }],
      0.03,
      false,
      0x4ff0b8,
      0.55
    );
    ringA.position.set(0, 2.18, 0);
    ringA.rotation.x = Math.PI / 2.2;
    ringB = buildPartMesh(
      [{ g: PRIM.torus(12, 0.065), c: 0xc77dff, s: [1.56, 1.56, 1.56] }],
      0.03,
      false,
      0xb78cff,
      0.55
    );
    ringB.position.set(0, 2.18, 0);
    ringB.rotation.x = -Math.PI / 2.5;
    g.add(ringA, ringB);
  }

  // Level 5 (MAX): Full radiant solar halo + 4 orbiting prismatic shards!
  let solarHalo = null;
  if (unlocked && lvl >= 5) {
    solarHalo = new THREE.Group();
    solarHalo.position.set(0, 2.86, -0.26);
    const haloRing = buildPartMesh(
      [
        { g: PRIM.torus(14, 0.10), c: 0xffe066, s: [1.34, 1.34, 1.34] },
        { g: PRIM.cone(4), c: 0xff9f1c, p: [0, 1.56, 0], s: [0.22, 0.42, 0.22] },
        { g: PRIM.cone(4), c: 0xff9f1c, p: [0, -1.56, 0], r: [0, 0, Math.PI], s: [0.22, 0.42, 0.22] },
        { g: PRIM.cone(4), c: 0x63e6be, p: [1.56, 0, 0], r: [0, 0, -Math.PI / 2], s: [0.22, 0.42, 0.22] },
        { g: PRIM.cone(4), c: 0xc77dff, p: [-1.56, 0, 0], r: [0, 0, Math.PI / 2], s: [0.22, 0.42, 0.22] },
      ],
      0.035,
      false,
      0xffb703,
      0.65
    );
    solarHalo.add(haloRing);
    g.add(solarHalo);
  }

  // Floor rune ring color scales with upgrade tier
  const ringHex = !unlocked ? '#8a94a6' : lvl >= 5 ? '#ff9f1c' : lvl >= 3 ? '#c77dff' : lvl >= 1 ? '#4cc9f0' : '#63e6be';
  const glow = new THREE.Mesh(
    new THREE.PlaneGeometry(4.6, 4.6),
    new THREE.MeshBasicMaterial({
      map: getRuneRingTexture(ringHex),
      transparent: true,
      opacity: unlocked ? 0.82 : 0.35,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    })
  );
  glow.rotation.x = -Math.PI / 2;
  glow.position.y = 0.055;
  g.add(glow);

  g.userData.flames = flames;
  g.userData.relic = relic;
  g.userData.ringA = ringA;
  g.userData.ringB = ringB;
  g.userData.solarHalo = solarHalo;
  g.userData.glow = glow;
  return g;
}

/**
 * Indestructible Marble Training Golem ("Gólem de Pruebas") for testing weapons, crits, knockback & statuses in the Lobby.
 */
export function createTrainingGolemMesh() {
  const g = new THREE.Group();

  // Floor training ring
  const ring = new THREE.Mesh(
    new THREE.PlaneGeometry(4.8, 4.8),
    new THREE.MeshBasicMaterial({
      map: getRuneRingTexture('#e5bd72'),
      transparent: true,
      opacity: 0.52,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    })
  );
  ring.rotation.x = -Math.PI / 2;
  ring.position.y = 0.05;
  g.add(ring);

  const bodyGroup = new THREE.Group();
  const golemParts = [
    // Heavy marble training post base
    { g: PRIM.cyl(8, 0.64, 0.78), c: 0xd8c8aa, p: [0, 0.22, 0], s: [1, 0.44, 1] },
    { g: PRIM.cyl(6, 0.20, 0.24), c: 0x8f5b34, p: [0, 0.72, 0], s: [1, 0.68, 1] },
    // Broad marble-armored torso with crimson/gold target bullseye!
    { g: PRIM.box(), c: 0xf1e6cc, p: [0, 1.38, 0], s: [1.10, 0.94, 0.74] },
    { g: PRIM.cyl(12, 0.38, 0.38), c: 0xd9434e, p: [0, 1.38, 0.39], r: [Math.PI / 2, 0, 0], s: [1, 0.06, 1] },
    { g: PRIM.cyl(12, 0.24, 0.24), c: 0xfaf5e8, p: [0, 1.38, 0.41], r: [Math.PI / 2, 0, 0], s: [1, 0.06, 1] },
    { g: PRIM.cyl(12, 0.12, 0.12), c: 0xf2c14e, p: [0, 1.38, 0.43], r: [Math.PI / 2, 0, 0], s: [1, 0.06, 1] },
    // Cross-arm wooden spar + training shield
    { g: PRIM.box(), c: 0x8f5b34, p: [0, 1.56, 0], s: [1.96, 0.22, 0.22] },
    { g: PRIM.box(), c: 0xf2c14e, p: [-0.94, 1.44, 0.16], s: [0.36, 0.74, 0.18] },
    // Golem helmeted head with calm carved eyes
    { g: PRIM.box(), c: 0xf1e6cc, p: [0, 2.12, 0], s: [0.64, 0.56, 0.60] },
    { g: PRIM.box(), c: 0xf2c14e, p: [0, 2.44, 0], s: [0.72, 0.16, 0.66] },
    { g: PRIM.box(), c: 0x263140, p: [-0.14, 2.14, 0.31], s: [0.12, 0.10, 0.04] },
    { g: PRIM.box(), c: 0x263140, p: [0.14, 2.14, 0.31], s: [0.12, 0.10, 0.04] },
  ];
  const mesh = buildPartMesh(golemParts, 0.052);
  bodyGroup.add(mesh);
  g.add(bodyGroup);

  g.userData.bodyGroup = bodyGroup;
  g.userData.ring = ring;
  return g;
}

/**
 * Pantheon Notice Board & Chronicles Lectern ("Tablón del Panteón") — inspired by the lobby bounty/records board.
 */
export function createPantheonBoardMesh() {
  const g = new THREE.Group();
  const parts = [
    // Marble & gold floor base
    { g: PRIM.box(), c: 0xf1e6cc, p: [0, 0.16, 0], s: [2.56, 0.32, 0.96] },
    { g: PRIM.box(), c: 0xe6b95c, p: [0, 0.34, 0], s: [2.36, 0.10, 0.82] },
    // Two fluted timber-gold posts
    { g: PRIM.box(), c: 0x7c4e2d, p: [-1.02, 1.48, 0], s: [0.24, 2.20, 0.24] },
    { g: PRIM.box(), c: 0x7c4e2d, p: [1.02, 1.48, 0], s: [0.24, 2.20, 0.24] },
    // Framed cork/parchment display board
    { g: PRIM.box(), c: 0xf2c14e, p: [0, 1.78, 0], s: [2.30, 1.48, 0.22] },
    { g: PRIM.box(), c: 0xb07c4f, p: [0, 1.78, 0.06], s: [2.04, 1.24, 0.16] },
    // Pinned parchment chronicles & golden laurel crest
    { g: PRIM.box(), c: 0xfaf0d7, p: [-0.52, 1.92, 0.16], r: [0, 0, 0.08], s: [0.64, 0.56, 0.04] },
    { g: PRIM.box(), c: 0xf5e3be, p: [0.42, 1.88, 0.16], r: [0, 0, -0.07], s: [0.68, 0.62, 0.04] },
    { g: PRIM.box(), c: 0xe8f7f2, p: [-0.14, 1.46, 0.17], r: [0, 0, -0.04], s: [0.72, 0.42, 0.04] },
    // Red wax seals / pins
    { g: PRIM.octa(), c: 0xe63946, p: [-0.52, 2.14, 0.19], s: [0.09, 0.09, 0.06] },
    { g: PRIM.octa(), c: 0x4ff0b8, p: [0.42, 2.12, 0.19], s: [0.09, 0.09, 0.06] },
    // Pitched Olympic temple roof pediment
    { g: PRIM.box(), c: 0xf1e6cc, p: [0, 2.60, 0], s: [2.58, 0.24, 0.44] },
    { g: PRIM.cone(4), c: 0xf2c14e, p: [0, 2.90, 0], r: [0, Math.PI / 4, 0], s: [1.56, 0.42, 0.44] },
  ];
  g.add(buildPartMesh(parts, 0.048));
  return g;
}

/**
 * Difficulty & Torment Pedestal ("Pedestal de Dificultad y Tormento") left of the Campaign Portal.
 * Flame & aura shift dynamically: Normal (mint-gold), Hard (amber-fire), Torment I–V (crimson-violet).
 */
export function createDifficultyPedestalMesh(difficulty = 'normal', tormentLevel = 0) {
  const g = new THREE.Group();
  const baseParts = [
    { g: PRIM.cyl(8, 1.05, 1.18), c: 0xf1e6cc, p: [0, 0.16, 0], s: [1, 0.32, 1] },
    { g: PRIM.cyl(8, 0.72, 0.84), c: 0xdfd0b2, p: [0, 0.78, 0], s: [1, 0.96, 1] },
    { g: PRIM.cyl(8, 0.96, 0.76), c: 0xf2c14e, p: [0, 1.38, 0], s: [1, 0.34, 1] },
    { g: PRIM.cyl(8, 0.84, 0.68), c: 0x3b2d38, p: [0, 1.56, 0], s: [1, 0.12, 1] },
  ];
  g.add(buildPartMesh(baseParts, 0.048));

  const flameMat = createToonMat(0x4ff0b8, 0x2cd9a2, 0.65);
  const flame = addOutline(new THREE.Mesh(PRIM.octa(), flameMat), 0.042, INK_HEX);
  flame.scale.set(0.54, 0.92, 0.54);
  flame.position.set(0, 2.18, 0);
  g.add(flame);

  const haloMat = createToonMat(0xffd15c, 0xffaa2b, 0.5);
  const halo = addOutline(new THREE.Mesh(PRIM.torus(10, 0.07), haloMat), 0.03, INK_HEX);
  halo.position.set(0, 2.18, 0);
  halo.rotation.x = Math.PI / 2.3;
  g.add(halo);

  const glowMat = new THREE.MeshBasicMaterial({
    map: getRuneRingTexture('#4ff0b8'),
    transparent: true,
    opacity: 0.72,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
  const glow = new THREE.Mesh(new THREE.PlaneGeometry(3.4, 3.4), glowMat);
  glow.rotation.x = -Math.PI / 2;
  glow.position.y = 0.055;
  g.add(glow);

  g.userData.flame = flame;
  g.userData.flameMat = flameMat;
  g.userData.halo = halo;
  g.userData.haloMat = haloMat;
  g.userData.glow = glow;
  g.userData.glowMat = glowMat;

  g.userData.applyDifficultyVisual = (diff, tLevel) => {
    const isTorment = tLevel > 0;
    const isHard = diff === 'hard';
    if (isTorment) {
      flameMat.color.setHex(0xff3b6b);
      flameMat.emissive.setHex(0xb5179e);
      haloMat.color.setHex(0xc77dff);
      haloMat.emissive.setHex(0x9d4edd);
      halo.visible = true;
      glowMat.map = getRuneRingTexture('#ff4d6d');
    } else if (isHard) {
      flameMat.color.setHex(0xff7b29);
      flameMat.emissive.setHex(0xff4800);
      haloMat.color.setHex(0xffd15c);
      haloMat.emissive.setHex(0xff8800);
      halo.visible = true;
      glowMat.map = getRuneRingTexture('#ff8c24');
    } else {
      flameMat.color.setHex(0x4ff0b8);
      flameMat.emissive.setHex(0x1db88a);
      haloMat.color.setHex(0xf2c14e);
      haloMat.emissive.setHex(0xd4961a);
      halo.visible = false;
      glowMat.map = getRuneRingTexture('#4ff0b8');
    }
    glowMat.needsUpdate = true;
  };
  g.userData.applyDifficultyVisual(difficulty, tormentLevel);
  return g;
}

/**
 * Infinite Tower Obelisk Portal ("Obelisco de la Torre Infinita") right of the Campaign Portal.
 */
export function createTowerObeliskMesh(unlocked = false) {
  const g = new THREE.Group();
  const bodyHex = unlocked ? 0x3b2a5c : 0x676f7d;
  const trimHex = unlocked ? 0xf2c14e : 0x8b92a1;
  const crystalHex = unlocked ? 0xc77dff : 0x525a66;

  const parts = [
    { g: PRIM.cyl(8, 1.38, 1.54), c: 0xf1e6cc, p: [0, 0.16, 0], s: [1, 0.32, 1] },
    { g: PRIM.cyl(8, 1.12, 1.22), c: trimHex, p: [0, 0.38, 0], s: [1, 0.14, 1] },
    // Tall carved obelisk spire
    { g: PRIM.cyl(4, 0.56, 0.86), c: bodyHex, p: [0, 1.65, 0], r: [0, Math.PI / 4, 0], s: [1, 2.45, 1] },
    { g: PRIM.cone(4), c: trimHex, p: [0, 3.24, 0], r: [0, Math.PI / 4, 0], s: [0.80, 0.78, 0.80] },
    // Corner golden bands
    { g: PRIM.box(), c: trimHex, p: [0, 1.15, 0], s: [1.06, 0.14, 1.06] },
    { g: PRIM.box(), c: trimHex, p: [0, 2.15, 0], s: [0.88, 0.14, 0.88] },
  ];
  g.add(buildPartMesh(parts, 0.052));

  const vortex = buildPartMesh(
    [
      { g: PRIM.torus(12, 0.095), c: crystalHex, s: [1.18, 1.18, 1.18] },
      { g: PRIM.octa(), c: unlocked ? 0xffe066 : 0x7b8394, p: [0, 0, 0], s: [0.36, 0.52, 0.36] },
    ],
    0.036,
    false,
    unlocked ? 0x9d4edd : 0x000000,
    unlocked ? 0.65 : 0
  );
  vortex.position.set(0, 2.55, 0.82);
  g.add(vortex);

  const glow = new THREE.Mesh(
    new THREE.PlaneGeometry(4.2, 4.2),
    new THREE.MeshBasicMaterial({
      map: getRuneRingTexture(unlocked ? '#c77dff' : '#7b8394'),
      transparent: true,
      opacity: unlocked ? 0.85 : 0.32,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    })
  );
  glow.rotation.x = -Math.PI / 2;
  glow.position.y = 0.055;
  g.add(glow);

  g.userData.vortex = vortex;
  g.userData.glow = glow;
  return g;
}

/**
 * Architectural Side Archways ("Jardín Sagrado" West / "Galería y Armería" East — "Próximamente").
 */
export function createLobbyArchwayMesh(kind = 'garden') {
  const g = new THREE.Group();
  const accentHex = kind === 'garden' ? 0x4fd18b : 0x4cc9f0;
  const parts = [
    // Two fluted marble pillars framing the archway
    { g: PRIM.cyl(8, 0.42, 0.48), c: 0xf1e6cc, p: [-1.45, 1.48, 0], s: [1, 2.96, 1] },
    { g: PRIM.cyl(8, 0.42, 0.48), c: 0xf1e6cc, p: [1.45, 1.48, 0], s: [1, 2.96, 1] },
    // Bases & capitals
    { g: PRIM.box(), c: 0xe6b95c, p: [-1.45, 0.16, 0], s: [1.08, 0.32, 1.08] },
    { g: PRIM.box(), c: 0xe6b95c, p: [1.45, 0.16, 0], s: [1.08, 0.32, 1.08] },
    { g: PRIM.box(), c: 0xf2c14e, p: [-1.45, 3.04, 0], s: [1.04, 0.24, 1.04] },
    { g: PRIM.box(), c: 0xf2c14e, p: [1.45, 3.04, 0], s: [1.04, 0.24, 1.04] },
    // Heavy Olympic lintel & triangular pediment
    { g: PRIM.box(), c: 0xf1e6cc, p: [0, 3.36, 0], s: [4.10, 0.44, 1.08] },
    { g: PRIM.box(), c: 0xf2c14e, p: [0, 3.64, 0], s: [4.26, 0.14, 1.18] },
    // Emblem crystal at top center
    { g: PRIM.octa(), c: accentHex, p: [0, 3.88, 0.26], s: [0.36, 0.42, 0.28] },
  ];
  g.add(buildPartMesh(parts, 0.052));

  // Translucent sealed runic energy curtain ("Próximamente")
  const veil = new THREE.Mesh(
    new THREE.PlaneGeometry(2.35, 2.9),
    new THREE.MeshBasicMaterial({
      color: accentHex,
      transparent: true,
      opacity: 0.22,
      side: THREE.DoubleSide,
      depthWrite: false,
    })
  );
  veil.position.set(0, 1.54, 0);
  g.add(veil);

  g.userData.veil = veil;
  return g;
}

/**
 * Central Olympic Banquet Table ("Mesa del Panteón") on the central marble mosaic.
 */
export function createLobbyBanquetTableMesh() {
  const g = new THREE.Group();
  const parts = [
    // Carved marble pedestals & golden trim table top
    { g: PRIM.cyl(8, 0.68, 0.86), c: 0xe6d7b8, p: [0, 0.44, 0], s: [1, 0.88, 1] },
    { g: PRIM.cyl(10, 1.72, 1.64), c: 0xf5efe0, p: [0, 0.96, 0], s: [1.18, 0.22, 0.96] },
    { g: PRIM.cyl(10, 1.78, 1.76), c: 0xf2c14e, p: [0, 0.88, 0], s: [1.18, 0.08, 0.96] },
    // Unrolled Olympus campaign map scroll
    { g: PRIM.box(), c: 0xfaf0d7, p: [-0.22, 1.10, 0.06], r: [0, 0.22, 0], s: [1.18, 0.04, 0.78] },
    { g: PRIM.cyl(6, 0.06, 0.06), c: 0x8f5b34, p: [-0.82, 1.13, 0.19], r: [Math.PI / 2, 0, -0.22], s: [1, 0.84, 1] },
    // Golden ambrosia chalice & goblets
    { g: PRIM.cyl(6, 0.18, 0.12), c: 0xffd15c, p: [0.68, 1.24, -0.22], s: [1, 0.38, 1] },
    { g: PRIM.cyl(6, 0.11, 0.08), c: 0xffd15c, p: [0.88, 1.19, 0.34], s: [1, 0.26, 1] },
    { g: PRIM.cyl(6, 0.11, 0.08), c: 0x4ff0b8, p: [-0.72, 1.19, -0.44], s: [1, 0.26, 1] },
    // Glowing mini Pantheon crystal centerpiece
    { g: PRIM.octa(), c: 0x4ff0b8, p: [0.22, 1.38, -0.05], s: [0.22, 0.34, 0.22] },
  ];
  g.add(buildPartMesh(parts, 0.046));
  return g;
}

/**
 * Merchant of Olympus Desk Counter ("Mostrador del Mercader") for the right wing of the Lobby.
 */
export function createMerchantCounterMesh() {
  const g = new THREE.Group();
  const parts = [
    // Marble desk counter with crimson-gold drapery
    { g: PRIM.box(), c: 0xf1e6cc, p: [0, 0.56, 0], s: [2.75, 1.12, 1.02] },
    { g: PRIM.box(), c: 0xf2c14e, p: [0, 1.16, 0], s: [2.90, 0.14, 1.14] },
    { g: PRIM.box(), c: 0xb8334a, p: [0, 0.62, 0.54], s: [1.56, 0.88, 0.06] },
    { g: PRIM.box(), c: 0xffd15c, p: [0, 0.20, 0.56], s: [1.62, 0.12, 0.06] },
    // Display items on top of the counter (gold ledger, potion flasks & mint lantern)
    { g: PRIM.box(), c: 0x7a4228, p: [-0.72, 1.28, 0.06], r: [0, 0.22, 0], s: [0.64, 0.10, 0.46] },
    { g: PRIM.octa(), c: 0xff4d6d, p: [0.58, 1.42, 0.12], s: [0.18, 0.26, 0.18] },
    { g: PRIM.octa(), c: 0x9d6bff, p: [0.92, 1.42, -0.08], s: [0.18, 0.26, 0.18] },
    { g: PRIM.cyl(6, 0.16, 0.18), c: 0x4ff0b8, p: [-1.18, 1.44, -0.18], s: [1, 0.36, 1] },
  ];
  g.add(buildPartMesh(parts, 0.046));
  return g;
}

let _stoneGodMat = null;
let _stoneGodDarkMat = null;

function _getStoneGodMaterials() {
  if (!_stoneGodMat) {
    _stoneGodMat = createToonMat(0x7d8794);
    _stoneGodMat.userData.shared = true;
  }
  if (!_stoneGodDarkMat) {
    _stoneGodDarkMat = createToonMat(0x525b68);
    _stoneGodDarkMat.userData.shared = true;
  }
  return { light: _stoneGodMat, dark: _stoneGodDarkMat };
}

/**
 * Carved Stone Statue Monument for ANY Locked God in the Pantheon Great Hall.
 * Reuses that God's exact 3D silhouette (and base weapon!) petrified into weathered marble-granite
 * atop an octagonal pedestal.
 * Visual states:
 *  - 'task_locked': quiet stone with dim seal ring
 *  - 'task_met': stone with soft golden ring (task met / direct purchase, needs more Essence)
 *  - 'ready_to_buy': vibrant awakening aura — glowing light pillar, dual counter-rotating rune rings,
 *    subtle divine glow through the stone, and orbiting glowing motes in the God's distinctive color!
 */
export function createLockedGodStatueMesh(
  godId,
  ringColor = '#ffd15c',
  weaponDef = null,
  readyState = 'task_locked'
) {
  const g = new THREE.Group();
  const godData = GODS_DATA[godId] || GODS_DATA.kronar;
  const accentCss = godData?.accentColor || '#ffd15c';
  const accentHex = godData?.auraHex || godData?.primaryHex || 0xffd15c;
  const isReadyToBuy = readyState === 'ready_to_buy';
  const isTaskMet = readyState === 'task_met';

  // Stepped carved octagonal stone pedestal + front golden padlock emblem
  const pedParts = [
    { g: PRIM.cyl(8, 0.90, 1.02), c: isReadyToBuy ? 0x85909e : 0x737d8b, p: [0, 0.14, 0], s: [1, 0.28, 1] },
    { g: PRIM.cyl(8, 0.72, 0.78), c: isReadyToBuy ? 0x6b7585 : 0x5c6572, p: [0, 0.34, 0], s: [1, 0.12, 1] },
    // Golden seal padlock emblem on front of pedestal (glows bright gold when ready to awaken!)
    { g: PRIM.box(), c: isReadyToBuy ? 0xffe57f : 0xf2c14e, p: [0, 0.21, 0.89], s: [0.24, 0.22, 0.09] },
    { g: PRIM.torus(8, 0.032), c: isReadyToBuy ? 0xffe57f : 0xf2c14e, p: [0, 0.34, 0.89], s: [0.10, 0.10, 0.10] },
  ];
  g.add(buildPartMesh(pedParts, 0.044, false, isReadyToBuy ? accentHex : 0x000000, isReadyToBuy ? 0.14 : 0));

  // Petrified silhouette of the specific God + optional carved-stone starter weapon!
  const godModel = createGodModel(godId, false);
  if (godModel.shadowBlob) godModel.shadowBlob.visible = false;
  if (godModel.auraRing) godModel.auraRing.visible = false;
  if (godModel.runeOrbGroup) godModel.runeOrbGroup.visible = false;
  if (godModel.runeOrbGroup2) godModel.runeOrbGroup2.visible = false;
  if (godModel.offhandWeaponPivot) godModel.offhandWeaponPivot.visible = false;

  if (weaponDef && godModel.weaponPivot) {
    const wMesh = createWeaponMesh(weaponDef.id, weaponDef.color, weaponDef.type, weaponDef.rarity);
    godModel.weaponPivot.add(wMesh);
  }

  const mats = _getStoneGodMaterials();
  const readyLightMat = isReadyToBuy ? createToonMat(0x8a95a6, accentHex, 0.22) : mats.light;
  const readyDarkMat = isReadyToBuy ? createToonMat(0x5b6475, 0xffe066, 0.16) : mats.dark;
  godModel.root.traverse((obj) => {
    if (!obj.isMesh || obj.userData.isOutline) return;
    if (obj === godModel.shadowBlob || obj === godModel.auraRing) return;
    const oldMat = obj.material;
    const isDarkDetail = Boolean(obj.userData.noFlash || oldMat === EYE_MAT || oldMat === BORE_MAT);
    obj.material = isDarkDetail ? readyDarkMat : readyLightMat;
    if (oldMat && !Array.isArray(oldMat) && !oldMat.userData?.shared) {
      oldMat.dispose();
    }
  });

  godModel.root.position.y = 0.39;
  g.add(godModel.root);

  const sealRing = new THREE.Mesh(
    new THREE.PlaneGeometry(isReadyToBuy ? 3.05 : 2.75, isReadyToBuy ? 3.05 : 2.75),
    new THREE.MeshBasicMaterial({
      map: getRuneRingTexture(isReadyToBuy ? '#ffe57f' : ringColor),
      transparent: true,
      opacity: isReadyToBuy ? 0.88 : isTaskMet ? 0.46 : 0.34,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    })
  );
  sealRing.rotation.x = -Math.PI / 2;
  sealRing.position.y = 0.05;
  g.add(sealRing);

  let innerRing = null;
  let lightPillar = null;
  let readyOrbs = null;

  if (isReadyToBuy) {
    // Inner God-colored rune ring spinning opposite to the outer golden ring!
    innerRing = new THREE.Mesh(
      new THREE.PlaneGeometry(2.25, 2.25),
      new THREE.MeshBasicMaterial({
        map: getRuneRingTexture(accentCss),
        transparent: true,
        opacity: 0.82,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      })
    );
    innerRing.rotation.x = -Math.PI / 2;
    innerRing.position.y = 0.065;
    g.add(innerRing);

    // Subtle translucent divine light beacon rising around the ready-to-buy statue
    lightPillar = new THREE.Mesh(
      new THREE.CylinderGeometry(0.82, 1.12, 3.6, 12, 1, true),
      new THREE.MeshBasicMaterial({
        color: accentHex,
        transparent: true,
        opacity: 0.19,
        side: THREE.DoubleSide,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      })
    );
    lightPillar.position.y = 1.85;
    g.add(lightPillar);

    // 4 glowing floating crystals orbiting & ascending around the statue in the God's signature color + gold!
    readyOrbs = new THREE.Group();
    for (let i = 0; i < 4; i++) {
      const ang = (i / 4) * Math.PI * 2;
      const orbColor = i % 2 === 0 ? accentHex : 0xffe57f;
      const orb = new THREE.Mesh(
        new THREE.OctahedronGeometry(0.15, 0),
        new THREE.MeshBasicMaterial({
          color: orbColor,
          transparent: true,
          opacity: 0.92,
        })
      );
      orb.position.set(Math.cos(ang) * 1.16, 0.85 + i * 0.45, Math.sin(ang) * 1.16);
      orb.userData.baseAngle = ang;
      orb.userData.phase = i * 1.55;
      readyOrbs.add(orb);
    }
    g.add(readyOrbs);
  }

  g.userData.sealRing = sealRing;
  g.userData.innerRing = innerRing;
  g.userData.lightPillar = lightPillar;
  g.userData.readyOrbs = readyOrbs;
  g.userData.readyState = readyState;
  g.userData.accentHex = accentHex;
  g.userData.statueRoot = godModel.root;
  return g;
}

/**
 * Backward-compatible alias for sealed Alchemion statue.
 */
export function createLockedAlchemionStatueMesh() {
  return createLockedGodStatueMesh('alchemion', '#9e52ff', null, 'task_locked');
}

// =================================================================================================
// MYTHIC COMPANION PETS (4 LIVING 3D FORMS + 4 UNIQUE RESTING FORMS + STONE STATUES + GARDEN TREE)
// =================================================================================================

function _buildPetParts(petId, stoneMode = false) {
  const S1 = 0x7c8694;
  const S2 = 0x626c7a;
  const S3 = 0x97a1ad;
  const S4 = 0x4b5563;
  const S5 = 0xb0b9c4;

  if (petId === 'pyrophoenix') {
    const body = stoneMode ? S1 : 0xff6b1a;
    const belly = stoneMode ? S3 : 0xffdf7a;
    const crimson = stoneMode ? S4 : 0xd63222;
    const gold = stoneMode ? S5 : 0xffe680;
    const beak = stoneMode ? S3 : 0xffb703;
    const eye = stoneMode ? 0x3b434f : 0xfff8dc;
    const socket = stoneMode ? 0x454e5c : 0x22121f;

    const coreParts = [
      // Plump sculpted avian torso + warm sunlit breast plumage + crimson collar ruff
      { g: PRIM.ico1(), c: body, p: [0, 0.44, -0.02], s: [0.54, 0.48, 0.66] },
      { g: PRIM.ico1(), c: belly, p: [0, 0.41, 0.14], s: [0.42, 0.38, 0.42] },
      { g: PRIM.cyl(8, 0.22, 0.27), c: crimson, p: [0, 0.62, 0.08], s: [1.0, 0.13, 1.05] },
      // Rounded chibi phoenix head seated cleanly on the collar
      { g: PRIM.ico1(), c: body, p: [0, 0.84, 0.12], s: [0.46, 0.42, 0.46] },
      // Cheek flame-tufts nestled flush on either side of the head
      { g: PRIM.cone(4), c: gold, p: [-0.23, 0.80, 0.10], r: [0, 0.25, 1.15], s: [0.11, 0.22, 0.09] },
      { g: PRIM.cone(4), c: gold, p: [0.23, 0.80, 0.10], r: [0, -0.25, -1.15], s: [0.11, 0.22, 0.09] },
      // Expressive flush rounded eyes with warm golden catchlights + subtle crest brows
      { g: PRIM.ico1(), c: socket, p: [-0.115, 0.86, 0.314], r: [0, -0.42, 0], s: [0.115, 0.125, 0.045] },
      { g: PRIM.ico1(), c: socket, p: [0.115, 0.86, 0.314], r: [0, 0.42, 0], s: [0.115, 0.125, 0.045] },
      { g: PRIM.ico1(), c: eye, p: [-0.118, 0.876, 0.332], r: [0, -0.42, 0], s: [0.062, 0.072, 0.024] },
      { g: PRIM.ico1(), c: eye, p: [0.118, 0.876, 0.332], r: [0, 0.42, 0], s: [0.062, 0.072, 0.024] },
      { g: PRIM.box(), c: gold, p: [-0.115, 0.945, 0.285], r: [0.22, -0.35, 0.22], s: [0.115, 0.032, 0.05] },
      { g: PRIM.box(), c: gold, p: [0.115, 0.945, 0.285], r: [0.22, 0.35, -0.22], s: [0.115, 0.032, 0.05] },
      // Sculpted two-part curved golden beak anchored right into the face
      { g: PRIM.cone(4), c: beak, p: [0, 0.80, 0.385], r: [Math.PI / 2 + 0.24, 0, 0], s: [0.13, 0.20, 0.11] },
      { g: PRIM.cone(4), c: crimson, p: [0, 0.745, 0.35], r: [Math.PI / 2 + 0.42, 0, 0], s: [0.085, 0.12, 0.075] },
      // Royal 5-plume flaming crown crest anchored into the top of the head
      { g: PRIM.cone(5), c: gold, p: [0, 1.15, 0.08], r: [-0.34, 0, 0], s: [0.13, 0.36, 0.11] },
      { g: PRIM.cone(5), c: body, p: [-0.11, 1.09, 0.05], r: [-0.28, 0, 0.36], s: [0.10, 0.28, 0.09] },
      { g: PRIM.cone(5), c: body, p: [0.11, 1.09, 0.05], r: [-0.28, 0, -0.36], s: [0.10, 0.28, 0.09] },
      { g: PRIM.cone(4), c: crimson, p: [-0.19, 1.01, 0.00], r: [-0.20, 0, 0.64], s: [0.08, 0.22, 0.08] },
      { g: PRIM.cone(4), c: crimson, p: [0.19, 1.01, 0.00], r: [-0.20, 0, -0.64], s: [0.08, 0.22, 0.08] },
      // Tucked golden talons underneath
      { g: PRIM.cyl(5, 0.04, 0.035), c: beak, p: [-0.12, 0.15, 0.05], s: [1, 0.18, 1] },
      { g: PRIM.cyl(5, 0.04, 0.035), c: beak, p: [0.12, 0.15, 0.05], s: [1, 0.18, 1] },
      { g: PRIM.box(), c: beak, p: [-0.12, 0.06, 0.10], s: [0.11, 0.04, 0.15] },
      { g: PRIM.box(), c: beak, p: [0.12, 0.06, 0.10], s: [0.11, 0.04, 0.15] },
    ];
    // Layered 3-feather sweeping fire wings
    const wingL = [
      { g: PRIM.box(), c: crimson, p: [-0.16, 0.03, 0.02], r: [0.08, 0.14, 0.20], s: [0.26, 0.09, 0.25] },
      { g: PRIM.box(), c: body, p: [-0.34, 0.06, -0.03], r: [0.06, 0.22, 0.12], s: [0.25, 0.065, 0.21] },
      { g: PRIM.cone(4), c: gold, p: [-0.50, 0.09, -0.05], r: [0, 0.18, Math.PI / 2 - 0.18], s: [0.10, 0.28, 0.06] },
      { g: PRIM.cone(4), c: belly, p: [-0.44, 0.04, -0.15], r: [0, 0.42, Math.PI / 2 - 0.08], s: [0.085, 0.24, 0.055] },
      { g: PRIM.cone(4), c: crimson, p: [-0.30, 0.0, -0.20], r: [0, 0.65, Math.PI / 2], s: [0.07, 0.19, 0.05] },
    ];
    const wingR = [
      { g: PRIM.box(), c: crimson, p: [0.16, 0.03, 0.02], r: [0.08, -0.14, -0.20], s: [0.26, 0.09, 0.25] },
      { g: PRIM.box(), c: body, p: [0.34, 0.06, -0.03], r: [0.06, -0.22, -0.12], s: [0.25, 0.065, 0.21] },
      { g: PRIM.cone(4), c: gold, p: [0.50, 0.09, -0.05], r: [0, -0.18, -Math.PI / 2 + 0.18], s: [0.10, 0.28, 0.06] },
      { g: PRIM.cone(4), c: belly, p: [0.44, 0.04, -0.15], r: [0, -0.42, -Math.PI / 2 + 0.08], s: [0.085, 0.24, 0.055] },
      { g: PRIM.cone(4), c: crimson, p: [0.30, 0.0, -0.20], r: [0, -0.65, -Math.PI / 2], s: [0.07, 0.19, 0.05] },
    ];
    // Animated 5-plume fan tail
    const tailParts = [
      { g: PRIM.cone(5), c: gold, p: [0, 0.08, -0.28], r: [-1.22, 0, 0], s: [0.12, 0.52, 0.08] },
      { g: PRIM.cone(5), c: body, p: [-0.14, 0.07, -0.23], r: [-1.12, 0.28, 0], s: [0.095, 0.42, 0.07] },
      { g: PRIM.cone(5), c: body, p: [0.14, 0.07, -0.23], r: [-1.12, -0.28, 0], s: [0.095, 0.42, 0.07] },
      { g: PRIM.cone(4), c: crimson, p: [-0.24, 0.03, -0.16], r: [-1.02, 0.52, 0], s: [0.075, 0.32, 0.06] },
      { g: PRIM.cone(4), c: crimson, p: [0.24, 0.03, -0.16], r: [-1.02, -0.52, 0], s: [0.075, 0.32, 0.06] },
    ];
    return { coreParts, wingL, wingR, wingY: 0.54, wingX: 0.24, tailParts, tailPos: [0, 0.42, -0.32] };
  }

  if (petId === 'aureowl') {
    const body = stoneMode ? S1 : 0xf7f0de;
    const cream = stoneMode ? S5 : 0xfffaf0;
    const gold = stoneMode ? S3 : 0xf2c14e;
    const astral = stoneMode ? S4 : 0x26416b;
    const wing = stoneMode ? S2 : 0xdccbb0;
    const eye = stoneMode ? 0x3b434f : 0x4df7ea;
    const pupil = stoneMode ? 0x272e38 : 0x101c2e;
    const sparkle = stoneMode ? S5 : 0xffffff;

    const coreParts = [
      // Plump regal Athena owl torso + astral midnight back mantle + golden chevron chest
      { g: PRIM.ico1(), c: body, p: [0, 0.43, 0], s: [0.64, 0.58, 0.58] },
      { g: PRIM.ico1(), c: cream, p: [0, 0.41, 0.10], s: [0.48, 0.46, 0.44] },
      { g: PRIM.ico1(), c: astral, p: [0, 0.47, -0.10], s: [0.56, 0.50, 0.44] },
      // Golden chest brooch & layered feather chevrons
      { g: PRIM.octa(), c: gold, p: [0, 0.56, 0.31], s: [0.10, 0.13, 0.06] },
      { g: PRIM.box(), c: gold, p: [-0.09, 0.40, 0.315], r: [0, 0, -0.35], s: [0.085, 0.03, 0.04] },
      { g: PRIM.box(), c: gold, p: [0.09, 0.40, 0.315], r: [0, 0, 0.35], s: [0.085, 0.03, 0.04] },
      { g: PRIM.box(), c: gold, p: [0, 0.32, 0.315], s: [0.11, 0.03, 0.04] },
      // Broad adorable sculpted owl head + heart-shaped cream facial disc
      { g: PRIM.ico1(), c: body, p: [0, 0.80, 0.03], s: [0.60, 0.46, 0.48] },
      { g: PRIM.cyl(8, 0.14, 0.14), c: cream, p: [-0.115, 0.81, 0.245], r: [Math.PI / 2, 0, 0], s: [1.0, 0.055, 0.96] },
      { g: PRIM.cyl(8, 0.14, 0.14), c: cream, p: [0.115, 0.81, 0.245], r: [Math.PI / 2, 0, 0], s: [1.0, 0.055, 0.96] },
      // True golden spectacle frames encircling luminous sapphire-cyan owl eyes + expressive pupils
      { g: PRIM.torus(10, 0.075), c: gold, p: [-0.115, 0.81, 0.278], s: [0.195, 0.195, 0.14] },
      { g: PRIM.torus(10, 0.075), c: gold, p: [0.115, 0.81, 0.278], s: [0.195, 0.195, 0.14] },
      { g: PRIM.cyl(8, 0.086, 0.086), c: eye, p: [-0.115, 0.81, 0.274], r: [Math.PI / 2, 0, 0], s: [1, 0.025, 1] },
      { g: PRIM.cyl(8, 0.086, 0.086), c: eye, p: [0.115, 0.81, 0.274], r: [Math.PI / 2, 0, 0], s: [1, 0.025, 1] },
      { g: PRIM.ico1(), c: pupil, p: [-0.115, 0.81, 0.292], s: [0.068, 0.088, 0.028] },
      { g: PRIM.ico1(), c: pupil, p: [0.115, 0.81, 0.292], s: [0.068, 0.088, 0.028] },
      { g: PRIM.ico1(), c: sparkle, p: [-0.095, 0.835, 0.304], s: [0.026, 0.026, 0.014] },
      { g: PRIM.ico1(), c: sparkle, p: [0.135, 0.835, 0.304], s: [0.026, 0.026, 0.014] },
      // Cute hooked golden owl beak
      { g: PRIM.cone(4), c: gold, p: [0, 0.725, 0.305], r: [Math.PI / 2 + 0.35, 0, 0], s: [0.09, 0.15, 0.085] },
      // Celestial golden brow crest + swept feathered ear tufts
      { g: PRIM.octa(), c: eye, p: [0, 0.96, 0.23], s: [0.08, 0.11, 0.06] },
      { g: PRIM.cone(5), c: gold, p: [-0.23, 1.03, 0.04], r: [-0.12, 0, 0.42], s: [0.10, 0.26, 0.09] },
      { g: PRIM.cone(5), c: gold, p: [0.23, 1.03, 0.04], r: [-0.12, 0, -0.42], s: [0.10, 0.26, 0.09] },
      { g: PRIM.cone(4), c: astral, p: [-0.28, 0.98, -0.02], r: [-0.15, 0, 0.68], s: [0.07, 0.19, 0.07] },
      { g: PRIM.cone(4), c: astral, p: [0.28, 0.98, -0.02], r: [-0.15, 0, -0.68], s: [0.07, 0.19, 0.07] },
      // Tucked golden owl feet
      { g: PRIM.box(), c: gold, p: [-0.14, 0.10, 0.10], s: [0.12, 0.07, 0.17] },
      { g: PRIM.box(), c: gold, p: [0.14, 0.10, 0.10], s: [0.12, 0.07, 0.17] },
    ];
    // Layered starry Athena wings
    const wingL = [
      { g: PRIM.box(), c: wing, p: [-0.15, 0.02, 0.0], r: [0.08, 0.12, 0.24], s: [0.28, 0.09, 0.30] },
      { g: PRIM.box(), c: astral, p: [-0.31, 0.0, -0.03], r: [0.06, 0.18, 0.15], s: [0.22, 0.07, 0.26] },
      { g: PRIM.box(), c: gold, p: [-0.42, 0.01, -0.03], r: [0.04, 0.18, 0.12], s: [0.09, 0.055, 0.22] },
    ];
    const wingR = [
      { g: PRIM.box(), c: wing, p: [0.15, 0.02, 0.0], r: [0.08, -0.12, -0.24], s: [0.28, 0.09, 0.30] },
      { g: PRIM.box(), c: astral, p: [0.31, 0.0, -0.03], r: [0.06, -0.18, -0.15], s: [0.22, 0.07, 0.26] },
      { g: PRIM.box(), c: gold, p: [0.42, 0.01, -0.03], r: [0.04, -0.18, -0.12], s: [0.09, 0.055, 0.22] },
    ];
    const tailParts = [
      { g: PRIM.box(), c: astral, p: [0, -0.02, -0.14], r: [0.45, 0, 0], s: [0.24, 0.065, 0.24] },
      { g: PRIM.box(), c: gold, p: [0, -0.07, -0.24], r: [0.45, 0, 0], s: [0.20, 0.05, 0.09] },
    ];
    return { coreParts, wingL, wingR, wingY: 0.54, wingX: 0.29, tailParts, tailPos: [0, 0.26, -0.27] };
  }

  if (petId === 'chelonio') {
    const shell = stoneMode ? S1 : 0xf4ebd2;
    const jade = stoneMode ? S2 : 0x2ca58d;
    const gold = stoneMode ? S3 : 0xf2c14e;
    const skin = stoneMode ? S2 : 0x4fd1a5;
    const skinDark = stoneMode ? S4 : 0x227866;
    const crystal = stoneMode ? S5 : 0x5ef7e8;
    const eye = stoneMode ? 0x3b434f : 0xfff8dc;
    const socket = stoneMode ? 0x454e5c : 0x16242e;

    const coreParts = [
      // Multi-tiered Olympic marble, jade & gold tortoise carapace
      { g: PRIM.cyl(8, 0.46, 0.50), c: gold, p: [0, 0.22, -0.02], s: [1.08, 0.11, 1.18] },
      { g: PRIM.cyl(8, 0.36, 0.46), c: shell, p: [0, 0.35, -0.02], s: [1.04, 0.26, 1.14] },
      { g: PRIM.cyl(6, 0.24, 0.34), c: jade, p: [0, 0.50, -0.02], s: [1.0, 0.16, 1.08] },
      // Ornate scute bosses around shell perimeter
      { g: PRIM.octa(), c: jade, p: [-0.32, 0.37, 0.18], s: [0.14, 0.12, 0.14] },
      { g: PRIM.octa(), c: jade, p: [0.32, 0.37, 0.18], s: [0.14, 0.12, 0.14] },
      { g: PRIM.octa(), c: jade, p: [-0.32, 0.37, -0.22], s: [0.14, 0.12, 0.14] },
      { g: PRIM.octa(), c: jade, p: [0.32, 0.37, -0.22], s: [0.14, 0.12, 0.14] },
      // Glowing 3-spire crystalline dorsal ridge + golden filigree collar
      { g: PRIM.octa(), c: crystal, p: [0, 0.72, -0.04], s: [0.22, 0.34, 0.24] },
      { g: PRIM.octa(), c: crystal, p: [0, 0.62, 0.22], r: [0.35, 0, 0], s: [0.13, 0.21, 0.13] },
      { g: PRIM.octa(), c: crystal, p: [0, 0.60, -0.28], r: [-0.35, 0, 0], s: [0.13, 0.21, 0.13] },
      { g: PRIM.torus(8, 0.05), c: gold, p: [0, 0.58, -0.04], r: [Math.PI / 2, 0, 0], s: [0.36, 0.36, 0.36] },
      // Friendly sculpted emerald turtle neck & plump chibi head + warm chin + golden laurel brow
      { g: PRIM.cyl(7, 0.13, 0.15), c: skin, p: [0, 0.30, 0.44], r: [Math.PI / 2 - 0.22, 0, 0], s: [1, 0.24, 1] },
      { g: PRIM.ico1(), c: skin, p: [0, 0.39, 0.62], s: [0.36, 0.30, 0.38] },
      { g: PRIM.ico1(), c: shell, p: [0, 0.31, 0.68], s: [0.25, 0.13, 0.23] },
      { g: PRIM.box(), c: gold, p: [0, 0.535, 0.61], s: [0.30, 0.055, 0.20] },
      { g: PRIM.octa(), c: crystal, p: [0, 0.56, 0.72], s: [0.08, 0.10, 0.06] },
      // Expressive flush rounded turtle eyes with gentle sparkles (zero blocky protrusion!)
      { g: PRIM.ico1(), c: socket, p: [-0.115, 0.415, 0.762], r: [0, -0.52, 0], s: [0.095, 0.108, 0.04] },
      { g: PRIM.ico1(), c: socket, p: [0.115, 0.415, 0.762], r: [0, 0.52, 0], s: [0.095, 0.108, 0.04] },
      { g: PRIM.ico1(), c: eye, p: [-0.122, 0.432, 0.778], r: [0, -0.52, 0], s: [0.048, 0.056, 0.022] },
      { g: PRIM.ico1(), c: eye, p: [0.122, 0.432, 0.778], r: [0, 0.52, 0], s: [0.048, 0.056, 0.022] },
      // 4 sturdy armored legs with jade leg bands & golden claws
      { g: PRIM.cyl(6, 0.115, 0.135), c: skin, p: [-0.34, 0.12, 0.30], s: [1, 0.24, 1] },
      { g: PRIM.cyl(6, 0.115, 0.135), c: skin, p: [0.34, 0.12, 0.30], s: [1, 0.24, 1] },
      { g: PRIM.cyl(6, 0.115, 0.135), c: skin, p: [-0.34, 0.12, -0.32], s: [1, 0.24, 1] },
      { g: PRIM.cyl(6, 0.115, 0.135), c: skin, p: [0.34, 0.12, -0.32], s: [1, 0.24, 1] },
      { g: PRIM.cyl(6, 0.14, 0.14), c: skinDark, p: [-0.34, 0.16, 0.30], s: [1, 0.08, 1] },
      { g: PRIM.cyl(6, 0.14, 0.14), c: skinDark, p: [0.34, 0.16, 0.30], s: [1, 0.08, 1] },
      { g: PRIM.box(), c: gold, p: [-0.34, 0.04, 0.40], s: [0.13, 0.05, 0.08] },
      { g: PRIM.box(), c: gold, p: [0.34, 0.04, 0.40], s: [0.13, 0.05, 0.08] },
    ];
    const tailParts = [
      { g: PRIM.cone(5), c: skin, p: [0, 0.02, -0.10], r: [-Math.PI / 2 + 0.18, 0, 0], s: [0.09, 0.22, 0.09] },
      { g: PRIM.octa(), c: crystal, p: [0, 0.05, -0.22], s: [0.085, 0.095, 0.10] },
    ];
    return { coreParts, tailParts, tailPos: [0, 0.18, -0.54] };
  }

  if (petId === 'bichito') {
    // 'bichito' — Adorable Iridescent Jewel-Beetle Companion (exact PDF pages 3–4 reference!):
    // Small rounded peach head (#e99a68), blue-black eyes (#252b42), 2 long curved toasted-orange antennae (independent pivots!),
    // wide domed iridescent shell (magenta/purple/fuchsia base, yellow & cream dorsal spots, olive-green & golden-yellow lower band, orange tips),
    // and 6 small articulated orange-brown legs with dark tips!
    const headCol = stoneMode ? S3 : 0xe99a68;
    const eyeCol = stoneMode ? 0x2a313b : 0x252b42;
    const sparkle = stoneMode ? S5 : 0xffffff;
    const shellMagenta = stoneMode ? S1 : 0xc82e7b;
    const shellPurple = stoneMode ? S2 : 0x8e338c;
    const shellFuchsia = stoneMode ? S1 : 0xe83f8c;
    const spotYellow = stoneMode ? S5 : 0xffe066;
    const spotCream = stoneMode ? S5 : 0xfff5be;
    const bandOlive = stoneMode ? S4 : 0x7e9e42;
    const bandGold = stoneMode ? S3 : 0xf5c85b;
    const tipOrange = stoneMode ? S3 : 0xf0803c;
    const legCol = stoneMode ? S2 : 0xb55632;
    const footDark = stoneMode ? S4 : 0x252b42;
    const antCol = stoneMode ? S3 : 0xd96b38;

    const coreParts = [
      // Dark underbelly base connecting the 6 articulated legs cleanly
      { g: PRIM.ico1(), c: stoneMode ? S4 : 0x5c2b3d, p: [0, 0.21, -0.04], s: [0.58, 0.22, 0.78] },
      // Wide oval domed iridescent carapace (magenta/fuchsia/purple layered dome!)
      { g: PRIM.ico1(), c: shellMagenta, p: [0, 0.37, -0.06], s: [0.76, 0.48, 0.94] },
      { g: PRIM.ico1(), c: shellPurple, p: [0, 0.42, -0.18], s: [0.68, 0.42, 0.66] },
      { g: PRIM.ico1(), c: shellFuchsia, p: [0, 0.42, 0.08], s: [0.64, 0.40, 0.56] },
      // Pronotum front collar & orange anterior/posterior rim accents!
      { g: PRIM.ico1(), c: tipOrange, p: [0, 0.34, 0.36], s: [0.46, 0.30, 0.30] },
      { g: PRIM.ico1(), c: tipOrange, p: [0, 0.30, -0.49], s: [0.36, 0.22, 0.20] },
      // Olive-green & golden-yellow iridescent lower skirt bands wrapping the shell!
      { g: PRIM.torus(14, 0.085), c: bandOlive, p: [0, 0.26, -0.05], r: [Math.PI / 2, 0, 0], s: [0.76, 0.94, 0.76] },
      { g: PRIM.torus(14, 0.06), c: bandGold, p: [0, 0.30, -0.05], r: [Math.PI / 2, 0, 0], s: [0.78, 0.95, 0.78] },
      // Subtle center elytra seam ridge along top of shell
      { g: PRIM.box(), c: bandGold, p: [0, 0.60, -0.08], s: [0.045, 0.04, 0.74] },
      // Iconic yellow & cream geometric dorsal spots on top of the shell!
      { g: PRIM.ico1(), c: spotYellow, p: [-0.20, 0.54, 0.10], r: [0.22, 0, 0.42], s: [0.20, 0.08, 0.22] },
      { g: PRIM.ico1(), c: spotYellow, p: [0.20, 0.54, 0.10], r: [0.22, 0, -0.42], s: [0.20, 0.08, 0.22] },
      { g: PRIM.ico1(), c: spotCream, p: [-0.22, 0.51, -0.22], r: [-0.24, 0, 0.46], s: [0.22, 0.08, 0.24] },
      { g: PRIM.ico1(), c: spotCream, p: [0.22, 0.51, -0.22], r: [-0.24, 0, -0.46], s: [0.22, 0.08, 0.24] },
      { g: PRIM.ico1(), c: spotYellow, p: [0, 0.59, -0.04], s: [0.18, 0.07, 0.18] },
      { g: PRIM.ico0(), c: spotCream, p: [-0.34, 0.39, -0.06], s: [0.13, 0.12, 0.16] },
      { g: PRIM.ico0(), c: spotCream, p: [0.34, 0.39, -0.06], s: [0.13, 0.12, 0.16] },
      // Small rounded peach head (#e99a68) peeking warmly out the front!
      { g: PRIM.ico1(), c: headCol, p: [0, 0.30, 0.52], s: [0.34, 0.27, 0.30] },
      // Two small expressive blue-black beetle eyes (#252b42) + bright catchlight sparkles
      { g: PRIM.ico1(), c: eyeCol, p: [-0.115, 0.33, 0.625], r: [0, -0.45, 0], s: [0.095, 0.105, 0.05] },
      { g: PRIM.ico1(), c: eyeCol, p: [0.115, 0.33, 0.625], r: [0, 0.45, 0], s: [0.095, 0.105, 0.05] },
      { g: PRIM.ico1(), c: sparkle, p: [-0.122, 0.352, 0.646], s: [0.032, 0.032, 0.018] },
      { g: PRIM.ico1(), c: sparkle, p: [0.122, 0.352, 0.646], s: [0.032, 0.032, 0.018] },
    ];

    // Helper: 1 articulated small beetle leg (upper angled femur + lower shin + tiny dark foot tip)
    const makeLeg = (side, zPos, yaw = 0) => [
      { g: PRIM.box(), c: legCol, p: [side * 0.36, 0.17, zPos], r: [0, yaw, -side * 0.45], s: [0.18, 0.055, 0.055] },
      { g: PRIM.box(), c: legCol, p: [side * 0.46, 0.09, zPos], r: [0, yaw, side * 0.26], s: [0.055, 0.16, 0.055] },
      { g: PRIM.box(), c: footDark, p: [side * 0.49, 0.025, zPos + 0.02], s: [0.065, 0.045, 0.08] },
    ];

    // 6 articulated legs grouped into alternating insect tripod gaits (L1+R2+L3 vs R1+L2+R3)!
    const legSetA = [
      ...makeLeg(-1, 0.22, 0.22),
      ...makeLeg(1, -0.04, 0.0),
      ...makeLeg(-1, -0.30, -0.25),
    ];
    const legSetB = [
      ...makeLeg(1, 0.22, -0.22),
      ...makeLeg(-1, -0.04, 0.0),
      ...makeLeg(1, -0.30, 0.25),
    ];

    // Two long slender curved toasted-orange antennae (independent left & right pivots for personality!)
    const antennaL = [
      { g: PRIM.cyl(5), c: antCol, p: [-0.04, 0.10, 0.12], r: [0.78, 0.18, 0.32], s: [0.032, 0.26, 0.032] },
      { g: PRIM.cyl(5), c: antCol, p: [-0.14, 0.22, 0.28], r: [0.98, 0.55, 0.52], s: [0.026, 0.26, 0.026] },
      { g: PRIM.ico0(), c: tipOrange, p: [-0.24, 0.26, 0.40], s: [0.055, 0.055, 0.055] },
    ];
    const antennaR = [
      { g: PRIM.cyl(5), c: antCol, p: [0.04, 0.10, 0.12], r: [0.78, -0.18, -0.32], s: [0.032, 0.26, 0.032] },
      { g: PRIM.cyl(5), c: antCol, p: [0.14, 0.22, 0.28], r: [0.98, -0.55, -0.52], s: [0.026, 0.26, 0.026] },
      { g: PRIM.ico0(), c: tipOrange, p: [0.24, 0.26, 0.40], s: [0.055, 0.055, 0.055] },
    ];

    return {
      coreParts,
      emissiveHex: stoneMode ? 0x000000 : 0xd93a8b,
      emissiveIntensity: stoneMode ? 0 : 0.18,
      legSetA,
      legSetB,
      antennaL,
      antennaR,
      antennaPos: [0.08, 0.38, 0.60],
    };
  }

  // 'cerberito' — Adorable Sculpted 3-Headed Mythic Underworld Pup!
  const fur = stoneMode ? S1 : 0x5b4285;
  const furLight = stoneMode ? S3 : 0x876bb8;
  const furFluff = stoneMode ? S5 : 0xb59ae0;
  const earInner = stoneMode ? S4 : 0xe8759c;
  const gold = stoneMode ? S3 : 0xf2c14e;
  const gem = stoneMode ? S5 : 0xd08cff;
  const eye = stoneMode ? 0x3b434f : 0xff7aa2;
  const nose = stoneMode ? 0x2a313b : 0x1a1326;
  const fang = stoneMode ? S5 : 0xfff8f0;

  const addPupHead = (ox, oy, oz, ry, rz = 0, sc = 1.0) => {
    const sr = Math.sin(ry);
    const cr = Math.cos(ry);
    const pt = (fwd, side, up) => [ox + sr * fwd + cr * side, oy + up, oz + cr * fwd - sr * side];
    return [
      // Rounded sculpted chibi puppy cranium
      { g: PRIM.ico1(), c: fur, p: [ox, oy, oz], r: [0, ry, rz], s: [0.30 * sc, 0.28 * sc, 0.30 * sc] },
      // Cute rounded snout + dark button nose + twin tiny playful fangs
      { g: PRIM.ico1(), c: furLight, p: pt(0.125 * sc, 0, -0.036 * sc), r: [0, ry, rz], s: [0.175 * sc, 0.12 * sc, 0.15 * sc] },
      { g: PRIM.ico1(), c: nose, p: pt(0.192 * sc, 0, -0.012 * sc), r: [0, ry, rz], s: [0.068 * sc, 0.05 * sc, 0.05 * sc] },
      { g: PRIM.cone(4), c: fang, p: pt(0.155 * sc, -0.036 * sc, -0.082 * sc), r: [Math.PI, ry, 0], s: [0.026 * sc, 0.046 * sc, 0.026 * sc] },
      { g: PRIM.cone(4), c: fang, p: pt(0.155 * sc, 0.036 * sc, -0.082 * sc), r: [Math.PI, ry, 0], s: [0.026 * sc, 0.046 * sc, 0.026 * sc] },
      // Individual expressive flush puppy eyes with rose-amethyst irises & bright sparkle dots
      { g: PRIM.ico1(), c: nose, p: pt(0.126 * sc, -0.068 * sc, 0.034 * sc), r: [0, ry - 0.34, rz], s: [0.068 * sc, 0.078 * sc, 0.036 * sc] },
      { g: PRIM.ico1(), c: nose, p: pt(0.126 * sc, 0.068 * sc, 0.034 * sc), r: [0, ry + 0.34, rz], s: [0.068 * sc, 0.078 * sc, 0.036 * sc] },
      { g: PRIM.ico1(), c: eye, p: pt(0.140 * sc, -0.070 * sc, 0.036 * sc), r: [0, ry - 0.34, rz], s: [0.044 * sc, 0.054 * sc, 0.022 * sc] },
      { g: PRIM.ico1(), c: eye, p: pt(0.140 * sc, 0.070 * sc, 0.036 * sc), r: [0, ry + 0.34, rz], s: [0.044 * sc, 0.054 * sc, 0.022 * sc] },
      { g: PRIM.ico1(), c: fang, p: pt(0.149 * sc, -0.062 * sc, 0.049 * sc), r: [0, ry - 0.34, rz], s: [0.020 * sc, 0.022 * sc, 0.014 * sc] },
      { g: PRIM.ico1(), c: fang, p: pt(0.149 * sc, 0.078 * sc, 0.049 * sc), r: [0, ry + 0.34, rz], s: [0.020 * sc, 0.022 * sc, 0.014 * sc] },
      // Perky pointed puppy ears with pink inner detail
      { g: PRIM.cone(4), c: fur, p: pt(-0.01 * sc, -0.095 * sc, 0.165 * sc), r: [0, ry, rz + 0.24], s: [0.08 * sc, 0.175 * sc, 0.08 * sc] },
      { g: PRIM.cone(4), c: fur, p: pt(-0.01 * sc, 0.095 * sc, 0.165 * sc), r: [0, ry, rz - 0.24], s: [0.08 * sc, 0.175 * sc, 0.08 * sc] },
      { g: PRIM.cone(4), c: earInner, p: pt(0.018 * sc, -0.092 * sc, 0.155 * sc), r: [0, ry, rz + 0.24], s: [0.044 * sc, 0.11 * sc, 0.044 * sc] },
      { g: PRIM.cone(4), c: earInner, p: pt(0.018 * sc, 0.092 * sc, 0.155 * sc), r: [0, ry, rz - 0.24], s: [0.044 * sc, 0.11 * sc, 0.044 * sc] },
    ];
  };

  const coreParts = [
    // Compact muscular pup torso + fluffy lavender chest mane
    { g: PRIM.ico1(), c: fur, p: [0, 0.34, -0.06], s: [0.52, 0.42, 0.64] },
    { g: PRIM.ico1(), c: furFluff, p: [0, 0.38, 0.18], s: [0.46, 0.34, 0.34] },
    // Spiked Olympic-gold collar + glowing amethyst charm medallion
    { g: PRIM.box(), c: gold, p: [0, 0.47, 0.21], s: [0.56, 0.085, 0.14] },
    { g: PRIM.octa(), c: gem, p: [0, 0.39, 0.305], s: [0.09, 0.11, 0.06] },
    { g: PRIM.cone(4), c: gold, p: [-0.23, 0.48, 0.29], r: [Math.PI / 2, 0, 0.3], s: [0.04, 0.085, 0.04] },
    { g: PRIM.cone(4), c: gold, p: [0.23, 0.48, 0.29], r: [Math.PI / 2, 0, -0.3], s: [0.04, 0.085, 0.04] },
    // 3 distinct adorable heads: proud tall center + cute head-tilted left & right heads!
    ...addPupHead(0, 0.74, 0.28, 0, 0, 1.06),
    ...addPupHead(-0.30, 0.61, 0.19, 0.34, 0.12, 0.90),
    ...addPupHead(0.30, 0.61, 0.19, -0.34, -0.12, 0.90),
    // 4 sturdy legs with fluffy paws & golden ankle cuffs
    { g: PRIM.cyl(6, 0.07, 0.08), c: fur, p: [-0.18, 0.14, 0.15], s: [1, 0.24, 1] },
    { g: PRIM.cyl(6, 0.07, 0.08), c: fur, p: [0.18, 0.14, 0.15], s: [1, 0.24, 1] },
    { g: PRIM.cyl(6, 0.07, 0.08), c: fur, p: [-0.18, 0.14, -0.24], s: [1, 0.24, 1] },
    { g: PRIM.cyl(6, 0.07, 0.08), c: fur, p: [0.18, 0.14, -0.24], s: [1, 0.24, 1] },
    { g: PRIM.box(), c: furFluff, p: [-0.18, 0.045, 0.17], s: [0.125, 0.07, 0.155] },
    { g: PRIM.box(), c: furFluff, p: [0.18, 0.045, 0.17], s: [0.125, 0.07, 0.155] },
    { g: PRIM.box(), c: furFluff, p: [-0.18, 0.045, -0.22], s: [0.125, 0.07, 0.155] },
    { g: PRIM.box(), c: furFluff, p: [0.18, 0.045, -0.22], s: [0.125, 0.07, 0.155] },
    { g: PRIM.cyl(6, 0.085, 0.085), c: gold, p: [-0.18, 0.095, 0.15], s: [1, 0.045, 1] },
    { g: PRIM.cyl(6, 0.085, 0.085), c: gold, p: [0.18, 0.095, 0.15], s: [1, 0.045, 1] },
  ];
  const tailParts = [
    { g: PRIM.cone(5), c: furLight, p: [0, 0.08, -0.10], r: [-0.85, 0, 0], s: [0.095, 0.26, 0.095] },
    { g: PRIM.octa(), c: gem, p: [0, 0.21, -0.22], s: [0.105, 0.15, 0.105] },
  ];
  return { coreParts, tailParts, tailPos: [0, 0.38, -0.34] };
}

function _buildPetRestGroup(petId) {
  const g = new THREE.Group();
  let ringHex = '#ff9f1c';

  if (petId === 'pyrophoenix') {
    // 🥚 Glowing Runic Phoenix Egg nestled in a ring of golden embers!
    ringHex = '#ff7b29';
    const parts = [
      { g: PRIM.cyl(10, 0.42, 0.50), c: 0x5c362c, p: [0, 0.08, 0], s: [1, 0.16, 1] },
      { g: PRIM.torus(10, 0.06), c: 0xd9381e, p: [0, 0.14, 0], r: [Math.PI / 2, 0, 0], s: [0.40, 0.40, 0.40] },
      { g: PRIM.ico1(), c: 0xff9b35, p: [0, 0.38, 0], s: [0.32, 0.44, 0.32] },
      { g: PRIM.octa(), c: 0xffe885, p: [0, 0.42, 0.25], s: [0.12, 0.19, 0.08] },
      { g: PRIM.octa(), c: 0xd9381e, p: [-0.19, 0.34, 0.16], s: [0.10, 0.16, 0.09] },
      { g: PRIM.octa(), c: 0xffe885, p: [0.19, 0.36, -0.15], s: [0.10, 0.16, 0.09] },
      { g: PRIM.cone(5), c: 0xffd15c, p: [0, 0.84, 0], s: [0.09, 0.16, 0.09] },
    ];
    g.add(buildPartMesh(parts, 0.042));
  } else if (petId === 'aureowl') {
    // 🪶 Woven Celestial Rune-Feather Nest with tucked snoozing owl!
    ringHex = '#4cc9f0';
    const parts = [
      { g: PRIM.cyl(10, 0.46, 0.56), c: 0xc9a567, p: [0, 0.12, 0], s: [1, 0.24, 1] },
      { g: PRIM.torus(10, 0.07), c: 0xe3c382, p: [0, 0.22, 0], r: [Math.PI / 2, 0, 0], s: [0.44, 0.44, 0.44] },
      { g: PRIM.ico1(), c: 0xf7f0de, p: [0, 0.32, 0], s: [0.32, 0.25, 0.30] },
      { g: PRIM.box(), c: 0x26416b, p: [-0.11, 0.36, 0.26], s: [0.09, 0.025, 0.03] },
      { g: PRIM.box(), c: 0x26416b, p: [0.11, 0.36, 0.26], s: [0.09, 0.025, 0.03] },
      { g: PRIM.cone(4), c: 0xf2c14e, p: [0, 0.31, 0.30], r: [Math.PI / 2 + 0.2, 0, 0], s: [0.06, 0.10, 0.06] },
      { g: PRIM.box(), c: 0x4df7ea, p: [-0.30, 0.24, 0.22], r: [0.2, 0.5, 0.3], s: [0.20, 0.05, 0.08] },
      { g: PRIM.box(), c: 0xf2c14e, p: [0.30, 0.24, -0.18], r: [-0.2, -0.6, -0.3], s: [0.20, 0.05, 0.08] },
    ];
    g.add(buildPartMesh(parts, 0.042));
  } else if (petId === 'chelonio') {
    // 🛡️ Sealed Armored Marble-Gold-Jade Fortress Shell Dome!
    ringHex = '#63e6be';
    const parts = [
      { g: PRIM.cyl(8, 0.54, 0.56), c: 0xf2c14e, p: [0, 0.09, 0], s: [1.08, 0.14, 1.18] },
      { g: PRIM.cyl(8, 0.40, 0.52), c: 0xf4ebd2, p: [0, 0.25, 0], s: [1.06, 0.28, 1.16] },
      { g: PRIM.cyl(6, 0.26, 0.36), c: 0x2ca58d, p: [0, 0.42, 0], s: [1.0, 0.18, 1.08] },
      { g: PRIM.octa(), c: 0x5ef7e8, p: [0, 0.62, 0], s: [0.20, 0.30, 0.24] },
    ];
    g.add(buildPartMesh(parts, 0.044));
  } else if (petId === 'bichito') {
    // 💎 Iridescent Prismatic Cocoon Gem nestled inside golden-olive petal rings!
    ringHex = '#e83f8c';
    const parts = [
      { g: PRIM.torus(10, 0.07), c: 0x7e9e42, p: [0, 0.12, 0], r: [Math.PI / 2, 0, 0], s: [0.84, 0.96, 0.84] },
      { g: PRIM.ico1(), c: 0xc82e7b, p: [0, 0.27, 0], s: [0.76, 0.44, 0.90] },
      { g: PRIM.torus(10, 0.055), c: 0xf5c85b, p: [0, 0.22, 0], r: [Math.PI / 2, 0, 0], s: [0.78, 0.92, 0.78] },
      { g: PRIM.ico1(), c: 0xffe066, p: [-0.18, 0.44, 0.10], s: [0.20, 0.08, 0.22] },
      { g: PRIM.ico1(), c: 0xfff5be, p: [0.18, 0.44, -0.14], s: [0.20, 0.08, 0.22] },
      { g: PRIM.octa(), c: 0xf6c26c, p: [0, 0.56, 0], s: [0.16, 0.22, 0.16] },
    ];
    g.add(buildPartMesh(parts, 0.042, true, 0xe83f8c, 0.26));
  } else {
    // 💤 Curled-up 3-Headed Sleeping Cerberito Cushion!
    ringHex = '#c77dff';
    const parts = [
      { g: PRIM.cyl(10, 0.46, 0.52), c: 0x453266, p: [0, 0.16, 0], s: [1.1, 0.28, 0.98] },
      { g: PRIM.ico1(), c: 0x765aa6, p: [0, 0.28, 0.27], s: [0.15, 0.12, 0.14] },
      { g: PRIM.ico1(), c: 0x765aa6, p: [-0.25, 0.25, 0.15], r: [0, 0.4, 0], s: [0.14, 0.11, 0.13] },
      { g: PRIM.ico1(), c: 0x765aa6, p: [0.25, 0.25, 0.15], r: [0, -0.4, 0], s: [0.14, 0.11, 0.13] },
      { g: PRIM.box(), c: 0xf2c14e, p: [0, 0.26, 0.12], s: [0.48, 0.065, 0.09] },
      { g: PRIM.octa(), c: 0xc77dff, p: [0, 0.26, 0.38], s: [0.06, 0.07, 0.05] },
    ];
    g.add(buildPartMesh(parts, 0.042));
  }

  const restRing = new THREE.Mesh(
    new THREE.PlaneGeometry(1.55, 1.55),
    new THREE.MeshBasicMaterial({
      map: getRuneRingTexture(ringHex),
      transparent: true,
      opacity: 0.55,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    })
  );
  restRing.rotation.x = -Math.PI / 2;
  restRing.position.y = 0.05;
  g.add(restRing);
  g.userData.restRing = restRing;
  return g;
}

/**
 * Living + Resting 3D Companion Pet Model with Lv.5 Golden Crown, Tree-Awakened Halo & compact HP Bar!
 */
export function createPetModel(petId, level = 1, treeAwakened = false, petSkinId = null) {
  if (petSkinId) {
    const skinModel = createSkinPetModel(petId, petSkinId, level, treeAwakened);
    if (skinModel) return skinModel;
  }
  const root = new THREE.Group();

  // Soft ground shadow oval
  const shadow = new THREE.Mesh(
    new THREE.CircleGeometry(0.56, 16),
    new THREE.MeshBasicMaterial({ color: 0x0c131d, transparent: true, opacity: 0.34, depthWrite: false })
  );
  shadow.rotation.x = -Math.PI / 2;
  shadow.position.y = 0.03;
  root.add(shadow);

  const activeGroup = new THREE.Group();
  const bodyGroup = new THREE.Group();
  const built = _buildPetParts(petId, false);
  bodyGroup.add(
    buildPartMesh(
      built.coreParts,
      0.036,
      true,
      built.emissiveHex || 0x000000,
      built.emissiveIntensity || 0
    )
  );

  let wingL = null;
  let wingR = null;
  if (built.wingL && built.wingR) {
    wingL = new THREE.Group();
    wingL.position.set(-built.wingX, built.wingY, 0);
    wingL.add(buildPartMesh(built.wingL, 0.032));
    bodyGroup.add(wingL);

    wingR = new THREE.Group();
    wingR.position.set(built.wingX, built.wingY, 0);
    wingR.add(buildPartMesh(built.wingR, 0.032));
    bodyGroup.add(wingR);
  }

  let tailPivot = null;
  if (built.tailParts) {
    tailPivot = new THREE.Group();
    tailPivot.position.set(...built.tailPos);
    tailPivot.add(buildPartMesh(built.tailParts, 0.030));
    bodyGroup.add(tailPivot);
  }

  // Independent animated antennae & 6-leg alternating tripod gait (Bichito!)
  let antennaL = null;
  let antennaR = null;
  if (built.antennaL && built.antennaR) {
    const [ax, ay, az] = built.antennaPos || [0.08, 0.38, 0.60];
    antennaL = new THREE.Group();
    antennaL.position.set(-ax, ay, az);
    antennaL.add(buildPartMesh(built.antennaL, 0.022));
    bodyGroup.add(antennaL);

    antennaR = new THREE.Group();
    antennaR.position.set(ax, ay, az);
    antennaR.add(buildPartMesh(built.antennaR, 0.022));
    bodyGroup.add(antennaR);
  }

  let legSetA = null;
  let legSetB = null;
  if (built.legSetA && built.legSetB) {
    legSetA = new THREE.Group();
    legSetA.add(buildPartMesh(built.legSetA, 0.024));
    bodyGroup.add(legSetA);

    legSetB = new THREE.Group();
    legSetB.add(buildPartMesh(built.legSetB, 0.024));
    bodyGroup.add(legSetB);
  }

  // Lv. 5 Golden Miniature Crown!
  let crownMesh = null;
  if (level >= 5) {
    const cy =
      petId === 'bichito'
        ? 0.72
        : petId === 'chelonio'
        ? 0.90
        : petId === 'cerberito'
        ? 0.92
        : petId === 'pyrophoenix'
        ? 1.24
        : 1.12;
    const cz =
      petId === 'bichito'
        ? -0.02
        : petId === 'chelonio'
        ? -0.04
        : petId === 'cerberito'
        ? 0.27
        : petId === 'pyrophoenix'
        ? 0.14
        : 0.04;
    const crownParts = [
      { g: PRIM.cyl(6, 0.14, 0.12), c: 0xffd15c, p: [0, 0, 0], s: [1, 0.08, 1] },
      { g: PRIM.cone(4), c: 0xfff099, p: [0, 0.08, 0.09], s: [0.05, 0.11, 0.05] },
      { g: PRIM.cone(4), c: 0xffe066, p: [-0.08, 0.07, -0.04], s: [0.04, 0.09, 0.04] },
      { g: PRIM.cone(4), c: 0xffe066, p: [0.08, 0.07, -0.04], s: [0.04, 0.09, 0.04] },
    ];
    crownMesh = buildPartMesh(crownParts, 0.025);
    crownMesh.position.set(0, cy, cz);
    bodyGroup.add(crownMesh);
  }

  // Tree-Awakened Spinning Mystical Emerald-Gold Halo!
  let treeHalo = null;
  if (treeAwakened) {
    treeHalo = new THREE.Group();
    treeHalo.position.set(0, petId === 'bichito' ? 0.56 : petId === 'chelonio' ? 0.66 : 0.76, -0.22);
    const haloRing = addOutline(
      new THREE.Mesh(new THREE.TorusGeometry(0.45, 0.04, 6, 16), createToonMat(petId === 'bichito' ? 0xf07898 : 0x63e6be)),
      0.02,
      INK_HEX
    );
    treeHalo.add(haloRing);
    for (let i = 0; i < 4; i++) {
      const a = (i / 4) * Math.PI * 2;
      const gem = new THREE.Mesh(new THREE.OctahedronGeometry(0.078, 0), createToonMat(0xffd15c));
      gem.position.set(Math.cos(a) * 0.45, Math.sin(a) * 0.45, 0);
      treeHalo.add(gem);
    }
    bodyGroup.add(treeHalo);
  }

  activeGroup.add(bodyGroup);
  root.add(activeGroup);

  // Bichito Glowing Pink Protective Shield Aura (illuminates whenever Bichito activates his shield/pollen-shield ability!)
  let shieldAura = null;
  if (petId === 'bichito') {
    shieldAura = new THREE.Group();
    shieldAura.position.set(0, 0.44, 0);
    const domeMat = new THREE.MeshBasicMaterial({
      color: 0xff6eb8,
      transparent: true,
      opacity: 0.28,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    const dome = new THREE.Mesh(new THREE.IcosahedronGeometry(0.96, 1), domeMat);
    const wireMat = new THREE.MeshBasicMaterial({
      color: 0xffb3da,
      transparent: true,
      opacity: 0.55,
      wireframe: true,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const domeWire = new THREE.Mesh(new THREE.IcosahedronGeometry(0.99, 1), wireMat);
    const ringMat = new THREE.MeshBasicMaterial({
      map: getRuneRingTexture('#ff6eb8'),
      transparent: true,
      opacity: 0.88,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      side: THREE.DoubleSide,
    });
    const floorRing = new THREE.Mesh(new THREE.PlaneGeometry(2.35, 2.35), ringMat);
    floorRing.rotation.x = -Math.PI / 2;
    floorRing.position.y = -0.37;
    const petalRing = new THREE.Group();
    const petalMat = new THREE.MeshBasicMaterial({
      color: 0xff8cc8,
      transparent: true,
      opacity: 0.88,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2;
      const shard = new THREE.Mesh(new THREE.OctahedronGeometry(0.11, 0), petalMat);
      shard.position.set(Math.cos(a) * 0.94, Math.sin(i * 1.4) * 0.14, Math.sin(a) * 0.94);
      petalRing.add(shard);
    }
    shieldAura.add(dome, domeWire, floorRing, petalRing);
    shieldAura.userData = { dome, domeMat, domeWire, wireMat, floorRing, ringMat, petalRing, petalMat };
    shieldAura.visible = false;
    root.add(shieldAura);
  }

  // Unique Resting Form (visible only when HP drops to 0 until next room!)
  const restGroup = _buildPetRestGroup(petId);
  restGroup.visible = false;
  root.add(restGroup);

  // Compact Floating HP Bar (for Option B tactical HP in dungeon runs)
  const hpBg = new THREE.Group();
  hpBg.position.set(0, 1.56, 0);
  const bgPlane = new THREE.Mesh(
    new THREE.PlaneGeometry(0.86, 0.13),
    new THREE.MeshBasicMaterial({ color: 0x101824, transparent: true, opacity: 0.85, depthTest: false })
  );
  const hpFill = new THREE.Mesh(
    new THREE.PlaneGeometry(0.78, 0.08),
    new THREE.MeshBasicMaterial({ color: 0x52f29b, depthTest: false })
  );
  hpFill.position.z = 0.01;
  bgPlane.renderOrder = 14;
  hpFill.renderOrder = 15;
  hpBg.add(bgPlane, hpFill);
  hpBg.visible = false;
  root.add(hpBg);

  return {
    root,
    activeGroup,
    bodyGroup,
    restGroup,
    wingL,
    wingR,
    tailPivot,
    antennaL,
    antennaR,
    legSetA,
    legSetB,
    crownMesh,
    treeHalo,
    shieldAura,
    hpBg,
    hpFill,
  };
}

/**
 * Weathered Stone Statue of a Locked Pet dispersed in the Pet Garden (transforms via sky lightning bolt upon 1000 ◈ Awakening!).
 */
export function createLockedPetStatueMesh(petId) {
  const g = new THREE.Group();

  // Carved mossy garden pedestal with golden runic plaque
  const pedParts = [
    { g: PRIM.cyl(8, 0.80, 0.90), c: 0x737d8a, p: [0, 0.14, 0], s: [1, 0.28, 1] },
    { g: PRIM.cyl(8, 0.65, 0.72), c: 0x5d6673, p: [0, 0.34, 0], s: [1, 0.13, 1] },
    // Mossy stone accents & golden seal padlock emblem on pedestal front
    { g: PRIM.ico0(), c: 0x4ca86c, p: [-0.58, 0.22, 0.45], s: [0.18, 0.12, 0.16] },
    { g: PRIM.ico0(), c: 0x4ca86c, p: [0.56, 0.18, -0.42], s: [0.16, 0.11, 0.15] },
    { g: PRIM.box(), c: 0xf2c14e, p: [0, 0.20, 0.78], s: [0.22, 0.20, 0.08] },
    { g: PRIM.torus(8, 0.03), c: 0xf2c14e, p: [0, 0.32, 0.78], s: [0.09, 0.09, 0.09] },
  ];
  g.add(buildPartMesh(pedParts, 0.042));

  // Stone-petrified sculpted silhouette of the specific pet on top of pedestal
  const petWrap = new THREE.Group();
  petWrap.position.y = 0.42;
  petWrap.scale.setScalar(1.12);
  const built = _buildPetParts(petId, true);
  petWrap.add(buildPartMesh(built.coreParts, 0.038));
  if (built.wingL && built.wingR) {
    const wl = new THREE.Group();
    wl.position.set(-built.wingX, built.wingY, 0);
    wl.add(buildPartMesh(built.wingL, 0.032));
    const wr = new THREE.Group();
    wr.position.set(built.wingX, built.wingY, 0);
    wr.add(buildPartMesh(built.wingR, 0.032));
    petWrap.add(wl, wr);
  }
  if (built.tailParts) {
    const tp = new THREE.Group();
    tp.position.set(...built.tailPos);
    tp.add(buildPartMesh(built.tailParts, 0.030));
    petWrap.add(tp);
  }
  if (built.antennaL && built.antennaR) {
    const [ax, ay, az] = built.antennaPos || [0.08, 0.38, 0.60];
    const al = new THREE.Group();
    al.position.set(-ax, ay, az);
    al.add(buildPartMesh(built.antennaL, 0.022));
    const ar = new THREE.Group();
    ar.position.set(ax, ay, az);
    ar.add(buildPartMesh(built.antennaR, 0.022));
    petWrap.add(al, ar);
  }
  if (built.legSetA && built.legSetB) {
    petWrap.add(buildPartMesh(built.legSetA, 0.024), buildPartMesh(built.legSetB, 0.024));
  }
  g.add(petWrap);

  // Mystical sealed ring on the garden grass
  const sealRing = new THREE.Mesh(
    new THREE.PlaneGeometry(2.45, 2.45),
    new THREE.MeshBasicMaterial({
      map: getRuneRingTexture('#f2c14e'),
      transparent: true,
      opacity: 0.46,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    })
  );
  sealRing.rotation.x = -Math.PI / 2;
  sealRing.position.y = 0.05;
  g.add(sealRing);

  g.userData.sealRing = sealRing;
  g.userData.statueRoot = petWrap;
  return g;
}

/**
 * Colossal Mystical Sacred Tree ("Árbol Sagrado del Despertar") at the heart of the Pet Garden!
 * Surrounded by lush flora, glowing sap veins, sakura/emerald/gold foliage tiers, crystal lanterns & orbiting magic orbs.
 */
export function createMysticalGardenTreeMesh() {
  const g = new THREE.Group();

  // Stepped mossy marble root terrace
  const terraceParts = [
    { g: PRIM.cyl(12, 2.45, 2.65), c: 0xe9dfc5, p: [0, 0.14, 0], s: [1, 0.28, 1] },
    { g: PRIM.cyl(12, 2.15, 2.25), c: 0x56b868, p: [0, 0.30, 0], s: [1, 0.12, 1] },
    // Sweeping gnarled trunk & buttress roots
    { g: PRIM.cyl(8, 0.72, 1.32), c: 0x7b5239, p: [0, 1.55, 0], s: [1, 2.55, 1] },
    { g: PRIM.cyl(7, 0.54, 0.78), c: 0x8c5e42, p: [0, 3.05, 0], s: [1, 1.35, 1] },
    // 5 sprawling roots clutching the mossy terrace
    ...[0, 1, 2, 3, 4].map((i) => {
      const a = (i / 5) * Math.PI * 2 + 0.3;
      return {
        g: PRIM.cone(5),
        c: 0x6b4530,
        p: [Math.cos(a) * 1.15, 0.56, Math.sin(a) * 1.15],
        r: [Math.sin(a) * 0.72, -a, -Math.cos(a) * 0.72],
        s: [0.46, 1.45, 0.46],
      };
    }),
    // Glowing mystical turquoise-gold sap veins inlaid in trunk
    { g: PRIM.box(), c: 0x4ff0c2, p: [0, 1.55, 0.94], s: [0.16, 1.65, 0.12] },
    { g: PRIM.box(), c: 0xffd15c, p: [0.85, 1.75, 0.42], r: [0, 1.1, 0.12], s: [0.14, 1.45, 0.10] },
    { g: PRIM.box(), c: 0x4ff0c2, p: [-0.85, 1.75, 0.42], r: [0, -1.1, -0.12], s: [0.14, 1.45, 0.10] },
    // Spreading boughs
    { g: PRIM.cyl(6, 0.24, 0.38), c: 0x7b5239, p: [-1.15, 3.25, 0.4], r: [0.2, 0, 0.85], s: [1, 1.6, 1] },
    { g: PRIM.cyl(6, 0.24, 0.38), c: 0x7b5239, p: [1.18, 3.30, -0.35], r: [-0.2, 0, -0.82], s: [1, 1.6, 1] },
    { g: PRIM.cyl(6, 0.22, 0.36), c: 0x7b5239, p: [0.1, 3.35, 1.15], r: [0.75, 0, 0.08], s: [1, 1.5, 1] },
    // Lush multi-tiered magical canopy (emerald, mint, sakura blossoms & sunlit gold!)
    { g: PRIM.ico1(), c: 0x2ea663, p: [0, 4.45, 0], s: [2.55, 1.65, 2.45] },
    { g: PRIM.ico1(), c: 0x46c97a, p: [-1.85, 3.95, 0.65], s: [1.55, 1.15, 1.48] },
    { g: PRIM.ico1(), c: 0x46c97a, p: [1.92, 4.02, -0.55], s: [1.62, 1.18, 1.52] },
    { g: PRIM.ico1(), c: 0x38b873, p: [0.35, 3.92, 1.75], s: [1.48, 1.12, 1.42] },
    { g: PRIM.ico1(), c: 0x38b873, p: [-0.45, 4.10, -1.68], s: [1.52, 1.15, 1.48] },
    // Sakura pink & golden mystical blossom clusters crowning the canopy
    { g: PRIM.ico0(), c: 0xf48fb1, p: [-1.25, 5.10, 0.85], s: [1.05, 0.78, 1.02] },
    { g: PRIM.ico0(), c: 0xffd15c, p: [1.15, 5.25, 0.65], s: [0.98, 0.76, 0.95] },
    { g: PRIM.ico0(), c: 0x63f0c8, p: [0.05, 5.65, -0.25], s: [1.18, 0.92, 1.15] },
    { g: PRIM.ico0(), c: 0xf48fb1, p: [0.95, 4.78, -1.25], s: [0.92, 0.72, 0.90] },
    // Lush garden bushes, glowing mushrooms & flowers hugging the roots
    { g: PRIM.ico0(), c: 0x38a85e, p: [-1.75, 0.55, 1.25], s: [0.68, 0.48, 0.64] },
    { g: PRIM.ico0(), c: 0x38a85e, p: [1.80, 0.55, 1.10], s: [0.64, 0.46, 0.66] },
    { g: PRIM.ico0(), c: 0xf48fb1, p: [-1.45, 0.72, 1.42], s: [0.22, 0.22, 0.22] },
    { g: PRIM.ico0(), c: 0xffd15c, p: [1.55, 0.72, 1.30], s: [0.22, 0.22, 0.22] },
    { g: PRIM.cyl(6, 0.14, 0.16), c: 0xf5efe0, p: [-1.62, 0.44, -1.25], s: [1, 0.26, 1] },
    { g: PRIM.cone(6), c: 0x4ff0c2, p: [-1.62, 0.64, -1.25], s: [0.30, 0.22, 0.30] },
    { g: PRIM.cyl(6, 0.11, 0.12), c: 0xf5efe0, p: [1.68, 0.42, -1.18], s: [1, 0.22, 1] },
    { g: PRIM.cone(6), c: 0xf48fb1, p: [1.68, 0.58, -1.18], s: [0.24, 0.18, 0.24] },
  ];
  g.add(buildPartMesh(terraceParts, 0.062));

  // Glowing mystical terrace aura ring
  const auraRing = new THREE.Mesh(
    new THREE.PlaneGeometry(6.8, 6.8),
    new THREE.MeshBasicMaterial({
      map: getRuneRingTexture('#63e6be'),
      transparent: true,
      opacity: 0.58,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    })
  );
  auraRing.rotation.x = -Math.PI / 2;
  auraRing.position.y = 0.06;
  g.add(auraRing);

  // Orbiting mystical glowing crystal orbs + hanging spirit lanterns
  const orbitGroup = new THREE.Group();
  orbitGroup.position.y = 3.2;
  const orbColors = [0x63f0c8, 0xffd15c, 0xf48fb1, 0x4cc9f0, 0xff9f1c, 0xc77dff];
  const orbs = [];
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    const orb = addOutline(
      new THREE.Mesh(new THREE.OctahedronGeometry(0.20, 0), new THREE.MeshBasicMaterial({ color: orbColors[i] })),
      0.026,
      INK_HEX
    );
    const rad = 2.65 + (i % 2) * 0.42;
    orb.position.set(Math.cos(a) * rad, (i % 3 - 1) * 0.55, Math.sin(a) * rad);
    orb.userData.baseY = orb.position.y;
    orb.userData.phase = i * 1.1;
    orbitGroup.add(orb);
    orbs.push(orb);
  }
  g.add(orbitGroup);

  // Crown halo atop the tree
  const crownHalo = addOutline(
    new THREE.Mesh(new THREE.TorusGeometry(1.45, 0.07, 6, 18), createToonMat(0xffd15c)),
    0.03,
    INK_HEX
  );
  crownHalo.rotation.x = Math.PI / 2;
  crownHalo.position.y = 6.25;
  g.add(crownHalo);

  g.userData.auraRing = auraRing;
  g.userData.orbitGroup = orbitGroup;
  g.userData.orbs = orbs;
  g.userData.crownHalo = crownHalo;
  return g;
}

/**
 * Sparkling Turquoise Lotus Pond for the Pet Garden (Quelonio's corner).
 */
export function createPetGardenPondMesh() {
  const g = new THREE.Group();
  const rimParts = [
    { g: PRIM.cyl(12, 1.95, 2.08), c: 0xe6dcc2, p: [0, 0.08, 0], s: [1.15, 0.16, 0.92] },
    // Lily pads & sakura lotus flowers floating cleanly on top of turquoise water
    { g: PRIM.cyl(8, 0.36, 0.36), c: 0x38b86a, p: [-0.65, 0.21, 0.32], s: [1, 0.04, 1] },
    { g: PRIM.cyl(8, 0.30, 0.30), c: 0x46c97a, p: [0.72, 0.21, -0.25], s: [1, 0.04, 1] },
    { g: PRIM.octa(), c: 0xf48fb1, p: [-0.65, 0.31, 0.32], s: [0.16, 0.16, 0.16] },
    { g: PRIM.octa(), c: 0xffe066, p: [0.72, 0.29, -0.25], s: [0.13, 0.13, 0.13] },
  ];
  g.add(buildPartMesh(rimParts, 0.042));

  const water = new THREE.Mesh(
    new THREE.CylinderGeometry(1.78, 1.78, 0.05, 14),
    new THREE.MeshBasicMaterial({ color: 0x42e8ec, transparent: true, opacity: 0.92 })
  );
  water.scale.set(1.13, 1, 0.89);
  water.position.y = 0.175;
  g.add(water);
  g.userData.water = water;
  return g;
}

/**
 * Lush Low-Poly Garden Flora / Flowerbed / Glowing Lantern Cluster for the Pet Garden.
 */
export function createGardenFloraClusterMesh(variant = 0) {
  const g = new THREE.Group();
  const flowerCols = [0xf48fb1, 0xffd15c, 0x63f0c8, 0xc77dff];
  const fc = flowerCols[variant % flowerCols.length];
  const parts = [
    { g: PRIM.ico0(), c: 0x38a85e, p: [0, 0.34, 0], s: [0.62, 0.44, 0.58] },
    { g: PRIM.ico0(), c: 0x4cc978, p: [0.42, 0.26, 0.24], s: [0.44, 0.32, 0.42] },
    { g: PRIM.ico0(), c: fc, p: [-0.14, 0.62, 0.14], s: [0.18, 0.18, 0.18] },
    { g: PRIM.ico0(), c: 0xffe066, p: [0.36, 0.48, 0.28], s: [0.14, 0.14, 0.14] },
  ];
  if (variant % 2 === 1) {
    // Mystical glowing garden crystal lantern post
    parts.push(
      { g: PRIM.cyl(6, 0.08, 0.10), c: 0xe6dcc2, p: [-0.46, 0.68, -0.22], s: [1, 1.36, 1] },
      { g: PRIM.octa(), c: 0x63f0c8, p: [-0.46, 1.48, -0.22], s: [0.22, 0.30, 0.22] }
    );
  }
  g.add(buildPartMesh(parts, 0.036));
  return g;
}

/**
 * Pet Sanctuary Roster Pedestal ("Atril del Jardín de Mascotas") at the entrance of the Garden.
 */
export function createPetSanctuaryPedestalMesh() {
  const g = new THREE.Group();
  const parts = [
    { g: PRIM.cyl(8, 0.62, 0.74), c: 0xf1e6cc, p: [0, 0.12, 0], s: [1, 0.24, 1] },
    { g: PRIM.cyl(6, 0.28, 0.36), c: 0xe6d7b8, p: [0, 0.62, 0], s: [1, 0.88, 1] },
    { g: PRIM.box(), c: 0xf2c14e, p: [0, 1.12, 0], r: [0.32, 0, 0], s: [0.98, 0.12, 0.72] },
    { g: PRIM.box(), c: 0xfaf2dd, p: [0, 1.18, 0.02], r: [0.32, 0, 0], s: [0.84, 0.06, 0.58] },
    // Floating emerald paw gem above lectern
    { g: PRIM.octa(), c: 0x52f29b, p: [0, 1.62, 0], s: [0.20, 0.28, 0.20] },
  ];
  g.add(buildPartMesh(parts, 0.042));

  const ring = new THREE.Mesh(
    new THREE.PlaneGeometry(2.1, 2.1),
    new THREE.MeshBasicMaterial({
      map: getRuneRingTexture('#52f29b'),
      transparent: true,
      opacity: 0.45,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    })
  );
  ring.rotation.x = -Math.PI / 2;
  ring.position.y = 0.05;
  g.add(ring);
  g.userData.ring = ring;
  return g;
}

// =================================================================================================
// SHOOTING GALLERY ISLAND ("GALERÍA DE TIRO Y ARMERÍA"): CODEX LECTERN, FORGE BENCH, PEDESTALS & RANGE PROPS
// =================================================================================================

/**
 * Grand Illuminated Weapon Codex Lectern ("Libro / Códice de Armas") in the Shooting Gallery.
 */
export function createWeaponCodexLecternMesh() {
  const g = new THREE.Group();
  const parts = [
    // Stepped Olympus marble pedestal base
    { g: PRIM.cyl(8, 0.78, 0.92), c: 0xf1e6cc, p: [0, 0.14, 0], s: [1, 0.28, 1] },
    { g: PRIM.cyl(8, 0.62, 0.68), c: 0xf2c14e, p: [0, 0.30, 0], s: [1, 0.08, 1] },
    // Fluted column shaft
    { g: PRIM.cyl(8, 0.32, 0.42), c: 0xe6d7b8, p: [0, 0.78, 0], s: [1, 0.92, 1] },
    // Tilted ornate bronze-gold lectern tray
    { g: PRIM.box(), c: 0x3b4d63, p: [0, 1.32, 0], r: [0.36, 0, 0], s: [1.26, 0.12, 0.92] },
    { g: PRIM.box(), c: 0xf2c14e, p: [0, 1.30, 0], r: [0.36, 0, 0], s: [1.34, 0.08, 0.98] },
    // Open thick crimson-leather Book cover
    { g: PRIM.box(), c: 0x9e2a3b, p: [0, 1.41, 0.02], r: [0.36, 0, 0], s: [1.14, 0.07, 0.76] },
    // Left & Right open parchment pages angled gently open
    { g: PRIM.box(), c: 0xfff8e7, p: [-0.26, 1.48, 0.04], r: [0.36, 0, 0.14], s: [0.52, 0.07, 0.68] },
    { g: PRIM.box(), c: 0xfff8e7, p: [0.26, 1.48, 0.04], r: [0.36, 0, -0.14], s: [0.52, 0.07, 0.68] },
    // Golden ribbon bookmark
    { g: PRIM.box(), c: 0xffd15c, p: [0.02, 1.46, 0.36], r: [0.65, 0, 0], s: [0.09, 0.03, 0.32] },
  ];
  g.add(buildPartMesh(parts, 0.044));

  // Floating glowing Codex emblem crystal hovering gently above the open pages
  const emblem = addOutline(
    new THREE.Mesh(new THREE.OctahedronGeometry(0.24, 0), createToonMat(0x4cc9f0, 0x164e63, 0.45)),
    0.035,
    INK_HEX
  );
  emblem.position.set(0, 2.02, 0.04);
  g.add(emblem);

  const ring = new THREE.Mesh(
    new THREE.PlaneGeometry(2.6, 2.6),
    new THREE.MeshBasicMaterial({
      map: getRuneRingTexture('#ffd15c'),
      transparent: true,
      opacity: 0.56,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    })
  );
  ring.rotation.x = -Math.PI / 2;
  ring.position.y = 0.05;
  g.add(ring);

  g.userData.emblem = emblem;
  g.userData.ring = ring;
  return g;
}

/**
 * Olympus Armory Crafting Workbench ("Mesa de Forja de Armas · Próximamente")
 * Inspired by Soul Knight's industrial-arcane Forge Table fused with Olympus gold & marble!
 */
export function createWeaponForgeBenchMesh() {
  const g = new THREE.Group();
  const parts = [
    // Heavy marble & slate workshop plinth
    { g: PRIM.box(), c: 0x3b4859, p: [0, 0.56, 0], s: [3.2, 1.12, 1.56] },
    { g: PRIM.box(), c: 0xf1e6cc, p: [0, 1.18, 0], s: [3.38, 0.18, 1.70] },
    // Caution-striped gold & charcoal front apron (homage to Soul Knight Forge Bench!)
    { g: PRIM.box(), c: 0x252d3a, p: [0, 0.24, 0.80], s: [3.16, 0.34, 0.08] },
    { g: PRIM.box(), c: 0xffc83d, p: [-1.1, 0.24, 0.85], r: [0, 0, -0.35], s: [0.24, 0.32, 0.06] },
    { g: PRIM.box(), c: 0xffc83d, p: [-0.4, 0.24, 0.85], r: [0, 0, -0.35], s: [0.24, 0.32, 0.06] },
    { g: PRIM.box(), c: 0xffc83d, p: [0.3, 0.24, 0.85], r: [0, 0, -0.35], s: [0.24, 0.32, 0.06] },
    { g: PRIM.box(), c: 0xffc83d, p: [1.0, 0.24, 0.85], r: [0, 0, -0.35], s: [0.24, 0.32, 0.06] },
    // Rear steel-gold framing gantry posts & crossbeam
    { g: PRIM.box(), c: 0x516075, p: [-1.38, 1.98, -0.64], s: [0.28, 1.65, 0.28] },
    { g: PRIM.box(), c: 0x516075, p: [1.38, 1.98, -0.64], s: [0.28, 1.65, 0.28] },
    { g: PRIM.box(), c: 0xf2c14e, p: [0, 2.74, -0.64], s: [3.22, 0.22, 0.34] },
    // Forging clamp vices & glowing cyan blueprint holo-tablet on workbench
    { g: PRIM.box(), c: 0x2a3342, p: [-0.88, 1.40, 0.06], s: [0.76, 0.26, 0.56] },
    { g: PRIM.box(), c: 0x4cc9f0, p: [0.92, 1.38, 0.10], r: [0.18, -0.22, 0], s: [0.88, 0.08, 0.62] },
    // Miniature forge hammer & gear props resting on bench
    { g: PRIM.cyl(6, 0.05, 0.05), c: 0x8f5b34, p: [0.05, 1.33, 0.22], r: [0, 0.45, Math.PI / 2], s: [1, 0.68, 1] },
    { g: PRIM.box(), c: 0xd6dfe8, p: [0.34, 1.38, 0.08], r: [0, 0.45, 0], s: [0.22, 0.18, 0.36] },
    // Golden padlock seal centerpiece indicating "Coming Soon"
    { g: PRIM.box(), c: 0xffb703, p: [0, 1.88, -0.58], s: [0.46, 0.40, 0.14] },
    { g: PRIM.torus(8, 0.06), c: 0xffd15c, p: [0, 2.16, -0.58], s: [0.18, 0.18, 0.14] },
  ];
  g.add(buildPartMesh(parts, 0.048));

  // Soft cyan holographic blueprint prism floating over the bench
  const holo = new THREE.Mesh(
    new THREE.OctahedronGeometry(0.28, 0),
    new THREE.MeshBasicMaterial({ color: 0x4cc9f0, transparent: true, opacity: 0.72, wireframe: true })
  );
  holo.position.set(0.92, 1.92, 0.10);
  g.add(holo);

  const ring = new THREE.Mesh(
    new THREE.PlaneGeometry(3.4, 2.6),
    new THREE.MeshBasicMaterial({
      map: getRuneRingTexture('#ffb703'),
      transparent: true,
      opacity: 0.38,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    })
  );
  ring.rotation.x = -Math.PI / 2;
  ring.position.y = 0.05;
  g.add(ring);

  g.userData.holo = holo;
  g.userData.ring = ring;
  return g;
}

/**
 * Merchant Display Pedestal for each of the 2 rotating Essence weapons in the Shooting Gallery.
 */
export function createMerchantWeaponPedestalMesh(rarityColor = '#4cc9f0') {
  const g = new THREE.Group();
  const parts = [
    { g: PRIM.box(), c: 0xf1e6cc, p: [0, 0.12, 0], s: [1.46, 0.24, 1.18] },
    { g: PRIM.box(), c: 0xe6d7b8, p: [0, 0.48, 0], s: [1.20, 0.50, 0.96] },
    { g: PRIM.box(), c: 0xf2c14e, p: [0, 0.78, 0], s: [1.34, 0.10, 1.08] },
    // Crimson royal velvet cloth draped across the display table
    { g: PRIM.box(), c: 0x9e2a3b, p: [0, 0.85, 0], s: [1.14, 0.06, 0.90] },
    { g: PRIM.box(), c: 0x9e2a3b, p: [0, 0.56, 0.49], s: [0.84, 0.54, 0.05] },
    { g: PRIM.box(), c: 0xffd15c, p: [0, 0.30, 0.51], s: [0.88, 0.07, 0.05] },
  ];
  g.add(buildPartMesh(parts, 0.042));

  const ring = new THREE.Mesh(
    new THREE.PlaneGeometry(2.15, 2.15),
    new THREE.MeshBasicMaterial({
      map: getRuneRingTexture(rarityColor),
      transparent: true,
      opacity: 0.65,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    })
  );
  ring.rotation.x = -Math.PI / 2;
  ring.position.y = 0.05;
  g.add(ring);

  g.userData.ring = ring;
  return g;
}

/**
 * Decorative Olympic Shooting Range Bullseye Target Stand framing the Training Golem lane.
 */
export function createShootingTargetMesh() {
  const g = new THREE.Group();
  const parts = [
    // Wooden-bronze A-frame legs
    { g: PRIM.box(), c: 0x8a5a36, p: [-0.46, 0.68, 0], r: [0, 0, -0.18], s: [0.12, 1.48, 0.12] },
    { g: PRIM.box(), c: 0x8a5a36, p: [0.46, 0.68, 0], r: [0, 0, 0.18], s: [0.12, 1.48, 0.12] },
    { g: PRIM.box(), c: 0x704628, p: [0, 0.65, -0.42], r: [0.42, 0, 0], s: [0.12, 1.42, 0.12] },
    // Concentric bullseye straw & painted rings facing forward (+Z)
    { g: PRIM.cyl(14, 0.72, 0.72), c: 0xf5efe0, p: [0, 1.18, 0.06], r: [Math.PI / 2, 0, 0], s: [1, 0.16, 1] },
    { g: PRIM.cyl(14, 0.52, 0.52), c: 0xd9383a, p: [0, 1.18, 0.11], r: [Math.PI / 2, 0, 0], s: [1, 0.10, 1] },
    { g: PRIM.cyl(12, 0.32, 0.32), c: 0xf5efe0, p: [0, 1.18, 0.14], r: [Math.PI / 2, 0, 0], s: [1, 0.08, 1] },
    { g: PRIM.cyl(10, 0.15, 0.15), c: 0xffc83d, p: [0, 1.18, 0.17], r: [Math.PI / 2, 0, 0], s: [1, 0.06, 1] },
  ];
  g.add(buildPartMesh(parts, 0.036));
  return g;
}

/**
 * Decorative Olympic Armory Weapon Rack holding displayed blades & rifles along the Gallery perimeter.
 */
export function createWeaponRackMesh() {
  const g = new THREE.Group();
  const parts = [
    // Marble & bronze frame
    { g: PRIM.box(), c: 0x7a4b2c, p: [0, 0.12, 0], s: [2.1, 0.24, 0.64] },
    { g: PRIM.box(), c: 0x7a4b2c, p: [-0.92, 0.92, 0], s: [0.18, 1.56, 0.22] },
    { g: PRIM.box(), c: 0x7a4b2c, p: [0.92, 0.92, 0], s: [0.18, 1.56, 0.22] },
    { g: PRIM.box(), c: 0xf2c14e, p: [0, 1.56, 0], s: [2.16, 0.14, 0.28] },
    { g: PRIM.box(), c: 0x5c3720, p: [0, 0.78, 0], s: [1.86, 0.10, 0.18] },
    // Stylized displayed blades, spear & tactical barrel
    { g: PRIM.box(), c: 0xd6e0eb, p: [-0.55, 1.10, 0.04], r: [0, 0, 0.06], s: [0.12, 1.32, 0.06] },
    { g: PRIM.box(), c: 0xffd15c, p: [-0.55, 0.56, 0.04], s: [0.34, 0.08, 0.08] },
    { g: PRIM.cyl(6, 0.05, 0.05), c: 0x4cc9f0, p: [0.0, 1.12, 0.04], s: [1, 1.48, 1] },
    { g: PRIM.cone(4), c: 0xffe066, p: [0.0, 1.92, 0.04], s: [0.16, 0.28, 0.08] },
    { g: PRIM.box(), c: 0x3b4859, p: [0.55, 1.04, 0.05], r: [0, 0, -0.08], s: [0.16, 1.18, 0.12] },
    { g: PRIM.box(), c: 0xff7b29, p: [0.55, 1.35, 0.05], r: [0, 0, -0.08], s: [0.20, 0.26, 0.14] },
  ];
  g.add(buildPartMesh(parts, 0.036));
  return g;
}





