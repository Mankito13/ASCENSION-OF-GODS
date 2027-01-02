// Adaptive Native-Feel Mobile Touch Controls ("Brawl Stars / Soul Knight" Hybrid Twin-Stick)
// - Floating left movement joystick in generous bottom-left thumb capture zone
// - Hybrid right Attack stick: tap/hold = Auto-Aim, drag > deadzone = 360° Manual Aim + distance control
// - Tap + Drag Divine Ability stick (⚡): tap = smart auto-cast, drag = live 3D ground telegraph & cast on release
// - Drag-back-to-center cancel (✕) for precision weapons and aimed abilities
// - Contextual Interact button with dynamic icon + short Spanish verb (never shows PC "[E]")
// - Mandatory Landscape orientation guard with clean animated Rotate-Phone overlay

import { GAME_STATES } from '../core/constants.js';
import { isPrecisionReleaseWeapon } from '../core/input.js';
import { DEFAULT_TOUCH_LAYOUT } from '../core/storage.js';
import { isEnglish } from '../i18n/i18n.js';

const DRAG_DEADZONE = 0.24;
const CANCEL_HOLD_TIME = 0.36;
const CANCEL_CENTER_MAG = 0.21;

function getShortInteractVerb(label) {
  const en = isEnglish();
  if (!label) return { icon: '👆', text: en ? 'USE' : 'USAR' };
  const up = label.toUpperCase();
  if (up.includes('PORTAL') || up.includes('GRIETA') || up.includes('RIFT') || up.includes('TORRE') || up.includes('TOWER')) {
    return { icon: '✨', text: 'PORTAL' };
  }
  if (up.includes('COFRE') || up.includes('CHEST')) return { icon: '📦', text: en ? 'OPEN' : 'ABRIR' };
  if (
    up.includes('CAMBIAR') ||
    up.includes('SWAP') ||
    up.includes('EQUIP') ||
    up.includes('PICK UP') ||
    up.includes('TOMAR') ||
    up.includes('INTERCAMB') ||
    up.includes('RECOGER')
  ) {
    return { icon: '⚔️', text: en ? 'EQUIP' : 'EQUIPAR' };
  }
  if (up.includes('COMPRAR') || up.includes('BUY') || up.includes('MERCADER') || up.includes('MERCHANT') || up.includes('BAZAR') || up.includes('BAZAAR')) {
    return { icon: '🪙', text: en ? 'SHOP' : 'TIENDA' };
  }
  if (up.includes('FORJADOR') || up.includes('FORGER') || up.includes('FORJA') || up.includes('FORGE') || up.includes('YUNQUE')) {
    return { icon: '🔨', text: en ? 'FORGE' : 'FORJAR' };
  }
  if (up.includes('PLEGARIA') || up.includes('PRAYER') || up.includes('REZAR')) {
    return { icon: '🙏', text: en ? 'PRAY' : 'REZAR' };
  }
  if (up.includes('CÓDICE') || up.includes('CODEX') || up.includes('LIBRO')) {
    return { icon: '📖', text: en ? 'CODEX' : 'CÓDICE' };
  }
  if (up.includes('MASCOTA') || up.includes('PET') || up.includes('DESPERTAR') || up.includes('AWAKEN') || up.includes('ÁRBOL') || up.includes('TREE') || up.includes('JARDÍN') || up.includes('GARDEN')) {
    return { icon: '🐾', text: en ? 'PET' : 'MASCOTA' };
  }
  if (up.includes('BENDIC') || up.includes('BLESSING') || up.includes('ALTAR') || up.includes('PACTO') || up.includes('FUENTE') || up.includes('FOUNTAIN')) {
    return { icon: '✦', text: 'ALTAR' };
  }
  if (up.includes('DIFICULTAD') || up.includes('DIFFICULTY') || up.includes('TORMENTO') || up.includes('TORMENT')) {
    return { icon: '🔥', text: en ? 'MODE' : 'MODO' };
  }
  if (up.includes('CRÓNICAS') || up.includes('CHRONICLES') || up.includes('TABLERO') || up.includes('BOARD')) {
    return { icon: '📜', text: en ? 'VIEW' : 'VER' };
  }
  if (up.includes('INSPECCIONAR') || up.includes('INSPECT') || up.includes('STATUE') || up.includes('ESTATUA')) {
    return { icon: '🗿', text: en ? 'VIEW' : 'VER' };
  }
  if (up.includes('HABLAR') || up.includes('TALK') || up.includes('CONSEJO')) {
    return { icon: '💬', text: en ? 'TALK' : 'HABLAR' };
  }
  return { icon: '👆', text: en ? 'USE' : 'USAR' };
}

function getWeaponAttackIcon(weapon) {
  if (!weapon) return '👊';
  switch (weapon.type) {
    case 'melee_cone':
    case 'melee_fan':
      return '⚔️';
    case 'parabolic_bomb':
      return '💣';
    case 'lightning_strike':
      return '⚡';
    case 'rocket_launcher':
      return '🚀';
    case 'sniper':
    case 'railgun':
      return '🎯';
    case 'beam':
    case 'laser_gun':
      return '🔆';
    case 'bow':
      return '🏹';
    default:
      return '🔥';
  }
}

export class TouchControls {
  constructor(game, input) {
    this.game = game;
    this.input = input;

    this.root = document.getElementById('touch-controls');
    this.moveZone = document.getElementById('touch-move-zone');
    this.moveBase = document.getElementById('touch-move-base');
    this.moveKnob = document.getElementById('touch-move-knob');

    this.aimZone = document.getElementById('touch-aim-zone');
    this.aimBase = document.getElementById('touch-aim-base');
    this.aimKnob = document.getElementById('touch-aim-knob');
    this.aimIcon = document.getElementById('touch-aim-icon');

    this.btnAbility = document.getElementById('touch-btn-ability');
    this.abilityPuck = document.getElementById('touch-ability-puck');
    this.abilityIconEl = document.getElementById('touch-ability-icon');
    this.abilityCdMask = document.getElementById('touch-ability-cd-mask');
    this.abilityCdText = document.getElementById('touch-ability-cd-text');

    this.btnSwap = document.getElementById('touch-btn-swap');
    this.btnInteract = document.getElementById('touch-btn-interact');
    this.interactIconEl = document.getElementById('touch-interact-icon');
    this.interactTextEl = document.getElementById('touch-interact-text');

    this.rotateOverlay = document.getElementById('mobile-rotate-overlay');
    this.btnFullscreenLandscape = document.getElementById('btn-mobile-fullscreen');

    this.moveTouchId = null;
    this.moveOrigin = { x: 0, y: 0 };
    this.aimTouchId = null;
    this.aimOrigin = { x: 0, y: 0 };
    this.abilityTouchId = null;
    this.abilityOrigin = { x: 0, y: 0 };

    this.enabled = Boolean(this.input.isTouchDevice);
    this.portraitLocked = false;
    this._bound = false;
    this._lastInteractLabel = '';
    this._moveScale = 1.0;
    this.editorOpen = false;
    this._editorDraft = null;
    this._editorSelectedKey = 'aim';
    this._editorBound = false;

    this.input._onTouchModeChange = (isTouch) => {
      this.enabled = Boolean(isTouch);
      if (this.enabled && !this._bound) this._bindTouch();
      this.syncBodyClasses();
      this.applyTouchLayout();
      this.game._onResize();
      if (this.game.screens?.syncControlModeUI) {
        this.game.screens.syncControlModeUI(this.input.controlMode, this.enabled);
      }
    };

    if (this.enabled) {
      this._bindTouch();
    }
    this._bindRotateOverlay();
    this.syncBodyClasses();
    this.applyTouchLayout();

    window.addEventListener('resize', () => this.syncBodyClasses());
    window.addEventListener('orientationchange', () => {
      setTimeout(() => this.syncBodyClasses(), 80);
    });
  }

  refreshLocalizedUI() {
    this._lastInteractLabel = '';
  }

  _bindRotateOverlay() {
    if (!this.btnFullscreenLandscape) return;
    this.btnFullscreenLandscape.addEventListener('click', async () => {
      try {
        if (!document.fullscreenElement && document.documentElement.requestFullscreen) {
          await document.documentElement.requestFullscreen();
        }
        if (screen.orientation && screen.orientation.lock) {
          await screen.orientation.lock('landscape');
        }
      } catch {
        // iOS Safari or browsers without orientation lock simply ignore and let user rotate physically
      }
      this.syncBodyClasses();
    });
  }

  syncBodyClasses() {
    const isMobile = Boolean(this.enabled);
    const isPortrait = window.innerHeight > window.innerWidth * 1.02;
    this.portraitLocked = isMobile && isPortrait;

    document.body.classList.toggle('is-mobile', isMobile);
    document.body.classList.toggle('is-portrait-lock', this.portraitLocked);
    if (this.game?.syncInputModeBodyClasses) {
      this.game.syncInputModeBodyClasses();
    }

    if (this.rotateOverlay) {
      this.rotateOverlay.classList.toggle('hidden', !this.portraitLocked);
      this.rotateOverlay.setAttribute('aria-hidden', String(!this.portraitLocked));
    }

    if (!isMobile || this.portraitLocked || this.input?.gamepad?.connected) {
      this._releaseAllSticks();
      if (this.root) this.root.classList.add('hidden');
    }
  }

  _releaseAllSticks() {
    this.moveTouchId = null;
    this.aimTouchId = null;
    this.abilityTouchId = null;

    this.input.touchMove.x = 0;
    this.input.touchMove.z = 0;
    this.input.touchMove.mag = 0;

    this.input.touchAim.x = 0;
    this.input.touchAim.z = 0;
    this.input.touchAim.mag = 0;
    this.input.touchAim.active = false;
    this.input.touchAim.isManualDrag = false;
    this.input.touchAim.canceled = false;
    this.input.touchAim.heldTime = 0;

    this.input.touchAbility.x = 0;
    this.input.touchAbility.z = 0;
    this.input.touchAbility.mag = 0;
    this.input.touchAbility.active = false;
    this.input.touchAbility.isManualDrag = false;
    this.input.touchAbility.canceled = false;
    this.input.touchAbility.heldTime = 0;

    if (this.moveBase) {
      this.moveBase.style.transform = `scale(${this._moveScale})`;
      this.moveBase.classList.remove('active');
    }
    if (this.moveKnob) this.moveKnob.style.transform = 'translate(0px, 0px)';
    if (this.aimBase) this.aimBase.classList.remove('active', 'manual-drag', 'canceled');
    if (this.aimKnob) this.aimKnob.style.transform = 'translate(0px, 0px)';
    if (this.btnAbility) this.btnAbility.classList.remove('dragging', 'canceled');
    if (this.abilityPuck) this.abilityPuck.style.transform = 'translate(0px, 0px)';
  }

  _bindTouch() {
    if (this._bound) return;
    this._bound = true;

    const moveMaxR = 46;
    const aimMaxR = 46;
    const abilityMaxR = 52;

    // ==================== 1) TRUE FLOATING LEFT MOVEMENT JOYSTICK ====================
    this.moveZone.addEventListener(
      'touchstart',
      (e) => {
        e.preventDefault();
        this.input.lastTouchTime = performance.now();
        this.game.sound.ensureContext();
        if (this.moveTouchId !== null) return;
        const t = e.changedTouches[0];
        this.moveTouchId = t.identifier;

        // Spawn joystick cleanly wherever the left thumb touches inside the generous left capture zone!
        const rect = this.moveZone.getBoundingClientRect();
        const pad = 48;
        const fx = Math.max(pad, Math.min(Math.max(pad, rect.width - pad), t.clientX - rect.left));
        const fy = Math.max(pad, Math.min(Math.max(pad, rect.height - pad), t.clientY - rect.top));
        this.moveOrigin.x = rect.left + fx;
        this.moveOrigin.y = rect.top + fy;

        if (this.moveBase) {
          this.moveBase.style.left = `${fx}px`;
          this.moveBase.style.top = `${fy}px`;
          this.moveBase.style.transform = `scale(${this._moveScale})`;
          this.moveBase.classList.add('active');
        }
        this._applyMoveStick(t.clientX, t.clientY, moveMaxR);
      },
      { passive: false }
    );

    this.moveZone.addEventListener(
      'touchmove',
      (e) => {
        e.preventDefault();
        for (const t of e.changedTouches) {
          if (t.identifier === this.moveTouchId) {
            this._applyMoveStick(t.clientX, t.clientY, moveMaxR);
          }
        }
      },
      { passive: false }
    );

    const endMove = (e) => {
      for (const t of e.changedTouches) {
        if (t.identifier === this.moveTouchId) {
          this.moveTouchId = null;
          this.input.touchMove.x = 0;
          this.input.touchMove.z = 0;
          this.input.touchMove.mag = 0;
          if (this.moveBase) {
            this.moveBase.style.transform = `scale(${this._moveScale})`;
            this.moveBase.classList.remove('active');
          }
          if (this.moveKnob) this.moveKnob.style.transform = 'translate(0px, 0px)';
        }
      }
    };
    this.moveZone.addEventListener('touchend', endMove);
    this.moveZone.addEventListener('touchcancel', endMove);

    // ==================== 2) HYBRID RIGHT ATTACK STICK (AUTO-AIM TAP + 360° DRAG) ====================
    this.aimZone.addEventListener(
      'touchstart',
      (e) => {
        e.preventDefault();
        this.input.lastTouchTime = performance.now();
        this.game.sound.ensureContext();
        if (this.aimTouchId !== null) return;
        const t = e.changedTouches[0];
        this.aimTouchId = t.identifier;

        // Origin starts at touch point so a quick tap ALWAYS has mag === 0 -> clean Auto-Aim!
        this.aimOrigin.x = t.clientX;
        this.aimOrigin.y = t.clientY;

        this.input.touchAim.active = true;
        this.input.touchAim.justPressed = true;
        this.input.touchAim.heldTime = 0;
        this.input.touchAim.isManualDrag = false;
        this.input.touchAim.canceled = false;
        this.input.touchAim.x = 0;
        this.input.touchAim.z = 0;
        this.input.touchAim.mag = 0;

        if (this.aimBase) this.aimBase.classList.add('active');
        if (this.aimKnob) this.aimKnob.style.transform = 'translate(0px, 0px)';
      },
      { passive: false }
    );

    this.aimZone.addEventListener(
      'touchmove',
      (e) => {
        e.preventDefault();
        for (const t of e.changedTouches) {
          if (t.identifier === this.aimTouchId) {
            this._applyAimStick(t.clientX, t.clientY, aimMaxR);
          }
        }
      },
      { passive: false }
    );

    const endAim = (e) => {
      for (const t of e.changedTouches) {
        if (t.identifier === this.aimTouchId) {
          const ta = this.input.touchAim;
          const wasManual = ta.isManualDrag;
          const wasCanceled = ta.canceled;
          const relAng = Math.atan2(ta.z, ta.x);
          const relMag = ta.mag;

          this.aimTouchId = null;
          ta.active = false;
          ta.heldTime = 0;
          ta.isManualDrag = false;
          ta.canceled = false;
          ta.justReleased = true;
          ta.releaseWasManual = wasManual;
          ta.releaseCanceled = wasCanceled;
          ta.releaseAngle = relAng;
          ta.releaseMag = relMag;

          if (this.aimBase) this.aimBase.classList.remove('active', 'manual-drag', 'canceled');
          if (this.aimKnob) this.aimKnob.style.transform = 'translate(0px, 0px)';
        }
      }
    };
    this.aimZone.addEventListener('touchend', endAim);
    this.aimZone.addEventListener('touchcancel', endAim);

    // ==================== 3) TAP + DRAG DIVINE ABILITY STICK (⚡) ====================
    this.btnAbility.addEventListener(
      'touchstart',
      (e) => {
        e.preventDefault();
        this.input.lastTouchTime = performance.now();
        this.game.sound.ensureContext();
        if (this.abilityTouchId !== null) return;
        const t = e.changedTouches[0];
        this.abilityTouchId = t.identifier;
        this.abilityOrigin.x = t.clientX;
        this.abilityOrigin.y = t.clientY;

        const ab = this.input.touchAbility;
        ab.active = true;
        ab.heldTime = 0;
        ab.isManualDrag = false;
        ab.canceled = false;
        ab.x = 0;
        ab.z = 0;
        ab.mag = 0;

        this.btnAbility.classList.add('dragging');
      },
      { passive: false }
    );

    this.btnAbility.addEventListener(
      'touchmove',
      (e) => {
        e.preventDefault();
        for (const t of e.changedTouches) {
          if (t.identifier === this.abilityTouchId) {
            this._applyAbilityStick(t.clientX, t.clientY, abilityMaxR);
          }
        }
      },
      { passive: false }
    );

    const endAbility = (e) => {
      for (const t of e.changedTouches) {
        if (t.identifier === this.abilityTouchId) {
          const ab = this.input.touchAbility;
          const wasManual = ab.isManualDrag;
          const wasCanceled = ab.canceled;
          const finalX = ab.x;
          const finalZ = ab.z;
          const finalMag = ab.mag;

          this.abilityTouchId = null;
          ab.active = false;
          ab.heldTime = 0;
          ab.isManualDrag = false;
          ab.canceled = false;

          this.btnAbility.classList.remove('dragging', 'canceled');
          if (this.abilityPuck) this.abilityPuck.style.transform = 'translate(0px, 0px)';

          if (!wasCanceled) {
            if (wasManual) {
              const player = this.game.player;
              const arena = this.game.state === GAME_STATES.LOBBY ? this.game.lobby : this.game.dungeon;
              const aimSpec = player.computeMobileAbilityAim(Math.atan2(finalZ, finalX), finalMag, arena);
              this.input.abilityAimOverride = aimSpec;
            } else {
              this.input.abilityAimOverride = null;
            }
            this.input.abilityPressed = true;
          }
        }
      }
    };
    this.btnAbility.addEventListener('touchend', endAbility);
    this.btnAbility.addEventListener('touchcancel', endAbility);

    // ==================== 4) SWAP & CONTEXTUAL INTERACT BUTTONS ====================
    this.btnSwap.addEventListener(
      'touchstart',
      (e) => {
        e.preventDefault();
        this.input.lastTouchTime = performance.now();
        this.input.swapPressed = true;
      },
      { passive: false }
    );

    this.btnInteract.addEventListener(
      'touchstart',
      (e) => {
        e.preventDefault();
        this.input.lastTouchTime = performance.now();
        this.input.interactPressed = true;
      },
      { passive: false }
    );
  }

  _applyMoveStick(clientX, clientY, maxR) {
    const dx = clientX - this.moveOrigin.x;
    const dy = clientY - this.moveOrigin.y;
    const dist = Math.hypot(dx, dy);
    const clamped = Math.min(maxR, dist);
    const ang = Math.atan2(dy, dx);
    const kx = dist > 0.5 ? Math.cos(ang) * clamped : 0;
    const ky = dist > 0.5 ? Math.sin(ang) * clamped : 0;
    if (this.moveKnob) this.moveKnob.style.transform = `translate(${kx}px, ${ky}px)`;
    this.input.touchMove.x = kx / maxR;
    this.input.touchMove.z = ky / maxR;
    this.input.touchMove.mag = clamped / maxR;
  }

  _applyAimStick(clientX, clientY, maxR) {
    const dx = clientX - this.aimOrigin.x;
    const dy = clientY - this.aimOrigin.y;
    const dist = Math.hypot(dx, dy);
    const clamped = Math.min(maxR, dist);
    const mag = clamped / maxR;
    const ang = Math.atan2(dy, dx);
    const kx = dist > 0.5 ? Math.cos(ang) * clamped : 0;
    const ky = dist > 0.5 ? Math.sin(ang) * clamped : 0;
    if (this.aimKnob) this.aimKnob.style.transform = `translate(${kx}px, ${ky}px)`;

    const ta = this.input.touchAim;
    const activeWeapon = this.game.player?.getActiveWeapon?.();
    const isPrecision = isPrecisionReleaseWeapon(activeWeapon);
    const isBow = activeWeapon?.type === 'bow';
    const dragDeadzone = isBow ? 0.14 : DRAG_DEADZONE;

    if (mag >= dragDeadzone) {
      ta.isManualDrag = true;
      ta.canceled = false;
      ta.x = Math.cos(ang) * mag;
      ta.z = Math.sin(ang) * mag;
      ta.mag = mag;
    } else if (ta.isManualDrag) {
      // Returning thumb back into center after dragging a precision weapon cancels cleanly!
      ta.mag = mag;
      ta.canceled = isPrecision && ta.heldTime >= CANCEL_HOLD_TIME && mag < CANCEL_CENTER_MAG;
      if (!ta.canceled && dist > 3.5) {
        ta.x = Math.cos(ang) * Math.max(mag, dragDeadzone);
        ta.z = Math.sin(ang) * Math.max(mag, dragDeadzone);
      }
    }

    if (this.aimBase) {
      this.aimBase.classList.toggle('manual-drag', ta.isManualDrag && !ta.canceled);
      this.aimBase.classList.toggle('canceled', ta.canceled);
    }
  }

  _applyAbilityStick(clientX, clientY, maxR) {
    const dx = clientX - this.abilityOrigin.x;
    const dy = clientY - this.abilityOrigin.y;
    const dist = Math.hypot(dx, dy);
    const clamped = Math.min(maxR, dist);
    const mag = clamped / maxR;
    const ang = Math.atan2(dy, dx);
    const kx = dist > 0.5 ? Math.cos(ang) * clamped : 0;
    const ky = dist > 0.5 ? Math.sin(ang) * clamped : 0;
    if (this.abilityPuck) this.abilityPuck.style.transform = `translate(${kx * 0.52}px, ${ky * 0.52}px)`;

    const ab = this.input.touchAbility;
    if (mag >= DRAG_DEADZONE) {
      ab.isManualDrag = true;
      ab.canceled = false;
      ab.x = Math.cos(ang) * mag;
      ab.z = Math.sin(ang) * mag;
      ab.mag = mag;
    } else if (ab.isManualDrag) {
      ab.mag = mag;
      ab.canceled = ab.heldTime >= CANCEL_HOLD_TIME && mag < CANCEL_CENTER_MAG;
    }
    this.btnAbility.classList.toggle('canceled', ab.canceled);
  }

  syncVisibility(state, hasInteract, options = {}) {
    if (!this.root) return;
    if (!this.enabled || this.portraitLocked || this.input?.gamepad?.connected) {
      if (!this.root.classList.contains('hidden')) this._releaseAllSticks();
      this.root.classList.add('hidden');
      this.root.setAttribute('aria-hidden', 'true');
      return;
    }

    const lobbyRoaming = state === GAME_STATES.LOBBY && options.lobbyPhase === 'roaming';
    const active = state === GAME_STATES.PLAYING || lobbyRoaming;
    const wasHidden = this.root.classList.contains('hidden');
    this.root.classList.toggle('hidden', !active);
    this.root.setAttribute('aria-hidden', String(!active));

    if (!active) {
      if (!wasHidden) this._releaseAllSticks();
      return;
    }

    // Update contextual Interact button (verb + icon)
    this.btnInteract.classList.toggle('hidden', !hasInteract);
    if (hasInteract) {
      const lbl = options.interactLabel || '';
      if (lbl !== this._lastInteractLabel) {
        this._lastInteractLabel = lbl;
        const verb = getShortInteractVerb(lbl);
        if (this.interactIconEl) this.interactIconEl.textContent = verb.icon;
        if (this.interactTextEl) this.interactTextEl.textContent = verb.text;
      }
    }

    // Sync weapon icon on Attack stick & live Divine Ability icon + cooldown on ⚡ button
    const player = this.game.player;
    if (player && player.godConfig) {
      const activeWeapon = player.getActiveWeapon();
      if (this.aimIcon) {
        this.aimIcon.textContent = this.input.touchAim.canceled ? '✕' : getWeaponAttackIcon(activeWeapon);
      }

      const ab = player.godConfig.ability;
      let icon = ab.icon;
      if (player.godId === 'alchemion') {
        const elIcons = { fire: '🔥', ice: '❄️', poison: '☠️', thunder: '⚡' };
        const i1 = elIcons[player.alchemionNextRune] || '🔥';
        if ((player.godConfig.stats?.runeCount || 1) >= 2) {
          const i2 = elIcons[player.alchemionNextRune2] || '❄️';
          icon = `${i1}${i2}`;
        } else {
          icon = i1;
        }
      }

      if (this.abilityIconEl) {
        this.abilityIconEl.textContent = this.input.touchAbility.canceled ? '✕' : icon;
      }

      const onCd = player.abilityCooldown > 0.05;
      const enoughMana = player.mana >= ab.manaCost;
      this.btnAbility.classList.toggle('ready', !onCd && enoughMana);
      this.btnAbility.classList.toggle('cooldown', onCd);
      this.btnAbility.classList.toggle('nomana', !onCd && !enoughMana);

      if (this.abilityCdMask) {
        const ratio = onCd ? Math.max(0, Math.min(1, player.abilityCooldown / Math.max(0.1, player.abilityMaxCooldown))) : 0;
        this.abilityCdMask.style.transform = `scaleY(${ratio.toFixed(3)})`;
      }
      if (this.abilityCdText) {
        if (onCd) {
          this.abilityCdText.textContent = `${player.abilityCooldown.toFixed(1)}s`;
          this.abilityCdText.classList.remove('hidden');
        } else if (!enoughMana) {
          this.abilityCdText.textContent = `${ab.manaCost}✦`;
          this.abilityCdText.classList.remove('hidden');
        } else {
          this.abilityCdText.classList.add('hidden');
        }
      }
    }
  }

  // ==================== CUSTOMIZABLE TOUCH HUD LAYOUT & DRAG-AND-RESIZE EDITOR ====================
  getTouchLayout() {
    const saved = this.game.save?.data?.settings?.touchLayout;
    const base = JSON.parse(JSON.stringify(DEFAULT_TOUCH_LAYOUT));
    if (saved && typeof saved === 'object') {
      if (typeof saved.scale === 'number') base.scale = Math.min(1.45, Math.max(0.7, saved.scale));
      if (typeof saved.opacity === 'number') base.opacity = Math.min(1.0, Math.max(0.4, saved.opacity));
      if (saved.buttons && typeof saved.buttons === 'object') {
        for (const k of Object.keys(base.buttons)) {
          const b = saved.buttons[k];
          if (b && typeof b === 'object') {
            base.buttons[k] = {
              dx: typeof b.dx === 'number' ? Math.max(-500, Math.min(500, Math.round(b.dx))) : 0,
              dy: typeof b.dy === 'number' ? Math.max(-360, Math.min(360, Math.round(b.dy))) : 0,
              scale: typeof b.scale === 'number' ? Math.min(1.5, Math.max(0.65, b.scale)) : 1.0,
            };
          }
        }
      }
    }
    return base;
  }

  applyTouchLayout(layoutOverride = null) {
    const layout = layoutOverride || this.getTouchLayout();
    const globalScale = layout.scale || 1.0;
    const opacity = layout.opacity ?? 0.96;

    const applyToEl = (el, key) => {
      if (!el) return;
      const b = layout.buttons?.[key] || { dx: 0, dy: 0, scale: 1.0 };
      const effScale = Math.max(0.55, Math.min(1.65, globalScale * (b.scale || 1.0)));
      el.style.setProperty('--tc-dx', `${b.dx || 0}px`);
      el.style.setProperty('--tc-dy', `${b.dy || 0}px`);
      el.style.setProperty('--tc-scale', effScale.toFixed(3));
      el.style.opacity = String(opacity);
    };

    const moveB = layout.buttons?.move || { scale: 1.0 };
    this._moveScale = Math.max(0.6, Math.min(1.55, globalScale * (moveB.scale || 1.0)));
    if (this.moveBase) {
      this.moveBase.style.transform = `scale(${this._moveScale})`;
    }

    applyToEl(this.aimZone, 'aim');
    applyToEl(this.btnAbility, 'ability');
    applyToEl(this.btnSwap, 'swap');
    applyToEl(this.btnInteract, 'interact');
  }

  setGlobalTouchScale(scale, persist = true) {
    const clamped = Math.min(1.35, Math.max(0.75, Number(scale) || 1.0));
    const layout = this.getTouchLayout();
    layout.scale = Number(clamped.toFixed(2));
    if (persist && this.game.save) {
      this.game.save.updateSettings({ touchLayout: layout });
    }
    this.applyTouchLayout(layout);
    return layout;
  }

  setGlobalTouchOpacity(opacity, persist = true) {
    const clamped = Math.min(1.0, Math.max(0.45, Number(opacity) || 0.96));
    const layout = this.getTouchLayout();
    layout.opacity = Number(clamped.toFixed(2));
    if (persist && this.game.save) {
      this.game.save.updateSettings({ touchLayout: layout });
    }
    this.applyTouchLayout(layout);
    return layout;
  }

  resetTouchLayout(persist = true) {
    const fresh = JSON.parse(JSON.stringify(DEFAULT_TOUCH_LAYOUT));
    if (persist && this.game.save) {
      this.game.save.updateSettings({ touchLayout: fresh });
    }
    this.applyTouchLayout(fresh);
    return fresh;
  }

  openLayoutEditor() {
    const overlay = document.getElementById('touch-hud-editor');
    if (!overlay) return;
    this.editorOpen = true;
    this._editorDraft = this.getTouchLayout();
    this._editorSelectedKey = 'aim';
    this._bindEditorEvents();
    overlay.classList.remove('hidden');
    this._renderEditorDraft();
  }

  closeLayoutEditor(saveChanges = false) {
    const overlay = document.getElementById('touch-hud-editor');
    if (saveChanges && this._editorDraft && this.game.save) {
      this.game.save.updateSettings({ touchLayout: this._editorDraft });
      this.applyTouchLayout(this._editorDraft);
      if (this.game.screens?.syncTouchLayoutUI) {
        this.game.screens.syncTouchLayoutUI(this._editorDraft);
      }
    } else {
      this.applyTouchLayout();
    }
    this.editorOpen = false;
    this._editorDraft = null;
    overlay?.classList.add('hidden');
  }

  _getEditorControlLabel(key) {
    const en = isEnglish();
    switch (key) {
      case 'move':
        return en ? '🕹️ Left Joystick (Size)' : '🕹️ Joystick Izquierdo (Tamaño)';
      case 'aim':
        return en ? '🎯 Attack / Aim Stick' : '🎯 Botón Atacar / Apuntar';
      case 'ability':
        return en ? '⚡ Divine Ability' : '⚡ Habilidad Divina';
      case 'swap':
        return en ? '⇄ Swap Weapon' : '⇄ Cambiar Arma';
      case 'interact':
        return en ? '🤝 Interact Button' : '🤝 Botón Interactuar';
      default:
        return key;
    }
  }

  _renderEditorDraft() {
    const overlay = document.getElementById('touch-hud-editor');
    if (!overlay || !this._editorDraft) return;
    const d = this._editorDraft;
    const selKey = this._editorSelectedKey || 'aim';
    const selBtn = d.buttons[selKey] || { dx: 0, dy: 0, scale: 1.0 };

    const nameEl = document.getElementById('touch-ed-selected-name');
    if (nameEl) nameEl.textContent = this._getEditorControlLabel(selKey);

    const scaleInput = document.getElementById('touch-ed-btn-scale');
    const scaleVal = document.getElementById('touch-ed-btn-scale-val');
    const pct = Math.round((selBtn.scale || 1.0) * 100);
    if (scaleInput) scaleInput.value = String(pct);
    if (scaleVal) scaleVal.textContent = `${pct}%`;

    const opInput = document.getElementById('touch-ed-opacity');
    const opVal = document.getElementById('touch-ed-opacity-val');
    const opPct = Math.round((d.opacity ?? 0.96) * 100);
    if (opInput) opInput.value = String(opPct);
    if (opVal) opVal.textContent = `${opPct}%`;

    overlay.querySelectorAll('.touch-ed-node').forEach((node) => {
      const k = node.dataset.edKey;
      const b = d.buttons[k] || { dx: 0, dy: 0, scale: 1.0 };
      const effScale = Math.max(0.55, Math.min(1.65, (d.scale || 1.0) * (b.scale || 1.0)));
      node.style.transform = `translate3d(${b.dx || 0}px, ${b.dy || 0}px, 0) scale(${effScale.toFixed(3)})`;
      node.style.opacity = String(d.opacity ?? 0.96);
      node.classList.toggle('selected', k === selKey);
    });
  }

  _bindEditorEvents() {
    if (this._editorBound) return;
    this._editorBound = true;

    const overlay = document.getElementById('touch-hud-editor');
    if (!overlay) return;

    document.getElementById('touch-ed-btn-scale')?.addEventListener('input', (e) => {
      if (!this._editorDraft) return;
      const pct = Math.max(65, Math.min(145, Number(e.target.value) || 100));
      const b = this._editorDraft.buttons[this._editorSelectedKey];
      if (b) {
        b.scale = Number((pct / 100).toFixed(2));
        this._renderEditorDraft();
      }
    });

    document.getElementById('touch-ed-opacity')?.addEventListener('input', (e) => {
      if (!this._editorDraft) return;
      const pct = Math.max(45, Math.min(100, Number(e.target.value) || 96));
      this._editorDraft.opacity = Number((pct / 100).toFixed(2));
      this._renderEditorDraft();
    });

    document.getElementById('btn-touch-ed-reset')?.addEventListener('click', () => {
      this.game.sound?.playUiClick?.();
      this._editorDraft = JSON.parse(JSON.stringify(DEFAULT_TOUCH_LAYOUT));
      this._renderEditorDraft();
    });

    document.getElementById('btn-touch-ed-cancel')?.addEventListener('click', () => {
      this.game.sound?.playUiClick?.();
      this.closeLayoutEditor(false);
    });

    document.getElementById('btn-touch-ed-save')?.addEventListener('click', () => {
      this.game.sound?.playUpgrade?.();
      this.closeLayoutEditor(true);
    });

    // Pointer-based smooth Drag & Select on every draggable preview node (works with Touch AND Mouse!)
    let dragKey = null;
    let startClientX = 0;
    let startClientY = 0;
    let startDx = 0;
    let startDy = 0;

    overlay.querySelectorAll('.touch-ed-node').forEach((node) => {
      node.addEventListener('pointerdown', (e) => {
        if (!this._editorDraft) return;
        e.preventDefault();
        e.stopPropagation();
        const k = node.dataset.edKey;
        this._editorSelectedKey = k;
        this._renderEditorDraft();

        // Left floating joystick spawns wherever thumb touches, so only right-side controls move position (move scales size!)
        if (k === 'move') return;

        dragKey = k;
        startClientX = e.clientX;
        startClientY = e.clientY;
        startDx = this._editorDraft.buttons[k]?.dx || 0;
        startDy = this._editorDraft.buttons[k]?.dy || 0;
        try {
          node.setPointerCapture(e.pointerId);
        } catch {
          // Ignore pointer capture errors
        }
      });

      node.addEventListener('pointermove', (e) => {
        if (!dragKey || dragKey !== node.dataset.edKey || !this._editorDraft) return;
        e.preventDefault();
        const rawDx = startDx + (e.clientX - startClientX);
        const rawDy = startDy + (e.clientY - startClientY);
        const maxLeft = -Math.max(140, Math.round(window.innerWidth * 0.62));
        const maxUp = -Math.max(110, Math.round(window.innerHeight * 0.62));
        this._editorDraft.buttons[dragKey].dx = Math.round(Math.max(maxLeft, Math.min(90, rawDx)));
        this._editorDraft.buttons[dragKey].dy = Math.round(Math.max(maxUp, Math.min(90, rawDy)));
        this._renderEditorDraft();
      });

      const endDrag = () => {
        dragKey = null;
      };
      node.addEventListener('pointerup', endDrag);
      node.addEventListener('pointercancel', endDrag);
    });
  }
}
