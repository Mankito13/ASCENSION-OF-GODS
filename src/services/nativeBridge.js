// Native Android Capacitor 8 Bridge (Lazy-loaded ONLY on native Android runtime)
// Keeps Web & raw static builds 100% zero-overhead while bundling all native plugin bridges
// offline inside Vite `dist/` for Google Play Store APK / AAB builds.

export const GOOGLE_TEST_ADMOB_APP_ID = 'ca-app-pub-3940256099942544~3347511713';
export const GOOGLE_TEST_REWARDED_UNIT_ID = 'ca-app-pub-3940256099942544/5224354917';

let _playGamesPlugin = null;
let _adMobInitialized = false;
let _adMobPreparedUnit = null;
let _privacyOptionsRequired = false;
let _purchasesConfigured = false;
let _shellInitialized = false;
let _cachedStoreProducts = new Map();

export function isNativeAndroid() {
  try {
    return Boolean(
      typeof window !== 'undefined' &&
        window.Capacitor &&
        (window.Capacitor.isNativePlatform?.() || window.Capacitor.getPlatform?.() === 'android')
    );
  } catch {
    return false;
  }
}

async function getPlayGamesPlugin() {
  if (!isNativeAndroid()) return null;
  if (_playGamesPlugin) return _playGamesPlugin;
  try {
    const { registerPlugin } = await import('@capacitor/core');
    _playGamesPlugin = registerPlugin('PlayGames');
    return _playGamesPlugin;
  } catch {
    return window.Capacitor?.Plugins?.PlayGames || null;
  }
}

// ==================== 1. NATIVE SHELL (SPLASH, STATUS BAR, LIFECYCLE, BACK BUTTON) ====================

/**
 * Configures native Android immersive fullscreen, hides the Android 12+ system splash seamlessly
 * into the DYLTEC Games 2.2s intro, and binds native lifecycle & Hardware Back Button.
 */
export async function initNativeAndroidShell({
  onAppPause = null,
  onAppResume = null,
  onBackButton = null,
} = {}) {
  if (!isNativeAndroid() || _shellInitialized) return false;
  _shellInitialized = true;

  // Hide system status & navigation bars cleanly for full-screen landscape action
  try {
    const { StatusBar, Style } = await import('@capacitor/status-bar');
    await StatusBar.setOverlaysWebView({ overlay: true });
    await StatusBar.setStyle({ style: Style.Dark });
    await StatusBar.hide();
  } catch {
    // Non-fatal if device manages immersive mode strictly at Activity window level
  }

  // Hide native Android splash smoothly once #brand-intro (#0B0E14) is already painted
  try {
    const { SplashScreen } = await import('@capacitor/splash-screen');
    requestAnimationFrame(() => {
      SplashScreen.hide({ fadeOutDuration: 150 }).catch(() => {});
    });
  } catch {
    // Ignore if SplashScreen plugin unavailable
  }

  // Bind native App lifecycle & Android hardware/gesture Back Button
  try {
    const { App } = await import('@capacitor/app');
    await App.addListener('appStateChange', ({ isActive }) => {
      if (!isActive) {
        try {
          onAppPause?.();
        } catch {}
      } else {
        try {
          onAppResume?.();
        } catch {}
      }
    });

    await App.addListener('backButton', () => {
      try {
        const handled = onBackButton ? onBackButton() : false;
        if (!handled) {
          App.minimizeApp?.().catch(() => App.exitApp?.());
        }
      } catch {
        // Keep back button resilient
      }
    });
  } catch {
    // Ignore if @capacitor/app unavailable
  }

  return true;
}

// ==================== 2. NATIVE PERSISTENT PREFERENCES MIRROR ====================

export async function nativePreferencesGet(key) {
  if (!isNativeAndroid()) return null;
  try {
    const { Preferences } = await import('@capacitor/preferences');
    const res = await Preferences.get({ key });
    return res?.value ?? null;
  } catch {
    return null;
  }
}

export async function nativePreferencesSet(key, value) {
  if (!isNativeAndroid()) return false;
  try {
    const { Preferences } = await import('@capacitor/preferences');
    await Preferences.set({ key, value: String(value) });
    return true;
  } catch {
    return false;
  }
}

// ==================== 3. GOOGLE ADMOB + UMP PRIVACY CONSENT ====================

export function nativeAdMobIsPrivacyOptionsRequired() {
  return Boolean(_privacyOptionsRequired);
}

export async function nativeAdMobShowPrivacyOptions() {
  if (!isNativeAndroid()) return { ok: false, reason: 'not_android' };
  try {
    const { AdMob, PrivacyOptionsRequirementStatus } = await import('@capacitor-community/admob');
    await AdMob.showPrivacyOptionsForm();
    try {
      const updated = await AdMob.requestConsentInfo();
      _privacyOptionsRequired =
        updated?.privacyOptionsRequirementStatus === PrivacyOptionsRequirementStatus.REQUIRED;
    } catch {
      // Keep current privacy button visibility if offline
    }
    return { ok: true };
  } catch (err) {
    return { ok: false, reason: 'privacy_form_failed', error: err?.message || String(err) };
  }
}

export async function nativeAdMobInit({ rewardedUnitId = '', isTesting = true } = {}) {
  if (!isNativeAndroid()) return { ok: false, reason: 'not_android' };
  try {
    const { AdMob, AdmobConsentStatus, PrivacyOptionsRequirementStatus } = await import('@capacitor-community/admob');
    let canRequestAds = true;

    if (!_adMobInitialized) {
      await AdMob.initialize({
        initializeForTesting: Boolean(isTesting),
      });
      _adMobInitialized = true;

      // Request Google UMP consent info (GDPR / EEA / UK & US State compliance required by Google Play)
      try {
        let consent = await AdMob.requestConsentInfo();
        if (consent?.isConsentFormAvailable && consent?.status === AdmobConsentStatus.REQUIRED) {
          consent = await AdMob.showConsentForm();
        }
        _privacyOptionsRequired =
          consent?.privacyOptionsRequirementStatus === PrivacyOptionsRequirementStatus.REQUIRED;
        if (typeof consent?.canRequestAds === 'boolean') {
          canRequestAds = consent.canRequestAds;
        }
      } catch {
        // Do not block startup if offline or UMP unavailable in region
      }
    }

    const adId = (rewardedUnitId || '').trim() || GOOGLE_TEST_REWARDED_UNIT_ID;
    const effectiveTesting = Boolean(isTesting) || adId === GOOGLE_TEST_REWARDED_UNIT_ID;
    // Warm up a rewarded ad silently so revives/chests feel instant
    if (canRequestAds) {
      AdMob.prepareRewardVideoAd({ adId, isTesting: effectiveTesting })
        .then(() => {
          _adMobPreparedUnit = adId;
        })
        .catch(() => {
          _adMobPreparedUnit = null;
        });
    }

    return { ok: true, adId, isTesting: effectiveTesting, privacyOptionsRequired: _privacyOptionsRequired };
  } catch (err) {
    return { ok: false, reason: 'init_failed', error: err?.message || String(err) };
  }
}

export async function nativeAdMobShowRewarded({ rewardedUnitId = '', isTesting = true } = {}) {
  if (!isNativeAndroid()) return { rewarded: false, reason: 'not_android' };
  const adId = (rewardedUnitId || '').trim() || GOOGLE_TEST_REWARDED_UNIT_ID;
  const effectiveTesting = Boolean(isTesting) || adId === GOOGLE_TEST_REWARDED_UNIT_ID;

  try {
    const { AdMob } = await import('@capacitor-community/admob');
    if (!_adMobInitialized) {
      await nativeAdMobInit({ rewardedUnitId: adId, isTesting: effectiveTesting });
    }
    if (_adMobPreparedUnit !== adId) {
      await AdMob.prepareRewardVideoAd({ adId, isTesting: effectiveTesting });
    }
    _adMobPreparedUnit = null;
    const rewardItem = await AdMob.showRewardVideoAd();
    const rewarded = Boolean(rewardItem && (rewardItem.type || Number(rewardItem.amount) > 0));

    // Preload next rewarded video quietly for upcoming placements
    AdMob.prepareRewardVideoAd({ adId, isTesting: effectiveTesting })
      .then(() => {
        _adMobPreparedUnit = adId;
      })
      .catch(() => {});

    return {
      rewarded,
      reason: rewarded ? 'admob_completed' : 'dismissed',
      rewardItem: rewardItem || null,
    };
  } catch (err) {
    _adMobPreparedUnit = null;
    return {
      rewarded: false,
      reason: 'admob_error',
      error: err?.message || 'AdMob load error',
    };
  }
}

// ==================== 4. GOOGLE PLAY BILLING VIA REVENUECAT ====================

export async function nativePurchasesInit({ apiKey = '', appUserID = null } = {}) {
  if (!isNativeAndroid()) return { ok: false, reason: 'not_android' };
  const cleanKey = String(apiKey || '').trim();
  if (!cleanKey) return { ok: false, reason: 'not_configured' };

  try {
    const { Purchases, LOG_LEVEL } = await import('@revenuecat/purchases-capacitor');
    if (!_purchasesConfigured) {
      try {
        await Purchases.setLogLevel({ level: LOG_LEVEL.WARN });
      } catch {}
      await Purchases.configure({
        apiKey: cleanKey,
        appUserID: appUserID || undefined,
      });
      _purchasesConfigured = true;
    } else if (appUserID) {
      try {
        await Purchases.logIn({ appUserID });
      } catch {}
    }
    return { ok: true };
  } catch (err) {
    return { ok: false, reason: 'init_failed', error: err?.message || String(err) };
  }
}

export async function nativePurchasesFetchProducts(skus = []) {
  if (!isNativeAndroid() || !_purchasesConfigured || !skus.length) return {};
  try {
    const { Purchases, PRODUCT_CATEGORY } = await import('@revenuecat/purchases-capacitor');
    const res = await Purchases.getProducts({
      productIdentifiers: skus,
      type: PRODUCT_CATEGORY.NON_SUBSCRIPTION,
    });
    const list = res?.products || [];
    const priceMap = {};
    for (const p of list) {
      const rawId = p?.identifier || p?.productIdentifier || '';
      if (!rawId) continue;
      const baseSku = rawId.split(':')[0];
      const info = {
        priceString: p.priceString || '',
        price: p.price,
        currencyCode: p.currencyCode || '',
        title: p.title || '',
        storeProduct: p,
      };
      _cachedStoreProducts.set(rawId, p);
      priceMap[rawId] = info;
      if (baseSku && baseSku !== rawId) {
        _cachedStoreProducts.set(baseSku, p);
        if (!priceMap[baseSku]) priceMap[baseSku] = info;
      }
    }
    return priceMap;
  } catch {
    return {};
  }
}

export async function nativePurchasesBuy(sku) {
  if (!isNativeAndroid() || !_purchasesConfigured) {
    return { ok: false, notConfigured: true };
  }
  try {
    const { Purchases, PRODUCT_CATEGORY } = await import('@revenuecat/purchases-capacitor');
    let storeProduct = _cachedStoreProducts.get(sku);
    if (!storeProduct) {
      const res = await Purchases.getProducts({
        productIdentifiers: [sku],
        type: PRODUCT_CATEGORY.NON_SUBSCRIPTION,
      });
      storeProduct = (res?.products || []).find(
        (p) => p?.identifier === sku || p?.identifier?.split(':')[0] === sku
      );
      if (storeProduct) {
        _cachedStoreProducts.set(sku, storeProduct);
        if (storeProduct.identifier) _cachedStoreProducts.set(storeProduct.identifier, storeProduct);
      }
    }
    if (!storeProduct) {
      return { ok: false, error: `SKU "${sku}" not found on Google Play Console.` };
    }
    const purchaseRes = await Purchases.purchaseStoreProduct({ product: storeProduct });
    const txId =
      purchaseRes?.transaction?.transactionIdentifier ||
      `gplay_${sku}_${Date.now()}`;
    return {
      ok: true,
      receiptId: txId,
      customerInfo: purchaseRes?.customerInfo || null,
    };
  } catch (err) {
    const rawMsg = String(err?.message || '');
    const underlying = String(
      err?.underlyingErrorMessage || err?.userInfo?.underlyingErrorMessage || err?.readableErrorCode || ''
    ).trim();
    const combined = `${rawMsg} ${underlying}`.toLowerCase();
    const cancelled = Boolean(
      err?.userCancelled ||
        err?.code === '1' ||
        err?.code === 1 ||
        combined.includes('cancel')
    );
    const credentialsError = Boolean(
      !cancelled &&
        (err?.code === '11' ||
          err?.code === 11 ||
          String(err?.readableErrorCode || '').toLowerCase().includes('credentials') ||
          combined.includes('credentials') ||
          combined.includes('invalid_credentials'))
    );
    if (!cancelled) {
      console.warn('[NativeBridge] RevenueCat purchase error:', {
        sku,
        code: err?.code,
        readableErrorCode: err?.readableErrorCode,
        message: rawMsg,
        underlying,
      });
    }
    return {
      ok: false,
      cancelled,
      credentialsError,
      underlyingError: underlying,
      error: cancelled ? '' : rawMsg || 'Google Play purchase failed.',
    };
  }
}

export async function nativePurchasesRestore() {
  if (!isNativeAndroid() || !_purchasesConfigured) {
    return { ok: false, notConfigured: true };
  }
  try {
    const { Purchases } = await import('@revenuecat/purchases-capacitor');
    const res = await Purchases.restorePurchases();
    const info = res?.customerInfo || {};
    const activeEntitlements = Object.keys(info.entitlements?.active || {});
    const purchasedIds = Array.isArray(info.allPurchasedProductIdentifiers)
      ? info.allPurchasedProductIdentifiers
      : [];
    const nonSubIds = Array.isArray(info.nonSubscriptionTransactions)
      ? info.nonSubscriptionTransactions.map((tx) => tx.productIdentifier).filter(Boolean)
      : [];
    return {
      ok: true,
      activeEntitlements,
      purchasedProductIds: [...new Set([...purchasedIds, ...nonSubIds])],
    };
  } catch (err) {
    return { ok: false, error: err?.message || 'Could not restore Google Play purchases.' };
  }
}

// ==================== 5. GOOGLE PLAY GAMES SERVICES v2 (CUSTOM NATIVE PLUGIN) ====================

export async function nativePlayGamesGetStatus() {
  const plugin = await getPlayGamesPlugin();
  if (!plugin) return { available: false, configured: false, signedIn: false };
  try {
    return await plugin.getStatus();
  } catch {
    return { available: false, configured: false, signedIn: false };
  }
}

export async function nativePlayGamesSignIn({ serverClientId = '' } = {}) {
  const plugin = await getPlayGamesPlugin();
  if (!plugin) {
    return { ok: false, reason: 'not_android' };
  }
  try {
    const res = await plugin.signIn({ serverClientId });
    return res || { ok: false, reason: 'unknown' };
  } catch (err) {
    return { ok: false, reason: 'error', error: err?.message || String(err) };
  }
}
