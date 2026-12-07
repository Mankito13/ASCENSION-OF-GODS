// Offscreen 3D Weapon Thumbnail Renderer for the Weapon Codex ("Códice de Armas").
// Reuses the main Three.js WebGLRenderer via a lightweight WebGLRenderTarget (0 extra WebGL contexts),
// auto-fits every weapon's exact 3D mesh into a horizontal profile frame & caches transparent PNG data-URLs.
// Locked weapons render the exact same crisp PNG with CSS `filter: brightness(0)` for authentic pure-black silhouettes!

import * as THREE from 'three';
import { createWeaponMesh } from '../entities/models.js';

export class WeaponThumbnailCache {
  constructor(renderer) {
    this.renderer = renderer;
    this.cache = new Map(); // weaponId -> dataURL
    this.width = 176;
    this.height = 112;

    this.target = new THREE.WebGLRenderTarget(this.width, this.height, {
      format: THREE.RGBAFormat,
      type: THREE.UnsignedByteType,
      depthBuffer: true,
      stencilBuffer: false,
    });

    this.scene = new THREE.Scene();
    const amb = new THREE.AmbientLight(0xfff4df, 1.45);
    const hemi = new THREE.HemisphereLight(0xfff7e6, 0x3b4d63, 0.95);
    const key = new THREE.DirectionalLight(0xfff1d6, 1.85);
    key.position.set(-4.5, 6.2, 5.2);
    const rim = new THREE.DirectionalLight(0x7ef5ff, 0.72);
    rim.position.set(4.0, 2.5, -4.5);
    this.scene.add(amb, hemi, key, rim);

    const aspect = this.width / this.height;
    this.camera = new THREE.OrthographicCamera(-aspect, aspect, 1, -1, 0.1, 30);
    // Side-3/4 camera from -X: weapons face +Z, so looking from -X frames barrels & blades cleanly Left -> Right!
    this.camera.position.set(-6.0, 1.55, 1.65);
    this.camera.lookAt(0, 0, 0);

    this.pixelBuf = new Uint8Array(this.width * this.height * 4);
    this.canvas = document.createElement('canvas');
    this.canvas.width = this.width;
    this.canvas.height = this.height;
    this.ctx = this.canvas.getContext('2d');
    this.imgData = this.ctx.createImageData(this.width, this.height);
  }

  get(weapon) {
    if (!weapon || !weapon.id) return '';
    if (this.cache.has(weapon.id)) return this.cache.get(weapon.id);
    const url = this._renderWeapon(weapon);
    this.cache.set(weapon.id, url);
    return url;
  }

  _renderWeapon(weapon) {
    const r = this.renderer;
    if (!r) return '';

    const pivot = new THREE.Group();
    const mesh = createWeaponMesh(weapon.id, weapon.color || 0xf5c85b, weapon.type, weapon.rarity);
    // Subtle heroic tilt so blades, barrels & staffs read with rich 3D depth
    mesh.rotation.set(-0.08, 0.0, 0.14);
    pivot.add(mesh);
    pivot.updateMatrixWorld(true);

    // Auto-center & auto-fit weapon bounds into the Orthographic frame
    const box = new THREE.Box3().setFromObject(pivot);
    const size = new THREE.Vector3();
    const center = new THREE.Vector3();
    box.getSize(size);
    box.getCenter(center);

    mesh.position.sub(center);

    // Project bounding extents onto camera's horizontal (mostly Z/X) & vertical (mostly Y) viewport
    const horizSpan = Math.max(0.35, Math.hypot(size.z * 0.96, size.x * 0.35));
    const vertSpan = Math.max(0.35, Math.hypot(size.y * 0.96, size.x * 0.28));
    const aspect = this.width / this.height;
    const fitH = (aspect * 1.64) / horizSpan;
    const fitV = 1.62 / vertSpan;
    const sc = Math.min(fitH, fitV);
    pivot.scale.setScalar(sc);

    this.scene.add(pivot);

    // Save renderer state, render cleanly to offscreen RGBA render target with transparent clear
    const prevTarget = r.getRenderTarget();
    const prevClearColor = new THREE.Color();
    r.getClearColor(prevClearColor);
    const prevClearAlpha = r.getClearAlpha();
    const prevAutoClear = r.autoClear;

    r.setRenderTarget(this.target);
    r.autoClear = true;
    r.setClearColor(0x000000, 0);
    r.clear(true, true, false);
    r.render(this.scene, this.camera);
    r.readRenderTargetPixels(this.target, 0, 0, this.width, this.height, this.pixelBuf);

    // Restore renderer state immediately
    r.setRenderTarget(prevTarget);
    r.setClearColor(prevClearColor, prevClearAlpha);
    r.autoClear = prevAutoClear;

    this.scene.remove(pivot);
    pivot.traverse((ch) => {
      if (ch.isMesh && ch.material && !Array.isArray(ch.material)) {
        if (!ch.userData?.isOutline && !ch.material.userData?.shared) {
          ch.material.dispose?.();
        }
      }
    });

    // Flip Y from WebGL bottom-up origin into 2D Canvas top-down ImageData
    const dst = this.imgData.data;
    const rowBytes = this.width * 4;
    for (let y = 0; y < this.height; y++) {
      const srcRow = (this.height - 1 - y) * rowBytes;
      const dstRow = y * rowBytes;
      dst.set(this.pixelBuf.subarray(srcRow, srcRow + rowBytes), dstRow);
    }
    this.ctx.putImageData(this.imgData, 0, 0);
    return this.canvas.toDataURL('image/png');
  }
}
