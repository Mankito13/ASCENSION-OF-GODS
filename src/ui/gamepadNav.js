// Console-Grade 2D Spatial Focus & Gamepad UI Navigator
// Enables 100% controller navigation across Title, Lobby Panoramic/Medallions,
// God Quick Card, Tabbed Stele, Dialogues, Settings, Account, Store, and ALL Modals.
// - D-Pad / Left Stick: 2D spatial focus + slider value adjustment
// - A: Confirm / Click / Advance Dialogue
// - B: Back / Close topmost modal or panel
// - LB / RB: Switch tabs in active modal / stele
// - Start: Toggle Pause / Settings
// - Back / View: Toggle Lobby God Drawer

import { GAME_STATES } from '../core/constants.js';

const FOCUSABLE_SELECTOR = [
  'button:not(:disabled):not([aria-hidden="true"])',
  'input[type="range"]:not(:disabled)',
  'input[type="text"]:not(:disabled)',
  'input[type="email"]:not(:disabled)',
  'input[type="password"]:not(:disabled)',
  'textarea:not(:disabled)',
  '[role="tab"]:not(:disabled)',
  '.god-orb-btn:not(:disabled)',
  '.blessing-card:not(:disabled)',
  '.codex-weapon-card:not(:disabled)',
].join(', ');

const TAB_BAR_SELECTORS = [
  '.pause-tab-btn',
  '.account-tab-btn',
  '.store-tab-btn',
  '.bp-tab-btn',
  '.stele-tab-btn',
  '.codex-tab-btn',
  '.auth-mode-btn',
];

function isElementVisible(el) {
  if (!el || !el.isConnected) return false;
  if (el.disabled) return false;
  if (el.closest('.hidden')) return false;
  const style = window.getComputedStyle(el);
  if (style.display === 'none' || style.visibility === 'hidden' || Number(style.opacity) === 0) return false;
  const rect = el.getBoundingClientRect();
  return rect.width >= 6 && rect.height >= 6;
}

export class GamepadUINavigator {
  constructor(game, input) {
    this.game = game;
    this.input = input;
    this.focusedEl = null;
    this._lastScopeId = '';
    this._repeatDirX = 0;
    this._repeatDirY = 0;
    this._repeatTimer = 0;
    this._hadInitialDelay = false;
  }

  /**
   * Returns true when a UI overlay/screen owns Gamepad inputs (suppressing gameplay attack/move).
   */
  isUIModeActive() {
    return Boolean(this._resolveActiveScope());
  }

  _resolveActiveScope() {
    const g = this.game;
    const byId = (id) => {
      const el = document.getElementById(id);
      return el && !el.classList.contains('hidden') && window.getComputedStyle(el).display !== 'none' ? el : null;
    };

    // Priority 1: Touch HUD Layout Editor
    const touchEd = byId('touch-hud-editor');
    if (touchEd) return { id: 'touch-hud-editor', root: touchEd, preferred: '#btn-touch-ed-save' };

    // Priority 2: Top-layer overlays
    const rewardClaim = byId('modal-reward-claim');
    if (rewardClaim) return { id: 'modal-reward-claim', root: rewardClaim, preferred: '#btn-reward-claim-ok' };
    const wskinPrompt = byId('modal-weapon-skin-prompt');
    if (wskinPrompt) return { id: 'modal-weapon-skin-prompt', root: wskinPrompt, preferred: '#btn-wskin-prompt-apply' };
    const preview3d = byId('modal-3d-preview');
    if (preview3d) return { id: 'modal-3d-preview', root: preview3d, preferred: '#btn-preview-3d-close' };
    const bpRules = byId('modal-bp-rules');
    if (bpRules) return { id: 'modal-bp-rules', root: bpRules, preferred: '#btn-bp-rules-close' };
    const conflict = byId('modal-cloud-conflict');
    if (conflict) return { id: 'modal-cloud-conflict', root: conflict, preferred: '.btn-primary' };
    const adSim = byId('modal-ad-simulator');
    if (adSim) return { id: 'modal-ad-simulator', root: adSim, preferred: '#btn-ad-sim-cancel' };
    const revive = byId('modal-revive');
    if (revive) return { id: 'modal-revive', root: revive, preferred: '#btn-revive-ad' };
    const endgame = byId('modal-endgame');
    if (endgame) return { id: 'modal-endgame', root: endgame, preferred: '#btn-endgame-lobby' };

    // Priority 3: Global overlays (Battle Pass / Store / Account / Pause-Settings)
    const bp = byId('modal-battle-pass');
    if (bp) return { id: 'modal-battle-pass', root: bp, preferred: '.bp-tab-btn.active' };
    const store = byId('modal-store');
    if (store) return { id: 'modal-store', root: store, preferred: '.store-tab-btn.active' };
    const account = byId('modal-account');
    if (account) return { id: 'modal-account', root: account, preferred: '.account-tab-btn.active' };
    const pause = byId('modal-pause');
    if (pause) return { id: 'modal-pause', root: pause, preferred: '.pause-tab-btn.active' };

    // Priority 4: Run interaction modals
    const blessing = byId('modal-blessing');
    if (blessing) return { id: 'modal-blessing', root: blessing, preferred: '.blessing-card' };
    const chest = byId('modal-chest');
    if (chest) return { id: 'modal-chest', root: chest, preferred: '#btn-chest-swap' };
    const altar = byId('modal-altar');
    if (altar) return { id: 'modal-altar', root: altar, preferred: '.btn-primary' };

    // Priority 5: Lobby modals
    const codexDetail = byId('codex-detail-overlay');
    if (codexDetail) return { id: 'codex-detail-overlay', root: codexDetail, preferred: '#btn-codex-detail-close' };
    const lobbyModalIds = [
      ['modal-weapon-codex', '.codex-tab-btn.active'],
      ['modal-pet-garden', '.btn-primary'],
      ['modal-pet-tree', '.btn-primary'],
      ['modal-forger', '.btn-primary'],
      ['modal-prayer', '.btn-primary'],
      ['modal-difficulty', '.btn-primary'],
      ['modal-chronicles', '.btn-primary'],
      ['modal-merchant-lobby', '#btn-merchant-close'],
    ];
    for (const [id, pref] of lobbyModalIds) {
      const el = byId(id);
      if (el) return { id, root: el, preferred: pref };
    }

    // Priority 6: Lobby God Dialogue / Stele / Quick Card
    if (g.state === GAME_STATES.LOBBY && g.lobbyInspectedGodId) {
      const dlg = byId('lobby-dialogue-band');
      if (dlg) return { id: 'lobby-dialogue-band', root: dlg, preferred: '#btn-ldlg-next' };
      const stele = byId('lobby-god-panel');
      if (stele) return { id: 'lobby-god-panel', root: stele, preferred: '#btn-lobby-choose-god' };
      const quick = byId('lobby-god-quick-card');
      if (quick) return { id: 'lobby-god-quick-card', root: quick, preferred: '#btn-lqc-choose' };
    }

    // Priority 7: Lobby Panoramic Overview (God drawer + top controls)
    if (g.state === GAME_STATES.LOBBY && g.lobbyPhase === 'overview') {
      const lobbyScreen = byId('screen-lobby');
      if (lobbyScreen) {
        return {
          id: 'lobby-overview',
          root: lobbyScreen,
          preferred: g.lobbyDrawerOpen ? '.god-orb-btn.selected, .god-orb-btn' : '#btn-lobby-god-drawer',
        };
      }
    }

    // Priority 8: Title / Sanctuary screen
    if (g.state === GAME_STATES.TITLE) {
      const titleScreen = byId('screen-title');
      if (titleScreen) return { id: 'screen-title', root: titleScreen, preferred: '#btn-play-title' };
    }

    return null;
  }

  clearFocus() {
    if (this.focusedEl) {
      this.focusedEl.classList.remove('gp-focused');
      this.focusedEl = null;
    }
    this._lastScopeId = '';
  }

  _setFocus(el) {
    if (this.focusedEl === el) return;
    if (this.focusedEl) {
      this.focusedEl.classList.remove('gp-focused');
    }
    this.focusedEl = el || null;
    if (this.focusedEl) {
      this.focusedEl.classList.add('gp-focused');
      try {
        this.focusedEl.scrollIntoView({ block: 'nearest', inline: 'nearest', behavior: 'smooth' });
      } catch {
        // Ignore scroll errors on detached elements
      }
    }
  }

  _getFocusables(root) {
    if (!root) return [];
    const list = Array.from(root.querySelectorAll(FOCUSABLE_SELECTOR));
    return list.filter(isElementVisible);
  }

  update(dt) {
    const gp = this.input?.gamepad;
    if (!gp || !gp.connected || !gp.active) {
      if (this.focusedEl) this.clearFocus();
      return;
    }

    const scope = this._resolveActiveScope();
    if (!scope) {
      if (this.focusedEl) this.clearFocus();
      return;
    }

    const focusables = this._getFocusables(scope.root);

    // Ensure a valid visible element is focused whenever scope opens or DOM re-renders
    if (scope.id !== this._lastScopeId || !this.focusedEl || !focusables.includes(this.focusedEl)) {
      this._lastScopeId = scope.id;
      let nextEl = null;
      if (scope.preferred) {
        const pref = scope.root.querySelector(scope.preferred);
        if (pref && focusables.includes(pref)) nextEl = pref;
      }
      if (!nextEl) nextEl = focusables[0] || null;
      this._setFocus(nextEl);
    }

    // Handle Start button inside UI overlays (close Pause/Settings cleanly)
    if (gp.uiStartPressed) {
      this._handleBack(scope);
      return;
    }

    // Handle Select/View in Lobby Overview to toggle God Medallions Drawer
    if (gp.uiSelectPressed && scope.id === 'lobby-overview') {
      document.getElementById('btn-lobby-god-drawer')?.click();
      return;
    }

    // Handle B (Back / Cancel)
    if (gp.uiCancelPressed) {
      this._handleBack(scope);
      return;
    }

    // Handle LB / RB (Switch Tabs in active modal/stele)
    if (gp.uiTabPrevPressed || gp.uiTabNextPressed) {
      const dir = gp.uiTabNextPressed ? 1 : -1;
      if (this._cycleTabs(scope.root, dir)) {
        return;
      }
    }

    // Handle A (Confirm / Click)
    if (gp.uiConfirmPressed) {
      if (this.focusedEl && isElementVisible(this.focusedEl)) {
        if (this.focusedEl.tagName === 'INPUT' && this.focusedEl.type !== 'range') {
          this.focusedEl.focus();
        } else if (this.focusedEl.tagName === 'TEXTAREA') {
          this.focusedEl.focus();
        } else {
          this.focusedEl.click();
        }
      }
      return;
    }

    // Directional navigation (D-Pad + Left Stick with initial delay & smooth repeat)
    const dirX = Math.abs(gp.navX) >= 0.48 ? (gp.navX > 0 ? 1 : -1) : 0;
    const dirY = Math.abs(gp.navY) >= 0.48 ? (gp.navY > 0 ? 1 : -1) : 0;

    if (dirX === 0 && dirY === 0) {
      this._repeatDirX = 0;
      this._repeatDirY = 0;
      this._repeatTimer = 0;
      this._hadInitialDelay = false;
      return;
    }

    const dirChanged = dirX !== this._repeatDirX || dirY !== this._repeatDirY;
    let shouldStep = false;
    if (dirChanged) {
      this._repeatDirX = dirX;
      this._repeatDirY = dirY;
      this._repeatTimer = 0;
      this._hadInitialDelay = false;
      shouldStep = true;
    } else {
      this._repeatTimer += dt;
      const threshold = this._hadInitialDelay ? 0.11 : 0.25;
      if (this._repeatTimer >= threshold) {
        this._repeatTimer = 0;
        this._hadInitialDelay = true;
        shouldStep = true;
      }
    }

    if (!shouldStep || !focusables.length) return;

    // Special case: Range Slider adjustment with Left / Right!
    if (this.focusedEl?.tagName === 'INPUT' && this.focusedEl.type === 'range' && dirX !== 0 && dirY === 0) {
      const min = Number(this.focusedEl.min || 0);
      const max = Number(this.focusedEl.max || 100);
      const rawStep = Number(this.focusedEl.step || 1);
      const delta = (rawStep > 1 ? rawStep : Math.max(1, Math.round((max - min) / 20))) * dirX;
      const nextVal = Math.max(min, Math.min(max, Number(this.focusedEl.value) + delta));
      if (nextVal !== Number(this.focusedEl.value)) {
        this.focusedEl.value = String(nextVal);
        this.focusedEl.dispatchEvent(new Event('input', { bubbles: true }));
        this.focusedEl.dispatchEvent(new Event('change', { bubbles: true }));
      }
      return;
    }

    const nextTarget = this._findSpatialNeighbor(this.focusedEl, focusables, dirX, dirY);
    if (nextTarget && nextTarget !== this.focusedEl) {
      this._setFocus(nextTarget);
      this.game.sound?.playUiHover?.();
    }
  }

  _findSpatialNeighbor(current, candidates, dirX, dirY) {
    if (!current || !candidates.includes(current)) return candidates[0] || null;
    const cr = current.getBoundingClientRect();
    const cx = cr.left + cr.width * 0.5;
    const cy = cr.top + cr.height * 0.5;

    let best = null;
    let bestScore = Infinity;

    for (const el of candidates) {
      if (el === current) continue;
      const r = el.getBoundingClientRect();
      const ex = r.left + r.width * 0.5;
      const ey = r.top + r.height * 0.5;
      const vx = ex - cx;
      const vy = ey - cy;

      // Primary axis distance and perpendicular offset
      let primary = 0;
      let cross = 0;
      if (dirX !== 0 && dirY === 0) {
        primary = vx * dirX;
        cross = Math.abs(vy);
      } else if (dirY !== 0 && dirX === 0) {
        primary = vy * dirY;
        cross = Math.abs(vx);
      } else {
        const len = Math.hypot(dirX, dirY);
        const nx = dirX / len;
        const ny = dirY / len;
        primary = vx * nx + vy * ny;
        cross = Math.abs(-vy * nx + vx * ny);
      }

      if (primary <= 4) continue;
      // Favor aligned elements cleanly while still allowing jumping between uneven rows/columns
      const score = primary + cross * 2.15;
      if (score < bestScore) {
        bestScore = score;
        best = el;
      }
    }

    if (best) return best;

    // Gentle fallback wrap along DOM order if pressed Left/Right/Up/Down at an edge
    const idx = candidates.indexOf(current);
    const step = dirX > 0 || dirY > 0 ? 1 : -1;
    return candidates[(idx + step + candidates.length) % candidates.length];
  }

  _cycleTabs(root, dir) {
    for (const sel of TAB_BAR_SELECTORS) {
      const tabs = Array.from(root.querySelectorAll(sel)).filter(isElementVisible);
      if (tabs.length >= 2) {
        const curIdx = Math.max(0, tabs.findIndex((t) => t.classList.contains('active')));
        const nextTab = tabs[(curIdx + dir + tabs.length) % tabs.length];
        if (nextTab) {
          nextTab.click();
          this._setFocus(nextTab);
          return true;
        }
      }
    }
    return false;
  }

  _handleBack(scope) {
    const g = this.game;
    this.game.sound?.playUiClick?.();

    switch (scope.id) {
      case 'touch-hud-editor':
        document.getElementById('btn-touch-ed-cancel')?.click();
        return;
      case 'modal-reward-claim':
        g.screens?.seasonUI?.closeRewardClaimModal?.();
        return;
      case 'modal-weapon-skin-prompt':
        g.screens?.seasonUI?.closeWeaponSkinPrompt?.();
        return;
      case 'modal-3d-preview':
        g.screens?.close3DPreviewModal?.();
        return;
      case 'modal-bp-rules':
        document.getElementById('modal-bp-rules')?.classList.add('hidden');
        return;
      case 'modal-battle-pass':
        g.closeBattlePassOverlay();
        return;
      case 'modal-store':
        g.closeStoreOverlay();
        return;
      case 'modal-account':
        g.closeAccountOverlay();
        return;
      case 'modal-pause':
        if (g.settingsOverlayOpen) g.closeSettingsOverlay();
        else if (g.state === GAME_STATES.PAUSED) g.togglePause();
        return;
      case 'modal-chest':
        g.screens.closeChestModal();
        return;
      case 'modal-altar':
        g.screens.closeAltarModal();
        return;
      case 'codex-detail-overlay':
        g.screens.closeWeaponCodexDetail();
        return;
      case 'modal-weapon-codex':
      case 'modal-pet-garden':
      case 'modal-pet-tree':
      case 'modal-forger':
      case 'modal-prayer':
      case 'modal-difficulty':
      case 'modal-chronicles':
      case 'modal-merchant-lobby':
        g.screens.closeLobbyModal();
        return;
      case 'lobby-god-panel':
        if (g.lobbyPhase === 'overview') {
          g.inspectLobbyGod(g.lobbyInspectedGodId, 'quick');
        } else {
          g.closeLobbyGodPanel();
        }
        return;
      case 'lobby-god-quick-card':
      case 'lobby-dialogue-band':
        g.closeLobbyGodPanel();
        return;
      case 'lobby-overview':
        if (g.lobbyDrawerOpen) {
          g.lobbyDrawerOpen = false;
          g.screens.renderLobby();
        } else {
          g.enterTitle();
        }
        return;
      case 'modal-ad-simulator':
        document.getElementById('btn-ad-sim-cancel')?.click();
        return;
      case 'modal-revive':
        document.getElementById('btn-revive-decline')?.click();
        return;
      default:
        return;
    }
  }
}
