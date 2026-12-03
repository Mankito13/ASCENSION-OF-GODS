// Procedural Stylized Cartoon / Mythic 3D Models (Toon Shading + Cel Outlines)

import * as THREE from 'three';
import { getToonGradientMap, getCrateTexture, getRuneRingTexture } from '../core/textures.js';
import { GODS_DATA } from '../data/gods.js';

const OUTLINE_MAT = new THREE.MeshBasicMaterial({
  color: 0x101322,
  side: THREE.BackSide,
});

const FLASH_MAT = new THREE.MeshBasicMaterial({
  color: 0xffffff,
});

export function createToonMat(color, emissive = 0x000000, emissiveIntensity = 0) {
  return new THREE.MeshToonMaterial({
    color,
    gradientMap: getToonGradientMap(),
    emissive,
    emissiveIntensity,
  });
}

/**
 * Adds a stylized cel-outline shell mesh as a child of `mesh`.
 */
export function addOutline(mesh, thickness = 1.07) {
  const outline = new THREE.Mesh(mesh.geometry, OUTLINE_MAT);
  outline.scale.setScalar(thickness);
  outline.userData.isOutline = true;
  mesh.add(outline);
  return mesh;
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

/**
 * Creates a distinct stylized 3D weapon mesh for holding in hand.
 */
export function createWeaponMesh(weaponId, colorHex = 0xffd15c) {
  const g = new THREE.Group();
  const matMain = createToonMat(colorHex, colorHex, 0.25);
  const matHandle = createToonMat(0x4a3423);
  const matGold = createToonMat(0xffd15c, 0xffae2b, 0.15);

  if (weaponId.includes('kronar') || weaponId.includes('halberd')) {
    // Basalt / Thunder Heavy Hammer
    const shaft = addOutline(new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.07, 1.35, 8), matHandle));
    shaft.rotation.x = Math.PI / 2;
    shaft.position.z = 0.35;
    const head = addOutline(new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.42, 0.42), matMain));
    head.position.z = 0.95;
    const trim = new THREE.Mesh(new THREE.BoxGeometry(0.6, 0.14, 0.46), matGold);
    trim.position.z = 0.95;
    g.add(shaft, head, trim);
  } else if (weaponId.includes('seleneira') || weaponId.includes('bow') || weaponId.includes('repeater')) {
    // Astral Bow
    const arc = addOutline(new THREE.Mesh(new THREE.TorusGeometry(0.55, 0.06, 8, 16, Math.PI), matMain));
    arc.rotation.z = -Math.PI / 2;
    arc.rotation.y = Math.PI / 2;
    arc.position.z = 0.35;
    const gem = new THREE.Mesh(new THREE.OctahedronGeometry(0.14, 0), matGold);
    gem.position.z = 0.88;
    g.add(arc, gem);
  } else if (weaponId.includes('vulkanox') || weaponId.includes('mortar') || weaponId.includes('nova')) {
    // Ember Mortar Cannon
    const barrel = addOutline(new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.28, 1.05, 10), matHandle));
    barrel.rotation.x = Math.PI / 2;
    barrel.position.z = 0.45;
    const muzzle = addOutline(new THREE.Mesh(new THREE.TorusGeometry(0.22, 0.06, 8, 12), matMain));
    muzzle.position.z = 0.96;
    g.add(barrel, muzzle);
  } else if (weaponId.includes('zephyrion') || weaponId.includes('scythe')) {
    // Twin Wind Daggers / Scythe Blade
    const blade = addOutline(new THREE.Mesh(new THREE.ConeGeometry(0.14, 0.95, 4), matMain));
    blade.rotation.x = Math.PI / 2;
    blade.position.z = 0.65;
    const hilt = addOutline(new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.08, 0.1), matGold));
    hilt.position.z = 0.2;
    g.add(blade, hilt);
  } else {
    // Mythic Staff / Spear / Orb Rod (Sylvana & pickup rods)
    const staff = addOutline(new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.06, 1.45, 8), matHandle));
    staff.rotation.x = Math.PI / 2;
    staff.position.z = 0.4;
    const orb = addOutline(new THREE.Mesh(new THREE.IcosahedronGeometry(0.22, 0), matMain));
    orb.position.z = 1.1;
    g.add(staff, orb);
  }

  return g;
}

/**
 * Builds a recognizable stylized 3D model for any of the 5 Playable Gods.
 * Returns { root, bodyGroup, weaponPivot, auraRing, shadowBlob } for procedural animation.
 */
export function createGodModel(godId) {
  const data = GODS_DATA[godId] || GODS_DATA.kronar;
  const root = new THREE.Group();

  // Soft ground shadow disc
  const shadowMat = new THREE.MeshBasicMaterial({
    color: 0x050812,
    transparent: true,
    opacity: 0.42,
    depthWrite: false,
  });
  const shadowBlob = new THREE.Mesh(new THREE.CircleGeometry(0.72, 20), shadowMat);
  shadowBlob.rotation.x = -Math.PI / 2;
  shadowBlob.position.y = 0.04;
  shadowBlob.userData.noFlash = true;
  root.add(shadowBlob);

  // Glowing Ability-Ready Aura Ring at feet
  const auraMat = new THREE.MeshBasicMaterial({
    map: getRuneRingTexture(data.accentColor),
    transparent: true,
    opacity: 0.85,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
  const auraRing = new THREE.Mesh(new THREE.PlaneGeometry(2.15, 2.15), auraMat);
  auraRing.rotation.x = -Math.PI / 2;
  auraRing.position.y = 0.07;
  auraRing.userData.noFlash = true;
  root.add(auraRing);

  const bodyGroup = new THREE.Group();
  root.add(bodyGroup);

  const primaryMat = createToonMat(data.primaryHex);
  const secondaryMat = createToonMat(data.secondaryHex);
  const trimMat = createToonMat(data.trimHex, data.trimHex, 0.22);
  const skinMat = createToonMat(0xf5d0b5);
  const eyeMat = new THREE.MeshBasicMaterial({ color: 0xffffff });

  // Legs
  const legGeo = new THREE.CapsuleGeometry(0.14, 0.28, 4, 8);
  const leftLeg = addOutline(new THREE.Mesh(legGeo, secondaryMat));
  leftLeg.position.set(-0.2, 0.28, 0);
  const rightLeg = addOutline(new THREE.Mesh(legGeo, secondaryMat));
  rightLeg.position.set(0.2, 0.28, 0);
  bodyGroup.add(leftLeg, rightLeg);

  // Distinct God silhouettes!
  if (godId === 'kronar') {
    // Broad stone vanguard with huge basalt pauldrons & horned helm
    const torso = addOutline(new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.85, 0.65), secondaryMat));
    torso.position.y = 0.92;
    const chestPlate = addOutline(new THREE.Mesh(new THREE.BoxGeometry(0.76, 0.55, 0.72), primaryMat));
    chestPlate.position.y = 0.96;
    const lShoulder = addOutline(new THREE.Mesh(new THREE.DodecahedronGeometry(0.35, 0), primaryMat));
    lShoulder.position.set(-0.62, 1.22, 0);
    const rShoulder = addOutline(new THREE.Mesh(new THREE.DodecahedronGeometry(0.35, 0), primaryMat));
    rShoulder.position.set(0.62, 1.22, 0);
    const head = addOutline(new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.52, 0.54), secondaryMat));
    head.position.y = 1.62;
    const crest = addOutline(new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.36, 0.58), trimMat));
    crest.position.y = 1.92;
    const visor = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.12, 0.08), trimMat);
    visor.position.set(0, 1.64, 0.28);
    bodyGroup.add(torso, chestPlate, lShoulder, rShoulder, head, crest, visor);
  } else if (godId === 'seleneira') {
    // Sleek celestial archer with crescent halo & flowing starlight cloak
    const cloak = addOutline(new THREE.Mesh(new THREE.ConeGeometry(0.55, 1.05, 8), primaryMat));
    cloak.position.y = 0.82;
    const sash = addOutline(new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.34, 0.55, 8), secondaryMat));
    sash.position.y = 1.02;
    const head = addOutline(new THREE.Mesh(new THREE.SphereGeometry(0.31, 12, 10), skinMat));
    head.position.y = 1.56;
    const crown = addOutline(new THREE.Mesh(new THREE.TorusGeometry(0.34, 0.06, 6, 14, Math.PI * 1.35), trimMat));
    crown.position.set(0, 1.88, -0.04);
    crown.rotation.z = Math.PI * 0.82;
    const eyes = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.08, 0.08), eyeMat);
    eyes.position.set(0, 1.58, 0.28);
    bodyGroup.add(cloak, sash, head, crown, eyes);
  } else if (godId === 'vulkanox') {
    // Volcanic artillery titan with glowing magma furnace backpack & horned mask
    const torso = addOutline(new THREE.Mesh(new THREE.CylinderGeometry(0.46, 0.54, 0.9, 8), secondaryMat));
    torso.position.y = 0.88;
    const furnace = addOutline(new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.36, 0.72, 8), primaryMat));
    furnace.position.set(0, 1.05, -0.42);
    const core = new THREE.Mesh(new THREE.SphereGeometry(0.22, 8, 8), trimMat);
    core.position.set(0, 1.42, -0.42);
    const head = addOutline(new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.35, 0.45, 8), secondaryMat));
    head.position.y = 1.56;
    const lHorn = addOutline(new THREE.Mesh(new THREE.ConeGeometry(0.11, 0.45, 6), trimMat));
    lHorn.position.set(-0.34, 1.82, 0);
    lHorn.rotation.z = 0.45;
    const rHorn = addOutline(new THREE.Mesh(new THREE.ConeGeometry(0.11, 0.45, 6), trimMat));
    rHorn.position.set(0.34, 1.82, 0);
    rHorn.rotation.z = -0.45;
    const eyes = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.1, 0.08), trimMat);
    eyes.position.set(0, 1.56, 0.32);
    bodyGroup.add(torso, furnace, core, head, lHorn, rHorn, eyes);
  } else if (godId === 'zephyrion') {
    // Agile wind blade assassin with swept scarf & aerodynamic wing-crests
    const torso = addOutline(new THREE.Mesh(new THREE.ConeGeometry(0.42, 0.95, 6), secondaryMat));
    torso.position.y = 0.86;
    torso.rotation.x = 0.12;
    const scarf = addOutline(new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.12, 0.95), primaryMat));
    scarf.position.set(0, 1.24, -0.45);
    scarf.rotation.x = 0.35;
    const head = addOutline(new THREE.Mesh(new THREE.OctahedronGeometry(0.34, 1), primaryMat));
    head.position.y = 1.54;
    const lWing = addOutline(new THREE.Mesh(new THREE.ConeGeometry(0.12, 0.52, 4), trimMat));
    lWing.position.set(-0.36, 1.68, -0.1);
    lWing.rotation.set(-0.5, 0, 0.8);
    const rWing = addOutline(new THREE.Mesh(new THREE.ConeGeometry(0.12, 0.52, 4), trimMat));
    rWing.position.set(0.36, 1.68, -0.1);
    rWing.rotation.set(-0.5, 0, -0.8);
    const eyes = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.09, 0.08), eyeMat);
    eyes.position.set(0, 1.54, 0.3);
    bodyGroup.add(torso, scarf, head, lWing, rWing, eyes);
  } else {
    // Sylvana: Forest guardian with leafy mantle, flower crown & floating spore orb
    const robe = addOutline(new THREE.Mesh(new THREE.ConeGeometry(0.56, 1.05, 8), primaryMat));
    robe.position.y = 0.82;
    const mantle = addOutline(new THREE.Mesh(new THREE.CylinderGeometry(0.54, 0.36, 0.32, 8), trimMat));
    mantle.position.y = 1.2;
    const head = addOutline(new THREE.Mesh(new THREE.SphereGeometry(0.32, 12, 10), skinMat));
    head.position.y = 1.56;
    const cap = addOutline(new THREE.Mesh(new THREE.ConeGeometry(0.46, 0.38, 7), primaryMat));
    cap.position.y = 1.92;
    const flower = new THREE.Mesh(new THREE.SphereGeometry(0.14, 8, 8), secondaryMat);
    flower.position.set(0.28, 1.82, 0.16);
    const eyes = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.08, 0.08), eyeMat);
    eyes.position.set(0, 1.56, 0.29);
    bodyGroup.add(robe, mantle, head, cap, flower, eyes);
  }

  // Weapon pivot held on right side
  const weaponPivot = new THREE.Group();
  weaponPivot.position.set(0.52, 0.96, 0.15);
  bodyGroup.add(weaponPivot);

  return {
    root,
    bodyGroup,
    weaponPivot,
    leftLeg,
    rightLeg,
    auraRing,
    shadowBlob,
  };
}

/**
 * Builds stylized enemy mesh (melee, archer, elite variants) with crisp readability.
 */
export function createEnemyModel(enemyDef) {
  const root = new THREE.Group();
  const scale = enemyDef.scale || 1.0;

  const shadowMat = new THREE.MeshBasicMaterial({
    color: 0x050812,
    transparent: true,
    opacity: 0.38,
    depthWrite: false,
  });
  const shadow = new THREE.Mesh(new THREE.CircleGeometry(0.56 * scale, 16), shadowMat);
  shadow.rotation.x = -Math.PI / 2;
  shadow.position.y = 0.04;
  shadow.userData.noFlash = true;
  root.add(shadow);

  const body = new THREE.Group();
  body.scale.setScalar(scale);
  root.add(body);

  const matMain = createToonMat(enemyDef.color);
  const matAccent = createToonMat(enemyDef.accent, enemyDef.accent, 0.2);
  const eyeMat = new THREE.MeshBasicMaterial({ color: 0xfff066 });

  const isArcher = enemyDef.category === 'archer' || enemyDef.behavior === 'archer';

  if (isArcher) {
    // Hooded agile ranger silhouette + visible bow
    const cloak = addOutline(new THREE.Mesh(new THREE.ConeGeometry(0.45, 1.0, 7), matMain));
    cloak.position.y = 0.62;
    const head = addOutline(new THREE.Mesh(new THREE.SphereGeometry(0.28, 10, 8), matMain));
    head.position.y = 1.24;
    const hood = addOutline(new THREE.Mesh(new THREE.ConeGeometry(0.32, 0.42, 6), matAccent));
    hood.position.set(0, 1.48, -0.05);
    const eyes = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.08, 0.08), eyeMat);
    eyes.position.set(0, 1.25, 0.24);
    const bow = addOutline(new THREE.Mesh(new THREE.TorusGeometry(0.4, 0.05, 6, 12, Math.PI), matAccent));
    bow.position.set(0.38, 0.85, 0.25);
    bow.rotation.y = Math.PI / 2;
    body.add(cloak, head, hood, eyes, bow);
  } else {
    // Stocky armored sentinel + melee axe/blade
    const torso = addOutline(new THREE.Mesh(new THREE.BoxGeometry(0.74, 0.78, 0.56), matMain));
    torso.position.y = 0.65;
    const head = addOutline(new THREE.Mesh(new THREE.BoxGeometry(0.48, 0.44, 0.46), matMain));
    head.position.y = 1.26;
    const eyes = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.1, 0.08), eyeMat);
    eyes.position.set(0, 1.28, 0.23);
    const blade = addOutline(new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.18, 0.95), matAccent));
    blade.position.set(0.5, 0.78, 0.42);
    body.add(torso, head, eyes, blade);
  }

  // Elite crown & glowing ring
  if (enemyDef.isElite) {
    const crown = addOutline(new THREE.Mesh(new THREE.OctahedronGeometry(0.24, 0), matAccent));
    crown.position.y = 1.78;
    body.add(crown);
  }

  // Telegraph indicator ring (hidden by default, glows red during attack windup)
  const teleMat = new THREE.MeshBasicMaterial({
    color: 0xff2a4b,
    transparent: true,
    opacity: 0,
    depthWrite: false,
  });
  const telegraphRing = new THREE.Mesh(new THREE.RingGeometry(0.55 * scale, 0.8 * scale, 24), teleMat);
  telegraphRing.rotation.x = -Math.PI / 2;
  telegraphRing.position.y = 0.08;
  telegraphRing.userData.noFlash = true;
  root.add(telegraphRing);

  // Seleneira passive detection ring (only shown when Seleneira detects enemy in/near cover)
  const detectMat = new THREE.MeshBasicMaterial({
    color: 0x62efff,
    transparent: true,
    opacity: 0,
    depthWrite: false,
  });
  const detectRing = new THREE.Mesh(new THREE.RingGeometry(0.82 * scale, 0.96 * scale, 20), detectMat);
  detectRing.rotation.x = -Math.PI / 2;
  detectRing.position.y = 0.1;
  detectRing.userData.noFlash = true;
  root.add(detectRing);

  // Mini floating HP bar
  const hpBg = new THREE.Mesh(
    new THREE.PlaneGeometry(1.1 * scale, 0.14),
    new THREE.MeshBasicMaterial({ color: 0x101322, side: THREE.DoubleSide })
  );
  hpBg.position.set(0, 2.05 * scale, 0);
  hpBg.userData.noFlash = true;
  const hpFill = new THREE.Mesh(
    new THREE.PlaneGeometry(1.02 * scale, 0.09),
    new THREE.MeshBasicMaterial({ color: 0xff4d6d, side: THREE.DoubleSide })
  );
  hpFill.position.z = 0.01;
  hpFill.userData.noFlash = true;
  hpBg.add(hpFill);
  root.add(hpBg);

  return { root, body, telegraphRing, detectRing, hpBg, hpFill };
}

/**
 * Builds 3 unique towering Boss models.
 */
export function createBossModel(bossDef) {
  const root = new THREE.Group();
  const body = new THREE.Group();
  root.add(body);

  const matA = createToonMat(bossDef.primaryHex, bossDef.primaryHex, 0.15);
  const matB = createToonMat(bossDef.secondaryHex, bossDef.secondaryHex, 0.15);
  const matC = createToonMat(bossDef.accentHex, bossDef.accentHex, 0.35);

  const shadow = new THREE.Mesh(
    new THREE.CircleGeometry(bossDef.radius * 1.15, 28),
    new THREE.MeshBasicMaterial({ color: 0x050812, transparent: true, opacity: 0.48, depthWrite: false })
  );
  shadow.rotation.x = -Math.PI / 2;
  shadow.position.y = 0.05;
  shadow.userData.noFlash = true;
  root.add(shadow);

  const orbiters = new THREE.Group();
  body.add(orbiters);

  if (bossDef.id === 'boss_helios') {
    // HELIOS-REX: Solar colossus with orbiting sun-rings
    const core = addOutline(new THREE.Mesh(new THREE.CylinderGeometry(0.95, 1.15, 2.2, 8), matA));
    core.position.y = 1.3;
    const head = addOutline(new THREE.Mesh(new THREE.OctahedronGeometry(0.75, 0), matC));
    head.position.y = 2.85;
    const ring = addOutline(new THREE.Mesh(new THREE.TorusGeometry(1.65, 0.14, 8, 24), matB));
    ring.position.y = 1.85;
    ring.rotation.x = Math.PI / 3;
    orbiters.add(ring);
    for (let i = 0; i < 4; i++) {
      const a = (i / 4) * Math.PI * 2;
      const orb = addOutline(new THREE.Mesh(new THREE.SphereGeometry(0.28, 8, 8), matC));
      orb.position.set(Math.cos(a) * 1.7, 1.85, Math.sin(a) * 1.7);
      orbiters.add(orb);
    }
    body.add(core, head);
  } else if (bossDef.id === 'boss_mycelia') {
    // MYCELIA: Bioluminescent floating spore queen with blooming petal crown
    const stem = addOutline(new THREE.Mesh(new THREE.ConeGeometry(1.0, 2.1, 8), matB));
    stem.position.y = 1.2;
    const cap = addOutline(new THREE.Mesh(new THREE.ConeGeometry(1.75, 1.0, 10), matA));
    cap.position.y = 2.55;
    const eye = new THREE.Mesh(new THREE.SphereGeometry(0.42, 12, 10), matC);
    eye.position.set(0, 1.65, 0.72);
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2;
      const petal = addOutline(new THREE.Mesh(new THREE.OctahedronGeometry(0.32, 0), matC));
      petal.position.set(Math.cos(a) * 1.65, 1.9, Math.sin(a) * 1.65);
      orbiters.add(petal);
    }
    body.add(stem, cap, eye);
  } else {
    // IGNIS-VORTEX: Obsidian volcanic titan with horned helm & blazing core
    const torso = addOutline(new THREE.Mesh(new THREE.BoxGeometry(2.0, 2.2, 1.5), matA));
    torso.position.y = 1.35;
    const furnace = new THREE.Mesh(new THREE.OctahedronGeometry(0.75, 0), matC);
    furnace.position.set(0, 1.45, 0.65);
    const head = addOutline(new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.9, 1.0), matA));
    head.position.y = 2.8;
    const lHorn = addOutline(new THREE.Mesh(new THREE.ConeGeometry(0.25, 1.25, 6), matB));
    lHorn.position.set(-0.82, 3.45, 0);
    lHorn.rotation.z = 0.5;
    const rHorn = addOutline(new THREE.Mesh(new THREE.ConeGeometry(0.25, 1.25, 6), matB));
    rHorn.position.set(0.82, 3.45, 0);
    rHorn.rotation.z = -0.5;
    for (let i = 0; i < 3; i++) {
      const a = (i / 3) * Math.PI * 2;
      const shard = addOutline(new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.9, 0.35), matB));
      shard.position.set(Math.cos(a) * 1.9, 2.0, Math.sin(a) * 1.9);
      orbiters.add(shard);
    }
    body.add(torso, furnace, head, lHorn, rHorn);
  }

  return { root, body, orbiters };
}

/**
 * Destructible mythic crate.
 */
export function createCrateMesh() {
  const mat = new THREE.MeshToonMaterial({
    map: getCrateTexture(),
    gradientMap: getToonGradientMap(),
  });
  const mesh = addOutline(new THREE.Mesh(new THREE.BoxGeometry(1.38, 1.32, 1.38), mat), 1.05);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  return mesh;
}

/**
 * Interactive Weapon Chest with golden lid.
 */
export function createChestMesh() {
  const g = new THREE.Group();
  const baseMat = createToonMat(0x7f4f24);
  const goldMat = createToonMat(0xffd15c, 0xffae2b, 0.28);

  const base = addOutline(new THREE.Mesh(new THREE.BoxGeometry(1.35, 0.72, 0.95), baseMat));
  base.position.y = 0.38;
  const lid = addOutline(new THREE.Mesh(new THREE.BoxGeometry(1.42, 0.32, 1.0), goldMat));
  lid.position.y = 0.88;
  const clasp = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.28, 0.14), goldMat);
  clasp.position.set(0, 0.65, 0.5);

  const glow = new THREE.Mesh(
    new THREE.PlaneGeometry(2.1, 2.1),
    new THREE.MeshBasicMaterial({
      map: getRuneRingTexture('#ffd15c'),
      transparent: true,
      opacity: 0.75,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    })
  );
  glow.rotation.x = -Math.PI / 2;
  glow.position.y = 0.05;

  g.add(base, lid, clasp, glow);
  g.userData.lid = lid;
  g.userData.glow = glow;
  return g;
}

/**
 * Ornate Crimson & Gold Boss Chest (100% guarantees a high-tier Weapon!).
 */
export function createBossChestMesh() {
  const g = new THREE.Group();
  const baseMat = createToonMat(0x780000);
  const goldMat = createToonMat(0xffbe0b, 0xff9f1c, 0.42);
  const gemMat = createToonMat(0x4ae3ff, 0x4ae3ff, 0.55);

  const base = addOutline(new THREE.Mesh(new THREE.BoxGeometry(1.72, 0.9, 1.18), baseMat));
  base.position.y = 0.46;
  const lid = addOutline(new THREE.Mesh(new THREE.BoxGeometry(1.82, 0.42, 1.24), goldMat));
  lid.position.y = 1.08;
  const gem = addOutline(new THREE.Mesh(new THREE.OctahedronGeometry(0.24, 0), gemMat));
  gem.position.set(0, 0.85, 0.64);

  const glow = new THREE.Mesh(
    new THREE.PlaneGeometry(2.9, 2.9),
    new THREE.MeshBasicMaterial({
      map: getRuneRingTexture('#ff9f1c'),
      transparent: true,
      opacity: 0.92,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    })
  );
  glow.rotation.x = -Math.PI / 2;
  glow.position.y = 0.06;

  g.add(base, lid, gem, glow);
  g.userData.lid = lid;
  g.userData.glow = glow;
  return g;
}

/**
 * Collectible 3D Potion Flask on the floor ('hp' = Ruby Health Potion, 'mana' = Sapphire Mana Potion).
 */
export function createPotionMesh(kind = 'hp') {
  const g = new THREE.Group();
  const isHp = kind === 'hp';
  const liquidColor = isHp ? 0xff3b5c : 0x7b5cff;
  const ringColor = isHp ? '#ff4d6d' : '#9d6bff';

  const bodyMat = createToonMat(liquidColor, liquidColor, 0.42);
  const corkMat = createToonMat(0xd4a373);
  const neckMat = createToonMat(0xeef6ff);

  const flask = new THREE.Group();
  const bulb = addOutline(new THREE.Mesh(new THREE.SphereGeometry(0.32, 10, 10), bodyMat));
  bulb.position.y = 0.34;
  const neck = addOutline(new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.14, 0.24, 8), neckMat));
  neck.position.y = 0.68;
  const cork = addOutline(new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.1, 0.14, 8), corkMat));
  cork.position.y = 0.84;
  flask.add(bulb, neck, cork);

  const glow = new THREE.Mesh(
    new THREE.PlaneGeometry(1.45, 1.45),
    new THREE.MeshBasicMaterial({
      map: getRuneRingTexture(ringColor),
      transparent: true,
      opacity: 0.8,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    })
  );
  glow.rotation.x = -Math.PI / 2;
  glow.position.y = 0.06;

  g.add(flask, glow);
  g.userData.flask = flask;
  g.userData.glow = glow;
  return g;
}

/**
 * Glowing Portal Arch to advance to the next room/biome.
 */
export function createPortalMesh() {
  const g = new THREE.Group();
  const stoneMat = createToonMat(0x8d99ae);
  const vortexMat = new THREE.MeshBasicMaterial({
    color: 0x4ae3ff,
    transparent: true,
    opacity: 0.85,
    side: THREE.DoubleSide,
  });

  const ring = addOutline(new THREE.Mesh(new THREE.TorusGeometry(1.35, 0.22, 8, 20), stoneMat));
  ring.position.y = 1.45;
  const vortex = new THREE.Mesh(new THREE.CircleGeometry(1.18, 20), vortexMat);
  vortex.position.y = 1.45;
  const floorGlow = new THREE.Mesh(
    new THREE.PlaneGeometry(3.2, 3.2),
    new THREE.MeshBasicMaterial({
      map: getRuneRingTexture('#4ae3ff'),
      transparent: true,
      opacity: 0.85,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    })
  );
  floorGlow.rotation.x = -Math.PI / 2;
  floorGlow.position.y = 0.06;

  g.add(ring, vortex, floorGlow);
  g.userData.vortex = vortex;
  g.userData.floorGlow = floorGlow;
  return g;
}

/**
 * Sylvana's Sacred Tree summon.
 */
export function createSacredTreeMesh(radius = 4.0) {
  const g = new THREE.Group();
  const trunk = addOutline(new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.38, 1.7, 8), createToonMat(0x7f4f24)));
  trunk.position.y = 0.85;
  const canopyA = addOutline(new THREE.Mesh(new THREE.DodecahedronGeometry(1.05, 0), createToonMat(0x52b788, 0x2dc653, 0.25)));
  canopyA.position.y = 2.05;
  const canopyB = addOutline(new THREE.Mesh(new THREE.DodecahedronGeometry(0.72, 0), createToonMat(0x95d5b2, 0x52b788, 0.35)));
  canopyB.position.set(0.4, 2.55, 0.2);

  const aura = new THREE.Mesh(
    new THREE.PlaneGeometry(radius * 2, radius * 2),
    new THREE.MeshBasicMaterial({
      map: getRuneRingTexture('#42f59b'),
      transparent: true,
      opacity: 0.72,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    })
  );
  aura.rotation.x = -Math.PI / 2;
  aura.position.y = 0.08;

  g.add(trunk, canopyA, canopyB, aura);
  g.userData.aura = aura;
  return g;
}
