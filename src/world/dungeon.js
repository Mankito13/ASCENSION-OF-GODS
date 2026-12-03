// Procedural Dungeon Room Builder for Multi-Room Connected Floors
// Supports N/S/E/W Doorways, Magical Combat Lock Barriers, Persistent Room State,
// Normal Random Chests, Guaranteed-Weapon Boss Chests, Ground Weapons & Ground Potions.

import * as THREE from 'three';
import { TILE_SIZE, TILE_TYPES, RARITY_INFO, ROOM_TYPES } from '../core/constants.js';
import { getBiome } from './biomes.js';
import { getFloorTexture, getWallTexture, getHazardTexture, getRuneRingTexture } from '../core/textures.js';
import {
  createCrateMesh,
  createChestMesh,
  createBossChestMesh,
  createPotionMesh,
  createPortalMesh,
  createWeaponMesh,
  createToonMat,
  addOutline,
} from '../entities/models.js';
import { resolveCircleAABB, circleIntersectsAABB } from '../core/math.js';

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
    this.healShrine = null;
    this.cleared = false;
    this.hazardMaterial = null;
    this.spawnPoints = [];
    this.playerSpawn = { x: 0, z: 0 };
  }

  /**
   * Saves mutable room contents back into the FloorMap's roomNode before leaving the room.
   */
  saveStateToNode() {
    if (!this.roomNode) return;
    this.roomNode.cleared = this.cleared;
    this.roomNode.cratesState = this.crates.map((c) => c.alive);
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

  getDoorEntrySpawn(enteredFromDir) {
    const midC = Math.floor(this.cols / 2);
    const midR = Math.floor(this.rows / 2);
    if (enteredFromDir === 'N') return this.gridToWorld(midC, 2);
    if (enteredFromDir === 'S') return this.gridToWorld(midC, this.rows - 3);
    if (enteredFromDir === 'W') return this.gridToWorld(2, midR);
    if (enteredFromDir === 'E') return this.gridToWorld(this.cols - 3, midR);
    return this.gridToWorld(midC, midR);
  }

  buildFromNode(biomeIndex, roomNode, enteredFromDir = null) {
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

    // Interior layout based on room type & deterministic room variant
    if (this.isBossRoom) {
      const pCoords = [
        [4, 4], [this.cols - 5, 4],
        [4, this.rows - 5], [this.cols - 5, this.rows - 5],
      ];
      for (const [c, r] of pCoords) this.grid[r][c] = TILE_TYPES.WALL;
      this.grid[2][2] = TILE_TYPES.BUSH;
      this.grid[2][this.cols - 3] = TILE_TYPES.BUSH;
      this.grid[this.rows - 3][2] = TILE_TYPES.BUSH;
      this.grid[this.rows - 3][this.cols - 3] = TILE_TYPES.BUSH;
    } else if (roomNode.type === ROOM_TYPES.START || roomNode.type === ROOM_TYPES.TREASURE) {
      // Clean ornamental side corners so doors & center are completely open
      this.grid[2][2] = TILE_TYPES.BUSH;
      this.grid[2][this.cols - 3] = TILE_TYPES.BUSH;
      this.grid[this.rows - 3][2] = TILE_TYPES.BUSH;
      this.grid[this.rows - 3][this.cols - 3] = TILE_TYPES.BUSH;
    } else {
      const pattern = roomNode.layoutVariant % 4;
      if (pattern === 0) {
        for (let r = 4; r <= this.rows - 5; r++) {
          this.grid[r][3] = TILE_TYPES.WATER;
          this.grid[r][this.cols - 4] = TILE_TYPES.WATER;
        }
        this.grid[midR - 2][midC - 2] = TILE_TYPES.WALL;
        this.grid[midR - 2][midC + 2] = TILE_TYPES.WALL;
        this.grid[midR + 2][midC - 2] = TILE_TYPES.WALL;
        this.grid[midR + 2][midC + 2] = TILE_TYPES.WALL;
        this.grid[3][midC] = TILE_TYPES.BUSH;
      } else if (pattern === 1) {
        this.grid[4][5] = TILE_TYPES.WALL;
        this.grid[4][this.cols - 6] = TILE_TYPES.WALL;
        this.grid[this.rows - 5][5] = TILE_TYPES.WALL;
        this.grid[this.rows - 5][this.cols - 6] = TILE_TYPES.WALL;
        this.grid[midR][midC - 2] = TILE_TYPES.WATER;
        this.grid[midR][midC + 2] = TILE_TYPES.WATER;
        this.grid[midR - 2][midC] = TILE_TYPES.BUSH;
        this.grid[midR + 2][midC] = TILE_TYPES.BUSH;
      } else if (pattern === 2) {
        this.grid[4][4] = TILE_TYPES.WALL;
        this.grid[this.rows - 5][this.cols - 5] = TILE_TYPES.WALL;
        this.grid[4][this.cols - 5] = TILE_TYPES.WATER;
        this.grid[this.rows - 5][4] = TILE_TYPES.WATER;
        this.grid[midR][4] = TILE_TYPES.BUSH;
        this.grid[midR][this.cols - 5] = TILE_TYPES.BUSH;
      } else {
        // Central water cross corners + tactical cover pillars
        this.grid[3][3] = TILE_TYPES.WATER;
        this.grid[3][this.cols - 4] = TILE_TYPES.WATER;
        this.grid[this.rows - 4][3] = TILE_TYPES.WATER;
        this.grid[this.rows - 4][this.cols - 4] = TILE_TYPES.WATER;
        this.grid[midR][midC - 3] = TILE_TYPES.WALL;
        this.grid[midR][midC + 3] = TILE_TYPES.WALL;
        this.grid[3][midC] = TILE_TYPES.BUSH;
        this.grid[this.rows - 4][midC] = TILE_TYPES.BUSH;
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

    // Wall, Hazard, and Bush Meshes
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
            puff.position.set((i - 1) * 0.38, 0.45 + (i === 1 ? 0.18 : 0), i % 2 === 0 ? -0.15 : 0.18);
            bushGroup.add(puff);
          }
          bushGroup.position.set(pos.x, 0, pos.z);
          this.group.add(bushGroup);
          this.bushZones.push({ x: pos.x, z: pos.z, radius: TILE_SIZE * 0.65 });
        }
      }
    }

    // Build Doorways, Glowing Floor Chevrons, Triggers & Magical Combat Barriers
    this._buildDoorways(roomNode, midC, midR);

    // Destructible Crates (restoring saved broken state if returning to visited room)
    const crateCandidates = this.isBossRoom
      ? [[3, midR], [this.cols - 4, midR], [midC - 4, 3], [midC + 4, 3]]
      : roomNode.type === ROOM_TYPES.START || roomNode.type === ROOM_TYPES.TREASURE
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
        const mesh = createCrateMesh();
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

    // Initialize or restore Room Chests, Ground Weapons, Ground Potions
    if (!roomNode.initializedContents) {
      roomNode.initializedContents = true;
      if (roomNode.type === ROOM_TYPES.TREASURE) {
        // Safe Treasure side-room always has 1 Normal Random Chest!
        const cPos = this.gridToWorld(midC, midR);
        roomNode.chestsData.push({
          x: cPos.x,
          z: cPos.z,
          isBossChest: false,
          opened: false,
          unlocked: true,
        });
      } else if (roomNode.type === ROOM_TYPES.COMBAT && Math.random() < 0.55) {
        // 55% of combat rooms reward a Normal Random Chest when cleared!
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

    // Healing Fountain in Boss-Level Treasure Room
    if (roomNode.hasHealShrine) {
      const shrinePos = this.gridToWorld(midC + 3, midR);
      const shrineGroup = new THREE.Group();
      const base = addOutline(new THREE.Mesh(new THREE.CylinderGeometry(0.8, 1.0, 0.5, 10), createToonMat(0xd9ccb0)));
      base.position.y = 0.25;
      const orb = addOutline(new THREE.Mesh(new THREE.OctahedronGeometry(0.42, 0), createToonMat(0x42f59b, 0x42f59b, 0.5)));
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

    // Level Advance Portal (only exists in PORTAL rooms and BOSS arenas, activates once cleared!)
    if (roomNode.type === ROOM_TYPES.PORTAL || roomNode.type === ROOM_TYPES.BOSS) {
      const pPos = this.gridToWorld(midC, midR - 1);
      const portalMesh = createPortalMesh();
      portalMesh.position.set(pPos.x, 0, pPos.z);
      portalMesh.visible = this.cleared;
      this.group.add(portalMesh);
      this.portal = {
        x: pPos.x,
        z: pPos.z,
        active: this.cleared,
        mesh: portalMesh,
      };
    }

    // Collect valid enemy spawn points safely away from walls, crates, and doorway entry
    for (let r = 2; r < this.rows - 2; r++) {
      for (let c = 2; c < this.cols - 2; c++) {
        if (this.grid[r][c] !== TILE_TYPES.FLOOR) continue;
        const pos = this.gridToWorld(c, r);
        if (Math.hypot(pos.x - this.playerSpawn.x, pos.z - this.playerSpawn.z) < 5.5) continue;
        const hitsCrate = this.crates.some((cr) => cr.alive && Math.hypot(cr.x - pos.x, cr.z - pos.z) < 1.5);
        if (!hitsCrate) this.spawnPoints.push(pos);
      }
    }
  }

  _buildDoorways(roomNode, midC, midR) {
    const halfW = (this.cols * TILE_SIZE) / 2;
    const halfH = (this.rows * TILE_SIZE) / 2;
    const doorSpan = TILE_SIZE * 3;
    const barrierMat = new THREE.MeshBasicMaterial({
      color: 0xff3b5c,
      transparent: true,
      opacity: 0.68,
      side: THREE.DoubleSide,
    });
    const floorGlowMat = new THREE.MeshBasicMaterial({
      color: 0x4ae3ff,
      transparent: true,
      opacity: 0.35,
      side: THREE.DoubleSide,
      depthWrite: false,
    });

    const specs = [
      { dir: 'N', x: 0, z: -halfH + TILE_SIZE * 0.5, w: doorSpan, d: TILE_SIZE, trigZ: -halfH + 0.85, horiz: true },
      { dir: 'S', x: 0, z: halfH - TILE_SIZE * 0.5, w: doorSpan, d: TILE_SIZE, trigZ: halfH - 0.85, horiz: true },
      { dir: 'W', x: -halfW + TILE_SIZE * 0.5, z: 0, w: TILE_SIZE, d: doorSpan, trigX: -halfW + 0.85, horiz: false },
      { dir: 'E', x: halfW - TILE_SIZE * 0.5, z: 0, w: TILE_SIZE, d: doorSpan, trigX: halfW - 0.85, horiz: false },
    ];

    for (const s of specs) {
      const targetKey = roomNode.doors[s.dir];
      if (!targetKey) continue;

      // Subtle glowing threshold floor strip so open doors are unmistakably legible
      const pad = new THREE.Mesh(
        new THREE.PlaneGeometry(s.horiz ? doorSpan - 0.2 : TILE_SIZE * 0.9, s.horiz ? TILE_SIZE * 0.9 : doorSpan - 0.2),
        floorGlowMat.clone()
      );
      pad.rotation.x = -Math.PI / 2;
      pad.position.set(s.x, 0.05, s.z);
      this.group.add(pad);

      // Magical Lock Barrier (active only while fighting in room!)
      const bar = new THREE.Mesh(
        new THREE.BoxGeometry(s.horiz ? doorSpan : 0.35, 2.0, s.horiz ? 0.35 : doorSpan),
        barrierMat.clone()
      );
      bar.position.set(s.x, 1.0, s.z);
      bar.visible = false;
      this.group.add(bar);
      this.doorBarriers.push({ mesh: bar, pad });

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
      b.pad.material.color.setHex(this.doorsLocked ? 0xff3b5c : 0x4ae3ff);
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
    this._disposeGroup(gw.mesh);
  }

  spawnGroundPotion(kind, x, z) {
    const mesh = createPotionMesh(kind);
    mesh.position.set(x, 0, z);
    this.group.add(mesh);
    const entry = {
      x,
      z,
      kind, // 'hp' | 'mana'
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

  _disposeGroup(rootMesh) {
    if (!rootMesh) return;
    this.group.remove(rootMesh);
    const geos = new Set();
    const mats = new Set();
    rootMesh.traverse((obj) => {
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

  update(dt, time) {
    if (this.hazardMaterial && this.hazardMaterial.map) {
      this.hazardMaterial.map.offset.x = (time * 0.12) % 1;
      this.hazardMaterial.map.offset.y = (time * 0.08) % 1;
    }
    if (this.portal && this.portal.active) {
      this.portal.mesh.userData.vortex.rotation.z += dt * 2.2;
      this.portal.mesh.userData.floorGlow.rotation.z -= dt * 1.4;
    }
    if (this.doorsLocked) {
      const pulse = 0.52 + Math.sin(time * 8.0) * 0.2;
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
    for (const cr of this.crates) {
      if (cr.alive && cr.flashTimer > 0) {
        cr.flashTimer -= dt;
        cr.mesh.scale.setScalar(cr.flashTimer > 0 ? 1.07 : 1.0);
      }
    }
  }

  /**
   * Sliding movement collision against walls, locked door barriers, water/abyss hazards, and living crates.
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
    }

    // Clamp to outer room boundary so entity can never escape through an open doorway past bounds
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
