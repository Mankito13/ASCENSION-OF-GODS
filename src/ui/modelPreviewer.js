// Cached Offscreen 3D Portrait Renderer & Interactive 3D Turntable Viewer
// Renders real 3D God & Skin models (Base + Ascended) and Weapon Skins onto crisp cached dataURLs
// for the Store, Battle Pass Showcase, God Stele Aspectos tab, and Weapon Codex — plus a live
// drag-to-rotate 3D preview modal (`#modal-3d-preview`) with zero persistent GPU overhead!

import * as THREE from 'three';
import { createGodModel, createWeaponMesh, createPetModel } from '../entities/models.js';
import { animateGodHaloAndExtras } from '../entities/skinModels.js';
import { animatePetSkinExtras } from '../entities/petSkinModels.js';
import { getStarterWeapon } from '../data/weapons.js';
import { getSkinById, getPetSkinById } from '../data/skins.js';
import { disposeObjectResources } from '../core/geometry.js';

const PORTRAIT_CACHE = new Map();
let _offscreenRenderer = null;
let _offscreenScene = null;
let _offscreenCam = null;
let _offscreenKeyLight = null;
let _offscreenRimLight = null;

function _ensureOffscreen() {
  if (_offscreenRenderer) {
    try {
      const gl = _offscreenRenderer.getContext?.();
      if (gl && !gl.isContextLost?.()) return true;
      _offscreenRenderer.dispose?.();
    } catch {
      // Recreate renderer cleanly below
    }
    _offscreenRenderer = null;
  }
  try {
    _offscreenRenderer = new THREE.WebGLRenderer({
      antialias: false,
      alpha: true,
      preserveDrawingBuffer: true,
      powerPreference: 'default',
    });
    _offscreenRenderer.setPixelRatio(1);
    _offscreenRenderer.setSize(220, 220, false);
    _offscreenRenderer.toneMapping = THREE.NeutralToneMapping;
    _offscreenRenderer.toneMappingExposure = 1.12;

    _offscreenScene = new THREE.Scene();
    _offscreenCam = new THREE.PerspectiveCamera(34, 1, 0.2, 40);

    const hemi = new THREE.HemisphereLight(0xfff6e8, 0x2b2442, 1.55);
    _offscreenScene.add(hemi);

    _offscreenKeyLight = new THREE.DirectionalLight(0xfff3da, 1.5);
    _offscreenKeyLight.position.set(4.5, 7.5, 6.2);
    _offscreenScene.add(_offscreenKeyLight);

    _offscreenRimLight = new THREE.DirectionalLight(0xb78cff, 0.9);
    _offscreenRimLight.position.set(-5.0, 4.2, -4.5);
    _offscreenScene.add(_offscreenRimLight);
    return true;
  } catch {
    return false;
  }
}

/**
 * Checks if a 3D God/Skin portrait is already cached in memory without blocking WebGL.
 */
export function peekGodPortraitUrl(godId, { ascended = false, skinId = null, weaponSkinId = null } = {}) {
  const key = `god:${godId}:${ascended ? 1 : 0}:${skinId || 'base'}:${weaponSkinId || 'base'}`;
  return PORTRAIT_CACHE.get(key) || '';
}

/**
 * Synchronously renders (once) and caches a crisp transparent 3D portrait PNG DataURL
 * of any God or Season Skin (Base or Ascended) holding their starter/skin weapon!
 */
export function getGodPortraitUrl(godId, { ascended = false, skinId = null, weaponSkinId = null } = {}) {
  const key = `god:${godId}:${ascended ? 1 : 0}:${skinId || 'base'}:${weaponSkinId || 'base'}`;
  if (PORTRAIT_CACHE.has(key)) return PORTRAIT_CACHE.get(key);
  if (!_ensureOffscreen()) return '';

  const holder = new THREE.Group();
  let model = null;
  try {
    model = createGodModel(godId, Boolean(ascended), skinId || null);
    if (model.shadowBlob) model.shadowBlob.visible = false;
    if (model.auraRing) model.auraRing.visible = false;

    const skinDef = skinId ? getSkinById(skinId) : null;
    const wDef = getStarterWeapon(godId, Boolean(ascended));
    const resolvedWSkin = weaponSkinId || (skinDef ? skinDef.weaponSkinId : null);
    if (wDef && model.weaponPivot) {
      const wMesh = createWeaponMesh(wDef.id, wDef.color, wDef.type, wDef.rarity, resolvedWSkin);
      if (godId === 'nyxario' && skinId === 'nyxario_eclipse') {
        wMesh.rotation.set(0.16, 0.38, 0.08);
      }
      model.weaponPivot.add(wMesh);
      if (godId === 'nyxario' && skinId === 'nyxario_eclipse' && ascended && model.offhandWeaponPivot) {
        const offMesh = createWeaponMesh(wDef.id, wDef.color, wDef.type, wDef.rarity, resolvedWSkin);
        offMesh.rotation.set(0.16, -0.38, -0.08);
        model.offhandWeaponPivot.add(offMesh);
        model.offhandWeaponPivot.visible = true;
      }
    }

    // Heroic 3/4 portrait pose
    model.root.rotation.y = -0.44;
    holder.add(model.root);
    _offscreenScene.add(holder);

    // Tune rim light tint to skin palette if present
    if (skinDef?.vfx?.primary) {
      _offscreenRimLight.color.setHex(skinDef.vfx.primary);
    } else {
      _offscreenRimLight.color.setHex(ascended ? 0xffe07d : 0x7ec8ff);
    }

    // Center camera nicely on hero silhouette (including crowns/halos/wings/floating blades)
    const isGrandAsc =
      ascended &&
      (skinId === 'aurelius_eclipse_astral' || skinId === 'aurelius_eclipse_imperial' || skinId === 'nyxario_eclipse');
    const camY = isGrandAsc ? 2.34 : ascended ? 2.15 : 1.95;
    const camZ = isGrandAsc ? 6.65 : ascended ? 5.65 : 5.15;
    _offscreenCam.position.set(0, camY, camZ);
    _offscreenCam.lookAt(0, isGrandAsc ? 1.38 : ascended ? 1.28 : 1.16, 0);

    _offscreenRenderer.setClearColor(0x000000, 0);
    _offscreenRenderer.clear();
    _offscreenRenderer.render(_offscreenScene, _offscreenCam);
    const dataUrl = _offscreenRenderer.domElement.toDataURL('image/png');
    PORTRAIT_CACHE.set(key, dataUrl);
    return dataUrl;
  } catch {
    return '';
  } finally {
    _offscreenScene.remove(holder);
    disposeObjectResources(holder);
  }
}

/**
 * Renders and caches a crisp 3D portrait PNG of a weapon (normal or Season weapon skin).
 */
export function getWeaponSkinPortraitUrl(weaponDef, weaponSkinId = null) {
  if (!weaponDef) return '';
  const key = `wpn:${weaponDef.id}:${weaponSkinId || 'base'}`;
  if (PORTRAIT_CACHE.has(key)) return PORTRAIT_CACHE.get(key);
  if (!_ensureOffscreen()) return '';

  const holder = new THREE.Group();
  try {
    const mesh = createWeaponMesh(weaponDef.id, weaponDef.color || 0xf5c85b, weaponDef.type, weaponDef.rarity, weaponSkinId || null);
    // Compute bounding box to frame weapon cleanly at 3/4 diagonal angle
    mesh.rotation.set(0.28, -Math.PI / 2 + 0.42, 0.25);
    holder.add(mesh);
    const box = new THREE.Box3().setFromObject(holder);
    const center = new THREE.Vector3();
    const size = new THREE.Vector3();
    box.getCenter(center);
    box.getSize(size);
    mesh.position.sub(center);
    const maxDim = Math.max(size.x, size.y, size.z, 0.8);
    const dist = maxDim * 1.22;

    _offscreenRimLight.color.setHex(weaponSkinId ? 0xf472b6 : 0xffe07d);
    _offscreenScene.add(holder);
    _offscreenCam.position.set(0, dist * 0.22, dist);
    _offscreenCam.lookAt(0, 0, 0);

    _offscreenRenderer.setClearColor(0x000000, 0);
    _offscreenRenderer.clear();
    _offscreenRenderer.render(_offscreenScene, _offscreenCam);
    const dataUrl = _offscreenRenderer.domElement.toDataURL('image/png');
    PORTRAIT_CACHE.set(key, dataUrl);
    return dataUrl;
  } catch {
    return '';
  } finally {
    _offscreenScene.remove(holder);
    disposeObjectResources(holder);
  }
}

/**
 * Checks if a 3D Pet/Pet-Skin portrait is already cached in memory without blocking WebGL.
 */
export function peekPetPortraitUrl(petId, { skinId = null, treeAwakened = true, resting = false } = {}) {
  const key = `pet:${petId}:${skinId || 'base'}:${treeAwakened ? 1 : 0}:${resting ? 1 : 0}`;
  return PORTRAIT_CACHE.get(key) || '';
}

/**
 * Synchronously renders (once) and caches a crisp transparent 3D portrait PNG DataURL
 * of any Companion Pet (Classic or Season Skin, Active or Resting Form).
 */
export function getPetPortraitUrl(petId, { skinId = null, treeAwakened = true, resting = false } = {}) {
  if (!petId) return '';
  const key = `pet:${petId}:${skinId || 'base'}:${treeAwakened ? 1 : 0}:${resting ? 1 : 0}`;
  if (PORTRAIT_CACHE.has(key)) return PORTRAIT_CACHE.get(key);
  if (!_ensureOffscreen()) return '';

  const holder = new THREE.Group();
  try {
    const model = createPetModel(petId, treeAwakened ? 5 : 1, Boolean(treeAwakened), skinId || null);
    if (model.shadow) model.shadow.visible = false;
    if (model.hpBg) model.hpBg.visible = false;
    model.activeGroup.visible = !resting;
    model.restGroup.visible = Boolean(resting);
    if (resting && model.restGroup?.userData?.restRing) {
      model.restGroup.userData.restRing.visible = false;
    }

    const skinDef = skinId ? getPetSkinById(skinId) : null;
    model.root.rotation.y = -0.44;
    holder.add(model.root);
    _offscreenScene.add(holder);

    _offscreenRimLight.color.setHex(skinDef?.vfx?.primaryHex || 0xf5c451);
    const camY = resting ? 1.15 : 1.38;
    const camZ = resting ? 2.65 : 3.25;
    _offscreenCam.position.set(0, camY, camZ);
    _offscreenCam.lookAt(0, resting ? 0.34 : 0.58, 0);

    _offscreenRenderer.setClearColor(0x000000, 0);
    _offscreenRenderer.clear();
    _offscreenRenderer.render(_offscreenScene, _offscreenCam);
    const dataUrl = _offscreenRenderer.domElement.toDataURL('image/png');
    PORTRAIT_CACHE.set(key, dataUrl);
    return dataUrl;
  } catch {
    return '';
  } finally {
    _offscreenScene.remove(holder);
    disposeObjectResources(holder);
  }
}

/**
 * Interactive 3D Turntable Viewer for the `#modal-3d-preview` modal.
 * Allows smooth pointer drag rotation, gentle idle animation (wings/halo/bob),
 * and instant toggling between God Forms (Base / Ascended), Separate Weapons (Base / Lv.5),
 * and Companion Pets (Active / Rest Form + Lv.5 Awakened Halo)!
 */
export class Model3DTurntableViewer {
  constructor(canvas) {
    this.canvas = canvas;
    this.renderer = null;
    this.scene = null;
    this.camera = null;
    this.model = null;
    this.weaponMesh = null;
    this.mode = 'god'; // 'god' | 'weapon' | 'pet'
    this.petResting = false;
    this.petId = null;
    this.holder = null;
    this.pedestal = null;
    this.rafId = null;
    this.active = false;
    this.time = 0;
    this.yaw = -0.38;
    this.dragging = false;
    this.lastPointerX = 0;
    this._bound = false;
  }

  _init() {
    if (this.renderer || !this.canvas) return;
    this.renderer = new THREE.WebGLRenderer({
      canvas: this.canvas,
      antialias: true,
      alpha: true,
      powerPreference: 'default',
    });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.75));
    this.renderer.toneMapping = THREE.NeutralToneMapping;
    this.renderer.toneMappingExposure = 1.1;

    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(34, 1, 0.2, 40);

    const hemi = new THREE.HemisphereLight(0xfff6e8, 0x261c40, 1.55);
    this.scene.add(hemi);
    const key = new THREE.DirectionalLight(0xfff2d6, 1.55);
    key.position.set(4.5, 8.0, 6.0);
    this.scene.add(key);
    this.rimLight = new THREE.DirectionalLight(0xd48cff, 1.0);
    this.rimLight.position.set(-5.0, 4.5, -4.5);
    this.scene.add(this.rimLight);

    // Elegant carved Olympus turntable disc under the previewed model
    const pedGeo = new THREE.CylinderGeometry(1.18, 1.32, 0.18, 16);
    const pedMat = new THREE.MeshToonMaterial({ color: 0x261e3d });
    const rimGeo = new THREE.TorusGeometry(1.20, 0.05, 6, 24);
    const rimMat = new THREE.MeshBasicMaterial({ color: 0xf5c451 });
    this.pedestal = new THREE.Group();
    const pedMesh = new THREE.Mesh(pedGeo, pedMat);
    pedMesh.position.y = -0.09;
    const rimMesh = new THREE.Mesh(rimGeo, rimMat);
    rimMesh.rotation.x = Math.PI / 2;
    rimMesh.position.y = 0.01;
    this.pedestal.add(pedMesh, rimMesh);
    this.scene.add(this.pedestal);

    this.holder = new THREE.Group();
    this.scene.add(this.holder);

    if (!this._bound) {
      this._bound = true;
      this.canvas.addEventListener('pointerdown', (e) => {
        this.dragging = true;
        this.lastPointerX = e.clientX;
        this.canvas.setPointerCapture?.(e.pointerId);
      });
      this.canvas.addEventListener('pointermove', (e) => {
        if (!this.dragging) return;
        const dx = e.clientX - this.lastPointerX;
        this.lastPointerX = e.clientX;
        this.yaw += dx * 0.013;
      });
      const stop = () => {
        this.dragging = false;
      };
      this.canvas.addEventListener('pointerup', stop);
      this.canvas.addEventListener('pointercancel', stop);
    }
  }

  _clearHolder() {
    while (this.holder.children.length > 0) {
      const ch = this.holder.children[0];
      this.holder.remove(ch);
      disposeObjectResources(ch);
    }
    this.model = null;
    this.weaponMesh = null;
  }

  _fitRenderer() {
    const rect = this.canvas.getBoundingClientRect();
    const w = Math.max(220, Math.round(rect.width || 320));
    const h = Math.max(220, Math.round(rect.height || 320));
    this.renderer.setSize(w, h, false);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
  }

  _startLoop() {
    this.active = true;
    this._lastTs = performance.now();
    if (!this.rafId) {
      this.rafId = requestAnimationFrame((ts) => this._tick(ts));
    }
  }

  showGod(godId, { ascended = false, skinId = null, weaponSkinId = null } = {}) {
    this._init();
    if (!this.renderer) return;
    this._clearHolder();
    this.mode = 'god';
    if (this.pedestal) {
      this.pedestal.visible = true;
      this.pedestal.scale.setScalar(1.0);
    }

    const skinDef = skinId ? getSkinById(skinId) : null;
    this.model = createGodModel(godId, Boolean(ascended), skinId || null);
    if (this.model.shadowBlob) this.model.shadowBlob.visible = false;
    if (this.model.auraRing) this.model.auraRing.visible = false;

    const wDef = getStarterWeapon(godId, Boolean(ascended));
    const resolvedWSkin = weaponSkinId || (skinDef ? skinDef.weaponSkinId : null);
    if (wDef && this.model.weaponPivot) {
      const wMesh = createWeaponMesh(wDef.id, wDef.color, wDef.type, wDef.rarity, resolvedWSkin);
      if (godId === 'nyxario' && skinId === 'nyxario_eclipse') {
        wMesh.rotation.set(0.16, 0.38, 0.08);
      }
      this.model.weaponPivot.add(wMesh);
      if (godId === 'nyxario' && skinId === 'nyxario_eclipse' && ascended && this.model.offhandWeaponPivot) {
        const offMesh = createWeaponMesh(wDef.id, wDef.color, wDef.type, wDef.rarity, resolvedWSkin);
        offMesh.rotation.set(0.16, -0.38, -0.08);
        this.model.offhandWeaponPivot.add(offMesh);
        this.model.offhandWeaponPivot.visible = true;
      }
    }
    this.holder.add(this.model.root);

    if (this.rimLight) {
      this.rimLight.color.setHex(skinDef?.vfx?.primary || (ascended ? 0xffe07d : 0x7ec8ff));
    }

    this._fitRenderer();
    const isGrandAsc =
      ascended &&
      (skinId === 'aurelius_eclipse_astral' || skinId === 'aurelius_eclipse_imperial' || skinId === 'nyxario_eclipse');
    this.camera.position.set(0, isGrandAsc ? 2.48 : ascended ? 2.25 : 2.02, isGrandAsc ? 7.45 : ascended ? 6.55 : 5.85);
    this.camera.lookAt(0, isGrandAsc ? 1.24 : ascended ? 1.06 : 0.96, 0);
    this._startLoop();
  }

  /**
   * Showcases a Weapon or Weapon Skin separately in 360° 3D!
   */
  showWeapon(weaponDef, { weaponSkinId = null, rimHex = null } = {}) {
    this._init();
    if (!this.renderer || !weaponDef) return;
    this._clearHolder();
    this.mode = 'weapon';
    if (this.pedestal) this.pedestal.visible = false;

    const mesh = createWeaponMesh(
      weaponDef.id,
      weaponDef.color || 0xf5c85b,
      weaponDef.type,
      weaponDef.rarity,
      weaponSkinId || null
    );
    const wrap = new THREE.Group();
    mesh.rotation.set(0.24, -Math.PI / 2 + 0.35, 0.22);
    wrap.add(mesh);
    const box = new THREE.Box3().setFromObject(wrap);
    const center = new THREE.Vector3();
    const size = new THREE.Vector3();
    box.getCenter(center);
    box.getSize(size);
    mesh.position.sub(center);
    this.weaponMesh = wrap;
    this.holder.add(wrap);

    if (this.rimLight) {
      this.rimLight.color.setHex(rimHex || (weaponSkinId ? 0xf5c451 : 0x7ec8ff));
    }

    this._fitRenderer();
    const maxDim = Math.max(size.x, size.y, size.z, 0.9);
    const dist = maxDim * 1.48;
    this.camera.position.set(0, dist * 0.24, dist);
    this.camera.lookAt(0, 0, 0);
    this._startLoop();
  }

  /**
   * Showcases a Companion Pet or Pet Skin in 360° 3D (supports Active Form, Rest Form & Lv.5 Awakened Halo!).
   */
  showPet(petId, { skinId = null, treeAwakened = true, resting = false } = {}) {
    this._init();
    if (!this.renderer || !petId) return;
    this._clearHolder();
    this.mode = 'pet';
    this.petId = petId;
    this.petResting = Boolean(resting);
    if (this.pedestal) {
      this.pedestal.visible = true;
      this.pedestal.scale.setScalar(0.84);
    }

    const skinDef = skinId ? getPetSkinById(skinId) : null;
    this.model = createPetModel(petId, treeAwakened ? 5 : 1, Boolean(treeAwakened), skinId || null);
    if (this.model.shadow) this.model.shadow.visible = false;
    if (this.model.hpBg) this.model.hpBg.visible = false;
    this.model.activeGroup.visible = !resting;
    this.model.restGroup.visible = Boolean(resting);
    this.model.root.scale.setScalar(1.22);
    this.holder.add(this.model.root);

    if (this.rimLight) {
      this.rimLight.color.setHex(skinDef?.vfx?.primaryHex || 0xf5c451);
    }

    this._fitRenderer();
    this.camera.position.set(0, resting ? 1.55 : 1.78, resting ? 3.85 : 4.35);
    this.camera.lookAt(0, resting ? 0.36 : 0.68, 0);
    this._startLoop();
  }

  _tick(ts) {
    if (!this.active) {
      this.rafId = null;
      return;
    }
    this.rafId = requestAnimationFrame((t) => this._tick(t));
    const dt = Math.min(0.05, Math.max(0.001, (ts - (this._lastTs || ts)) / 1000));
    this._lastTs = ts;
    this.time += dt;

    if (!this.dragging) {
      this.yaw += dt * (this.mode === 'weapon' ? 0.65 : 0.48);
    }
    if (this.holder) {
      this.holder.rotation.y = this.yaw;
    }

    if (this.mode === 'weapon' && this.weaponMesh) {
      this.weaponMesh.position.y = Math.sin(this.time * 2.6) * 0.05;
    } else if (this.mode === 'pet' && this.model) {
      const t = this.time;
      if (this.petResting) {
        const pulse = 1.0 + Math.sin(t * 3.0) * 0.04;
        this.model.restGroup.scale.set(pulse, 1.0 + Math.cos(t * 3.0) * 0.03, pulse);
        if (this.model.restGroup?.userData?.restRing) {
          this.model.restGroup.userData.restRing.rotation.z = t * 0.7;
        }
        animatePetSkinExtras(this.model, dt, t, { excited: false, resting: true });
      } else {
        const isFlying = this.petId === 'pyrophoenix' || this.petId === 'aureowl';
        if (this.model.bodyGroup) {
          this.model.bodyGroup.position.y = isFlying ? 0.24 + Math.sin(t * 3.8) * 0.09 : Math.sin(t * 2.8) * 0.035;
        }
        if (this.model.wingL && this.model.wingR) {
          const fl = Math.sin(t * 9.5) * 0.46;
          this.model.wingL.rotation.z = fl;
          this.model.wingR.rotation.z = -fl;
        }
        if (this.model.tailPivot) {
          this.model.tailPivot.rotation.y = Math.sin(t * 6.5) * 0.48;
        }
        if (this.model.antennaL && this.model.antennaR) {
          this.model.antennaL.rotation.x = Math.sin(t * 4.8) * 0.16;
          this.model.antennaR.rotation.x = Math.cos(t * 4.4 + 0.8) * 0.16;
        }
        animatePetSkinExtras(this.model, dt, t, { excited: false, resting: false });
      }
    } else if (this.model) {
      if (this.model.bodyGroup) {
        this.model.bodyGroup.position.y = Math.sin(this.time * 2.8) * 0.045;
      }
      animateGodHaloAndExtras(this.model, dt, this.time);
    }
    this.renderer.render(this.scene, this.camera);
  }

  stop() {
    this.active = false;
    if (this.rafId) {
      cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }
  }
}
