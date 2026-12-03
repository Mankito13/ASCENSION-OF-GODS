// Procedural Dungeon Room Builder (Floors, Walls, Water/Abyss, Bushes, Crates, Chests, Portals)

import * as THREE from 'three';
import { TILE_SIZE, TILE_TYPES, ROOMS_PER_BIOME, RARITY_INFO } from '../core/constants.js';
import { getBiome } from './biomes.js';
import { getFloorTexture, getWallTexture, getHazardTexture, getRuneRingTexture } from '../core/textures.js';
import { createCrateMesh, createChestMesh, createPortalMesh, createWeaponMesh, createToonMat, addOutline } from '../entities/models.js';
import { rollChestWeapon } from '../data/weapons.js';
import { resolveCircleAABB, circleIntersectsAABB } from '../core/math.js';

export class DungeonRoom {
  constructor() {
    this.group = new THREE.Group();
    this.cols = 17;
    this.rows = 13;
    this.biomeIndex = 0;
    this.roomIndex = 0;
    this.isBossRoom = false;

    this.grid = [];
    this.wallBoxes = [];    // Blocks movement AND projectiles
    this.hazardBoxes = [];  // Blocks movement ONLY (projectiles fly over water/abyss/lava)
    this.bushZones = [];    // Walkable cover bushes (Zephyrion speed / Seleneira detection)
    this.crates = [];       // Destructible crates
    this.chests = [];       // Interactive weapon/reward chests
    this.groundWeapons = []; // Discarded weapons lying on the floor, still usable!
    this.portal = null;     // Advance portal (activates when room is cleared)
    this.healShrine = null; // Pre-boss sanctuary fountain
    this.cleared = false;
    this.hazardMaterial = null;
    this.spawnPoints = [];
    this.playerSpawn = { x: 0, z: 0 };
  }

  clearScene() {
    const disposedGeos = new Set();
    const disposedMats = new Set();
    while (this.group.children.length > 0) {
      const child = this.group.children[0];
      this.group.remove(child);
      child.traverse((obj) => {
        if (obj.geometry && !disposedGeos.has(obj.geometry)) {
          obj.geometry.dispose();
          disposedGeos.add(obj.geometry);
        }
        if (
          obj.material &&
          !Array.isArray(obj.material) &&
          !obj.userData.isOutline &&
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
    this.bushZones = [];
    this.crates = [];
    this.chests = [];
    this.groundWeapons = [];
    this.portal = null;
    this.healShrine = null;
    this.spawnPoints = [];
    this.cleared = false;
  }

  gridToWorld(col, row) {
    const halfW = (this.cols * TILE_SIZE) / 2;
    const halfH = (this.rows * TILE_SIZE) / 2;
    return {
      x: col * TILE_SIZE - halfW + TILE_SIZE * 0.5,
      z: row * TILE_SIZE - halfH + TILE_SIZE * 0.5,
    };
  }

  build(biomeIndex, roomIndex, equippedWeaponIds = []) {
    this.clearScene();
    this.biomeIndex = biomeIndex;
    this.roomIndex = roomIndex;
    this.isBossRoom = roomIndex === ROOMS_PER_BIOME - 1;

    const biome = getBiome(biomeIndex);
    this.cols = this.isBossRoom ? 21 : 17;
    this.rows = this.isBossRoom ? 15 : 13;

    // Initialize grid with perimeter walls
    this.grid = Array.from({ length: this.rows }, (_, r) =>
      Array.from({ length: this.cols }, (_, c) =>
        r === 0 || r === this.rows - 1 || c === 0 || c === this.cols - 1
          ? TILE_TYPES.WALL
          : TILE_TYPES.FLOOR
      )
    );

    const midC = Math.floor(this.cols / 2);
    const midR = Math.floor(this.rows / 2);

    // Player spawns near south center
    this.playerSpawn = this.gridToWorld(midC, this.rows - 3);

    // Choose architectural layout template for readability & tactical cover
    if (this.isBossRoom) {
      // Wide Boss Arena with 4 corner pillars + safe perimeter
      const pCoords = [
        [4, 4], [this.cols - 5, 4],
        [4, this.rows - 5], [this.cols - 5, this.rows - 5],
      ];
      for (const [c, r] of pCoords) {
        this.grid[r][c] = TILE_TYPES.WALL;
      }
      // Corner cover bushes for Zephyrion / Seleneira synergy
      this.grid[2][2] = TILE_TYPES.BUSH;
      this.grid[2][this.cols - 3] = TILE_TYPES.BUSH;
      this.grid[this.rows - 3][2] = TILE_TYPES.BUSH;
      this.grid[this.rows - 3][this.cols - 3] = TILE_TYPES.BUSH;
    } else {
      const pattern = (biomeIndex * 3 + roomIndex) % 3;
      if (pattern === 0) {
        // Twin flanking water/abyss pools + central pillars
        for (let r = 4; r <= this.rows - 5; r++) {
          this.grid[r][3] = TILE_TYPES.WATER;
          this.grid[r][this.cols - 4] = TILE_TYPES.WATER;
        }
        this.grid[midR][midC - 2] = TILE_TYPES.WALL;
        this.grid[midR][midC + 2] = TILE_TYPES.WALL;
        this.grid[3][midC] = TILE_TYPES.BUSH;
        this.grid[midR][2] = TILE_TYPES.BUSH;
        this.grid[midR][this.cols - 3] = TILE_TYPES.BUSH;
      } else if (pattern === 1) {
        // Four-quadrant pillars + central hazard channel with wide bridges
        this.grid[4][5] = TILE_TYPES.WALL;
        this.grid[4][this.cols - 6] = TILE_TYPES.WALL;
        this.grid[this.rows - 5][5] = TILE_TYPES.WALL;
        this.grid[this.rows - 5][this.cols - 6] = TILE_TYPES.WALL;
        this.grid[midR][midC - 1] = TILE_TYPES.WATER;
        this.grid[midR][midC + 1] = TILE_TYPES.WATER;
        this.grid[midR - 2][midC] = TILE_TYPES.BUSH;
        this.grid[midR + 2][midC] = TILE_TYPES.BUSH;
      } else {
        // Diagonal tactical pillars + side hazard alcoves + bushes
        this.grid[4][4] = TILE_TYPES.WALL;
        this.grid[this.rows - 5][this.cols - 5] = TILE_TYPES.WALL;
        this.grid[4][this.cols - 5] = TILE_TYPES.WATER;
        this.grid[this.rows - 5][4] = TILE_TYPES.WATER;
        this.grid[midR][4] = TILE_TYPES.BUSH;
        this.grid[midR][this.cols - 5] = TILE_TYPES.BUSH;
        this.grid[3][midC] = TILE_TYPES.BUSH;
      }
    }

    // Build Floor Mesh
    const floorW = this.cols * TILE_SIZE;
    const floorH = this.rows * TILE_SIZE;
    const floorTex = getFloorTexture(biome.id, biome.floorBase, biome.floorAccent, biome.floorGrout);
    floorTex.repeat.set(this.cols / 2, this.rows / 2);
    const floorMesh = new THREE.Mesh(
      new THREE.PlaneGeometry(floorW, floorH),
      new THREE.MeshToonMaterial({ map: floorTex })
    );
    floorMesh.rotation.x = -Math.PI / 2;
    floorMesh.receiveShadow = true;
    this.group.add(floorMesh);

    // Wall & Hazard & Bush Meshes
    const wallTex = getWallTexture(biome.id, biome.wallTop, biome.wallBrick, biome.wallTrim);
    const wallMat = new THREE.MeshToonMaterial({ map: wallTex });
    const wallGeo = new THREE.BoxGeometry(TILE_SIZE, 2.2, TILE_SIZE);

    const hazardTex = getHazardTexture(biome.id, biome.hazardA, biome.hazardB, biome.hazardHi);
    this.hazardMaterial = new THREE.MeshToonMaterial({
      map: hazardTex,
      emissive: biome.hazardEmissive,
      emissiveIntensity: 0.45,
    });
    const hazardGeo = new THREE.PlaneGeometry(TILE_SIZE * 0.98, TILE_SIZE * 0.98);
    const bushMat = createToonMat(biome.bushColor);

    const halfTile = TILE_SIZE * 0.5;

    for (let r = 0; r < this.rows; r++) {
      for (let c = 0; c < this.cols; c++) {
        const type = this.grid[r][c];
        const pos = this.gridToWorld(c, r);

        if (type === TILE_TYPES.WALL) {
          const wall = new THREE.Mesh(wallGeo, wallMat);
          wall.position.set(pos.x, 1.1, pos.z);
          wall.castShadow = true;
          wall.receiveShadow = true;
          this.group.add(wall);
          this.wallBoxes.push({
            minX: pos.x - halfTile,
            maxX: pos.x + halfTile,
            minZ: pos.z - halfTile,
            maxZ: pos.z + halfTile,
          });
        } else if (type === TILE_TYPES.WATER) {
          const haz = new THREE.Mesh(hazardGeo, this.hazardMaterial);
          haz.rotation.x = -Math.PI / 2;
          haz.position.set(pos.x, 0.03, pos.z);
          this.group.add(haz);
          this.hazardBoxes.push({
            minX: pos.x - halfTile,
            maxX: pos.x + halfTile,
            minZ: pos.z - halfTile,
            maxZ: pos.z + halfTile,
          });
        } else if (type === TILE_TYPES.BUSH) {
          const bushGroup = new THREE.Group();
          for (let i = 0; i < 3; i++) {
            const puff = addOutline(new THREE.Mesh(new THREE.DodecahedronGeometry(0.55 - i * 0.08, 0), bushMat), 1.06);
            puff.position.set((i - 1) * 0.38, 0.45 + (i === 1 ? 0.18 : 0), (i % 2 === 0 ? -0.15 : 0.18));
            bushGroup.add(puff);
          }
          bushGroup.position.set(pos.x, 0, pos.z);
          this.group.add(bushGroup);
          this.bushZones.push({ x: pos.x, z: pos.z, radius: TILE_SIZE * 0.65 });
        }
      }
    }

    // Destructible Crates placed symmetrically in safe floor tiles
    const crateCandidates = this.isBossRoom
      ? [[3, midR], [this.cols - 4, midR], [midC - 4, 3], [midC + 4, 3]]
      : [
          [2, 2], [this.cols - 3, 2],
          [midC - 3, midR - 2], [midC + 3, midR - 2],
          [midC - 3, midR + 2], [midC + 3, midR + 2],
          [2, this.rows - 3], [this.cols - 3, this.rows - 3],
        ];

    for (const [c, r] of crateCandidates) {
      if (this.grid[r] && this.grid[r][c] === TILE_TYPES.FLOOR) {
        const pos = this.gridToWorld(c, r);
        // Ensure not right on player spawn
        if (Math.hypot(pos.x - this.playerSpawn.x, pos.z - this.playerSpawn.z) < 2.6) continue;
        const mesh = createCrateMesh();
        mesh.position.set(pos.x, 0.66, pos.z);
        this.group.add(mesh);
        this.crates.push({
          x: pos.x,
          z: pos.z,
          hp: 28,
          maxHp: 28,
          radius: 0.72,
          alive: true,
          mesh,
          flashTimer: 0,
        });
      }
    }

    // Place a Weapon Chest in combat rooms: Room 0 has an immediately accessible starter chest near entry,
    // while Rooms 1 & 2 unlock their reward chest once enemies are cleared.
    if (!this.isBossRoom && (roomIndex === 0 || roomIndex === 1 || roomIndex === 2)) {
      const chestPos = roomIndex === 0
        ? this.gridToWorld(midC - 3, this.rows - 3)
        : this.gridToWorld(midC, 3);
      const chestMesh = createChestMesh();
      chestMesh.position.set(chestPos.x, 0, chestPos.z);
      chestMesh.visible = roomIndex === 0;
      this.group.add(chestMesh);
      const weapon = rollChestWeapon(biomeIndex, equippedWeaponIds);
      this.chests.push({
        x: chestPos.x,
        z: chestPos.z,
        opened: false,
        unlocked: roomIndex === 0,
        weapon,
        mesh: chestMesh,
      });
    }

    // Pre-boss room (index 2) also has a Healing Fountain
    if (roomIndex === ROOMS_PER_BIOME - 2) {
      const shrinePos = this.gridToWorld(midC + 3, 2);
      const shrineGroup = new THREE.Group();
      const base = addOutline(new THREE.Mesh(new THREE.CylinderGeometry(0.8, 1.0, 0.5, 10), createToonMat(0xd9ccb0)));
      base.position.y = 0.25;
      const orb = addOutline(new THREE.Mesh(new THREE.OctahedronGeometry(0.42, 0), createToonMat(0x42f59b, 0x42f59b, 0.5)));
      orb.position.y = 1.25;
      shrineGroup.add(base, orb);
      shrineGroup.position.set(shrinePos.x, 0, shrinePos.z);
      this.group.add(shrineGroup);
      this.healShrine = { x: shrinePos.x, z: shrinePos.z, used: false, mesh: shrineGroup, orb };
    }

    // Advance Portal at north center (activates once room is cleared)
    const portalPos = this.gridToWorld(midC, 1);
    const portalMesh = createPortalMesh();
    portalMesh.position.set(portalPos.x, 0, portalPos.z + 0.65);
    portalMesh.visible = false;
    this.group.add(portalMesh);
    this.portal = {
      x: portalPos.x,
      z: portalPos.z + 0.65,
      active: false,
      mesh: portalMesh,
    };

    // Collect valid enemy spawn points away from player spawn
    for (let r = 2; r < this.rows - 3; r++) {
      for (let c = 2; c < this.cols - 2; c++) {
        if (this.grid[r][c] !== TILE_TYPES.FLOOR) continue;
        const pos = this.gridToWorld(c, r);
        if (Math.hypot(pos.x - this.playerSpawn.x, pos.z - this.playerSpawn.z) < 6.5) continue;
        // Avoid spawning inside crates
        const hitsCrate = this.crates.some((cr) => Math.hypot(cr.x - pos.x, cr.z - pos.z) < 1.5);
        if (!hitsCrate) this.spawnPoints.push(pos);
      }
    }
  }

  unlockClearRewards() {
    if (this.cleared) return;
    this.cleared = true;
    if (this.portal) {
      this.portal.active = true;
      this.portal.mesh.visible = true;
    }
    for (const ch of this.chests) {
      ch.unlocked = true;
      ch.mesh.visible = true;
    }
  }

  spawnBonusChest(x, z, biomeIndex, excludeIds = []) {
    const chestMesh = createChestMesh();
    chestMesh.position.set(x, 0, z);
    this.group.add(chestMesh);
    const weapon = rollChestWeapon(biomeIndex, excludeIds);
    this.chests.push({
      x,
      z,
      opened: false,
      unlocked: true,
      weapon,
      mesh: chestMesh,
    });
  }

  spawnGroundWeapon(weapon, x, z) {
    const rInfo = RARITY_INFO[weapon.rarity] || RARITY_INFO.common;
    const holder = new THREE.Group();
    holder.position.set(x, 0, z);

    const glowRing = new THREE.Mesh(
      new THREE.PlaneGeometry(1.7, 1.7),
      new THREE.MeshBasicMaterial({
        map: getRuneRingTexture(rInfo.color),
        transparent: true,
        opacity: 0.82,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      })
    );
    glowRing.rotation.x = -Math.PI / 2;
    glowRing.position.y = 0.07;

    const wVisual = createWeaponMesh(weapon.id, weapon.color || rInfo.hex);
    wVisual.position.set(0, 0.72, 0);
    wVisual.rotation.x = -0.35;
    wVisual.scale.setScalar(1.15);

    holder.add(glowRing, wVisual);
    this.group.add(holder);

    const entry = {
      x,
      z,
      weapon: { ...weapon },
      mesh: holder,
      wVisual,
      glowRing,
      phase: Math.random() * Math.PI * 2,
    };
    this.groundWeapons.push(entry);
    return entry;
  }

  removeGroundWeapon(gw) {
    const idx = this.groundWeapons.indexOf(gw);
    if (idx !== -1) this.groundWeapons.splice(idx, 1);
    if (gw.mesh) {
      this.group.remove(gw.mesh);
      const geos = new Set();
      const mats = new Set();
      gw.mesh.traverse((obj) => {
        if (obj.geometry && !geos.has(obj.geometry)) {
          obj.geometry.dispose();
          geos.add(obj.geometry);
        }
        if (obj.material && !Array.isArray(obj.material) && !obj.userData.isOutline && !mats.has(obj.material)) {
          obj.material.dispose();
          mats.add(obj.material);
        }
      });
    }
  }

  update(dt, time) {
    if (this.hazardMaterial && this.hazardMaterial.map) {
      this.hazardMaterial.map.offset.x = (time * 0.12) % 1;
      this.hazardMaterial.map.offset.y = (time * 0.08) % 1;
    }
    if (this.portal && this.portal.active) {
      this.portal.mesh.userData.vortex.rotation.z += dt * 2.2;
      this.portal.mesh.userData.floorGlow.rotation.z -= dt * 1.4;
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
    }
    if (this.healShrine && !this.healShrine.used) {
      this.healShrine.orb.rotation.y += dt * 2.0;
      this.healShrine.orb.position.y = 1.25 + Math.sin(time * 3.0) * 0.14;
    }
    for (const cr of this.crates) {
      if (cr.alive && cr.flashTimer > 0) {
        cr.flashTimer -= dt;
        cr.mesh.scale.setScalar(cr.flashTimer > 0 ? 1.07 : 1.0);
      }
    }
  }

  /**
   * Sliding movement collision against walls, water/abyss hazards, and living crates.
   */
  resolveEntityCollision(pos, radius) {
    // 2 iterations ensure clean corner sliding with zero sticking
    for (let iter = 0; iter < 2; iter++) {
      for (const box of this.wallBoxes) {
        resolveCircleAABB(pos, radius, box.minX, box.maxX, box.minZ, box.maxZ);
      }
      for (const box of this.hazardBoxes) {
        resolveCircleAABB(pos, radius, box.minX, box.maxX, box.minZ, box.maxZ);
      }
      for (const cr of this.crates) {
        if (!cr.alive) continue;
        const r = cr.radius;
        resolveCircleAABB(pos, radius, cr.x - r, cr.x + r, cr.z - r, cr.z + r);
      }
    }
  }

  /**
   * Checks if a projectile hits a solid wall (water/abyss does NOT block projectiles!).
   */
  projectileHitsWall(x, z, radius = 0.2) {
    for (const box of this.wallBoxes) {
      if (circleIntersectsAABB(x, z, radius, box.minX, box.maxX, box.minZ, box.maxZ)) {
        return true;
      }
    }
    return false;
  }

  /**
   * Simple line-of-sight check between two points against walls (used for auto-aim visibility).
   */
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
