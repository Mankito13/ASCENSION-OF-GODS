// Procedural Biome & General Trap System for "ASCENSION OF GODS" (27 Total Traps)
// Low-poly faceted cartoon traps with dark navy outlines, clear telegraphs,
// enemy + player damage/status interactions, destructible traps, and selective persistence after room clear.
//
// GENERAL TRAPS (any biome):
//   - spikes:                Retractable spike plate (persists after clear, non-destructible)
//   - dart_totem:            Rhythmic dart-shooting pillar (deactivates on clear, DESTRUCTIBLE)
//   - explosive_rune:        Proximity/shootable landmine seal (persists until detonated, DESTRUCTIBLE/shootable)
//   - unstable_fire_rune:    Damage-ONLY elemental rune: explodes with knockback + Burn & leaves 6s Fire Pool (DESTRUCTIBLE)
//   - unstable_ice_rune:     Damage-ONLY elemental rune: freezes close targets & shoots 6 Frost Shards in 60° star (DESTRUCTIBLE)
//   - unstable_poison_rune:  Damage-ONLY elemental rune: releases 5.5s Poison Cloud applying 6s Poison + Friendly Fire (DESTRUCTIBLE)
//   - unstable_thunder_rune: Damage-ONLY elemental rune: summons 4.2s sky-lightning storm (+1 Shock per hit, 4 = Rooted!) (DESTRUCTIBLE)
//
// TIER 0A — OLIMPO SOLAR:
//   - solar_obelisk:     Rotating golden solar laser pillar (deactivates on clear, DESTRUCTIBLE)
//   - celestial_bolt:    Periodic sky-lightning floor sigil (deactivates on clear, non-destructible)
//
// TIER 0B — CUMBRES GLACIARES DE BÓREAS:
//   - blizzard_crystal:  Periodic radial frost-pulse crystal (deactivates on clear, DESTRUCTIBLE)
//   - icicle_seal:       Step-triggered erupting ice stalagmite plate (persists after clear, non-destructible)
//
// TIER 0C — DUNAS Y PIRÁMIDES DE ANUBIS:
//   - scarab_obelisk:    Pharaonic obelisk firing alternating 4-way solar Burn bursts (deactivates on clear, DESTRUCTIBLE)
//   - quicksand_vortex:  Swirling desert sinkhole pulling & slowing targets + periodic sandburst (persists after clear, non-destructible)
//
// TIER 1A — BOSQUE DE ESPORAS ÉLFICAS:
//   - spore_pod:         Swelling bioluminescent toxic mushroom cloud (persists unless destroyed, DESTRUCTIBLE)
//   - thorn_roots:       Snapping thorny bramble mat that heavily slows & pricks (persists after clear, non-destructible)
//
// TIER 1B — NECRÓPOLIS DE LAS ALMAS:
//   - cursed_tombstone:  Funerary monolith firing alternating 4-way spectral cross bursts (deactivates on clear, DESTRUCTIBLE)
//   - grave_hands:       Step-triggered skeletal claws slowing & damaging targets (persists after clear, non-destructible)
//
// TIER 1C — ABISMO DE ATLÁNTIDA:
//   - abyssal_pearl_turret: Giant clam pearl turret firing aimed 3-way Frost-orb fans (deactivates on clear, DESTRUCTIBLE)
//   - tidal_geyser:         Coral ocean vent erupting water column with strong knockback + Frost (persists after clear, non-destructible)
//
// TIER 2A — FORJA DE OBSIDIANA ABISAL:
//   - magma_geyser:      Volcanic floor grate erupting molten fire pillar (persists after clear, non-destructible)
//   - obsidian_saw:      Spinning toothed buzzsaw gliding on linear track rail (deactivates on clear, non-destructible)
//
// TIER 2B — NEXO CIBERNÉTICO:
//   - dual_laser_turret: Rotating futuristic turret projecting 2 opposite plasma beams (deactivates on clear, DESTRUCTIBLE)
//   - emp_mine:          Proximity/shootable cyber EMP mine blasting & shocking enemies (persists until detonated, DESTRUCTIBLE)
//
// TIER 2C — SANTUARIO DE LA LUNA CARMESÍ (JAPÓN MÍTICO):
//   - kitsune_lantern:   Vermilion Tōrō lantern launching gentle homing fox-fire Burn orbs & exploding on destruction (DESTRUCTIBLE)
//   - shuriken_seal:     Rotating shinobi floor plate launching staggered 4-way +/× razor shuriken bursts (persists after clear, non-destructible)
//
// TIER 4 SECRETO — EL CRISOL FRACTURADO:
//   - rune_catalyst_pillar: Periodic prismatic catalyst monolith emitting a 5.5m wave that chain-detonates Unstable Runes! (deactivates on clear, DESTRUCTIBLE)
//   - elemental_flux_rift:  Shifting floor fissure cycling Fire → Ice → Poison → Thunder elemental eruptions (persists after clear, non-destructible)

import * as THREE from 'three';
import { TILE_SIZE, TILE_TYPES, ROOM_TYPES } from '../core/constants.js';
import { getBiome } from './biomes.js';
import { PRIM, mergeParts, cachedGeometry, isSharedResource } from '../core/geometry.js';
import { createToonMat, createVertexToonMat, addOutline, setHitFlash, INK_HEX } from '../entities/models.js';
import {
  dist2D,
  angleBetween,
  pointToSegmentDistSq,
  resolveCircleAABB,
  randRange,
  randInt,
  pickRandom,
} from '../core/math.js';

export const UNSTABLE_RUNE_TYPES = [
  'unstable_fire_rune',
  'unstable_ice_rune',
  'unstable_poison_rune',
  'unstable_thunder_rune',
];

export const TRAP_DEFS = {
  spikes: {
    id: 'spikes',
    label: 'Baldosas de Pinchos',
    persistsAfterClear: true,
    destructible: false,
    solid: false,
    radius: 0.92,
  },
  dart_totem: {
    id: 'dart_totem',
    label: 'Tótem Lanzadardos',
    persistsAfterClear: false,
    destructible: true,
    solid: true,
    radius: 0.62,
    baseHp: 78,
  },
  explosive_rune: {
    id: 'explosive_rune',
    label: 'Runa Explosiva',
    persistsAfterClear: true,
    destructible: true,
    solid: false,
    radius: 0.82,
    baseHp: 22,
  },
  unstable_fire_rune: {
    id: 'unstable_fire_rune',
    label: 'Runa Inestable de Fuego',
    persistsAfterClear: true,
    destructible: true,
    solid: false,
    radius: 0.86,
    baseHp: 26,
  },
  unstable_ice_rune: {
    id: 'unstable_ice_rune',
    label: 'Runa Inestable de Hielo',
    persistsAfterClear: true,
    destructible: true,
    solid: false,
    radius: 0.86,
    baseHp: 26,
  },
  unstable_poison_rune: {
    id: 'unstable_poison_rune',
    label: 'Runa Inestable de Veneno',
    persistsAfterClear: true,
    destructible: true,
    solid: false,
    radius: 0.86,
    baseHp: 26,
  },
  unstable_thunder_rune: {
    id: 'unstable_thunder_rune',
    label: 'Runa Inestable de Trueno',
    persistsAfterClear: true,
    destructible: true,
    solid: false,
    radius: 0.86,
    baseHp: 26,
  },
  solar_obelisk: {
    id: 'solar_obelisk',
    label: 'Obelisco Solar',
    persistsAfterClear: false,
    destructible: true,
    solid: true,
    radius: 0.65,
    baseHp: 96,
  },
  celestial_bolt: {
    id: 'celestial_bolt',
    label: 'Sello de Rayo Celestial',
    persistsAfterClear: false,
    destructible: false,
    solid: false,
    radius: 1.62,
  },
  blizzard_crystal: {
    id: 'blizzard_crystal',
    label: 'Cristal de Ventisca',
    persistsAfterClear: false,
    destructible: true,
    solid: true,
    radius: 0.68,
    baseHp: 88,
  },
  icicle_seal: {
    id: 'icicle_seal',
    label: 'Sello de Estalagmita',
    persistsAfterClear: true,
    destructible: false,
    solid: false,
    radius: 1.02,
  },
  scarab_obelisk: {
    id: 'scarab_obelisk',
    label: 'Obelisco Escarabajo',
    persistsAfterClear: false,
    destructible: true,
    solid: true,
    radius: 0.66,
    baseHp: 88,
  },
  quicksand_vortex: {
    id: 'quicksand_vortex',
    label: 'Vórtice de Arena Movediza',
    persistsAfterClear: true,
    destructible: false,
    solid: false,
    radius: 1.48,
  },
  spore_pod: {
    id: 'spore_pod',
    label: 'Vaina de Esporas',
    persistsAfterClear: true,
    destructible: true,
    solid: true,
    radius: 0.72,
    baseHp: 58,
  },
  thorn_roots: {
    id: 'thorn_roots',
    label: 'Raíces Espinosas',
    persistsAfterClear: true,
    destructible: false,
    solid: false,
    radius: 1.18,
  },
  cursed_tombstone: {
    id: 'cursed_tombstone',
    label: 'Lápida Maldita',
    persistsAfterClear: false,
    destructible: true,
    solid: true,
    radius: 0.66,
    baseHp: 84,
  },
  grave_hands: {
    id: 'grave_hands',
    label: 'Manos de la Tumba',
    persistsAfterClear: true,
    destructible: false,
    solid: false,
    radius: 1.18,
  },
  abyssal_pearl_turret: {
    id: 'abyssal_pearl_turret',
    label: 'Torreta de Perla Abisal',
    persistsAfterClear: false,
    destructible: true,
    solid: true,
    radius: 0.68,
    baseHp: 94,
  },
  tidal_geyser: {
    id: 'tidal_geyser',
    label: 'Géiser Abisal',
    persistsAfterClear: true,
    destructible: false,
    solid: false,
    radius: 1.24,
  },
  magma_geyser: {
    id: 'magma_geyser',
    label: 'Géiser de Magma',
    persistsAfterClear: true,
    destructible: false,
    solid: false,
    radius: 1.18,
  },
  obsidian_saw: {
    id: 'obsidian_saw',
    label: 'Sierra de Obsidiana',
    persistsAfterClear: false,
    destructible: false,
    solid: false,
    radius: 0.86,
  },
  dual_laser_turret: {
    id: 'dual_laser_turret',
    label: 'Emisor Láser Dual',
    persistsAfterClear: false,
    destructible: true,
    solid: true,
    radius: 0.66,
    baseHp: 102,
  },
  emp_mine: {
    id: 'emp_mine',
    label: 'Mina de Pulso EMP',
    persistsAfterClear: true,
    destructible: true,
    solid: false,
    radius: 0.84,
    baseHp: 24,
  },
  kitsune_lantern: {
    id: 'kitsune_lantern',
    label: 'Linterna Kitsune',
    persistsAfterClear: false,
    destructible: true,
    solid: true,
    radius: 0.66,
    baseHp: 96,
  },
  shuriken_seal: {
    id: 'shuriken_seal',
    label: 'Sello de Shurikens',
    persistsAfterClear: true,
    destructible: false,
    solid: false,
    radius: 0.96,
  },
  rune_catalyst_pillar: {
    id: 'rune_catalyst_pillar',
    label: 'Pilar Catalizador de Runas',
    persistsAfterClear: false,
    destructible: true,
    solid: true,
    radius: 0.68,
    baseHp: 110,
  },
  elemental_flux_rift: {
    id: 'elemental_flux_rift',
    label: 'Fisura de Flujo Elemental',
    persistsAfterClear: true,
    destructible: false,
    solid: false,
    radius: 0.96,
  },
  poison_mud_pool: {
    id: 'poison_mud_pool',
    label: 'Pozo Fangoso Venenoso',
    persistsAfterClear: true,
    destructible: false,
    solid: false,
    radius: 1.48,
  },
  electric_discharge_tower: {
    id: 'electric_discharge_tower',
    label: 'Torre de Descarga Dirigida',
    persistsAfterClear: false,
    destructible: true,
    solid: true,
    radius: 0.68,
    baseHp: 108,
  },
  electric_field_tower: {
    id: 'electric_field_tower',
    label: 'Torre de Campo Eléctrico',
    persistsAfterClear: false,
    destructible: true,
    solid: true,
    radius: 0.68,
    baseHp: 112,
  },
};

const DIR_ANGLES = {
  E: 0,
  S: Math.PI / 2,
  W: Math.PI,
  N: -Math.PI / 2,
};

const DIR_VECS = {
  E: { dc: 1, dr: 0 },
  S: { dc: 0, dr: 1 },
  W: { dc: -1, dr: 0 },
  N: { dc: 0, dr: -1 },
};

// ==================== MINI FLOATING HP BAR FOR DESTRUCTIBLE TRAPS ====================
function createTrapHpBar(yOffset = 1.9) {
  const hpBg = new THREE.Mesh(
    new THREE.PlaneGeometry(1.06, 0.16),
    new THREE.MeshBasicMaterial({ color: INK_HEX, side: THREE.DoubleSide })
  );
  hpBg.position.set(0, yOffset, 0);
  const hpFill = new THREE.Mesh(
    new THREE.PlaneGeometry(0.96, 0.095),
    new THREE.MeshBasicMaterial({ color: 0xffb740, side: THREE.DoubleSide })
  );
  hpFill.position.set(0, 0, 0.01);
  hpBg.add(hpFill);
  hpBg.visible = false; // Shown cleanly once damaged
  return { hpBg, hpFill };
}

// ==================== PROCEDURAL 3D TRAP MESH BUILDERS ====================

function buildSpikesMesh() {
  const root = new THREE.Group();

  // Recessed iron floor plate with 4 dark socket slots
  const baseGeo = cachedGeometry('trap_spikes_base_v2', () =>
    mergeParts([
      { g: PRIM.box(), c: 0x4b5a69, p: [0, 0.05, 0], s: [1.72, 0.10, 1.72] },
      { g: PRIM.box(), c: 0x6f8091, p: [0, 0.105, 0], s: [1.48, 0.04, 1.48] },
      { g: PRIM.cyl(6), c: 0x1b2633, p: [-0.42, 0.13, -0.42], s: [0.40, 0.03, 0.40] },
      { g: PRIM.cyl(6), c: 0x1b2633, p: [0.42, 0.13, -0.42], s: [0.40, 0.03, 0.40] },
      { g: PRIM.cyl(6), c: 0x1b2633, p: [-0.42, 0.13, 0.42], s: [0.40, 0.03, 0.40] },
      { g: PRIM.cyl(6), c: 0x1b2633, p: [0.42, 0.13, 0.42], s: [0.40, 0.03, 0.40] },
    ])
  );
  const baseMesh = addOutline(new THREE.Mesh(baseGeo, createVertexToonMat()), 0.045, INK_HEX);
  baseMesh.receiveShadow = true;

  // 4 chunky faceted steel spikes that shoot upward!
  const spikesGeo = cachedGeometry('trap_spikes_blades_v2', () =>
    mergeParts([
      { g: PRIM.cone(4), c: 0xdbe6ef, p: [-0.42, 0.48, -0.42], s: [0.44, 0.96, 0.44] },
      { g: PRIM.cone(4), c: 0xdbe6ef, p: [0.42, 0.48, -0.42], s: [0.44, 0.96, 0.44] },
      { g: PRIM.cone(4), c: 0xdbe6ef, p: [-0.42, 0.48, 0.42], s: [0.44, 0.96, 0.44] },
      { g: PRIM.cone(4), c: 0xdbe6ef, p: [0.42, 0.48, 0.42], s: [0.44, 0.96, 0.44] },
      // Tips gleaming warm coral-steel
      { g: PRIM.cone(4), c: 0xff7b54, p: [-0.42, 0.84, -0.42], s: [0.22, 0.30, 0.22] },
      { g: PRIM.cone(4), c: 0xff7b54, p: [0.42, 0.84, -0.42], s: [0.22, 0.30, 0.22] },
      { g: PRIM.cone(4), c: 0xff7b54, p: [-0.42, 0.84, 0.42], s: [0.22, 0.30, 0.22] },
      { g: PRIM.cone(4), c: 0xff7b54, p: [0.42, 0.84, 0.42], s: [0.22, 0.30, 0.22] },
    ])
  );
  const spikesGroup = new THREE.Group();
  const spikesMesh = addOutline(new THREE.Mesh(spikesGeo, createVertexToonMat()), 0.042, INK_HEX);
  spikesMesh.castShadow = true;
  spikesGroup.add(spikesMesh);
  spikesGroup.position.y = -0.78;
  spikesGroup.visible = false;

  // Telegraph border ring
  const warnMat = new THREE.MeshBasicMaterial({
    color: 0xffa630,
    transparent: true,
    opacity: 0,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  const warnRing = new THREE.Mesh(new THREE.RingGeometry(0.96, 1.18, 4), warnMat);
  warnRing.rotation.x = -Math.PI / 2;
  warnRing.rotation.z = Math.PI / 4;
  warnRing.position.y = 0.13;

  root.add(baseMesh, spikesGroup, warnRing);
  return { root, body: baseMesh, spikesGroup, warnRing, warnMat };
}

function buildDartTotemMesh(biomeIndex, dir) {
  const root = new THREE.Group();
  const biome = getBiome(biomeIndex);
  const pal = biome?.totemPalette || { stone: 0xe6d4ae, dark: 0x8f6b47, accent: 0xf0c252 };

  const bodyGeo = cachedGeometry(`trap_totem_${biome?.id || biomeIndex}_v3`, () =>
    mergeParts([
      { g: PRIM.cyl(8), c: pal.dark, p: [0, 0.14, 0], s: [1.18, 0.28, 1.18] },
      { g: PRIM.cyl(6), c: pal.stone, p: [0, 0.78, 0], s: [0.88, 1.06, 0.88] },
      { g: PRIM.cyl(6), c: pal.accent, p: [0, 1.32, 0], s: [1.02, 0.18, 1.02] },
      // Dark recessed firing nozzle facing +X
      { g: PRIM.box(), c: 0x1b2633, p: [0.46, 0.88, 0], s: [0.18, 0.28, 0.34] },
      { g: PRIM.box(), c: pal.accent, p: [0.40, 0.88, 0], s: [0.16, 0.38, 0.46] },
    ])
  );
  const body = new THREE.Group();
  const bodyMesh = addOutline(new THREE.Mesh(bodyGeo, createVertexToonMat()), 0.052, INK_HEX);
  bodyMesh.castShadow = true;
  bodyMesh.receiveShadow = true;
  body.add(bodyMesh);

  // Top charging gem
  const gemMat = createToonMat(0xff5252, 0xff2244, 0.25);
  const gem = addOutline(new THREE.Mesh(PRIM.octa(), gemMat), 0.04, INK_HEX);
  gem.scale.setScalar(0.50);
  gem.position.set(0, 1.66, 0);
  body.add(gem);

  // Aim telegraph ray in front of nozzle (+X)
  const aimGeo = new THREE.PlaneGeometry(5.5, 0.20);
  aimGeo.rotateX(-Math.PI / 2);
  aimGeo.translate(2.75, 0, 0);
  const aimMat = new THREE.MeshBasicMaterial({
    color: 0xff4d6d,
    transparent: true,
    opacity: 0,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  const aimLine = new THREE.Mesh(aimGeo, aimMat);
  aimLine.position.set(0.45, 0.14, 0);

  const orientGroup = new THREE.Group();
  orientGroup.rotation.y = -(DIR_ANGLES[dir] ?? 0);
  orientGroup.add(body, aimLine);

  const { hpBg, hpFill } = createTrapHpBar(2.2);
  root.add(orientGroup, hpBg);
  return { root, body, gem, gemMat, aimLine, aimMat, hpBg, hpFill };
}

function buildExplosiveRuneMesh() {
  const root = new THREE.Group();

  const plateGeo = cachedGeometry('trap_rune_plate_v2', () =>
    mergeParts([
      { g: PRIM.cyl(8), c: 0x353b4a, p: [0, 0.045, 0], s: [1.62, 0.09, 1.62] },
      { g: PRIM.cyl(8), c: 0x5c4654, p: [0, 0.095, 0], s: [1.26, 0.04, 1.26] },
    ])
  );
  const body = new THREE.Group();
  const plateMesh = addOutline(new THREE.Mesh(plateGeo, createVertexToonMat()), 0.042, INK_HEX);
  plateMesh.receiveShadow = true;

  const crystalMat = createToonMat(0xff4d5a, 0xff2233, 0.35);
  const crystal = addOutline(new THREE.Mesh(PRIM.octa(), crystalMat), 0.038, INK_HEX);
  crystal.scale.set(0.54, 0.68, 0.54);
  crystal.position.y = 0.34;
  body.add(plateMesh, crystal);

  // Outer danger ring
  const ringMat = new THREE.MeshBasicMaterial({
    color: 0xff5a5f,
    transparent: true,
    opacity: 0.45,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  const dangerRing = new THREE.Mesh(new THREE.RingGeometry(0.82, 1.02, 16), ringMat);
  dangerRing.rotation.x = -Math.PI / 2;
  dangerRing.position.y = 0.12;

  // Blast preview ring (visible during primed fuse!)
  const blastMat = new THREE.MeshBasicMaterial({
    color: 0xff3b3b,
    transparent: true,
    opacity: 0,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  const blastPreview = new THREE.Mesh(new THREE.RingGeometry(2.45, 2.75, 28), blastMat);
  blastPreview.rotation.x = -Math.PI / 2;
  blastPreview.position.y = 0.11;

  // Scorch mark shown permanently once detonated
  const scorchMat = new THREE.MeshBasicMaterial({
    color: 0x1b2633,
    transparent: true,
    opacity: 0.52,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  const scorch = new THREE.Mesh(new THREE.CircleGeometry(1.08, 12), scorchMat);
  scorch.rotation.x = -Math.PI / 2;
  scorch.position.y = 0.04;
  scorch.visible = false;

  const { hpBg, hpFill } = createTrapHpBar(1.15);
  root.add(body, dangerRing, blastPreview, scorch, hpBg);
  return { root, body, crystal, crystalMat, dangerRing, ringMat, blastPreview, blastMat, scorch, hpBg, hpFill };
}

function buildSolarObeliskMesh() {
  const root = new THREE.Group();

  const pedGeo = cachedGeometry('trap_solar_obelisk_v3', () =>
    mergeParts([
      { g: PRIM.cyl(8), c: 0xa66b24, p: [0, 0.14, 0], s: [1.30, 0.28, 1.30] },
      { g: PRIM.cyl(8), c: 0xf4eddc, p: [0, 0.72, 0], s: [0.86, 0.96, 0.86] },
      { g: PRIM.cyl(8), c: 0xc93b2b, p: [0, 0.72, 0], s: [0.92, 0.20, 0.92] },
      { g: PRIM.cyl(8), c: 0xf2c14e, p: [0, 1.24, 0], s: [1.08, 0.20, 1.08] },
    ])
  );
  const body = new THREE.Group();
  const pedMesh = addOutline(new THREE.Mesh(pedGeo, createVertexToonMat()), 0.052, INK_HEX);
  pedMesh.castShadow = true;
  pedMesh.receiveShadow = true;

  const crystalMat = createToonMat(0xffe066, 0xffaa2b, 0.45);
  const crystal = addOutline(new THREE.Mesh(PRIM.octa(), crystalMat), 0.042, INK_HEX);
  crystal.scale.set(0.68, 0.92, 0.68);
  crystal.position.y = 1.72;
  body.add(pedMesh, crystal);

  // Rotating dual-layer solar laser beam (unit length along +X, dynamically scaled by raymarch!)
  const beamGroup = new THREE.Group();
  beamGroup.position.y = 0.96;

  const outerGeo = new THREE.PlaneGeometry(1, 0.50);
  outerGeo.rotateX(-Math.PI / 2);
  outerGeo.translate(0.5, 0, 0);
  const outerMat = new THREE.MeshBasicMaterial({
    color: 0xffb740,
    transparent: true,
    opacity: 0.58,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  const outerBeam = new THREE.Mesh(outerGeo, outerMat);

  const coreGeo = new THREE.PlaneGeometry(1, 0.18);
  coreGeo.rotateX(-Math.PI / 2);
  coreGeo.translate(0.5, 0.03, 0);
  const coreMat = new THREE.MeshBasicMaterial({
    color: 0xfff8cc,
    transparent: true,
    opacity: 0.96,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  const coreBeam = new THREE.Mesh(coreGeo, coreMat);

  beamGroup.add(outerBeam, coreBeam);

  const { hpBg, hpFill } = createTrapHpBar(2.45);
  root.add(body, beamGroup, hpBg);
  return { root, body, crystal, crystalMat, beamGroup, outerBeam, coreBeam, hpBg, hpFill };
}

function buildCelestialBoltMesh() {
  const root = new THREE.Group();

  // Floor marble-gold sigil ring
  const sigilMat = new THREE.MeshBasicMaterial({
    color: 0xf7cf6d,
    transparent: true,
    opacity: 0.72,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  const outerSigil = new THREE.Mesh(new THREE.RingGeometry(1.36, 1.64, 24), sigilMat);
  outerSigil.rotation.x = -Math.PI / 2;
  outerSigil.position.y = 0.08;

  const fillMat = new THREE.MeshBasicMaterial({
    color: 0xffe57f,
    transparent: true,
    opacity: 0,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  const chargeFill = new THREE.Mesh(new THREE.CircleGeometry(1.54, 24), fillMat);
  chargeFill.rotation.x = -Math.PI / 2;
  chargeFill.position.y = 0.09;
  chargeFill.scale.setScalar(0.05);

  // Vertical lightning pillar shown on strike
  const boltGroup = new THREE.Group();
  const boltOuter = new THREE.Mesh(
    new THREE.CylinderGeometry(0.65, 1.15, 9.0, 8, 1, true),
    new THREE.MeshBasicMaterial({ color: 0xffe066, transparent: true, opacity: 0.62, side: THREE.DoubleSide, depthWrite: false })
  );
  boltOuter.position.y = 4.5;
  const boltCore = new THREE.Mesh(
    new THREE.CylinderGeometry(0.24, 0.42, 9.0, 6),
    new THREE.MeshBasicMaterial({ color: 0xeaffff, transparent: true, opacity: 0.96, depthWrite: false })
  );
  boltCore.position.y = 4.5;
  boltGroup.add(boltOuter, boltCore);
  boltGroup.visible = false;

  root.add(outerSigil, chargeFill, boltGroup);
  return { root, outerSigil, sigilMat, chargeFill, fillMat, boltGroup };
}

function buildSporePodMesh() {
  const root = new THREE.Group();

  const podGeo = cachedGeometry('trap_spore_pod_v2', () =>
    mergeParts([
      { g: PRIM.cyl(6), c: 0xd9e8c8, p: [0, 0.32, 0], s: [0.66, 0.64, 0.66] },
      { g: PRIM.ico0(), c: 0x8b62e8, p: [0, 0.86, 0], s: [1.34, 0.92, 1.34] },
      // Bioluminescent mint & sakura spots
      { g: PRIM.octa(), c: 0x72ffd0, p: [0.40, 1.00, 0.26], s: [0.30, 0.26, 0.30] },
      { g: PRIM.octa(), c: 0x72ffd0, p: [-0.38, 1.06, -0.20], s: [0.28, 0.24, 0.28] },
      { g: PRIM.octa(), c: 0xffa6d4, p: [0.05, 1.24, -0.26], s: [0.28, 0.26, 0.28] },
    ])
  );
  const body = new THREE.Group();
  const podMesh = addOutline(new THREE.Mesh(podGeo, createVertexToonMat()), 0.052, INK_HEX);
  podMesh.castShadow = true;
  podMesh.receiveShadow = true;
  body.add(podMesh);

  // Lingering toxic cloud ring
  const cloudMat = new THREE.MeshBasicMaterial({
    color: 0xa47bf5,
    transparent: true,
    opacity: 0,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  const cloudDisc = new THREE.Mesh(new THREE.CircleGeometry(2.38, 22), cloudMat);
  cloudDisc.rotation.x = -Math.PI / 2;
  cloudDisc.position.y = 0.12;
  cloudDisc.visible = false;

  const cloudRimMat = new THREE.MeshBasicMaterial({
    color: 0x72ffd0,
    transparent: true,
    opacity: 0,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  const cloudRim = new THREE.Mesh(new THREE.RingGeometry(2.14, 2.40, 22), cloudRimMat);
  cloudRim.rotation.x = -Math.PI / 2;
  cloudRim.position.y = 0.13;
  cloudRim.visible = false;

  const { hpBg, hpFill } = createTrapHpBar(1.85);
  root.add(body, cloudDisc, cloudRim, hpBg);
  return { root, body, cloudDisc, cloudMat, cloudRim, cloudRimMat, hpBg, hpFill };
}

function buildThornRootsMesh() {
  const root = new THREE.Group();

  const matGeo = cachedGeometry('trap_thorn_base_v2', () =>
    mergeParts([
      { g: PRIM.cyl(8), c: 0x356b48, p: [0, 0.04, 0], s: [2.20, 0.08, 2.20] },
      { g: PRIM.box(), c: 0x284e38, p: [0, 0.09, 0], r: [0, 0.5, 0], s: [1.90, 0.07, 0.24] },
      { g: PRIM.box(), c: 0x284e38, p: [0, 0.09, 0], r: [0, -0.8, 0], s: [1.80, 0.07, 0.24] },
    ])
  );
  const baseMesh = addOutline(new THREE.Mesh(matGeo, createVertexToonMat()), 0.04, INK_HEX);
  baseMesh.receiveShadow = true;

  // Snapping violet-emerald thorny brambles
  const thornsGeo = cachedGeometry('trap_thorn_spikes_v2', () => {
    const parts = [];
    for (let i = 0; i < 7; i++) {
      const a = (i / 7) * Math.PI * 2;
      const r = i === 0 ? 0 : 0.64;
      parts.push({
        g: PRIM.cone(4),
        c: i % 2 === 0 ? 0x45b874 : 0x9b66e8,
        p: [Math.cos(a) * r, 0.46, Math.sin(a) * r],
        r: [Math.sin(a) * 0.26, a, -Math.cos(a) * 0.26],
        s: [0.46, 0.94, 0.46],
      });
    }
    return mergeParts(parts);
  });
  const thornsGroup = new THREE.Group();
  const thornsMesh = addOutline(new THREE.Mesh(thornsGeo, createVertexToonMat()), 0.042, INK_HEX);
  thornsGroup.add(thornsMesh);
  thornsGroup.position.y = -0.78;
  thornsGroup.visible = false;

  const warnMat = new THREE.MeshBasicMaterial({
    color: 0xa47bf5,
    transparent: true,
    opacity: 0,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  const warnRing = new THREE.Mesh(new THREE.RingGeometry(1.06, 1.28, 16), warnMat);
  warnRing.rotation.x = -Math.PI / 2;
  warnRing.position.y = 0.11;

  root.add(baseMesh, thornsGroup, warnRing);
  return { root, baseMesh, thornsGroup, warnRing, warnMat };
}

function buildMagmaGeyserMesh() {
  const root = new THREE.Group();

  const grateGeo = cachedGeometry('trap_magma_grate_v2', () =>
    mergeParts([
      { g: PRIM.cyl(8), c: 0x42333e, p: [0, 0.06, 0], s: [2.32, 0.12, 2.32] },
      { g: PRIM.cyl(8), c: 0x9e6338, p: [0, 0.11, 0], s: [2.04, 0.05, 2.04] },
      // Glowing molten core underneath grate bars
      { g: PRIM.cyl(8), c: 0xff6b24, p: [0, 0.13, 0], s: [1.62, 0.03, 1.62] },
      { g: PRIM.box(), c: 0x2c222b, p: [0, 0.16, -0.34], s: [1.46, 0.07, 0.16] },
      { g: PRIM.box(), c: 0x2c222b, p: [0, 0.16, 0], s: [1.64, 0.07, 0.16] },
      { g: PRIM.box(), c: 0x2c222b, p: [0, 0.16, 0.34], s: [1.46, 0.07, 0.16] },
    ])
  );
  const baseMesh = addOutline(new THREE.Mesh(grateGeo, createVertexToonMat()), 0.045, INK_HEX);
  baseMesh.receiveShadow = true;

  const warnMat = new THREE.MeshBasicMaterial({
    color: 0xffa630,
    transparent: true,
    opacity: 0,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  const warnRing = new THREE.Mesh(new THREE.RingGeometry(1.06, 1.36, 18), warnMat);
  warnRing.rotation.x = -Math.PI / 2;
  warnRing.position.y = 0.18;

  // Vertical molten fire pillar
  const flameGroup = new THREE.Group();
  const outerFlame = addOutline(
    new THREE.Mesh(new THREE.ConeGeometry(0.95, 3.6, 7), new THREE.MeshBasicMaterial({ color: 0xff5a1f, transparent: true, opacity: 0.88 })),
    0.05,
    INK_HEX
  );
  outerFlame.position.y = 1.8;
  const innerFlame = new THREE.Mesh(
    new THREE.ConeGeometry(0.52, 2.8, 6),
    new THREE.MeshBasicMaterial({ color: 0xffe57f, transparent: true, opacity: 0.95 })
  );
  innerFlame.position.y = 1.4;
  flameGroup.add(outerFlame, innerFlame);
  flameGroup.visible = false;

  root.add(baseMesh, warnRing, flameGroup);
  return { root, baseMesh, warnRing, warnMat, flameGroup };
}

function buildObsidianSawMesh(axis, railHalfLen) {
  const root = new THREE.Group();
  const railLen = railHalfLen * 2 + 0.8;

  // Recessed floor track rail + two bronze end-bumpers
  const railGroup = new THREE.Group();
  const track = addOutline(
    new THREE.Mesh(
      new THREE.BoxGeometry(axis === 'x' ? railLen : 0.38, 0.09, axis === 'z' ? railLen : 0.38),
      createToonMat(0x3a2e38)
    ),
    0.035,
    INK_HEX
  );
  track.position.y = 0.045;
  const groove = new THREE.Mesh(
    new THREE.BoxGeometry(axis === 'x' ? railLen - 0.3 : 0.14, 0.04, axis === 'z' ? railLen - 0.3 : 0.14),
    new THREE.MeshBasicMaterial({ color: 0x1b2633 })
  );
  groove.position.y = 0.085;

  const bumperGeo = new THREE.BoxGeometry(0.48, 0.24, 0.48);
  const bumperMat = createToonMat(0xb87442);
  const b1 = addOutline(new THREE.Mesh(bumperGeo, bumperMat), 0.036, INK_HEX);
  const b2 = addOutline(new THREE.Mesh(bumperGeo, bumperMat), 0.036, INK_HEX);
  if (axis === 'x') {
    b1.position.set(-railHalfLen - 0.32, 0.12, 0);
    b2.position.set(railHalfLen + 0.32, 0.12, 0);
  } else {
    b1.position.set(0, 0.12, -railHalfLen - 0.32);
    b2.position.set(0, 0.12, railHalfLen + 0.32);
  }
  railGroup.add(track, groove, b1, b2);

  // Chunky toothed buzzsaw disc
  const bladeGeo = cachedGeometry('trap_saw_blade_v2', () => {
    const parts = [
      { g: PRIM.cyl(10), c: 0x433548, p: [0, 0, 0], s: [1.46, 0.12, 1.46] },
      { g: PRIM.cyl(8), c: 0xd9e2ec, p: [0, 0.03, 0], s: [1.18, 0.08, 1.18] },
      { g: PRIM.cyl(6), c: 0xff8a30, p: [0, 0.09, 0], s: [0.46, 0.14, 0.46] },
    ];
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      parts.push({
        g: PRIM.cone(3),
        c: 0xf4f7fa,
        p: [Math.cos(a) * 0.78, 0.02, Math.sin(a) * 0.78],
        r: [0, -a, -Math.PI / 2],
        s: [0.30, 0.46, 0.18],
      });
    }
    return mergeParts(parts);
  });
  const blade = addOutline(new THREE.Mesh(bladeGeo, createVertexToonMat()), 0.045, INK_HEX);
  blade.position.y = 0.28;
  blade.castShadow = true;

  root.add(railGroup, blade);
  return { root, blade };
}

// ==================== NEW BIOME 1B/2B/3B PROCEDURAL 3D TRAP MESHES ====================

function buildBlizzardCrystalMesh() {
  const root = new THREE.Group();

  const baseGeo = cachedGeometry('trap_blizzard_base_v1', () =>
    mergeParts([
      { g: PRIM.cyl(8), c: 0x4b779e, p: [0, 0.14, 0], s: [1.34, 0.28, 1.34] },
      { g: PRIM.cyl(6), c: 0xaedbf5, p: [0, 0.42, 0], s: [1.02, 0.32, 1.02] },
      { g: PRIM.cone(4), c: 0x72c8f0, p: [-0.46, 0.56, 0.22], r: [0.22, 0, 0.42], s: [0.34, 0.62, 0.34] },
      { g: PRIM.cone(4), c: 0x72c8f0, p: [0.44, 0.52, -0.24], r: [-0.22, 0, -0.44], s: [0.32, 0.56, 0.32] },
    ])
  );
  const body = new THREE.Group();
  const baseMesh = addOutline(new THREE.Mesh(baseGeo, createVertexToonMat()), 0.05, INK_HEX);
  baseMesh.castShadow = true;
  baseMesh.receiveShadow = true;

  const crystalMat = createToonMat(0x7ef5ff, 0x38b6ff, 0.45);
  const crystal = addOutline(new THREE.Mesh(PRIM.octa(), crystalMat), 0.044, INK_HEX);
  crystal.scale.set(0.68, 1.18, 0.68);
  crystal.position.y = 1.48;
  body.add(baseMesh, crystal);

  // Expanding blizzard pulse warning & impact disc (radius 2.65m)
  const fillMat = new THREE.MeshBasicMaterial({
    color: 0x7ef5ff,
    transparent: true,
    opacity: 0,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  const pulseFill = new THREE.Mesh(new THREE.CircleGeometry(2.65, 28), fillMat);
  pulseFill.rotation.x = -Math.PI / 2;
  pulseFill.position.y = 0.09;
  pulseFill.scale.setScalar(0.1);

  const rimMat = new THREE.MeshBasicMaterial({
    color: 0xc2f8ff,
    transparent: true,
    opacity: 0.35,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  const pulseRim = new THREE.Mesh(new THREE.RingGeometry(2.42, 2.68, 28), rimMat);
  pulseRim.rotation.x = -Math.PI / 2;
  pulseRim.position.y = 0.10;

  const { hpBg, hpFill } = createTrapHpBar(2.38);
  root.add(body, pulseFill, pulseRim, hpBg);
  return { root, body, crystal, crystalMat, pulseFill, fillMat, pulseRim, rimMat, hpBg, hpFill };
}

function buildIcicleSealMesh() {
  const root = new THREE.Group();

  const plateGeo = cachedGeometry('trap_icicle_base_v1', () =>
    mergeParts([
      { g: PRIM.cyl(6), c: 0x5c8fb8, p: [0, 0.05, 0], s: [1.94, 0.10, 1.94] },
      { g: PRIM.cyl(6), c: 0xbce6ff, p: [0, 0.10, 0], s: [1.62, 0.04, 1.62] },
      { g: PRIM.cyl(6), c: 0x2a5678, p: [0, 0.125, 0], s: [0.58, 0.03, 0.58] },
    ])
  );
  const baseMesh = addOutline(new THREE.Mesh(plateGeo, createVertexToonMat()), 0.044, INK_HEX);
  baseMesh.receiveShadow = true;

  // 5 Jagged crystalline ice stalagmites shooting up from the frost plate!
  const spikesGeo = cachedGeometry('trap_icicle_spikes_v1', () =>
    mergeParts([
      { g: PRIM.cone(5), c: 0xe6fbff, p: [0, 0.64, 0], s: [0.58, 1.28, 0.58] },
      { g: PRIM.cone(4), c: 0x7ef5ff, p: [-0.48, 0.46, -0.34], r: [0.12, 0.4, 0.18], s: [0.40, 0.92, 0.40] },
      { g: PRIM.cone(4), c: 0x7ef5ff, p: [0.48, 0.46, -0.34], r: [0.12, 0.8, -0.18], s: [0.40, 0.92, 0.40] },
      { g: PRIM.cone(4), c: 0x5ec8f2, p: [-0.42, 0.44, 0.44], r: [-0.14, 0.2, 0.16], s: [0.38, 0.88, 0.38] },
      { g: PRIM.cone(4), c: 0x5ec8f2, p: [0.42, 0.44, 0.44], r: [-0.14, 0.6, -0.16], s: [0.38, 0.88, 0.38] },
    ])
  );
  const spikesGroup = new THREE.Group();
  const spikesMesh = addOutline(new THREE.Mesh(spikesGeo, createVertexToonMat(0x4cc9f0, 0.2)), 0.042, INK_HEX);
  spikesMesh.castShadow = true;
  spikesGroup.add(spikesMesh);
  spikesGroup.position.y = -0.96;
  spikesGroup.visible = false;

  const warnMat = new THREE.MeshBasicMaterial({
    color: 0x62e5ff,
    transparent: true,
    opacity: 0,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  const warnRing = new THREE.Mesh(new THREE.RingGeometry(0.96, 1.22, 6), warnMat);
  warnRing.rotation.x = -Math.PI / 2;
  warnRing.position.y = 0.13;

  root.add(baseMesh, spikesGroup, warnRing);
  return { root, body: baseMesh, spikesGroup, warnRing, warnMat };
}

function buildCursedTombstoneMesh() {
  const root = new THREE.Group();

  const stoneGeo = cachedGeometry('trap_tombstone_v1', () =>
    mergeParts([
      { g: PRIM.box(), c: 0x3b4357, p: [0, 0.14, 0], s: [1.34, 0.28, 0.92] },
      { g: PRIM.box(), c: 0x737e96, p: [0, 0.84, 0], s: [1.02, 1.16, 0.54] },
      { g: PRIM.cyl(6), c: 0x737e96, p: [0, 1.40, 0], r: [Math.PI / 2, 0, 0], s: [0.98, 0.54, 0.62] },
      // Glowing carved funerary rune cross on both faces
      { g: PRIM.box(), c: 0x5cf2c8, p: [0, 0.92, 0.28], s: [0.16, 0.64, 0.06] },
      { g: PRIM.box(), c: 0x5cf2c8, p: [0, 1.04, 0.28], s: [0.46, 0.15, 0.06] },
      { g: PRIM.box(), c: 0x5cf2c8, p: [0, 0.92, -0.28], s: [0.16, 0.64, 0.06] },
      { g: PRIM.box(), c: 0x5cf2c8, p: [0, 1.04, -0.28], s: [0.46, 0.15, 0.06] },
    ])
  );
  const body = new THREE.Group();
  const stoneMesh = addOutline(new THREE.Mesh(stoneGeo, createVertexToonMat()), 0.052, INK_HEX);
  stoneMesh.castShadow = true;
  stoneMesh.receiveShadow = true;

  const orbMat = createToonMat(0x5cf2c8, 0x2ed9a8, 0.45);
  const orb = addOutline(new THREE.Mesh(PRIM.octa(), orbMat), 0.04, INK_HEX);
  orb.scale.set(0.46, 0.58, 0.46);
  orb.position.set(0, 1.98, 0);
  body.add(stoneMesh, orb);

  // 4-way floor telegraph cross (+ / × alternating before each spectral volley!)
  const crossGroup = new THREE.Group();
  crossGroup.position.y = 0.12;
  const aimMat = new THREE.MeshBasicMaterial({
    color: 0x5cf2c8,
    transparent: true,
    opacity: 0,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  const barA = new THREE.Mesh(new THREE.PlaneGeometry(7.2, 0.22), aimMat);
  barA.rotation.x = -Math.PI / 2;
  const barB = new THREE.Mesh(new THREE.PlaneGeometry(0.22, 7.2), aimMat);
  barB.rotation.x = -Math.PI / 2;
  crossGroup.add(barA, barB);

  const { hpBg, hpFill } = createTrapHpBar(2.45);
  root.add(body, crossGroup, hpBg);
  return { root, body, orb, orbMat, crossGroup, aimMat, hpBg, hpFill };
}

function buildGraveHandsMesh() {
  const root = new THREE.Group();

  const moundGeo = cachedGeometry('trap_grave_base_v1', () =>
    mergeParts([
      { g: PRIM.cyl(8), c: 0x3b354a, p: [0, 0.045, 0], s: [2.24, 0.09, 2.24] },
      { g: PRIM.cyl(8), c: 0x292536, p: [0, 0.09, 0], s: [1.74, 0.04, 1.74] },
      { g: PRIM.box(), c: 0xe2dbca, p: [-0.46, 0.12, 0.34], r: [0, 0.6, 0], s: [0.46, 0.09, 0.14] },
      { g: PRIM.box(), c: 0xe2dbca, p: [0.44, 0.12, -0.30], r: [0, -0.4, 0], s: [0.42, 0.09, 0.14] },
    ])
  );
  const baseMesh = addOutline(new THREE.Mesh(moundGeo, createVertexToonMat()), 0.042, INK_HEX);
  baseMesh.receiveShadow = true;

  // Skeletal arms & bony claws bursting out of the grave soil!
  const clawsGeo = cachedGeometry('trap_grave_claws_v1', () => {
    const bone = 0xeae3d2;
    const wisp = 0x5cf2c8;
    const parts = [];
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2;
      const r = i === 0 ? 0.12 : 0.60;
      const px = Math.cos(a) * r;
      const pz = Math.sin(a) * r;
      // Forearm bone + hooked spectral claw tip
      parts.push({
        g: PRIM.cyl(5),
        c: bone,
        p: [px, 0.42, pz],
        r: [Math.sin(a) * 0.22, a, -Math.cos(a) * 0.22],
        s: [0.22, 0.78, 0.22],
      });
      parts.push({
        g: PRIM.cone(4),
        c: i % 2 === 0 ? wisp : bone,
        p: [px * 0.85, 0.84, pz * 0.85],
        r: [-Math.sin(a) * 0.45, a, Math.cos(a) * 0.45],
        s: [0.28, 0.42, 0.28],
      });
    }
    return mergeParts(parts);
  });
  const clawsGroup = new THREE.Group();
  const clawsMesh = addOutline(new THREE.Mesh(clawsGeo, createVertexToonMat(0x38d9a9, 0.15)), 0.042, INK_HEX);
  clawsGroup.add(clawsMesh);
  clawsGroup.position.y = -0.84;
  clawsGroup.visible = false;

  const warnMat = new THREE.MeshBasicMaterial({
    color: 0x5cf2c8,
    transparent: true,
    opacity: 0,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  const warnRing = new THREE.Mesh(new THREE.RingGeometry(1.06, 1.30, 16), warnMat);
  warnRing.rotation.x = -Math.PI / 2;
  warnRing.position.y = 0.11;

  root.add(baseMesh, clawsGroup, warnRing);
  return { root, baseMesh, clawsGroup, warnRing, warnMat };
}

function buildDualLaserTurretMesh() {
  const root = new THREE.Group();

  const pedGeo = cachedGeometry('trap_dual_laser_base_v1', () =>
    mergeParts([
      { g: PRIM.cyl(8), c: 0x2b324d, p: [0, 0.16, 0], s: [1.34, 0.32, 1.34] },
      { g: PRIM.cyl(6), c: 0x4e5b82, p: [0, 0.68, 0], s: [0.90, 0.82, 0.90] },
      { g: PRIM.cyl(8), c: 0x4ceeff, p: [0, 1.12, 0], s: [1.06, 0.14, 1.06] },
    ])
  );
  const body = new THREE.Group();
  const pedMesh = addOutline(new THREE.Mesh(pedGeo, createVertexToonMat()), 0.052, INK_HEX);
  pedMesh.castShadow = true;
  pedMesh.receiveShadow = true;

  // Rotating dual-nozzle emitter head
  const headMat = createToonMat(0xff4fd8, 0xff2eb8, 0.5);
  const emitterHead = new THREE.Group();
  emitterHead.position.y = 1.44;
  const coreOrb = addOutline(new THREE.Mesh(PRIM.octa(), headMat), 0.042, INK_HEX);
  coreOrb.scale.set(0.70, 0.66, 0.70);
  const barrelMesh = addOutline(
    new THREE.Mesh(
      cachedGeometry('trap_dual_laser_barrels_v1', () =>
        mergeParts([
          { g: PRIM.box(), c: 0x2f3859, p: [0.44, 0, 0], s: [0.46, 0.28, 0.32] },
          { g: PRIM.box(), c: 0x2f3859, p: [-0.44, 0, 0], s: [0.46, 0.28, 0.32] },
          { g: PRIM.box(), c: 0x4ceeff, p: [0.66, 0, 0], s: [0.10, 0.20, 0.24] },
          { g: PRIM.box(), c: 0x4ceeff, p: [-0.66, 0, 0], s: [0.10, 0.20, 0.24] },
        ])
      ),
      createVertexToonMat()
    ),
    0.038,
    INK_HEX
  );
  emitterHead.add(coreOrb, barrelMesh);
  body.add(pedMesh, emitterHead);

  // Two opposite raymarched neon plasma beams (+X and -X in local beamGroup)
  const makeBeamArm = (dirSign) => {
    const outerGeo = new THREE.PlaneGeometry(1, 0.46);
    outerGeo.rotateX(-Math.PI / 2);
    outerGeo.translate(0.5 * dirSign, 0, 0);
    const outerMat = new THREE.MeshBasicMaterial({
      color: 0xff4fd8,
      transparent: true,
      opacity: 0.62,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    const outer = new THREE.Mesh(outerGeo, outerMat);

    const coreGeo = new THREE.PlaneGeometry(1, 0.16);
    coreGeo.rotateX(-Math.PI / 2);
    coreGeo.translate(0.5 * dirSign, 0.03, 0);
    const coreMat = new THREE.MeshBasicMaterial({
      color: 0xb8fbff,
      transparent: true,
      opacity: 0.96,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    const core = new THREE.Mesh(coreGeo, coreMat);
    return { outer, core };
  };

  const beamGroup = new THREE.Group();
  beamGroup.position.y = 0.96;
  const armA = makeBeamArm(1);
  const armB = makeBeamArm(-1);
  beamGroup.add(armA.outer, armA.core, armB.outer, armB.core);

  const { hpBg, hpFill } = createTrapHpBar(2.38);
  root.add(body, beamGroup, hpBg);
  return {
    root,
    body,
    emitterHead,
    headMat,
    beamGroup,
    outerBeamA: armA.outer,
    coreBeamA: armA.core,
    outerBeamB: armB.outer,
    coreBeamB: armB.core,
    hpBg,
    hpFill,
  };
}

function buildEmpMineMesh() {
  const root = new THREE.Group();

  const plateGeo = cachedGeometry('trap_emp_plate_v1', () =>
    mergeParts([
      { g: PRIM.cyl(6), c: 0x2b324d, p: [0, 0.055, 0], s: [1.66, 0.11, 1.66] },
      { g: PRIM.cyl(6), c: 0x52618c, p: [0, 0.115, 0], s: [1.28, 0.05, 1.28] },
      { g: PRIM.torus(6, 0.10), c: 0xff4fd8, p: [0, 0.14, 0], r: [Math.PI / 2, 0, 0], s: [1.14, 1.14, 1.14] },
    ])
  );
  const body = new THREE.Group();
  const plateMesh = addOutline(new THREE.Mesh(plateGeo, createVertexToonMat()), 0.042, INK_HEX);
  plateMesh.receiveShadow = true;

  const coreMat = createToonMat(0x4ceeff, 0x26d0ff, 0.55);
  const core = addOutline(new THREE.Mesh(PRIM.ico0(), coreMat), 0.036, INK_HEX);
  core.scale.set(0.50, 0.42, 0.50);
  core.position.y = 0.30;
  body.add(plateMesh, core);

  const ringMat = new THREE.MeshBasicMaterial({
    color: 0x4ceeff,
    transparent: true,
    opacity: 0.48,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  const dangerRing = new THREE.Mesh(new THREE.RingGeometry(0.84, 1.05, 18), ringMat);
  dangerRing.rotation.x = -Math.PI / 2;
  dangerRing.position.y = 0.12;

  const blastMat = new THREE.MeshBasicMaterial({
    color: 0x4ceeff,
    transparent: true,
    opacity: 0,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  const blastPreview = new THREE.Mesh(new THREE.RingGeometry(2.60, 2.92, 28), blastMat);
  blastPreview.rotation.x = -Math.PI / 2;
  blastPreview.position.y = 0.11;

  const scorchMat = new THREE.MeshBasicMaterial({
    color: 0x161d2e,
    transparent: true,
    opacity: 0.56,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  const scorch = new THREE.Mesh(new THREE.CircleGeometry(1.12, 12), scorchMat);
  scorch.rotation.x = -Math.PI / 2;
  scorch.position.y = 0.04;
  scorch.visible = false;

  const { hpBg, hpFill } = createTrapHpBar(1.15);
  root.add(body, dangerRing, blastPreview, scorch, hpBg);
  return { root, body, core, coreMat, dangerRing, ringMat, blastPreview, blastMat, scorch, hpBg, hpFill };
}

function buildUnstableRuneMesh(element) {
  const root = new THREE.Group();

  const pal =
    element === 'fire'
      ? { base: 0x452d36, inlay: 0xff6b2b, crystal: 0xff5400, em: 0xff3b00, ring: 0xffe066, aura: 0xff7b29, scorch: 0x2b1b1e }
      : element === 'ice'
      ? { base: 0x354d69, inlay: 0x7ef5ff, crystal: 0x8ef7ff, em: 0x38b6ff, ring: 0xd9fbff, aura: 0x7ef5ff, scorch: 0x23445e }
      : element === 'poison'
      ? { base: 0x2d3f3a, inlay: 0x56f07a, crystal: 0x4ae874, em: 0x2ec45c, ring: 0xc77dff, aura: 0x56f07a, scorch: 0x1e332c }
      : { base: 0x2f3759, inlay: 0x38d9ff, crystal: 0x4ceeff, em: 0x26b6ff, ring: 0xffe57f, aura: 0x4ceeff, scorch: 0x1d2642 };

  const pedGeo = cachedGeometry(`trap_unstable_rune_ped_${element}_v1`, () =>
    mergeParts([
      { g: PRIM.cyl(6), c: pal.base, p: [0, 0.06, 0], s: [1.56, 0.12, 1.56] },
      { g: PRIM.cyl(6), c: pal.inlay, p: [0, 0.125, 0], s: [1.14, 0.04, 1.14] },
      { g: PRIM.cyl(6), c: 0x1b2633, p: [0, 0.148, 0], s: [0.76, 0.025, 0.76] },
    ])
  );
  const body = new THREE.Group();
  const pedMesh = addOutline(new THREE.Mesh(pedGeo, createVertexToonMat()), 0.044, INK_HEX);
  pedMesh.receiveShadow = true;

  // Hovering elemental crystal core + tilted orbiting rune ring (clearly shootable & distinct from proximity mines!)
  const crystalGroup = new THREE.Group();
  crystalGroup.position.y = 0.78;
  const crystalMat = createToonMat(pal.crystal, pal.em, 0.55);
  let crystalMesh;
  if (element === 'poison') {
    const clusterGeo = cachedGeometry('trap_unstable_poison_core_v1', () =>
      mergeParts([
        { g: PRIM.ico0(), c: 0x4ae874, p: [0, 0, 0], s: [0.58, 0.58, 0.58] },
        { g: PRIM.ico0(), c: 0xb75cff, p: [0.24, 0.18, 0.16], s: [0.28, 0.28, 0.28] },
        { g: PRIM.ico0(), c: 0xb75cff, p: [-0.22, -0.14, -0.18], s: [0.26, 0.26, 0.26] },
      ])
    );
    crystalMesh = addOutline(new THREE.Mesh(clusterGeo, createVertexToonMat(pal.em, 0.35)), 0.04, INK_HEX);
  } else if (element === 'ice') {
    crystalMesh = addOutline(new THREE.Mesh(PRIM.cyl(6), crystalMat), 0.042, INK_HEX);
    crystalMesh.scale.set(0.46, 0.96, 0.46);
  } else if (element === 'thunder') {
    const boltGeo = cachedGeometry('trap_unstable_thunder_core_v1', () =>
      mergeParts([
        { g: PRIM.octa(), c: 0x4ceeff, p: [0, 0.12, 0], s: [0.46, 0.88, 0.46] },
        { g: PRIM.octa(), c: 0xffe57f, p: [0, -0.18, 0], r: [0, Math.PI / 4, 0], s: [0.54, 0.48, 0.54] },
      ])
    );
    crystalMesh = addOutline(new THREE.Mesh(boltGeo, createVertexToonMat(0xffe57f, 0.35)), 0.04, INK_HEX);
  } else {
    // Fire crystal: faceted flame octahedron + golden inner spire
    const fireGeo = cachedGeometry('trap_unstable_fire_core_v1', () =>
      mergeParts([
        { g: PRIM.octa(), c: 0xff5400, p: [0, 0, 0], s: [0.54, 0.94, 0.54] },
        { g: PRIM.cone(5), c: 0xffe066, p: [0, 0.26, 0], s: [0.34, 0.56, 0.34] },
      ])
    );
    crystalMesh = addOutline(new THREE.Mesh(fireGeo, createVertexToonMat(0xff5400, 0.4)), 0.04, INK_HEX);
  }

  const orbitRingMat = new THREE.MeshBasicMaterial({ color: pal.ring });
  const orbitRing = addOutline(new THREE.Mesh(new THREE.TorusGeometry(0.56, 0.055, 5, 12), orbitRingMat), 0.025, INK_HEX);
  orbitRing.rotation.x = Math.PI / 3;
  crystalGroup.add(crystalMesh, orbitRing);
  body.add(pedMesh, crystalGroup);

  const auraMat = new THREE.MeshBasicMaterial({
    color: pal.aura,
    transparent: true,
    opacity: 0.42,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  const auraRing = new THREE.Mesh(new THREE.RingGeometry(0.84, 1.04, 18), auraMat);
  auraRing.rotation.x = -Math.PI / 2;
  auraRing.position.y = 0.13;

  const scorchMat = new THREE.MeshBasicMaterial({
    color: pal.scorch,
    transparent: true,
    opacity: 0.46,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  const scorch = new THREE.Mesh(new THREE.CircleGeometry(1.06, 12), scorchMat);
  scorch.rotation.x = -Math.PI / 2;
  scorch.position.y = 0.04;
  scorch.visible = false;

  const { hpBg, hpFill } = createTrapHpBar(1.62);
  root.add(body, auraRing, scorch, hpBg);
  return { root, body, crystalGroup, orbitRing, auraRing, auraMat, scorch, hpBg, hpFill };
}

const FLUX_ELEMENTS = ['fire', 'ice', 'poison', 'thunder'];
const FLUX_PALETTES = {
  fire: { main: 0xff6224, em: 0xff3b00, ring: 0xffb740, label: '🔥 ¡FLUJO ÍGNEO!' },
  ice: { main: 0x7ef5ff, em: 0x26c6ff, ring: 0xd6fbff, label: '❄️ ¡FLUJO GLACIAL!' },
  poison: { main: 0x56f07a, em: 0x1fc44d, ring: 0xb75cff, label: '☠️ ¡FLUJO TÓXICO!' },
  thunder: { main: 0x4ceeff, em: 0xffe57f, ring: 0xffe57f, label: '⚡ ¡FLUJO VOLTAICO!' },
};

function buildRuneCatalystPillarMesh() {
  const root = new THREE.Group();
  const baseGeo = cachedGeometry('trap_catalyst_pillar_base_v1', () =>
    mergeParts([
      { g: PRIM.cyl(8), c: 0x222036, p: [0, 0.22, 0], s: [0.68, 0.44, 0.68] },
      { g: PRIM.cyl(8), c: 0xd9a84e, p: [0, 0.48, 0], s: [0.56, 0.12, 0.56] },
      { g: PRIM.cyl(6), c: 0x2e2a4a, p: [0, 1.06, 0], s: [0.38, 1.08, 0.38] },
      { g: PRIM.cyl(6), c: 0xd9a84e, p: [0, 1.62, 0], s: [0.46, 0.14, 0.46] },
      // 4 brass tuning fins around shaft
      { g: PRIM.box(), c: 0xf4cc6e, p: [0.36, 1.04, 0], s: [0.1, 0.68, 0.14] },
      { g: PRIM.box(), c: 0xf4cc6e, p: [-0.36, 1.04, 0], s: [0.1, 0.68, 0.14] },
      { g: PRIM.box(), c: 0xf4cc6e, p: [0, 1.04, 0.36], s: [0.14, 0.68, 0.1] },
      { g: PRIM.box(), c: 0xf4cc6e, p: [0, 1.04, -0.36], s: [0.14, 0.68, 0.1] },
    ])
  );
  const pillarMesh = addOutline(new THREE.Mesh(baseGeo, createVertexToonMat(0x1f1930, 0.15)), 0.042, INK_HEX);

  const prismGroup = new THREE.Group();
  prismGroup.position.set(0, 2.22, 0);
  const prismMat = createToonMat(0x52f2c8, 0x35d49f, 0.55);
  const prismMesh = addOutline(new THREE.Mesh(PRIM.octa(), prismMat), 0.042, INK_HEX);
  prismMesh.scale.set(0.46, 0.78, 0.46);
  const haloMat = new THREE.MeshBasicMaterial({ color: 0xf4cc6e });
  const haloRing = addOutline(new THREE.Mesh(new THREE.TorusGeometry(0.62, 0.05, 5, 14), haloMat), 0.024, INK_HEX);
  haloRing.rotation.x = Math.PI / 2.6;
  prismGroup.add(prismMesh, haloRing);

  // Outer 5.5m catalyst reach indicator ring (shows which Unstable Runes will chain-detonate!)
  const reachMat = new THREE.MeshBasicMaterial({
    color: 0x52f2c8,
    transparent: true,
    opacity: 0.16,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  const reachRing = new THREE.Mesh(new THREE.RingGeometry(5.32, 5.5, 32), reachMat);
  reachRing.rotation.x = -Math.PI / 2;
  reachRing.position.y = 0.06;

  // Inner pulse fill disc that expands during windup
  const pulseFillMat = new THREE.MeshBasicMaterial({
    color: 0xf4cc6e,
    transparent: true,
    opacity: 0,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  const pulseFill = new THREE.Mesh(new THREE.CircleGeometry(2.1, 20), pulseFillMat);
  pulseFill.rotation.x = -Math.PI / 2;
  pulseFill.position.y = 0.08;

  const { hpBg, hpFill } = createTrapHpBar(2.96);
  root.add(pillarMesh, prismGroup, reachRing, pulseFill, hpBg);
  return { root, prismGroup, prismMat, haloRing, reachRing, reachMat, pulseFill, pulseFillMat, hpBg, hpFill };
}

function buildElementalFluxRiftMesh() {
  const root = new THREE.Group();
  const frameGeo = cachedGeometry('trap_flux_rift_frame_v1', () =>
    mergeParts([
      { g: PRIM.cyl(8), c: 0x1a172b, p: [0, 0.05, 0], s: [0.96, 0.1, 0.96] },
      { g: PRIM.cyl(8), c: 0x2e2847, p: [0, 0.09, 0], s: [0.84, 0.06, 0.84] },
      // 4 brass elemental notches N/S/E/W
      { g: PRIM.box(), c: 0xd9a84e, p: [0.78, 0.14, 0], s: [0.24, 0.12, 0.16] },
      { g: PRIM.box(), c: 0xd9a84e, p: [-0.78, 0.14, 0], s: [0.24, 0.12, 0.16] },
      { g: PRIM.box(), c: 0xd9a84e, p: [0, 0.14, 0.78], s: [0.16, 0.12, 0.24] },
      { g: PRIM.box(), c: 0xd9a84e, p: [0, 0.14, -0.78], s: [0.16, 0.12, 0.24] },
    ])
  );
  const frameMesh = addOutline(new THREE.Mesh(frameGeo, createVertexToonMat(0x161224, 0.12)), 0.035, INK_HEX);

  const coreMat = createToonMat(0xff6224, 0xff3b00, 0.65);
  const coreCrystal = addOutline(new THREE.Mesh(PRIM.octa(), coreMat), 0.036, INK_HEX);
  coreCrystal.position.set(0, 0.36, 0);
  coreCrystal.scale.set(0.36, 0.56, 0.36);

  const outerRimMat = new THREE.MeshBasicMaterial({
    color: 0xffb740,
    transparent: true,
    opacity: 0.42,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  const outerRim = new THREE.Mesh(new THREE.RingGeometry(2.38, 2.56, 24), outerRimMat);
  outerRim.rotation.x = -Math.PI / 2;
  outerRim.position.y = 0.07;

  const fillMat = new THREE.MeshBasicMaterial({
    color: 0xff6224,
    transparent: true,
    opacity: 0,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  const fillDisc = new THREE.Mesh(new THREE.CircleGeometry(2.45, 24), fillMat);
  fillDisc.rotation.x = -Math.PI / 2;
  fillDisc.position.y = 0.06;

  root.add(frameMesh, coreCrystal, outerRim, fillDisc);
  return { root, coreCrystal, coreMat, outerRim, outerRimMat, fillDisc, fillMat };
}

// ==================== NEW BIOME 1C / 2C / 3C PROCEDURAL 3D TRAP MESHES ====================

function buildScarabObeliskMesh() {
  const root = new THREE.Group();

  const pedGeo = cachedGeometry('trap_scarab_obelisk_v1', () =>
    mergeParts([
      { g: PRIM.box(), c: 0x9e6424, p: [0, 0.14, 0], s: [1.32, 0.28, 1.32] },
      { g: PRIM.box(), c: 0xd99b43, p: [0, 0.34, 0], s: [1.10, 0.16, 1.10] },
      // Tapering sandstone obelisk shaft + gilded lapis collar
      { g: PRIM.cyl(4, 0.34, 0.56), c: 0xe8c479, p: [0, 1.02, 0], r: [0, Math.PI / 4, 0], s: [1.14, 1.24, 1.14] },
      { g: PRIM.box(), c: 0x2889b0, p: [0, 1.44, 0], s: [0.76, 0.14, 0.76] },
      // Golden pyramidion cap
      { g: PRIM.cone(4), c: 0xf2c14e, p: [0, 1.78, 0], r: [0, Math.PI / 4, 0], s: [0.78, 0.54, 0.78] },
    ])
  );
  const body = new THREE.Group();
  const pedMesh = addOutline(new THREE.Mesh(pedGeo, createVertexToonMat()), 0.052, INK_HEX);
  pedMesh.castShadow = true;
  pedMesh.receiveShadow = true;

  // Hovering solar-lapis scarab orb atop obelisk
  const scarabMat = createToonMat(0xffc83b, 0xff7b1c, 0.45);
  const scarab = addOutline(new THREE.Mesh(PRIM.octa(), scarabMat), 0.042, INK_HEX);
  scarab.scale.set(0.48, 0.56, 0.48);
  scarab.position.set(0, 2.26, 0);
  body.add(pedMesh, scarab);

  // 4-way alternating solar cross floor telegraph (+ / ×)
  const crossGroup = new THREE.Group();
  crossGroup.position.y = 0.12;
  const aimMat = new THREE.MeshBasicMaterial({
    color: 0xffb740,
    transparent: true,
    opacity: 0,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  const barA = new THREE.Mesh(new THREE.PlaneGeometry(7.0, 0.22), aimMat);
  barA.rotation.x = -Math.PI / 2;
  const barB = new THREE.Mesh(new THREE.PlaneGeometry(0.22, 7.0), aimMat);
  barB.rotation.x = -Math.PI / 2;
  crossGroup.add(barA, barB);

  const { hpBg, hpFill } = createTrapHpBar(2.72);
  root.add(body, crossGroup, hpBg);
  return { root, body, scarab, scarabMat, crossGroup, aimMat, hpBg, hpFill };
}

function buildQuicksandVortexMesh() {
  const root = new THREE.Group();

  const rimGeo = cachedGeometry('trap_quicksand_rim_v1', () =>
    mergeParts([
      { g: PRIM.cyl(10), c: 0xb57834, p: [0, 0.045, 0], s: [3.16, 0.09, 3.16] },
      { g: PRIM.cyl(10), c: 0xd99b43, p: [0, 0.085, 0], s: [2.62, 0.04, 2.62] },
      { g: PRIM.cyl(10), c: 0x7a471b, p: [0, 0.105, 0], s: [1.46, 0.03, 1.46] },
      { g: PRIM.cyl(8), c: 0x3b2214, p: [0, 0.118, 0], s: [0.68, 0.02, 0.68] },
    ])
  );
  const baseMesh = addOutline(new THREE.Mesh(rimGeo, createVertexToonMat()), 0.04, INK_HEX);
  baseMesh.receiveShadow = true;

  // Swirling inner spiral ring visual
  const swirlGroup = new THREE.Group();
  swirlGroup.position.y = 0.13;
  const swirlMat = new THREE.MeshBasicMaterial({
    color: 0xffe599,
    transparent: true,
    opacity: 0.56,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  const ring1 = new THREE.Mesh(new THREE.RingGeometry(0.95, 1.24, 16, 1, 0, Math.PI * 1.45), swirlMat);
  ring1.rotation.x = -Math.PI / 2;
  const ring2 = new THREE.Mesh(new THREE.RingGeometry(0.45, 0.68, 12, 1, Math.PI, Math.PI * 1.35), swirlMat);
  ring2.rotation.x = -Math.PI / 2;
  swirlGroup.add(ring1, ring2);

  // Pull reach indicator + burst fill
  const warnMat = new THREE.MeshBasicMaterial({
    color: 0xffb740,
    transparent: true,
    opacity: 0.28,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  const warnRing = new THREE.Mesh(new THREE.RingGeometry(2.15, 2.38, 24), warnMat);
  warnRing.rotation.x = -Math.PI / 2;
  warnRing.position.y = 0.09;

  const burstMat = new THREE.MeshBasicMaterial({
    color: 0xffd15c,
    transparent: true,
    opacity: 0,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  const burstFill = new THREE.Mesh(new THREE.CircleGeometry(1.52, 20), burstMat);
  burstFill.rotation.x = -Math.PI / 2;
  burstFill.position.y = 0.14;

  root.add(baseMesh, swirlGroup, warnRing, burstFill);
  return { root, baseMesh, swirlGroup, swirlMat, warnRing, warnMat, burstFill, burstMat };
}

function buildAbyssalPearlTurretMesh() {
  const root = new THREE.Group();

  const pedGeo = cachedGeometry('trap_pearl_turret_v1', () =>
    mergeParts([
      { g: PRIM.cyl(8), c: 0x1a546b, p: [0, 0.14, 0], s: [1.38, 0.28, 1.38] },
      { g: PRIM.cyl(8), c: 0xf2c14e, p: [0, 0.34, 0], s: [1.10, 0.14, 1.10] },
      // Ornate open giant clam lower & upper shells
      { g: PRIM.cyl(8, 0.72, 0.42), c: 0x3b8ea5, p: [0, 0.68, 0], s: [1.26, 0.52, 1.18] },
      { g: PRIM.cone(6), c: 0xff6b8b, p: [-0.52, 0.56, 0.26], r: [0.18, 0, 0.38], s: [0.30, 0.54, 0.30] },
      { g: PRIM.cone(6), c: 0xff6b8b, p: [0.52, 0.56, -0.22], r: [-0.18, 0, -0.38], s: [0.28, 0.50, 0.28] },
    ])
  );
  const body = new THREE.Group();
  const pedMesh = addOutline(new THREE.Mesh(pedGeo, createVertexToonMat()), 0.052, INK_HEX);
  pedMesh.castShadow = true;
  pedMesh.receiveShadow = true;

  // Rotating shell lid & luminous Abyssal Pearl core
  const turretHead = new THREE.Group();
  turretHead.position.y = 1.24;
  const pearlMat = createToonMat(0x8ef7ff, 0x38d9ff, 0.55);
  const pearl = addOutline(new THREE.Mesh(PRIM.ico1(), pearlMat), 0.044, INK_HEX);
  pearl.scale.setScalar(0.62);
  const crest = addOutline(
    new THREE.Mesh(
      cachedGeometry('trap_pearl_crest_v1', () =>
        mergeParts([
          { g: PRIM.box(), c: 0x3b8ea5, p: [-0.26, 0.28, 0], r: [0, 0, 0.46], s: [0.68, 0.16, 0.92] },
          { g: PRIM.box(), c: 0xf2c14e, p: [-0.46, 0.44, 0], r: [0, 0, 0.46], s: [0.16, 0.12, 0.96] },
        ])
      ),
      createVertexToonMat()
    ),
    0.036,
    INK_HEX
  );
  turretHead.add(pearl, crest);
  body.add(pedMesh, turretHead);

  // Aimed 3-way floor telegraph fan along +X
  const aimGroup = new THREE.Group();
  aimGroup.position.y = 0.13;
  const aimMat = new THREE.MeshBasicMaterial({
    color: 0x63f5d0,
    transparent: true,
    opacity: 0,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  for (const off of [-0.34, 0, 0.34]) {
    const rayGeo = new THREE.PlaneGeometry(5.8, 0.18);
    rayGeo.rotateX(-Math.PI / 2);
    rayGeo.translate(2.9, 0, 0);
    const ray = new THREE.Mesh(rayGeo, aimMat);
    ray.rotation.y = -off;
    aimGroup.add(ray);
  }

  const { hpBg, hpFill } = createTrapHpBar(2.35);
  root.add(body, aimGroup, hpBg);
  return { root, body, turretHead, pearl, pearlMat, aimGroup, aimMat, hpBg, hpFill };
}

function buildTidalGeyserMesh() {
  const root = new THREE.Group();

  const ventGeo = cachedGeometry('trap_tidal_geyser_v1', () =>
    mergeParts([
      { g: PRIM.cyl(8), c: 0x1b546b, p: [0, 0.06, 0], s: [2.42, 0.12, 2.42] },
      { g: PRIM.cyl(8), c: 0xf2c14e, p: [0, 0.11, 0], s: [2.08, 0.05, 2.08] },
      { g: PRIM.cyl(8), c: 0x1c86ba, p: [0, 0.13, 0], s: [1.62, 0.04, 1.62] },
      // Coral rim nodules around the ocean vent
      { g: PRIM.cone(5), c: 0xff6b8b, p: [-0.88, 0.24, 0.42], r: [0.2, 0, 0.35], s: [0.34, 0.44, 0.34] },
      { g: PRIM.cone(5), c: 0xffb76b, p: [0.84, 0.22, -0.46], r: [-0.2, 0, -0.35], s: [0.32, 0.40, 0.32] },
      { g: PRIM.cone(5), c: 0x63f5d0, p: [0.22, 0.22, 0.90], r: [-0.3, 0, 0.1], s: [0.28, 0.38, 0.28] },
    ])
  );
  const baseMesh = addOutline(new THREE.Mesh(ventGeo, createVertexToonMat()), 0.044, INK_HEX);
  baseMesh.receiveShadow = true;

  const warnMat = new THREE.MeshBasicMaterial({
    color: 0x63f5d0,
    transparent: true,
    opacity: 0,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  const warnRing = new THREE.Mesh(new THREE.RingGeometry(1.12, 1.44, 20), warnMat);
  warnRing.rotation.x = -Math.PI / 2;
  warnRing.position.y = 0.17;

  // Vertical tidal water spout column shown during eruption
  const spoutGroup = new THREE.Group();
  const outerSpout = addOutline(
    new THREE.Mesh(
      new THREE.CylinderGeometry(0.68, 1.02, 4.0, 8, 1, true),
      new THREE.MeshBasicMaterial({ color: 0x36c5e8, transparent: true, opacity: 0.78, side: THREE.DoubleSide })
    ),
    0.045,
    INK_HEX
  );
  outerSpout.position.y = 2.0;
  const innerSpout = new THREE.Mesh(
    new THREE.CylinderGeometry(0.38, 0.56, 4.2, 7),
    new THREE.MeshBasicMaterial({ color: 0xd6fbff, transparent: true, opacity: 0.92 })
  );
  innerSpout.position.y = 2.1;
  const foamCap = new THREE.Mesh(
    new THREE.IcosahedronGeometry(0.86, 0),
    new THREE.MeshBasicMaterial({ color: 0xeaffff, transparent: true, opacity: 0.9 })
  );
  foamCap.position.y = 3.95;
  spoutGroup.add(outerSpout, innerSpout, foamCap);
  spoutGroup.visible = false;

  root.add(baseMesh, warnRing, spoutGroup);
  return { root, baseMesh, warnRing, warnMat, spoutGroup };
}

function buildKitsuneLanternMesh() {
  const root = new THREE.Group();

  // Traditional Japanese vermilion-gold Tōrō stone shrine lantern!
  const lanternGeo = cachedGeometry('trap_kitsune_lantern_v1', () =>
    mergeParts([
      { g: PRIM.box(), c: 0x3b2c38, p: [0, 0.14, 0], s: [1.26, 0.28, 1.26] },
      { g: PRIM.cyl(6), c: 0xb83b4a, p: [0, 0.64, 0], s: [0.58, 0.80, 0.58] },
      { g: PRIM.box(), c: 0xf2c14e, p: [0, 1.06, 0], s: [1.06, 0.14, 1.06] },
      // 4 slim lacquer corner posts framing the spirit firebox
      { g: PRIM.box(), c: 0xb83b4a, p: [-0.36, 1.38, -0.36], s: [0.14, 0.54, 0.14] },
      { g: PRIM.box(), c: 0xb83b4a, p: [0.36, 1.38, -0.36], s: [0.14, 0.54, 0.14] },
      { g: PRIM.box(), c: 0xb83b4a, p: [-0.36, 1.38, 0.36], s: [0.14, 0.54, 0.14] },
      { g: PRIM.box(), c: 0xb83b4a, p: [0.36, 1.38, 0.36], s: [0.14, 0.54, 0.14] },
      // Curved pagoda roof + golden lotus finial
      { g: PRIM.cone(4), c: 0x2e2133, p: [0, 1.88, 0], r: [0, Math.PI / 4, 0], s: [1.62, 0.54, 1.62] },
      { g: PRIM.box(), c: 0xf2c14e, p: [0, 1.66, 0], s: [1.34, 0.08, 1.34] },
      { g: PRIM.octa(), c: 0xf2c14e, p: [0, 2.26, 0], s: [0.32, 0.38, 0.32] },
    ])
  );
  const body = new THREE.Group();
  const lanternMesh = addOutline(new THREE.Mesh(lanternGeo, createVertexToonMat()), 0.05, INK_HEX);
  lanternMesh.castShadow = true;
  lanternMesh.receiveShadow = true;

  // Floating Kitsune fox-fire core inside the firebox
  const flameMat = createToonMat(0xff6b35, 0xff3b1f, 0.65);
  const flame = addOutline(new THREE.Mesh(PRIM.octa(), flameMat), 0.036, INK_HEX);
  flame.scale.set(0.42, 0.56, 0.42);
  flame.position.set(0, 1.38, 0);
  body.add(lanternMesh, flame);

  const auraMat = new THREE.MeshBasicMaterial({
    color: 0xff6b35,
    transparent: true,
    opacity: 0.30,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  const auraRing = new THREE.Mesh(new THREE.RingGeometry(0.95, 1.22, 18), auraMat);
  auraRing.rotation.x = -Math.PI / 2;
  auraRing.position.y = 0.11;

  const { hpBg, hpFill } = createTrapHpBar(2.68);
  root.add(body, auraRing, hpBg);
  return { root, body, flame, flameMat, auraRing, auraMat, hpBg, hpFill };
}

function buildShurikenSealMesh() {
  const root = new THREE.Group();

  const plateGeo = cachedGeometry('trap_shuriken_plate_v1', () =>
    mergeParts([
      { g: PRIM.cyl(8), c: 0x3b2c38, p: [0, 0.05, 0], s: [1.88, 0.10, 1.88] },
      { g: PRIM.cyl(8), c: 0xb83b4a, p: [0, 0.10, 0], s: [1.56, 0.04, 1.56] },
      { g: PRIM.torus(8, 0.08), c: 0xf2c14e, p: [0, 0.125, 0], r: [Math.PI / 2, 0, 0], s: [1.44, 1.44, 1.44] },
    ])
  );
  const baseMesh = addOutline(new THREE.Mesh(plateGeo, createVertexToonMat()), 0.042, INK_HEX);
  baseMesh.receiveShadow = true;

  // Spinning 4-blade steel shuriken emblem mounted flush above plate
  const rotorGeo = cachedGeometry('trap_shuriken_rotor_v1', () => {
    const parts = [{ g: PRIM.cyl(6), c: 0xf2c14e, p: [0, 0, 0], s: [0.46, 0.14, 0.46] }];
    for (let i = 0; i < 4; i++) {
      const a = (i * Math.PI) / 2;
      parts.push({
        g: PRIM.cone(3),
        c: 0xeef5fc,
        p: [Math.cos(a) * 0.48, 0.02, Math.sin(a) * 0.48],
        r: [0, -a, -Math.PI / 2],
        s: [0.22, 0.62, 0.16],
      });
    }
    return mergeParts(parts);
  });
  const rotor = addOutline(new THREE.Mesh(rotorGeo, createVertexToonMat()), 0.036, INK_HEX);
  rotor.position.y = 0.20;

  // 4-way alternating telegraph cross (+ / ×)
  const crossGroup = new THREE.Group();
  crossGroup.position.y = 0.12;
  const aimMat = new THREE.MeshBasicMaterial({
    color: 0xff5a68,
    transparent: true,
    opacity: 0,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  const barA = new THREE.Mesh(new THREE.PlaneGeometry(7.6, 0.20), aimMat);
  barA.rotation.x = -Math.PI / 2;
  const barB = new THREE.Mesh(new THREE.PlaneGeometry(0.20, 7.6), aimMat);
  barB.rotation.x = -Math.PI / 2;
  crossGroup.add(barA, barB);

  root.add(baseMesh, rotor, crossGroup);
  return { root, baseMesh, rotor, crossGroup, aimMat };
}

function buildPoisonMudPoolMesh() {
  const root = new THREE.Group();

  // Irregular oval poisonous mud pool: rose-earth rim (#E77C9F), deep purple/wine mud (#4A1942 / #762B55) & toxic green patches
  const poolGeo = cachedGeometry('trap_poison_mud_pool_v1', () =>
    mergeParts([
      // Irregular stepped rose-earth rim lobes
      { g: PRIM.cyl(10), c: 0xe77c9f, p: [0, 0.045, 0], s: [3.12, 0.09, 2.58] },
      { g: PRIM.cyl(8), c: 0xd96b8f, p: [0.58, 0.045, 0.34], s: [1.56, 0.085, 1.32] },
      { g: PRIM.cyl(8), c: 0xd96b8f, p: [-0.62, 0.045, -0.32], s: [1.46, 0.085, 1.24] },
      // Deep wine & dark purple mud interior
      { g: PRIM.cyl(10), c: 0x762b55, p: [0, 0.075, 0], s: [2.72, 0.06, 2.22] },
      { g: PRIM.cyl(9), c: 0x4a1942, p: [-0.14, 0.09, 0.06], s: [2.22, 0.05, 1.78] },
      { g: PRIM.cyl(8), c: 0x4a1942, p: [0.50, 0.085, 0.28], s: [1.18, 0.05, 0.96] },
      // Toxic green liquid patches
      { g: PRIM.cyl(7), c: 0x5ef068, p: [-0.46, 0.108, 0.22], s: [0.64, 0.03, 0.48] },
      { g: PRIM.cyl(7), c: 0x7bff6e, p: [0.42, 0.108, -0.24], s: [0.56, 0.03, 0.44] },
      { g: PRIM.cyl(6), c: 0x45d457, p: [0.12, 0.108, 0.36], s: [0.44, 0.03, 0.36] },
    ])
  );
  const baseMesh = addOutline(new THREE.Mesh(poolGeo, createVertexToonMat()), 0.038, INK_HEX);
  baseMesh.receiveShadow = true;

  // Animated rising toxic bubbles & green vapor wisps
  const bubbles = [];
  const bubbleMat = new THREE.MeshBasicMaterial({ color: 0x7bff6e, transparent: true, opacity: 0.88 });
  const bubbleSpots = [
    [-0.55, 0.24],
    [0.44, -0.22],
    [0.10, 0.38],
    [-0.18, -0.38],
    [0.64, 0.24],
    [-0.72, -0.18],
  ];
  for (let i = 0; i < bubbleSpots.length; i++) {
    const [bx, bz] = bubbleSpots[i];
    const b = new THREE.Mesh(PRIM.ico0(), bubbleMat);
    b.position.set(bx, 0.16, bz);
    b.scale.setScalar(0.16);
    root.add(b);
    bubbles.push({ mesh: b, bx, bz, phase: i * 1.15 });
  }

  const vapors = [];
  const vaporMat = new THREE.MeshBasicMaterial({
    color: 0x62f778,
    transparent: true,
    opacity: 0.42,
    depthWrite: false,
  });
  for (let i = 0; i < 4; i++) {
    const v = new THREE.Mesh(PRIM.dodeca(), vaporMat);
    const vx = (i - 1.5) * 0.44;
    const vz = (i % 2 === 0 ? 1 : -1) * 0.26;
    v.position.set(vx, 0.35 + i * 0.14, vz);
    v.scale.setScalar(0.24);
    root.add(v);
    vapors.push({ mesh: v, vx, vz, phase: i * 1.55 });
  }

  root.add(baseMesh);
  return { root, baseMesh, bubbles, vapors, vaporMat };
}

function buildElectricDischargeTowerMesh() {
  const root = new THREE.Group();

  // Violet stone & wine-gold pedestal spire (Option 1: Directed Electric Discharge Tower)
  const bodyGeo = cachedGeometry('trap_electric_discharge_body_v1', () =>
    mergeParts([
      { g: PRIM.cyl(8, 0.62, 0.74), c: 0x762b55, p: [0, 0.22, 0], s: [1, 0.44, 1] },
      { g: PRIM.cyl(6, 0.42, 0.56), c: 0x8876b4, p: [0, 0.96, 0], s: [1, 1.12, 1] },
      { g: PRIM.torus(8, 0.08), c: 0xf5c85b, p: [0, 0.56, 0], r: [Math.PI / 2, 0, 0], s: [0.98, 0.98, 0.98] },
      { g: PRIM.torus(8, 0.08), c: 0xf5c85b, p: [0, 1.48, 0], r: [Math.PI / 2, 0, 0], s: [0.84, 0.84, 0.84] },
      { g: PRIM.cone(4), c: 0xf5c85b, p: [-0.46, 1.56, 0], r: [0, 0, 0.35], s: [0.16, 0.42, 0.16] },
      { g: PRIM.cone(4), c: 0xf5c85b, p: [0.46, 1.56, 0], r: [0, 0, -0.35], s: [0.16, 0.42, 0.16] },
      { g: PRIM.cone(4), c: 0xf5c85b, p: [0, 1.56, -0.46], r: [-0.35, 0, 0], s: [0.16, 0.42, 0.16] },
      { g: PRIM.cone(4), c: 0xf5c85b, p: [0, 1.56, 0.46], r: [0.35, 0, 0], s: [0.16, 0.42, 0.16] },
    ])
  );
  const body = addOutline(new THREE.Mesh(bodyGeo, createVertexToonMat()), 0.044, INK_HEX);
  body.castShadow = true;
  body.receiveShadow = true;

  // Growing fuchsia-violet crystal perched atop the spire
  const crystalMat = new THREE.MeshToonMaterial({
    color: 0xe83f9b,
    emissive: 0xc83e83,
    emissiveIntensity: 0.45,
    flatShading: true,
  });
  const crystal = addOutline(new THREE.Mesh(PRIM.octa(), crystalMat), 0.036, INK_HEX);
  crystal.position.y = 2.02;
  crystal.scale.set(0.56, 0.82, 0.56);

  // Directed telegraph line & lightning discharge beam (pivoted around Y toward player!)
  const beamPivot = new THREE.Group();
  beamPivot.position.y = 0.24;
  const lineMat = new THREE.MeshBasicMaterial({
    color: 0xff66c4,
    transparent: true,
    opacity: 0,
    side: THREE.DoubleSide,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
  const aimLine = new THREE.Mesh(new THREE.PlaneGeometry(11.0, 0.18), lineMat);
  aimLine.rotation.x = -Math.PI / 2;
  aimLine.position.x = 5.5;
  beamPivot.add(aimLine);

  const boltMat = new THREE.MeshBasicMaterial({
    color: 0xf08cff,
    transparent: true,
    opacity: 0,
    side: THREE.DoubleSide,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
  const boltBeam = new THREE.Mesh(new THREE.PlaneGeometry(11.0, 0.54), boltMat);
  boltBeam.rotation.x = -Math.PI / 2;
  boltBeam.position.set(5.5, 0.65, 0);
  beamPivot.add(boltBeam);

  const boltCoreMat = new THREE.MeshBasicMaterial({
    color: 0xffffff,
    transparent: true,
    opacity: 0,
    side: THREE.DoubleSide,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
  const boltCore = new THREE.Mesh(new THREE.PlaneGeometry(11.0, 0.22), boltCoreMat);
  boltCore.rotation.x = -Math.PI / 2;
  boltCore.position.set(5.5, 0.68, 0);
  beamPivot.add(boltCore);

  const { hpBg, hpFill } = createTrapHpBar(2.85);
  root.add(body, crystal, beamPivot, hpBg);
  return { root, body, crystal, crystalMat, beamPivot, aimLine, lineMat, boltBeam, boltMat, boltCore, boltCoreMat, hpBg, hpFill };
}

function buildElectricFieldTowerMesh() {
  const root = new THREE.Group();

  // Ornate floral-violet Tesla obelisk (Option 2: Area Electric Field Tower)
  const bodyGeo = cachedGeometry('trap_electric_field_body_v1', () =>
    mergeParts([
      { g: PRIM.cyl(8, 0.64, 0.78), c: 0x5c2345, p: [0, 0.22, 0], s: [1, 0.44, 1] },
      { g: PRIM.cyl(8, 0.44, 0.56), c: 0x8876b4, p: [0, 0.88, 0], s: [1, 0.96, 1] },
      { g: PRIM.torus(10, 0.085), c: 0xf5c85b, p: [0, 0.72, 0], r: [Math.PI / 2, 0, 0], s: [1.06, 1.06, 1.06] },
      { g: PRIM.torus(10, 0.08), c: 0xf5c85b, p: [0, 1.24, 0], r: [Math.PI / 2, 0, 0], s: [0.94, 0.94, 0.94] },
      { g: PRIM.cyl(6, 0.34, 0.42), c: 0xc83e83, p: [0, 1.44, 0], s: [1, 0.26, 1] },
    ])
  );
  const body = addOutline(new THREE.Mesh(bodyGeo, createVertexToonMat()), 0.044, INK_HEX);
  body.castShadow = true;
  body.receiveShadow = true;

  // Pulsing top crystal
  const crystalMat = new THREE.MeshToonMaterial({
    color: 0xff6bd6,
    emissive: 0xb048ff,
    emissiveIntensity: 0.5,
    flatShading: true,
  });
  const crystal = addOutline(new THREE.Mesh(PRIM.dodeca(), crystalMat), 0.036, INK_HEX);
  crystal.position.y = 1.94;
  crystal.scale.setScalar(0.58);

  // Bright pink electric boundary ring + violet energy lines across the floor (radius 3.1m)
  const fieldRadius = 3.1;
  const ringMat = new THREE.MeshBasicMaterial({
    color: 0xff5ec4,
    transparent: true,
    opacity: 0,
    side: THREE.DoubleSide,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
  const fieldRing = new THREE.Mesh(new THREE.RingGeometry(fieldRadius - 0.16, fieldRadius, 28), ringMat);
  fieldRing.rotation.x = -Math.PI / 2;
  fieldRing.position.y = 0.11;

  const fillMat = new THREE.MeshBasicMaterial({
    color: 0x9b51e0,
    transparent: true,
    opacity: 0,
    side: THREE.DoubleSide,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
  const fieldFill = new THREE.Mesh(new THREE.CircleGeometry(fieldRadius - 0.12, 24), fillMat);
  fieldFill.rotation.x = -Math.PI / 2;
  fieldFill.position.y = 0.09;

  // Violet ground energy spokes spinning inside the active circle
  const spokesGroup = new THREE.Group();
  spokesGroup.position.y = 0.12;
  const spokeMat = new THREE.MeshBasicMaterial({
    color: 0xd07cff,
    transparent: true,
    opacity: 0,
    side: THREE.DoubleSide,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
  for (let i = 0; i < 3; i++) {
    const bar = new THREE.Mesh(new THREE.PlaneGeometry(fieldRadius * 1.92, 0.13), spokeMat);
    bar.rotation.x = -Math.PI / 2;
    bar.rotation.z = (i * Math.PI) / 3;
    spokesGroup.add(bar);
  }

  const { hpBg, hpFill } = createTrapHpBar(2.8);
  root.add(body, crystal, fieldRing, fieldFill, spokesGroup, hpBg);
  return { root, body, crystal, crystalMat, fieldRing, ringMat, fieldFill, fillMat, spokesGroup, spokeMat, fieldRadius, hpBg, hpFill };
}

// ==================== TRAP MANAGER ====================

export class TrapManager {
  constructor(roomGroup) {
    this.roomGroup = roomGroup;
    this.traps = [];
    this.biomeIndex = 0;
  }

  clear() {
    const geos = new Set();
    const mats = new Set();
    for (const tr of this.traps) {
      if (tr.mesh) {
        this.roomGroup.remove(tr.mesh);
        tr.mesh.traverse((obj) => {
          if (obj.geometry && !isSharedResource(obj.geometry) && !geos.has(obj.geometry)) {
            obj.geometry.dispose();
            geos.add(obj.geometry);
          }
          if (
            obj.material &&
            !Array.isArray(obj.material) &&
            !obj.userData?.isOutline &&
            !isSharedResource(obj.material) &&
            !mats.has(obj.material)
          ) {
            obj.material.dispose();
            mats.add(obj.material);
          }
        });
      }
    }
    this.traps.length = 0;
  }

  saveStateToNode(roomNode) {
    if (!roomNode) return;
    roomNode.trapsData = this.traps.map((t) => ({
      type: t.type,
      x: t.x,
      z: t.z,
      dir: t.dir || 'E',
      axis: t.axis || 'x',
      railHalfLen: t.railHalfLen || 2.4,
      phase: t.phase || 0,
      alive: t.alive,
      spent: Boolean(t.spent),
    }));
  }

  buildForRoom(dungeon, biomeIndex, roomNode, extraTraps = 0) {
    this.clear();
    this.biomeIndex = biomeIndex;

    // Safe rooms NEVER have traps
    if (
      roomNode.type === ROOM_TYPES.START ||
      roomNode.type === ROOM_TYPES.TREASURE ||
      roomNode.type === ROOM_TYPES.SHOP ||
      roomNode.type === ROOM_TYPES.ALTAR ||
      roomNode.type === ROOM_TYPES.MANA_ROOM ||
      roomNode.type === ROOM_TYPES.GOLD_ROOM
    ) {
      return;
    }

    // CHALLENGE rooms start with zero traps, but restore destructible traps spawned during waves on revisit
    if (roomNode.type === ROOM_TYPES.CHALLENGE) {
      if (!roomNode.trapsData || roomNode.trapsData.length === 0) return;
    } else if (!roomNode.trapsData) {
      roomNode.trapsData = this._generateSpecs(dungeon, biomeIndex, roomNode, extraTraps);
    }

    const roomCleared = roomNode.tutorialKeepTrapsActive ? false : Boolean(roomNode.cleared);
    for (const spec of roomNode.trapsData) {
      const trap = this._instantiateTrap(spec, biomeIndex, roomCleared);
      if (trap) this.traps.push(trap);
    }
  }

  _generateSpecs(dungeon, biomeIndex, roomNode, extraTraps = 0) {
    const specs = [];
    const midC = Math.floor(dungeon.cols / 2);
    const midR = Math.floor(dungeon.rows / 2);

    // Door entry safe zones (never place traps near active doors or center chest/portal)
    const forbidden = [{ x: 0, z: 0, r: 2.55 }];
    if (roomNode.doors.N) forbidden.push({ ...dungeon.gridToWorld(midC, 2), r: 3.3 });
    if (roomNode.doors.S) forbidden.push({ ...dungeon.gridToWorld(midC, dungeon.rows - 3), r: 3.3 });
    if (roomNode.doors.W) forbidden.push({ ...dungeon.gridToWorld(2, midR), r: 3.3 });
    if (roomNode.doors.E) forbidden.push({ ...dungeon.gridToWorld(dungeon.cols - 3, midR), r: 3.3 });

    const isCellClear = (c, r, extraSpacing = 2.7) => {
      if (r < 2 || r >= dungeon.rows - 2 || c < 2 || c >= dungeon.cols - 2) return false;
      if (dungeon.grid[r][c] !== TILE_TYPES.FLOOR) return false;
      const pos = dungeon.gridToWorld(c, r);
      for (const f of forbidden) {
        if (dist2D(pos.x, pos.z, f.x, f.z) < f.r) return false;
      }
      for (const cr of dungeon.crates) {
        if (dist2D(pos.x, pos.z, cr.x, cr.z) < 1.7) return false;
      }
      for (const s of specs) {
        if (dist2D(pos.x, pos.z, s.x, s.z) < extraSpacing) return false;
      }
      return true;
    };

    const pickFloorCell = (extraSpacing = 2.8) => {
      const candidates = [];
      for (let r = 2; r < dungeon.rows - 2; r++) {
        for (let c = 2; c < dungeon.cols - 2; c++) {
          if (isCellClear(c, r, extraSpacing)) candidates.push({ c, r });
        }
      }
      return candidates.length > 0 ? pickRandom(candidates) : null;
    };

    const tryPlaceSaw = () => {
      const candidates = [];
      // Scan 3-tile clear horizontal or vertical spans
      for (let r = 3; r < dungeon.rows - 3; r++) {
        for (let c = 3; c < dungeon.cols - 3; c++) {
          if (isCellClear(c - 1, r, 2.2) && isCellClear(c, r, 2.6) && isCellClear(c + 1, r, 2.2)) {
            candidates.push({ c, r, axis: 'x', railHalfLen: 2.2 });
          }
          if (isCellClear(c, r - 1, 2.2) && isCellClear(c, r, 2.6) && isCellClear(c, r + 1, 2.2)) {
            candidates.push({ c, r, axis: 'z', railHalfLen: 2.2 });
          }
        }
      }
      if (candidates.length === 0) return false;
      const chosen = pickRandom(candidates);
      const pos = dungeon.gridToWorld(chosen.c, chosen.r);
      specs.push({
        type: 'obsidian_saw',
        x: pos.x,
        z: pos.z,
        axis: chosen.axis,
        railHalfLen: chosen.railHalfLen,
        phase: Math.random() * Math.PI * 2,
        alive: true,
        spent: false,
      });
      return true;
    };

    const tryPlaceDartTotem = () => {
      const candidates = [];
      for (let r = 2; r < dungeon.rows - 2; r++) {
        for (let c = 2; c < dungeon.cols - 2; c++) {
          if (!isCellClear(c, r, 2.8)) continue;
          // Prefer firing toward open arena with at least 3 clear tiles ahead
          const dirs = ['N', 'S', 'E', 'W'].filter((d) => {
            const v = DIR_VECS[d];
            for (let step = 1; step <= 3; step++) {
              const nr = r + v.dr * step;
              const nc = c + v.dc * step;
              if (!dungeon.grid[nr] || dungeon.grid[nr][nc] === TILE_TYPES.WALL) return false;
            }
            return true;
          });
          if (dirs.length > 0) {
            // Pick direction pointing most toward center (0,0)
            const pos = dungeon.gridToWorld(c, r);
            dirs.sort((a, b) => {
              const va = DIR_VECS[a];
              const vb = DIR_VECS[b];
              const da = (pos.x + va.dc * 2) ** 2 + (pos.z + va.dr * 2) ** 2;
              const db = (pos.x + vb.dc * 2) ** 2 + (pos.z + vb.dr * 2) ** 2;
              return da - db;
            });
            candidates.push({ c, r, dir: dirs[0] });
          }
        }
      }
      if (candidates.length === 0) return false;
      const chosen = pickRandom(candidates);
      const pos = dungeon.gridToWorld(chosen.c, chosen.r);
      specs.push({
        type: 'dart_totem',
        x: pos.x,
        z: pos.z,
        dir: chosen.dir,
        phase: Math.random() * 1.5,
        alive: true,
        spent: false,
      });
      return true;
    };

    const tryPlaceSimple = (type, spacing = 2.85) => {
      const cell = pickFloorCell(spacing);
      if (!cell) return false;
      const pos = dungeon.gridToWorld(cell.c, cell.r);
      specs.push({
        type,
        x: pos.x,
        z: pos.z,
        phase: Math.random() * 2.4,
        alive: true,
        spent: false,
      });
      return true;
    };

    const biome = getBiome(biomeIndex);
    const biomeTraps = biome?.signatureTraps || ['solar_obelisk', 'celestial_bolt'];

    const generalTraps = ['spikes', 'dart_totem', 'explosive_rune', ...UNSTABLE_RUNE_TYPES];

    const placeByType = (t, spacing = 2.85) => {
      if (t === 'obsidian_saw') return tryPlaceSaw();
      if (t === 'dart_totem') return tryPlaceDartTotem();
      return tryPlaceSimple(t, spacing);
    };

    if (roomNode.type === ROOM_TYPES.BOSS) {
      // Boss Arena: 2 signature biome traps + tactical Unstable Runes (+ extraTraps at Torment II/IV/V)
      placeByType(biomeTraps[0]);
      placeByType(biomeTraps[1]);
      placeByType(pickRandom(UNSTABLE_RUNE_TYPES));
      if (biomeIndex >= 3) {
        // Tier 4 Crucible Boss/Miniboss arenas start with 2 Unstable Runes for immediate chain tactics!
        placeByType(pickRandom(UNSTABLE_RUNE_TYPES), 2.5);
      }
      for (let e = 0; e < Math.min(2, extraTraps); e++) {
        placeByType(e % 2 === 0 ? pickRandom(generalTraps) : pickRandom(biomeTraps));
      }
      return specs;
    }

    if (roomNode.type === ROOM_TYPES.ELITE_TRAP) {
      // Cámara de Élites: dense trap gauntlet combining biome traps, classic traps & Unstable Runes!
      const denseList = [
        biomeTraps[0],
        biomeTraps[1],
        'spikes',
        'dart_totem',
        pickRandom(UNSTABLE_RUNE_TYPES),
        pickRandom(UNSTABLE_RUNE_TYPES),
      ];
      if (biomeIndex >= 3) {
        denseList.push(pickRandom(UNSTABLE_RUNE_TYPES), pickRandom(UNSTABLE_RUNE_TYPES));
      } else if (biomeIndex >= 1 || Math.random() < 0.65) {
        denseList.push(pickRandom([...generalTraps, ...biomeTraps]));
      }
      for (let e = 0; e < extraTraps; e++) {
        denseList.push(e % 2 === 0 ? pickRandom(biomeTraps) : pickRandom(generalTraps));
      }
      for (const type of denseList) {
        placeByType(type, 2.35);
      }
      return specs;
    }

    // Combat / Portal Room: Tier 4 Crucible deploys BOTH signature traps + 3–4 Unstable Runes!
    const desiredList =
      biomeIndex >= 3
        ? [
            biomeTraps[0],
            biomeTraps[1],
            UNSTABLE_RUNE_TYPES[randInt(0, 3)],
            UNSTABLE_RUNE_TYPES[randInt(0, 3)],
            UNSTABLE_RUNE_TYPES[randInt(0, 3)],
            Math.random() < 0.65 ? pickRandom(UNSTABLE_RUNE_TYPES) : pickRandom(biomeTraps),
          ]
        : [
            biomeTraps[0],
            biomeTraps[1],
            pickRandom(UNSTABLE_RUNE_TYPES),
            pickRandom(generalTraps),
          ];
    if (biomeIndex < 3 && (biomeIndex >= 1 || Math.random() < 0.55)) {
      desiredList.push(Math.random() < 0.5 ? pickRandom(biomeTraps) : pickRandom(generalTraps));
    }
    for (let e = 0; e < extraTraps; e++) {
      desiredList.push(e % 2 === 0 ? pickRandom(biomeTraps) : pickRandom(generalTraps));
    }

    for (const type of desiredList) {
      placeByType(type, biomeIndex >= 3 ? 2.45 : 3.0);
    }
    return specs;
  }

  _instantiateTrap(spec, biomeIndex, roomCleared) {
    const def = TRAP_DEFS[spec.type];
    if (!def) return null;

    const maxHp = def.baseHp ? Math.round(def.baseHp * (1 + biomeIndex * 0.25)) : 0;
    const initialFluxIdx =
      spec.fluxIndex !== undefined ? spec.fluxIndex % FLUX_ELEMENTS.length : Math.floor(Math.random() * FLUX_ELEMENTS.length);
    const trap = {
      type: spec.type,
      def,
      x: spec.x,
      z: spec.z,
      dir: spec.dir || 'E',
      axis: spec.axis || 'x',
      railHalfLen: spec.railHalfLen || 2.2,
      phase: spec.phase || 0,
      alive: spec.alive !== undefined ? Boolean(spec.alive) : true,
      spent: Boolean(spec.spent),
      deactivated: roomCleared && !def.persistsAfterClear,
      maxHp,
      hp: maxHp,
      radius: def.radius,
      hitFlashTimer: 0,
      spawnWarmup: 0,
      state: 'idle',
      timer: spec.phase || 0,
      angle: spec.phase || 0,
      crossDiag: false,
      bladeOffset: 0,
      bladeDir: 1,
      fluxIndex: initialFluxIdx,
      fluxElement: FLUX_ELEMENTS[initialFluxIdx],
      hitSet: new Set(),
      enemyCooldowns: new Map(),
      playerCloudExposure: 0,
      mesh: null,
      parts: null,
    };

    let parts;
    if (spec.type === 'spikes') parts = buildSpikesMesh();
    else if (spec.type === 'dart_totem') parts = buildDartTotemMesh(biomeIndex, trap.dir);
    else if (spec.type === 'explosive_rune') parts = buildExplosiveRuneMesh();
    else if (spec.type === 'unstable_fire_rune') parts = buildUnstableRuneMesh('fire');
    else if (spec.type === 'unstable_ice_rune') parts = buildUnstableRuneMesh('ice');
    else if (spec.type === 'unstable_poison_rune') parts = buildUnstableRuneMesh('poison');
    else if (spec.type === 'unstable_thunder_rune') parts = buildUnstableRuneMesh('thunder');
    else if (spec.type === 'solar_obelisk') parts = buildSolarObeliskMesh();
    else if (spec.type === 'celestial_bolt') parts = buildCelestialBoltMesh();
    else if (spec.type === 'blizzard_crystal') parts = buildBlizzardCrystalMesh();
    else if (spec.type === 'icicle_seal') parts = buildIcicleSealMesh();
    else if (spec.type === 'scarab_obelisk') parts = buildScarabObeliskMesh();
    else if (spec.type === 'quicksand_vortex') parts = buildQuicksandVortexMesh();
    else if (spec.type === 'spore_pod') parts = buildSporePodMesh();
    else if (spec.type === 'thorn_roots') parts = buildThornRootsMesh();
    else if (spec.type === 'cursed_tombstone') parts = buildCursedTombstoneMesh();
    else if (spec.type === 'grave_hands') parts = buildGraveHandsMesh();
    else if (spec.type === 'abyssal_pearl_turret') parts = buildAbyssalPearlTurretMesh();
    else if (spec.type === 'tidal_geyser') parts = buildTidalGeyserMesh();
    else if (spec.type === 'magma_geyser') parts = buildMagmaGeyserMesh();
    else if (spec.type === 'obsidian_saw') parts = buildObsidianSawMesh(trap.axis, trap.railHalfLen);
    else if (spec.type === 'dual_laser_turret') parts = buildDualLaserTurretMesh();
    else if (spec.type === 'emp_mine') parts = buildEmpMineMesh();
    else if (spec.type === 'kitsune_lantern') parts = buildKitsuneLanternMesh();
    else if (spec.type === 'shuriken_seal') parts = buildShurikenSealMesh();
    else if (spec.type === 'rune_catalyst_pillar') parts = buildRuneCatalystPillarMesh();
    else if (spec.type === 'elemental_flux_rift') parts = buildElementalFluxRiftMesh();
    else if (spec.type === 'poison_mud_pool') parts = buildPoisonMudPoolMesh();
    else if (spec.type === 'electric_discharge_tower') parts = buildElectricDischargeTowerMesh();
    else if (spec.type === 'electric_field_tower') parts = buildElectricFieldTowerMesh();
    else return null;

    trap.parts = parts;
    trap.mesh = parts.root;
    trap.mesh.position.set(trap.x, 0, trap.z);

    if (spec.type === 'elemental_flux_rift') {
      const pal = FLUX_PALETTES[trap.fluxElement] || FLUX_PALETTES.fire;
      parts.coreMat.color.setHex(pal.main);
      parts.coreMat.emissive.setHex(pal.em);
      parts.outerRimMat.color.setHex(pal.ring);
      parts.fillMat.color.setHex(pal.main);
    }

    // Restore destroyed / spent visual state cleanly
    if (!trap.alive) {
      if ((trap.type === 'explosive_rune' || trap.type === 'emp_mine' || trap.type.startsWith('unstable_')) && trap.spent) {
        parts.body.visible = false;
        if (parts.dangerRing) parts.dangerRing.visible = false;
        if (parts.blastPreview) parts.blastPreview.visible = false;
        if (parts.auraRing) parts.auraRing.visible = false;
        if (parts.scorch) parts.scorch.visible = true;
      } else {
        trap.mesh.visible = false;
      }
    } else if (trap.deactivated) {
      this._applyDeactivatedVisuals(trap);
    }

    this.roomGroup.add(trap.mesh);
    return trap;
  }

  /**
   * Dynamically spawns a live trap (primarily Unstable Runes planted by Tier 4 bosses/minibosses)
   * safely clamped inside the dungeon floor and keeping a minimum gap from the player.
   */
  spawnLiveTrap(type, x, z, dungeon, biomeIndex = this.biomeIndex, game = null, minPlayerDist = 1.65) {
    if (!TRAP_DEFS[type] || !dungeon) return null;
    // Cap active unstable runes in a boss arena so screens stay readable and responsive
    const livingUnstable = this.traps.filter((t) => t.alive && t.type.startsWith('unstable_')).length;
    if (type.startsWith('unstable_') && livingUnstable >= 7) return null;

    const halfW = ((dungeon.cols - 4) * TILE_SIZE) / 2;
    const halfH = ((dungeon.rows - 4) * TILE_SIZE) / 2;
    let tx = Math.max(-halfW, Math.min(halfW, x));
    let tz = Math.max(-halfH, Math.min(halfH, z));

    // Nudge away from player if too close, then resolve cleanly out of walls/pits/crates
    const player = game?.player;
    if (player && dist2D(tx, tz, player.x, player.z) < minPlayerDist) {
      const ang = angleBetween(player.x, player.z, tx, tz) || Math.random() * Math.PI * 2;
      tx = Math.max(-halfW, Math.min(halfW, player.x + Math.cos(ang) * (minPlayerDist + 0.5)));
      tz = Math.max(-halfH, Math.min(halfH, player.z + Math.sin(ang) * (minPlayerDist + 0.5)));
    }
    const probe = { x: tx, z: tz };
    if (dungeon.resolveEntityCollision) {
      dungeon.resolveEntityCollision(probe, 0.72);
      dungeon.resolveEntityCollision(probe, 0.72);
    }
    tx = Math.max(-halfW, Math.min(halfW, probe.x));
    tz = Math.max(-halfH, Math.min(halfH, probe.z));

    const spec = {
      type,
      x: tx,
      z: tz,
      phase: Math.random() * Math.PI * 2,
      alive: true,
      spent: false,
    };
    const trap = this._instantiateTrap(spec, biomeIndex, false);
    if (!trap) return null;
    trap.spawnWarmup = 0.45;
    trap.mesh.scale.setScalar(0.3);
    this.traps.push(trap);

    if (game) {
      const fxCol =
        type === 'unstable_fire_rune'
          ? 0xff5a36
          : type === 'unstable_ice_rune'
          ? 0x7ef5ff
          : type === 'unstable_poison_rune'
          ? 0x56f07a
          : type === 'unstable_thunder_rune'
          ? 0x4ceeff
          : 0x52f2c8;
      game.combat.spawnShockwave(tx, tz, 1.75, fxCol, 0.34);
      game.combat.spawnParticles(tx, 0.55, tz, fxCol, 8, 4.4, 0.85);
    }
    return trap;
  }

  /**
   * Randomly spawns 1–2 DESTRUCTIBLE traps at the start of a new enemy wave (Wave 2–4).
   * Respects player safety distance (>= 3.4m), doorway clearances, living traps/crates, and room cap.
   * Returns the number of traps spawned.
   */
  spawnWaveDestructibleTraps(dungeon, biomeIndex, playerPos, game, forceRoll = null) {
    const livingDestructible = this.traps.filter((t) => t.alive && t.def.destructible).length;
    const maxCap = dungeon.roomNode?.type === ROOM_TYPES.ELITE_TRAP ? 8 : 6;
    if (livingDestructible >= maxCap) return 0;

    // 65% chance per new wave to deploy 1–2 random destructible traps!
    const roll = forceRoll !== null ? forceRoll : Math.random();
    if (roll >= 0.65) return 0;

    const biome = getBiome(biomeIndex);
    const biomeDestructibles = [
      ...(biome?.waveDestructibleTraps || ['dart_totem', 'explosive_rune']),
      ...UNSTABLE_RUNE_TYPES,
    ];

    const desiredCount = Math.min(randInt(1, 2), maxCap - livingDestructible);
    const roomNode = dungeon.roomNode;
    const midC = Math.floor(dungeon.cols / 2);
    const midR = Math.floor(dungeon.rows / 2);

    const forbidden = [{ x: 0, z: 0, r: 2.35 }];
    if (roomNode?.doors?.N) forbidden.push({ ...dungeon.gridToWorld(midC, 2), r: 3.1 });
    if (roomNode?.doors?.S) forbidden.push({ ...dungeon.gridToWorld(midC, dungeon.rows - 3), r: 3.1 });
    if (roomNode?.doors?.W) forbidden.push({ ...dungeon.gridToWorld(2, midR), r: 3.1 });
    if (roomNode?.doors?.E) forbidden.push({ ...dungeon.gridToWorld(dungeon.cols - 3, midR), r: 3.1 });

    const isCellValid = (c, r) => {
      if (r < 2 || r >= dungeon.rows - 2 || c < 2 || c >= dungeon.cols - 2) return false;
      if (dungeon.grid[r][c] !== TILE_TYPES.FLOOR) return false;
      const pos = dungeon.gridToWorld(c, r);
      if (playerPos && dist2D(pos.x, pos.z, playerPos.x, playerPos.z) < 3.4) return false;
      for (const f of forbidden) {
        if (dist2D(pos.x, pos.z, f.x, f.z) < f.r) return false;
      }
      if (
        dungeon.challengeSeal &&
        dungeon.challengeSeal.pillars.some(([px, pz]) => dist2D(pos.x, pos.z, px, pz) < 2.0)
      ) {
        return false;
      }
      for (const cr of dungeon.crates) {
        if (cr.alive && dist2D(pos.x, pos.z, cr.x, cr.z) < 1.8) return false;
      }
      for (const tr of this.traps) {
        if (tr.alive && dist2D(pos.x, pos.z, tr.x, tr.z) < 2.4) return false;
      }
      return true;
    };

    let spawned = 0;
    for (let k = 0; k < desiredCount; k++) {
      const type = pickRandom(biomeDestructibles);
      let spec = null;

      if (type === 'dart_totem') {
        const candidates = [];
        for (let r = 2; r < dungeon.rows - 2; r++) {
          for (let c = 2; c < dungeon.cols - 2; c++) {
            if (!isCellValid(c, r)) continue;
            const dirs = ['N', 'S', 'E', 'W'].filter((d) => {
              const v = DIR_VECS[d];
              for (let step = 1; step <= 3; step++) {
                const nr = r + v.dr * step;
                const nc = c + v.dc * step;
                if (!dungeon.grid[nr] || dungeon.grid[nr][nc] === TILE_TYPES.WALL) return false;
              }
              return true;
            });
            if (dirs.length > 0) {
              const pos = dungeon.gridToWorld(c, r);
              dirs.sort((a, b) => {
                const va = DIR_VECS[a];
                const vb = DIR_VECS[b];
                return (pos.x + va.dc * 2) ** 2 + (pos.z + va.dr * 2) ** 2 -
                  ((pos.x + vb.dc * 2) ** 2 + (pos.z + vb.dr * 2) ** 2);
              });
              candidates.push({ pos, dir: dirs[0] });
            }
          }
        }
        if (candidates.length > 0) {
          const chosen = pickRandom(candidates);
          spec = {
            type: 'dart_totem',
            x: chosen.pos.x,
            z: chosen.pos.z,
            dir: chosen.dir,
            phase: 1.2,
            alive: true,
            spent: false,
          };
        }
      } else {
        const candidates = [];
        for (let r = 2; r < dungeon.rows - 2; r++) {
          for (let c = 2; c < dungeon.cols - 2; c++) {
            if (isCellValid(c, r)) candidates.push(dungeon.gridToWorld(c, r));
          }
        }
        if (candidates.length > 0) {
          const pos = pickRandom(candidates);
          // Aim rotating beams safely away from the player on wave spawn
          const safeAngle =
            type === 'solar_obelisk' && playerPos
              ? angleBetween(pos.x, pos.z, playerPos.x, playerPos.z) + Math.PI
              : type === 'dual_laser_turret' && playerPos
              ? angleBetween(pos.x, pos.z, playerPos.x, playerPos.z) + Math.PI / 2
              : Math.random() * Math.PI * 2;
          spec = {
            type,
            x: pos.x,
            z: pos.z,
            phase: safeAngle,
            alive: true,
            spent: false,
          };
        }
      }

      if (!spec) continue;
      const trap = this._instantiateTrap(spec, biomeIndex, false);
      if (!trap) continue;

      // Short materialization warmup so dynamically deployed traps never insta-hit on frame 1
      trap.spawnWarmup = 0.78;
      if ((trap.type === 'solar_obelisk' || trap.type === 'dual_laser_turret') && trap.parts.beamGroup) {
        trap.parts.beamGroup.visible = false;
      }
      trap.mesh.scale.setScalar(0.25);
      this.traps.push(trap);

      if (roomNode) {
        if (!roomNode.trapsData) roomNode.trapsData = [];
        roomNode.trapsData.push({ ...spec });
      }

      if (game) {
        const fxCol =
          type === 'solar_obelisk' || type === 'scarab_obelisk'
            ? 0xffe066
            : type === 'blizzard_crystal' || type === 'unstable_ice_rune' || type === 'abyssal_pearl_turret'
            ? 0x7ef5ff
            : type === 'cursed_tombstone'
            ? 0x5cf2c8
            : type === 'dual_laser_turret'
            ? 0xff4fd8
            : type === 'emp_mine' || type === 'unstable_thunder_rune'
            ? 0x4ceeff
            : type === 'spore_pod'
            ? 0xa47bf5
            : type === 'unstable_poison_rune'
            ? 0x56f07a
            : type === 'explosive_rune' || type === 'unstable_fire_rune' || type === 'kitsune_lantern'
            ? 0xff5a36
            : type === 'rune_catalyst_pillar'
            ? 0x52f2c8
            : 0xffb740;
        game.combat.spawnShockwave(trap.x, trap.z, 2.1, fxCol, 0.42);
        game.combat.spawnParticles(trap.x, 0.7, trap.z, fxCol, 10, 5.0, 1.0);
        game.spawnFloatingText(trap.x, 1.85, trap.z, '¡TRAMPA!', 'dmg');
      }
      spawned += 1;
    }

    return spawned;
  }

  _applyDeactivatedVisuals(trap) {
    trap.deactivated = true;
    const p = trap.parts;
    if (trap.type === 'dart_totem') {
      p.aimMat.opacity = 0;
      p.gemMat.color.setHex(0x4b5c6b);
      p.gemMat.emissive.setHex(0x000000);
    } else if (trap.type === 'solar_obelisk') {
      p.beamGroup.visible = false;
      p.crystalMat.color.setHex(0x7c8a96);
      p.crystalMat.emissive.setHex(0x000000);
    } else if (trap.type === 'celestial_bolt') {
      p.boltGroup.visible = false;
      p.fillMat.opacity = 0;
      p.sigilMat.opacity = 0.22;
    } else if (trap.type === 'blizzard_crystal') {
      p.fillMat.opacity = 0;
      p.rimMat.opacity = 0.14;
      p.crystalMat.color.setHex(0x7a96ab);
      p.crystalMat.emissive.setHex(0x000000);
    } else if (trap.type === 'scarab_obelisk') {
      p.aimMat.opacity = 0;
      p.scarabMat.color.setHex(0x7c6f5c);
      p.scarabMat.emissive.setHex(0x000000);
    } else if (trap.type === 'cursed_tombstone') {
      p.aimMat.opacity = 0;
      p.orbMat.color.setHex(0x5d677a);
      p.orbMat.emissive.setHex(0x000000);
    } else if (trap.type === 'abyssal_pearl_turret') {
      p.aimMat.opacity = 0;
      p.pearlMat.color.setHex(0x6c8791);
      p.pearlMat.emissive.setHex(0x000000);
    } else if (trap.type === 'dual_laser_turret') {
      p.beamGroup.visible = false;
      p.headMat.color.setHex(0x5c6680);
      p.headMat.emissive.setHex(0x000000);
    } else if (trap.type === 'kitsune_lantern') {
      p.auraMat.opacity = 0.08;
      p.flameMat.color.setHex(0x695a63);
      p.flameMat.emissive.setHex(0x000000);
    } else if (trap.type === 'obsidian_saw') {
      trap.state = 'parked';
    } else if (trap.type === 'rune_catalyst_pillar') {
      p.pulseFillMat.opacity = 0;
      p.reachMat.opacity = 0.08;
      p.prismMat.color.setHex(0x636c7a);
      p.prismMat.emissive.setHex(0x000000);
    }
  }

  /**
   * Called when all room enemies / boss are defeated:
   * - Non-persistent traps power down cleanly (dart_totem, solar_obelisk, celestial_bolt, blizzard_crystal, scarab_obelisk, cursed_tombstone, abyssal_pearl_turret, obsidian_saw, dual_laser_turret, kitsune_lantern, rune_catalyst_pillar).
   * - Persistent traps stay active (spikes, explosive_rune, icicle_seal, quicksand_vortex, spore_pod, thorn_roots, grave_hands, tidal_geyser, magma_geyser, emp_mine, shuriken_seal, elemental_flux_rift)!
   */
  onRoomCleared() {
    for (const trap of this.traps) {
      if (!trap.alive) continue;
      if (!trap.def.persistsAfterClear) {
        this._applyDeactivatedVisuals(trap);
      }
    }
  }

  /**
   * Solid pillar collision for upright traps (dart_totem, solar_obelisk, blizzard_crystal, scarab_obelisk, spore_pod, cursed_tombstone, abyssal_pearl_turret, dual_laser_turret, kitsune_lantern, rune_catalyst_pillar).
   */
  resolveEntityCollision(pos, radius) {
    for (const tr of this.traps) {
      if (!tr.alive || !tr.def.solid) continue;
      const r = tr.radius * 0.85;
      resolveCircleAABB(pos, radius, tr.x - r, tr.x + r, tr.z - r, tr.z + r);
    }
  }

  getDestructibleTraps() {
    return this.traps.filter((t) => t.alive && t.def.destructible);
  }

  /**
   * Player weapon/ability damage against destructible traps!
   */
  damageTrap(trap, dmg, game) {
    if (!trap || !trap.alive || !trap.def.destructible) return false;

    trap.hp -= dmg;
    trap.hitFlashTimer = 0.09;
    if (trap.parts.body) setHitFlash(trap.parts.body, true);

    if (trap.parts.hpBg) {
      trap.parts.hpBg.visible = true;
      const ratio = Math.max(0.001, trap.hp / trap.maxHp);
      trap.parts.hpFill.scale.x = ratio;
      trap.parts.hpFill.position.x = -(1 - ratio) * 0.48;
    }

    game.sound.playHit();
    game.spawnFloatingText(trap.x, 1.5, trap.z, `${Math.round(dmg)}`, 'dmg');

    // Damage-ONLY Unstable Runes: NEVER proximity-triggered — detonate ONLY when destroyed (hp <= 0)!
    if (trap.type.startsWith('unstable_')) {
      if (trap.hp <= 0) {
        this._detonateUnstableRune(trap, game);
        return true;
      }
      return false;
    }

    // Shooting an Explosive Rune or Cyber EMP Mine immediately arms a quick detonation!
    if (trap.type === 'explosive_rune' || trap.type === 'emp_mine') {
      if (trap.hp <= 0) {
        if (trap.type === 'emp_mine') this._detonateEmpMine(trap, game);
        else this._detonateRune(trap, game);
        return true;
      } else if (trap.state === 'idle') {
        trap.state = 'primed';
        trap.timer = 0.25;
        game.sound.playTrapWarning();
      }
      return false;
    }

    if (trap.hp <= 0) {
      trap.alive = false;
      trap.mesh.visible = false;
      game.sound.playCrateBreak();
      const burstCol =
        trap.type === 'solar_obelisk' || trap.type === 'scarab_obelisk'
          ? 0xffe066
          : trap.type === 'blizzard_crystal' || trap.type === 'abyssal_pearl_turret'
          ? 0x7ef5ff
          : trap.type === 'cursed_tombstone'
          ? 0x5cf2c8
          : trap.type === 'dual_laser_turret'
          ? 0xff4fd8
          : trap.type === 'kitsune_lantern'
          ? 0xff5a36
          : trap.type === 'spore_pod'
          ? 0xa47bf5
          : 0x9aa8b5;
      game.combat.spawnParticles(trap.x, 0.9, trap.z, burstCol, 14, 6.2, 1.2);
      game.combat.spawnShockwave(trap.x, trap.z, 1.8, burstCol, 0.28);
      game.spawnFloatingText(trap.x, 1.9, trap.z, '¡TRAMPA DESTRUIDA!', 'info');

      // Kitsune Lantern explodes in a fiery fox-fire blast when destroyed!
      if (trap.type === 'kitsune_lantern') {
        game.sound.playExplosion(false);
        game.combat.explodeArea({
          x: trap.x,
          z: trap.z,
          radius: 2.55,
          damage: 54 + this.biomeIndex * 18,
          color: 0xff5a36,
          destroyCrates: true,
          hitsAll: true,
          leavesEmbers: true,
          applyBurnDuration: 3.4,
          critChance: 0.12,
          critMult: 1.5,
        });
      }

      // Reward tactical trap destruction with 1–2 mana orbs!
      game.combat.spawnPickup(trap.x, trap.z, 'mana', 14);
      if (
        trap.type === 'solar_obelisk' ||
        trap.type === 'blizzard_crystal' ||
        trap.type === 'scarab_obelisk' ||
        trap.type === 'cursed_tombstone' ||
        trap.type === 'abyssal_pearl_turret' ||
        trap.type === 'dual_laser_turret' ||
        trap.type === 'kitsune_lantern'
      ) {
        game.combat.spawnPickup(trap.x, trap.z, 'mana', 14);
      }
      return true;
    }
    return false;
  }

  /**
   * Detonates one of the 4 damage-activated Unstable Runes (NEVER triggered by proximity!):
   * - unstable_fire_rune:    knockback + Burn blast (3.1m) + persistent 6.0s Fire Pool (3.0m)
   * - unstable_ice_rune:     instant Freeze close blast (2.85m) + 6 Ice Shards in 60° star (hitsAll, +1 Frost stack each)
   * - unstable_poison_rune:  5.5s Poison Cloud (3.5m) applying 6.0s Poison + Friendly Fire to everyone around/entering
   * - unstable_thunder_rune: 4.2s Thunder Storm field (4.6m) calling repeated sky-bolts (+1 Shock stack, 4 = Rooted!)
   */
  _detonateUnstableRune(trap, game) {
    if (!trap.alive) return;
    // Mark dead BEFORE triggering AoE so adjacent Unstable Runes can chain-detonate safely without recursion!
    trap.alive = false;
    trap.spent = true;
    trap.state = 'spent';
    const p = trap.parts;
    if (p.body) p.body.visible = false;
    if (p.auraRing) p.auraRing.visible = false;
    if (p.hpBg) p.hpBg.visible = false;
    if (p.scorch) p.scorch.visible = true;

    const biomeIdx = this.biomeIndex || 0;
    const element =
      trap.type === 'unstable_fire_rune'
        ? 'fire'
        : trap.type === 'unstable_ice_rune'
        ? 'ice'
        : trap.type === 'unstable_poison_rune'
        ? 'poison'
        : 'thunder';
    game.combat.detonateUnstableRuneEffect(element, trap.x, trap.z, biomeIdx);
  }

  _detonateRune(trap, game) {
    if (!trap.alive) return;
    trap.alive = false;
    trap.spent = true;
    trap.state = 'spent';
    const p = trap.parts;
    p.body.visible = false;
    p.dangerRing.visible = false;
    p.blastPreview.visible = false;
    if (p.hpBg) p.hpBg.visible = false;
    p.scorch.visible = true;

    const dmg = 65 + this.biomeIndex * 22;
    game.sound.playExplosion(true);
    game.combat.explodeArea({
      x: trap.x,
      z: trap.z,
      radius: 2.75,
      damage: dmg,
      color: 0xff5a36,
      destroyCrates: true,
      hitsAll: true,
      critChance: 0.15,
      critMult: 1.5,
    });
  }

  _detonateEmpMine(trap, game) {
    if (!trap.alive) return;
    trap.alive = false;
    trap.spent = true;
    trap.state = 'spent';
    const p = trap.parts;
    p.body.visible = false;
    p.dangerRing.visible = false;
    p.blastPreview.visible = false;
    if (p.hpBg) p.hpBg.visible = false;
    p.scorch.visible = true;

    const dmg = 60 + this.biomeIndex * 22;
    game.sound.playZap();
    game.sound.playExplosion(false);
    game.spawnFloatingText(trap.x, 2.0, trap.z, '⚡ ¡PULSO EMP!', 'info');
    game.combat.explodeArea({
      x: trap.x,
      z: trap.z,
      radius: 2.9,
      damage: dmg,
      stunDuration: 1.25,
      applyShockStacks: 2,
      color: 0x4ceeff,
      destroyCrates: true,
      hitsAll: true,
      critChance: 0.15,
      critMult: 1.5,
    });
  }

  _hurtEnemy(target, dmg, game, color = 0xffb740, knockFromX = null, knockFromZ = null) {
    if (!target || !target.alive) return;
    const effDmg = Math.max(1, Math.round(target.isBoss ? dmg * 0.5 : dmg));
    target.takeDamage(effDmg, game);
    game.spawnFloatingText(target.x, 1.95, target.z, `${effDmg}`, 'dmg');
    game.combat.spawnParticles(target.x, 0.95, target.z, color, 6, 4.5, 0.9);
    if (knockFromX !== null && !target.isBoss && target.alive) {
      const ang = angleBetween(knockFromX, knockFromZ, target.x, target.z);
      target.x += Math.cos(ang) * 0.45;
      target.z += Math.sin(ang) * 0.45;
      game.dungeon.resolveEntityCollision(target, target.radius);
    }
  }

  _canHitEnemyCooldown(trap, target, cdSec) {
    const rem = trap.enemyCooldowns.get(target) || 0;
    if (rem > 0) return false;
    trap.enemyCooldowns.set(target, cdSec);
    return true;
  }

  // ==================== MAIN TRAP UPDATE LOOP ====================
  update(dt, time, player, enemies, boss, dungeon, game) {
    const targets = [];
    for (const e of enemies) {
      if (e.alive) targets.push(e);
    }
    if (boss && boss.alive) targets.push(boss);

    for (const tr of this.traps) {
      if (!tr.alive) continue;

      // Hit flash reset & HP bar billboarding
      if (tr.hitFlashTimer > 0) {
        tr.hitFlashTimer -= dt;
        if (tr.hitFlashTimer <= 0 && tr.parts.body) {
          setHitFlash(tr.parts.body, false);
        }
      }
      if (tr.parts.hpBg && tr.parts.hpBg.visible) {
        tr.parts.hpBg.lookAt(game.camera.position);
      }

      // Tick per-enemy hit cooldowns
      if (tr.enemyCooldowns.size > 0) {
        for (const [key, val] of tr.enemyCooldowns.entries()) {
          if (val - dt <= 0 || !key.alive) tr.enemyCooldowns.delete(key);
          else tr.enemyCooldowns.set(key, val - dt);
        }
      }

      if (tr.spawnWarmup > 0) {
        tr.spawnWarmup = Math.max(0, tr.spawnWarmup - dt);
        const prog = 1 - tr.spawnWarmup / 0.78;
        const sc = 0.25 + 0.75 * (1 - (1 - prog) * (1 - prog));
        tr.mesh.scale.setScalar(sc);
        if (tr.spawnWarmup <= 0) {
          tr.mesh.scale.setScalar(1);
        }
        continue;
      }

      if (tr.deactivated) continue;

      switch (tr.type) {
        case 'spikes':
          this._updateSpikes(tr, dt, time, player, targets, game);
          break;
        case 'dart_totem':
          this._updateDartTotem(tr, dt, time, game);
          break;
        case 'explosive_rune':
          this._updateExplosiveRune(tr, dt, time, player, targets, game);
          break;
        case 'unstable_fire_rune':
        case 'unstable_ice_rune':
        case 'unstable_poison_rune':
        case 'unstable_thunder_rune':
          this._updateUnstableRune(tr, dt, time);
          break;
        case 'solar_obelisk':
          this._updateSolarObelisk(tr, dt, time, player, targets, dungeon, game);
          break;
        case 'celestial_bolt':
          this._updateCelestialBolt(tr, dt, time, player, targets, game);
          break;
        case 'blizzard_crystal':
          this._updateBlizzardCrystal(tr, dt, time, player, targets, game);
          break;
        case 'icicle_seal':
          this._updateIcicleSeal(tr, dt, time, player, targets, game);
          break;
        case 'scarab_obelisk':
          this._updateScarabObelisk(tr, dt, time, game);
          break;
        case 'quicksand_vortex':
          this._updateQuicksandVortex(tr, dt, time, player, targets, dungeon, game);
          break;
        case 'spore_pod':
          this._updateSporePod(tr, dt, time, player, targets, game);
          break;
        case 'thorn_roots':
          this._updateThornRoots(tr, dt, time, player, targets, game);
          break;
        case 'cursed_tombstone':
          this._updateCursedTombstone(tr, dt, time, game);
          break;
        case 'grave_hands':
          this._updateGraveHands(tr, dt, time, player, targets, game);
          break;
        case 'abyssal_pearl_turret':
          this._updateAbyssalPearlTurret(tr, dt, time, player, targets, game);
          break;
        case 'tidal_geyser':
          this._updateTidalGeyser(tr, dt, time, player, targets, dungeon, game);
          break;
        case 'magma_geyser':
          this._updateMagmaGeyser(tr, dt, time, player, targets, game);
          break;
        case 'obsidian_saw':
          this._updateObsidianSaw(tr, dt, time, player, targets, game);
          break;
        case 'dual_laser_turret':
          this._updateDualLaserTurret(tr, dt, time, player, targets, dungeon, game);
          break;
        case 'emp_mine':
          this._updateEmpMine(tr, dt, time, player, targets, game);
          break;
        case 'kitsune_lantern':
          this._updateKitsuneLantern(tr, dt, time, player, targets, game);
          break;
        case 'shuriken_seal':
          this._updateShurikenSeal(tr, dt, time, game);
          break;
        case 'rune_catalyst_pillar':
          this._updateRuneCatalystPillar(tr, dt, time, player, targets, game);
          break;
        case 'elemental_flux_rift':
          this._updateElementalFluxRift(tr, dt, time, player, targets, game);
          break;
        case 'poison_mud_pool':
          this._updatePoisonMudPool(tr, dt, time, player, targets, game);
          break;
        case 'electric_discharge_tower':
          this._updateElectricDischargeTower(tr, dt, time, player, targets, dungeon, game);
          break;
        case 'electric_field_tower':
          this._updateElectricFieldTower(tr, dt, time, player, targets, game);
          break;
      }
    }
  }

  /**
   * Unstable Runes idle animation ONLY — walking near or over them NEVER triggers them!
   * They exclusively detonate when damaged/destroyed (`hp <= 0`) inside `damageTrap`.
   */
  _updateUnstableRune(tr, dt, time) {
    const p = tr.parts;
    if (p.crystalGroup) {
      p.crystalGroup.rotation.y += dt * 1.9;
      p.crystalGroup.position.y = 0.78 + Math.sin(time * 3.6 + tr.phase) * 0.11;
    }
    if (p.orbitRing) {
      p.orbitRing.rotation.z += dt * 2.8;
    }
    if (p.auraMat) {
      p.auraMat.opacity = 0.28 + Math.sin(time * 4.0 + tr.phase) * 0.16;
    }
  }

  _hurtClonesInRadius(x, z, radius, game, onHitClone = null) {
    if (!game.combat) return;
    if (game.combat.clones.length > 0) {
      for (const c of game.combat.getLivingClones()) {
        if (dist2D(x, z, c.x, c.z) <= radius + c.radius * 0.45) {
          game.combat.damageClone(c, 1);
          if (c.alive && onHitClone) onHitClone(c);
        }
      }
    }
    if (game.combat.turrets && game.combat.turrets.length > 0) {
      for (const tr of game.combat.getLivingTurrets()) {
        if (dist2D(x, z, tr.x, tr.z) <= radius + tr.radius * 0.55) {
          game.combat.damageTurret(tr, 1);
        }
      }
    }
  }

  _hurtClonesOnSegment(x1, z1, x2, z2, hitWidth, game) {
    if (!game.combat) return;
    if (game.combat.clones.length > 0) {
      for (const c of game.combat.getLivingClones()) {
        const d2 = pointToSegmentDistSq(c.x, c.z, x1, z1, x2, z2);
        const hitR = hitWidth + c.radius * 0.75;
        if (d2 <= hitR * hitR) {
          game.combat.damageClone(c, 1);
        }
      }
    }
    if (game.combat.turrets && game.combat.turrets.length > 0) {
      for (const tr of game.combat.getLivingTurrets()) {
        const d2 = pointToSegmentDistSq(tr.x, tr.z, x1, z1, x2, z2);
        const hitR = hitWidth + tr.radius * 0.75;
        if (d2 <= hitR * hitR) {
          game.combat.damageTurret(tr, 1);
        }
      }
    }
  }

  _updateSpikes(tr, dt, time, player, targets, game) {
    const p = tr.parts;
    if (tr.state === 'idle') {
      // Trigger immediately when player OR enemy steps on the plate!
      let triggered = player.alive && !player.leapState && !player.dashState && dist2D(tr.x, tr.z, player.x, player.z) <= 1.02;
      if (!triggered) {
        for (const t of targets) {
          if (dist2D(tr.x, tr.z, t.x, t.z) <= 1.05 + t.radius * 0.4) {
            triggered = true;
            break;
          }
        }
      }
      if (triggered) {
        tr.state = 'warning';
        tr.timer = 0.62;
        game.sound.playTrapWarning();
      }
    } else if (tr.state === 'warning') {
      tr.timer -= dt;
      p.warnMat.opacity = 0.45 + Math.abs(Math.sin(time * 28)) * 0.45;
      p.body.position.x = Math.sin(time * 55) * 0.035;
      if (tr.timer <= 0) {
        tr.state = 'active';
        tr.timer = 1.05;
        tr.hitSet.clear();
        p.body.position.x = 0;
        p.warnMat.opacity = 0.25;
        p.spikesGroup.visible = true;
        p.spikesGroup.position.y = 0.06;
        game.sound.playSpikeSnap();
        game.combat.spawnParticles(tr.x, 0.3, tr.z, 0xdbe6ef, 6, 3.8, 0.75);
      }
    } else if (tr.state === 'active') {
      tr.timer -= dt;
      // Hurt player, clones & enemies standing on active spikes
      if (player.alive && dist2D(tr.x, tr.z, player.x, player.z) <= 0.96) {
        player.takeHit(game, true);
      }
      this._hurtClonesInRadius(tr.x, tr.z, 0.96, game);
      const spikeDmg = 28 + this.biomeIndex * 9;
      for (const t of targets) {
        if (!tr.hitSet.has(t) && dist2D(tr.x, tr.z, t.x, t.z) <= 1.05 + t.radius * 0.4) {
          tr.hitSet.add(t);
          this._hurtEnemy(t, spikeDmg, game, 0xdbe6ef, tr.x, tr.z);
        }
      }
      if (tr.timer <= 0) {
        tr.state = 'cooldown';
        tr.timer = 1.4;
        p.warnMat.opacity = 0;
      }
    } else if (tr.state === 'cooldown') {
      tr.timer -= dt;
      // Smooth retract below floor
      p.spikesGroup.position.y = Math.max(-0.78, p.spikesGroup.position.y - dt * 3.8);
      if (p.spikesGroup.position.y <= -0.74) p.spikesGroup.visible = false;
      if (tr.timer <= 0) {
        tr.state = 'idle';
        p.spikesGroup.visible = false;
      }
    }
  }

  _updateDartTotem(tr, dt, time, game) {
    const p = tr.parts;
    p.gem.rotation.y += dt * 2.4;

    if (tr.state === 'idle') {
      tr.timer -= dt;
      p.aimMat.opacity = 0;
      if (tr.timer <= 0) {
        tr.state = 'windup';
        tr.timer = 0.62;
        game.sound.playTrapWarning();
      }
    } else if (tr.state === 'windup') {
      tr.timer -= dt;
      const pulse = 0.35 + Math.abs(Math.sin(time * 24)) * 0.55;
      p.aimMat.opacity = pulse;
      p.gem.scale.setScalar(0.50 + (1 - tr.timer / 0.62) * 0.18);
      if (tr.timer <= 0) {
        const ang = DIR_ANGLES[tr.dir] ?? 0;
        const speed = 11.2 + this.biomeIndex * 1.1;
        game.combat.spawnProjectile({
          x: tr.x + Math.cos(ang) * 0.82,
          z: tr.z + Math.sin(ang) * 0.82,
          vx: Math.cos(ang) * speed,
          vz: Math.sin(ang) * speed,
          radius: 0.23,
          life: 2.2,
          fromPlayer: false,
          hitsEnemies: true,
          damage: 24 + this.biomeIndex * 8,
          color: 0xff5a5f,
          trailColor: 0xffd15c,
        });
        game.sound.playBow();
        p.gem.scale.setScalar(0.50);
        p.aimMat.opacity = 0;
        tr.state = 'idle';
        tr.timer = Math.max(1.65, 2.3 - this.biomeIndex * 0.22);
      }
    }
  }

  _updateExplosiveRune(tr, dt, time, player, targets, game) {
    const p = tr.parts;
    p.crystal.rotation.y += dt * (tr.state === 'primed' ? 12 : 2.2);

    if (tr.state === 'idle') {
      p.ringMat.opacity = 0.32 + Math.sin(time * 4.5 + tr.phase) * 0.16;
      let trigger = player.alive && !player.leapState && dist2D(tr.x, tr.z, player.x, player.z) <= 1.15;
      if (!trigger) {
        for (const t of targets) {
          if (dist2D(tr.x, tr.z, t.x, t.z) <= 1.15 + t.radius * 0.4) {
            trigger = true;
            break;
          }
        }
      }
      if (trigger) {
        tr.state = 'primed';
        tr.timer = 0.92;
        game.sound.playTrapWarning();
      }
    } else if (tr.state === 'primed') {
      tr.timer -= dt;
      const blink = Math.abs(Math.sin(time * 32));
      p.ringMat.opacity = 0.4 + blink * 0.6;
      p.blastMat.opacity = 0.35 + blink * 0.5;
      p.crystal.position.y = 0.28 + blink * 0.12;
      if (tr.timer <= 0) {
        this._detonateRune(tr, game);
      }
    }
  }

  _updateSolarObelisk(tr, dt, time, player, targets, dungeon, game) {
    const p = tr.parts;
    p.beamGroup.visible = true;
    tr.angle += dt * 0.78;
    p.crystal.rotation.y += dt * 2.5;
    p.crystal.position.y = 1.66 + Math.sin(time * 4.0 + tr.phase) * 0.06;

    // Raymarch against dungeon walls so the solar laser clips cleanly!
    const maxLen = 6.4;
    let finalLen = maxLen;
    const steps = 16;
    for (let i = 1; i <= steps; i++) {
      const d = (i / steps) * maxLen;
      const px = tr.x + Math.cos(tr.angle) * d;
      const pz = tr.z + Math.sin(tr.angle) * d;
      if (dungeon.projectileHitsWall(px, pz, 0.18)) {
        finalLen = d;
        break;
      }
    }

    p.beamGroup.rotation.y = -tr.angle;
    p.outerBeam.scale.x = finalLen;
    p.coreBeam.scale.x = finalLen;

    const endX = tr.x + Math.cos(tr.angle) * finalLen;
    const endZ = tr.z + Math.sin(tr.angle) * finalLen;

    // Player & Shadow Clone beam collision (respects invuln / dash / leap)
    if (player.alive) {
      const d2 = pointToSegmentDistSq(player.x, player.z, tr.x, tr.z, endX, endZ);
      const hitR = 0.24 + player.radius * 0.75;
      if (d2 <= hitR * hitR) {
        player.takeHit(game, true);
      }
    }
    this._hurtClonesOnSegment(tr.x, tr.z, endX, endZ, 0.24, game);

    // Enemy beam collision
    for (const t of targets) {
      const d2 = pointToSegmentDistSq(t.x, t.z, tr.x, tr.z, endX, endZ);
      const hitR = 0.28 + t.radius;
      if (d2 <= hitR * hitR && this._canHitEnemyCooldown(tr, t, 0.42)) {
        this._hurtEnemy(t, 19, game, 0xffe066);
      }
    }
  }

  _updateCelestialBolt(tr, dt, time, player, targets, game) {
    const p = tr.parts;
    p.outerSigil.rotation.z += dt * 0.8;

    if (tr.state === 'idle') {
      tr.timer -= dt;
      p.fillMat.opacity = 0;
      p.boltGroup.visible = false;
      p.sigilMat.opacity = 0.55;
      if (tr.timer <= 0) {
        tr.state = 'windup';
        tr.timer = 1.15;
        game.sound.playTrapWarning();
      }
    } else if (tr.state === 'windup') {
      tr.timer -= dt;
      const prog = 1 - Math.max(0, tr.timer / 1.15);
      p.chargeFill.scale.setScalar(0.08 + prog * 0.92);
      p.fillMat.opacity = 0.18 + prog * 0.48;
      p.sigilMat.opacity = 0.75 + Math.abs(Math.sin(time * 24)) * 0.25;
      if (Math.random() < dt * 14) {
        game.combat.spawnParticles(
          tr.x + randRange(-1.2, 1.2),
          0.3,
          tr.z + randRange(-1.2, 1.2),
          0xffe57f,
          1,
          3.0,
          0.7
        );
      }
      if (tr.timer <= 0) {
        tr.state = 'strike';
        tr.timer = 0.36;
        p.boltGroup.visible = true;
        p.fillMat.opacity = 0.75;
        game.sound.playZap();
        game.combat.spawnShockwave(tr.x, tr.z, tr.radius + 0.3, 0xffe57f, 0.32);
        game.combat.spawnParticles(tr.x, 1.0, tr.z, 0xe8ffff, 14, 7.0, 1.15);
        game.addShake(0.24);

        // Apply strike impact + Shock stack to player, clones & enemies
        if (player.alive && dist2D(tr.x, tr.z, player.x, player.z) <= tr.radius + 0.15) {
          player.takeHit(game, true);
          player.applyShock(1, {}, game);
        }
        this._hurtClonesInRadius(tr.x, tr.z, tr.radius + 0.15, game, (c) => {
          if (c.applyShock) c.applyShock(1, {}, game);
        });
        for (const t of targets) {
          if (dist2D(tr.x, tr.z, t.x, t.z) <= tr.radius + t.radius) {
            this._hurtEnemy(t, 42, game, 0xffe57f);
            if (t.applyStun) t.applyStun(0.75);
            if (t.alive && t.applyShock) t.applyShock(1, {}, game);
          }
        }
      }
    } else if (tr.state === 'strike') {
      tr.timer -= dt;
      const k = Math.max(0.05, tr.timer / 0.36);
      p.boltGroup.scale.set(k, 1, k);
      p.fillMat.opacity = k * 0.6;
      if (tr.timer <= 0) {
        p.boltGroup.visible = false;
        p.boltGroup.scale.set(1, 1, 1);
        tr.state = 'idle';
        tr.timer = 2.6;
      }
    }
  }

  _updateSporePod(tr, dt, time, player, targets, game) {
    const p = tr.parts;

    if (tr.state === 'idle') {
      p.body.scale.setScalar(1.0 + Math.sin(time * 3.0 + tr.phase) * 0.04);
      let near = player.alive && dist2D(tr.x, tr.z, player.x, player.z) <= 2.05;
      if (!near) {
        for (const t of targets) {
          if (dist2D(tr.x, tr.z, t.x, t.z) <= 2.05 + t.radius) {
            near = true;
            break;
          }
        }
      }
      if (near) {
        tr.state = 'swelling';
        tr.timer = 0.72;
        game.sound.playTrapWarning();
      }
    } else if (tr.state === 'swelling') {
      tr.timer -= dt;
      const prog = 1 - Math.max(0, tr.timer / 0.72);
      const wobble = Math.sin(time * 36) * 0.06;
      p.body.scale.set(1 + prog * 0.35 + wobble, 1 + prog * 0.25 - wobble, 1 + prog * 0.35 + wobble);
      if (tr.timer <= 0) {
        tr.state = 'cloud';
        tr.timer = 3.2;
        tr.playerCloudExposure = 0;
        p.body.scale.setScalar(0.55);
        p.cloudDisc.visible = true;
        p.cloudRim.visible = true;
        game.sound.playSpore();
        game.combat.spawnShockwave(tr.x, tr.z, 2.4, 0xa47bf5, 0.38);
        game.combat.spawnParticles(tr.x, 0.9, tr.z, 0x72ffd0, 14, 5.5, 1.0);
      }
    } else if (tr.state === 'cloud') {
      tr.timer -= dt;
      const fade = Math.min(1, tr.timer * 0.9);
      p.cloudMat.opacity = 0.34 * fade;
      p.cloudRimMat.opacity = 0.72 * fade;
      p.cloudRim.rotation.z += dt * 1.4;

      if (Math.random() < dt * 10) {
        game.combat.spawnParticles(
          tr.x + randRange(-2.0, 2.0),
          0.3,
          tr.z + randRange(-2.0, 2.0),
          Math.random() < 0.5 ? 0xa47bf5 : 0x72ffd0,
          1,
          2.0,
          0.75
        );
      }

      // Player inside toxic cloud: slows immediately; applies Poison + hurts if standing inside >= 0.75s!
      if (player.alive && dist2D(tr.x, tr.z, player.x, player.z) <= 2.4) {
        player.applySlow(0.55);
        tr.playerCloudExposure += dt;
        if (tr.playerCloudExposure >= 0.75) {
          tr.playerCloudExposure = 0;
          player.applyPoison(5.0, game);
          const res = player.takeHit(game, true);
          if (res.type !== 'ignored') {
            game.spawnFloatingText(player.x, 2.25, player.z, '¡ESPORAS!', 'dmg');
          }
        }
      } else {
        tr.playerCloudExposure = Math.max(0, tr.playerCloudExposure - dt * 1.5);
      }

      // Enemies inside toxic cloud: slowed + poisoned + periodic damage
      for (const t of targets) {
        if (dist2D(tr.x, tr.z, t.x, t.z) <= 2.45 + t.radius) {
          if (t.applySlow) t.applySlow(1.2);
          if (t.applyPoison) t.applyPoison(5.0, game);
          if (this._canHitEnemyCooldown(tr, t, 0.55)) {
            this._hurtEnemy(t, 15, game, 0xa47bf5);
          }
        }
      }

      if (tr.timer <= 0) {
        p.cloudDisc.visible = false;
        p.cloudRim.visible = false;
        tr.state = 'recharging';
        tr.timer = 4.2;
      }
    } else if (tr.state === 'recharging') {
      tr.timer -= dt;
      const grow = 1 - Math.max(0, tr.timer / 4.2);
      p.body.scale.setScalar(0.55 + grow * 0.45);
      if (tr.timer <= 0) {
        tr.state = 'idle';
        p.body.scale.setScalar(1);
      }
    }
  }

  _updateThornRoots(tr, dt, time, player, targets, game) {
    const p = tr.parts;
    if (tr.state === 'idle') {
      let stepped = player.alive && !player.leapState && !player.dashState && dist2D(tr.x, tr.z, player.x, player.z) <= 1.15;
      if (!stepped) {
        for (const t of targets) {
          if (dist2D(tr.x, tr.z, t.x, t.z) <= 1.15 + t.radius * 0.4) {
            stepped = true;
            break;
          }
        }
      }
      if (stepped) {
        tr.state = 'warning';
        tr.timer = 0.44;
        game.sound.playTrapWarning();
      }
    } else if (tr.state === 'warning') {
      tr.timer -= dt;
      p.warnMat.opacity = 0.4 + Math.abs(Math.sin(time * 30)) * 0.5;
      p.baseMesh.rotation.y = Math.sin(time * 48) * 0.06;
      if (tr.timer <= 0) {
        tr.state = 'active';
        tr.timer = 1.75;
        tr.hitSet.clear();
        p.baseMesh.rotation.y = 0;
        p.thornsGroup.visible = true;
        p.thornsGroup.position.y = 0.06;
        game.sound.playSpikeSnap();
        game.combat.spawnParticles(tr.x, 0.4, tr.z, 0x45b874, 8, 4.2, 0.85);
      }
    } else if (tr.state === 'active') {
      tr.timer -= dt;
      p.warnMat.opacity = 0.32;

      if (player.alive && dist2D(tr.x, tr.z, player.x, player.z) <= 1.18) {
        const wasSlowed = player.slowTimer > 0.2;
        player.applySlow(1.55);
        if (!wasSlowed) {
          game.spawnFloatingText(player.x, 2.2, player.z, '¡ENREDADO!', 'info');
        }
        player.takeHit(game, true);
      }
      this._hurtClonesInRadius(tr.x, tr.z, 1.18, game);

      for (const t of targets) {
        if (dist2D(tr.x, tr.z, t.x, t.z) <= 1.2 + t.radius * 0.45) {
          if (t.applySlow) t.applySlow(1.8);
          if (!tr.hitSet.has(t)) {
            tr.hitSet.add(t);
            this._hurtEnemy(t, 24, game, 0x45b874);
          }
        }
      }

      if (tr.timer <= 0) {
        tr.state = 'cooldown';
        tr.timer = 2.0;
        p.warnMat.opacity = 0;
      }
    } else if (tr.state === 'cooldown') {
      tr.timer -= dt;
      p.thornsGroup.position.y = Math.max(-0.78, p.thornsGroup.position.y - dt * 3.5);
      if (p.thornsGroup.position.y <= -0.74) p.thornsGroup.visible = false;
      if (tr.timer <= 0) {
        tr.state = 'idle';
        p.thornsGroup.visible = false;
      }
    }
  }

  _updateMagmaGeyser(tr, dt, time, player, targets, game) {
    const p = tr.parts;
    if (tr.state === 'idle') {
      tr.timer -= dt;
      p.warnMat.opacity = 0;
      p.flameGroup.visible = false;
      if (tr.timer <= 0) {
        tr.state = 'warning';
        tr.timer = 1.0;
        game.sound.playTrapWarning();
      }
    } else if (tr.state === 'warning') {
      tr.timer -= dt;
      const prog = 1 - Math.max(0, tr.timer / 1.0);
      p.warnMat.opacity = 0.35 + prog * 0.55;
      p.warnRing.scale.setScalar(0.85 + Math.abs(Math.sin(time * 22)) * 0.16);
      if (Math.random() < dt * 18) {
        game.combat.spawnParticles(
          tr.x + randRange(-0.75, 0.75),
          0.25,
          tr.z + randRange(-0.75, 0.75),
          Math.random() < 0.5 ? 0xffa630 : 0xff5a1f,
          1,
          4.2,
          0.8
        );
      }
      if (tr.timer <= 0) {
        tr.state = 'erupting';
        tr.timer = 1.15;
        p.flameGroup.visible = true;
        game.sound.playExplosion(false);
        game.combat.spawnShockwave(tr.x, tr.z, 1.55, 0xff7b1c, 0.35);
        game.combat.spawnParticles(tr.x, 1.2, tr.z, 0xffe57f, 12, 6.5, 1.1);
      }
    } else if (tr.state === 'erupting') {
      tr.timer -= dt;
      p.flameGroup.rotation.y += dt * 9.0;
      const pulse = 0.92 + Math.sin(time * 32) * 0.14;
      p.flameGroup.scale.set(pulse, 0.85 + Math.sin(time * 26) * 0.18, pulse);
      p.warnMat.opacity = 0.7;

      if (player.alive && dist2D(tr.x, tr.z, player.x, player.z) <= 1.22) {
        if (!player.hasBlessing('fire_ward')) {
          player.takeHit(game, true);
        }
        player.applyBurn(3.2, game);
      }
      this._hurtClonesInRadius(tr.x, tr.z, 1.22, game, (c) => {
        if (c.applyBurn) c.applyBurn(3.2, game);
      });
      for (const t of targets) {
        if (dist2D(tr.x, tr.z, t.x, t.z) <= 1.28 + t.radius * 0.5 && this._canHitEnemyCooldown(tr, t, 0.48)) {
          this._hurtEnemy(t, 36, game, 0xff6b2b);
          if (t.alive && t.applyBurn) t.applyBurn(3.5, game);
        }
      }

      if (tr.timer <= 0) {
        p.flameGroup.visible = false;
        p.warnMat.opacity = 0;
        tr.state = 'idle';
        tr.timer = 2.65;
      }
    }
  }

  _updateObsidianSaw(tr, dt, time, player, targets, game) {
    const p = tr.parts;
    p.blade.rotation.y += dt * 13.5;

    if (tr.timer > 0) {
      // Brief pause at end-bumper
      tr.timer -= dt;
    } else {
      tr.bladeOffset += tr.bladeDir * 4.7 * dt;
      if (tr.bladeOffset >= tr.railHalfLen) {
        tr.bladeOffset = tr.railHalfLen;
        tr.bladeDir = -1;
        tr.timer = 0.22;
      } else if (tr.bladeOffset <= -tr.railHalfLen) {
        tr.bladeOffset = -tr.railHalfLen;
        tr.bladeDir = 1;
        tr.timer = 0.22;
      }
    }

    const bx = tr.axis === 'x' ? tr.x + tr.bladeOffset : tr.x;
    const bz = tr.axis === 'z' ? tr.z + tr.bladeOffset : tr.z;
    p.blade.position.x = tr.axis === 'x' ? tr.bladeOffset : 0;
    p.blade.position.z = tr.axis === 'z' ? tr.bladeOffset : 0;

    if (Math.random() < dt * 10) {
      game.combat.spawnParticles(bx, 0.24, bz, 0xffa630, 1, 3.0, 0.6);
    }

    if (player.alive && dist2D(bx, bz, player.x, player.z) <= 0.88) {
      const res = player.takeHit(game, true);
      if (res.type !== 'ignored') game.sound.playSawHit();
    }
    this._hurtClonesInRadius(bx, bz, 0.88, game);

    for (const t of targets) {
      if (dist2D(bx, bz, t.x, t.z) <= 0.94 + t.radius * 0.65 && this._canHitEnemyCooldown(tr, t, 0.55)) {
        this._hurtEnemy(t, 34, game, 0xffa630, bx, bz);
        game.sound.playSawHit();
      }
    }
  }

  // ==================== NEW BIOME 1B / 2B / 3B TRAP BEHAVIORS ====================

  _updateBlizzardCrystal(tr, dt, time, player, targets, game) {
    const p = tr.parts;
    p.crystal.rotation.y += dt * (tr.state === 'windup' ? 7.5 : 2.0);
    p.crystal.position.y = 1.48 + Math.sin(time * 3.8 + tr.phase) * 0.08;
    p.pulseRim.rotation.z += dt * 0.65;

    if (tr.state === 'idle') {
      tr.timer -= dt;
      p.fillMat.opacity = 0;
      p.rimMat.opacity = 0.28 + Math.sin(time * 3.5 + tr.phase) * 0.1;
      if (tr.timer <= 0) {
        tr.state = 'windup';
        tr.timer = 0.85;
        game.sound.playTrapWarning();
      }
    } else if (tr.state === 'windup') {
      tr.timer -= dt;
      const prog = 1 - Math.max(0, tr.timer / 0.85);
      p.pulseFill.scale.setScalar(0.14 + prog * 0.86);
      p.fillMat.opacity = 0.14 + prog * 0.34;
      p.rimMat.opacity = 0.6 + Math.abs(Math.sin(time * 24)) * 0.35;
      p.crystal.position.x = Math.sin(time * 52) * 0.04;
      if (tr.timer <= 0) {
        p.crystal.position.x = 0;
        tr.state = 'pulse';
        tr.timer = 0.42;
        tr.hitSet.clear();
        p.pulseFill.scale.setScalar(1);
        p.fillMat.opacity = 0.58;
        game.sound.playSpore();
        game.combat.spawnShockwave(tr.x, tr.z, 2.75, 0x7ef5ff, 0.36);
        game.combat.spawnParticles(tr.x, 1.0, tr.z, 0xc2f8ff, 14, 6.0, 1.05);

        const frostRadius = 2.65;
        const frostDmg = 28 + this.biomeIndex * 8;
        if (player.alive && dist2D(tr.x, tr.z, player.x, player.z) <= frostRadius) {
          player.takeHit(game, true);
          player.applyFrost(1, {}, game);
        }
        this._hurtClonesInRadius(tr.x, tr.z, frostRadius, game, (c) => {
          if (c.applyFrost) c.applyFrost(1, {}, game);
        });
        for (const t of targets) {
          if (dist2D(tr.x, tr.z, t.x, t.z) <= frostRadius + t.radius) {
            this._hurtEnemy(t, frostDmg, game, 0x7ef5ff, tr.x, tr.z);
            if (t.alive && t.applyFrost) t.applyFrost(1, {}, game);
          }
        }
      }
    } else if (tr.state === 'pulse') {
      tr.timer -= dt;
      const fade = Math.max(0, tr.timer / 0.42);
      p.fillMat.opacity = 0.5 * fade;
      if (tr.timer <= 0) {
        p.fillMat.opacity = 0;
        tr.state = 'idle';
        tr.timer = 2.35;
      }
    }
  }

  _updateIcicleSeal(tr, dt, time, player, targets, game) {
    const p = tr.parts;
    if (tr.state === 'idle') {
      let triggered =
        player.alive && !player.leapState && !player.dashState && dist2D(tr.x, tr.z, player.x, player.z) <= 1.08;
      if (!triggered) {
        for (const t of targets) {
          if (dist2D(tr.x, tr.z, t.x, t.z) <= 1.1 + t.radius * 0.4) {
            triggered = true;
            break;
          }
        }
      }
      if (triggered) {
        tr.state = 'warning';
        tr.timer = 0.52;
        game.sound.playTrapWarning();
      }
    } else if (tr.state === 'warning') {
      tr.timer -= dt;
      p.warnMat.opacity = 0.45 + Math.abs(Math.sin(time * 30)) * 0.45;
      p.body.position.x = Math.sin(time * 58) * 0.035;
      if (tr.timer <= 0) {
        tr.state = 'active';
        tr.timer = 1.0;
        tr.hitSet.clear();
        p.body.position.x = 0;
        p.warnMat.opacity = 0.28;
        p.spikesGroup.visible = true;
        p.spikesGroup.position.y = 0.05;
        game.sound.playSpikeSnap();
        game.combat.spawnParticles(tr.x, 0.4, tr.z, 0xa8f3ff, 8, 4.4, 0.85);
      }
    } else if (tr.state === 'active') {
      tr.timer -= dt;
      if (player.alive && dist2D(tr.x, tr.z, player.x, player.z) <= 1.02) {
        const res = player.takeHit(game, true);
        if (res.type !== 'ignored') player.applyFrost(1, {}, game);
      }
      this._hurtClonesInRadius(tr.x, tr.z, 1.02, game, (c) => {
        if (c.applyFrost) c.applyFrost(1, {}, game);
      });
      const dmg = 30 + this.biomeIndex * 9;
      for (const t of targets) {
        if (!tr.hitSet.has(t) && dist2D(tr.x, tr.z, t.x, t.z) <= 1.08 + t.radius * 0.42) {
          tr.hitSet.add(t);
          this._hurtEnemy(t, dmg, game, 0x7ef5ff, tr.x, tr.z);
          if (t.alive && t.applyFrost) t.applyFrost(1, {}, game);
        }
      }
      if (tr.timer <= 0) {
        tr.state = 'cooldown';
        tr.timer = 1.45;
        p.warnMat.opacity = 0;
      }
    } else if (tr.state === 'cooldown') {
      tr.timer -= dt;
      p.spikesGroup.position.y = Math.max(-0.96, p.spikesGroup.position.y - dt * 4.2);
      if (p.spikesGroup.position.y <= -0.90) p.spikesGroup.visible = false;
      if (tr.timer <= 0) {
        tr.state = 'idle';
        p.spikesGroup.visible = false;
      }
    }
  }

  _updateCursedTombstone(tr, dt, time, game) {
    const p = tr.parts;
    p.orb.rotation.y += dt * 2.6;
    p.orb.position.y = 1.98 + Math.sin(time * 3.4 + tr.phase) * 0.08;

    if (tr.state === 'idle') {
      tr.timer -= dt;
      p.aimMat.opacity = 0;
      if (tr.timer <= 0) {
        tr.state = 'windup';
        tr.timer = 0.70;
        p.crossGroup.rotation.y = tr.crossDiag ? Math.PI / 4 : 0;
        game.sound.playTrapWarning();
      }
    } else if (tr.state === 'windup') {
      tr.timer -= dt;
      p.aimMat.opacity = 0.32 + Math.abs(Math.sin(time * 24)) * 0.5;
      p.orb.scale.setScalar(0.46 + (1 - Math.max(0, tr.timer / 0.70)) * 0.22);
      if (tr.timer <= 0) {
        const baseAng = tr.crossDiag ? Math.PI / 4 : 0;
        const speed = 10.6 + this.biomeIndex * 1.0;
        for (let k = 0; k < 4; k++) {
          const a = baseAng + (k * Math.PI) / 2;
          game.combat.spawnProjectile({
            x: tr.x + Math.cos(a) * 0.75,
            z: tr.z + Math.sin(a) * 0.75,
            vx: Math.cos(a) * speed,
            vz: Math.sin(a) * speed,
            radius: 0.23,
            life: 2.1,
            fromPlayer: false,
            hitsEnemies: true,
            damage: 26 + this.biomeIndex * 8,
            color: 0x5cf2c8,
            trailColor: 0xb08cff,
          });
        }
        game.sound.playBow();
        game.combat.spawnShockwave(tr.x, tr.z, 1.5, 0x5cf2c8, 0.25);
        p.orb.scale.set(0.46, 0.58, 0.46);
        p.aimMat.opacity = 0;
        tr.crossDiag = !tr.crossDiag;
        tr.state = 'idle';
        tr.timer = Math.max(1.75, 2.25 - this.biomeIndex * 0.18);
      }
    }
  }

  _updateGraveHands(tr, dt, time, player, targets, game) {
    const p = tr.parts;
    if (tr.state === 'idle') {
      let stepped =
        player.alive && !player.leapState && !player.dashState && dist2D(tr.x, tr.z, player.x, player.z) <= 1.15;
      if (!stepped) {
        for (const t of targets) {
          if (dist2D(tr.x, tr.z, t.x, t.z) <= 1.15 + t.radius * 0.4) {
            stepped = true;
            break;
          }
        }
      }
      if (stepped) {
        tr.state = 'warning';
        tr.timer = 0.45;
        game.sound.playTrapWarning();
      }
    } else if (tr.state === 'warning') {
      tr.timer -= dt;
      p.warnMat.opacity = 0.4 + Math.abs(Math.sin(time * 30)) * 0.5;
      p.baseMesh.rotation.y = Math.sin(time * 48) * 0.06;
      if (tr.timer <= 0) {
        tr.state = 'active';
        tr.timer = 1.75;
        tr.hitSet.clear();
        p.baseMesh.rotation.y = 0;
        p.clawsGroup.visible = true;
        p.clawsGroup.position.y = 0.06;
        game.sound.playSpikeSnap();
        game.combat.spawnParticles(tr.x, 0.45, tr.z, 0x5cf2c8, 8, 4.2, 0.85);
      }
    } else if (tr.state === 'active') {
      tr.timer -= dt;
      p.warnMat.opacity = 0.34;

      if (player.alive && dist2D(tr.x, tr.z, player.x, player.z) <= 1.18) {
        const wasSlowed = player.slowTimer > 0.2;
        player.applySlow(1.75);
        if (!wasSlowed) {
          game.spawnFloatingText(player.x, 2.2, player.z, '☠ ¡ATRAPADO!', 'info');
        }
        player.takeHit(game, true);
      }
      this._hurtClonesInRadius(tr.x, tr.z, 1.18, game);

      const dmg = 26 + this.biomeIndex * 8;
      for (const t of targets) {
        if (dist2D(tr.x, tr.z, t.x, t.z) <= 1.2 + t.radius * 0.45) {
          if (t.applySlow) t.applySlow(2.0);
          if (!tr.hitSet.has(t)) {
            tr.hitSet.add(t);
            this._hurtEnemy(t, dmg, game, 0x5cf2c8);
          }
        }
      }

      if (tr.timer <= 0) {
        tr.state = 'cooldown';
        tr.timer = 2.0;
        p.warnMat.opacity = 0;
      }
    } else if (tr.state === 'cooldown') {
      tr.timer -= dt;
      p.clawsGroup.position.y = Math.max(-0.84, p.clawsGroup.position.y - dt * 3.6);
      if (p.clawsGroup.position.y <= -0.80) p.clawsGroup.visible = false;
      if (tr.timer <= 0) {
        tr.state = 'idle';
        p.clawsGroup.visible = false;
      }
    }
  }

  _updateDualLaserTurret(tr, dt, time, player, targets, dungeon, game) {
    const p = tr.parts;
    p.beamGroup.visible = true;
    tr.angle += dt * 0.72;
    p.emitterHead.rotation.y = -tr.angle;
    p.beamGroup.rotation.y = -tr.angle;

    const raymarchLen = (ang) => {
      const maxLen = 5.8;
      let finalLen = maxLen;
      const steps = 16;
      for (let i = 1; i <= steps; i++) {
        const d = (i / steps) * maxLen;
        const px = tr.x + Math.cos(ang) * d;
        const pz = tr.z + Math.sin(ang) * d;
        if (dungeon.projectileHitsWall(px, pz, 0.18)) {
          finalLen = d;
          break;
        }
      }
      return finalLen;
    };

    const lenA = raymarchLen(tr.angle);
    const lenB = raymarchLen(tr.angle + Math.PI);
    p.outerBeamA.scale.x = lenA;
    p.coreBeamA.scale.x = lenA;
    p.outerBeamB.scale.x = lenB;
    p.coreBeamB.scale.x = lenB;

    const arms = [
      { ex: tr.x + Math.cos(tr.angle) * lenA, ez: tr.z + Math.sin(tr.angle) * lenA },
      { ex: tr.x + Math.cos(tr.angle + Math.PI) * lenB, ez: tr.z + Math.sin(tr.angle + Math.PI) * lenB },
    ];

    for (const arm of arms) {
      if (player.alive) {
        const d2 = pointToSegmentDistSq(player.x, player.z, tr.x, tr.z, arm.ex, arm.ez);
        const hitR = 0.24 + player.radius * 0.75;
        if (d2 <= hitR * hitR) {
          player.takeHit(game, true);
        }
      }
      this._hurtClonesOnSegment(tr.x, tr.z, arm.ex, arm.ez, 0.24, game);
      for (const t of targets) {
        const d2 = pointToSegmentDistSq(t.x, t.z, tr.x, tr.z, arm.ex, arm.ez);
        const hitR = 0.28 + t.radius;
        if (d2 <= hitR * hitR && this._canHitEnemyCooldown(tr, t, 0.42)) {
          this._hurtEnemy(t, 22, game, 0xff4fd8);
        }
      }
    }
  }

  _updateEmpMine(tr, dt, time, player, targets, game) {
    const p = tr.parts;
    p.core.rotation.y += dt * (tr.state === 'primed' ? 14 : 2.6);

    if (tr.state === 'idle') {
      p.ringMat.opacity = 0.34 + Math.sin(time * 5.2 + tr.phase) * 0.18;
      let trigger = player.alive && !player.leapState && dist2D(tr.x, tr.z, player.x, player.z) <= 1.2;
      if (!trigger) {
        for (const t of targets) {
          if (dist2D(tr.x, tr.z, t.x, t.z) <= 1.2 + t.radius * 0.4) {
            trigger = true;
            break;
          }
        }
      }
      if (trigger) {
        tr.state = 'primed';
        tr.timer = 0.85;
        game.sound.playTrapWarning();
      }
    } else if (tr.state === 'primed') {
      tr.timer -= dt;
      const blink = Math.abs(Math.sin(time * 36));
      p.ringMat.opacity = 0.45 + blink * 0.55;
      p.blastMat.opacity = 0.38 + blink * 0.52;
      p.core.position.y = 0.28 + blink * 0.14;
      if (tr.timer <= 0) {
        this._detonateEmpMine(tr, game);
      }
    }
  }

  /**
   * Tier 4 Signature Trap #1 — Pilar Catalizador de Runas:
   * Emits a periodic 5.5m prismatic catalyst pulse that AUTOMATICALLY detonates any
   * living Unstable Runes within reach (chain-reacting the room!), and blasts close targets (2.1m).
   */
  _updateRuneCatalystPillar(tr, dt, time, player, targets, game) {
    const p = tr.parts;
    const isWindup = tr.state === 'windup';
    p.prismGroup.rotation.y += dt * (isWindup ? 7.5 : 2.1);
    p.haloRing.rotation.z += dt * (isWindup ? 8.2 : 2.4);
    p.prismGroup.position.y = 2.22 + Math.sin(time * (isWindup ? 14 : 3.2) + tr.phase) * 0.1;

    if (tr.state === 'idle') {
      tr.timer -= dt;
      p.pulseFillMat.opacity = 0;
      p.reachMat.opacity = 0.14 + Math.sin(time * 3.4 + tr.phase) * 0.06;
      if (tr.timer <= 0) {
        tr.state = 'windup';
        tr.timer = 0.85;
        game.sound.playTrapWarning();
      }
    } else if (tr.state === 'windup') {
      tr.timer -= dt;
      const prog = 1 - Math.max(0, tr.timer / 0.85);
      p.pulseFillMat.opacity = 0.2 + prog * 0.45;
      p.pulseFill.scale.setScalar(0.35 + prog * 0.7);
      p.reachMat.opacity = 0.25 + prog * 0.55;
      if (tr.timer <= 0) {
        // Trigger catalyst wave: detonate ALL living Unstable Runes within 5.5m!
        const reachR = 5.5;
        const closeR = 2.15;
        game.combat.spawnShockwave(tr.x, tr.z, reachR, 0x52f2c8, 0.48);
        game.combat.spawnShockwave(tr.x, tr.z, closeR, 0xf4cc6e, 0.34);
        game.combat.spawnParticles(tr.x, 1.4, tr.z, 0x52f2c8, 16, 7.2, 1.0);
        game.sound.playZap();

        let detonatedCount = 0;
        const snapshot = [...this.traps];
        for (const other of snapshot) {
          if (!other.alive || other === tr) continue;
          if (!other.type.startsWith('unstable_')) continue;
          if (dist2D(tr.x, tr.z, other.x, other.z) <= reachR + 0.35) {
            this.damageTrap(other, 999, game);
            detonatedCount++;
          }
        }
        if (detonatedCount > 0) {
          game.spawnFloatingText(tr.x, 2.6, tr.z, `⚗️ ¡CATÁLISIS x${detonatedCount}!`, 'info');
        }

        // Close shock pulse damages & pushes entities hugging the pillar
        if (player.alive && !player.leapState && dist2D(tr.x, tr.z, player.x, player.z) <= closeR + player.radius * 0.5) {
          player.takeHit(game, true);
          const ang = angleBetween(tr.x, tr.z, player.x, player.z);
          player.x += Math.cos(ang) * 0.8;
          player.z += Math.sin(ang) * 0.8;
        }
        this._hurtClonesInRadius(tr.x, tr.z, closeR, game);
        for (const t of targets) {
          if (dist2D(tr.x, tr.z, t.x, t.z) <= closeR + t.radius) {
            this._hurtEnemy(t, 26, game, 0x52f2c8, tr.x, tr.z);
          }
        }

        tr.state = 'idle';
        tr.timer = 2.65;
        p.pulseFillMat.opacity = 0;
        p.pulseFill.scale.setScalar(1);
      }
    }
  }

  /**
   * Tier 4 Signature Trap #2 — Fisura de Flujo Elemental:
   * Continuously rotates through all 4 Unstable Rune elements (Fire → Ice → Poison → Thunder),
   * telegraphing the active element color before erupting in a 2.55m blast with full status effects!
   */
  _updateElementalFluxRift(tr, dt, time, player, targets, game) {
    const p = tr.parts;
    const pal = FLUX_PALETTES[tr.fluxElement] || FLUX_PALETTES.fire;
    p.coreCrystal.rotation.y += dt * (tr.state === 'windup' ? 9.5 : 2.6);
    p.coreCrystal.position.y = 0.36 + Math.sin(time * (tr.state === 'windup' ? 16 : 4.2) + tr.phase) * 0.08;

    if (tr.state === 'idle') {
      tr.timer -= dt;
      p.fillMat.opacity = 0;
      p.outerRimMat.opacity = 0.28 + Math.sin(time * 4.2 + tr.phase) * 0.14;
      if (tr.timer <= 0) {
        tr.state = 'windup';
        tr.timer = 0.95;
        game.sound.playTrapWarning();
      }
    } else if (tr.state === 'windup') {
      tr.timer -= dt;
      const prog = 1 - Math.max(0, tr.timer / 0.95);
      p.fillMat.opacity = 0.16 + prog * 0.48;
      p.fillDisc.scale.setScalar(0.25 + prog * 0.78);
      p.outerRimMat.opacity = 0.55 + Math.abs(Math.sin(time * 24)) * 0.45;
      if (tr.timer <= 0) {
        const blastR = 2.55;
        const elem = tr.fluxElement;
        game.combat.spawnShockwave(tr.x, tr.z, blastR, pal.main, 0.42);
        game.combat.spawnParticles(tr.x, 0.65, tr.z, pal.main, 16, 6.2, 0.95);
        if (elem === 'thunder') game.sound.playZap();
        else game.sound.playExplosion(false);

        const applyStatus = (ent) => {
          if (!ent || !ent.alive) return;
          if (elem === 'fire' && ent.applyBurn) ent.applyBurn(3.2, game);
          else if (elem === 'ice' && ent.applyFrost) ent.applyFrost(2, {}, game);
          else if (elem === 'poison' && ent.applyPoison) ent.applyPoison(6.0, game);
          else if (elem === 'thunder' && ent.applyShock) ent.applyShock(2, {}, game);
        };

        if (player.alive && !player.leapState && dist2D(tr.x, tr.z, player.x, player.z) <= blastR + player.radius * 0.45) {
          const res = player.takeHit(game, true);
          if (res.type !== 'ignored') applyStatus(player);
        }
        this._hurtClonesInRadius(tr.x, tr.z, blastR, game, (c) => applyStatus(c));
        for (const t of targets) {
          if (dist2D(tr.x, tr.z, t.x, t.z) <= blastR + t.radius * 0.5) {
            this._hurtEnemy(t, 34, game, pal.main, tr.x, tr.z);
            applyStatus(t);
          }
        }

        // Rotate to the next element for the next cycle!
        tr.fluxIndex = (tr.fluxIndex + 1) % FLUX_ELEMENTS.length;
        tr.fluxElement = FLUX_ELEMENTS[tr.fluxIndex];
        const nextPal = FLUX_PALETTES[tr.fluxElement];
        p.coreMat.color.setHex(nextPal.main);
        p.coreMat.emissive.setHex(nextPal.em);
        p.outerRimMat.color.setHex(nextPal.ring);
        p.fillMat.color.setHex(nextPal.main);

        tr.state = 'idle';
        tr.timer = 2.15;
        p.fillMat.opacity = 0;
        p.fillDisc.scale.setScalar(1);
      }
    }
  }

  // ==================== NEW BIOME 1C / 2C / 3C TRAP BEHAVIORS ====================

  /**
   * Tier 1C (Dunas de Anubis) — Obelisco Escarabajo:
   * Destructible sandstone obelisk firing alternating 4-way (+ / ×) solar Burn bolts!
   */
  _updateScarabObelisk(tr, dt, time, game) {
    const p = tr.parts;
    p.scarab.rotation.y += dt * (tr.state === 'windup' ? 7.2 : 2.2);
    p.scarab.position.y = 2.26 + Math.sin(time * 3.8 + tr.phase) * 0.08;

    if (tr.state === 'idle') {
      tr.timer -= dt;
      p.aimMat.opacity = 0;
      if (tr.timer <= 0) {
        tr.state = 'windup';
        tr.timer = 0.72;
        p.crossGroup.rotation.y = tr.crossDiag ? Math.PI / 4 : 0;
        game.sound.playTrapWarning();
      }
    } else if (tr.state === 'windup') {
      tr.timer -= dt;
      p.aimMat.opacity = 0.34 + Math.abs(Math.sin(time * 24)) * 0.52;
      p.scarab.scale.setScalar(0.48 + (1 - Math.max(0, tr.timer / 0.72)) * 0.2);
      if (tr.timer <= 0) {
        const baseAng = tr.crossDiag ? Math.PI / 4 : 0;
        const speed = 10.4 + this.biomeIndex * 1.0;
        for (let k = 0; k < 4; k++) {
          const a = baseAng + (k * Math.PI) / 2;
          game.combat.spawnProjectile({
            x: tr.x + Math.cos(a) * 0.78,
            z: tr.z + Math.sin(a) * 0.78,
            vx: Math.cos(a) * speed,
            vz: Math.sin(a) * speed,
            radius: 0.23,
            life: 2.15,
            fromPlayer: false,
            hitsEnemies: true,
            leavesEmbers: true,
            burnDuration: 3.0,
            damage: 25 + this.biomeIndex * 8,
            color: 0xffb740,
            trailColor: 0xff5a1f,
          });
        }
        game.sound.playBow();
        game.combat.spawnShockwave(tr.x, tr.z, 1.6, 0xffc83b, 0.26);
        p.scarab.scale.set(0.48, 0.56, 0.48);
        p.aimMat.opacity = 0;
        tr.crossDiag = !tr.crossDiag;
        tr.state = 'idle';
        tr.timer = Math.max(1.85, 2.35 - this.biomeIndex * 0.16);
      }
    }
  }

  /**
   * Tier 1C (Dunas de Anubis) — Vórtice de Arena Movediza:
   * Persistent swirling floor sinkhole that pulls & heavily slows players/enemies inward,
   * and periodically erupts in a golden sandburst damaging anyone inside the inner pit!
   */
  _updateQuicksandVortex(tr, dt, time, player, targets, dungeon, game) {
    const p = tr.parts;
    const isWindup = tr.state === 'windup';
    p.swirlGroup.rotation.y -= dt * (isWindup ? 5.6 : 2.1);

    // Gentle inward vortex pull + slow on player & non-boss enemies within 2.35m!
    const pullRadius = 2.35;
    if (player.alive && !player.leapState && !player.dashState) {
      const dp = dist2D(tr.x, tr.z, player.x, player.z);
      if (dp <= pullRadius && dp > 0.22) {
        const pullAng = angleBetween(player.x, player.z, tr.x, tr.z);
        const pullStr = (1.95 + (1 - dp / pullRadius) * 1.45) * dt;
        player.x += Math.cos(pullAng) * pullStr;
        player.z += Math.sin(pullAng) * pullStr;
        dungeon.resolveEntityCollision(player, player.radius);
        player.applySlow(0.35);
      }
    }
    for (const t of targets) {
      if (t.isBoss) continue;
      const de = dist2D(tr.x, tr.z, t.x, t.z);
      if (de <= pullRadius + t.radius * 0.4 && de > 0.25) {
        const pullAng = angleBetween(t.x, t.z, tr.x, tr.z);
        const pullStr = (1.85 + (1 - de / pullRadius) * 1.35) * dt;
        t.x += Math.cos(pullAng) * pullStr;
        t.z += Math.sin(pullAng) * pullStr;
        dungeon.resolveEntityCollision(t, t.radius);
        if (t.applySlow) t.applySlow(0.5);
      }
    }

    if (tr.state === 'idle') {
      tr.timer -= dt;
      p.burstMat.opacity = 0;
      p.warnMat.opacity = 0.24 + Math.sin(time * 3.8 + tr.phase) * 0.1;
      if (tr.timer <= 0) {
        tr.state = 'windup';
        tr.timer = 0.92;
        game.sound.playTrapWarning();
      }
    } else if (tr.state === 'windup') {
      tr.timer -= dt;
      const prog = 1 - Math.max(0, tr.timer / 0.92);
      p.burstMat.opacity = 0.16 + prog * 0.48;
      p.burstFill.scale.setScalar(0.25 + prog * 0.78);
      p.warnMat.opacity = 0.52 + Math.abs(Math.sin(time * 24)) * 0.38;
      if (tr.timer <= 0) {
        const innerR = 1.52;
        game.sound.playExplosion(false);
        game.combat.spawnShockwave(tr.x, tr.z, innerR + 0.35, 0xffc83b, 0.34);
        game.combat.spawnParticles(tr.x, 0.55, tr.z, 0xe8b366, 12, 5.2, 0.95);

        if (player.alive && !player.leapState && dist2D(tr.x, tr.z, player.x, player.z) <= innerR) {
          player.takeHit(game, true);
          player.applySlow(1.4);
        }
        this._hurtClonesInRadius(tr.x, tr.z, innerR, game);
        const dmg = 26 + this.biomeIndex * 8;
        for (const t of targets) {
          if (dist2D(tr.x, tr.z, t.x, t.z) <= innerR + t.radius * 0.5) {
            this._hurtEnemy(t, dmg, game, 0xffc83b, tr.x, tr.z);
          }
        }
        p.burstMat.opacity = 0;
        p.burstFill.scale.setScalar(1);
        tr.state = 'idle';
        tr.timer = 2.6;
      }
    }
  }

  /**
   * Tier 2C (Abismo de Atlántida) — Torreta de Perla Abisal:
   * Destructible ornate giant clam turret that aims toward the nearest target and fires
   * a 3-way tidal Frost-orb fan (+1 Frost stack, hurts players & enemies)!
   */
  _updateAbyssalPearlTurret(tr, dt, time, player, targets, game) {
    const p = tr.parts;
    p.pearl.rotation.y += dt * (tr.state === 'windup' ? 8.0 : 2.2);
    p.pearl.position.y = Math.sin(time * 3.6 + tr.phase) * 0.06;

    // Pick closest living target (player or enemy) for fair bidirectional tracking
    let aimTarget = player && player.alive ? player : null;
    let bestD = aimTarget ? dist2D(tr.x, tr.z, aimTarget.x, aimTarget.z) : 999;
    for (const t of targets) {
      const d = dist2D(tr.x, tr.z, t.x, t.z);
      if (d < bestD * 0.82) {
        bestD = d;
        aimTarget = t;
      }
    }

    if (tr.state === 'idle') {
      tr.timer -= dt;
      p.aimMat.opacity = 0;
      if (aimTarget) {
        tr.angle = angleBetween(tr.x, tr.z, aimTarget.x, aimTarget.z);
        p.turretHead.rotation.y = -tr.angle;
      }
      if (tr.timer <= 0) {
        tr.state = 'windup';
        tr.timer = 0.72;
        if (aimTarget) {
          tr.angle = angleBetween(tr.x, tr.z, aimTarget.x, aimTarget.z);
        }
        p.turretHead.rotation.y = -tr.angle;
        p.aimGroup.rotation.y = -tr.angle;
        game.sound.playTrapWarning();
      }
    } else if (tr.state === 'windup') {
      tr.timer -= dt;
      p.aimMat.opacity = 0.34 + Math.abs(Math.sin(time * 24)) * 0.52;
      p.pearl.scale.setScalar(0.62 + (1 - Math.max(0, tr.timer / 0.72)) * 0.2);
      if (tr.timer <= 0) {
        const speed = 10.6 + this.biomeIndex * 0.9;
        for (const off of [-0.34, 0, 0.34]) {
          const a = tr.angle + off;
          game.combat.spawnProjectile({
            x: tr.x + Math.cos(a) * 0.8,
            z: tr.z + Math.sin(a) * 0.8,
            vx: Math.cos(a) * speed,
            vz: Math.sin(a) * speed,
            radius: 0.24,
            life: 2.25,
            fromPlayer: false,
            hitsEnemies: true,
            frostStacks: 1,
            damage: 24 + this.biomeIndex * 8,
            color: 0x63f5d0,
            trailColor: 0x8ef7ff,
          });
        }
        game.sound.playBow();
        game.combat.spawnShockwave(tr.x, tr.z, 1.55, 0x63f5d0, 0.25);
        p.pearl.scale.setScalar(0.62);
        p.aimMat.opacity = 0;
        tr.state = 'idle';
        tr.timer = Math.max(1.85, 2.35 - this.biomeIndex * 0.16);
      }
    }
  }

  /**
   * Tier 2C (Abismo de Atlántida) — Géiser Abisal:
   * Persistent coral seabed vent that erupts a vertical water column dealing damage,
   * strong radial knockback outward, and +2 Frost stacks!
   */
  _updateTidalGeyser(tr, dt, time, player, targets, dungeon, game) {
    const p = tr.parts;
    if (tr.state === 'idle') {
      tr.timer -= dt;
      p.warnMat.opacity = 0;
      p.spoutGroup.visible = false;
      if (tr.timer <= 0) {
        tr.state = 'warning';
        tr.timer = 0.95;
        game.sound.playTrapWarning();
      }
    } else if (tr.state === 'warning') {
      tr.timer -= dt;
      const prog = 1 - Math.max(0, tr.timer / 0.95);
      p.warnMat.opacity = 0.35 + prog * 0.55;
      p.warnRing.scale.setScalar(0.84 + Math.abs(Math.sin(time * 24)) * 0.16);
      if (Math.random() < dt * 16) {
        game.combat.spawnParticles(
          tr.x + randRange(-0.8, 0.8),
          0.25,
          tr.z + randRange(-0.8, 0.8),
          Math.random() < 0.5 ? 0x63f5d0 : 0xb8f8ff,
          1,
          4.4,
          0.8
        );
      }
      if (tr.timer <= 0) {
        tr.state = 'erupting';
        tr.timer = 1.05;
        tr.hitSet.clear();
        p.spoutGroup.visible = true;
        game.sound.playSpore();
        game.combat.spawnShockwave(tr.x, tr.z, 1.95, 0x63f5d0, 0.38);
        game.combat.spawnParticles(tr.x, 1.4, tr.z, 0xd6fbff, 16, 7.0, 1.15);
      }
    } else if (tr.state === 'erupting') {
      tr.timer -= dt;
      p.spoutGroup.rotation.y += dt * 7.5;
      const pulse = 0.92 + Math.sin(time * 28) * 0.14;
      p.spoutGroup.scale.set(pulse, 0.9 + Math.sin(time * 24) * 0.16, pulse);
      p.warnMat.opacity = 0.72;

      const blastR = 1.38;
      if (player.alive && !player.leapState && dist2D(tr.x, tr.z, player.x, player.z) <= blastR) {
        const res = player.takeHit(game, true);
        if (res.type !== 'ignored') {
          player.applyFrost(2, {}, game);
          const ang = angleBetween(tr.x, tr.z, player.x, player.z) || Math.random() * Math.PI * 2;
          player.x += Math.cos(ang) * 1.45;
          player.z += Math.sin(ang) * 1.45;
          dungeon.resolveEntityCollision(player, player.radius);
          game.spawnFloatingText(player.x, 2.25, player.z, '🌊 ¡GÉISER!', 'shield');
        }
      }
      this._hurtClonesInRadius(tr.x, tr.z, blastR, game, (c) => {
        if (c.applyFrost) c.applyFrost(2, {}, game);
      });
      const dmg = 34 + this.biomeIndex * 9;
      for (const t of targets) {
        if (!tr.hitSet.has(t) && dist2D(tr.x, tr.z, t.x, t.z) <= blastR + t.radius * 0.5) {
          tr.hitSet.add(t);
          this._hurtEnemy(t, dmg, game, 0x63f5d0, tr.x, tr.z);
          if (t.alive && t.applyFrost) t.applyFrost(2, {}, game);
          if (t.alive && !t.isBoss && t.applyKnockback) {
            const ang = angleBetween(tr.x, tr.z, t.x, t.z) || 0;
            t.applyKnockback(Math.cos(ang), Math.sin(ang), 2.35, dungeon, game);
          }
        }
      }

      if (tr.timer <= 0) {
        p.spoutGroup.visible = false;
        p.warnMat.opacity = 0;
        tr.state = 'idle';
        tr.timer = 2.6;
      }
    }
  }

  /**
   * Tier 3C (Santuario de la Luna Carmesí) — Linterna Kitsune:
   * Destructible vermilion Tōrō lantern releasing 2–3 slow homing Kitsune fox-fire orbs
   * applying Burn, and exploding in a fiery blast when destroyed!
   */
  _updateKitsuneLantern(tr, dt, time, player, targets, game) {
    const p = tr.parts;
    p.flame.rotation.y += dt * (tr.state === 'windup' ? 9.0 : 2.8);
    p.flame.position.y = 1.38 + Math.sin(time * 4.5 + tr.phase) * 0.07;

    if (tr.state === 'idle') {
      tr.timer -= dt;
      p.auraMat.opacity = 0.24 + Math.sin(time * 3.8 + tr.phase) * 0.1;
      if (tr.timer <= 0) {
        tr.state = 'windup';
        tr.timer = 0.78;
        game.sound.playTrapWarning();
      }
    } else if (tr.state === 'windup') {
      tr.timer -= dt;
      const prog = 1 - Math.max(0, tr.timer / 0.78);
      p.auraMat.opacity = 0.45 + Math.abs(Math.sin(time * 26)) * 0.45;
      p.flame.scale.setScalar(0.42 + prog * 0.28);
      if (tr.timer <= 0) {
        const count = this.biomeIndex >= 2 ? 3 : 2;
        const baseAng = player && player.alive ? angleBetween(tr.x, tr.z, player.x, player.z) : 0;
        const speed = 6.6;
        for (let i = 0; i < count; i++) {
          const off = (i - (count - 1) / 2) * 0.95;
          const a = baseAng + off;
          game.combat.spawnProjectile({
            x: tr.x + Math.cos(a) * 0.85,
            z: tr.z + Math.sin(a) * 0.85,
            vx: Math.cos(a) * speed,
            vz: Math.sin(a) * speed,
            radius: 0.25,
            life: 3.15,
            fromPlayer: false,
            hitsEnemies: true,
            leavesEmbers: true,
            burnDuration: 3.2,
            homingTurnRate: 1.65,
            damage: 28 + this.biomeIndex * 8,
            color: 0xff5a36,
            trailColor: 0xffe066,
          });
        }
        game.sound.playSpore();
        game.combat.spawnShockwave(tr.x, tr.z, 1.8, 0xff6b35, 0.30);
        p.flame.scale.set(0.42, 0.56, 0.42);
        tr.state = 'idle';
        tr.timer = 2.85;
      }
    }
  }

  /**
   * Tier 3C (Santuario de la Luna Carmesí) — Sello de Shurikens:
   * Persistent engraved shinobi floor plate spinning and launching staggered 4-way (+ / ×)
   * razor shuriken bursts damaging players & enemies!
   */
  _updateShurikenSeal(tr, dt, time, game) {
    const p = tr.parts;
    p.rotor.rotation.y += dt * (tr.state === 'windup' ? 14.0 : 3.2);

    if (tr.state === 'idle') {
      tr.timer -= dt;
      p.aimMat.opacity = 0;
      if (tr.timer <= 0) {
        tr.state = 'windup';
        tr.timer = 0.68;
        p.crossGroup.rotation.y = tr.crossDiag ? Math.PI / 4 : 0;
        game.sound.playTrapWarning();
      }
    } else if (tr.state === 'windup') {
      tr.timer -= dt;
      p.aimMat.opacity = 0.36 + Math.abs(Math.sin(time * 26)) * 0.52;
      if (tr.timer <= 0) {
        const baseAng = tr.crossDiag ? Math.PI / 4 : 0;
        const speed = 12.2 + this.biomeIndex * 0.9;
        for (let k = 0; k < 4; k++) {
          const a = baseAng + (k * Math.PI) / 2;
          game.combat.spawnProjectile({
            x: tr.x + Math.cos(a) * 0.65,
            z: tr.z + Math.sin(a) * 0.65,
            vx: Math.cos(a) * speed,
            vz: Math.sin(a) * speed,
            radius: 0.22,
            life: 2.1,
            fromPlayer: false,
            hitsEnemies: true,
            damage: 30 + this.biomeIndex * 8,
            color: 0xeef5fc,
            trailColor: 0xff5a68,
          });
        }
        game.sound.playSawHit ? game.sound.playSawHit() : game.sound.playBow();
        game.combat.spawnShockwave(tr.x, tr.z, 1.45, 0xf2c14e, 0.24);
        p.aimMat.opacity = 0;
        tr.crossDiag = !tr.crossDiag;
        tr.state = 'idle';
        tr.timer = 1.95;
      }
    }
  }

  /**
   * Tier 4B (Islas de la Flor Celestial) — Pozo Fangoso Venenoso:
   * Irregular dark-purple & wine-red mud pool with toxic green bubbling patches and animated vapors.
   * Entering poisons the player (and enemies) with lingering damage-over-time after leaving!
   */
  _updatePoisonMudPool(tr, dt, time, player, targets, game) {
    const p = tr.parts;
    if (p.bubbles) {
      for (const b of p.bubbles) {
        const cyc = (time * 1.45 + b.phase) % 1;
        const sc = 0.08 + Math.sin(cyc * Math.PI) * 0.16;
        b.mesh.scale.setScalar(sc);
        b.mesh.position.y = 0.12 + cyc * 0.22;
      }
    }
    if (p.vapors) {
      for (const v of p.vapors) {
        const cyc = (time * 0.72 + v.phase) % 1;
        v.mesh.position.y = 0.22 + cyc * 0.85;
        v.mesh.position.x = v.vx + Math.sin(time * 2.1 + v.phase) * 0.14;
        v.mesh.scale.setScalar(0.16 + Math.sin(cyc * Math.PI) * 0.22);
        v.mesh.rotation.y += dt * 1.4;
      }
    }
    if (p.vaporMat) {
      p.vaporMat.opacity = 0.28 + Math.sin(time * 3.0 + tr.phase) * 0.12;
    }

    // Irregular oval collision check (rx = 1.48, rz = 1.24)
    const inPool = (ex, ez, extra = 0) => {
      const dx = (ex - tr.x) / (1.48 + extra);
      const dz = (ez - tr.z) / (1.24 + extra);
      return dx * dx + dz * dz <= 1.0;
    };

    if (player && player.alive && !player.isAirborne && inPool(player.x, player.z, player.radius * 0.35)) {
      player.applySlow(0.35);
      tr.playerCloudExposure += dt;
      if (tr.playerCloudExposure >= 0.28) {
        tr.playerCloudExposure = 0;
        player.applyPoison(5.2, game);
        if (game.combat) {
          game.combat.spawnParticles(player.x, 0.55, player.z, 0x5ef068, 5, 2.2, 0.45);
        }
      }
    } else {
      tr.playerCloudExposure = Math.max(0, tr.playerCloudExposure - dt * 0.5);
    }

    for (const t of targets) {
      if (!t.alive || t.def?.floating) continue;
      if (inPool(t.x, t.z, t.radius * 0.3) && this._canHitEnemyCooldown(tr, t, 1.35)) {
        if (t.applySlow) t.applySlow(0.9);
        if (t.applyPoison) t.applyPoison(4.2);
      }
    }
  }

  /**
   * Tier 4B (Islas de la Flor Celestial) — Opción 1: Torre de Descarga Dirigida:
   * Detects player in range, illuminates fuchsia crystal, draws a directed telegraph electric line,
   * and unleashes a pink-violet lightning bolt that deals damage & temporarily paralyzes on hit!
   */
  _updateElectricDischargeTower(tr, dt, time, player, targets, dungeon, game) {
    const p = tr.parts;
    const detectRange = 10.6;
    const maxLen = 11.0;

    const raymarchLen = (ang) => {
      let finalLen = maxLen;
      const steps = 22;
      for (let i = 1; i <= steps; i++) {
        const d = (i / steps) * maxLen;
        const px = tr.x + Math.cos(ang) * d;
        const pz = tr.z + Math.sin(ang) * d;
        if (dungeon.projectileHitsWall(px, pz, 0.16)) {
          finalLen = d;
          break;
        }
      }
      return Math.max(0.8, finalLen);
    };

    const setBeamLen = (len) => {
      const s = len / 11.0;
      p.aimLine.scale.x = s;
      p.aimLine.position.x = len * 0.5;
      p.boltBeam.scale.x = s;
      p.boltBeam.position.x = len * 0.5;
      p.boltCore.scale.x = s;
      p.boltCore.position.x = len * 0.5;
    };

    p.crystal.rotation.y += dt * (tr.state === 'windup' ? 11.0 : tr.state === 'active' ? 16.0 : 2.2);
    p.crystal.position.y = 2.02 + Math.sin(time * 4.2 + tr.phase) * 0.08;

    if (tr.state === 'idle') {
      p.lineMat.opacity = 0;
      p.boltMat.opacity = 0;
      p.boltCoreMat.opacity = 0;
      p.crystalMat.emissiveIntensity = 0.35 + Math.sin(time * 3.5 + tr.phase) * 0.12;
      p.crystal.scale.set(0.56, 0.82, 0.56);
      tr.timer -= dt;
      if (tr.timer <= 0 && player && player.alive && dist2D(tr.x, tr.z, player.x, player.z) <= detectRange) {
        tr.state = 'windup';
        tr.timer = 0.88;
        tr.angle = angleBetween(tr.x, tr.z, player.x, player.z);
        tr.hitSet.clear();
        game.sound.playTrapWarning();
      }
    } else if (tr.state === 'windup') {
      tr.timer -= dt;
      const prog = 1 - Math.max(0, tr.timer / 0.88);
      // Track player during the first 65% of charge, then lock line so dodging feels crisp & fair!
      if (prog < 0.65 && player && player.alive) {
        tr.angle = angleBetween(tr.x, tr.z, player.x, player.z);
      }
      const len = raymarchLen(tr.angle);
      tr.beamLen = len;
      setBeamLen(len);
      p.beamPivot.rotation.y = -tr.angle;
      p.crystalMat.emissiveIntensity = 0.65 + prog * 1.65;
      p.crystal.scale.set(0.56 + prog * 0.22, 0.82 + prog * 0.28, 0.56 + prog * 0.22);
      p.lineMat.opacity = 0.32 + prog * 0.55 + Math.abs(Math.sin(time * 28)) * 0.22;
      p.boltMat.opacity = 0;
      p.boltCoreMat.opacity = 0;

      if (tr.timer <= 0) {
        tr.state = 'active';
        tr.timer = 0.28;
        const endX = tr.x + Math.cos(tr.angle) * len;
        const endZ = tr.z + Math.sin(tr.angle) * len;
        if (game.sound.playElectricDischarge) game.sound.playElectricDischarge();
        else game.sound.playLightning();
        if (game.combat) {
          game.combat.spawnParticles(endX, 0.8, endZ, 0xff66c4, 12, 4.8, 0.55);
          game.combat.spawnShockwave(endX, endZ, 1.5, 0xc83e83, 0.24);
        }
      }
    } else if (tr.state === 'active') {
      tr.timer -= dt;
      const u = Math.max(0, tr.timer / 0.28);
      p.lineMat.opacity = 0;
      p.boltMat.opacity = 0.78 * u + Math.abs(Math.sin(time * 60)) * 0.22;
      p.boltCoreMat.opacity = 0.95 * u;
      p.crystalMat.emissiveIntensity = 2.2 * u + 0.4;

      const len = tr.beamLen || 8.0;
      const endX = tr.x + Math.cos(tr.angle) * len;
      const endZ = tr.z + Math.sin(tr.angle) * len;

      if (player && player.alive && !tr.hitSet.has('player')) {
        const d2 = pointToSegmentDistSq(player.x, player.z, tr.x, tr.z, endX, endZ);
        const hitR = 0.34 + player.radius * 0.75;
        if (d2 <= hitR * hitR) {
          tr.hitSet.add('player');
          const res = player.takeHit(game, true);
          if (res.type !== 'ignored') {
            player.applyShock(2, { forceRoot: true, rootDuration: 0.95 }, game);
            if (game.combat) {
              game.combat.spawnParticles(player.x, 1.2, player.z, 0xff66c4, 14, 5.2, 0.6);
            }
          }
        }
      }

      this._hurtClonesOnSegment(tr.x, tr.z, endX, endZ, 0.35, game);
      for (const t of targets) {
        if (!t.alive) continue;
        const d2 = pointToSegmentDistSq(t.x, t.z, tr.x, tr.z, endX, endZ);
        const hitR = 0.36 + t.radius;
        if (d2 <= hitR * hitR && this._canHitEnemyCooldown(tr, t, 0.45)) {
          this._hurtEnemy(t, 28, game, 0xff66c4);
          if (t.applyShock) t.applyShock(2, { forceRoot: true, rootDuration: 0.95 }, game);
        }
      }

      if (tr.timer <= 0) {
        p.boltMat.opacity = 0;
        p.boltCoreMat.opacity = 0;
        tr.state = 'idle';
        tr.timer = 2.45;
      }
    }
  }

  /**
   * Tier 4B (Islas de la Flor Celestial) — Opción 2: Torre de Campo Eléctrico:
   * Periodically activates a bright pink electric ring with violet ground energy lines around its base.
   * Any player entering the active circle is temporarily paralyzed with crackling pink-violet sparks!
   */
  _updateElectricFieldTower(tr, dt, time, player, targets, game) {
    const p = tr.parts;
    const fieldR = p.fieldRadius || 3.1;

    p.crystal.rotation.y += dt * (tr.state === 'active' ? 9.5 : tr.state === 'windup' ? 6.2 : 1.8);
    p.crystal.position.y = 1.94 + Math.sin(time * 4.5 + tr.phase) * 0.08;

    if (tr.state === 'idle') {
      p.ringMat.opacity = 0;
      p.fillMat.opacity = 0;
      p.spokeMat.opacity = 0;
      p.crystalMat.emissiveIntensity = 0.35 + Math.sin(time * 3.0 + tr.phase) * 0.14;
      tr.timer -= dt;
      if (tr.timer <= 0) {
        tr.state = 'windup';
        tr.timer = 0.78;
        tr.hitSet.clear();
        game.sound.playTrapWarning();
      }
    } else if (tr.state === 'windup') {
      tr.timer -= dt;
      const prog = 1 - Math.max(0, tr.timer / 0.78);
      p.ringMat.opacity = 0.25 + prog * 0.45 + Math.abs(Math.sin(time * 24)) * 0.22;
      p.fillMat.opacity = 0.06 + prog * 0.10;
      p.spokeMat.opacity = prog * 0.32;
      p.spokesGroup.rotation.y += dt * 3.2;
      p.crystalMat.emissiveIntensity = 0.7 + prog * 1.4;
      if (tr.timer <= 0) {
        tr.state = 'active';
        tr.timer = 2.55;
        tr.sparkTick = 0;
        if (game.sound.playElectricDischarge) game.sound.playElectricDischarge();
        else game.sound.playLightning();
        if (game.combat) {
          game.combat.spawnShockwave(tr.x, tr.z, fieldR, 0xff5ec4, 0.32);
        }
      }
    } else if (tr.state === 'active') {
      tr.timer -= dt;
      p.ringMat.opacity = 0.85 + Math.sin(time * 26) * 0.15;
      p.fillMat.opacity = 0.18 + Math.sin(time * 18) * 0.06;
      p.spokeMat.opacity = 0.68 + Math.sin(time * 32) * 0.22;
      p.spokesGroup.rotation.y += dt * 5.8;
      p.crystalMat.emissiveIntensity = 1.65 + Math.sin(time * 22) * 0.45;

      // Ambient crackling sparks inside the electric circle
      tr.sparkTick = (tr.sparkTick || 0) - dt;
      if (tr.sparkTick <= 0 && game.combat) {
        tr.sparkTick = 0.24;
        const a = Math.random() * Math.PI * 2;
        const r = 0.6 + Math.random() * (fieldR - 0.7);
        game.combat.spawnParticles(tr.x + Math.cos(a) * r, 0.35, tr.z + Math.sin(a) * r, 0xff6bd6, 4, 2.8, 0.38);
      }

      // Paralyze & damage player if stepping into the active field (fair 1-hit per cycle)
      if (player && player.alive && !tr.hitSet.has('player')) {
        if (dist2D(tr.x, tr.z, player.x, player.z) <= fieldR + player.radius * 0.35) {
          tr.hitSet.add('player');
          const res = player.takeHit(game, true);
          if (res.type !== 'ignored') {
            player.applyShock(2, { forceRoot: true, rootDuration: 0.95 }, game);
            if (game.combat) {
              game.combat.spawnParticles(player.x, 1.2, player.z, 0xd07cff, 12, 4.6, 0.55);
            }
          }
        }
      }

      for (const t of targets) {
        if (!t.alive) continue;
        if (dist2D(tr.x, tr.z, t.x, t.z) <= fieldR + t.radius * 0.35 && this._canHitEnemyCooldown(tr, t, 0.95)) {
          this._hurtEnemy(t, 20, game, 0xd07cff);
          if (t.applyShock) t.applyShock(1, { forceRoot: true, rootDuration: 0.8 }, game);
        }
      }

      if (tr.timer <= 0) {
        p.ringMat.opacity = 0;
        p.fillMat.opacity = 0;
        p.spokeMat.opacity = 0;
        tr.state = 'idle';
        tr.timer = 3.25;
      }
    }
  }
}
