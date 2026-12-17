// Cross-Platform Detection, Capabilities & Reactive Online/Offline Monitor
// Cleanly adapts monetization & cloud sync rules across Android (Play Store), Web, Steam & Epic.

import { isEnglish } from '../i18n/i18n.js';

export const PLATFORMS = {
  WEB: 'web',
  ANDROID: 'android',
  STEAM: 'steam',
  EPIC: 'epic',
};

function safeGetEnv(key, fallback = '') {
  try {
    if (typeof import.meta !== 'undefined' && import.meta.env && key in import.meta.env) {
      return import.meta.env[key] || fallback;
    }
  } catch {
    // Running outside Vite (raw static preview) — ignore safely
  }
  return fallback;
}

class PlatformService {
  constructor() {
    this.platform = this._detectPlatform();
    this._simulatedOffline = false;
    this._onlineListeners = new Set();

    if (typeof window !== 'undefined') {
      window.addEventListener('online', () => this._emitOnlineChange());
      window.addEventListener('offline', () => this._emitOnlineChange());
    }
  }

  _detectPlatform() {
    const envOverride = safeGetEnv('VITE_APP_PLATFORM', 'auto').toLowerCase();
    if (Object.values(PLATFORMS).includes(envOverride)) return envOverride;

    if (typeof window !== 'undefined') {
      if (window.__AOG_PLATFORM__ && Object.values(PLATFORMS).includes(window.__AOG_PLATFORM__)) {
        return window.__AOG_PLATFORM__;
      }
      if (window.Capacitor?.isNativePlatform?.() || window.Capacitor?.getPlatform?.() === 'android') {
        return PLATFORMS.ANDROID;
      }
      if (window.__AOG_ELECTRON_STORE__ === 'steam') return PLATFORMS.STEAM;
      if (window.__AOG_ELECTRON_STORE__ === 'epic') return PLATFORMS.EPIC;
    }
    return PLATFORMS.WEB;
  }

  isDevBuild() {
    try {
      if (typeof import.meta !== 'undefined' && import.meta.env) {
        return Boolean(import.meta.env.DEV);
      }
    } catch {
      // Raw static preview counts as dev
    }
    return typeof location !== 'undefined' && ['localhost', '127.0.0.1'].includes(location.hostname);
  }

  /**
   * True ONLY in local development (`npm run dev`) or when explicitly opted in via `VITE_ALLOW_DEV_SIMULATORS=true`.
   * Production release builds (`vite build` / Play Store `.aab`) ALWAYS return false so free simulators cannot run.
   */
  allowDevSimulators() {
    if (this.isDevBuild()) return true;
    const optIn = String(safeGetEnv('VITE_ALLOW_DEV_SIMULATORS', 'false')).trim().toLowerCase();
    return optIn === 'true';
  }

  getSupabaseConfig() {
    const url = safeGetEnv('VITE_SUPABASE_URL', '').trim().replace(/\/+$/, '');
    const anonKey = safeGetEnv('VITE_SUPABASE_ANON_KEY', '').trim();
    return {
      configured: Boolean(url && anonKey),
      url,
      anonKey,
    };
  }

  getAdMobConfig() {
    const appId = safeGetEnv('VITE_ADMOB_APP_ID', '').trim();
    const rewardedUnitId = safeGetEnv('VITE_ADMOB_REWARDED_UNIT_ID', '').trim();
    const testingRaw = String(safeGetEnv('VITE_ADMOB_TESTING', 'true')).trim().toLowerCase();
    const isTesting = testingRaw !== 'false' || !rewardedUnitId;
    return {
      configured: Boolean(rewardedUnitId),
      appId,
      rewardedUnitId,
      isTesting,
    };
  }

  getRevenueCatConfig() {
    const androidKey = safeGetEnv('VITE_REVENUECAT_ANDROID_KEY', '').trim();
    return {
      configured: Boolean(androidKey),
      androidKey,
    };
  }

  getPlayGamesConfig() {
    const appId = safeGetEnv('VITE_PLAY_GAMES_APP_ID', '').trim();
    return {
      configured: Boolean(appId && appId !== '000000000000'),
      appId,
    };
  }

  /**
   * True on PC premium stores (Steam / Epic) where rewarded ads are disabled automatically.
   */
  isPremiumStore() {
    return this.platform === PLATFORMS.STEAM || this.platform === PLATFORMS.EPIC;
  }

  /**
   * True when rewarded ads UI should be offered (Android Play Store + Web/Dev testing).
   */
  adsSupported() {
    return !this.isPremiumStore();
  }

  /**
   * True when in-app purchases & Pantheon Store should be active.
   */
  storeSupported() {
    return !this.isPremiumStore();
  }

  isOnline() {
    if (this._simulatedOffline) return false;
    if (typeof navigator !== 'undefined' && typeof navigator.onLine === 'boolean') {
      return navigator.onLine;
    }
    return true;
  }

  /**
   * QA/Debug helper to simulate losing or regaining internet connectivity live without disconnecting the VM.
   */
  setSimulatedOffline(offline) {
    const next = Boolean(offline);
    if (this._simulatedOffline === next) return;
    this._simulatedOffline = next;
    this._emitOnlineChange();
  }

  onConnectivityChange(cb) {
    this._onlineListeners.add(cb);
    return () => this._onlineListeners.delete(cb);
  }

  _emitOnlineChange() {
    const online = this.isOnline();
    for (const cb of this._onlineListeners) {
      try {
        cb(online);
      } catch {
        // Keep listeners resilient
      }
    }
  }

  getPlatformLabel() {
    if (this.platform === PLATFORMS.ANDROID) return 'Android · Google Play';
    if (this.platform === PLATFORMS.STEAM) return 'PC · Steam';
    if (this.platform === PLATFORMS.EPIC) return 'PC · Epic Games';
    return isEnglish() ? 'Web · Preview' : 'Web · Vista Previa';
  }
}

export const platformService = new PlatformService();
