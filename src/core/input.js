// Unified PC (Keyboard + Mouse) & Touch Input Manager with Dual Aiming

import * as THREE from 'three';
import { PLAYER_CONFIG } from './constants.js';

export class InputManager {
  constructor(canvas, camera) {
    this.canvas = canvas;
    this.camera = camera;

    this.keys = new Set();
    this.mouseNDC = new THREE.Vector2(0, 0);
    this.mouseWorld = new THREE.Vector3(0, 0, 0);
    this.raycaster = new THREE.Raycaster();
    this.groundPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);

    // Attack button state (distinguishes quick tap auto-aim vs hold manual aim)
    this.fireHeld = false;
    this.fireHoldTime = 0;
    this.fireJustPressed = false;
    this.fireJustReleased = false;
    this.manualAimActive = false;

    // One-shot action flags consumed each tick
    this.abilityPressed = false;
    this.swapPressed = false;
    this.interactPressed = false;
    this.pausePressed = false;

    // Touch input overrides
    this.isTouchDevice = false;
    this.touchMove = { x: 0, z: 0 };
    this.touchAim = { x: 0, z: 0, active: false, heldTime: 0 };

    this._bindEvents();
  }

  _bindEvents() {
    window.addEventListener('keydown', (e) => {
      const code = e.code;
      if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Tab'].includes(code)) {
        e.preventDefault();
      }
      if (!this.keys.has(code)) {
        if (code === 'Space') this.abilityPressed = true;
        if (code === 'KeyQ' || code === 'Tab') this.swapPressed = true;
        if (code === 'Digit1') this.requestSlot = 0;
        if (code === 'Digit2') this.requestSlot = 1;
        if (code === 'KeyE' || code === 'KeyF') this.interactPressed = true;
        if (code === 'Escape') this.pausePressed = true;
      }
      this.keys.add(code);
    });

    window.addEventListener('keyup', (e) => {
      this.keys.delete(e.code);
    });

    window.addEventListener('blur', () => {
      this.keys.clear();
      this.fireHeld = false;
      this.fireHoldTime = 0;
      this.manualAimActive = false;
    });

    this.canvas.addEventListener('mousemove', (e) => {
      const rect = this.canvas.getBoundingClientRect();
      this.mouseNDC.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      this.mouseNDC.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
    });

    this.canvas.addEventListener('mousedown', (e) => {
      if (e.button === 0) {
        this.fireHeld = true;
        this.fireHoldTime = 0;
        this.fireJustPressed = true;
      } else if (e.button === 2) {
        this.abilityPressed = true;
      }
    });

    window.addEventListener('mouseup', (e) => {
      if (e.button === 0 && this.fireHeld) {
        this.fireHeld = false;
        this.fireJustReleased = true;
        this.manualAimActive = false;
        this.fireHoldTime = 0;
      }
    });

    this.canvas.addEventListener('contextmenu', (e) => e.preventDefault());

    this.canvas.addEventListener('wheel', (e) => {
      if (Math.abs(e.deltaY) > 4) {
        this.swapPressed = true;
      }
    }, { passive: true });
  }

  update(dt) {
    // Update mouse projection on Y=0 ground plane
    this.raycaster.setFromCamera(this.mouseNDC, this.camera);
    this.raycaster.ray.intersectPlane(this.groundPlane, this.mouseWorld);

    if (this.fireHeld) {
      this.fireHoldTime += dt;
      if (this.fireHoldTime >= PLAYER_CONFIG.HOLD_AIM_THRESHOLD) {
        this.manualAimActive = true;
      }
    } else if (this.touchAim.active) {
      this.touchAim.heldTime += dt;
      if (this.touchAim.heldTime >= PLAYER_CONFIG.HOLD_AIM_THRESHOLD) {
        this.manualAimActive = true;
      }
    } else {
      this.manualAimActive = false;
    }
  }

  getMoveVector(out) {
    let x = 0;
    let z = 0;
    if (this.keys.has('KeyW') || this.keys.has('ArrowUp')) z -= 1;
    if (this.keys.has('KeyS') || this.keys.has('ArrowDown')) z += 1;
    if (this.keys.has('KeyA') || this.keys.has('ArrowLeft')) x -= 1;
    if (this.keys.has('KeyD') || this.keys.has('ArrowRight')) x += 1;

    if (x === 0 && z === 0 && (Math.abs(this.touchMove.x) > 0.05 || Math.abs(this.touchMove.z) > 0.05)) {
      x = this.touchMove.x;
      z = this.touchMove.z;
    }

    const len = Math.hypot(x, z);
    if (len > 1e-4) {
      out.x = x / Math.max(1, len);
      out.z = z / Math.max(1, len);
    } else {
      out.x = 0;
      out.z = 0;
    }
    return out;
  }

  isFiring() {
    return this.fireHeld || this.fireJustPressed || this.touchAim.active;
  }

  consumeFrameFlags() {
    this.fireJustPressed = false;
    this.fireJustReleased = false;
    this.abilityPressed = false;
    this.swapPressed = false;
    this.interactPressed = false;
    this.pausePressed = false;
    this.requestSlot = null;
  }

  resetAll() {
    this.keys.clear();
    this.fireHeld = false;
    this.fireHoldTime = 0;
    this.manualAimActive = false;
    this.touchMove.x = 0;
    this.touchMove.z = 0;
    this.touchAim.active = false;
    this.consumeFrameFlags();
  }
}
