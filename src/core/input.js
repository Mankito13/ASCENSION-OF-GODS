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
  'bow',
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
    this.fireReleasedWasManual = false;
    this.fireReleasedHoldTime = 0;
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

    // Native Gamepad / Controller state (Xbox / PlayStation / Switch / Android Bluetooth / Steam Deck!)
    this.gamepad = {
      connected: false,
      active: false,
      uiMode: false,
      id: '',
      moveX: 0,
      moveZ: 0,
      aimX: 0,
      aimZ: 0,
      aimMag: 0,
      aimActive: false,
      lastAimAngle: -Math.PI / 2,
      lastAimMag: 0.65,
      hadAimOnFire: false,
      fireHeld: false,
      abilityHeld: false,
      // Raw UI navigation inputs (populated every frame when connected)
      navX: 0,
      navY: 0,
      uiConfirmPressed: false,
      uiCancelPressed: false,
      uiTabPrevPressed: false,
      uiTabNextPressed: false,
      uiStartPressed: false,
      uiSelectPressed: false,
      uiYPressed: false,
    };
    this._gpPrev = {
      fire: false,
      ability: false,
      slot0: false,
      slot1: false,
      interact: false,
      pause: false,
      a: false,
      b: false,
      x: false,
      y: false,
      lb: false,
      rb: false,
      start: false,
      select: false,
    };
    this._gpPolledFrame = -1;
    this._frameCounter = 0;
    this._lastMouseClientX = null;
    this._lastMouseClientY = null;
    this._onGamepadChange = null;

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
      const tag = e.target?.tagName;
      const inText = tag === 'INPUT' || tag === 'TEXTAREA';
      if (inText && e.code !== 'Escape') return;
      if (this.gamepad.active) {
        this.gamepad.active = false;
      }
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
      const prevX = this._lastMouseClientX;
      const prevY = this._lastMouseClientY;
      this._lastMouseClientX = e.clientX;
      this._lastMouseClientY = e.clientY;
      // Only switch back from Gamepad to Mouse when user intentionally moves mouse > 6px
      if (prevX !== null && prevY !== null && Math.hypot(e.clientX - prevX, e.clientY - prevY) > 6) {
        this.gamepad.active = false;
      }
      const rect = this.canvas.getBoundingClientRect();
      this.mouseNDC.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      this.mouseNDC.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
    });

    this.canvas.addEventListener('mousedown', (e) => {
      // Prevent touch taps on canvas/UI from firing phantom desktop mouse attacks
      if (this.isTouchDevice || performance.now() - this.lastTouchTime < 700) return;
      this.gamepad.active = false;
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
        this.fireReleasedHoldTime = this.fireHoldTime;
        this.fireReleasedWasManual = Boolean(this.manualAimActive || this.fireHoldTime >= 0.08);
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

    window.addEventListener('gamepadconnected', (e) => {
      this.gamepad.connected = true;
      this.gamepad.active = true;
      this.gamepad.id = e.gamepad?.id || 'Mando conectado';
      if (this._onGamepadChange) this._onGamepadChange(true, this.gamepad.id);
    });
    window.addEventListener('gamepaddisconnected', () => {
      const pads = typeof navigator !== 'undefined' && navigator.getGamepads ? Array.from(navigator.getGamepads()).filter(Boolean) : [];
      this.gamepad.connected = pads.length > 0;
      this.gamepad.id = pads[0]?.id || '';
      if (!this.gamepad.connected) {
        this.gamepad.active = false;
        this.gamepad.moveX = 0;
        this.gamepad.moveZ = 0;
        this.gamepad.aimActive = false;
        this.gamepad.fireHeld = false;
        this.gamepad.abilityHeld = false;
      }
      if (this._onGamepadChange) this._onGamepadChange(this.gamepad.connected, this.gamepad.id);
    });
  }

  pollGamepad(dt, playerPos = null, uiMode = false) {
    this._frameCounter++;
    this._gpPolledFrame = this._frameCounter;
    this.gamepad.uiMode = Boolean(uiMode);
    this._pollGamepad(dt, playerPos, Boolean(uiMode));
  }

  _pollGamepad(dt, playerPos = null, uiMode = false) {
    // Clear one-shot UI flags before polling
    this.gamepad.uiConfirmPressed = false;
    this.gamepad.uiCancelPressed = false;
    this.gamepad.uiTabPrevPressed = false;
    this.gamepad.uiTabNextPressed = false;
    this.gamepad.uiStartPressed = false;
    this.gamepad.uiSelectPressed = false;
    this.gamepad.uiYPressed = false;
    this.gamepad.navX = 0;
    this.gamepad.navY = 0;

    if (typeof navigator === 'undefined' || typeof navigator.getGamepads !== 'function') return;
    const rawPads = navigator.getGamepads();
    let pad = null;
    if (rawPads) {
      for (let i = 0; i < rawPads.length; i++) {
        if (rawPads[i] && rawPads[i].connected !== false) {
          pad = rawPads[i];
          break;
        }
      }
    }
    if (!pad) {
      if (this.gamepad.connected) {
        this.gamepad.connected = false;
        this.gamepad.active = false;
        this.gamepad.id = '';
        if (this._onGamepadChange) this._onGamepadChange(false, '');
      }
      return;
    }

    if (!this.gamepad.connected) {
      this.gamepad.connected = true;
      this.gamepad.active = true;
      this.gamepad.id = pad.id || 'Mando';
      if (this._onGamepadChange) this._onGamepadChange(true, this.gamepad.id);
    }

    const btn = (idx, threshold = 0.28) => {
      const b = pad.buttons?.[idx];
      if (!b) return false;
      return Boolean(b.pressed || (typeof b.value === 'number' && b.value > threshold));
    };

    // Left stick + D-Pad movement (deadzone 0.20)
    let lx = pad.axes?.[0] || 0;
    let lz = pad.axes?.[1] || 0;
    if (Math.hypot(lx, lz) < 0.2) {
      lx = 0;
      lz = 0;
    }
    const dUp = btn(12);
    const dDown = btn(13);
    const dLeft = btn(14);
    const dRight = btn(15);
    if (dUp) lz -= 1;
    if (dDown) lz += 1;
    if (dLeft) lx -= 1;
    if (dRight) lx += 1;

    const clampedLx = Math.max(-1, Math.min(1, lx));
    const clampedLz = Math.max(-1, Math.min(1, lz));
    this.gamepad.navX = clampedLx;
    this.gamepad.navY = clampedLz;

    // Right stick 360° manual aim (deadzone 0.20)
    const rx = pad.axes?.[2] || 0;
    const rz = pad.axes?.[3] || 0;
    const rMag = Math.hypot(rx, rz);

    // Raw standard buttons (Xbox / PS / Switch / Android BT)
    const aNow = btn(0);      // A / Cross
    const bNow = btn(1);      // B / Circle
    const xNow = btn(2);      // X / Square
    const yNow = btn(3);      // Y / Triangle
    const lbNow = btn(4);     // LB / L1
    const rbNow = btn(5);     // RB / R1
    const ltNow = btn(6, 0.25); // LT / L2
    const rtNow = btn(7, 0.25); // RT / R2
    const selectNow = btn(8); // View / Back / Share
    const startNow = btn(9);  // Menu / Start / Options

    const anyActivity =
      aNow ||
      bNow ||
      xNow ||
      yNow ||
      lbNow ||
      rbNow ||
      ltNow ||
      rtNow ||
      startNow ||
      selectNow ||
      rMag >= 0.2 ||
      Math.abs(clampedLx) > 0.2 ||
      Math.abs(clampedLz) > 0.2;

    if (anyActivity) {
      this.gamepad.active = true;
    }

    // Populate one-shot UI navigation triggers
    if (aNow && !this._gpPrev.a) this.gamepad.uiConfirmPressed = true;
    if (bNow && !this._gpPrev.b) this.gamepad.uiCancelPressed = true;
    if (lbNow && !this._gpPrev.lb) this.gamepad.uiTabPrevPressed = true;
    if (rbNow && !this._gpPrev.rb) this.gamepad.uiTabNextPressed = true;
    if (startNow && !this._gpPrev.start) this.gamepad.uiStartPressed = true;
    if (selectNow && !this._gpPrev.select) this.gamepad.uiSelectPressed = true;
    if (yNow && !this._gpPrev.y) this.gamepad.uiYPressed = true;

    if (uiMode) {
      // In UI / Menu / Modal mode: suppress combat movement & weapon firing cleanly!
      this.gamepad.moveX = 0;
      this.gamepad.moveZ = 0;
      this.gamepad.aimX = 0;
      this.gamepad.aimZ = 0;
      this.gamepad.aimMag = 0;
      this.gamepad.aimActive = false;
      this.gamepad.fireHeld = false;
      this.gamepad.abilityHeld = false;
      this._gpPrev.fire = false;
      this._gpPrev.ability = false;
      this._gpPrev.slot0 = false;
      this._gpPrev.slot1 = false;
      this._gpPrev.interact = false;
      this._gpPrev.pause = startNow;
    } else {
      // Free Gameplay (Combat + Lobby Roaming)
      this.gamepad.moveX = clampedLx;
      this.gamepad.moveZ = clampedLz;

      if (rMag >= 0.2) {
        const clampedMag = Math.min(1, (rMag - 0.2) / 0.8);
        this.gamepad.aimX = rx / rMag;
        this.gamepad.aimZ = rz / rMag;
        this.gamepad.aimMag = clampedMag;
        this.gamepad.aimActive = true;
        this.gamepad.lastAimAngle = Math.atan2(this.gamepad.aimZ, this.gamepad.aimX);
        this.gamepad.lastAimMag = clampedMag;
        if (playerPos) {
          const aimDist = 2.6 + clampedMag * 8.6;
          this.mouseWorld.set(playerPos.x + this.gamepad.aimX * aimDist, 0, playerPos.z + this.gamepad.aimZ * aimDist);
        }
      } else {
        this.gamepad.aimX = 0;
        this.gamepad.aimZ = 0;
        this.gamepad.aimMag = 0;
        this.gamepad.aimActive = false;
      }

      // HUD-aligned Combat & Roaming Mapping:
      // RT (7) -> Fire / Charge Bow
      // Y (3) or LT (6) -> Divine Ability (tap or hold-to-aim!)
      // LB (4) -> Weapon Slot 1 | RB (5) -> Weapon Slot 2
      // A (0) or X (2) -> Interact (chests, portals, merchant, gods)
      // Start (9) -> Pause / Settings
      const fireNow = rtNow;
      const abilityNow = yNow || ltNow;
      const slot0Now = lbNow;
      const slot1Now = rbNow;
      const interactNow = aNow || xNow;
      const pauseNow = startNow;

      if (fireNow && !this._gpPrev.fire) {
        this.fireJustPressed = true;
        this.fireHoldTime = 0;
        this.gamepad.hadAimOnFire = this.gamepad.aimActive;
      }
      if (fireNow && this.gamepad.aimActive) {
        this.gamepad.hadAimOnFire = true;
      }
      if (!fireNow && this._gpPrev.fire) {
        this.fireJustReleased = true;
        this.fireHoldTime = 0;
      }
      this.gamepad.fireHeld = fireNow;
      if (fireNow) this.fireHoldTime += dt;

      if (abilityNow && !this._gpPrev.ability) {
        this.abilityPressed = true;
        this.abilityHeld = true;
        this.abilityHoldTime = 0;
      }
      if (!abilityNow && this._gpPrev.ability) {
        this.abilityHeld = false;
        this.abilityJustReleased = true;
        this.abilityReleasedHoldTime = this.abilityHoldTime;
        this.abilityHoldTime = 0;
      }
      this.gamepad.abilityHeld = abilityNow;
      if (abilityNow) this.abilityHoldTime += dt;

      if (slot0Now && !this._gpPrev.slot0) this.requestSlot = 0;
      if (slot1Now && !this._gpPrev.slot1) this.requestSlot = 1;
      if (interactNow && !this._gpPrev.interact) this.interactPressed = true;
      if (pauseNow && !this._gpPrev.pause) this.pausePressed = true;

      this._gpPrev.fire = fireNow;
      this._gpPrev.ability = abilityNow;
      this._gpPrev.slot0 = slot0Now;
      this._gpPrev.slot1 = slot1Now;
      this._gpPrev.interact = interactNow;
      this._gpPrev.pause = pauseNow;
    }

    this._gpPrev.a = aNow;
    this._gpPrev.b = bNow;
    this._gpPrev.x = xNow;
    this._gpPrev.y = yNow;
    this._gpPrev.lb = lbNow;
    this._gpPrev.rb = rbNow;
    this._gpPrev.start = startNow;
    this._gpPrev.select = selectNow;
  }

  update(dt, playerPos = null) {
    if (this._gpPolledFrame !== this._frameCounter) {
      this._pollGamepad(dt, playerPos, false);
    }

    if (!this.isTouchDevice) {
      // Desktop: project mouse cursor ONLY when player is NOT actively playing with a Gamepad!
      if (!this.gamepad.active) {
        this.raycaster.setFromCamera(this.mouseNDC, this.camera);
        this.raycaster.ray.intersectPlane(this.groundPlane, this.mouseWorld);
      }

      if (this.abilityHeld && !this.gamepad.abilityHeld) {
        this.abilityHoldTime += dt;
      }

      if (this.fireHeld && !this.gamepad.fireHeld) {
        this.fireHoldTime += dt;
        if (this.fireHoldTime >= PLAYER_CONFIG.HOLD_AIM_THRESHOLD) {
          this.manualAimActive = true;
        }
      } else {
        this.manualAimActive = this.gamepad.aimActive;
      }
      return;
    }

    // Mobile Touch + Optional Bluetooth Gamepad:
    if (this.touchAim.active) {
      this.touchAim.heldTime += dt;
    }
    if (this.touchAbility.active) {
      this.touchAbility.heldTime += dt;
    }

    this.manualAimActive = Boolean(
      this.gamepad.aimActive ||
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

    if (x === 0 && z === 0 && (Math.abs(this.gamepad.moveX) > 0.1 || Math.abs(this.gamepad.moveZ) > 0.1)) {
      x = this.gamepad.moveX;
      z = this.gamepad.moveZ;
    }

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
    if (this.gamepad.fireHeld) return true;
    if (!this.isTouchDevice) {
      return this.fireHeld || this.fireJustPressed;
    }
    // Mobile Hybrid Brawl Stars / Soul Knight firing:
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

  isBowHolding() {
    if (this.gamepad.fireHeld) return true;
    if (this.isTouchDevice) {
      return Boolean(this.touchAim.active && !this.touchAim.canceled);
    }
    return Boolean(this.fireHeld);
  }

  isBowReleased() {
    if (this.gamepad.active && this.fireJustReleased) return true;
    if (this.isTouchDevice) {
      return Boolean(this.touchAim.justReleased && !this.touchAim.releaseCanceled);
    }
    return Boolean(this.fireJustReleased);
  }

  isBowCanceled() {
    if (this.gamepad.active) return false;
    if (this.isTouchDevice) {
      return Boolean(this.touchAim.canceled || this.touchAim.releaseCanceled);
    }
    return false;
  }

  consumeFrameFlags() {
    this.fireJustPressed = false;
    this.fireJustReleased = false;
    this.fireReleasedWasManual = false;
    this.fireReleasedHoldTime = 0;
    this.abilityPressed = false;
    this.abilityJustReleased = false;
    this.abilityReleasedHoldTime = 0;
    this.abilityAimOverride = null;
    this.swapPressed = false;
    this.interactPressed = false;
    this.pausePressed = false;
    this.requestSlot = null;

    this.gamepad.uiConfirmPressed = false;
    this.gamepad.uiCancelPressed = false;
    this.gamepad.uiTabPrevPressed = false;
    this.gamepad.uiTabNextPressed = false;
    this.gamepad.uiStartPressed = false;
    this.gamepad.uiSelectPressed = false;
    this.gamepad.uiYPressed = false;
    if (!this.gamepad.fireHeld) {
      this.gamepad.hadAimOnFire = false;
    }

    this.touchAim.justPressed = false;
    this.touchAim.justReleased = false;
    this.touchAim.releaseWasManual = false;
    this.touchAim.releaseCanceled = false;
  }

  resetAll() {
    this.keys.clear();
    this.fireHeld = false;
    this.fireHoldTime = 0;
    this.fireReleasedWasManual = false;
    this.fireReleasedHoldTime = 0;
    this.abilityHeld = false;
    this.abilityHoldTime = 0;
    this.manualAimActive = false;

    this.gamepad.moveX = 0;
    this.gamepad.moveZ = 0;
    this.gamepad.aimX = 0;
    this.gamepad.aimZ = 0;
    this.gamepad.aimMag = 0;
    this.gamepad.aimActive = false;
    this.gamepad.fireHeld = false;
    this.gamepad.abilityHeld = false;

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
