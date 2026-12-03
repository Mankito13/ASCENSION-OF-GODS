// Adaptive Virtual Twin-Stick & Action Buttons (enabled automatically on touch screens)

import { GAME_STATES } from '../core/constants.js';

export class TouchControls {
  constructor(game, input) {
    this.game = game;
    this.input = input;

    this.root = document.getElementById('touch-controls');
    this.moveZone = document.getElementById('touch-move-zone');
    this.moveKnob = document.getElementById('touch-move-knob');
    this.aimZone = document.getElementById('touch-aim-zone');
    this.aimKnob = document.getElementById('touch-aim-knob');
    this.btnAbility = document.getElementById('touch-btn-ability');
    this.btnSwap = document.getElementById('touch-btn-swap');
    this.btnInteract = document.getElementById('touch-btn-interact');

    this.moveTouchId = null;
    this.aimTouchId = null;

    const isTouch = 'ontouchstart' in window || navigator.maxTouchPoints > 0;
    this.enabled = isTouch;
    if (isTouch) {
      this.input.isTouchDevice = true;
      this._bindTouch();
    }
  }

  _bindTouch() {
    const maxR = 42;

    this.moveZone.addEventListener('touchstart', (e) => {
      e.preventDefault();
      if (this.moveTouchId !== null) return;
      const t = e.changedTouches[0];
      this.moveTouchId = t.identifier;
      this._updateStick(t, this.moveZone, this.moveKnob, maxR, (nx, nz) => {
        this.input.touchMove.x = nx;
        this.input.touchMove.z = nz;
      });
    }, { passive: false });

    this.moveZone.addEventListener('touchmove', (e) => {
      e.preventDefault();
      for (const t of e.changedTouches) {
        if (t.identifier === this.moveTouchId) {
          this._updateStick(t, this.moveZone, this.moveKnob, maxR, (nx, nz) => {
            this.input.touchMove.x = nx;
            this.input.touchMove.z = nz;
          });
        }
      }
    }, { passive: false });

    const endMove = (e) => {
      for (const t of e.changedTouches) {
        if (t.identifier === this.moveTouchId) {
          this.moveTouchId = null;
          this.input.touchMove.x = 0;
          this.input.touchMove.z = 0;
          this.moveKnob.style.transform = 'translate(0px, 0px)';
        }
      }
    };
    this.moveZone.addEventListener('touchend', endMove);
    this.moveZone.addEventListener('touchcancel', endMove);

    // Right stick: aim + fire
    this.aimZone.addEventListener('touchstart', (e) => {
      e.preventDefault();
      if (this.aimTouchId !== null) return;
      const t = e.changedTouches[0];
      this.aimTouchId = t.identifier;
      this.input.touchAim.active = true;
      this.input.touchAim.heldTime = 0;
      this._updateStick(t, this.aimZone, this.aimKnob, maxR, (nx, nz) => {
        this.input.touchAim.x = nx;
        this.input.touchAim.z = nz;
      });
    }, { passive: false });

    this.aimZone.addEventListener('touchmove', (e) => {
      e.preventDefault();
      for (const t of e.changedTouches) {
        if (t.identifier === this.aimTouchId) {
          this._updateStick(t, this.aimZone, this.aimKnob, maxR, (nx, nz) => {
            this.input.touchAim.x = nx;
            this.input.touchAim.z = nz;
          });
        }
      }
    }, { passive: false });

    const endAim = (e) => {
      for (const t of e.changedTouches) {
        if (t.identifier === this.aimTouchId) {
          this.aimTouchId = null;
          this.input.touchAim.active = false;
          this.input.touchAim.heldTime = 0;
          this.aimKnob.style.transform = 'translate(0px, 0px)';
        }
      }
    };
    this.aimZone.addEventListener('touchend', endAim);
    this.aimZone.addEventListener('touchcancel', endAim);

    this.btnAbility.addEventListener('touchstart', (e) => {
      e.preventDefault();
      this.input.abilityPressed = true;
    }, { passive: false });

    this.btnSwap.addEventListener('touchstart', (e) => {
      e.preventDefault();
      this.input.swapPressed = true;
    }, { passive: false });

    this.btnInteract.addEventListener('touchstart', (e) => {
      e.preventDefault();
      this.input.interactPressed = true;
    }, { passive: false });
  }

  _updateStick(touch, zone, knob, maxR, onDir) {
    const rect = zone.getBoundingClientRect();
    const cx = rect.left + rect.width / 2;
    const cy = rect.top + rect.height / 2;
    const dx = touch.clientX - cx;
    const dy = touch.clientY - cy;
    const dist = Math.hypot(dx, dy);
    const clamped = Math.min(maxR, dist);
    const ang = Math.atan2(dy, dx);
    const kx = Math.cos(ang) * clamped;
    const ky = Math.sin(ang) * clamped;
    knob.style.transform = `translate(${kx}px, ${ky}px)`;
    onDir(kx / maxR, ky / maxR);
  }

  syncVisibility(state, hasInteract) {
    if (!this.enabled) return;
    const active = state === GAME_STATES.PLAYING;
    this.root.classList.toggle('hidden', !active);
    this.btnInteract.classList.toggle('hidden', !hasInteract);
  }
}
