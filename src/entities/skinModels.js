// Season I ("Eclipse del Olimpo") Bespoke 3D Divine Skin & Weapon Skin Model Builders
// - Crafted with merged low-poly faceted geometry + crisp ink outlines matching ASCENSION OF GODS' visual DNA.
// - Every skin supports Base & Ascended 3D forms, articulated wings/halos/orbs, and full animation interface:
//   { root, bodyGroup, weaponPivot, offhandWeaponPivot, leftLeg, rightLeg, auraRing, shadowBlob,
//     ascendedHalo, runeOrbGroup, runeOrbGroup2, dualFuryAura, fairyWingL, fairyWingR, paralysisIcon }

import * as THREE from 'three';
import {
  getToonGradientMap,
  getRuneRingTexture,
  getFootRingTexture,
} from '../core/textures.js';
import {
  PRIM,
  mergeParts,
  ensureOutlineNormals,
  cachedGeometry,
} from '../core/geometry.js';
import { SKINS_DATA } from '../data/skins.js';

const INK_HEX = 0x161422;
const OUTLINE_CACHE = new Map();

function getOutlineMat(thickness = 0.044, colorHex = INK_HEX) {
  const key = `${thickness.toFixed(4)}_${colorHex}`;
  let m = OUTLINE_CACHE.get(key);
  if (!m) {
    m = new THREE.ShaderMaterial({
      uniforms: {
        uThickness: { value: thickness },
        uColor: { value: new THREE.Color(colorHex) },
      },
      vertexShader: /* glsl */ `
        attribute vec3 outlineNormal;
        uniform float uThickness;
        void main() {
          vec3 displaced = position + outlineNormal * uThickness;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(displaced, 1.0);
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
    m.userData.isOutline = true;
    m.userData.shared = true;
    OUTLINE_CACHE.set(key, m);
  }
  return m;
}

function addOutline(mesh, thickness = 0.044, colorHex = INK_HEX) {
  ensureOutlineNormals(mesh.geometry);
  const out = new THREE.Mesh(mesh.geometry, getOutlineMat(thickness, colorHex));
  out.userData.isOutline = true;
  out.userData.noFlash = true;
  out.castShadow = false;
  out.receiveShadow = false;
  mesh.add(out);
  return mesh;
}

function makeToonMat(colorHex, emissiveHex = 0x000000, emissiveIntensity = 0.0) {
  return new THREE.MeshToonMaterial({
    color: colorHex,
    emissive: emissiveHex,
    emissiveIntensity,
    gradientMap: getToonGradientMap(),
  });
}

function buildMergedParts(parts, outline = 0.042, castShadow = true, emissiveHex = 0x000000, emissiveIntensity = 0.0) {
  const geo = mergeParts(parts);
  const mat = new THREE.MeshToonMaterial({
    color: 0xffffff,
    vertexColors: true,
    emissive: emissiveHex,
    emissiveIntensity,
    gradientMap: getToonGradientMap(),
  });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.castShadow = castShadow;
  mesh.receiveShadow = true;
  if (outline > 0) addOutline(mesh, outline, INK_HEX);
  return mesh;
}

function makeSolarEclipseHalo(outerHex, innerHex, discHex, isCrimson = false, ascended = false) {
  const halo = new THREE.Group();
  const scale = ascended ? 1.18 : 0.92;
  // Dark eclipsed sun core disc
  const coreDisc = new THREE.Mesh(
    new THREE.CircleGeometry(0.32 * scale, 20),
    new THREE.MeshBasicMaterial({ color: discHex, side: THREE.DoubleSide })
  );
  halo.add(coreDisc);
  // Blazing corona ring around eclipsed disc
  const corona = new THREE.Mesh(
    new THREE.TorusGeometry(0.36 * scale, 0.048 * scale, 7, 24),
    new THREE.MeshBasicMaterial({ color: outerHex })
  );
  halo.add(corona);
  // Secondary inner ring
  const inner = new THREE.Mesh(
    new THREE.TorusGeometry(0.50 * scale, 0.022 * scale, 6, 24),
    new THREE.MeshBasicMaterial({ color: innerHex, transparent: true, opacity: 0.85 })
  );
  halo.add(inner);
  // Radial eclipse crown spikes (8 for Ascended / 6 for Base)
  const spikeCount = ascended ? 10 : 6;
  const spikeGeo = new THREE.ConeGeometry(0.055 * scale, (ascended ? 0.24 : 0.16) * scale, 4);
  const spikeMatA = new THREE.MeshBasicMaterial({ color: outerHex });
  const spikeMatB = new THREE.MeshBasicMaterial({ color: innerHex });
  for (let i = 0; i < spikeCount; i++) {
    const a = (i / spikeCount) * Math.PI * 2;
    const sp = new THREE.Mesh(spikeGeo, i % 2 === 0 ? spikeMatA : spikeMatB);
    const rad = (ascended ? 0.56 : 0.45) * scale;
    sp.position.set(Math.cos(a) * rad, Math.sin(a) * rad, 0);
    sp.rotation.z = a - Math.PI / 2;
    halo.add(sp);
  }
  if (isCrimson && ascended) {
    // Extra prestige outer crimson-gold astrolabe ring
    const prestigeRing = new THREE.Mesh(
      new THREE.TorusGeometry(0.68 * scale, 0.024 * scale, 6, 28),
      new THREE.MeshBasicMaterial({ color: 0xffe07c, transparent: true, opacity: 0.78 })
    );
    halo.add(prestigeRing);
  }
  halo.traverse((c) => {
    c.userData.noFlash = true;
  });
  return halo;
}

function makeArticulatedWing(side, primaryHex, edgeHex, style = 'solar', ascended = false) {
  const pivot = new THREE.Group();
  const s = side; // -1 left, +1 right
  if (style === 'moth') {
    // Petalia Eclipse Nocturnal Butterfly/Moth Wings (upper + lower ornate lobes with golden veins!)
    const upperParts = [
      { g: PRIM.box(), c: primaryHex, p: [s * 0.42, 0.24, -0.06], r: [0.12, -s * 0.22, s * 0.34], s: [0.76, 0.42, 0.05] },
      { g: PRIM.box(), c: edgeHex, p: [s * 0.72, 0.36, -0.08], r: [0.14, -s * 0.24, s * 0.44], s: [0.28, 0.22, 0.06] },
      { g: PRIM.octa(), c: 0xffe485, p: [s * 0.46, 0.26, -0.03], s: [0.14, 0.14, 0.06] },
      // Lower tail lobe
      { g: PRIM.box(), c: 0x3b124d, p: [s * 0.30, -0.14, -0.05], r: [-0.08, -s * 0.18, -s * 0.28], s: [0.46, 0.32, 0.05] },
      { g: PRIM.cone(4), c: edgeHex, p: [s * 0.44, -0.32, -0.06], r: [0, 0, s * 2.5], s: [0.12, 0.28, 0.05] },
    ];
    if (ascended) {
      upperParts.push(
        { g: PRIM.box(), c: 0xffe07c, p: [s * 0.60, 0.14, -0.09], r: [0.1, -s * 0.2, s * 0.18], s: [0.64, 0.16, 0.045] },
        { g: PRIM.octa(), c: 0xff8fab, p: [s * 0.86, 0.42, -0.09], s: [0.15, 0.15, 0.06] }
      );
    }
    pivot.add(buildMergedParts(upperParts, 0.028, false, edgeHex, 0.26));
  } else {
    // Aurelius / Nyxario Fractured Solar or Crimson Seraphic Eclipse Wings!
    const parts = [
      // Wing shoulder clasp
      { g: PRIM.octa(), c: edgeHex, p: [s * 0.12, 0.08, 0], s: [0.18, 0.20, 0.14] },
      // Primary sweeping upper pinion blade
      { g: PRIM.box(), c: primaryHex, p: [s * 0.56, 0.36, -0.08], r: [0.1, -s * 0.18, s * 0.48], s: [0.88, 0.22, 0.065] },
      { g: PRIM.cone(4), c: edgeHex, p: [s * 1.02, 0.60, -0.10], r: [0, 0, -s * 1.08], s: [0.16, 0.46, 0.06] },
      // Mid fracture feather blade
      { g: PRIM.box(), c: edgeHex, p: [s * 0.52, 0.08, -0.07], r: [0.06, -s * 0.15, s * 0.14], s: [0.74, 0.16, 0.055] },
      { g: PRIM.cone(4), c: primaryHex, p: [s * 0.90, 0.14, -0.09], r: [0, 0, -s * 1.42], s: [0.13, 0.34, 0.05] },
      // Lower trailing blade
      { g: PRIM.box(), c: primaryHex, p: [s * 0.38, -0.18, -0.06], r: [0.04, -s * 0.12, -s * 0.22], s: [0.54, 0.13, 0.05] },
    ];
    if (style === 'crimson') {
      parts.push(
        { g: PRIM.octa(), c: 0xffe485, p: [s * 0.64, 0.34, -0.03], s: [0.12, 0.12, 0.08] },
        { g: PRIM.cone(4), c: 0xff2e58, p: [s * 0.72, -0.28, -0.08], r: [0, 0, -s * 1.85], s: [0.11, 0.30, 0.05] }
      );
    }
    pivot.add(buildMergedParts(parts, 0.028, false, primaryHex, 0.32));
  }
  pivot.traverse((c) => {
    c.userData.noFlash = true;
  });
  return pivot;
}

function makeOrbitCrystals(count, radius, colorA, colorB, yPos = 1.65) {
  const grp = new THREE.Group();
  grp.position.y = yPos;
  const geo = new THREE.OctahedronGeometry(0.11, 0);
  const matA = new THREE.MeshBasicMaterial({ color: colorA });
  const matB = new THREE.MeshBasicMaterial({ color: colorB });
  for (let i = 0; i < count; i++) {
    const a = (i / count) * Math.PI * 2;
    const m = addOutline(new THREE.Mesh(geo, i % 2 === 0 ? matA : matB), 0.022, INK_HEX);
    m.position.set(Math.cos(a) * radius, Math.sin(i * 1.4) * 0.12, Math.sin(a) * radius);
    m.userData.noFlash = true;
    grp.add(m);
  }
  return grp;
}

/**
 * Builds a bespoke Season I ("Eclipse del Olimpo") 3D God Model for `skinId`.
 * Returns null if `skinId` is unknown so caller can fall back cleanly to default god model.
 */
export function createSkinGodModel(godId, ascended = false, skinId = null) {
  const skin = skinId ? SKINS_DATA[skinId] : null;
  if (!skin || skin.godId !== godId) return null;

  const root = new THREE.Group();
  const isCrimson = skinId === 'aurelius_eclipse_astral';
  const accentCss = skin.themeColors?.accent || '#ffcf54';
  const secondaryCss = skin.themeColors?.secondary || '#c084fc';

  // 1) Foot sticker ring + glowing Eclipse Rune Aura Ring
  const footMat = new THREE.MeshBasicMaterial({
    map: getFootRingTexture(ascended ? accentCss : secondaryCss, '#120d1f'),
    transparent: true,
    opacity: 0.95,
    depthWrite: false,
  });
  const shadowBlob = new THREE.Mesh(
    cachedGeometry('god_foot_disc', () => new THREE.PlaneGeometry(1.52, 1.52)),
    footMat
  );
  shadowBlob.rotation.x = -Math.PI / 2;
  shadowBlob.position.y = 0.035;
  shadowBlob.userData.noFlash = true;
  root.add(shadowBlob);

  const auraMat = new THREE.MeshBasicMaterial({
    map: getRuneRingTexture(ascended ? accentCss : secondaryCss),
    transparent: true,
    opacity: 0.94,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
  const auraRing = new THREE.Mesh(
    cachedGeometry('god_aura_plane', () => new THREE.PlaneGeometry(2.32, 2.32)),
    auraMat
  );
  auraRing.rotation.x = -Math.PI / 2;
  auraRing.position.y = 0.055;
  auraRing.userData.noFlash = true;
  root.add(auraRing);

  const bodyGroup = new THREE.Group();
  root.add(bodyGroup);

  // Shared boot-leg builder tailored per skin
  const bootMain = isCrimson ? 0x2a101d : 0x18172b;
  const bootTrim = skin.palette?.trim || 0xf5c451;
  const buildLeg = (side) => {
    const legPivot = new THREE.Group();
    legPivot.position.set(side * 0.24, 0.42, 0);
    const parts = [
      { g: PRIM.box(), c: bootMain, p: [0, -0.14, 0], s: [0.22, 0.28, 0.24] },
      { g: PRIM.box(), c: ascended ? bootTrim : 0x292544, p: [0, -0.32, 0.05], s: [0.25, 0.16, 0.34] },
      { g: PRIM.box(), c: bootTrim, p: [0, -0.22, 0.02], s: [0.26, 0.06, 0.28] },
    ];
    legPivot.add(buildMergedParts(parts, 0.034, true));
    return legPivot;
  };
  const leftLeg = buildLeg(-1);
  const rightLeg = buildLeg(1);
  bodyGroup.add(leftLeg, rightLeg);

  let ascendedHalo = null;
  let runeOrbGroup = null;
  let runeOrbGroup2 = null;
  let dualFuryAura = null;
  let fairyWingL = null;
  let fairyWingR = null;

  // ==================== AURELIUS ECLIPSE SOLAR (BP LV.1) & ECLIPSE CARMESÍ PRESTIGIO (BP LV.30) ====================
  if (godId === 'aurelius') {
    const p = skin.palette;
    const armorParts = [
      // Sculpted heroic breastplate + layered obsidian/porcelain abdomen
      { g: PRIM.box(), c: p.armor, p: [0, 0.86, 0], s: [0.84, 0.72, 0.56] },
      { g: PRIM.box(), c: p.armorDark, p: [0, 0.60, 0], s: [0.76, 0.24, 0.52] },
      // Gilded eclipse belt + royal front tasset banner
      { g: PRIM.box(), c: p.trim, p: [0, 0.56, 0.02], s: [0.88, 0.12, 0.60] },
      { g: PRIM.box(), c: p.cape, p: [0, 0.36, 0.27], s: [0.30, 0.34, 0.07] },
      { g: PRIM.box(), c: p.trim, p: [0, 0.34, 0.29], s: [0.16, 0.26, 0.04] },
      // Chest Eclipse Crest (golden diamond housing an eclipsed dark-sun core)
      { g: PRIM.octa(), c: p.trim, p: [0, 0.90, 0.30], s: [0.26, 0.30, 0.12] },
      { g: PRIM.octa(), c: p.armorDark, p: [0, 0.90, 0.35], s: [0.14, 0.16, 0.08] },
      // High armored collar gorget
      { g: PRIM.box(), c: p.trim, p: [0, 1.24, -0.02], s: [0.68, 0.12, 0.56] },
      // Sculpted multi-tiered pauldrons with eclipse spikes
      { g: PRIM.box(), c: p.armor, p: [-0.56, 1.10, 0], r: [0, 0, 0.22], s: [0.36, 0.28, 0.44] },
      { g: PRIM.box(), c: p.trim, p: [-0.60, 1.20, 0], r: [0, 0, 0.26], s: [0.40, 0.10, 0.48] },
      { g: PRIM.cone(4), c: p.trim, p: [-0.70, 1.32, 0], r: [0, 0, 0.45], s: [0.12, 0.26, 0.12] },
      { g: PRIM.box(), c: p.armor, p: [0.56, 1.10, 0], r: [0, 0, -0.22], s: [0.36, 0.28, 0.44] },
      { g: PRIM.box(), c: p.trim, p: [0.60, 1.20, 0], r: [0, 0, -0.26], s: [0.40, 0.10, 0.48] },
      { g: PRIM.cone(4), c: p.trim, p: [0.70, 1.32, 0], r: [0, 0, -0.45], s: [0.12, 0.26, 0.12] },
      // Gauntlets & arms
      { g: PRIM.box(), c: p.armorDark, p: [-0.54, 0.78, 0.06], s: [0.22, 0.34, 0.24] },
      { g: PRIM.box(), c: p.trim, p: [-0.54, 0.66, 0.08], s: [0.25, 0.12, 0.26] },
      { g: PRIM.box(), c: p.armorDark, p: [0.54, 0.78, 0.06], s: [0.22, 0.34, 0.24] },
      { g: PRIM.box(), c: p.trim, p: [0.54, 0.66, 0.08], s: [0.25, 0.12, 0.26] },
      // Flowing Royal Astral Mantle (two-layer cape with golden trim!)
      { g: PRIM.box(), c: p.cape, p: [0, 0.74, -0.34], r: [0.18, 0, 0], s: [0.88, 0.94, 0.09] },
      { g: PRIM.box(), c: p.capeInner, p: [0, 0.72, -0.31], r: [0.18, 0, 0], s: [0.72, 0.84, 0.05] },
      { g: PRIM.box(), c: p.trim, p: [0, 0.30, -0.42], r: [0.18, 0, 0], s: [0.90, 0.09, 0.10] },
      // Iconic Chibi-Heroic Eclipse Helm (sleek dark faceplate + crowned crest)
      { g: PRIM.box(), c: p.armor, p: [0, 1.56, 0], s: [0.68, 0.62, 0.64] },
      { g: PRIM.box(), c: 0x100c1c, p: [0, 1.54, 0.26], s: [0.52, 0.24, 0.16] },
      // Crown of the Eclipse (3-pronged solar crown + side wing-crests!)
      { g: PRIM.box(), c: p.trim, p: [0, 1.88, 0.08], s: [0.72, 0.11, 0.56] },
      { g: PRIM.cone(4), c: p.trim, p: [0, 2.12, 0.12], s: [0.18, 0.38, 0.16] },
      { g: PRIM.cone(4), c: p.haloInner, p: [-0.26, 2.04, 0.12], r: [0, 0, 0.34], s: [0.13, 0.28, 0.13] },
      { g: PRIM.cone(4), c: p.haloInner, p: [0.26, 2.04, 0.12], r: [0, 0, -0.34], s: [0.13, 0.28, 0.13] },
      // Sweeping side helm plume-fins
      { g: PRIM.box(), c: p.trim, p: [-0.38, 1.66, -0.06], r: [-0.24, 0, 0.25], s: [0.08, 0.32, 0.34] },
      { g: PRIM.box(), c: p.trim, p: [0.38, 1.66, -0.06], r: [-0.24, 0, -0.25], s: [0.08, 0.32, 0.34] },
    ];
    bodyGroup.add(buildMergedParts(armorParts, 0.044, true, p.trimEmissive, ascended ? 0.16 : 0.08));

    // Glowing Eclipse Visor Eyes
    const eyeMat = new THREE.MeshBasicMaterial({ color: p.visor });
    const eyeGeo = new THREE.BoxGeometry(0.14, 0.08, 0.05);
    const eyeL = new THREE.Mesh(eyeGeo, eyeMat);
    eyeL.position.set(-0.14, 1.54, 0.34);
    const eyeR = new THREE.Mesh(eyeGeo, eyeMat);
    eyeR.position.set(0.14, 1.54, 0.34);
    eyeL.userData.noFlash = true;
    eyeR.userData.noFlash = true;
    bodyGroup.add(eyeL, eyeR);

    // Floating Rotating Eclipse Halo behind head (upgraded to Double Halo when Ascended!)
    ascendedHalo = makeSolarEclipseHalo(p.halo, p.haloInner, p.armorDark, isCrimson, ascended);
    ascendedHalo.position.set(0, 1.72, -0.44);
    bodyGroup.add(ascendedHalo);

    // Orbiting Eclipse Star-Shards (2 in Base, 4 in Ascended!)
    runeOrbGroup = makeOrbitCrystals(ascended ? 4 : 2, ascended ? 0.96 : 0.78, p.halo, p.haloInner, 1.55);
    bodyGroup.add(runeOrbGroup);

    // Articulated Solar / Crimson Eclipse Wings when Ascended!
    if (ascended) {
      fairyWingL = makeArticulatedWing(-1, p.wing, p.wingEdge, isCrimson ? 'crimson' : 'solar', true);
      fairyWingL.position.set(-0.26, 1.12, -0.34);
      fairyWingR = makeArticulatedWing(1, p.wing, p.wingEdge, isCrimson ? 'crimson' : 'solar', true);
      fairyWingR.position.set(0.26, 1.12, -0.34);
      bodyGroup.add(fairyWingL, fairyWingR);
    }

    // Bespoke Dual Fury Aura (Eclipse Violet-Gold or Crimson-Gold!)
    dualFuryAura = new THREE.Group();
    dualFuryAura.visible = false;
    const fRing = new THREE.Mesh(
      new THREE.TorusGeometry(1.06, 0.06, 8, 28),
      new THREE.MeshBasicMaterial({ color: skin.vfx.primaryHex, transparent: true, opacity: 0.85 })
    );
    fRing.rotation.x = Math.PI / 2;
    fRing.position.y = 0.24;
    const fRing2 = new THREE.Mesh(
      new THREE.TorusGeometry(0.84, 0.045, 6, 24),
      new THREE.MeshBasicMaterial({ color: skin.vfx.secondaryHex, transparent: true, opacity: 0.78 })
    );
    fRing2.rotation.x = Math.PI / 2;
    fRing2.position.y = 0.96;
    dualFuryAura.add(fRing, fRing2);
    dualFuryAura.traverse((c) => { c.userData.noFlash = true; });
    bodyGroup.add(dualFuryAura);
  }

  // ==================== SELENEIRA · ORÁCULO DE LA LUNA NEGRA ====================
  else if (godId === 'seleneira') {
    const p = skin.palette;
    const parts = [
      // Flowing layered midnight-indigo & gold starlit gown
      { g: PRIM.cyl(8), c: p.robe, p: [0, 0.56, 0], s: [0.58, 0.72, 0.56] },
      { g: PRIM.cyl(8), c: p.trim, p: [0, 0.24, 0], s: [0.62, 0.08, 0.60] },
      { g: PRIM.box(), c: p.robeInner, p: [0, 0.96, 0], s: [0.64, 0.48, 0.46] },
      { g: PRIM.octa(), c: p.trim, p: [0, 0.98, 0.26], s: [0.20, 0.24, 0.10] },
      // Celestial draped sleeves & gilded shoulder arcs
      { g: PRIM.box(), c: p.robe, p: [-0.46, 0.92, 0.02], r: [0, 0, 0.24], s: [0.26, 0.42, 0.28] },
      { g: PRIM.box(), c: p.robe, p: [0.46, 0.92, 0.02], r: [0, 0, -0.24], s: [0.26, 0.42, 0.28] },
      { g: PRIM.box(), c: p.trim, p: [-0.48, 1.12, 0], r: [0, 0, 0.3], s: [0.30, 0.08, 0.32] },
      { g: PRIM.box(), c: p.trim, p: [0.48, 1.12, 0], r: [0, 0, -0.3], s: [0.30, 0.08, 0.32] },
      // Starlight cape
      { g: PRIM.box(), c: p.moon, p: [0, 0.74, -0.32], r: [0.16, 0, 0], s: [0.74, 0.88, 0.08] },
      // Head & Hooded Black-Moon Diadem
      { g: PRIM.box(), c: 0x16122c, p: [0, 1.50, 0], s: [0.64, 0.58, 0.60] },
      { g: PRIM.box(), c: p.robe, p: [0, 1.62, -0.06], s: [0.72, 0.44, 0.58] },
      { g: PRIM.box(), c: p.trim, p: [0, 1.84, 0.14], s: [0.64, 0.09, 0.22] },
      // Crescent Moon Crown atop brow
      { g: PRIM.cone(4), c: p.moonRim, p: [-0.18, 2.02, 0.16], r: [0, 0, 0.45], s: [0.11, 0.30, 0.10] },
      { g: PRIM.cone(4), c: p.moonRim, p: [0.18, 2.02, 0.16], r: [0, 0, -0.45], s: [0.11, 0.30, 0.10] },
      { g: PRIM.octa(), c: 0x818cf8, p: [0, 2.02, 0.16], s: [0.15, 0.18, 0.12] },
    ];
    if (ascended) {
      parts.push(
        { g: PRIM.cone(4), c: 0xffe485, p: [0, 2.24, 0.14], s: [0.14, 0.34, 0.12] },
        { g: PRIM.box(), c: p.trim, p: [0, 0.54, 0.30], s: [0.22, 0.42, 0.06] }
      );
    }
    bodyGroup.add(buildMergedParts(parts, 0.042, true, p.trimEmissive, ascended ? 0.18 : 0.08));

    const eyeMat = new THREE.MeshBasicMaterial({ color: p.eyes });
    const eL = new THREE.Mesh(new THREE.BoxGeometry(0.13, 0.08, 0.05), eyeMat);
    eL.position.set(-0.14, 1.48, 0.31);
    const eR = new THREE.Mesh(new THREE.BoxGeometry(0.13, 0.08, 0.05), eyeMat);
    eR.position.set(0.14, 1.48, 0.31);
    bodyGroup.add(eL, eR);

    ascendedHalo = makeSolarEclipseHalo(p.halo, 0x818cf8, p.moon, false, ascended);
    ascendedHalo.position.set(0, 1.66, -0.42);
    bodyGroup.add(ascendedHalo);

    runeOrbGroup = makeOrbitCrystals(ascended ? 5 : 3, ascended ? 0.92 : 0.76, 0xffe07c, 0x818cf8, 1.52);
    bodyGroup.add(runeOrbGroup);
  }

  // ==================== NYXARIO · SOBERANO DEL ECLIPSE UMBRÍO ====================
  else if (godId === 'nyxario') {
    const p = skin.palette;
    const parts = [
      // Sleek obsidian eclipse assassin vest & golden trim sash
      { g: PRIM.box(), c: p.cloak, p: [0, 0.84, 0], s: [0.74, 0.68, 0.48] },
      { g: PRIM.box(), c: p.trim, p: [0, 0.58, 0.02], s: [0.78, 0.10, 0.52] },
      // Iconic sweeping Golden Eclipse Scarf wrapping collar & trailing behind!
      { g: PRIM.box(), c: p.scarf, p: [0, 1.22, 0.02], s: [0.76, 0.16, 0.56] },
      { g: PRIM.box(), c: p.scarf, p: [0.24, 0.94, -0.34], r: [0.34, 0.12, -0.14], s: [0.22, 0.66, 0.07] },
      { g: PRIM.box(), c: p.aura, p: [-0.20, 0.88, -0.36], r: [0.38, -0.1, 0.14], s: [0.18, 0.58, 0.06] },
      // Jagged obsidian-gold assassin pauldrons
      { g: PRIM.cone(4), c: p.trim, p: [-0.54, 1.14, 0], r: [0, 0, 0.7], s: [0.22, 0.36, 0.24] },
      { g: PRIM.cone(4), c: p.trim, p: [0.54, 1.14, 0], r: [0, 0, -0.7], s: [0.22, 0.36, 0.24] },
      // Arms
      { g: PRIM.box(), c: p.cloak, p: [-0.48, 0.78, 0.05], s: [0.20, 0.34, 0.22] },
      { g: PRIM.box(), c: p.cloak, p: [0.48, 0.78, 0.05], s: [0.20, 0.34, 0.22] },
      // Hooded Eclipse Mask Head
      { g: PRIM.box(), c: p.mask, p: [0, 1.54, 0], s: [0.64, 0.58, 0.60] },
      { g: PRIM.box(), c: 0x0d0917, p: [0, 1.52, 0.26], s: [0.50, 0.24, 0.14] },
      // Twin Golden Crescent Horns
      { g: PRIM.cone(4), c: p.trim, p: [-0.28, 1.94, 0.06], r: [-0.15, 0, 0.42], s: [0.12, 0.38, 0.12] },
      { g: PRIM.cone(4), c: p.trim, p: [0.28, 1.94, 0.06], r: [-0.15, 0, -0.42], s: [0.12, 0.38, 0.12] },
    ];
    bodyGroup.add(buildMergedParts(parts, 0.042, true, p.aura, ascended ? 0.18 : 0.09));

    const eyeMat = new THREE.MeshBasicMaterial({ color: p.eyes });
    const eL = new THREE.Mesh(new THREE.BoxGeometry(0.15, 0.07, 0.05), eyeMat);
    eL.position.set(-0.14, 1.52, 0.34);
    eL.rotation.z = -0.18;
    const eR = new THREE.Mesh(new THREE.BoxGeometry(0.15, 0.07, 0.05), eyeMat);
    eR.position.set(0.14, 1.52, 0.34);
    eR.rotation.z = 0.18;
    bodyGroup.add(eL, eR);

    ascendedHalo = makeSolarEclipseHalo(p.trim, p.aura, 0x110a1e, false, ascended);
    ascendedHalo.position.set(0, 1.66, -0.42);
    bodyGroup.add(ascendedHalo);

    if (ascended) {
      fairyWingL = makeArticulatedWing(-1, 0x261240, p.trim, 'solar', true);
      fairyWingL.position.set(-0.22, 1.08, -0.32);
      fairyWingR = makeArticulatedWing(1, 0x261240, p.trim, 'solar', true);
      fairyWingR.position.set(0.22, 1.08, -0.32);
      bodyGroup.add(fairyWingL, fairyWingR);
    }
  }

  // ==================== VULKANOX · TITÁN DE LA CORONA SOLAR ====================
  else if (godId === 'vulkanox') {
    const p = skin.palette;
    const parts = [
      // Massive obsidian-basalt titan chest + glowing Eclipse Furnace core
      { g: PRIM.box(), c: p.body, p: [0, 0.88, 0], s: [0.96, 0.78, 0.64] },
      { g: PRIM.octa(), c: p.lava, p: [0, 0.90, 0.34], s: [0.28, 0.32, 0.14] },
      { g: PRIM.octa(), c: p.lavaSecondary, p: [0, 0.90, 0.39], s: [0.15, 0.18, 0.08] },
      { g: PRIM.box(), c: p.trim, p: [0, 0.56, 0.02], s: [1.00, 0.13, 0.68] },
      // Towering volcanic eclipse shoulder vents with molten gold plumes
      { g: PRIM.box(), c: p.plates, p: [-0.66, 1.18, 0], r: [0, 0, 0.16], s: [0.42, 0.38, 0.48] },
      { g: PRIM.cone(5), c: p.lava, p: [-0.68, 1.48, 0], s: [0.22, 0.32, 0.22] },
      { g: PRIM.box(), c: p.plates, p: [0.66, 1.18, 0], r: [0, 0, -0.16], s: [0.42, 0.38, 0.48] },
      { g: PRIM.cone(5), c: p.lava, p: [0.68, 1.48, 0], s: [0.22, 0.32, 0.22] },
      // Heavy gauntlets
      { g: PRIM.box(), c: p.body, p: [-0.64, 0.76, 0.06], s: [0.28, 0.36, 0.28] },
      { g: PRIM.box(), c: p.trim, p: [-0.64, 0.64, 0.08], s: [0.31, 0.12, 0.31] },
      { g: PRIM.box(), c: p.body, p: [0.64, 0.76, 0.06], s: [0.28, 0.36, 0.28] },
      { g: PRIM.box(), c: p.trim, p: [0.64, 0.64, 0.08], s: [0.31, 0.12, 0.31] },
      // Horned Solar-Corona Titan Helm
      { g: PRIM.box(), c: p.plates, p: [0, 1.56, 0], s: [0.72, 0.60, 0.64] },
      { g: PRIM.box(), c: 0x100a14, p: [0, 1.54, 0.28], s: [0.54, 0.22, 0.14] },
      { g: PRIM.cone(4), c: p.trim, p: [-0.34, 1.94, 0.06], r: [0, 0, 0.55], s: [0.16, 0.42, 0.16] },
      { g: PRIM.cone(4), c: p.trim, p: [0.34, 1.94, 0.06], r: [0, 0, -0.55], s: [0.16, 0.42, 0.16] },
      { g: PRIM.cone(4), c: p.lavaSecondary, p: [0, 2.02, 0.08], s: [0.16, 0.34, 0.16] },
    ];
    bodyGroup.add(buildMergedParts(parts, 0.046, true, p.lava, ascended ? 0.20 : 0.10));

    const eyeMat = new THREE.MeshBasicMaterial({ color: p.eyes });
    const eL = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.08, 0.05), eyeMat);
    eL.position.set(-0.15, 1.54, 0.36);
    const eR = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.08, 0.05), eyeMat);
    eR.position.set(0.15, 1.54, 0.36);
    bodyGroup.add(eL, eR);

    ascendedHalo = makeSolarEclipseHalo(p.lava, p.lavaSecondary, 0x180b1c, false, ascended);
    ascendedHalo.position.set(0, 1.72, -0.46);
    bodyGroup.add(ascendedHalo);

    runeOrbGroup = makeOrbitCrystals(ascended ? 4 : 2, 1.02, p.lava, p.lavaSecondary, 1.38);
    bodyGroup.add(runeOrbGroup);
  }

  // ==================== PETALIA · DAMA DE LA FLOR NOCTURNA ====================
  else if (godId === 'petalia') {
    const p = skin.palette;
    const parts = [
      // Layered midnight-violet & magenta petal skirt edged with lunar gold
      { g: PRIM.cyl(8), c: p.gown, p: [0, 0.54, 0], s: [0.62, 0.62, 0.60] },
      { g: PRIM.cyl(8), c: p.gownAccent, p: [0, 0.34, 0], s: [0.68, 0.22, 0.66] },
      { g: PRIM.cyl(8), c: p.trim, p: [0, 0.24, 0], s: [0.70, 0.06, 0.68] },
      // Bodice with golden moon blossom brooch
      { g: PRIM.box(), c: p.gown, p: [0, 0.96, 0], s: [0.58, 0.44, 0.44] },
      { g: PRIM.octa(), c: p.trim, p: [0, 0.98, 0.24], s: [0.18, 0.20, 0.08] },
      // Dainty arms with golden cuffs
      { g: PRIM.box(), c: 0xfbe0d4, p: [-0.40, 0.88, 0.06], s: [0.16, 0.30, 0.16] },
      { g: PRIM.box(), c: p.trim, p: [-0.40, 0.76, 0.06], s: [0.19, 0.08, 0.19] },
      { g: PRIM.box(), c: 0xfbe0d4, p: [0.40, 0.88, 0.06], s: [0.16, 0.30, 0.16] },
      { g: PRIM.box(), c: p.trim, p: [0.40, 0.76, 0.06], s: [0.19, 0.08, 0.19] },
      // Head, twilight hair silhouette & Golden Lunar Blossom Tiara
      { g: PRIM.box(), c: 0xfde4d8, p: [0, 1.46, 0.04], s: [0.58, 0.54, 0.54] },
      { g: PRIM.box(), c: p.hair, p: [0, 1.58, -0.06], s: [0.68, 0.48, 0.56] },
      { g: PRIM.box(), c: p.hair, p: [-0.32, 1.24, -0.10], s: [0.16, 0.46, 0.24] },
      { g: PRIM.box(), c: p.hair, p: [0.32, 1.24, -0.10], s: [0.16, 0.46, 0.24] },
      // Golden moon-blossom crown
      { g: PRIM.box(), c: p.trim, p: [0, 1.82, 0.14], s: [0.58, 0.08, 0.18] },
      { g: PRIM.octa(), c: p.blossom, p: [0, 1.94, 0.16], s: [0.18, 0.18, 0.12] },
      { g: PRIM.cone(4), c: p.trim, p: [-0.22, 1.96, 0.14], r: [0, 0, 0.35], s: [0.10, 0.24, 0.10] },
      { g: PRIM.cone(4), c: p.trim, p: [0.22, 1.96, 0.14], r: [0, 0, -0.35], s: [0.10, 0.24, 0.10] },
    ];
    bodyGroup.add(buildMergedParts(parts, 0.038, true, p.blossom, ascended ? 0.16 : 0.08));

    // Expressive glowing twilight eyes
    const eyeMat = new THREE.MeshBasicMaterial({ color: 0xffe485 });
    const eL = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.11, 0.04), eyeMat);
    eL.position.set(-0.13, 1.44, 0.32);
    const eR = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.11, 0.04), eyeMat);
    eR.position.set(0.13, 1.44, 0.32);
    bodyGroup.add(eL, eR);

    // Articulated Nocturnal Eclipse Butterfly Wings (always active, grander in Ascended!)
    fairyWingL = makeArticulatedWing(-1, p.wings, p.wingsGold, 'moth', ascended);
    fairyWingL.position.set(-0.20, 1.06, -0.26);
    fairyWingR = makeArticulatedWing(1, p.wings, p.wingsGold, 'moth', ascended);
    fairyWingR.position.set(0.20, 1.06, -0.26);
    bodyGroup.add(fairyWingL, fairyWingR);

    ascendedHalo = makeSolarEclipseHalo(p.trim, p.blossom, 0x240c30, false, ascended);
    ascendedHalo.position.set(0, 1.66, -0.38);
    bodyGroup.add(ascendedHalo);

    runeOrbGroup = makeOrbitCrystals(ascended ? 5 : 3, 0.86, p.trim, p.blossom, 1.50);
    bodyGroup.add(runeOrbGroup);
  }

  // Shared Status Paralysis Icon (matches models.js interface)
  const paralysisIcon = new THREE.Group();
  paralysisIcon.position.set(0, 2.55, 0);
  paralysisIcon.visible = false;
  const boltParts = [
    { g: PRIM.box(), c: 0xff66c4, p: [0.06, 0.18, 0], r: [0, 0, -0.42], s: [0.14, 0.36, 0.10] },
    { g: PRIM.box(), c: 0xffe45e, p: [0.0, 0.0, 0], r: [0, 0, 0.36], s: [0.26, 0.13, 0.10] },
    { g: PRIM.box(), c: 0xd07cff, p: [-0.06, -0.18, 0], r: [0, 0, -0.42], s: [0.14, 0.36, 0.10] },
  ];
  const boltMesh = buildMergedParts(boltParts, 0.022, false, 0xff66c4, 0.65);
  boltMesh.userData.noFlash = true;
  paralysisIcon.add(boltMesh);
  root.add(paralysisIcon);

  // Weapon Pivots (exact coordinates matching models.js)
  const weaponPivot = new THREE.Group();
  if (godId === 'petalia') {
    weaponPivot.position.set(0.49, 0.84, 0.16);
  } else {
    weaponPivot.position.set(0.56, 0.74, 0.15);
  }
  bodyGroup.add(weaponPivot);

  const offhandWeaponPivot = new THREE.Group();
  offhandWeaponPivot.position.set(-0.56, 0.74, 0.15);
  offhandWeaponPivot.visible = false;
  bodyGroup.add(offhandWeaponPivot);

  root.userData.skinId = skinId;
  root.userData.ascendedVisual = Boolean(ascended);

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
    skinId,
  };
}

/**
 * Builds a bespoke 3D Weapon Skin mesh for Season I Eclipse Weapons.
 * Returns null if `weaponSkinId` is not recognized.
 */
export function createSkinWeaponMesh(weaponSkinId, isEvolved = false) {
  if (!weaponSkinId) return null;
  const g = new THREE.Group();
  const sc = isEvolved ? 1.12 : 1.0;

  if (weaponSkinId === 'wskin_aurelius_eclipse_solar' || weaponSkinId === 'wskin_aurelius_eclipse_astral') {
    const isCrimson = weaponSkinId === 'wskin_aurelius_eclipse_astral';
    const bodyCol = isCrimson ? 0xf2e9dc : 0x1d1c36;
    const coreCol = isCrimson ? 0xff3b68 : 0xb76eff;
    const goldCol = 0xffcf54;
    const parts = [
      // Hilt & Eclipse Crossguard
      { g: PRIM.box(), c: 0x191224, p: [0, 0, -0.05], s: [0.16, 0.18, 0.42] },
      { g: PRIM.octa(), c: goldCol, p: [0, 0, -0.28], s: [0.22, 0.22, 0.22] },
      { g: PRIM.box(), c: goldCol, p: [0, 0, 0.20], s: [0.68, 0.16, 0.18] },
      { g: PRIM.cone(4), c: coreCol, p: [-0.36, 0, 0.26], r: [0, 0, 1.3], s: [0.12, 0.26, 0.12] },
      { g: PRIM.cone(4), c: coreCol, p: [0.36, 0, 0.26], r: [0, 0, -1.3], s: [0.12, 0.26, 0.12] },
      // Broad Sword-Blaster Eclipse Blade with luminous core channel
      { g: PRIM.box(), c: bodyCol, p: [0, 0, 0.78], s: [0.30, 0.16, 1.08] },
      { g: PRIM.box(), c: coreCol, p: [0, 0.02, 0.78], s: [0.14, 0.20, 0.94] },
      { g: PRIM.cone(4), c: goldCol, p: [0, 0, 1.50], r: [Math.PI / 2, Math.PI / 4, 0], s: [0.30, 0.44, 0.20] },
    ];
    const m = buildMergedParts(parts, 0.038, true, coreCol, 0.24);
    m.scale.setScalar(sc);
    g.add(m);
    return g;
  }

  if (weaponSkinId === 'wskin_seleneira_eclipse') {
    const parts = [
      { g: PRIM.cyl(8), c: 0x1a1b3a, p: [0, 0, 0.46], r: [Math.PI / 2, 0, 0], s: [0.11, 1.48, 0.11] },
      { g: PRIM.box(), c: 0xf5c451, p: [-0.24, 0, 1.18], r: [0, 0.45, 0], s: [0.34, 0.10, 0.12] },
      { g: PRIM.box(), c: 0xf5c451, p: [0.24, 0, 1.18], r: [0, -0.45, 0], s: [0.34, 0.10, 0.12] },
      { g: PRIM.octa(), c: 0x120d26, p: [0, 0, 1.32], s: [0.28, 0.28, 0.28] },
      { g: PRIM.octa(), c: 0xffe07c, p: [0, 0, 1.52], s: [0.16, 0.16, 0.20] },
    ];
    const m = buildMergedParts(parts, 0.036, true, 0x818cf8, 0.22);
    m.scale.setScalar(sc);
    g.add(m);
    return g;
  }

  if (weaponSkinId === 'wskin_nyxario_eclipse') {
    const parts = [
      { g: PRIM.box(), c: 0x1a122b, p: [0, 0, 0.06], s: [0.14, 0.14, 0.34] },
      { g: PRIM.box(), c: 0xf5c451, p: [0, 0, 0.24], s: [0.42, 0.10, 0.10] },
      { g: PRIM.cone(4), c: 0x221438, p: [0, 0, 0.72], r: [Math.PI / 2, Math.PI / 4, 0], s: [0.24, 0.88, 0.12] },
      { g: PRIM.box(), c: 0xffcf54, p: [0, 0, 0.64], s: [0.08, 0.14, 0.62] },
    ];
    const m = buildMergedParts(parts, 0.034, true, 0xd946ef, 0.24);
    m.scale.setScalar(sc);
    g.add(m);
    return g;
  }

  if (weaponSkinId === 'wskin_vulkanox_eclipse') {
    const parts = [
      { g: PRIM.cyl(8), c: 0x1d1424, p: [0, 0.04, 0.42], r: [Math.PI / 2, 0, 0], s: [0.34, 1.06, 0.34] },
      { g: PRIM.cyl(8), c: 0xffcf54, p: [0, 0.04, 0.86], r: [Math.PI / 2, 0, 0], s: [0.40, 0.18, 0.40] },
      { g: PRIM.octa(), c: 0xa855f7, p: [0, 0.26, 0.46], s: [0.22, 0.22, 0.26] },
      { g: PRIM.box(), c: 0xffa62b, p: [0, 0.04, 0.44], s: [0.44, 0.14, 0.48] },
    ];
    const m = buildMergedParts(parts, 0.040, true, 0xffa62b, 0.24);
    m.scale.setScalar(sc);
    g.add(m);
    return g;
  }

  if (weaponSkinId === 'wskin_petalia_eclipse') {
    const parts = [
      // Sweeping golden-lunar curved bow limbs
      { g: PRIM.box(), c: 0x2d123b, p: [0, 0, 0.12], s: [0.14, 0.26, 0.18] },
      { g: PRIM.box(), c: 0xf5c451, p: [0, 0.36, 0.22], r: [0.42, 0, 0], s: [0.11, 0.56, 0.14] },
      { g: PRIM.box(), c: 0xf5c451, p: [0, -0.36, 0.22], r: [-0.42, 0, 0], s: [0.11, 0.56, 0.14] },
      { g: PRIM.cone(4), c: 0xff5ca8, p: [0, 0.68, 0.06], r: [-0.5, 0, 0], s: [0.14, 0.28, 0.14] },
      { g: PRIM.cone(4), c: 0xff5ca8, p: [0, -0.68, 0.06], r: [Math.PI + 0.5, 0, 0], s: [0.14, 0.28, 0.14] },
      // Nocked luminescent Eclipse Arrow
      { g: PRIM.box(), c: 0xffe485, p: [0, 0, 0.46], s: [0.06, 0.06, 0.96] },
      { g: PRIM.cone(4), c: 0xff5ca8, p: [0, 0, 0.98], r: [Math.PI / 2, 0, 0], s: [0.15, 0.26, 0.15] },
    ];
    const m = buildMergedParts(parts, 0.032, true, 0xff5ca8, 0.24);
    m.scale.setScalar(sc);
    g.add(m);
    return g;
  }

  return null;
}
