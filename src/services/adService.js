// Rewarded Ads Service (Google AdMob Architecture + Offline & Remove-Ads Pass Handling)
// Supports the 4 approved voluntary rewarded placements:
//   1) revive_run          — 1x per run Second Chance revive (50% HP + Full Shield + shockwave)
//   2) endgame_essence     — +50% Essence bonus on run summary (up to 3x/day)
//   3) extra_prayer        — 1 extra Prayer Statue weapon roll per Lobby visit (up to 2x/day)
//   4) daily_essence_chest — +250 ◈ daily gift in Pantheon Store (1x/day)
//
// OFFLINE POLICY:
// - Players with the Remove-Ads Pass (`entitlements.removeAds === true`) claim all 4 perks INSTANTLY even 100% OFFLINE!
// - Free players without internet NEVER freeze or see broken errors: buttons show clear offline status,
//   and Revive offers a fair offline Essence fallback (150 ◈) if desired.

import { platformService, PLATFORMS } from './platform.js';
import {
  isNativeAndroid,
  nativeAdMobInit,
  nativeAdMobShowRewarded,
  nativeAdMobIsPrivacyOptionsRequired,
  nativeAdMobShowPrivacyOptions,
} from './nativeBridge.js';
import { isEnglish } from '../i18n/i18n.js';

export const AD_PLACEMENTS = {
  REVIVE_RUN: 'revive_run',
  ENDGAME_ESSENCE: 'endgame_essence',
  EXTRA_PRAYER: 'extra_prayer',
  DAILY_ESSENCE_CHEST: 'daily_essence_chest',
};

export const AD_DAILY_LIMITS = {
  [AD_PLACEMENTS.ENDGAME_ESSENCE]: 3,
  [AD_PLACEMENTS.EXTRA_PRAYER]: 2,
  [AD_PLACEMENTS.DAILY_ESSENCE_CHEST]: 1,
};

export const DAILY_CHEST_ESSENCE = 250;
export const OFFLINE_REVIVE_ESSENCE_COST = 150;

export class AdService {
  constructor(saveManager) {
    this.save = saveManager;
    this._activeAdPromise = null;
    this._onShowDevSimulator = null; // Injected by ScreenManager to render 3s interactive Dev Ad overlay
    this.nativeReady = false;
  }

  async initNative() {
    if (!isNativeAndroid() || !this.isSupportedOnPlatform()) return { ok: false };
    const cfg = platformService.getAdMobConfig();
    const res = await nativeAdMobInit({
      rewardedUnitId: cfg.rewardedUnitId,
      isTesting: cfg.isTesting,
    });
    this.nativeReady = Boolean(res?.ok);
    return res;
  }

  isPrivacyOptionsRequired() {
    return isNativeAndroid() && nativeAdMobIsPrivacyOptionsRequired();
  }

  async showPrivacyOptionsForm() {
    if (!this.isPrivacyOptionsRequired()) return { ok: false, reason: 'not_required' };
    return nativeAdMobShowPrivacyOptions();
  }

  setDevSimulatorHandler(fn) {
    this._onShowDevSimulator = fn;
  }

  hasRemoveAdsPass() {
    return Boolean(this.save.data.entitlements?.removeAds);
  }

  isSupportedOnPlatform() {
    return platformService.adsSupported();
  }

  getRemainingDailyUses(placement) {
    const max = AD_DAILY_LIMITS[placement];
    if (!max) return Infinity;
    const used = this.save.getDailyAdCount(placement);
    return Math.max(0, max - used);
  }

  /**
   * Returns complete availability & button label state for any rewarded placement,
   * cleanly handling: Premium PC store, Remove-Ads Pass (works offline!), Daily limits, and No-Internet offline mode.
   */
  getPlacementStatus(placement, opts = {}) {
    if (!this.isSupportedOnPlatform()) {
      return { available: false, reason: 'disabled_on_platform', instant: false, remaining: 0, max: 0 };
    }

    const max = AD_DAILY_LIMITS[placement] || (placement === AD_PLACEMENTS.REVIVE_RUN ? 1 : 0);
    const remaining =
      placement === AD_PLACEMENTS.REVIVE_RUN
        ? opts.usedThisRun
          ? 0
          : 1
        : this.getRemainingDailyUses(placement);

    if (remaining <= 0) {
      return {
        available: false,
        reason: 'limit_reached',
        instant: false,
        remaining: 0,
        max,
      };
    }

    if (this.hasRemoveAdsPass()) {
      // Remove-Ads Pass holders get instant rewards even 100% OFFLINE!
      return {
        available: true,
        reason: 'remove_ads_pass',
        instant: true,
        offlineAllowed: true,
        remaining,
        max,
      };
    }

    if (!platformService.isOnline()) {
      return {
        available: false,
        reason: 'offline',
        instant: false,
        offlineAllowed: false,
        remaining,
        max,
      };
    }

    return {
      available: true,
      reason: 'ad_ready',
      instant: false,
      offlineAllowed: false,
      remaining,
      max,
    };
  }

  /**
   * Triggers a rewarded placement:
   * - If Remove-Ads Pass is owned: resolves immediately (works offline!) and records daily usage.
   * - If offline without Pass: cleanly returns `{ rewarded: false, offline: true }` without breaking gameplay.
   * - In Android (Phase 3): invokes `@capacitor-community/admob` rewarded video + UMP consent.
   * - In Web/Dev: opens the 3s interactive Dev Ad Simulator modal (canceling early returns `rewarded: false`).
   */
  async showRewardedAd(placement, { title = 'Anuncio Recompensado', rewardText = '', usedThisRun = false } = {}) {
    const status = this.getPlacementStatus(placement, { usedThisRun });
    if (!status.available) {
      return {
        rewarded: false,
        reason: status.reason,
        offline: status.reason === 'offline',
      };
    }

    // Instant grant for Remove-Ads Pass owners (works 100% offline!)
    if (status.instant) {
      if (AD_DAILY_LIMITS[placement]) {
        this.save.incrementDailyAdCount(placement);
      }
      return { rewarded: true, bypassedByPass: true };
    }

    if (this._activeAdPromise) return this._activeAdPromise;

    const adPromise = (async () => {
      try {
        // Phase 3 Android AdMob native bridge (automatically uses official Google Test Ad Unit until prod unit is set)
        if (platformService.platform === PLATFORMS.ANDROID && isNativeAndroid()) {
          const cfg = platformService.getAdMobConfig();
          const res = await nativeAdMobShowRewarded({
            rewardedUnitId: cfg.rewardedUnitId,
            isTesting: cfg.isTesting,
          });
          if (res.rewarded && AD_DAILY_LIMITS[placement]) {
            this.save.incrementDailyAdCount(placement);
          }
          return res;
        }

        // Production Hardening: NEVER grant free rewards via fake ad simulator outside local dev builds.
        if (!platformService.allowDevSimulators()) {
          return {
            rewarded: false,
            reason: 'ads_unavailable',
            error: isEnglish()
              ? 'Rewarded ads are only available on the official Google Play Android app.'
              : 'Los anuncios con recompensa solo están disponibles en la app oficial de Google Play (Android).',
          };
        }

        // Interactive 3-second Dev/QA Rewarded Ad Simulator (npm run dev only)
        if (this._onShowDevSimulator) {
          const completed = await this._onShowDevSimulator({ placement, title, rewardText, durationSec: 3 });
          if (completed && AD_DAILY_LIMITS[placement]) {
            this.save.incrementDailyAdCount(placement);
          }
          return { rewarded: Boolean(completed), simulated: true, reason: completed ? 'completed' : 'cancelled' };
        }

        // Dev headless fallback if simulator UI not attached
        if (AD_DAILY_LIMITS[placement]) this.save.incrementDailyAdCount(placement);
        return { rewarded: true, simulated: true };
      } catch (err) {
        return { rewarded: false, reason: 'error', error: err?.message || 'Error al cargar anuncio' };
      }
    })();

    this._activeAdPromise = adPromise;
    adPromise.finally(() => {
      if (this._activeAdPromise === adPromise) {
        this._activeAdPromise = null;
      }
    });

    return adPromise;
  }
}
