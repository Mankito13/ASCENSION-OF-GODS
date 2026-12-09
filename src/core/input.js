// Unified PC (Keyboard + Mouse) & Adaptive Mobile Touch Input Manager
// Supports PC dual-aim (tap auto-aim / hold manual cursor) AND Brawl Stars / Soul Knight
// mobile hybrid controls (smart facing, auto-aim tap/hold, 360° manual drag with proportional
// distance for Mortars/Lightning, and tap+drag Divine Ability targeting).

import * as THREE from 'three';
import { PLAYER_CONFIG } from './constants.js';

export const PRECISION_RELEASE_WEAPON_TYPES = new Set([
  'parabolic_bomb',
  'lightning_strike',
  'rocket_launcher',
  'sniper',
  'railgun',
]);

export function isPrecisionReleaseWeapon(weapon) {
  return Boolean(weapon && PRECISION_RELEASE_WEAPON_TYPES.has(weapon.type));
}

export function detectMobileEnvironment() {
  if (typeof window === 'undefined') return false;
  const coarse = Boolean(window.matchMedia && window.matchMedia('(pointer: coarse)').matches);
  const noHover = Boolean(window.matchMedia && window.matchMedia('(hover: none)').matches);
  const hasTouch = 'ontouchstart' in window || (navigator.maxTouchPoints || 0) > 0;
  const uaMobile = /Android|iPhone|iPad|iPod|Mobile|Tablet/i.test(navigator.userAgent || '');
  return uaMobile || (hasTouch && (coarse || noHover));
}

const CONTROL_MODE_STORAGE_KEY = 'aog_control_mode_v1';

export class InputManager {
  constructor(canvas, camera) {
    this.canvas = canvas;
    this.camera = camera;

    this.keys = new Set();
    this.mouseNDC = new THREE.Vector2(0, 0);
    this.mouseWorld = new THREE.Vector3(0, 0, 0);
    this.raycaster = new THREE.Raycaster();
    this.groundPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);

    // Attack button state (PC: distinguishes quick tap auto-aim vs hold manual aim)
    this.fireHeld = false;
    this.fireHoldTime = 0;
    this.fireJustPressed = false;
    this.fireJustReleased = false;
    this.manualAimActive = false;

    // One-shot action flags consumed each tick
    this.abilityPressed = false;
    this.abilityHeld = false;
    this.abilityHoldTime = 0;
    this.abilityJustReleased = false;
    this.abilityReleasedHoldTime = 0;
    this.abilityAimOverride = null; // { angle, targetX, targetZ } when aimed via mobile ⚡ drag or PC hold
    this.swapPressed = false;
    this.interactPressed = false;
    this.pausePressed = false;
    this.requestSlot = null;

    // Mobile / Touch state & mode ('auto' | 'touch' | 'desktop')
    this.controlMode = this._loadControlMode();
    this.isTouchDevice = this._resolveInitialTouchMode();
    this.lastTouchTime = 0;

    this.touchMove = { x: 0, z: 0, mag: 0 };
    this.touchAim = {
      x: 0,
      z: 0,
      mag: 0,
      active: false,
      isManualDrag: false,
      canceled: false,
      heldTime: 0,
      justPressed: false,
      justReleased: false,
      releaseAngle: 0,
      releaseMag: 0,
      releaseWasManual: false,
      releaseCanceled: false,
    };
    this.touchAbility = {
      x: 0,
      z: 0,
      mag: 0,
      active: false,
      isManualDrag: false,
      canceled: false,
      heldTime: 0,
    };

    this._onTouchModeChange = null;
    this._bindEvents();
  }

  _loadControlMode() {
    try {
      const saved = localStorage.getItem(CONTROL_MODE_STORAGE_KEY);
      if (saved === 'auto' || saved === 'touch' || saved === 'desktop') return saved;
    } catch {
      // Ignore storage errors
    }
    return 'auto';
  }

  _resolveInitialTouchMode() {
    if (this.controlMode === 'touch') return true;
    if (this.controlMode === 'desktop') return false;
    return detectMobileEnvironment();
  }

  setControlMode(mode) {
    if (mode !== 'auto' && mode !== 'touch' && mode !== 'desktop') return;
    this.controlMode = mode;
    try {
      localStorage.setItem(CONTROL_MODE_STORAGE_KEY, mode);
    } catch {
      // Ignore storage errors
    }
    const nextTouch = this._resolveInitialTouchMode();
    if (nextTouch !== this.isTouchDevice) {
      this.isTouchDevice = nextTouch;
      this.resetAll();
    }
    if (this._onTouchModeChange) this._onTouchModeChange(this.isTouchDevice, this.controlMode);
  }

  _bindEvents() {
    window.addEventListener(
      'touchstart',
      () => {
        this.lastTouchTime = performance.now();
        if (this.controlMode === 'auto' && !this.isTouchDevice) {
          this.isTouchDevice = true;
          this.fireHeld = false;
          this.manualAimActive = false;
          if (this._onTouchModeChange) this._onTouchModeChange(true, this.controlMode);
        }
      },
      { passive: true }
    );

    window.addEventListener('keydown', (e) => {
      const code = e.code;
      if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Tab'].includes(code)) {
        e.preventDefault();
      }
      if (!this.keys.has(code)) {
        if (code === 'Space') {
          this.abilityPressed = true;
          this.abilityHeld = true;
          this.abilityHoldTime = 0;
        }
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
      if (e.code === 'Space' && this.abilityHeld) {
        this.abilityHeld = false;
        this.abilityJustReleased = true;
        this.abilityReleasedHoldTime = this.abilityHoldTime;
        this.abilityHoldTime = 0;
      }
    });

    window.addEventListener('blur', () => {
      this.resetAll();
    });

    this.canvas.addEventListener('mousemove', (e) => {
      // Ignore synthetic mousemove fired right after a touch tap on mobile
      if (this.isTouchDevice || performance.now() - this.lastTouchTime < 700) return;
      const rect = this.canvas.getBoundingClientRect();
      this.mouseNDC.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      this.mouseNDC.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
    });

    this.canvas.addEventListener('mousedown', (e) => {
      // Prevent touch taps on canvas/UI from firing phantom desktop mouse attacks
      if (this.isTouchDevice || performance.now() - this.lastTouchTime < 700) return;
      if (e.button === 0) {
        this.fireHeld = true;
        this.fireHoldTime = 0;
        this.fireJustPressed = true;
      } else if (e.button === 2) {
        this.abilityPressed = true;
        this.abilityHeld = true;
        this.abilityHoldTime = 0;
      }
    });

    window.addEventListener('mouseup', (e) => {
      if (e.button === 0 && this.fireHeld) {
        this.fireHeld = false;
        this.fireJustReleased = true;
        this.manualAimActive = false;
        this.fireHoldTime = 0;
      } else if (e.button === 2 && this.abilityHeld) {
        this.abilityHeld = false;
        this.abilityJustReleased = true;
        this.abilityReleasedHoldTime = this.abilityHoldTime;
        this.abilityHoldTime = 0;
      }
    });

    this.canvas.addEventListener('contextmenu', (e) => e.preventDefault());

    this.canvas.addEventListener(
      'wheel',
      (e) => {
        if (Math.abs(e.deltaY) > 4) {
          this.swapPressed = true;
        }
      },
      { passive: true }
    );
  }

  update(dt) {
    if (!this.isTouchDevice) {
      // Desktop: update mouse cursor projection on Y=0 ground plane
      this.raycaster.setFromCamera(this.mouseNDC, this.camera);
      this.raycaster.ray.intersectPlane(this.groundPlane, this.mouseWorld);

      if (this.abilityHeld) {
        this.abilityHoldTime += dt;
      }

      if (this.fireHeld) {
        this.fireHoldTime += dt;
        if (this.fireHoldTime >= PLAYER_CONFIG.HOLD_AIM_THRESHOLD) {
          this.manualAimActive = true;
        }
      } else {
        this.manualAimActive = false;
      }
      return;
    }

    // Mobile Touch: manual aim activates ONLY when actually dragging right attack stick or ability stick!
    if (this.touchAim.active) {
      this.touchAim.heldTime += dt;
    }
    if (this.touchAbility.active) {
      this.touchAbility.heldTime += dt;
    }
    this.manualAimActive = Boolean(
      (this.touchAim.active && this.touchAim.isManualDrag) ||
        (this.touchAbility.active && this.touchAbility.isManualDrag)
    );
  }

  getMoveVector(out) {
    let x = 0;
    let z = 0;
    if (this.keys.has('KeyW') || this.keys.has('ArrowUp')) z -= 1;
    if (this.keys.has('KeyS') || this.keys.has('ArrowDown')) z += 1;
    if (this.keys.has('KeyA') || this.keys.has('ArrowLeft')) x -= 1;
    if (this.keys.has('KeyD') || this.keys.has('ArrowRight')) x += 1;

    if (x === 0 && z === 0 && (Math.abs(this.touchMove.x) > 0.06 || Math.abs(this.touchMove.z) > 0.06)) {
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

  isFiring(activeWeapon = null) {
    if (!this.isTouchDevice) {
      return this.fireHeld || this.fireJustPressed;
    }
    // Mobile Hybrid Brawl Stars / Soul Knight firing:
    // - Precision / Ground-Targeted weapons (Mortar, Lightning, Rocket, Sniper, Railgun):
    //   • Quick tap / center hold (!isManualDrag) -> fires Auto-Aim immediately
    //   • Manual drag -> live ground/line preview while dragging, fires cleanly on release!
    // - All continuous weapons (Melee, SMG, Rifle, Pistol, Shotgun, Beam, Laser, Spread, Spore, Projectile):
    //   • Fires continuously on tap/hold auto-aim AND during manual 360° twin-stick drag!
    if (isPrecisionReleaseWeapon(activeWeapon)) {
      if (this.touchAim.justReleased && this.touchAim.releaseWasManual && !this.touchAim.releaseCanceled) {
        return true;
      }
      if (this.touchAim.active && !this.touchAim.isManualDrag) {
        return true;
      }
      return false;
    }
    return Boolean(this.touchAim.active && !this.touchAim.canceled);
  }

  consumeFrameFlags() {
    this.fireJustPressed = false;
    this.fireJustReleased = false;
    this.abilityPressed = false;
    this.abilityJustReleased = false;
    this.abilityReleasedHoldTime = 0;
    this.abilityAimOverride = null;
    this.swapPressed = false;
    this.interactPressed = false;
    this.pausePressed = false;
    this.requestSlot = null;

    this.touchAim.justPressed = false;
    this.touchAim.justReleased = false;
    this.touchAim.releaseWasManual = false;
    this.touchAim.releaseCanceled = false;
  }

  resetAll() {
    this.keys.clear();
    this.fireHeld = false;
    this.fireHoldTime = 0;
    this.abilityHeld = false;
    this.abilityHoldTime = 0;
    this.manualAimActive = false;

    this.touchMove.x = 0;
    this.touchMove.z = 0;
    this.touchMove.mag = 0;

    this.touchAim.x = 0;
    this.touchAim.z = 0;
    this.touchAim.mag = 0;
    this.touchAim.active = false;
    this.touchAim.isManualDrag = false;
    this.touchAim.canceled = false;
    this.touchAim.heldTime = 0;

    this.touchAbility.x = 0;
    this.touchAbility.z = 0;
    this.touchAbility.mag = 0;
    this.touchAbility.active = false;
    this.touchAbility.isManualDrag = false;
    this.touchAbility.canceled = false;
    this.touchAbility.heldTime = 0;

    this.consumeFrameFlags();
  }
}
