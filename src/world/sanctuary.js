// 3D Sanctuary / Title Screen: Floating Mythic Olympus Acropolis Diorama
// Combines the Greek/Olympus temple theme (fluted marble & gold columns, broken ruin pillar,
// sacred temple fire braziers, laurel urns, floating celestial crystals, puffy clouds)
// with the crisp flat-shaded low-poly + thick dark-navy outline art style.
// Columns strictly frame a back amphitheater arc so the selected God is NEVER obstructed.

import * as THREE from 'three';
import {
  createGodModel,
  createWeaponMesh,
  createOlympusColumnMesh,
  createBrokenColumnMesh,
  createTempleBrazierMesh,
  createLaurelUrnMesh,
  createCloudClusterMesh,
  createCrystalClusterMesh,
  createToonMat,
  createVertexToonMat,
  addOutline,
  INK_HEX,
} from '../entities/models.js';
import { PRIM, mergeParts, isSharedResource } from '../core/geometry.js';
import { GODS_DATA } from '../data/gods.js';
import { getStarterWeapon } from '../data/weapons.js';
import { animateGodHaloAndExtras } from '../entities/skinModels.js';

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
    this.braziers = [];
    this.floatingCrystals = [];
    this.clouds = [];

    this.group.add(this.dioramaGroup);
    this._buildOlympusDiorama();
  }

  _buildOlympusDiorama() {
    // 1) Floating Chamfered Marble & Gold Olympus Terrace Platform
    const shape = new THREE.Shape();
    const rx = 4.25;
    const rz = 3.05;
    const ch = 1.05;
    shape.moveTo(-rx + ch, -rz);
    shape.lineTo(rx - ch, -rz);
    shape.lineTo(rx, -rz + ch);
    shape.lineTo(rx, rz - ch);
    shape.lineTo(rx - ch, rz);
    shape.lineTo(-rx + ch, rz);
    shape.lineTo(-rx, rz - ch);
    shape.lineTo(-rx, -rz + ch);
    shape.closePath();

    // Sunlit ivory-cream marble upper deck
    const topGeo = new THREE.ExtrudeGeometry(shape, {
      depth: 0.34,
      bevelEnabled: true,
      bevelThickness: 0.08,
      bevelSize: 0.08,
      bevelSegments: 1,
    });
    topGeo.rotateX(Math.PI / 2);
    const marbleDeck = addOutline(new THREE.Mesh(topGeo, createToonMat(0xf1e6cc)), 0.085, INK_HEX);
    marbleDeck.position.y = 0.0;
    marbleDeck.receiveShadow = true;
    this.dioramaGroup.add(marbleDeck);

    // Warm sunlit golden-sand temple courtyard inlay (high contrast against bright ivory marble columns & braziers!)
    const inlayGeo = new THREE.ShapeGeometry(shape);
    inlayGeo.rotateX(-Math.PI / 2);
    inlayGeo.scale(0.86, 1.0, 0.84);
    const inlay = new THREE.Mesh(inlayGeo, createToonMat(0xe5bd72));
    inlay.position.y = 0.086;
    inlay.receiveShadow = true;
    this.dioramaGroup.add(inlay);

    // Golden-ochre sculpted stone cornice & floating Olympus cliff underside
    const corniceGeo = new THREE.ExtrudeGeometry(shape, {
      depth: 0.24,
      bevelEnabled: false,
    });
    corniceGeo.rotateX(Math.PI / 2);
    corniceGeo.scale(0.985, 1.0, 0.98);
    const cornice = addOutline(new THREE.Mesh(corniceGeo, createToonMat(0xe6b95c)), 0.082, INK_HEX);
    cornice.position.y = -0.34;
    this.dioramaGroup.add(cornice);

    const cliffGeo = new THREE.ExtrudeGeometry(shape, {
      depth: 0.92,
      bevelEnabled: true,
      bevelThickness: 0.12,
      bevelSize: 0.06,
      bevelSegments: 1,
    });
    cliffGeo.rotateX(Math.PI / 2);
    cliffGeo.scale(0.94, 1.0, 0.93);
    const cliffBase = addOutline(new THREE.Mesh(cliffGeo, createToonMat(0x9e7d62)), 0.088, INK_HEX);
    cliffBase.position.y = -0.58;
    this.dioramaGroup.add(cliffBase);

    const bellyGeo = new THREE.ExtrudeGeometry(shape, {
      depth: 0.56,
      bevelEnabled: false,
    });
    bellyGeo.rotateX(Math.PI / 2);
    bellyGeo.scale(0.78, 1.0, 0.76);
    const belly = addOutline(new THREE.Mesh(bellyGeo, createToonMat(0x6d5648)), 0.08, INK_HEX);
    belly.position.y = -1.50;
    this.dioramaGroup.add(belly);

    // 2) Raised Stepped Bright Ivory Marble & Gold Pedestal Altar
    const pedStep = addOutline(
      new THREE.Mesh(new THREE.CylinderGeometry(1.56, 1.66, 0.16, 14), createToonMat(0xf5efe0)),
      0.058,
      INK_HEX
    );
    pedStep.position.set(0.0, 0.17, 0.28);
    pedStep.receiveShadow = true;
    this.dioramaGroup.add(pedStep);

    const pedGoldRim = addOutline(
      new THREE.Mesh(new THREE.CylinderGeometry(1.36, 1.44, 0.14, 14), createToonMat(0xf2c14e)),
      0.054,
      INK_HEX
    );
    pedGoldRim.position.set(0.0, 0.29, 0.28);
    pedGoldRim.receiveShadow = true;
    this.dioramaGroup.add(pedGoldRim);

    const pedCap = new THREE.Mesh(
      new THREE.CylinderGeometry(1.22, 1.26, 0.05, 14),
      createToonMat(0xfaf5e8)
    );
    pedCap.position.set(0.0, 0.37, 0.28);
    pedCap.receiveShadow = true;
    this.dioramaGroup.add(pedCap);

    // 3) Heroic Olympus Fluted Columns in a BACK Amphitheater Arc (clean headroom beneath top UI!)
    const colBackLeftOuter = createOlympusColumnMesh(3.05);
    colBackLeftOuter.position.set(-3.05, 0.095, -1.10);
    this.dioramaGroup.add(colBackLeftOuter);

    const colBackLeftInner = createOlympusColumnMesh(3.05);
    colBackLeftInner.position.set(-1.75, 0.095, -2.02);
    this.dioramaGroup.add(colBackLeftInner);

    // Marble & gold Greek temple architrave lintel spanning the two back-left columns!
    const lintelParts = [
      { g: PRIM.box(), c: 0xf2e9d2, p: [0, 0, 0], s: [2.48, 0.34, 0.90] },
      { g: PRIM.box(), c: 0xf2c14e, p: [0, 0.21, 0], s: [2.60, 0.13, 1.00] },
    ];
    const lintel = new THREE.Mesh(mergeParts(lintelParts), createVertexToonMat());
    lintel.position.set(-2.40, 3.28, -1.56);
    lintel.rotation.y = Math.atan2(-2.02 - -1.10, -1.75 - -3.05) * -1;
    lintel.castShadow = true;
    addOutline(lintel, 0.052, INK_HEX);
    this.dioramaGroup.add(lintel);

    // Tall back-right column
    const colBackRight = createOlympusColumnMesh(3.18);
    colBackRight.position.set(2.05, 0.095, -1.92);
    this.dioramaGroup.add(colBackRight);

    // Fractured ruin column stump on right flank (classic mythic Acropolis silhouette!)
    const brokenCol = createBrokenColumnMesh(1.48);
    brokenCol.position.set(3.02, 0.095, -0.58);
    brokenCol.rotation.y = -0.35;
    this.dioramaGroup.add(brokenCol);

    // 4) Sacred Olympus Temple Braziers, Laurel Urns & Celestial Crystals
    const brazierL = createTempleBrazierMesh(0.86);
    brazierL.position.set(-2.48, 0.095, 0.65);
    this.dioramaGroup.add(brazierL);
    this.braziers.push({ flame: brazierL.userData.flame, phase: 0.0 });

    const brazierR = createTempleBrazierMesh(0.74);
    brazierR.position.set(2.68, 0.095, 0.72);
    this.dioramaGroup.add(brazierR);
    this.braziers.push({ flame: brazierR.userData.flame, phase: 2.1 });

    // Lush Olympus marble & gold laurel urn framing right-midground
    const urnR = createLaurelUrnMesh(0.82);
    urnR.position.set(2.22, 0.095, -0.45);
    urnR.rotation.y = -0.4;
    this.dioramaGroup.add(urnR);

    // Foreground celestial mint crystals tucked near the marble edge
    const crystalL = createCrystalClusterMesh(0.62);
    crystalL.position.set(-1.82, 0.095, 1.72);
    crystalL.rotation.y = 0.5;
    this.dioramaGroup.add(crystalL);

    const crystalR = createCrystalClusterMesh(0.78);
    crystalR.position.set(1.96, 0.095, 1.56);
    crystalR.rotation.y = -0.6;
    this.dioramaGroup.add(crystalR);

    // Floating celestial diamond crystals flanking the temple columns cleanly outside the God's crown
    const floatSpecs = [
      { x: -1.25, y: 2.55, z: -2.15, sc: 0.36, phase: 0.4 },
      { x: 1.48, y: 2.62, z: -2.02, sc: 0.38, phase: 2.2 },
    ];
    for (const fs of floatSpecs) {
      const fMat = createToonMat(0x63e6be, 0x35c49e, 0.32);
      const gem = addOutline(new THREE.Mesh(new THREE.OctahedronGeometry(fs.sc, 0), fMat), 0.042, INK_HEX);
      gem.position.set(fs.x, fs.y, fs.z);
      this.dioramaGroup.add(gem);
      this.floatingCrystals.push({ mesh: gem, baseY: fs.y, phase: fs.phase });
    }

    // Scattered tiny ivory-marble temple stones sitting cleanly atop the marble deck
    const rubbleSpots = [
      [-1.50, 1.12, 0.20, 0.3], [-1.12, 1.54, 0.16, 1.2], [-0.55, 2.02, 0.18, 0.8],
      [1.38, 1.48, 0.18, 0.6], [2.46, -0.02, 0.22, 1.8], [2.78, 0.14, 0.16, 2.3],
      [-2.15, -0.35, 0.18, 0.9], [0.95, 1.92, 0.15, 1.4],
    ];
    const rubbleParts = rubbleSpots.map(([px, pz, sc, rot]) => ({
      g: PRIM.dodeca(),
      c: 0xba854d,
      p: [px, 0.145, pz],
      r: [0.18, rot, 0.14],
      s: [sc * 1.3, sc * 0.65, sc],
    }));
    const rubble = new THREE.Mesh(mergeParts(rubbleParts), createVertexToonMat());
    rubble.receiveShadow = true;
    addOutline(rubble, 0.024, INK_HEX);
    this.dioramaGroup.add(rubble);

    // 5) Chunky Faceted Low-Poly Olympus Clouds gently drifting around the island flanks!
    const cloudSpecs = [
      { x: -4.15, y: -0.95, z: 0.85, sc: 1.05, rot: 0.25, phase: 0.0 },
      { x: 4.35, y: -0.82, z: -0.45, sc: 1.15, rot: -0.35, phase: 1.7 },
      { x: 3.15, y: -1.35, z: 2.35, sc: 0.82, rot: 0.18, phase: 3.1 },
      { x: -2.85, y: 0.85, z: -3.25, sc: 0.92, rot: -0.15, phase: 4.4 },
    ];
    for (const cs of cloudSpecs) {
      const cloud = createCloudClusterMesh(cs.sc);
      cloud.position.set(cs.x, cs.y, cs.z);
      cloud.rotation.y = cs.rot;
      this.dioramaGroup.add(cloud);
      this.clouds.push({ mesh: cloud, baseY: cs.y, baseX: cs.x, phase: cs.phase });
    }

    // Warm golden Olympus showcase light
    this.heroLight = new THREE.PointLight(0xffe9b8, 1.35, 15);
    this.heroLight.position.set(-1.4, 4.6, 3.9);
    this.dioramaGroup.add(this.heroLight);

    // Slight dynamic 3/4 island orientation
    this.dioramaGroup.rotation.y = -0.13;

    // God stands proudly centered on the raised marble & gold altar disc
    this.showcaseGroup.position.set(0.0, 0.385, 0.28);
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

  setGod(godId, weaponUpgraded = false, ascended = false, godLevel = 1, skinId = null, weaponSkinId = null) {
    this._disposeShowcase();

    this.currentGodId = godId;
    const godData = GODS_DATA[godId] || GODS_DATA.kronar;

    // Gentle warm showcase light (slightly more radiant gold when Ascended!)
    this.heroLight.color
      .setHex(ascended ? 0xfff0c2 : 0xfff3db)
      .lerp(new THREE.Color(godData.auraHex), ascended ? 0.24 : 0.16);
    this.heroLight.intensity = ascended ? 1.55 : 1.35;

    this.currentGodModel = createGodModel(godId, ascended, skinId);
    if (this.currentGodModel.runeOrbGroup2) {
      this.currentGodModel.runeOrbGroup2.visible = godLevel >= 4 || Boolean(weaponUpgraded) || Boolean(ascended);
    }
    const weapon = getStarterWeapon(godId, weaponUpgraded);
    const wMesh = createWeaponMesh(weapon.id, weapon.color, weapon.type, weapon.rarity, weaponSkinId);
    if (godId === 'nyxario' && (weaponSkinId === 'wskin_nyxario_eclipse' || skinId === 'nyxario_eclipse')) {
      wMesh.rotation.set(0.16, 0.36, 0.08);
    }
    this.currentGodModel.weaponPivot.add(wMesh);
    if (
      godId === 'nyxario' &&
      this.currentGodModel.offhandWeaponPivot &&
      (weaponSkinId === 'wskin_nyxario_eclipse' || (skinId === 'nyxario_eclipse' && ascended))
    ) {
      const offMesh = createWeaponMesh(weapon.id, weapon.color, weapon.type, weapon.rarity, weaponSkinId);
      offMesh.rotation.set(0.16, -0.36, -0.08);
      this.currentGodModel.offhandWeaponPivot.add(offMesh);
      this.currentGodModel.offhandWeaponPivot.visible = true;
    }

    // Hide gameplay ground rings on the marble altar pedestal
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

    // Gentle floating breath of the entire Olympus island
    this.dioramaGroup.position.y = Math.sin(this.time * 1.25) * 0.06;

    // Sacred brazier flames flicker playfully
    for (const br of this.braziers) {
      if (!br.flame) continue;
      const flicker = 1.0 + Math.sin(this.time * 7.5 + br.phase) * 0.09;
      br.flame.scale.set(1.0, flicker, 1.0);
      br.flame.rotation.y += dt * 1.4;
    }

    // Floating celestial crystals bob & rotate beside columns
    for (const fc of this.floatingCrystals) {
      fc.mesh.position.y = fc.baseY + Math.sin(this.time * 2.1 + fc.phase) * 0.18;
      fc.mesh.rotation.y += dt * 1.3;
    }

    // Low-poly clouds drift smoothly around the floating island
    for (const cl of this.clouds) {
      cl.mesh.position.y = cl.baseY + Math.sin(this.time * 0.9 + cl.phase) * 0.12;
      cl.mesh.position.x = cl.baseX + Math.cos(this.time * 0.45 + cl.phase) * 0.14;
    }

    if (this.currentGodModel) {
      if (this.popTimer > 0) {
        this.popTimer = Math.max(0, this.popTimer - dt);
        const t = 1 - this.popTimer / 0.28;
        const bounceScale = 1.42 * (0.82 + 0.20 * Math.sin(t * Math.PI * 0.72) + 0.18 * t);
        this.currentGodModel.root.scale.setScalar(Math.min(1.52, bounceScale));
      } else {
        this.currentGodModel.root.scale.setScalar(1.42);
      }

      this.currentGodModel.root.rotation.y = this.userYawOffset + Math.sin(this.time * 0.85) * 0.14;
      this.currentGodModel.bodyGroup.position.y = Math.sin(this.time * 3.1) * 0.045;
      animateGodHaloAndExtras(this.currentGodModel, dt, this.time);
      if (this.currentGodModel.runeOrbGroup) {
        const ro = this.currentGodModel.runeOrbGroup;
        ro.rotation.y += dt * 2.8;
        if (ro.userData.ring) ro.userData.ring.rotation.z += dt * 3.6;
        ro.position.y = (ro.userData.baseY ?? 1.48) + Math.sin(this.time * 4.2) * 0.08;
      }
      if (this.currentGodModel.runeOrbGroup2 && this.currentGodModel.runeOrbGroup2.visible) {
        const ro2 = this.currentGodModel.runeOrbGroup2;
        ro2.rotation.y -= dt * 2.8;
        if (ro2.userData.ring) ro2.userData.ring.rotation.z -= dt * 3.6;
        ro2.position.y = (ro2.userData.baseY ?? 1.48) + Math.sin(this.time * 4.2 + Math.PI * 0.85) * 0.08;
      }
    }
  }
}
