// 3D Sanctuary Floating Diorama Island showcasing the selected God
// Matches the low-poly faceted sticker aesthetic: chamfered warm-sand floating island,
// terracotta cliff underside, dark-outlined pedestal disc, chunky crate, stylized plants,
// mint crystal clusters, and scattered pebbles over a teal topographic backdrop.

import * as THREE from 'three';
import {
  createGodModel,
  createWeaponMesh,
  createCrateMesh,
  createStylizedPlantMesh,
  createCrystalClusterMesh,
  createToonMat,
  createVertexToonMat,
  addOutline,
  INK_HEX,
} from '../entities/models.js';
import { PRIM, mergeParts, isSharedResource } from '../core/geometry.js';
import { GODS_DATA } from '../data/gods.js';
import { getStarterWeapon } from '../data/weapons.js';

export class SanctuaryScene {
  constructor() {
    this.group = new THREE.Group();
    this.dioramaGroup = new THREE.Group();
    this.showcaseGroup = new THREE.Group();
    this.currentGodModel = null;
    this.currentGodId = null;
    this.time = 0;
    this.popTimer = 0;
    this.userYawOffset = 0;
    this.userDragging = false;

    this.group.add(this.dioramaGroup);
    this._buildDiorama();
  }

  _buildDiorama() {
    // 1) Chamfered Floating Sand Island Platform (octagonal-ish wide hexagon/octagon slab)
    // Built with ExtrudeGeometry so the rounded-bevel silhouette looks razor sharp!
    const shape = new THREE.Shape();
    const rx = 3.95;
    const rz = 2.75;
    const ch = 0.92; // generous corner chamfer
    shape.moveTo(-rx + ch, -rz);
    shape.lineTo(rx - ch, -rz);
    shape.lineTo(rx, -rz + ch);
    shape.lineTo(rx, rz - ch);
    shape.lineTo(rx - ch, rz);
    shape.lineTo(-rx + ch, rz);
    shape.lineTo(-rx, rz - ch);
    shape.lineTo(-rx, -rz + ch);
    shape.closePath();

    // Top warm sand deck slab
    const topGeo = new THREE.ExtrudeGeometry(shape, {
      depth: 0.34,
      bevelEnabled: true,
      bevelThickness: 0.08,
      bevelSize: 0.08,
      bevelSegments: 1,
    });
    topGeo.rotateX(Math.PI / 2);
    const sandTopMat = createToonMat(0xf4c476);
    const sandSlab = addOutline(new THREE.Mesh(topGeo, sandTopMat), 0.085, INK_HEX);
    sandSlab.position.y = 0.0;
    sandSlab.receiveShadow = true;
    this.dioramaGroup.add(sandSlab);

    // Thick terracotta / sandstone cliff base beneath the sand slab
    const baseGeo = new THREE.ExtrudeGeometry(shape, {
      depth: 0.96,
      bevelEnabled: true,
      bevelThickness: 0.12,
      bevelSize: 0.06,
      bevelSegments: 1,
    });
    baseGeo.rotateX(Math.PI / 2);
    baseGeo.scale(0.965, 1.0, 0.955);
    const cliffMat = createToonMat(0xb5623a);
    const cliffBase = addOutline(new THREE.Mesh(baseGeo, cliffMat), 0.09, INK_HEX);
    cliffBase.position.y = -0.34;
    this.dioramaGroup.add(cliffBase);

    // Lower dark-terracotta stone underbelly block
    const bellyGeo = new THREE.ExtrudeGeometry(shape, {
      depth: 0.55,
      bevelEnabled: false,
    });
    bellyGeo.rotateX(Math.PI / 2);
    bellyGeo.scale(0.84, 1.0, 0.82);
    const bellyMat = createToonMat(0x7c3e26);
    const belly = addOutline(new THREE.Mesh(bellyGeo, bellyMat), 0.08, INK_HEX);
    belly.position.y = -1.28;
    this.dioramaGroup.add(belly);

    // 2) Raised Flat Pedestal Disc directly under the God (clean matte tan sand + crisp thick dark outline)
    const pedGeo = new THREE.CylinderGeometry(1.42, 1.54, 0.20, 14);
    const pedMat = createToonMat(0xcfa15c);
    const pedDisc = addOutline(new THREE.Mesh(pedGeo, pedMat), 0.072, INK_HEX);
    pedDisc.position.set(0.0, 0.14, 0.18);
    pedDisc.receiveShadow = true;
    this.dioramaGroup.add(pedDisc);

    // Subtle crisp inner sand bevel cap (no blurry neon halo!)
    const pedCapGeo = new THREE.CylinderGeometry(1.26, 1.32, 0.05, 14);
    const pedCap = new THREE.Mesh(pedCapGeo, createToonMat(0xdcb26c));
    pedCap.position.set(0.0, 0.25, 0.18);
    pedCap.receiveShadow = true;
    this.dioramaGroup.add(pedCap);

    // 3) Signature Diorama Props framing the God (exact visual balance of reference Images 1-3!)
    // Left stylized plant with coral blossom
    const plantLeft = createStylizedPlantMesh(0.95);
    plantLeft.position.set(-2.22, 0.08, -0.32);
    plantLeft.rotation.y = 0.45;
    this.dioramaGroup.add(plantLeft);

    // Right smaller stylized plant
    const plantRight = createStylizedPlantMesh(0.64);
    plantRight.position.set(2.96, 0.08, 0.10);
    plantRight.rotation.y = -0.5;
    this.dioramaGroup.add(plantRight);

    // Back-right iconic chunky wooden crate
    const crate = createCrateMesh(0.96);
    crate.position.set(1.94, 0.70, -0.62);
    crate.rotation.y = -0.14;
    this.dioramaGroup.add(crate);

    // Foreground faceted mint crystal clusters
    const crystalL = createCrystalClusterMesh(0.76);
    crystalL.position.set(-1.72, 0.08, 1.38);
    crystalL.rotation.y = 0.5;
    this.dioramaGroup.add(crystalL);

    const crystalR = createCrystalClusterMesh(1.06);
    crystalR.position.set(2.38, 0.08, 1.12);
    crystalR.rotation.y = -0.7;
    this.dioramaGroup.add(crystalR);
    this.crystals = [
      { mesh: crystalL, baseY: 0.08, phase: 0.0 },
      { mesh: crystalR, baseY: 0.08, phase: 1.8 },
    ];

    // Scattered low-poly pebble chips around the pedestal
    const pebbleSpots = [
      [-1.32, 0.85, 0.24, 0.3], [-1.05, 1.24, 0.18, 1.2], [-1.52, 0.45, 0.15, 2.1],
      [-0.65, 1.68, 0.22, 0.7], [-0.35, 1.82, 0.14, 1.9], [1.28, 1.35, 0.20, 0.5],
      [1.62, 0.82, 0.16, 2.4], [0.95, 1.66, 0.15, 1.1], [-1.92, -1.15, 0.22, 0.4],
    ];
    const pebbleParts = pebbleSpots.map(([px, pz, sc, rot]) => ({
      g: PRIM.dodeca(),
      c: 0xb57c46,
      p: [px, 0.11, pz],
      r: [0.2, rot, 0.15],
      s: [sc * 1.3, sc * 0.65, sc],
    }));
    const pebbles = new THREE.Mesh(mergeParts(pebbleParts), createVertexToonMat());
    pebbles.receiveShadow = true;
    addOutline(pebbles, 0.025, INK_HEX);
    this.dioramaGroup.add(pebbles);

    // Subtle warm showcase key light
    this.heroLight = new THREE.PointLight(0xffe9b8, 1.3, 14);
    this.heroLight.position.set(-1.5, 4.4, 3.8);
    this.dioramaGroup.add(this.heroLight);

    // Slight gentle tilt of the island platform for dynamic 3/4 framing
    this.dioramaGroup.rotation.y = -0.14;

    // God stands centered on the raised pedestal disc
    this.showcaseGroup.position.set(0.0, 0.24, 0.18);
    this.dioramaGroup.add(this.showcaseGroup);
  }

  _disposeShowcase() {
    const geos = new Set();
    const mats = new Set();
    while (this.showcaseGroup.children.length > 0) {
      const child = this.showcaseGroup.children[0];
      this.showcaseGroup.remove(child);
      child.traverse((obj) => {
        if (obj.geometry && !isSharedResource(obj.geometry) && !geos.has(obj.geometry)) {
          obj.geometry.dispose();
          geos.add(obj.geometry);
        }
        if (
          obj.material &&
          !Array.isArray(obj.material) &&
          !obj.userData.isOutline &&
          !isSharedResource(obj.material) &&
          !mats.has(obj.material)
        ) {
          obj.material.dispose();
          mats.add(obj.material);
        }
      });
    }
  }

  setGod(godId, weaponUpgraded = false) {
    this._disposeShowcase();

    this.currentGodId = godId;
    const godData = GODS_DATA[godId] || GODS_DATA.kronar;

    // Gentle warm showcase light lightly tinted by the selected God
    this.heroLight.color.setHex(0xfff3db).lerp(new THREE.Color(godData.auraHex), 0.16);

    this.currentGodModel = createGodModel(godId);
    const weapon = getStarterWeapon(godId, weaponUpgraded);
    const wMesh = createWeaponMesh(weapon.id, weapon.color);
    this.currentGodModel.weaponPivot.add(wMesh);

    // Hide the gameplay ground disc inside the Sanctuary diorama (pedestal disc serves as base!)
    if (this.currentGodModel.shadowBlob) this.currentGodModel.shadowBlob.visible = false;
    if (this.currentGodModel.auraRing) this.currentGodModel.auraRing.visible = false;

    this.currentGodModel.root.scale.setScalar(1.42);
    this.currentGodModel.root.visible = true;
    this.showcaseGroup.add(this.currentGodModel.root);

    this.popTimer = 0.28;
    // Default hero 3/4 pose facing toward the left stat panel so visor + weapon both shine!
    this.userYawOffset = -0.52;
  }

  addDragRotation(deltaX) {
    this.userYawOffset += deltaX * 0.011;
  }

  update(dt) {
    this.time += dt;

    // Subtle magical float of the entire diorama island
    this.dioramaGroup.position.y = Math.sin(this.time * 1.4) * 0.06;

    if (this.currentGodModel) {
      if (this.popTimer > 0) {
        this.popTimer = Math.max(0, this.popTimer - dt);
        const t = 1 - this.popTimer / 0.28;
        const bounceScale = 1.42 * (0.82 + 0.20 * Math.sin(t * Math.PI * 0.72) + 0.18 * t);
        this.currentGodModel.root.scale.setScalar(Math.min(1.52, bounceScale));
      } else {
        this.currentGodModel.root.scale.setScalar(1.42);
      }

      // Gentle breathing idle + subtle sway around the 3/4 hero pose (or user's dragged angle)
      this.currentGodModel.root.rotation.y = this.userYawOffset + Math.sin(this.time * 0.85) * 0.14;
      this.currentGodModel.bodyGroup.position.y = Math.sin(this.time * 3.1) * 0.045;
    }
  }
}
