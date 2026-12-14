// Unified 3D Visual Animations & Helpers for the 4 Elemental Status Effects:
// 1) Quemadura (Burn 🔥): flickering orbiting orange-gold low-poly flames
// 2) Congelación (Frost 1–2 / Freeze 3 ❄️): orbiting frost crystals + translucent faceted ice prism when Frozen
// 3) Envenenamiento (Poison ☠️): rising toxic emerald-violet bubbles + spinning confusion halo above head
// 4) Electrocución / Rooteo (Shock 1–3 / Root 4 ⚡): orbiting electric sparks + grounded lightning cage clamping feet
//
// PERFORMANCE: Lazy per-status sub-rig instantiation + shared GPU geometries & materials.
// Newly spawned enemies allocate ZERO status meshes/materials until an elemental status actually hits them!

import * as THREE from 'three';
import { isSharedResource } from '../core/geometry.js';
import { addOutline, INK_HEX } from './models.js';

const SHARED_GEO = {};
const SHARED_MAT = {};

function getSharedGeo(key, builder) {
  if (!SHARED_GEO[key]) {
    const geo = builder();
    geo.userData.shared = true;
    SHARED_GEO[key] = geo;
  }
  return SHARED_GEO[key];
}

function getSharedMat(key, builder) {
  if (!SHARED_MAT[key]) {
    const mat = builder();
    mat.userData.shared = true;
    SHARED_MAT[key] = mat;
  }
  return SHARED_MAT[key];
}

function ensureBurnGroup(rig) {
  if (rig.burnGroup) return;
  const burnGroup = new THREE.Group();
  const flameGeo = getSharedGeo('st_flame', () => new THREE.ConeGeometry(0.18, 0.56, 5));
  const burnRingGeo = getSharedGeo('st_burn_ring', () => {
    const g = new THREE.RingGeometry(0.56, 0.72, 16);
    g.rotateX(-Math.PI / 2);
    return g;
  });
  const burnRingMat = getSharedMat(
    'st_burn_ring_mat',
    () =>
      new THREE.MeshBasicMaterial({
        color: 0xff6b2b,
        transparent: true,
        opacity: 0.65,
        side: THREE.DoubleSide,
        depthWrite: false,
      })
  );
  const burnRing = new THREE.Mesh(burnRingGeo, burnRingMat);
  burnRing.position.y = 0.14;
  burnGroup.add(burnRing);

  const burnFlames = [];
  const flameColors = [0xff5400, 0xff9f1c, 0xffe066];
  for (let i = 0; i < 3; i++) {
    const mat = getSharedMat(`st_flame_mat_${i}`, () => new THREE.MeshBasicMaterial({ color: flameColors[i] }));
    const mesh = addOutline(new THREE.Mesh(flameGeo, mat), 0.032, INK_HEX);
    burnGroup.add(mesh);
    burnFlames.push(mesh);
  }
  rig.root.add(burnGroup);
  rig.burnGroup = burnGroup;
  rig.burnRing = burnRing;
  rig.burnFlames = burnFlames;
}

function ensureFrostGroup(rig) {
  if (rig.frostGroup) return;
  const frostGroup = new THREE.Group();
  const shardGeo = getSharedGeo('st_frost_shard', () => new THREE.OctahedronGeometry(0.20, 0));
  const frostRingGeo = getSharedGeo('st_frost_ring', () => {
    const g = new THREE.RingGeometry(0.60, 0.78, 16);
    g.rotateX(-Math.PI / 2);
    return g;
  });
  const frostRingMat = getSharedMat(
    'st_frost_ring_mat',
    () =>
      new THREE.MeshBasicMaterial({
        color: 0x7ef5ff,
        transparent: true,
        opacity: 0.62,
        side: THREE.DoubleSide,
        depthWrite: false,
      })
  );
  const frostRing = new THREE.Mesh(frostRingGeo, frostRingMat);
  frostRing.position.y = 0.13;
  frostGroup.add(frostRing);

  const frostShards = [];
  for (let i = 0; i < 2; i++) {
    const mat = getSharedMat(
      `st_frost_shard_mat_${i}`,
      () => new THREE.MeshBasicMaterial({ color: i === 0 ? 0x7ef5ff : 0xd9fbff })
    );
    const shard = addOutline(new THREE.Mesh(shardGeo, mat), 0.032, INK_HEX);
    shard.scale.set(0.85, 1.55, 0.85);
    frostGroup.add(shard);
    frostShards.push(shard);
  }
  rig.root.add(frostGroup);
  rig.frostGroup = frostGroup;
  rig.frostRing = frostRing;
  rig.frostShards = frostShards;
}

function ensureIceBlockGroup(rig) {
  if (rig.iceBlockGroup) return;
  const iceBlockGroup = new THREE.Group();
  const iceCoreGeo = getSharedGeo('st_ice_prism', () => new THREE.CylinderGeometry(0.62, 0.78, 1.82, 6));
  const iceMat = getSharedMat(
    'st_ice_prism_mat',
    () =>
      new THREE.MeshBasicMaterial({
        color: 0x8ef7ff,
        transparent: true,
        opacity: 0.56,
        depthWrite: false,
      })
  );
  const icePrism = new THREE.Mesh(iceCoreGeo, iceMat);
  icePrism.position.y = 0.94;
  const iceEdgeMat = getSharedMat(
    'st_ice_wire_mat',
    () =>
      new THREE.MeshBasicMaterial({
        color: 0xffffff,
        wireframe: true,
        transparent: true,
        opacity: 0.65,
      })
  );
  const iceWire = new THREE.Mesh(iceCoreGeo, iceEdgeMat);
  iceWire.position.y = 0.94;
  iceWire.scale.setScalar(1.03);
  const iceCapGeo = getSharedGeo('st_ice_cap', () => new THREE.ConeGeometry(0.32, 0.58, 5));
  const iceCapMat = getSharedMat(
    'st_ice_cap_mat',
    () =>
      new THREE.MeshBasicMaterial({
        color: 0xd9fbff,
        transparent: true,
        opacity: 0.82,
      })
  );
  const iceSpire1 = addOutline(new THREE.Mesh(iceCapGeo, iceCapMat), 0.03, INK_HEX);
  iceSpire1.position.set(0.42, 0.45, 0.36);
  iceSpire1.rotation.z = -0.35;
  const iceSpire2 = addOutline(new THREE.Mesh(iceCapGeo, iceCapMat), 0.03, INK_HEX);
  iceSpire2.position.set(-0.44, 0.42, -0.32);
  iceSpire2.rotation.z = 0.38;
  iceBlockGroup.add(icePrism, iceWire, iceSpire1, iceSpire2);
  rig.root.add(iceBlockGroup);
  rig.iceBlockGroup = iceBlockGroup;
  rig.icePrism = icePrism;
}

function ensurePoisonGroup(rig) {
  if (rig.poisonGroup) return;
  const poisonGroup = new THREE.Group();
  const bubbleGeo = getSharedGeo('st_poison_bubble', () => new THREE.IcosahedronGeometry(0.14, 0));
  const poisonBubbles = [];
  for (let i = 0; i < 3; i++) {
    const mat = getSharedMat(
      `st_poison_bubble_mat_${i === 1 ? 1 : 0}`,
      () => new THREE.MeshBasicMaterial({ color: i === 1 ? 0xb75cff : 0x56f07a })
    );
    const b = addOutline(new THREE.Mesh(bubbleGeo, mat), 0.025, INK_HEX);
    poisonGroup.add(b);
    poisonBubbles.push(b);
  }
  // Spinning Confusion Halo floating above the head (visually signals Friendly Fire!)
  const haloGeo = getSharedGeo('st_poison_halo', () => new THREE.TorusGeometry(0.46, 0.065, 6, 12));
  const haloMat = getSharedMat('st_poison_halo_mat', () => new THREE.MeshBasicMaterial({ color: 0x70ff7a }));
  const poisonHalo = addOutline(new THREE.Mesh(haloGeo, haloMat), 0.024, INK_HEX);
  poisonHalo.rotation.x = Math.PI / 2;
  poisonHalo.position.y = 2.18;
  const confStarGeo = getSharedGeo('st_poison_star', () => new THREE.OctahedronGeometry(0.13, 0));
  const confStars = [];
  for (let i = 0; i < 2; i++) {
    const sMat = getSharedMat(
      `st_poison_star_mat_${i}`,
      () => new THREE.MeshBasicMaterial({ color: i === 0 ? 0xc77dff : 0x70ff7a })
    );
    const star = addOutline(new THREE.Mesh(confStarGeo, sMat), 0.022, INK_HEX);
    poisonGroup.add(star);
    confStars.push(star);
  }
  poisonGroup.add(poisonHalo);
  rig.root.add(poisonGroup);
  rig.poisonGroup = poisonGroup;
  rig.poisonBubbles = poisonBubbles;
  rig.poisonHalo = poisonHalo;
  rig.confStars = confStars;
}

function ensureShockGroup(rig) {
  if (rig.shockGroup) return;
  const shockGroup = new THREE.Group();
  const sparkGeo = getSharedGeo('st_shock_spark', () => new THREE.OctahedronGeometry(0.15, 0));
  const shockOrbs = [];
  for (let i = 0; i < 3; i++) {
    const mat = getSharedMat(
      `st_shock_mat_${i % 2}`,
      () => new THREE.MeshBasicMaterial({ color: i % 2 === 0 ? 0x38d9ff : 0xffe57f })
    );
    const orb = addOutline(new THREE.Mesh(sparkGeo, mat), 0.026, INK_HEX);
    shockGroup.add(orb);
    shockOrbs.push(orb);
  }
  rig.root.add(shockGroup);
  rig.shockGroup = shockGroup;
  rig.shockOrbs = shockOrbs;
}

function ensureRootCage(rig) {
  if (rig.rootCage) return;
  // Grounded Electric Root Cage clamping the feet to the floor (arms stay free to shoot!)
  const rootCage = new THREE.Group();
  const rootRingGeo = getSharedGeo('st_root_ring', () => {
    const g = new THREE.RingGeometry(0.64, 0.88, 12);
    g.rotateX(-Math.PI / 2);
    return g;
  });
  const rootRingMat = getSharedMat(
    'st_root_ring_mat',
    () =>
      new THREE.MeshBasicMaterial({
        color: 0x4ceeff,
        transparent: true,
        opacity: 0.88,
        side: THREE.DoubleSide,
        depthWrite: false,
      })
  );
  const rootRing = new THREE.Mesh(rootRingGeo, rootRingMat);
  rootRing.position.y = 0.14;
  const rootBandGeo = getSharedGeo('st_root_band', () => new THREE.TorusGeometry(0.68, 0.06, 5, 10));
  const rootBandMat = getSharedMat('st_root_band_mat', () => new THREE.MeshBasicMaterial({ color: 0xffe57f }));
  const rootBand = addOutline(new THREE.Mesh(rootBandGeo, rootBandMat), 0.024, INK_HEX);
  rootBand.rotation.x = Math.PI / 2;
  rootBand.position.y = 0.44;
  const prongGeo = getSharedGeo('st_root_prong', () => new THREE.ConeGeometry(0.11, 0.72, 4));
  for (let i = 0; i < 4; i++) {
    const ang = (i / 4) * Math.PI * 2;
    const pMat = getSharedMat(
      `st_root_prong_mat_${i % 2}`,
      () => new THREE.MeshBasicMaterial({ color: i % 2 === 0 ? 0x52e5ff : 0xffe57f })
    );
    const prong = addOutline(new THREE.Mesh(prongGeo, pMat), 0.022, INK_HEX);
    prong.position.set(Math.cos(ang) * 0.68, 0.36, Math.sin(ang) * 0.68);
    prong.rotation.z = Math.cos(ang) * 0.18;
    prong.rotation.x = -Math.sin(ang) * 0.18;
    rootCage.add(prong);
  }
  rootCage.add(rootRing, rootBand);
  rig.root.add(rootCage);
  rig.rootCage = rootCage;
  rig.rootRing = rootRing;
  rig.rootBand = rootBand;
}

/**
 * Builds a lightweight lazy 3D Status VFX container to attach to any entity's root group
 * (Player, Enemy, Boss, or Shadow Clone). Sub-groups instantiate only when first triggered!
 */
export function createStatusVfxRig(scale = 1.0) {
  const root = new THREE.Group();
  root.scale.setScalar(scale);

  return {
    root,
    burnGroup: null,
    burnRing: null,
    burnFlames: null,
    frostGroup: null,
    frostRing: null,
    frostShards: null,
    iceBlockGroup: null,
    icePrism: null,
    poisonGroup: null,
    poisonBubbles: null,
    poisonHalo: null,
    confStars: null,
    shockGroup: null,
    shockOrbs: null,
    rootCage: null,
    rootRing: null,
    rootBand: null,
  };
}

/**
 * Animates the entity's 3D Status VFX Rig based on active timers and stack counts.
 * Lazily materializes only the active elemental sub-rigs using shared GPU geometries & materials.
 */
export function updateStatusVfxRig(rig, status, dt, animTime) {
  if (!rig) return;

  // 1) Burn 🔥
  const burning = (status.burnTimer || 0) > 0;
  if (burning) {
    ensureBurnGroup(rig);
    rig.burnGroup.visible = true;
    rig.burnRing.rotation.z += dt * 3.8;
    const pulse = 0.94 + Math.sin(animTime * 16) * 0.12;
    rig.burnRing.scale.setScalar(pulse);
    for (let i = 0; i < rig.burnFlames.length; i++) {
      const f = rig.burnFlames[i];
      const ang = animTime * 4.5 + (i / 3) * Math.PI * 2;
      const cycle = (animTime * 2.2 + i * 0.33) % 1;
      f.position.set(Math.cos(ang) * 0.62, 0.45 + cycle * 1.1, Math.sin(ang) * 0.62);
      const sc = 0.65 + (1 - Math.abs(cycle - 0.45)) * 0.55;
      f.scale.set(sc * 0.85, sc * 1.2, sc * 0.85);
      f.rotation.y = -ang;
    }
  } else if (rig.burnGroup) {
    rig.burnGroup.visible = false;
  }

  // 2) Frost (1–2 stacks) & Freeze (3 stacks) ❄️
  const frozen = (status.freezeTimer || 0) > 0;
  const frostStacks = status.frostStacks || 0;
  if (frozen) {
    ensureIceBlockGroup(rig);
    rig.iceBlockGroup.visible = true;
    if (rig.frostGroup) rig.frostGroup.visible = false;
    const shimmer = 1.0 + Math.sin(animTime * 10) * 0.03;
    rig.iceBlockGroup.scale.set(shimmer, 1.0, shimmer);
    rig.icePrism.material.opacity = 0.48 + Math.sin(animTime * 8) * 0.10;
  } else {
    if (rig.iceBlockGroup) rig.iceBlockGroup.visible = false;
    if (frostStacks > 0) {
      ensureFrostGroup(rig);
      rig.frostGroup.visible = true;
      rig.frostRing.rotation.z -= dt * 2.4;
      for (let i = 0; i < rig.frostShards.length; i++) {
        const shard = rig.frostShards[i];
        shard.visible = i < frostStacks;
        if (shard.visible) {
          const ang = animTime * 3.4 + i * Math.PI;
          shard.position.set(Math.cos(ang) * 0.72, 1.05 + Math.sin(animTime * 5 + i) * 0.16, Math.sin(ang) * 0.72);
          shard.rotation.y += dt * 4.2;
        }
      }
    } else if (rig.frostGroup) {
      rig.frostGroup.visible = false;
    }
  }

  // 3) Poison & Confusion Halo ☠️
  const poisoned = (status.poisonTimer || 0) > 0;
  if (poisoned) {
    ensurePoisonGroup(rig);
    rig.poisonGroup.visible = true;
    rig.poisonHalo.rotation.z += dt * 4.5;
    rig.poisonHalo.position.y = 2.15 + Math.sin(animTime * 6) * 0.08;
    for (let i = 0; i < rig.confStars.length; i++) {
      const a = animTime * 5.2 + i * Math.PI;
      rig.confStars[i].position.set(Math.cos(a) * 0.56, rig.poisonHalo.position.y + 0.06, Math.sin(a) * 0.56);
      rig.confStars[i].rotation.y += dt * 6;
    }
    for (let i = 0; i < rig.poisonBubbles.length; i++) {
      const cyc = (animTime * 1.45 + i * 0.33) % 1;
      const a = animTime * 2.4 + (i / 3) * Math.PI * 2;
      rig.poisonBubbles[i].position.set(Math.cos(a) * 0.58, 0.35 + cyc * 1.55, Math.sin(a) * 0.58);
      const bsc = 0.55 + Math.sin(cyc * Math.PI) * 0.65;
      rig.poisonBubbles[i].scale.setScalar(bsc);
    }
  } else if (rig.poisonGroup) {
    rig.poisonGroup.visible = false;
  }

  // 4) Shock (1–3 stacks) & Grounded Electric Root Cage (4 stacks) ⚡
  const rooted = (status.rootTimer || 0) > 0;
  const shockStacks = status.shockStacks || 0;
  if (rooted) {
    ensureRootCage(rig);
    rig.rootCage.visible = true;
    if (rig.shockGroup) rig.shockGroup.visible = false;
    rig.rootRing.rotation.z += dt * 8.5;
    rig.rootBand.rotation.z -= dt * 7.0;
    const jitter = 0.96 + Math.sin(animTime * 38) * 0.06;
    rig.rootCage.scale.set(jitter, 1.0, jitter);
  } else {
    if (rig.rootCage) rig.rootCage.visible = false;
    if (shockStacks > 0) {
      ensureShockGroup(rig);
      rig.shockGroup.visible = true;
      for (let i = 0; i < rig.shockOrbs.length; i++) {
        const orb = rig.shockOrbs[i];
        orb.visible = i < shockStacks;
        if (orb.visible) {
          const ang = animTime * 6.8 + (i / Math.max(1, shockStacks)) * Math.PI * 2;
          orb.position.set(Math.cos(ang) * 0.74, 0.92 + Math.sin(animTime * 14 + i * 2) * 0.22, Math.sin(ang) * 0.74);
          orb.rotation.x += dt * 9;
          orb.rotation.y += dt * 9;
        }
      }
    } else if (rig.shockGroup) {
      rig.shockGroup.visible = false;
    }
  }
}

export function disposeStatusVfxRig(rig) {
  if (!rig || !rig.root) return;
  rig.root.traverse((child) => {
    if (!child.isMesh || child.userData?.isOutline) return;
    if (child.geometry && !isSharedResource(child.geometry)) child.geometry.dispose();
    if (child.material) {
      if (Array.isArray(child.material)) {
        for (const m of child.material) {
          if (m && !isSharedResource(m)) m.dispose();
        }
      } else if (!isSharedResource(child.material)) {
        child.material.dispose();
      }
    }
  });
}
