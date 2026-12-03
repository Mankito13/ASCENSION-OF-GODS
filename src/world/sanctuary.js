// 3D Sanctuary / Hub Lobby Scene showcasing the selected God on a celestial pedestal
// Pillars are arranged in a back amphitheater arc so the camera NEVER gets blocked.

import * as THREE from 'three';
import { createGodModel, createWeaponMesh, createToonMat, addOutline } from '../entities/models.js';
import { GODS_DATA } from '../data/gods.js';
import { getStarterWeapon } from '../data/weapons.js';
import { getRuneRingTexture, getFloorTexture } from '../core/textures.js';

export class SanctuaryScene {
  constructor() {
    this.group = new THREE.Group();
    this.showcaseGroup = new THREE.Group();
    this.currentGodModel = null;
    this.currentGodId = null;
    this.time = 0;
    this.popTimer = 0;
    this.userYawOffset = 0;

    this._buildEnvironment();
  }

  _buildEnvironment() {
    // Marble sanctuary floor
    const floorTex = getFloorTexture('sanctuary', '#2b3252', '#232946', '#181c33');
    floorTex.repeat.set(8, 8);
    const floor = new THREE.Mesh(
      new THREE.CircleGeometry(15, 40),
      new THREE.MeshToonMaterial({ map: floorTex })
    );
    floor.rotation.x = -Math.PI / 2;
    floor.receiveShadow = true;
    this.group.add(floor);

    // Central raised pedestal
    const pedMat = createToonMat(0xd9ccb0);
    const goldMat = createToonMat(0xffd15c, 0xffae2b, 0.25);

    const pedBase = addOutline(new THREE.Mesh(new THREE.CylinderGeometry(2.35, 2.8, 0.55, 20), pedMat));
    pedBase.position.y = 0.27;
    pedBase.receiveShadow = true;
    this.pedRim = new THREE.Mesh(new THREE.TorusGeometry(2.4, 0.09, 8, 36), goldMat.clone());
    this.pedRim.rotation.x = Math.PI / 2;
    this.pedRim.position.y = 0.56;
    this.group.add(pedBase, this.pedRim);

    // Glowing rune ring on pedestal
    const rune = new THREE.Mesh(
      new THREE.PlaneGeometry(5.6, 5.6),
      new THREE.MeshBasicMaterial({
        map: getRuneRingTexture('#ffd15c'),
        transparent: true,
        opacity: 0.72,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      })
    );
    rune.rotation.x = -Math.PI / 2;
    rune.position.y = 0.58;
    this.runeRing = rune;
    this.group.add(rune);

    // Heroic back amphitheater columns (strictly behind/flanking the pedestal, never in front of camera)
    const colMat = createToonMat(0xc9bda3);
    const backAngles = [-2.55, -2.05, -1.57, -1.09, -0.59];
    for (const a of backAngles) {
      const dist = 7.6;
      const cx = Math.cos(a) * dist;
      const cz = Math.sin(a) * dist;
      const col = addOutline(new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.5, 5.4, 10), colMat));
      col.position.set(cx, 2.7, cz);
      const cap = addOutline(new THREE.Mesh(new THREE.BoxGeometry(1.2, 0.35, 1.2), goldMat));
      cap.position.set(cx, 5.45, cz);
      this.group.add(col, cap);
    }

    // Floating energy crystals framing the background
    this.crystals = [];
    const cryMat = createToonMat(0x4ae3ff, 0x4ae3ff, 0.48);
    const crystalAngles = [-2.3, -1.8, -1.34, -0.84];
    crystalAngles.forEach((a, i) => {
      const cry = addOutline(new THREE.Mesh(new THREE.OctahedronGeometry(0.38, 0), cryMat));
      cry.position.set(Math.cos(a) * 5.2, 2.5 + (i % 2) * 0.65, Math.sin(a) * 5.2);
      this.crystals.push({ mesh: cry, baseY: cry.position.y, phase: i * 1.4 });
      this.group.add(cry);
    });

    // Dedicated warm rim/showcase light on pedestal so God silhouettes pop crisply
    this.heroLight = new THREE.PointLight(0xffd15c, 2.2, 12);
    this.heroLight.position.set(0, 4.2, 3.2);
    this.group.add(this.heroLight);

    this.showcaseGroup.position.set(0, 0.56, 0);
    this.group.add(this.showcaseGroup);
  }

  _disposeShowcase() {
    const geos = new Set();
    const mats = new Set();
    while (this.showcaseGroup.children.length > 0) {
      const child = this.showcaseGroup.children[0];
      this.showcaseGroup.remove(child);
      child.traverse((obj) => {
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

  setGod(godId, weaponUpgraded = false) {
    this._disposeShowcase();

    this.currentGodId = godId;
    const godData = GODS_DATA[godId] || GODS_DATA.kronar;

    // Tint pedestal rim & spotlight to match the chosen God
    this.pedRim.material.color.setHex(godData.auraHex);
    this.pedRim.material.emissive.setHex(godData.auraHex);
    this.heroLight.color.setHex(godData.auraHex);

    this.currentGodModel = createGodModel(godId);
    const weapon = getStarterWeapon(godId, weaponUpgraded);
    const wMesh = createWeaponMesh(weapon.id, weapon.color);
    this.currentGodModel.weaponPivot.add(wMesh);
    this.currentGodModel.root.scale.setScalar(1.48);
    this.currentGodModel.root.visible = true;
    this.showcaseGroup.add(this.currentGodModel.root);

    this.popTimer = 0.28;
    this.userYawOffset = 0;
  }

  addDragRotation(deltaX) {
    this.userYawOffset += deltaX * 0.01;
  }

  update(dt) {
    this.time += dt;
    this.runeRing.rotation.z += dt * 0.35;

    for (const c of this.crystals) {
      c.mesh.position.y = c.baseY + Math.sin(this.time * 2.1 + c.phase) * 0.28;
      c.mesh.rotation.y += dt * 1.1;
    }

    if (this.currentGodModel) {
      if (this.popTimer > 0) {
        this.popTimer = Math.max(0, this.popTimer - dt);
        const t = 1 - this.popTimer / 0.28;
        const bounceScale = 1.48 * (0.82 + 0.18 * Math.sin(t * Math.PI * 0.7) + 0.18 * t);
        this.currentGodModel.root.scale.setScalar(Math.min(1.56, bounceScale));
      } else {
        this.currentGodModel.root.scale.setScalar(1.48);
      }

      this.currentGodModel.root.rotation.y = this.userYawOffset + Math.sin(this.time * 0.75) * 0.42;
      this.currentGodModel.bodyGroup.position.y = Math.sin(this.time * 3.0) * 0.06;
      this.currentGodModel.auraRing.rotation.z -= dt * 0.85;
    }
  }
}
