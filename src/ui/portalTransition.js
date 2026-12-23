// Portal Transition Themes & Runic Dimensional Tunnel Overlay Controller
// Supports all 10 Biomes + Infinite Tower + Secret Tier 4 Crucible + Golden Victory Portal.

export const PORTAL_THEMES = {
  // 10 Biome Arrival Themes (matches each realm's iconic color palette & emblem!)
  olympus: {
    icon: '☀️',
    primary: '#ffd15c',
    secondary: '#48cae4',
    glow: 'rgba(255, 209, 92, 0.58)',
    hexPrimary: 0xffd15c,
    hexSecondary: 0x48cae4,
  },
  boreas_peaks: {
    icon: '❄️',
    primary: '#7ef5ff',
    secondary: '#36a8e0',
    glow: 'rgba(126, 245, 255, 0.58)',
    hexPrimary: 0x7ef5ff,
    hexSecondary: 0x36a8e0,
  },
  anubis_dunes: {
    icon: '🏺',
    primary: '#f2b84b',
    secondary: '#3cc7e8',
    glow: 'rgba(242, 184, 75, 0.58)',
    hexPrimary: 0xf2b84b,
    hexSecondary: 0x3cc7e8,
  },
  sporewood: {
    icon: '🌿',
    primary: '#63e6be',
    secondary: '#9d7bf2',
    glow: 'rgba(99, 230, 190, 0.55)',
    hexPrimary: 0x63e6be,
    hexSecondary: 0x9d7bf2,
  },
  soul_necropolis: {
    icon: '💀',
    primary: '#5cf2c8',
    secondary: '#9d7bf2',
    glow: 'rgba(92, 242, 200, 0.55)',
    hexPrimary: 0x5cf2c8,
    hexSecondary: 0x9d7bf2,
  },
  atlantis_depths: {
    icon: '🔱',
    primary: '#63f5d0',
    secondary: '#1c86ba',
    glow: 'rgba(99, 245, 208, 0.58)',
    hexPrimary: 0x63f5d0,
    hexSecondary: 0x1c86ba,
  },
  obsidian_forge: {
    icon: '🔥',
    primary: '#ff8a3d',
    secondary: '#ff3b30',
    glow: 'rgba(255, 138, 61, 0.62)',
    hexPrimary: 0xff8a3d,
    hexSecondary: 0xff3b30,
  },
  cyber_nexus: {
    icon: '⚡',
    primary: '#4ceeff',
    secondary: '#ff4fd8',
    glow: 'rgba(255, 79, 216, 0.62)',
    hexPrimary: 0x4ceeff,
    hexSecondary: 0xff4fd8,
  },
  crimson_shrine: {
    icon: '⛩️',
    primary: '#f28db2',
    secondary: '#f2c14e',
    glow: 'rgba(242, 141, 178, 0.60)',
    hexPrimary: 0xf28db2,
    hexSecondary: 0xf2c14e,
  },
  unstable_crucible: {
    icon: '⚗️',
    primary: '#3ef0be',
    secondary: '#c77dff',
    glow: 'rgba(199, 125, 255, 0.65)',
    hexPrimary: 0x3ef0be,
    hexSecondary: 0xc77dff,
  },
  celestial_bloom: {
    icon: '🌸',
    primary: '#ff70a6',
    secondary: '#f5c85b',
    glow: 'rgba(255, 112, 166, 0.68)',
    hexPrimary: 0xff70a6,
    hexSecondary: 0xf5c85b,
  },

  // Special Portal Variants
  tower: {
    icon: '🗼',
    primary: '#c77dff',
    secondary: '#63e6be',
    glow: 'rgba(199, 125, 255, 0.66)',
    hexPrimary: 0xc77dff,
    hexSecondary: 0x63e6be,
  },
  tier4: {
    icon: '⚗️',
    primary: '#3ef0be',
    secondary: '#c77dff',
    glow: 'rgba(62, 240, 190, 0.65)',
    hexPrimary: 0x3ef0be,
    hexSecondary: 0xc77dff,
  },
  bloom_tier4: {
    icon: '🌸',
    primary: '#ff70a6',
    secondary: '#f5c85b',
    glow: 'rgba(255, 112, 166, 0.68)',
    hexPrimary: 0xff70a6,
    hexSecondary: 0xf5c85b,
  },
  victory: {
    icon: '👑',
    primary: '#ffe066',
    secondary: '#ff9f1c',
    glow: 'rgba(255, 224, 102, 0.72)',
    hexPrimary: 0xffe066,
    hexSecondary: 0xff9f1c,
  },
  tutorial: {
    icon: '🎓',
    primary: '#ffe066',
    secondary: '#4cc9f0',
    glow: 'rgba(76, 201, 240, 0.66)',
    hexPrimary: 0xffe066,
    hexSecondary: 0x4cc9f0,
  },
  default: {
    icon: '🌀',
    primary: '#63e6be',
    secondary: '#4cc9f0',
    glow: 'rgba(99, 230, 190, 0.58)',
    hexPrimary: 0x63e6be,
    hexSecondary: 0x4cc9f0,
  },
};

export function getPortalTheme(variant = 'default', destBiomeId = null) {
  if (variant === 'victory') return PORTAL_THEMES.victory;
  if (variant === 'bloom_tier4') return PORTAL_THEMES.bloom_tier4;
  if (variant === 'tier4') return PORTAL_THEMES.tier4;
  if (variant === 'tutorial') return PORTAL_THEMES.tutorial;
  if (variant === 'tower') {
    const base = PORTAL_THEMES.tower;
    const b = destBiomeId ? PORTAL_THEMES[destBiomeId] : null;
    return b
      ? {
          ...base,
          icon: '🗼',
          secondary: b.primary,
          hexSecondary: b.hexPrimary,
        }
      : base;
  }
  if (destBiomeId && PORTAL_THEMES[destBiomeId]) {
    return PORTAL_THEMES[destBiomeId];
  }
  return PORTAL_THEMES.default;
}

export class PortalTunnelOverlay {
  constructor() {
    this.root = document.getElementById('portal-tunnel-overlay');
    this.realmCard = document.getElementById('pt-realm-card');
    this.realmIcon = document.getElementById('pt-realm-icon');
    this.realmEyebrow = document.getElementById('pt-realm-eyebrow');
    this.realmTitle = document.getElementById('pt-realm-title');
    this.realmSub = document.getElementById('pt-realm-sub');
    this.floorPill = document.getElementById('pt-floor-pill');
  }

  _applyTheme(theme, variant = 'default') {
    if (!this.root) return;
    this.root.style.setProperty('--pt-primary', theme.primary);
    this.root.style.setProperty('--pt-secondary', theme.secondary);
    this.root.style.setProperty('--pt-glow', theme.glow);
    this.root.dataset.variant = variant || 'default';
  }

  setCover(alpha = 0) {
    if (!this.root) return;
    const clamped = Math.max(0, Math.min(1, Number(alpha) || 0));
    this.root.style.setProperty('--pt-cover', clamped.toFixed(3));
  }

  /**
   * Starts subtle edge vignette while the 3D vortex absorbs the player.
   */
  beginEnter({ theme, variant = 'default', showRealmCard = false, eyebrow = '', title = '', subtitle = '', floorBadge = '' }) {
    if (!this.root) return;
    this._applyTheme(theme, variant);
    this.setCover(0);

    if (this.realmCard) {
      this.realmCard.classList.toggle('hidden', !showRealmCard);
      if (showRealmCard) {
        if (this.realmIcon) this.realmIcon.textContent = theme.icon || '🌀';
        if (this.realmEyebrow) this.realmEyebrow.textContent = eyebrow || '';
        if (this.realmTitle) this.realmTitle.textContent = title || '';
        if (this.realmSub) {
          this.realmSub.textContent = subtitle || '';
          this.realmSub.classList.toggle('hidden', !subtitle);
        }
      }
    }

    if (this.floorPill) {
      const showPill = !showRealmCard && Boolean(floorBadge);
      this.floorPill.textContent = floorBadge || '';
      this.floorPill.classList.toggle('hidden', !showPill);
    }

    this.root.classList.remove('hidden', 'phase-tunnel', 'phase-exit');
    // Force reflow so keyframe transitions restart cleanly on every jump
    void this.root.offsetWidth;
    this.root.classList.add('phase-enter');
  }

  /**
   * Engages the full perspective Runic Dimensional Tunnel (covers screen during map swap).
   */
  enterTunnel() {
    if (!this.root) return;
    this.setCover(1);
    this.root.classList.remove('hidden', 'phase-enter', 'phase-exit');
    this.root.classList.add('phase-tunnel');
  }

  /**
   * Triggers the radial exit flash revealing the new arrival room & 3D arrival vortex!
   */
  triggerExitBurst() {
    if (!this.root) return;
    this.setCover(0);
    this.root.classList.remove('phase-enter', 'phase-tunnel');
    this.root.classList.add('phase-exit');
  }

  /**
   * Immediately hides and resets the portal tunnel overlay.
   */
  hide() {
    if (!this.root) return;
    this.setCover(0);
    this.root.classList.remove('phase-enter', 'phase-tunnel', 'phase-exit');
    this.root.classList.add('hidden');
  }
}
