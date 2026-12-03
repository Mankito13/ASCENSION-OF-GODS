// 3D Sanctuary / Hub Lobby Scene showcasing the selected God on a celestial pedestal

import * as THREE from 'three';
import { createGodModel, createWeaponMesh, createToonMat, addOutline } from '../entities/models.js';
import { getStarterWeapon } from '../data/weapons.js';
import { getRuneRingTexture, getFloorTexture } from '../core/textures.js';

export class SanctuaryScene {
  constructor() {
    this.group = new THREE.Group();
    this.showcaseGroup = new THREE.Group();
    this.currentGodModel = null;
    this.currentGodId = null;
    this.time = 0;

    this._buildEnvironment();
  }

  _buildEnvironment() {
    // Marble sanctuary floor
    const floorTex = getFloorTexture('sanctuary', '#2b3252', '#232946', '#181c33');
    floorTex.repeat.set(8, 8);
    const floor = new THREE.Mesh(
      new THREE.CircleGeometry(14, 36),
      new THREE.MeshToonMaterial({ map: floorTex })
    );
    floor.rotation.x = -Math.PI / 2;
    floor.receiveShadow = true;
    this.group.add(floor);

    // Central raised pedestal
    const pedMat = createToonMat(0xd9ccb0);
    const goldMat = createToonMat(0xffd15c, 0xffae2b, 0.25);

    const pedBase = addOutline(new THREE.Mesh(new THREE.CylinderGeometry(2.5, 2.9, 0.55, 16), pedMat));
    pedBase.position.y = 0.27;
    pedBase.receiveShadow = true;
    const pedRim = new THREE.Mesh(new THREE.TorusGeometry(2.55, 0.08, 8, 32), goldMat);
    pedRim.rotation.x = Math.PI / 2;
    pedRim.position.y = 0.55;
    this.group.add(pedBase, pedRim);

    // Glowing rune ring on pedestal
    const rune = new THREE.Mesh(
      new THREE.PlaneGeometry(5.8, 5.8),
      new THREE.MeshBasicMaterial({
        map: getRuneRingTexture('#ffd15c'),
        transparent: true,
        opacity: 0.65,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      })
    );
    rune.rotation.x = -Math.PI / 2;
    rune.position.y = 0.57;
    this.runeRing = rune;
    this.group.add(rune);

    // Mythic columns surrounding the dais
    const colMat = createToonMat(0xc9bda3);
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2 + Math.PI / 6;
      const dist = 7.4;
      const col = addOutline(new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.52, 5.2, 10), colMat));
      col.position.set(Math.cos(a) * dist, 2.6, Math.sin(a) * dist);
      const cap = addOutline(new THREE.Mesh(new THREE.BoxGeometry(1.25, 0.35, 1.25), goldMat));
      cap.position.set(Math.cos(a) * dist, 5.25, Math.sin(a) * dist);
      this.group.add(col, cap);
    }

    // Floating energy crystals in background
    this.crystals = [];
    const cryMat = createToonMat(0x4ae3ff, 0x4ae3ff, 0.45);
    for (let i = 0; i < 5; i++) {
      const a = (i / 5) * Math.PI * 2;
      const cry = addOutline(new THREE.Mesh(new THREE.OctahedronGeometry(0.42, 0), cryMat));
      cry.position.set(Math.cos(a) * 5.2, 2.6 + (i % 2) * 0.6, Math.sin(a) * 5.2);
      this.crystals.push({ mesh: cry, baseY: cry.position.y, phase: i * 1.3 });
      this.group.add(cry);
    }

    this.showcaseGroup.position.set(0, 0.55, 0);
    this.group.add(this.showcaseGroup);
  }

  setGod(godId, weaponUpgraded = false) {
    while (this.showcaseGroup.children.length > 0) {
      this.showcaseGroup.remove(this.showcaseGroup.children[0]);
    }
    this.currentGodId = godId;
    this.currentGodModel = createGodModel(godId);
    const weapon = getStarterWeapon(godId, weaponUpgraded);
    const wMesh = createWeaponMesh(weapon.id, weapon.color);
    this.currentGodModel.weaponPivot.add(wMesh);
    this.currentGodModel.root.scale.setScalar(1.38);
    this.showcaseGroup.add(this.currentGodModel.root);
  }

  update(dt) {
    this.time += dt;
    this.runeRing.rotation.z += dt * 0.35;

    for (const c of this.crystals) {
      c.mesh.position.y = c.baseY + Math.sin(this.time * 2.1 + c.phase) * 0.28;
      c.mesh.rotation.y += dt * 1.1;
    }

    if (this.currentGodModel) {
      this.currentGodModel.root.rotation.y = Math.sin(this.time * 0.7) * 0.45;
      this.currentGodModel.bodyGroup.position.y = Math.sin(this.time * 3.0) * 0.06;
      this.currentGodModel.auraRing.rotation.z -= dt * 0.85;
    }
  }
}
