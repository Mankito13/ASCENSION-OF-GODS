// Procedural Dungeon Room Builder for Multi-Room Connected Floors
// Low-poly stylized tabletop arena: diamond-grid pastel floor on a floating beveled slab,
// greedy-merged chamfered wall blocks with crisp navy outlines, recessed water/spore/magma basins,
// sawtooth layered-cone low-poly bushes, chunky crates, dashed doorway bars, and persistent room state.

import * as THREE from 'three';
import { TILE_SIZE, TILE_TYPES, RARITY_INFO, ROOM_TYPES } from '../core/constants.js';
import { getBiome } from './biomes.js';
import { getFloorTexture, getHazardTexture, getRuneRingTexture, getFootRingTexture } from '../core/textures.js';
import { PRIM, mergeParts, cachedGeometry, isSharedResource } from '../core/geometry.js';
import {
  createCrateMesh,
  createChestMesh,
  createBossChestMesh,
  createPotionMesh,
  createPortalMesh,
  createWeaponMesh,
  createMerchantNpcMesh,
  createShopPedestalMesh,
  createBlessingOrbMesh,
  createBlessingIconPlaqueMesh,
  createBlessingAltarMesh,
  createRiskAltarMesh,
  createBloodChallengeSealMesh,
  createEliteChamberSealMesh,
  createManaStructureMesh,
  createGoldStatueMesh,
  createOlympusColumnMesh,
  createBrokenColumnMesh,
  createTempleBrazierMesh,
  createCloudClusterMesh,
  createToonMat,
  createVertexToonMat,
  addOutline,
  setHitFlash,
  INK_HEX,
} from '../entities/models.js';
import { rollChestWeapon } from '../data/weapons.js';
import { rollBlessingChoices } from '../data/blessings.js';
import { resolveCircleAABB, circleIntersectsAABB } from '../core/math.js';
import { TrapManager } from './traps.js';
import { TUTORIAL_SIGN_DEFS } from '../data/tutorialData.js';
import { createWeaponPickupSkinAura, animateWeaponPickupSkinAura } from '../entities/skinModels.js';

function createTutorialIconSprite(iconText, accentColor = '#ffd15c') {
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 128;
  const ctx = c.getContext('2d');
  ctx.clearRect(0, 0, 128, 128);

  // Dark pill medallion with luminous border
  ctx.beginPath();
  ctx.arc(64, 64, 52, 0, Math.PI * 2);
  ctx.fillStyle = 'rgba(13, 25, 34, 0.92)';
  ctx.fill();
  ctx.lineWidth = 7;
  ctx.strokeStyle = accentColor;
  ctx.stroke();

  ctx.font = 'bold 56px "Segoe UI Emoji", "Apple Color Emoji", "Noto Color Emoji", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(iconText || '📜', 64, 67);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  const mat = new THREE.SpriteMaterial({ map: tex, transparent: true, depthTest: false });
  const sp = new THREE.Sprite(mat);
  sp.scale.set(1.22, 1.22, 1);
  return sp;
}

function createTutorialSignpostMesh(signDef) {
  const group = new THREE.Group();
  const accent = signDef?.accent || '#ffd15c';
  const accentHex = new THREE.Color(accent).getHex();

  // Low-poly ivory & gold marble signpost lectern
  const parts = [
    { g: PRIM.cyl(8), c: 0xf1e6cc, p: [0, 0.14, 0], s: [0.52, 0.28, 0.52] },
    { g: PRIM.cyl(6), c: 0x7d5738, p: [0, 0.72, 0], s: [0.16, 1.05, 0.16] },
    { g: PRIM.box(), c: 0x5c3c24, p: [0, 1.32, 0], s: [1.15, 0.76, 0.16] },
    { g: PRIM.box(), c: 0xf2c14e, p: [0, 1.32, 0.02], s: [1.22, 0.82, 0.08] },
    { g: PRIM.box(), c: 0x162634, p: [0, 1.32, 0.07], s: [0.96, 0.58, 0.04] },
  ];
  const post = addOutline(new THREE.Mesh(mergeParts(parts), createVertexToonMat()), 0.042, INK_HEX);
  group.add(post);

  const crystal = addOutline(
    new THREE.Mesh(new THREE.OctahedronGeometry(0.18, 0), createToonMat(accentHex, accentHex, 0.55)),
    0.028,
    INK_HEX
  );
  crystal.position.y = 2.02;
  group.add(crystal);

  const ring = new THREE.Mesh(
    new THREE.PlaneGeometry(2.6, 2.6),
    new THREE.MeshBasicMaterial({
      map: getRuneRingTexture(accent),
      transparent: true,
      opacity: 0.72,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    })
  );
  ring.rotation.x = -Math.PI / 2;
  ring.position.y = 0.055;
  group.add(ring);

  const iconSprite = createTutorialIconSprite(signDef?.icon || '📜', accent);
  iconSprite.position.set(0, 2.72, 0);
  iconSprite.renderOrder = 10;
  group.add(iconSprite);

  group.userData = { crystal, ring, iconSprite };
  return group;
}

function createTutorialArrowMesh() {
  const group = new THREE.Group();
  const shape = new THREE.Shape();
  shape.moveTo(0, 0.95);
  shape.lineTo(0.82, -0.25);
  shape.lineTo(0.34, -0.25);
  shape.lineTo(0.34, -0.92);
  shape.lineTo(-0.34, -0.92);
  shape.lineTo(-0.34, -0.25);
  shape.lineTo(-0.82, -0.25);
  shape.closePath();

  const geo = new THREE.ExtrudeGeometry(shape, { depth: 0.14, bevelEnabled: false });
  geo.rotateX(-Math.PI / 2);
  const mat = new THREE.MeshBasicMaterial({
    color: 0xffe066,
    transparent: true,
    opacity: 0.88,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
  const arrow = new THREE.Mesh(geo, mat);
  arrow.position.y = 0.12;
  group.add(arrow);

  const outerMat = new THREE.MeshBasicMaterial({
    color: 0x4cc9f0,
    transparent: true,
    opacity: 0.48,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
  const outer = new THREE.Mesh(geo.clone(), outerMat);
  outer.scale.set(1.28, 1, 1.28);
  outer.position.y = 0.09;
  group.add(outer);

  group.userData = { arrow, outer };
  return group;
}

/**
 * Creates a chamfered 2D rectangle shape centered at (0, 0).
 */
function makeChamferRectShape(w, d, chamfer = 0.24) {
  const hw = w * 0.5;
  const hd = d * 0.5;
  const c = Math.min(chamfer, hw * 0.45, hd * 0.45);
  const s = new THREE.Shape();
  s.moveTo(-hw + c, -hd);
  s.lineTo(hw - c, -hd);
  s.lineTo(hw, -hd + c);
  s.lineTo(hw, hd - c);
  s.lineTo(hw - c, hd);
  s.lineTo(-hw + c, hd);
  s.lineTo(-hw, hd - c);
  s.lineTo(-hw, -hd + c);
  s.closePath();
  return s;
}

/**
 * Builds a seamless single-mesh low-poly beveled wall slab with bright flat top
 * and darker shaded sides (vertex-colored by face normal) + crisp uniform navy outline.
 */
function createBeveledWallSlab(w, h, d, topHex, sideHex) {
  const chamfer = 0.30;
  const bevel = 0.14;
  const shape = makeChamferRectShape(Math.max(0.4, w - bevel * 2), Math.max(0.4, d - bevel * 2), chamfer);
  const rawGeo = new THREE.ExtrudeGeometry(shape, {
    depth: Math.max(0.2, h - bevel),
    bevelEnabled: true,
    bevelThickness: bevel,
    bevelSize: bevel,
    bevelSegments: 1,
  });
  // Rotate so top beveled cap sits at y = h and bottom rests cleanly at y = 0
  rawGeo.rotateX(Math.PI / 2);
  rawGeo.translate(0, h - bevel, 0);

  const geo = rawGeo.index ? rawGeo.toNonIndexed() : rawGeo;
  if (geo !== rawGeo) rawGeo.dispose();
  geo.computeVertexNormals();

  const pos = geo.getAttribute('position');
  const nor = geo.getAttribute('normal');
  const colors = new Float32Array(pos.count * 3);
  const topCol = new THREE.Color(topHex);
  const bevelCol = new THREE.Color(topHex).lerp(new THREE.Color(sideHex), 0.35);
  const sideCol = new THREE.Color(sideHex);

  for (let i = 0; i < pos.count; i++) {
    const ny = nor.getY(i);
    const col = ny > 0.85 ? topCol : ny > 0.25 ? bevelCol : sideCol;
    colors[i * 3] = col.r;
    colors[i * 3 + 1] = col.g;
    colors[i * 3 + 2] = col.b;
  }
  geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));

  const mesh = new THREE.Mesh(geo, createVertexToonMat());
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  addOutline(mesh, 0.072, INK_HEX);
  return mesh;
}

/**
 * Builds a recessed chamfered water / spore / magma basin with sandy bevel rim & crisp dark outline.
 */
function createHazardBasin(w, d, rimHex, hazardMat) {
  const group = new THREE.Group();
  const rimShape = makeChamferRectShape(w * 0.96, d * 0.96, 0.42);
  const rimGeo = new THREE.ExtrudeGeometry(rimShape, {
    depth: 0.12,
    bevelEnabled: false,
  });
  rimGeo.rotateX(Math.PI / 2);
  const rimMesh = new THREE.Mesh(rimGeo, createToonMat(rimHex));
  rimMesh.position.y = 0.08;
  rimMesh.receiveShadow = true;
  addOutline(rimMesh, 0.055, INK_HEX);

  const innerShape = makeChamferRectShape(w * 0.84, d * 0.84, 0.32);
  const waterGeo = new THREE.ShapeGeometry(innerShape);
  // Normalize UVs smoothly to world meters so ripple dashes stay uniform across any pool size
  const pos = waterGeo.getAttribute('position');
  const uv = waterGeo.getAttribute('uv');
  for (let i = 0; i < pos.count; i++) {
    uv.setXY(i, pos.getX(i) * 0.24 + 0.5, pos.getY(i) * 0.24 + 0.5);
  }
  waterGeo.rotateX(-Math.PI / 2);
  const waterMesh = new THREE.Mesh(waterGeo, hazardMat);
  waterMesh.position.y = 0.105;

  group.add(rimMesh, waterMesh);
  return group;
}

/**
 * Builds an iconic sawtooth low-poly bush patch (tight cluster of sharp upright faceted leaf cones)
 * matching reference Image 4! Cached per biome for blazing 60 FPS rendering.
 */
function createSawtoothBushMesh(biome) {
  const key = `bush_sawtooth_${biome.id}_v3`;
  const geo = cachedGeometry(key, () => {
    const shades = biome.bushShades || [0x3d853e, 0x52a34c, 0x6ec05f];
    const parts = [];
    const gridN = 3;
    const spacing = 0.54;
    let idx = 0;
    for (let rz = 0; rz < gridN; rz++) {
      for (let cx = 0; cx < gridN; cx++) {
        const ox = (cx - 1) * spacing + ((rz % 2) * 0.08 - 0.04);
        const oz = (rz - 1) * spacing + ((cx % 2) * 0.08 - 0.04);
        const isCenter = cx === 1 && rz === 1;
        const h = isCenter ? 1.28 : 0.86 + ((idx * 37) % 5) * 0.09;
        const w = isCenter ? 0.94 : 0.78 + ((idx * 19) % 3) * 0.07;
        const shade = shades[(cx + rz * 2) % shades.length];
        parts.push({
          g: PRIM.cone(4),
          c: shade,
          p: [ox, h * 0.5, oz],
          r: [0, (idx * 0.65) % Math.PI, 0],
          s: [w, h, w],
        });
        idx++;
      }
    }
    return mergeParts(parts);
  });

  const isCyber = biome.id === 'cyber_nexus';
  const isAtlantis = biome.id === 'atlantis_depths';
  const isJapan = biome.id === 'crimson_shrine';
  const isOlympus = biome.id === 'olympus';
  const mesh = new THREE.Mesh(
    geo,
    isCyber
      ? createVertexToonMat(0x2eb8e6, 0.18)
      : isAtlantis
      ? createVertexToonMat(0x2ad9c5, 0.14)
      : isJapan
      ? createVertexToonMat(0xf28db2, 0.08)
      : isOlympus
      ? createVertexToonMat(0xf2c14e, 0.06)
      : createVertexToonMat()
  );
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  addOutline(mesh, 0.048, INK_HEX);
  return mesh;
}

/**
 * Greedily merges contiguous grid cells of `targetType` into larger horizontal/vertical rectangles
 * so adjacent walls & ponds render as clean unified chamfered blocks instead of noisy tile grids!
 */
function mergeGridRectangles(grid, rows, cols, targetType) {
  const visited = Array.from({ length: rows }, () => Array(cols).fill(false));
  const rects = [];

  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      if (visited[r][c] || grid[r][c] !== targetType) continue;

      // Expand right as far as possible
      let w = 1;
      while (c + w < cols && !visited[r][c + w] && grid[r][c + w] === targetType) {
        w++;
      }

      // Expand downward as long as the full horizontal span matches
      let h = 1;
      outer: while (r + h < rows) {
        for (let k = 0; k < w; k++) {
          if (visited[r + h][c + k] || grid[r + h][c + k] !== targetType) break outer;
        }
        h++;
      }

      for (let dr = 0; dr < h; dr++) {
        for (let dc = 0; dc < w; dc++) {
          visited[r + dr][c + dc] = true;
        }
      }
      rects.push({ c, r, w, h });
    }
  }
  return rects;
}

export class DungeonRoom {
  constructor() {
    this.group = new THREE.Group();
    this.cols = 17;
    this.rows = 13;
    this.biomeIndex = 0;
    this.roomNode = null;
    this.isBossRoom = false;

    this.grid = [];
    this.wallBoxes = [];      // Blocks movement AND projectiles
    this.hazardBoxes = [];    // Blocks movement ONLY (projectiles fly over water/abyss/lava)
    this.doorBoxes = [];      // Active solid barrier boxes ONLY while doorsLocked === true
    this.doorBarriers = [];   // Visual energy barrier meshes on doorways
    this.doorTriggers = [];   // { dir, targetKey, minX, maxX, minZ, maxZ }
    this.doorsLocked = false;

    this.bushZones = [];
    this.crates = [];
    this.chests = [];         // { x, z, isBossChest, opened, unlocked, mesh }
    this.groundWeapons = [];  // { x, z, weapon, mesh, wVisual, glowRing, phase }
    this.groundPotions = [];  // { x, z, kind: 'hp'|'mana', mesh, phase }
    this.portal = null;
    this.tier4Portal = null;
    this.bloomTier4Portal = null;
    this.healShrine = null;
    this.merchantNpc = null;
    this.shopPedestals = [];
    this.riskAltar = null;
    this.blessingAltar = null;
    this.challengeSeal = null;
    this.destructibleStructure = null;
    this.cleared = false;
    this.hazardMaterial = null;
    this.spawnPoints = [];
    this.playerSpawn = { x: 0, z: 0 };
    this.olympusFlames = [];
    this.olympusClouds = [];
    this.bloomFloaters = [];
    this.tutorialSigns = [];
    this.tutorialNextArrow = null;
    this.trapManager = new TrapManager(this.group);
    this.weaponSkinResolver = null;
  }

  setWeaponSkinResolver(fn) {
    this.weaponSkinResolver = typeof fn === 'function' ? fn : null;
  }

  /**
   * Saves mutable room contents back into the FloorMap's roomNode before leaving the room.
   */
  saveStateToNode() {
    if (!this.roomNode) return;
    this.roomNode.cleared = this.cleared;
    this.roomNode.cratesState = this.crates.map((c) => c.alive);
    this.trapManager.saveStateToNode(this.roomNode);
    this.roomNode.chestsData = this.chests.map((ch) => ({
      x: ch.x,
      z: ch.z,
      isBossChest: ch.isBossChest,
      opened: ch.opened,
      unlocked: ch.unlocked,
    }));
    this.roomNode.groundWeaponsData = this.groundWeapons.map((gw) => ({
      x: gw.x,
      z: gw.z,
      weapon: { ...gw.weapon },
    }));
    this.roomNode.groundPotionsData = this.groundPotions.map((gp) => ({
      x: gp.x,
      z: gp.z,
      kind: gp.kind,
    }));
    if (this.healShrine) {
      this.roomNode.healShrineUsed = this.healShrine.used;
    }
    if (this.shopPedestals.length > 0) {
      this.roomNode.shopItems = this.shopPedestals.map((sp) => ({
        ...sp.item,
        weapon: sp.item.weapon ? { ...sp.item.weapon } : null,
        blessing: sp.item.blessing ? { ...sp.item.blessing } : null,
      }));
    }
    if (this.riskAltar) {
      this.roomNode.altarData = {
        used: Boolean(this.riskAltar.used),
      };
    }
    if (this.blessingAltar) {
      this.roomNode.blessingAltarData = {
        x: this.blessingAltar.x,
        z: this.blessingAltar.z,
        minRarity: this.blessingAltar.minRarity || null,
        used: Boolean(this.blessingAltar.used),
        preferImmunity: Boolean(this.blessingAltar.preferImmunity),
      };
    }
    if (this.destructibleStructure) {
      this.roomNode.structureData = {
        kind: this.destructibleStructure.kind,
        alive: Boolean(this.destructibleStructure.alive),
      };
    }
    if (this.tier4Portal || this.bloomTier4Portal) {
      this.roomNode.dualPortalsSpawned = true;
      this.roomNode.dualPortalsConfig = {
        crucible: Boolean(this.tier4Portal),
        bloom: Boolean(this.bloomTier4Portal),
      };
    }
  }

  clearScene() {
    this.trapManager.clear();
    const disposedGeos = new Set();
    const disposedMats = new Set();
    while (this.group.children.length > 0) {
      const child = this.group.children[0];
      this.group.remove(child);
      child.traverse((obj) => {
        if (obj.geometry && !isSharedResource(obj.geometry) && !disposedGeos.has(obj.geometry)) {
          obj.geometry.dispose();
          disposedGeos.add(obj.geometry);
        }
        if (
          obj.material &&
          !Array.isArray(obj.material) &&
          !obj.userData.isOutline &&
          !obj.material.userData?.shared &&
          !isSharedResource(obj.material) &&
          !disposedMats.has(obj.material)
        ) {
          obj.material.dispose();
          disposedMats.add(obj.material);
        }
      });
    }
    this.grid = [];
    this.wallBoxes = [];
    this.hazardBoxes = [];
    this.doorBoxes = [];
    this.doorBarriers = [];
    this.doorTriggers = [];
    this.doorsLocked = false;
    this.bushZones = [];
    this.crates = [];
    this.chests = [];
    this.groundWeapons = [];
    this.groundPotions = [];
    this.portal = null;
    this.tier4Portal = null;
    this.bloomTier4Portal = null;
    this.healShrine = null;
    this.merchantNpc = null;
    this.shopPedestals = [];
    this.riskAltar = null;
    this.blessingAltar = null;
    this.challengeSeal = null;
    this.destructibleStructure = null;
    this.spawnPoints = [];
    this.cleared = false;
    this.hazardMaterial = null;
    this.olympusFlames = [];
    this.olympusClouds = [];
    this.bloomFloaters = [];
    this.tutorialSigns = [];
    this.tutorialNextArrow = null;
  }

  gridToWorld(col, row) {
    const halfW = (this.cols * TILE_SIZE) / 2;
    const halfH = (this.rows * TILE_SIZE) / 2;
    return {
      x: col * TILE_SIZE - halfW + TILE_SIZE * 0.5,
      z: row * TILE_SIZE - halfH + TILE_SIZE * 0.5,
    };
  }

  getDoorEntrySpawn(enteredFromDir) {
    const midC = Math.floor(this.cols / 2);
    const midR = Math.floor(this.rows / 2);
    if (enteredFromDir === 'N') return this.gridToWorld(midC, 2);
    if (enteredFromDir === 'S') return this.gridToWorld(midC, this.rows - 3);
    if (enteredFromDir === 'W') return this.gridToWorld(2, midR);
    if (enteredFromDir === 'E') return this.gridToWorld(this.cols - 3, midR);
    return this.gridToWorld(midC, midR);
  }

  buildFromNode(biomeIndex, roomNode, enteredFromDir = null, extraTraps = 0, floorDepth = 0, ownedBlessingIds = new Set(), save = null) {
    this.clearScene();
    this.biomeIndex = biomeIndex;
    this.roomNode = roomNode;
    this.isBossRoom = roomNode.type === ROOM_TYPES.BOSS;
    this.cleared = roomNode.cleared;

    const biome = getBiome(biomeIndex);
    this.cols = this.isBossRoom ? 21 : 17;
    this.rows = this.isBossRoom ? 15 : 13;

    const midC = Math.floor(this.cols / 2);
    const midR = Math.floor(this.rows / 2);

    // Build perimeter walls with 3-tile wide doorway cutouts wherever a neighbor exists
    this.grid = Array.from({ length: this.rows }, (_, r) =>
      Array.from({ length: this.cols }, (_, c) => {
        const isTop = r === 0;
        const isBot = r === this.rows - 1;
        const isLeft = c === 0;
        const isRight = c === this.cols - 1;
        if (!isTop && !isBot && !isLeft && !isRight) return TILE_TYPES.FLOOR;

        if (isTop && roomNode.doors.N && Math.abs(c - midC) <= 1) return TILE_TYPES.FLOOR;
        if (isBot && roomNode.doors.S && Math.abs(c - midC) <= 1) return TILE_TYPES.FLOOR;
        if (isLeft && roomNode.doors.W && Math.abs(r - midR) <= 1) return TILE_TYPES.FLOOR;
        if (isRight && roomNode.doors.E && Math.abs(r - midR) <= 1) return TILE_TYPES.FLOOR;
        return TILE_TYPES.WALL;
      })
    );

    this.playerSpawn = this.getDoorEntrySpawn(enteredFromDir);

    // Interior layout based on room type & deterministic room variant (rich tactical blocks + ponds + bushes)
    if (this.isBossRoom) {
      const pCoords = [
        [4, 4], [5, 4],
        [this.cols - 6, 4], [this.cols - 5, 4],
        [4, this.rows - 5], [5, this.rows - 5],
        [this.cols - 6, this.rows - 5], [this.cols - 5, this.rows - 5],
      ];
      for (const [c, r] of pCoords) this.grid[r][c] = TILE_TYPES.WALL;
      this.grid[2][2] = TILE_TYPES.BUSH;
      this.grid[2][this.cols - 3] = TILE_TYPES.BUSH;
      this.grid[this.rows - 3][2] = TILE_TYPES.BUSH;
      this.grid[this.rows - 3][this.cols - 3] = TILE_TYPES.BUSH;
    } else if (
      roomNode.isTutorialRoom ||
      roomNode.type === ROOM_TYPES.START ||
      roomNode.type === ROOM_TYPES.TREASURE ||
      roomNode.type === ROOM_TYPES.SHOP ||
      roomNode.type === ROOM_TYPES.ALTAR ||
      roomNode.type === ROOM_TYPES.CHALLENGE ||
      roomNode.type === ROOM_TYPES.ELITE_TRAP ||
      roomNode.type === ROOM_TYPES.MANA_ROOM ||
      roomNode.type === ROOM_TYPES.GOLD_ROOM
    ) {
      this.grid[2][2] = TILE_TYPES.BUSH;
      this.grid[2][this.cols - 3] = TILE_TYPES.BUSH;
      this.grid[this.rows - 3][2] = TILE_TYPES.BUSH;
      this.grid[this.rows - 3][this.cols - 3] = TILE_TYPES.BUSH;
    } else {
      const pattern = roomNode.layoutVariant % 4;
      if (pattern === 0) {
        // Side turquoise pools + sleek cover bars (evoking Image 4!)
        for (let r = 4; r <= this.rows - 5; r++) {
          this.grid[r][3] = TILE_TYPES.WATER;
          this.grid[r][this.cols - 4] = TILE_TYPES.WATER;
        }
        this.grid[midR - 2][midC - 2] = TILE_TYPES.WALL;
        this.grid[midR - 2][midC - 1] = TILE_TYPES.WALL;
        this.grid[midR + 2][midC + 1] = TILE_TYPES.WALL;
        this.grid[midR + 2][midC + 2] = TILE_TYPES.WALL;
        this.grid[3][midC] = TILE_TYPES.BUSH;
        this.grid[this.rows - 4][midC] = TILE_TYPES.BUSH;
      } else if (pattern === 1) {
        this.grid[4][4] = TILE_TYPES.WALL;
        this.grid[4][5] = TILE_TYPES.WALL;
        this.grid[this.rows - 5][this.cols - 6] = TILE_TYPES.WALL;
        this.grid[this.rows - 5][this.cols - 5] = TILE_TYPES.WALL;
        this.grid[4][this.cols - 5] = TILE_TYPES.WATER;
        this.grid[5][this.cols - 5] = TILE_TYPES.WATER;
        this.grid[this.rows - 6][4] = TILE_TYPES.WATER;
        this.grid[this.rows - 5][4] = TILE_TYPES.WATER;
        this.grid[midR - 1][midC] = TILE_TYPES.BUSH;
        this.grid[midR + 1][midC] = TILE_TYPES.BUSH;
      } else if (pattern === 2) {
        this.grid[4][4] = TILE_TYPES.WALL;
        this.grid[5][4] = TILE_TYPES.WALL;
        this.grid[this.rows - 6][this.cols - 5] = TILE_TYPES.WALL;
        this.grid[this.rows - 5][this.cols - 5] = TILE_TYPES.WALL;
        this.grid[4][this.cols - 6] = TILE_TYPES.WATER;
        this.grid[4][this.cols - 5] = TILE_TYPES.WATER;
        this.grid[this.rows - 5][4] = TILE_TYPES.WATER;
        this.grid[this.rows - 5][5] = TILE_TYPES.WATER;
        this.grid[midR][4] = TILE_TYPES.BUSH;
        this.grid[midR][this.cols - 5] = TILE_TYPES.BUSH;
      } else {
        // Horizontal pools + central vertical cover walls
        this.grid[3][3] = TILE_TYPES.WATER;
        this.grid[3][4] = TILE_TYPES.WATER;
        this.grid[this.rows - 4][this.cols - 5] = TILE_TYPES.WATER;
        this.grid[this.rows - 4][this.cols - 4] = TILE_TYPES.WATER;
        this.grid[midR - 1][midC - 3] = TILE_TYPES.WALL;
        this.grid[midR][midC - 3] = TILE_TYPES.WALL;
        this.grid[midR][midC + 3] = TILE_TYPES.WALL;
        this.grid[midR + 1][midC + 3] = TILE_TYPES.WALL;
        this.grid[3][midC] = TILE_TYPES.BUSH;
        this.grid[this.rows - 4][midC] = TILE_TYPES.BUSH;
      }
    }

    // 1) Floating Tabletop Floor Slab + Crisp Diamond-Grid Floor Surface
    const floorW = this.cols * TILE_SIZE;
    const floorH = this.rows * TILE_SIZE;

    // Thick beveled floating stone/terracotta cliff base strictly UNDER the floor plane!
    const slabShape = makeChamferRectShape(floorW + 0.55, floorH + 0.55, 0.75);
    const slabGeo = new THREE.ExtrudeGeometry(slabShape, {
      depth: 1.65,
      bevelEnabled: true,
      bevelThickness: 0.14,
      bevelSize: 0.10,
      bevelSegments: 1,
    });
    slabGeo.rotateX(Math.PI / 2);
    const cliffSlab = addOutline(new THREE.Mesh(slabGeo, createToonMat(biome.cliffSideHex)), 0.10, INK_HEX);
    // Top of bevel is +0.14 local, so y = -0.22 places cliff top safely at -0.08 below floor (y = 0)
    cliffSlab.position.y = -0.22;
    cliffSlab.receiveShadow = true;
    this.group.add(cliffSlab);
    this._freezeStatic(cliffSlab);

    const floorTex = getFloorTexture(
      biome.id,
      biome.floorBase,
      biome.floorAccent,
      biome.floorGrout,
      biome.floorDiamond
    );
    floorTex.repeat.set(this.cols / 2, this.rows / 2);
    const floorMesh = new THREE.Mesh(
      new THREE.PlaneGeometry(floorW, floorH),
      new THREE.MeshLambertMaterial({ map: floorTex })
    );
    floorMesh.rotation.x = -Math.PI / 2;
    floorMesh.position.y = 0.0;
    floorMesh.receiveShadow = true;
    this.group.add(floorMesh);
    this._freezeStatic(floorMesh);

    // 2) Collision AABBs per tile + Bushes
    const halfTile = TILE_SIZE * 0.5;
    for (let r = 0; r < this.rows; r++) {
      for (let c = 0; c < this.cols; c++) {
        const type = this.grid[r][c];
        const pos = this.gridToWorld(c, r);
        if (type === TILE_TYPES.WALL) {
          this.wallBoxes.push({
            minX: pos.x - halfTile,
            maxX: pos.x + halfTile,
            minZ: pos.z - halfTile,
            maxZ: pos.z + halfTile,
          });
        } else if (type === TILE_TYPES.WATER) {
          this.hazardBoxes.push({
            minX: pos.x - halfTile,
            maxX: pos.x + halfTile,
            minZ: pos.z - halfTile,
            maxZ: pos.z + halfTile,
          });
        } else if (type === TILE_TYPES.BUSH) {
          const bush = createSawtoothBushMesh(biome);
          bush.position.set(pos.x, 0, pos.z);
          this.group.add(bush);
          this._freezeStatic(bush);
          this.bushZones.push({ x: pos.x, z: pos.z, radius: TILE_SIZE * 0.65 });
        }
      }
    }

    // 3) Greedy-merged Sleek Chamfered Wall Slabs (outer walls slightly taller, interior cover blocks sleek & readable!)
    const wallRects = mergeGridRectangles(this.grid, this.rows, this.cols, TILE_TYPES.WALL);
    for (const rect of wallRects) {
      const topLeft = this.gridToWorld(rect.c, rect.r);
      const botRight = this.gridToWorld(rect.c + rect.w - 1, rect.r + rect.h - 1);
      const cx = (topLeft.x + botRight.x) * 0.5;
      const cz = (topLeft.z + botRight.z) * 0.5;
      const isPerimeter =
        rect.r === 0 || rect.r + rect.h === this.rows || rect.c === 0 || rect.c + rect.w === this.cols;
      const wallH = isPerimeter ? 1.85 : 1.48;
      const slabW = rect.w * TILE_SIZE - 0.06;
      const slabD = rect.h * TILE_SIZE - 0.06;
      const slab = createBeveledWallSlab(
        slabW,
        wallH,
        slabD,
        biome.wallTopHex,
        biome.wallSideHex
      );
      slab.position.set(cx, 0, cz);
      this.group.add(slab);
      this._freezeStatic(slab);

      // Solar Olympus interior marble cover blocks get a sleek inlaid Olympic gold frieze cap + warm flame brazier on North blocks!
      if (biome.id === 'olympus' && !isPerimeter) {
        const trimGeo = new THREE.BoxGeometry(Math.max(0.4, slabW - 0.72), 0.07, Math.max(0.4, slabD - 0.72));
        const trimMesh = new THREE.Mesh(trimGeo, createToonMat(biome.wallTrimHex, 0xd4961a, 0.14));
        trimMesh.position.set(cx, wallH + 0.035, cz);
        addOutline(trimMesh, 0.036, INK_HEX);
        this.group.add(trimMesh);
        this._freezeStatic(trimMesh);

        // Place a sacred golden Olympic fire brazier atop interior marble slabs in the upper half of the room!
        if (cz <= 0.5) {
          const innerBrazier = createTempleBrazierMesh(0.68);
          innerBrazier.position.set(cx, wallH + 0.05, cz);
          this.group.add(innerBrazier);
          if (innerBrazier.userData.flame) {
            this.olympusFlames.push({ mesh: innerBrazier.userData.flame, phase: cx * 0.7 + cz * 0.4 });
          }
        }
      }
    }

    // 3b) Bespoke Solar Olympus Acropolis Architecture (fluted Doric columns, golden braziers, sunburst floor mosaic & sky clouds!)
    if (biome.id === 'olympus') {
      const wallTopY = 1.80;
      const midC = Math.floor(this.cols / 2);

      // Gleaming inlaid Olympic Sunburst Mosaic Medallion at the center of the marble plaza floor!
      const sunGroup = new THREE.Group();
      sunGroup.position.set(0, 0.015, 0);
      const goldMat = new THREE.MeshBasicMaterial({
        color: 0xe8a825,
        transparent: true,
        opacity: 0.42,
        depthWrite: false,
      });
      const outerRing = new THREE.Mesh(new THREE.RingGeometry(2.35, 2.65, 32), goldMat);
      outerRing.rotation.x = -Math.PI / 2;
      const innerRing = new THREE.Mesh(new THREE.RingGeometry(1.15, 1.38, 24), goldMat);
      innerRing.rotation.x = -Math.PI / 2;
      sunGroup.add(outerRing, innerRing);
      const rayGeo = new THREE.ConeGeometry(0.28, 1.05, 3);
      rayGeo.rotateX(-Math.PI / 2);
      for (let i = 0; i < 12; i++) {
        const a = (i / 12) * Math.PI * 2;
        const ray = new THREE.Mesh(rayGeo, goldMat);
        ray.position.set(Math.cos(a) * 1.85, 0, Math.sin(a) * 1.85);
        ray.rotation.y = -a + Math.PI / 2;
        sunGroup.add(ray);
      }
      this.group.add(sunGroup);
      this._freezeStatic(sunGroup);

      // Fluted marble Doric columns on NW/NE corners & framing North temple wall (height tuned so golden capitals stay inside viewport!)
      const colCoords = [
        [0, 0, 1.72],
        [this.cols - 1, 0, 1.72],
        [4, 0, 1.55],
        [this.cols - 5, 0, 1.55],
      ];
      for (const [cc, cr, ch] of colCoords) {
        const p = this.gridToWorld(cc, cr);
        const colMesh = createOlympusColumnMesh(ch);
        colMesh.position.set(p.x, wallTopY, p.z);
        this.group.add(colMesh);
        this._freezeStatic(colMesh);
      }

      // Fractured marble ruin columns along upper West/East perimeter masonry
      const brokenCoords = [
        [0, 3, 1.15],
        [this.cols - 1, 3, 1.15],
      ];
      for (const [bc, br, bh] of brokenCoords) {
        const p = this.gridToWorld(bc, br);
        const broken = createBrokenColumnMesh(bh);
        broken.position.set(p.x, wallTopY, p.z);
        broken.rotation.y = bc === 0 ? 0.5 : -0.7;
        this.group.add(broken);
        this._freezeStatic(broken);
      }

      // Sacred Olympic Golden Fire Braziers flanking North doorway & anchoring South corners (low profile!)
      const brazierCoords = [
        [midC - 2, 0, 0.84],
        [midC + 2, 0, 0.84],
        [0, this.rows - 1, 0.78],
        [this.cols - 1, this.rows - 1, 0.78],
      ];
      brazierCoords.forEach(([zc, zr, sc], idx) => {
        const p = this.gridToWorld(zc, zr);
        const brazier = createTempleBrazierMesh(sc);
        brazier.position.set(p.x, wallTopY, p.z);
        this.group.add(brazier);
        if (brazier.userData.flame) {
          this.olympusFlames.push({ mesh: brazier.userData.flame, phase: idx * 1.45 });
        }
      });

      // Fluffy sunlit low-poly celestial clouds drifting peacefully outside the floating Acropolis island!
      const hw = floorW * 0.5;
      const hh = floorH * 0.5;
      const cloudSpots = [
        [-hw - 3.6, -1.6, -hh - 1.4, 1.45],
        [hw + 3.8, -1.5, -hh - 1.2, 1.38],
        [-hw - 4.4, -1.9, 1.5, 1.52],
        [hw + 4.4, -1.8, 2.2, 1.48],
        [-hw - 3.2, -1.7, hh + 2.4, 1.32],
        [hw + 3.2, -1.7, hh + 2.6, 1.36],
      ];
      cloudSpots.forEach(([cx, cy, cz, sc], idx) => {
        const cloud = createCloudClusterMesh(sc);
        cloud.position.set(cx, cy, cz);
        cloud.rotation.y = idx * 0.9;
        this.group.add(cloud);
        this.olympusClouds.push({ mesh: cloud, baseY: cy, baseX: cx, phase: idx * 1.15 });
      });
    }

    // 3c) Bespoke Islas de la Flor Celestial Architecture (golden blossom floor mosaic, magenta flower clusters, magic green foliage & floating sky islets!)
    if (biome.id === 'celestial_bloom') {
      const wallTopY = 1.80;
      const midC = Math.floor(this.cols / 2);

      // Center inlaid golden-rose 6-petal Celestial Flower Mosaic on the pastel pink/coral plaza!
      const bloomMosaic = new THREE.Group();
      bloomMosaic.position.set(0, 0.016, 0);
      const goldM = new THREE.MeshBasicMaterial({ color: 0xf5c85b, transparent: true, opacity: 0.44, depthWrite: false });
      const roseM = new THREE.MeshBasicMaterial({ color: 0xc83e83, transparent: true, opacity: 0.30, depthWrite: false });
      const outerR = new THREE.Mesh(new THREE.RingGeometry(2.4, 2.72, 30), goldM);
      outerR.rotation.x = -Math.PI / 2;
      const innerR = new THREE.Mesh(new THREE.RingGeometry(0.92, 1.15, 24), goldM);
      innerR.rotation.x = -Math.PI / 2;
      bloomMosaic.add(outerR, innerR);
      const petGeo = new THREE.CircleGeometry(0.68, 6);
      petGeo.rotateX(-Math.PI / 2);
      for (let i = 0; i < 6; i++) {
        const a = (i / 6) * Math.PI * 2;
        const pm = new THREE.Mesh(petGeo, roseM);
        pm.position.set(Math.cos(a) * 1.65, 0.002, Math.sin(a) * 1.65);
        pm.scale.set(1.2, 1, 0.85);
        pm.rotation.y = -a;
        bloomMosaic.add(pm);
      }
      this.group.add(bloomMosaic);
      this._freezeStatic(bloomMosaic);

      // Decorative magenta/fuchsia flower tufts + magic green leaves + golden lanterns crowning perimeter corners!
      const makeFlowerCluster = (scale = 1.0) => {
        const fg = new THREE.Group();
        const leafMat = createToonMat(0x638c62, 0x3b583a, 0.08);
        const fMatA = createToonMat(0xc83e83, 0x762b55, 0.16);
        const fMatB = createToonMat(0xff70a6, 0xc83e83, 0.18);
        const coreMat = createToonMat(0xf5c85b, 0xd4961a, 0.25);
        const bush = addOutline(new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.32, 0.95), leafMat), 0.036, INK_HEX);
        bush.position.y = 0.16;
        fg.add(bush);
        for (let k = 0; k < 3; k++) {
          const ang = (k / 3) * Math.PI * 2 + 0.4;
          const fx = Math.cos(ang) * 0.28;
          const fz = Math.sin(ang) * 0.28;
          const fy = 0.36 + (k === 0 ? 0.14 : 0.04);
          const fl = new THREE.Group();
          for (let p = 0; p < 5; p++) {
            const pa = (p / 5) * Math.PI * 2;
            const pet = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.08, 0.15), k % 2 === 0 ? fMatA : fMatB);
            pet.position.set(Math.cos(pa) * 0.15, 0, Math.sin(pa) * 0.15);
            pet.rotation.y = -pa;
            fl.add(pet);
          }
          const fc = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.12, 0.14), coreMat);
          fc.position.y = 0.04;
          fl.add(fc);
          fl.position.set(fx, fy, fz);
          fg.add(fl);
        }
        fg.scale.setScalar(scale);
        return fg;
      };

      const perimeterClusters = [
        [0, 0, 1.12],
        [this.cols - 1, 0, 1.12],
        [midC - 3, 0, 0.95],
        [midC + 3, 0, 0.95],
        [0, this.rows - 1, 1.05],
        [this.cols - 1, this.rows - 1, 1.05],
      ];
      for (const [fc, fr, sc] of perimeterClusters) {
        const p = this.gridToWorld(fc, fr);
        const cl = makeFlowerCluster(sc);
        cl.position.set(p.x, wallTopY, p.z);
        this.group.add(cl);
        this._freezeStatic(cl);
      }

      // Floating mini pastel-pink & violet sky islets hovering gracefully outside the Celestial Bloom island!
      const hw = floorW * 0.5;
      const hh = floorH * 0.5;
      const isletSpots = [
        [-hw - 3.8, -1.2, -hh - 1.6, 1.25],
        [hw + 4.0, -1.0, -hh - 1.4, 1.18],
        [-hw - 4.6, -1.5, 1.8, 1.32],
        [hw + 4.6, -1.4, 2.4, 1.28],
        [-hw - 3.4, -1.3, hh + 2.4, 1.12],
        [hw + 3.4, -1.3, hh + 2.5, 1.16],
      ];
      const isletStoneMat = createToonMat(0x8876b4, 0x5c4a82, 0.08);
      const isletTopMat = createToonMat(0xf2a6c1, 0xc83e83, 0.12);
      const sparkleMat = new THREE.MeshBasicMaterial({ color: 0xffe485 });
      isletSpots.forEach(([ix, iy, iz, sc], idx) => {
        const ig = new THREE.Group();
        const rock = addOutline(new THREE.Mesh(new THREE.ConeGeometry(1.15, 1.65, 5), isletStoneMat), 0.04, INK_HEX);
        rock.rotation.x = Math.PI;
        rock.position.y = -0.82;
        const cap = addOutline(new THREE.Mesh(new THREE.BoxGeometry(1.75, 0.34, 1.75), isletTopMat), 0.04, INK_HEX);
        cap.position.y = 0.12;
        const fl = makeFlowerCluster(0.82);
        fl.position.y = 0.28;
        const orb = new THREE.Mesh(new THREE.OctahedronGeometry(0.18, 0), sparkleMat);
        orb.position.set(0.45, 1.15, -0.2);
        ig.add(rock, cap, fl, orb);
        ig.position.set(ix, iy, iz);
        ig.scale.setScalar(sc);
        ig.rotation.y = idx * 1.05;
        this.group.add(ig);
        this.bloomFloaters.push({ mesh: ig, orb, baseY: iy, phase: idx * 1.1 });
      });
    }

    // 4) Greedy-merged Recessed Turquoise / Spore / Magma Basins
    const hazardTex = getHazardTexture(biome.id, biome.hazardA, biome.hazardB, biome.hazardHi);
    this.hazardMaterial = new THREE.MeshBasicMaterial({
      map: hazardTex,
    });
    const waterRects = mergeGridRectangles(this.grid, this.rows, this.cols, TILE_TYPES.WATER);
    for (const rect of waterRects) {
      const topLeft = this.gridToWorld(rect.c, rect.r);
      const botRight = this.gridToWorld(rect.c + rect.w - 1, rect.r + rect.h - 1);
      const cx = (topLeft.x + botRight.x) * 0.5;
      const cz = (topLeft.z + botRight.z) * 0.5;
      const basin = createHazardBasin(
        rect.w * TILE_SIZE,
        rect.h * TILE_SIZE,
        biome.hazardRimHex,
        this.hazardMaterial
      );
      basin.position.set(cx, 0, cz);
      this.group.add(basin);
      this._freezeStatic(basin);
    }

    // 5) Doorways, Dashed Cyan Floor Thresholds & Coral-Red Combat Barriers
    this._buildDoorways(roomNode);

    // 6) Destructible Iconic Wooden Crates (restoring saved broken state if returning to visited room)
    const isSpecialOpen =
      roomNode.isTutorialRoom ||
      roomNode.type === ROOM_TYPES.START ||
      roomNode.type === ROOM_TYPES.TREASURE ||
      roomNode.type === ROOM_TYPES.SHOP ||
      roomNode.type === ROOM_TYPES.ALTAR ||
      roomNode.type === ROOM_TYPES.CHALLENGE ||
      roomNode.type === ROOM_TYPES.ELITE_TRAP ||
      roomNode.type === ROOM_TYPES.MANA_ROOM ||
      roomNode.type === ROOM_TYPES.GOLD_ROOM;
    const crateCandidates =
      roomNode.isTutorialRoom && roomNode.type !== ROOM_TYPES.START
        ? []
        : this.isBossRoom
        ? [[3, midR], [this.cols - 4, midR], [midC - 4, 3], [midC + 4, 3]]
        : isSpecialOpen
        ? [[3, 3], [this.cols - 4, 3], [3, this.rows - 4], [this.cols - 4, this.rows - 4]]
        : [
            [2, 2], [this.cols - 3, 2],
            [midC - 3, midR - 2], [midC + 3, midR - 2],
            [midC - 3, midR + 2], [midC + 3, midR + 2],
            [2, this.rows - 3], [this.cols - 3, this.rows - 3],
          ];

    let crateIdx = 0;
    for (const [c, r] of crateCandidates) {
      if (this.grid[r] && this.grid[r][c] === TILE_TYPES.FLOOR) {
        const pos = this.gridToWorld(c, r);
        const alive = roomNode.cratesState ? Boolean(roomNode.cratesState[crateIdx]) : true;
        crateIdx++;
        const mesh = createCrateMesh(1.0);
        mesh.position.set(pos.x, 0.66, pos.z);
        mesh.visible = alive;
        this.group.add(mesh);
        this.crates.push({
          x: pos.x,
          z: pos.z,
          hp: 28,
          maxHp: 28,
          radius: 0.72,
          alive,
          mesh,
          flashTimer: 0,
        });
      }
    }

    // 7) Initialize or restore Room Chests, Ground Weapons, Ground Potions
    if (!roomNode.initializedContents) {
      roomNode.initializedContents = true;
      if (roomNode.type === ROOM_TYPES.TREASURE) {
        const cPos = this.gridToWorld(midC, midR);
        roomNode.chestsData.push({
          x: cPos.x,
          z: cPos.z,
          isBossChest: false,
          opened: false,
          unlocked: true,
        });
      } else if (roomNode.type === ROOM_TYPES.COMBAT && Math.random() < 0.55) {
        const cPos = this.gridToWorld(midC, midR);
        roomNode.chestsData.push({
          x: cPos.x,
          z: cPos.z,
          isBossChest: false,
          opened: false,
          unlocked: false,
        });
      }
    }

    for (const cd of roomNode.chestsData) {
      this._createChestInstance(cd);
    }
    for (const gwd of roomNode.groundWeaponsData) {
      this.spawnGroundWeapon(gwd.weapon, gwd.x, gwd.z);
    }
    for (const gpd of roomNode.groundPotionsData) {
      this.spawnGroundPotion(gpd.kind, gpd.x, gpd.z);
    }

    // 8) Healing Fountain in Boss-Level Treasure Room
    if (roomNode.hasHealShrine) {
      const shrinePos = this.gridToWorld(midC + 3, midR);
      const shrineGroup = new THREE.Group();
      const base = addOutline(new THREE.Mesh(new THREE.CylinderGeometry(0.84, 1.02, 0.48, 8), createToonMat(0xe8d5ad)), 0.052);
      base.position.y = 0.24;
      const orb = addOutline(new THREE.Mesh(new THREE.OctahedronGeometry(0.42, 0), createToonMat(0x63e6be, 0x2ec99b, 0.45)), 0.045);
      orb.position.y = 1.25;
      orb.visible = !roomNode.healShrineUsed;
      shrineGroup.add(base, orb);
      shrineGroup.position.set(shrinePos.x, 0, shrinePos.z);
      this.group.add(shrineGroup);
      this.healShrine = {
        x: shrinePos.x,
        z: shrinePos.z,
        used: Boolean(roomNode.healShrineUsed),
        mesh: shrineGroup,
        orb,
      };
    }

    // 8b) Special Rooms: Shop, Risk Altar, Blood Challenge, Elite Chamber, Mana Chamber & Gold Chamber
    if (roomNode.type === ROOM_TYPES.SHOP) {
      this._buildShopRoom(biomeIndex, roomNode, floorDepth, ownedBlessingIds, save);
    } else if (roomNode.type === ROOM_TYPES.ALTAR) {
      this._buildRiskAltarRoom(roomNode);
    } else if (roomNode.type === ROOM_TYPES.CHALLENGE) {
      this._buildChallengeRoom(roomNode);
    } else if (roomNode.type === ROOM_TYPES.ELITE_TRAP) {
      this._buildEliteTrapRoom(roomNode);
    } else if (roomNode.type === ROOM_TYPES.MANA_ROOM) {
      this._buildStructureRoom(roomNode, 'mana');
    } else if (roomNode.type === ROOM_TYPES.GOLD_ROOM) {
      this._buildStructureRoom(roomNode, 'gold');
    }

    // 8c) Restore persisted Divine Blessing Altar (spawned on cleared Portal / Boss / Blood Challenge rooms)
    if (roomNode.blessingAltarData) {
      const ba = roomNode.blessingAltarData;
      this.spawnBlessingAltar(ba.x, ba.z, ba.minRarity || null, Boolean(ba.used), Boolean(ba.preferImmunity));
    }

    // 9) Level Advance / Graduation Portal (activates once room is cleared!)
    if (roomNode.type === ROOM_TYPES.PORTAL || roomNode.type === ROOM_TYPES.BOSS) {
      if (roomNode.dualPortalsSpawned && this.cleared) {
        this.spawnDualEndPortals(roomNode.dualPortalsConfig || { crucible: true, bloom: false });
      } else {
        const pPos = this.gridToWorld(midC, midR - 1);
        const isTutFinish = Boolean(roomNode.tutorialPortalFinish);
        const portalMesh = createPortalMesh(isTutFinish ? 'victory' : 'default');
        portalMesh.position.set(pPos.x, 0, pPos.z);
        portalMesh.visible = this.cleared;
        this.group.add(portalMesh);
        this.portal = {
          x: pPos.x,
          z: pPos.z,
          kind: isTutFinish ? 'tutorial_finish' : 'default',
          active: this.cleared,
          mesh: portalMesh,
        };
      }
    }

    // 10) Procedural General + Biome Traps (never in Start/Treasure/Shop/Altar/Challenge rooms, never blocking doors)
    this.trapManager.buildForRoom(this, biomeIndex, roomNode, extraTraps);

    // 10b) Interactive 3D Tutorial Signposts & Next-Room Guiding Arrow
    if (roomNode.isTutorialRoom) {
      this._buildTutorialProps(roomNode);
    }

    // 11) Collect valid enemy spawn points safely away from walls, crates, traps, altars, braziers, and doorway entry
    this.spawnPoints = this.getValidWaveSpawnPoints(this.playerSpawn, 5.2);
  }

  /**
   * Dynamically computes all valid floor spawn points away from the player's CURRENT position,
   * living crates, living traps, altars, and Blood Challenge braziers (for Waves 1–4).
   */
  getValidWaveSpawnPoints(playerPos = null, minPlayerDist = 4.6) {
    const collect = (minDist) => {
      const list = [];
      for (let r = 2; r < this.rows - 2; r++) {
        for (let c = 2; c < this.cols - 2; c++) {
          if (this.grid[r][c] !== TILE_TYPES.FLOOR) continue;
          const pos = this.gridToWorld(c, r);
          if (playerPos && Math.hypot(pos.x - playerPos.x, pos.z - playerPos.z) < minDist) continue;
          if (this.riskAltar && Math.hypot(pos.x - this.riskAltar.x, pos.z - this.riskAltar.z) < 2.6) continue;
          if (this.blessingAltar && Math.hypot(pos.x - this.blessingAltar.x, pos.z - this.blessingAltar.z) < 2.4) continue;
          if (
            this.challengeSeal &&
            this.challengeSeal.pillars.some(([px, pz]) => Math.hypot(pos.x - px, pos.z - pz) < 1.85)
          ) {
            continue;
          }
          const hitsCrate = this.crates.some((cr) => cr.alive && Math.hypot(cr.x - pos.x, cr.z - pos.z) < 1.5);
          const hitsTrap = this.trapManager.traps.some(
            (tr) => tr.alive && Math.hypot(tr.x - pos.x, tr.z - pos.z) < 1.85
          );
          if (!hitsCrate && !hitsTrap) list.push(pos);
        }
      }
      return list;
    };

    let pts = collect(minPlayerDist);
    if (pts.length < 6 && minPlayerDist > 3.0) {
      pts = collect(3.0);
    }
    return pts;
  }

  _buildShopRoom(biomeIndex, roomNode, floorDepth = 0, ownedBlessingIds = new Set(), save = null) {
    // Merchant NPC standing behind a crimson rug at (0, -3.2) facing South (+Z)
    const npcMesh = createMerchantNpcMesh();
    npcMesh.position.set(0, 0, -3.2);
    this.group.add(npcMesh);
    this.merchantNpc = { x: 0, z: -3.2, mesh: npcMesh };

    // Initialize 3 persistent shop wares on first visit (priced in Run Coins 🪙 with dynamic floor inflation!)
    if (!roomNode.shopItems) {
      const priceScale = 1 + Math.max(0, floorDepth) * 0.22;
      const weapon = rollChestWeapon(Math.min(2, biomeIndex + (Math.random() < 0.45 ? 1 : 0)), [], save);
      const rarityBase = { starter: 24, common: 24, rare: 32, epic: 40, legendary: 48 };
      const wCost = Math.round((rarityBase[weapon.rarity] || 32) * priceScale);
      const rInfo = RARITY_INFO[weapon.rarity] || RARITY_INFO.rare;

      // Slot 2: Blessings do NOT appear in every shop (~52% chance). When rolled, show ONE single specific blessing!
      let slot2Item = null;
      if (Math.random() < 0.52) {
        const singleBlessing = rollBlessingChoices(ownedBlessingIds, 1)[0];
        if (singleBlessing) {
          const blessBase = { common: 26, rare: 32, epic: 38, legendary: 46 };
          const bInfo = RARITY_INFO[singleBlessing.rarity] || RARITY_INFO.rare;
          slot2Item = {
            kind: 'blessing_single',
            name: `${singleBlessing.icon} ${singleBlessing.name} (${bInfo.label})`,
            cost: Math.round((blessBase[singleBlessing.rarity] || 32) * priceScale),
            sold: false,
            accentColor: singleBlessing.accentColor || bInfo.color,
            weapon: null,
            blessing: { ...singleBlessing },
          };
        }
      }

      if (!slot2Item) {
        if (Math.random() < 0.55) {
          slot2Item = {
            kind: 'mana_flask',
            name: 'Frasco de Maná Supremo (+95 ✦)',
            cost: Math.round(14 * priceScale),
            sold: false,
            accentColor: '#a57bff',
            weapon: null,
            blessing: null,
          };
        } else {
          slot2Item = {
            kind: 'mystery_chest',
            name: 'Cofre Misterioso del Mercader',
            cost: Math.round(20 * priceScale),
            sold: false,
            accentColor: '#ffd15c',
            weapon: null,
            blessing: null,
          };
        }
      }

      roomNode.shopItems = [
        {
          kind: 'heal',
          name: 'Elíxir del Olimpo (+2 ♥ · Escudo)',
          cost: Math.round(15 * priceScale),
          sold: false,
          accentColor: '#ff5a7a',
          weapon: null,
          blessing: null,
        },
        {
          kind: 'weapon',
          name: `${weapon.name} (${rInfo.label})`,
          cost: wCost,
          sold: false,
          accentColor: rInfo.color,
          weapon: { ...weapon },
          blessing: null,
        },
        slot2Item,
      ];
    }

    const pedestalCoords = [
      { x: -4.2, z: 0.9 },
      { x: 0.0, z: 0.9 },
      { x: 4.2, z: 0.9 },
    ];

    roomNode.shopItems.forEach((rawItem, idx) => {
      const pos = pedestalCoords[idx] || { x: 0, z: 0.9 };
      const item = {
        ...rawItem,
        weapon: rawItem.weapon ? { ...rawItem.weapon } : null,
        blessing: rawItem.blessing ? { ...rawItem.blessing } : null,
      };
      const pedMesh = createShopPedestalMesh(item.accentColor || '#ffd15c');
      pedMesh.position.set(pos.x, 0, pos.z);

      let preview = null;
      let skinAura = null;
      if (item.kind === 'heal') {
        preview = createPotionMesh('hp');
        if (preview.userData.glow) preview.userData.glow.visible = false;
        preview.position.y = -0.35;
        preview.scale.setScalar(1.08);
      } else if (item.kind === 'weapon' && item.weapon) {
        const rInfo = RARITY_INFO[item.weapon.rarity] || RARITY_INFO.rare;
        const wSkinId = this.weaponSkinResolver ? this.weaponSkinResolver(item.weapon.id) : null;
        preview = createWeaponMesh(
          item.weapon.id,
          item.weapon.color || rInfo.hex,
          item.weapon.type,
          item.weapon.rarity,
          wSkinId
        );
        preview.rotation.x = -0.32;
        preview.scale.setScalar(1.12);
        if (wSkinId) {
          skinAura = createWeaponPickupSkinAura(wSkinId, { isPedestal: true });
          if (skinAura) {
            skinAura.position.y = 1.48;
            pedMesh.add(skinAura);
          }
        }
      } else if (item.kind === 'blessing_single' && item.blessing) {
        preview = createBlessingIconPlaqueMesh(item.blessing);
        preview.scale.setScalar(1.06);
      } else if (item.kind === 'mana_flask') {
        preview = createPotionMesh('mana');
        if (preview.userData.glow) preview.userData.glow.visible = false;
        preview.position.y = -0.35;
        preview.scale.setScalar(1.12);
      } else if (item.kind === 'mystery_chest') {
        preview = createChestMesh();
        if (preview.userData.glow) preview.userData.glow.visible = false;
        preview.position.y = -0.38;
        preview.scale.setScalar(0.58);
      } else {
        preview = createBlessingOrbMesh();
        preview.scale.setScalar(1.05);
      }
      pedMesh.userData.itemAnchor.add(preview);

      if (item.sold) {
        pedMesh.userData.itemAnchor.visible = false;
        if (skinAura) skinAura.visible = false;
        pedMesh.userData.glow.material.opacity = 0.2;
      }

      this.group.add(pedMesh);
      this.shopPedestals.push({
        index: idx,
        x: pos.x,
        z: pos.z,
        item,
        mesh: pedMesh,
        skinAura,
        phase: idx * 1.4,
      });
    });
  }

  markShopPedestalSold(pedestal) {
    if (!pedestal) return;
    pedestal.item.sold = true;
    pedestal.mesh.userData.itemAnchor.visible = false;
    if (pedestal.skinAura) pedestal.skinAura.visible = false;
    pedestal.mesh.userData.glow.material.opacity = 0.2;
    if (this.roomNode && this.roomNode.shopItems && this.roomNode.shopItems[pedestal.index]) {
      this.roomNode.shopItems[pedestal.index].sold = true;
    }
  }

  _buildChallengeRoom(roomNode) {
    const sealMesh = createBloodChallengeSealMesh();
    this.group.add(sealMesh);
    this.challengeSeal = {
      mesh: sealMesh,
      pillars: sealMesh.userData.pillarCoords || [],
      dimmed: false,
    };
    if (this.cleared || roomNode.challengeData?.resolved) {
      this.dimChallengeSeal();
    }
  }

  _buildEliteTrapRoom(roomNode) {
    const sealMesh = createEliteChamberSealMesh();
    this.group.add(sealMesh);
    this.challengeSeal = {
      mesh: sealMesh,
      pillars: sealMesh.userData.pillarCoords || [],
      dimmed: false,
    };
    if (this.cleared || roomNode.eliteTrapData?.resolved) {
      this.dimChallengeSeal();
    }
  }

  dimChallengeSeal() {
    if (!this.challengeSeal) return;
    this.challengeSeal.dimmed = true;
    const ud = this.challengeSeal.mesh.userData;
    if (ud.outerGlow) ud.outerGlow.material.opacity = 0.2;
    if (ud.innerDisc) ud.innerDisc.material.opacity = 0.16;
    if (ud.flames) {
      for (const fl of ud.flames) fl.visible = false;
    }
  }

  _buildStructureRoom(roomNode, kind) {
    const alive = roomNode.structureData ? Boolean(roomNode.structureData.alive) : true;
    const mesh = kind === 'mana' ? createManaStructureMesh() : createGoldStatueMesh();
    mesh.position.set(0, 0, 0);
    const ud = mesh.userData;
    if (!alive) {
      if (ud.body) ud.body.visible = false;
      if (ud.shards) ud.shards.visible = false;
      if (ud.halo) ud.halo.visible = false;
      if (ud.hpBg) ud.hpBg.visible = false;
      if (ud.glow) ud.glow.material.opacity = 0.14;
    }
    this.group.add(mesh);
    const maxHp = kind === 'mana' ? 110 : 120;
    this.destructibleStructure = {
      kind,
      x: 0,
      z: 0,
      radius: 1.15,
      hp: alive ? maxHp : 0,
      maxHp,
      alive,
      flashTimer: 0,
      mesh,
    };
  }

  _buildRiskAltarRoom(roomNode) {
    const used = Boolean(roomNode.altarData?.used);
    const rx = Number.isFinite(roomNode.tutorialRiskAltarX) ? roomNode.tutorialRiskAltarX : 0;
    const altarMesh = createRiskAltarMesh();
    altarMesh.position.set(rx, 0, 0);
    if (used) {
      altarMesh.userData.crystal.visible = false;
      altarMesh.userData.glow.material.opacity = 0.16;
    }
    this.group.add(altarMesh);
    this.riskAltar = {
      x: rx,
      z: 0,
      used,
      mesh: altarMesh,
    };
  }

  _buildTutorialProps(roomNode) {
    // 1) Interactive 3D Guide Signposts (reading radius ~3.5m opens floating tutorial card automatically!)
    for (const s of roomNode.tutorialSigns || []) {
      const def = TUTORIAL_SIGN_DEFS[s.id];
      const mesh = createTutorialSignpostMesh(def);
      mesh.position.set(s.x, 0, s.z);
      this.group.add(mesh);
      this.tutorialSigns.push({
        id: s.id,
        x: s.x,
        z: s.z,
        radius: 3.55,
        mesh,
        phase: this.tutorialSigns.length * 1.4,
      });
    }

    // 2) Glowing 3D Floor Guide Arrow pointing cleanly toward the next Tutorial Doorway
    const nextDir = roomNode.tutorialNextDir;
    if (nextDir && roomNode.doors?.[nextDir]) {
      const midC = Math.floor(this.cols / 2);
      const midR = Math.floor(this.rows / 2);
      let pos = { x: 0, z: 0 };
      let rotY = 0;
      let dirVec = { x: 0, z: -1 };
      if (nextDir === 'N') {
        pos = this.gridToWorld(midC, 2);
        rotY = 0;
        dirVec = { x: 0, z: -1 };
      } else if (nextDir === 'S') {
        pos = this.gridToWorld(midC, this.rows - 3);
        rotY = Math.PI;
        dirVec = { x: 0, z: 1 };
      } else if (nextDir === 'E') {
        pos = this.gridToWorld(this.cols - 3, midR);
        rotY = -Math.PI / 2;
        dirVec = { x: 1, z: 0 };
      } else if (nextDir === 'W') {
        pos = this.gridToWorld(2, midR);
        rotY = Math.PI / 2;
        dirVec = { x: -1, z: 0 };
      }
      const arrowMesh = createTutorialArrowMesh();
      arrowMesh.position.set(pos.x, 0, pos.z);
      arrowMesh.rotation.y = rotY;
      arrowMesh.visible = this.cleared;
      this.group.add(arrowMesh);
      this.tutorialNextArrow = {
        mesh: arrowMesh,
        baseX: pos.x,
        baseZ: pos.z,
        dirX: dirVec.x,
        dirZ: dirVec.z,
      };
    }
  }

  markRiskAltarUsed() {
    if (!this.riskAltar) return;
    this.riskAltar.used = true;
    this.riskAltar.mesh.userData.crystal.visible = false;
    this.riskAltar.mesh.userData.glow.material.opacity = 0.16;
    if (this.roomNode) {
      this.roomNode.altarData = { used: true };
    }
  }

  spawnBlessingAltar(x, z, minRarity = null, used = false, preferImmunity = false) {
    if (this.blessingAltar) {
      this._disposeGroup(this.blessingAltar.mesh);
      this.blessingAltar = null;
    }
    const altarMesh = createBlessingAltarMesh();
    altarMesh.position.set(x, 0, z);
    if (used) {
      altarMesh.userData.crystal.visible = false;
      altarMesh.userData.halo.visible = false;
      altarMesh.userData.glow.visible = false;
    }
    this.group.add(altarMesh);
    this.blessingAltar = {
      x,
      z,
      minRarity,
      used: Boolean(used),
      preferImmunity: Boolean(preferImmunity),
      mesh: altarMesh,
    };
    if (this.roomNode) {
      this.roomNode.blessingAltarData = {
        x,
        z,
        minRarity,
        used: Boolean(used),
        preferImmunity: Boolean(preferImmunity),
      };
    }
    return this.blessingAltar;
  }

  markBlessingAltarUsed() {
    if (!this.blessingAltar) return;
    this.blessingAltar.used = true;
    this.blessingAltar.mesh.userData.crystal.visible = false;
    this.blessingAltar.mesh.userData.halo.visible = false;
    this.blessingAltar.mesh.userData.glow.visible = false;
    if (this.roomNode && this.roomNode.blessingAltarData) {
      this.roomNode.blessingAltarData.used = true;
    }
  }

  _buildDoorways(roomNode) {
    const halfW = (this.cols * TILE_SIZE) / 2;
    const halfH = (this.rows * TILE_SIZE) / 2;
    const doorSpan = TILE_SIZE * 3;

    const specs = [
      { dir: 'N', x: 0, z: -halfH + TILE_SIZE * 0.5, w: doorSpan, d: TILE_SIZE, horiz: true },
      { dir: 'S', x: 0, z: halfH - TILE_SIZE * 0.5, w: doorSpan, d: TILE_SIZE, horiz: true },
      { dir: 'W', x: -halfW + TILE_SIZE * 0.5, z: 0, w: TILE_SIZE, d: doorSpan, horiz: false },
      { dir: 'E', x: halfW - TILE_SIZE * 0.5, z: 0, w: TILE_SIZE, d: doorSpan, horiz: false },
    ];

    for (const s of specs) {
      const targetKey = roomNode.doors[s.dir];
      if (!targetKey) continue;

      // Dashed bright cyan/mint threshold segments on the floor (matches Image 4 dashed arena bars!)
      const dashMat = new THREE.MeshBasicMaterial({ color: 0x57d4d8 });
      const dashGroup = new THREE.Group();
      const dashCount = 4;
      const spanLen = doorSpan - 0.8;
      for (let i = 0; i < dashCount; i++) {
        const offset = ((i + 0.5) / dashCount - 0.5) * spanLen;
        const dGeo = new THREE.BoxGeometry(s.horiz ? 0.92 : 0.28, 0.08, s.horiz ? 0.28 : 0.92);
        const dash = addOutline(new THREE.Mesh(dGeo, dashMat), 0.03, INK_HEX);
        dash.position.set(s.horiz ? s.x + offset : s.x, 0.05, s.horiz ? s.z : s.z + offset);
        dashGroup.add(dash);
      }
      this.group.add(dashGroup);

      // Combat Lock Barrier (sleek translucent coral-red laser wall + dark outlined posts)
      const barMat = new THREE.MeshBasicMaterial({
        color: 0xff5a5f,
        transparent: true,
        opacity: 0.72,
        side: THREE.DoubleSide,
      });
      const bar = new THREE.Mesh(
        new THREE.BoxGeometry(s.horiz ? doorSpan - 0.2 : 0.34, 1.75, s.horiz ? 0.34 : doorSpan - 0.2),
        barMat
      );
      bar.position.set(s.x, 0.88, s.z);
      bar.visible = false;
      this.group.add(bar);
      this.doorBarriers.push({ mesh: bar, dashMat });

      this.doorBoxes.push({
        minX: s.x - s.w * 0.5,
        maxX: s.x + s.w * 0.5,
        minZ: s.z - s.d * 0.5,
        maxZ: s.z + s.d * 0.5,
      });

      this.doorTriggers.push({
        dir: s.dir,
        targetKey,
        minX: s.horiz ? -doorSpan * 0.45 : s.dir === 'W' ? -halfW : halfW - 1.35,
        maxX: s.horiz ? doorSpan * 0.45 : s.dir === 'W' ? -halfW + 1.35 : halfW,
        minZ: s.horiz ? (s.dir === 'N' ? -halfH : halfH - 1.35) : -doorSpan * 0.45,
        maxZ: s.horiz ? (s.dir === 'N' ? -halfH + 1.35 : halfH) : doorSpan * 0.45,
      });
    }
  }

  setDoorsLocked(locked) {
    this.doorsLocked = Boolean(locked);
    for (const b of this.doorBarriers) {
      b.mesh.visible = this.doorsLocked;
      b.dashMat.color.setHex(this.doorsLocked ? 0xff5a5f : 0x57d4d8);
    }
  }

  checkDoorTransition(player) {
    if (this.doorsLocked || !player.alive) return null;
    for (const trig of this.doorTriggers) {
      if (
        player.x >= trig.minX &&
        player.x <= trig.maxX &&
        player.z >= trig.minZ &&
        player.z <= trig.maxZ
      ) {
        return { dir: trig.dir, targetKey: trig.targetKey };
      }
    }
    return null;
  }

  _createChestInstance(data) {
    const chestMesh = data.isBossChest ? createBossChestMesh() : createChestMesh();
    chestMesh.position.set(data.x, 0, data.z);
    chestMesh.visible = data.unlocked;
    if (data.opened) {
      if (chestMesh.userData.lid) chestMesh.userData.lid.rotation.x = -1.1;
      if (chestMesh.userData.glow) chestMesh.userData.glow.visible = false;
    }
    this.group.add(chestMesh);
    const entry = {
      x: data.x,
      z: data.z,
      isBossChest: Boolean(data.isBossChest),
      opened: Boolean(data.opened),
      unlocked: Boolean(data.unlocked),
      mesh: chestMesh,
    };
    this.chests.push(entry);
    return entry;
  }

  unlockClearRewards() {
    if (this.cleared) return;
    this.cleared = true;
    this.setDoorsLocked(false);
    this.trapManager.onRoomCleared();
    if (this.portal) {
      this.portal.active = true;
      this.portal.mesh.visible = true;
    }
    for (const ch of this.chests) {
      ch.unlocked = true;
      ch.mesh.visible = true;
    }
    if (this.roomNode) this.roomNode.cleared = true;
  }

  /**
   * Replaces the single boss portal in 3-3 with Victory + unlocked Tier 4 Portal(s):
   * - If BOTH Crucible & Celestial Bloom are unlocked: 3 portals in a royal arc (Left = Crucible ⚗️, Center = Victory 👑, Right = Celestial Bloom 🌸)!
   * - If only 1 Tier 4 realm is unlocked: 2 side-by-side portals (Left = Victory 👑, Right = unlocked Tier 4)!
   */
  spawnDualEndPortals({ crucible = true, bloom = false } = {}) {
    if (this.portal?.mesh) {
      this._disposeGroup(this.portal.mesh);
      this.portal = null;
    }
    if (this.tier4Portal?.mesh) {
      this._disposeGroup(this.tier4Portal.mesh);
      this.tier4Portal = null;
    }
    if (this.bloomTier4Portal?.mesh) {
      this._disposeGroup(this.bloomTier4Portal.mesh);
      this.bloomTier4Portal = null;
    }

    const both = Boolean(crucible && bloom);
    const vicX = both ? 0 : -3.4;
    const vicZ = both ? -2.7 : -2.2;

    const victoryMesh = createPortalMesh('victory');
    victoryMesh.position.set(vicX, 0, vicZ);
    victoryMesh.visible = true;
    this.group.add(victoryMesh);
    this.portal = {
      x: vicX,
      z: vicZ,
      kind: 'victory',
      active: true,
      mesh: victoryMesh,
    };

    if (crucible) {
      const cX = both ? -4.3 : 3.4;
      const cZ = both ? -1.7 : -2.2;
      const tier4Mesh = createPortalMesh('tier4');
      tier4Mesh.position.set(cX, 0, cZ);
      tier4Mesh.visible = true;
      this.group.add(tier4Mesh);
      this.tier4Portal = {
        x: cX,
        z: cZ,
        kind: 'tier4',
        biomeId: 'unstable_crucible',
        active: true,
        mesh: tier4Mesh,
      };
    }

    if (bloom) {
      const bX = both ? 4.3 : 3.4;
      const bZ = both ? -1.7 : -2.2;
      const bloomMesh = createPortalMesh('bloom_tier4');
      bloomMesh.position.set(bX, 0, bZ);
      bloomMesh.visible = true;
      this.group.add(bloomMesh);
      this.bloomTier4Portal = {
        x: bX,
        z: bZ,
        kind: 'bloom_tier4',
        biomeId: 'celestial_bloom',
        active: true,
        mesh: bloomMesh,
      };
    }

    if (this.roomNode) {
      this.roomNode.dualPortalsSpawned = true;
      this.roomNode.dualPortalsConfig = { crucible: Boolean(crucible), bloom: Boolean(bloom) };
    }
  }

  spawnChest(x, z, isBossChest = false) {
    return this._createChestInstance({
      x,
      z,
      isBossChest,
      opened: false,
      unlocked: true,
    });
  }

  spawnGroundWeapon(weapon, x, z) {
    const rInfo = RARITY_INFO[weapon.rarity] || RARITY_INFO.common;
    const holder = new THREE.Group();
    holder.position.set(x, 0, z);
    const wSkinId = this.weaponSkinResolver ? this.weaponSkinResolver(weapon.id) : null;

    const glowRing = new THREE.Mesh(
      new THREE.PlaneGeometry(1.75, 1.75),
      new THREE.MeshBasicMaterial({
        map: getFootRingTexture(rInfo.color, '#1b2633'),
        transparent: true,
        opacity: wSkinId ? 0.36 : 0.88,
        depthWrite: false,
      })
    );
    glowRing.rotation.x = -Math.PI / 2;
    glowRing.position.y = 0.055;

    const wVisual = createWeaponMesh(
      weapon.id,
      weapon.color || rInfo.hex,
      weapon.type,
      weapon.rarity,
      wSkinId
    );
    wVisual.position.set(0, 0.72, 0);
    wVisual.rotation.x = -0.35;
    wVisual.scale.setScalar(1.12);

    let skinAura = null;
    if (wSkinId) {
      skinAura = createWeaponPickupSkinAura(wSkinId, { isPedestal: false });
      if (skinAura) holder.add(skinAura);
    }

    holder.add(glowRing, wVisual);
    this.group.add(holder);

    const entry = {
      x,
      z,
      weapon: { ...weapon },
      mesh: holder,
      wVisual,
      glowRing,
      skinAura,
      weaponSkinId: wSkinId,
      phase: Math.random() * Math.PI * 2,
    };
    this.groundWeapons.push(entry);
    return entry;
  }

  removeGroundWeapon(gw) {
    const idx = this.groundWeapons.indexOf(gw);
    if (idx !== -1) this.groundWeapons.splice(idx, 1);
    this._disposeGroup(gw.mesh);
  }

  spawnGroundPotion(kind, x, z) {
    const mesh = createPotionMesh(kind);
    mesh.position.set(x, 0, z);
    this.group.add(mesh);
    const entry = {
      x,
      z,
      kind,
      mesh,
      phase: Math.random() * Math.PI * 2,
    };
    this.groundPotions.push(entry);
    return entry;
  }

  removeGroundPotion(gp) {
    const idx = this.groundPotions.indexOf(gp);
    if (idx !== -1) this.groundPotions.splice(idx, 1);
    this._disposeGroup(gp.mesh);
  }

  _freezeStatic(rootMesh) {
    if (!rootMesh) return;
    rootMesh.updateMatrixWorld(true);
    rootMesh.traverse((o) => {
      o.updateMatrix();
      o.matrixAutoUpdate = false;
    });
  }

  _disposeGroup(rootMesh) {
    if (!rootMesh) return;
    this.group.remove(rootMesh);
    const geos = new Set();
    const mats = new Set();
    rootMesh.traverse((obj) => {
      if (obj.geometry && !isSharedResource(obj.geometry) && !geos.has(obj.geometry)) {
        obj.geometry.dispose();
        geos.add(obj.geometry);
      }
      if (
        obj.material &&
        !Array.isArray(obj.material) &&
        !obj.userData.isOutline &&
        !obj.material.userData?.shared &&
        !isSharedResource(obj.material) &&
        !mats.has(obj.material)
      ) {
        obj.material.dispose();
        mats.add(obj.material);
      }
    });
  }

  update(dt, time, camera = null) {
    if (this.hazardMaterial && this.hazardMaterial.map) {
      this.hazardMaterial.map.offset.x = (time * 0.08) % 1;
      this.hazardMaterial.map.offset.y = Math.sin(time * 0.6) * 0.025;
    }
    for (const fl of this.olympusFlames) {
      fl.mesh.rotation.y += dt * 1.8;
      const s = 0.92 + Math.sin(time * 8.5 + fl.phase) * 0.12;
      fl.mesh.scale.set(1 + (1 - s) * 0.35, s * 1.08, 1 + (1 - s) * 0.35);
    }
    for (const cl of this.olympusClouds) {
      cl.mesh.position.y = cl.baseY + Math.sin(time * 0.75 + cl.phase) * 0.24;
      cl.mesh.position.x = cl.baseX + Math.cos(time * 0.42 + cl.phase) * 0.35;
    }
    for (const bf of this.bloomFloaters) {
      bf.mesh.position.y = bf.baseY + Math.sin(time * 1.15 + bf.phase) * 0.28;
      if (bf.orb) {
        bf.orb.rotation.y += dt * 2.4;
        bf.orb.position.y = 1.15 + Math.sin(time * 2.8 + bf.phase) * 0.18;
      }
    }
    if (this.portal && this.portal.active) {
      this.portal.mesh.userData.vortex.rotation.z += dt * 2.2;
      this.portal.mesh.userData.floorGlow.rotation.z -= dt * 1.4;
    }
    if (this.tier4Portal && this.tier4Portal.active) {
      this.tier4Portal.mesh.userData.vortex.rotation.z -= dt * 2.8;
      this.tier4Portal.mesh.userData.floorGlow.rotation.z += dt * 1.8;
      if (this.tier4Portal.mesh.userData.orbitGroup) {
        this.tier4Portal.mesh.userData.orbitGroup.rotation.z += dt * 1.5;
      }
    }
    if (this.bloomTier4Portal && this.bloomTier4Portal.active) {
      this.bloomTier4Portal.mesh.userData.vortex.rotation.z += dt * 2.6;
      this.bloomTier4Portal.mesh.userData.floorGlow.rotation.z -= dt * 1.6;
      if (this.bloomTier4Portal.mesh.userData.orbitGroup) {
        this.bloomTier4Portal.mesh.userData.orbitGroup.rotation.z -= dt * 1.4;
      }
    }
    if (this.doorsLocked) {
      const pulse = 0.56 + Math.sin(time * 7.5) * 0.18;
      for (const b of this.doorBarriers) b.mesh.material.opacity = pulse;
    }
    for (const ch of this.chests) {
      if (ch.unlocked && !ch.opened && ch.mesh.userData.glow) {
        ch.mesh.userData.glow.rotation.z += dt * 1.2;
      }
    }
    for (const gw of this.groundWeapons) {
      gw.wVisual.rotation.y += dt * 2.1;
      gw.wVisual.position.y = 0.72 + Math.sin(time * 3.4 + gw.phase) * 0.14;
      gw.glowRing.rotation.z -= dt * 1.3;
      if (gw.skinAura) {
        animateWeaponPickupSkinAura(gw.skinAura, dt, time, gw.phase);
      }
    }
    for (const gp of this.groundPotions) {
      gp.mesh.userData.flask.rotation.y += dt * 2.2;
      gp.mesh.userData.flask.position.y = Math.sin(time * 3.8 + gp.phase) * 0.12;
      gp.mesh.userData.glow.rotation.z += dt * 1.4;
    }
    if (this.healShrine && !this.healShrine.used) {
      this.healShrine.orb.rotation.y += dt * 2.0;
      this.healShrine.orb.position.y = 1.25 + Math.sin(time * 3.0) * 0.14;
    }
    if (this.merchantNpc && this.merchantNpc.mesh.userData.body) {
      this.merchantNpc.mesh.userData.body.position.y = Math.sin(time * 2.6) * 0.06;
    }
    for (const sp of this.shopPedestals) {
      if (!sp.item.sold) {
        sp.mesh.userData.itemAnchor.rotation.y += dt * 1.9;
        sp.mesh.userData.itemAnchor.position.y = 1.48 + Math.sin(time * 3.1 + sp.phase) * 0.12;
        sp.mesh.userData.glow.rotation.z -= dt * 1.0;
        if (sp.skinAura) {
          animateWeaponPickupSkinAura(sp.skinAura, dt, time, sp.phase);
        }
      }
    }
    if (this.blessingAltar && !this.blessingAltar.used) {
      const ba = this.blessingAltar.mesh.userData;
      ba.crystal.rotation.y += dt * 2.2;
      ba.crystal.position.y = 1.82 + Math.sin(time * 3.2) * 0.14;
      ba.halo.rotation.z += dt * 1.6;
      ba.halo.position.y = ba.crystal.position.y;
      ba.glow.rotation.z -= dt * 1.1;
    }
    if (this.riskAltar && !this.riskAltar.used) {
      const ra = this.riskAltar.mesh.userData;
      ra.crystal.rotation.y += dt * 2.5;
      ra.crystal.position.y = 1.96 + Math.sin(time * 3.6) * 0.15;
      ra.glow.rotation.z += dt * 1.3;
    }
    if (this.challengeSeal) {
      const ud = this.challengeSeal.mesh.userData;
      const spd = this.challengeSeal.dimmed ? 0.2 : 1.0;
      if (ud.outerGlow) ud.outerGlow.rotation.z -= dt * 0.72 * spd;
      if (ud.innerDisc) ud.innerDisc.rotation.z += dt * 1.15 * spd;
      if (!this.challengeSeal.dimmed && ud.flames) {
        for (let i = 0; i < ud.flames.length; i++) {
          const fl = ud.flames[i];
          fl.rotation.y += dt * 3.2;
          const sc = 0.92 + Math.sin(time * 9.0 + i * 1.7) * 0.14;
          fl.scale.set(1, sc, 1);
        }
      }
    }
    if (this.destructibleStructure) {
      const st = this.destructibleStructure;
      const ud = st.mesh.userData;
      if (st.alive) {
        if (ud.shards) {
          ud.shards.rotation.y += dt * 1.8;
          ud.shards.position.y = 1.95 + Math.sin(time * 3.2) * 0.12;
        }
        if (ud.halo) {
          ud.halo.rotation.z += dt * 1.5;
        }
        if (ud.glow) {
          ud.glow.rotation.z -= dt * 0.9;
        }
        if (st.flashTimer > 0) {
          st.flashTimer -= dt;
          if (ud.body) {
            ud.body.position.x = Math.sin(time * 58) * 0.09;
            if (st.flashTimer <= 0) {
              setHitFlash(ud.body, false);
              ud.body.position.x = 0;
            }
          }
        }
        if (camera && ud.hpBg && ud.hpBg.visible) {
          ud.hpBg.lookAt(camera.position);
        }
      }
    }
    for (const cr of this.crates) {
      if (cr.alive && cr.flashTimer > 0) {
        cr.flashTimer -= dt;
        cr.mesh.scale.setScalar(cr.flashTimer > 0 ? 1.07 : 1.0);
      }
    }
    for (const ts of this.tutorialSigns) {
      const ud = ts.mesh.userData;
      if (ud.crystal) {
        ud.crystal.rotation.y += dt * 2.4;
        ud.crystal.position.y = 2.02 + Math.sin(time * 3.4 + ts.phase) * 0.12;
      }
      if (ud.ring) {
        ud.ring.rotation.z += dt * 1.1;
      }
      if (ud.iconSprite) {
        ud.iconSprite.position.y = 2.72 + Math.sin(time * 3.0 + ts.phase) * 0.14;
      }
    }
    if (this.tutorialNextArrow) {
      const ar = this.tutorialNextArrow;
      ar.mesh.visible = this.cleared;
      if (ar.mesh.visible) {
        const slide = Math.sin(time * 4.5) * 0.36;
        ar.mesh.position.set(ar.baseX + ar.dirX * slide, 0, ar.baseZ + ar.dirZ * slide);
        const pulse = 0.72 + Math.sin(time * 6.0) * 0.24;
        if (ar.mesh.userData.arrow) ar.mesh.userData.arrow.material.opacity = pulse;
      }
    }
  }

  /**
   * Sliding movement collision against walls, locked door barriers, water/abyss hazards, crates, and special altars/pedestals.
   */
  resolveEntityCollision(pos, radius) {
    const halfW = (this.cols * TILE_SIZE) / 2;
    const halfH = (this.rows * TILE_SIZE) / 2;

    for (let iter = 0; iter < 2; iter++) {
      for (const box of this.wallBoxes) {
        resolveCircleAABB(pos, radius, box.minX, box.maxX, box.minZ, box.maxZ);
      }
      if (this.doorsLocked) {
        for (const box of this.doorBoxes) {
          resolveCircleAABB(pos, radius, box.minX, box.maxX, box.minZ, box.maxZ);
        }
      }
      for (const box of this.hazardBoxes) {
        resolveCircleAABB(pos, radius, box.minX, box.maxX, box.minZ, box.maxZ);
      }
      for (const cr of this.crates) {
        if (!cr.alive) continue;
        const r = cr.radius;
        resolveCircleAABB(pos, radius, cr.x - r, cr.x + r, cr.z - r, cr.z + r);
      }
      if (this.merchantNpc) {
        const m = this.merchantNpc;
        resolveCircleAABB(pos, radius, m.x - 0.78, m.x + 0.78, m.z - 0.78, m.z + 0.78);
      }
      for (const sp of this.shopPedestals) {
        resolveCircleAABB(pos, radius, sp.x - 0.68, sp.x + 0.68, sp.z - 0.68, sp.z + 0.68);
      }
      if (this.riskAltar) {
        const ra = this.riskAltar;
        resolveCircleAABB(pos, radius, ra.x - 0.95, ra.x + 0.95, ra.z - 0.95, ra.z + 0.95);
      }
      if (this.blessingAltar) {
        const ba = this.blessingAltar;
        resolveCircleAABB(pos, radius, ba.x - 0.76, ba.x + 0.76, ba.z - 0.76, ba.z + 0.76);
      }
      if (this.destructibleStructure) {
        const ds = this.destructibleStructure;
        const r = ds.alive ? 1.06 : 0.88;
        resolveCircleAABB(pos, radius, ds.x - r, ds.x + r, ds.z - r, ds.z + r);
      }
      if (this.challengeSeal && this.challengeSeal.pillars) {
        for (const [px, pz] of this.challengeSeal.pillars) {
          resolveCircleAABB(pos, radius, px - 0.6, px + 0.6, pz - 0.6, pz + 0.6);
        }
      }
      this.trapManager.resolveEntityCollision(pos, radius);
    }

    pos.x = Math.max(-halfW + radius, Math.min(halfW - radius, pos.x));
    pos.z = Math.max(-halfH + radius, Math.min(halfH - radius, pos.z));
  }

  projectileHitsWall(x, z, radius = 0.2) {
    const halfW = (this.cols * TILE_SIZE) / 2;
    const halfH = (this.rows * TILE_SIZE) / 2;
    if (Math.abs(x) > halfW || Math.abs(z) > halfH) return true;

    for (const box of this.wallBoxes) {
      if (circleIntersectsAABB(x, z, radius, box.minX, box.maxX, box.minZ, box.maxZ)) {
        return true;
      }
    }
    if (this.doorsLocked) {
      for (const box of this.doorBoxes) {
        if (circleIntersectsAABB(x, z, radius, box.minX, box.maxX, box.minZ, box.maxZ)) {
          return true;
        }
      }
    }
    return false;
  }

  hasLineOfSight(ax, az, bx, bz) {
    const dist = Math.hypot(bx - ax, bz - az);
    const steps = Math.max(2, Math.ceil(dist / 0.8));
    for (let i = 1; i < steps; i++) {
      const t = i / steps;
      const px = ax + (bx - ax) * t;
      const pz = az + (bz - az) * t;
      if (this.projectileHitsWall(px, pz, 0.15)) return false;
    }
    return true;
  }

  isInsideBush(x, z) {
    for (const b of this.bushZones) {
      const dx = x - b.x;
      const dz = z - b.z;
      if (dx * dx + dz * dz <= b.radius * b.radius) return true;
    }
    return false;
  }
}
