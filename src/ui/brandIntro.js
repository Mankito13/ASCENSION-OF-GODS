// DYLTEC Games Minimalist 2.2s Studio Splash Intro (Vector SVG DT Emblem)
// Anatomy (Non-Skippable · 2200ms total):
//   [0.0s – 0.6s] Smooth reveal & crisp angular stroke-draw of the DT emblem over Deep Void (#0B0E14)
//   [0.6s – 1.5s] Emblem settles & "DYLTEC GAMES" fades gently upward with wide technical tracking
//   [1.2s – 1.8s] Precision titanium sheen + whisper-subtle Cyber Cyan (#00E5FF) / Amber (#FF9100) edge glint (95% monochrome)
//   [1.8s – 2.2s] Rapid fade-out straight into Ascension of Gods
// Supports both Dark Theme ('dark', default) and Light Monochrome Theme ('light', reusable for future games).

export const BRAND_INTRO_DURATION_MS = 2200;

export function buildDyltecEmblemSvg(uid = 'intro') {
  return `
    <svg class="dyltec-emblem-svg" viewBox="0 0 240 220" width="176" height="162" fill="none" aria-hidden="true">
      <defs>
        <!-- Crisp titanium metallic gradient for 95% sober white/silver body -->
        <linearGradient id="dt-titanium-${uid}" x1="20" y1="20" x2="220" y2="200" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stop-color="#FFFFFF" />
          <stop offset="52%" stop-color="#E4E9F0" />
          <stop offset="100%" stop-color="#A0AAB8" />
        </linearGradient>

        <!-- Light theme monochrome gradient -->
        <linearGradient id="dt-obsidian-${uid}" x1="20" y1="20" x2="220" y2="200" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stop-color="#11161F" />
          <stop offset="100%" stop-color="#0B0E14" />
        </linearGradient>

        <!-- Micro-sheen light sweep across beveled edges (1.2s - 1.8s) -->
        <linearGradient id="dt-sheen-${uid}" x1="0" y1="0" x2="1" y2="0.35">
          <stop offset="0%" stop-color="#FFFFFF" stop-opacity="0" />
          <stop offset="38%" stop-color="#00E5FF" stop-opacity="0.24" />
          <stop offset="50%" stop-color="#FFFFFF" stop-opacity="0.95" />
          <stop offset="62%" stop-color="#FF9100" stop-opacity="0.24" />
          <stop offset="100%" stop-color="#FFFFFF" stop-opacity="0" />
        </linearGradient>

        <!-- Clip path matching exact DT silhouette for precision bevel reflection -->
        <clipPath id="dt-clip-${uid}">
          <polygon points="22.2,21 113.4,74.6 88.5,89.5 40.5,61" />
          <polygon points="41,75.7 65.8,89.5 65.8,151.5 100.7,130.5 106.2,115 126.1,102.8 126.1,130.5 116.1,148.7 41.5,195.7" />
          <polygon points="85.2,102.3 217.8,21 199,82.9 181.9,94.5 181.9,159.2 138.2,199 138.2,120.6 133.3,122.7 133.3,109.4 150.4,98.9 150.4,169.7 168.1,155.5 168.1,87.3 188,75.2 195.2,50.3 97.3,109.8 97.3,120.5 85.2,127.7" />
        </clipPath>
      </defs>

      <!-- Phase 1 (0.0s - 0.6s): Precision vector line-draw contours -->
      <g class="dt-stroke-layer" stroke-width="2.2" stroke-linejoin="miter" stroke-linecap="square" fill="none">
        <polygon class="dt-path-draw" points="22.2,21 113.4,74.6 88.5,89.5 40.5,61" pathLength="100" />
        <polygon class="dt-path-draw" points="41,75.7 65.8,89.5 65.8,151.5 100.7,130.5 106.2,115 126.1,102.8 126.1,130.5 116.1,148.7 41.5,195.7" pathLength="100" />
        <polygon class="dt-path-draw" points="85.2,102.3 217.8,21 199,82.9 181.9,94.5 181.9,159.2 138.2,199 138.2,120.6 133.3,122.7 133.3,109.4 150.4,98.9 150.4,169.7 168.1,155.5 168.1,87.3 188,75.2 195.2,50.3 97.3,109.8 97.3,120.5 85.2,127.7" pathLength="100" />
      </g>

      <!-- Solid titanium / monochrome fill settling in cleanly -->
      <g class="dt-fill-layer">
        <polygon class="dt-body-d" points="22.2,21 113.4,74.6 88.5,89.5 40.5,61" fill="url(#dt-titanium-${uid})" />
        <polygon class="dt-body-d" points="41,75.7 65.8,89.5 65.8,151.5 100.7,130.5 106.2,115 126.1,102.8 126.1,130.5 116.1,148.7 41.5,195.7" fill="url(#dt-titanium-${uid})" />
        <polygon class="dt-body-t" points="85.2,102.3 217.8,21 199,82.9 181.9,94.5 181.9,159.2 138.2,199 138.2,120.6 133.3,122.7 133.3,109.4 150.4,98.9 150.4,169.7 168.1,155.5 168.1,87.3 188,75.2 195.2,50.3 97.3,109.8 97.3,120.5 85.2,127.7" fill="url(#dt-titanium-${uid})" />
      </g>

      <!-- Whisper-subtle beveled edge pulse (Cyber Cyan on left D, Amber Core on right T, 95% sober overall) -->
      <g class="dt-rim-glint" fill="none" stroke-width="1.6" stroke-linejoin="miter">
        <polyline class="dt-rim-cyan" points="22.2,21 113.4,74.6" stroke="#00E5FF" />
        <polyline class="dt-rim-cyan" points="41,75.7 41.5,195.7 116.1,148.7" stroke="#00E5FF" />
        <polyline class="dt-rim-amber" points="217.8,21 85.2,102.3" stroke="#FF9100" />
        <polyline class="dt-rim-amber" points="181.9,94.5 181.9,159.2 138.2,199" stroke="#FF9100" />
      </g>

      <!-- Clipped diagonal specular light sweep (1.2s - 1.8s) -->
      <g clip-path="url(#dt-clip-${uid})">
        <rect class="dt-sheen-bar" x="-160" y="-20" width="120" height="260" fill="url(#dt-sheen-${uid})" />
      </g>
    </svg>
  `;
}

export class BrandIntroController {
  constructor(soundEngine = null) {
    this.sound = soundEngine;
    this.el = document.getElementById('brand-intro');
    this.active = false;
    this.theme = 'dark';
    this._timerId = null;
    this._rafId1 = null;
    this._rafId2 = null;
    this._resolveFn = null;
    this._runCounter = 0;
    this._audioPlayed = false;

    if (this.el) {
      // Strictly NON-SKIPPABLE: capture clicks/taps so nothing beneath triggers;
      // only safely unlocks suspended WebAudio on first user gesture if needed!
      this.el.addEventListener('pointerdown', (e) => {
        e.preventDefault();
        e.stopPropagation();
        if (this.active && !this._audioPlayed && this.sound) {
          this._audioPlayed = Boolean(this.sound.playBrandIntroCue());
        }
      });
    }
  }

  /**
   * Plays the full 2.2s non-skippable minimalist DYLTEC Games studio intro.
   * theme: 'dark' (Deep Void #0B0E14, default) | 'light' (Light Monochrome #F4F6F8)
   * opts.deferToPaint: waits 2 animation frames after boot so WebGL shader compilation
   * never eats into the 2.2s choreography.
   */
  play(theme = 'dark', { deferToPaint = false } = {}) {
    if (!this.el) return Promise.resolve();

    if (this._rafId1) {
      cancelAnimationFrame(this._rafId1);
      this._rafId1 = null;
    }
    if (this._rafId2) {
      cancelAnimationFrame(this._rafId2);
      this._rafId2 = null;
    }
    if (this._timerId) {
      clearTimeout(this._timerId);
      this._timerId = null;
    }
    if (this._resolveFn) {
      const prev = this._resolveFn;
      this._resolveFn = null;
      prev();
    }

    this._runCounter += 1;
    const runId = this._runCounter;
    const uid = `r${runId}`;
    this.theme = theme === 'light' ? 'light' : 'dark';
    this.active = true;
    this._audioPlayed = false;

    this.el.className = `brand-intro theme-${this.theme}`;
    this.el.setAttribute('aria-hidden', 'false');
    this.el.innerHTML = `
      <div class="dyltec-stage">
        <div class="dyltec-emblem-wrap">
          ${buildDyltecEmblemSvg(uid)}
        </div>
        <div class="dyltec-wordmark">
          <div class="dyltec-brand-name">DYLTEC</div>
          <div class="dyltec-brand-sub">GAMES</div>
        </div>
      </div>
    `;

    return new Promise((resolve) => {
      this._resolveFn = resolve;

      const startSequence = () => {
        if (this._runCounter !== runId || !this.active) return;
        // Trigger clean CSS keyframe animation from exact frame 0
        void this.el.offsetWidth;
        this.el.classList.add('playing');

        // Attempt subtle minimalist studio audio cue immediately (auto-plays on Android WebView & unlocked browsers)
        if (this.sound) {
          this._audioPlayed = Boolean(this.sound.playBrandIntroCue());
        }

        this._timerId = window.setTimeout(() => {
          if (this._runCounter !== runId) return;
          this._timerId = null;
          this.active = false;
          this.el.classList.remove('playing');
          this.el.classList.add('hidden');
          this.el.setAttribute('aria-hidden', 'true');
          const done = this._resolveFn;
          this._resolveFn = null;
          if (done) done();
        }, BRAND_INTRO_DURATION_MS);
      };

      if (deferToPaint) {
        this._rafId1 = requestAnimationFrame(() => {
          this._rafId1 = null;
          this._rafId2 = requestAnimationFrame(() => {
            this._rafId2 = null;
            startSequence();
          });
        });
      } else {
        startSequence();
      }
    });
  }
}
