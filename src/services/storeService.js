// Pantheon Store, Billing Adapter, Web Shop Inbox & Promo Codes Service
// - Play Store compliant architecture: routes in-app purchases through Google Play Billing / RevenueCat in Android (Phase 3)
//   and uses a clean local checkout simulator in Web/Dev builds for end-to-end testing.
// - Web Shop external payments (Wompi / MercadoPago / Stripe) deliver rewards safely via `inbox` synced through Supabase.
// - Protects against duplicate grants via `claimedReceipts` & offline guards.

import { GODS_DATA, GOD_IDS } from '../data/gods.js';
import { GOD_UNLOCK_CONFIG } from '../core/constants.js';
import { SKINS_DATA, getStoreSkins, EMBLEMS_DATA } from '../data/skins.js';
import { BATTLE_PASS_SEASON } from '../data/battlePass.js';
import { platformService, PLATFORMS } from './platform.js';
import {
  isNativeAndroid,
  nativePurchasesInit,
  nativePurchasesFetchProducts,
  nativePurchasesBuy,
  nativePurchasesRestore,
} from './nativeBridge.js';
import { isEnglish } from '../i18n/i18n.js';

export const STORE_BATTLE_PASS_PRODUCT = {
  id: BATTLE_PASS_SEASON.directSku,
  sku: BATTLE_PASS_SEASON.directSku,
  category: 'battlepass',
  oneTime: true,
  isBattlePass: true,
  badge: 'AHORRA VS 200 ✦',
  icon: '👑',
  name: 'Pase del Olimpo · Temporada I',
  priceDisplay: BATTLE_PASS_SEASON.directPriceDisplay, // $4.49 USD (cheaper than 200 pack at $4.99!)
  priceCents: BATTLE_PASS_SEASON.directPriceCents,
  description:
    'Desbloquea al instante a Aurelius · Heraldo del Crepúsculo (Niv. 1), recupera hasta 250 ✦ + 25,000 ◈ y consigue a Aurelius · Soberano de Porcelana y Rubí (Prestigio) al Niv. 30.',
  reward: { battlePassPremium: true },
};

export const STORE_AMBROSIA_PACKS = [
  {
    id: 'aog_ambrosia_60',
    sku: 'aog_ambrosia_60',
    category: 'fragments',
    oneTime: false,
    badge: '',
    icon: '✦',
    name: 'Puñado de Ambrosía',
    priceDisplay: '$1.49 USD',
    priceCents: 149,
    description: '60 Fragmentos de Ambrosía (✦) para skins, niveles del Pase o ahorrar para el Pase del Olimpo.',
    reward: { ambrosiaFragments: 60 },
  },
  {
    id: 'aog_ambrosia_200',
    sku: 'aog_ambrosia_200',
    category: 'fragments',
    oneTime: false,
    badge: '1 SKIN O PASE',
    icon: '✦✦',
    name: 'Cofre de Ambrosía',
    priceDisplay: '$4.99 USD',
    priceCents: 499,
    description: '200 Fragmentos de Ambrosía (✦). Suficiente para 1 Skin de Tienda o desbloquear el Pase de Batalla.',
    reward: { ambrosiaFragments: 200 },
  },
  {
    id: 'aog_ambrosia_450',
    sku: 'aog_ambrosia_450',
    category: 'fragments',
    oneTime: false,
    badge: '+50 BONUS',
    icon: '💎',
    name: 'Relicario de Ambrosía',
    priceDisplay: '$8.99 USD',
    priceCents: 899,
    description: '450 Fragmentos de Ambrosía (400 + 50 Bonus). Ideal para Pase + Skin de Tienda.',
    reward: { ambrosiaFragments: 450 },
  },
  {
    id: 'aog_ambrosia_1000',
    sku: 'aog_ambrosia_1000',
    category: 'fragments',
    oneTime: false,
    badge: 'MEJOR VALOR +200',
    icon: '👑',
    name: 'Tesoro de Ambrosía',
    priceDisplay: '$17.99 USD',
    priceCents: 1799,
    description: '1,000 Fragmentos de Ambrosía (800 + 200 Bonus) para coleccionar toda la temporada.',
    reward: { ambrosiaFragments: 1000 },
  },
];

export const STORE_FEATURED_PRODUCTS = [
  STORE_BATTLE_PASS_PRODUCT,
  {
    id: 'aog_remove_ads_pass',
    sku: 'aog_remove_ads_pass',
    category: 'featured',
    oneTime: true,
    entitlementKey: 'removeAds',
    badge: 'MÁS POPULAR',
    icon: '🛡️',
    name: 'Pase Sin Anuncios',
    priceDisplay: '$3.99 USD',
    priceCents: 399,
    description:
      'Reclama Revivir, +50% Esencia, Plegaria Extra y Cofre Diario al instante SIN ver anuncios — ¡funciona incluso sin internet! Incluye +1,500 ◈.',
    reward: { removeAds: true, essence: 1500 },
  },
  {
    id: 'aog_starter_bundle',
    sku: 'aog_starter_bundle',
    category: 'featured',
    oneTime: true,
    entitlementKey: 'starterPackClaimed',
    badge: 'OFERTA ÚNICA · -60%',
    icon: '⚔️',
    name: 'Paquete Iniciado del Panteón',
    priceDisplay: '$1.99 USD',
    priceCents: 199,
    description:
      'Despierta a Kronar al instante (o +1,200 ◈ si ya lo tienes), desbloquea la Estatua de la Plegaria y recibe +1,200 ◈ de Esencia Divina.',
    reward: { godId: 'kronar', godDuplicateEssence: 1200, unlockPrayerStatue: true, essence: 1200 },
  },
];

export const STORE_ESSENCE_PACKS = [
  {
    id: 'aog_essence_1000',
    sku: 'aog_essence_1000',
    category: 'essence',
    oneTime: false,
    badge: '',
    icon: '💠',
    name: 'Puñado de Esencia',
    priceDisplay: '$0.99 USD',
    priceCents: 99,
    description: '1,000 ◈ de Esencia Divina para mejorar dioses, mascotas o la Estatua.',
    reward: { essence: 1000 },
  },
  {
    id: 'aog_essence_3200',
    sku: 'aog_essence_3200',
    category: 'essence',
    oneTime: false,
    badge: '+10% BONUS',
    icon: '💎',
    name: 'Cofre del Olimpo',
    priceDisplay: '$2.99 USD',
    priceCents: 299,
    description: '3,200 ◈ de Esencia Divina. Ideal para despertar dioses o subir varios niveles.',
    reward: { essence: 3200 },
  },
  {
    id: 'aog_essence_8500',
    sku: 'aog_essence_8500',
    category: 'essence',
    oneTime: false,
    badge: '+25% BONUS',
    icon: '🏺',
    name: 'Tesoro de los Titanes',
    priceDisplay: '$6.99 USD',
    priceCents: 699,
    description: '8,500 ◈ de Esencia Divina. Suficiente para forjar reliquias Nv.5 y Ascensión Suprema.',
    reward: { essence: 8500 },
  },
  {
    id: 'aog_essence_20000',
    sku: 'aog_essence_20000',
    category: 'essence',
    oneTime: false,
    badge: 'MEJOR VALOR',
    icon: '👑',
    name: 'Reliquia Suprema',
    priceDisplay: '$14.99 USD',
    priceCents: 1499,
    description: '20,000 ◈ de Esencia Divina para impulsar todo tu Panteón al máximo.',
    reward: { essence: 20000 },
  },
];

const GOD_DIRECT_PRICES = {
  kronar: { priceDisplay: '$1.99 USD', priceCents: 199 },
  seleneira: { priceDisplay: '$1.99 USD', priceCents: 199 },
  sylvana: { priceDisplay: '$1.99 USD', priceCents: 199 },
  vulkanox: { priceDisplay: '$2.49 USD', priceCents: 249 },
  zephyrion: { priceDisplay: '$2.49 USD', priceCents: 249 },
  aetherion: { priceDisplay: '$2.49 USD', priceCents: 249 },
  nyxario: { priceDisplay: '$2.99 USD', priceCents: 299 },
  hefaestion: { priceDisplay: '$2.99 USD', priceCents: 299 },
  alchemion: { priceDisplay: '$2.99 USD', priceCents: 299 },
  petalia: { priceDisplay: '$2.99 USD', priceCents: 299 },
};

export function getGodDirectProduct(godId) {
  const god = GODS_DATA[godId];
  const cfg = GOD_UNLOCK_CONFIG[godId];
  if (!god || !cfg || cfg.cost <= 0) return null;
  const pricing = GOD_DIRECT_PRICES[godId] || { priceDisplay: '$2.49 USD', priceCents: 249 };
  return {
    id: `aog_god_${godId}`,
    sku: `aog_god_${godId}`,
    category: 'gods',
    oneTime: true,
    godId,
    badge: cfg.task ? 'SALTA TAREA' : 'ACCESO DIRECTO',
    icon: god.icon || '⚡',
    name: `Despertar a ${god.name}`,
    priceDisplay: pricing.priceDisplay,
    priceCents: pricing.priceCents,
    description: `${god.role} · Desbloquea a ${god.name} al instante en el Gran Salón sin gastar Esencia (${cfg.cost} ◈).`,
    reward: { godId },
  };
}

export function getSkinDirectProduct(skinId) {
  const skin = SKINS_DATA[skinId];
  if (!skin || skin.source !== 'store' || !skin.sku) return null;
  const god = GODS_DATA[skin.godId];
  return {
    id: skin.sku,
    sku: skin.sku,
    category: 'skins',
    oneTime: true,
    skinId: skin.id,
    godId: skin.godId,
    costFragments: skin.costFragments || 200,
    badge: skin.rarity === 'epic' ? 'ECLIPSE T1 · ÉPICA' : 'ECLIPSE T1',
    icon: skin.rarity === 'epic' ? '⚔️' : '🌑',
    name: `${god?.name || skin.godId} · ${skin.name}`,
    priceDisplay: skin.priceDisplay || '$4.99 USD',
    priceCents: skin.priceCents || 499,
    description: `${skin.lore} Incluye Forma Base + Ascendida (al ascender al dios), arma y efectos visuales.`,
    reward: { skinId: skin.id },
  };
}

export function getAllSkinDirectProducts() {
  return getStoreSkins().map((s) => getSkinDirectProduct(s.id)).filter(Boolean);
}

export function getAllGodDirectProducts() {
  return GOD_IDS.map((id) => getGodDirectProduct(id)).filter(Boolean);
}

// Launch / Tester Promotional Codes (can also be synced from Supabase `promo_codes` in production)
const BUILTIN_PROMO_CODES = {
  PANTEON2026: {
    title: 'Regalo de Fundador del Panteón',
    description: '¡Gracias por probar ASCENSION OF GODS!',
    reward: { essence: 500 },
  },
  AURELIUS: {
    title: 'Bendición del Heraldo del Alba',
    description: 'Esencia inicial cortesía de Aurelius.',
    reward: { essence: 350 },
  },
  BIENVENIDO: {
    title: 'Cofre de Bienvenida',
    description: 'Impulso inicial para el Gran Salón.',
    reward: { essence: 250 },
  },
};

export class StoreService {
  constructor(saveManager, cloudSync) {
    this.save = saveManager;
    this.cloud = cloudSync;
    this.nativeBillingReady = false;
    this.nativePrices = {};
  }

  _collectAllRawProducts() {
    return [
      ...STORE_FEATURED_PRODUCTS,
      ...STORE_AMBROSIA_PACKS,
      ...STORE_ESSENCE_PACKS,
      ...getAllSkinDirectProducts(),
      ...getAllGodDirectProducts(),
    ];
  }

  /**
   * Initializes RevenueCat Google Play Billing on native Android and fetches real localized store prices.
   */
  async initNativeBilling() {
    if (!isNativeAndroid() || !platformService.storeSupported()) return { ok: false };
    const cfg = platformService.getRevenueCatConfig();
    if (!cfg.configured) return { ok: false, reason: 'not_configured' };

    const appUserID = this.save?.data?.meta?.playerId || null;
    const initRes = await nativePurchasesInit({ apiKey: cfg.androidKey, appUserID });
    if (!initRes?.ok) return initRes;

    this.nativeBillingReady = true;
    const skus = this.getAllProducts().map((p) => p.sku).filter(Boolean);
    this.nativePrices = await nativePurchasesFetchProducts(skus);
    return { ok: true, priceCount: Object.keys(this.nativePrices).length };
  }

  /**
   * Ensures localized Google Play prices (e.g. COP / MXN / EUR) are fetched if initial startup query returned empty.
   */
  async refreshNativePrices() {
    if (!isNativeAndroid() || !platformService.storeSupported()) return false;
    const cfg = platformService.getRevenueCatConfig();
    if (!cfg.configured) return false;
    if (!this.nativeBillingReady) {
      const initRes = await this.initNativeBilling();
      return Boolean(initRes?.ok && Object.keys(this.nativePrices).length > 0);
    }
    if (Object.keys(this.nativePrices).length > 0) return false;
    const skus = this._collectAllRawProducts().map((p) => p.sku).filter(Boolean);
    const fetched = await nativePurchasesFetchProducts(skus);
    if (Object.keys(fetched).length > 0) {
      this.nativePrices = { ...this.nativePrices, ...fetched };
      return true;
    }
    return false;
  }

  getAllProducts() {
    const raw = this._collectAllRawProducts();
    if (!Object.keys(this.nativePrices).length) return raw;
    return raw.map((p) => {
      const nativeInfo = this.nativePrices[p.sku] || this.nativePrices[p.id];
      return nativeInfo?.priceString ? { ...p, priceDisplay: nativeInfo.priceString } : p;
    });
  }

  getProductById(productId) {
    return this.getAllProducts().find((p) => p.id === productId) || null;
  }

  getDisplayPrice(product) {
    if (!product) return '';
    const nativeInfo = this.nativePrices[product.sku] || this.nativePrices[product.id];
    return nativeInfo?.priceString || product.priceDisplay || '';
  }

  isProductOwned(product) {
    if (!product || !product.oneTime) return false;
    const ent = this.save.data.entitlements || {};
    if (product.entitlementKey && ent[product.entitlementKey]) return true;
    if (product.isBattlePass && this.save.getBattlePassState()?.premium) return true;
    if (product.skinId && this.save.isSkinUnlocked(product.skinId)) return true;
    if (product.godId && !product.skinId && this.save.isGodUnlocked(product.godId)) return true;
    return false;
  }

  purchaseSkinWithFragments(skinId) {
    const en = isEnglish();
    const skin = SKINS_DATA[skinId];
    const have = this.save.getAmbrosiaFragments();
    if (!skin) {
      return {
        ok: false,
        reason: 'not_found',
        cost: 0,
        have,
        error: en ? 'Skin not found.' : 'Aspecto no encontrado.',
      };
    }
    const cost = skin.costFragments || skin.priceFragments || 200;
    if (skin.source !== 'store') {
      return {
        ok: false,
        reason: 'battle_pass_only',
        cost,
        have,
        error: en
          ? 'This exclusive skin can only be unlocked through the Battle Pass.'
          : 'Este aspecto exclusivo solo se desbloquea en el Pase de Batalla.',
      };
    }
    if (this.save.isSkinUnlocked(skinId)) {
      return {
        ok: false,
        reason: 'already_owned',
        alreadyOwned: true,
        cost,
        have,
        error: en ? 'You already own this skin.' : 'Ya posees este aspecto.',
      };
    }
    if (have < cost || !this.save.spendAmbrosiaFragments(cost)) {
      return {
        ok: false,
        reason: 'insufficient_fragments',
        insufficientFragments: true,
        cost,
        have,
        error: en
          ? `You need ${cost} ✦ Ambrosia Fragments (you have ${have} ✦).`
          : `Necesitas ${cost} ✦ Fragmentos de Ambrosía (tienes ${have} ✦).`,
      };
    }
    this.save.unlockSkin(skinId, { autoEquipWeapon: false });
    const receiptId = `amb_skin_${skinId}_${Date.now()}`;
    const skinNameEs = skin.name || skinId;
    const skinNameEn = skin.nameEn || skin.name || skinId;
    this.save.recordPurchaseHistoryEntry({
      productId: `skin_${skinId}`,
      title: skinNameEs,
      titleEn: skinNameEn,
      priceDisplay: `${cost} ✦`,
      source: 'ambrosia',
      receiptId,
      grantedParts: [`🌑 ${en ? skinNameEn : skinNameEs}`],
      reward: { skinId },
    });
    if (this.cloud?.mode === 'supabase' && this.cloud.isLinkedAccount()) {
      this.cloud.syncNow({ silent: true }).catch(() => {});
    }
    return {
      ok: true,
      skin,
      cost,
      receiptId,
      remainingFragments: this.save.getAmbrosiaFragments(),
    };
  }

  purchaseBattlePassWithFragments() {
    const en = isEnglish();
    const bp = this.save.getBattlePassState();
    const cost = BATTLE_PASS_SEASON.costFragments || 200;
    const have = this.save.getAmbrosiaFragments();
    if (bp.premium) {
      return {
        ok: false,
        reason: 'already_owned',
        alreadyOwned: true,
        cost,
        have,
        error: en ? 'Olympus Pass is already active!' : '¡El Pase del Olimpo ya está activo!',
      };
    }
    if (have < cost || !this.save.spendAmbrosiaFragments(cost)) {
      return {
        ok: false,
        reason: 'insufficient_fragments',
        insufficientFragments: true,
        cost,
        have,
        error: en
          ? `You need ${cost} ✦ Ambrosia Fragments (you have ${have} ✦).`
          : `Necesitas ${cost} ✦ Fragmentos de Ambrosía (tienes ${have} ✦).`,
      };
    }
    this.save.unlockBattlePassPremium();
    this.save.claimBattlePassReward(1, 'paid');
    const receiptId = `amb_bp_s1_${Date.now()}`;
    this.save.recordPurchaseHistoryEntry({
      productId: BATTLE_PASS_SEASON.directSku || 'aog_battlepass_t1',
      title: 'Pase del Olimpo · Temporada I',
      titleEn: 'Olympus Battle Pass · Season I',
      priceDisplay: `${cost} ✦`,
      source: 'ambrosia',
      receiptId,
      grantedParts: [en ? '👑 Olympus Pass T1 + Aurelius Eclipse' : '👑 Pase del Olimpo T1 + Aurelius Eclipse'],
      reward: { battlePassPremium: true },
    });
    if (this.cloud?.mode === 'supabase' && this.cloud.isLinkedAccount()) {
      this.cloud.syncNow({ silent: true }).catch(() => {});
    }
    return {
      ok: true,
      cost,
      receiptId,
      remainingFragments: this.save.getAmbrosiaFragments(),
    };
  }

  getUnclaimedInboxCount() {
    const inbox = this.save.data.inbox || [];
    return inbox.filter((m) => m && !m.claimed).length;
  }

  /**
   * Executes a product purchase through the active Billing Adapter:
   * - Requires internet connection (clean offline guard!).
   * - Android (Phase 3): Google Play Billing via RevenueCat when `VITE_REVENUECAT_ANDROID_KEY` is configured.
   * - Web / Dev / Unconfigured test APK: local checkout simulator so every flow can be verified end-to-end.
   */
  async purchaseProduct(productId) {
    const en = isEnglish();
    const product = this.getProductById(productId);
    if (!product) return { ok: false, error: en ? 'Product not found.' : 'Producto no encontrado.' };
    if (!platformService.storeSupported()) {
      return {
        ok: false,
        error: en ? 'Store is disabled on PC Premium edition.' : 'Tienda desactivada en versión Premium de PC.',
      };
    }
    if (!platformService.isOnline()) {
      return {
        ok: false,
        offline: true,
        error: en
          ? '📡 No internet connection. Connect to make Store purchases.'
          : '📡 Sin conexión a internet. Conéctate para realizar compras en la Tienda.',
      };
    }
    if (this.isProductOwned(product)) {
      return { ok: false, error: en ? 'You already own this item on your account.' : 'Ya posees este artículo en tu cuenta.' };
    }

    // Phase 3 Android Native Google Play Billing via RevenueCat
    if (platformService.platform === PLATFORMS.ANDROID && isNativeAndroid()) {
      const cfg = platformService.getRevenueCatConfig();
      if (cfg.configured) {
        if (!this.nativeBillingReady) {
          await this.initNativeBilling();
        }
        const res = await nativePurchasesBuy(product.sku);
        if (!res.ok) {
          if (res.cancelled) {
            return {
              ok: false,
              cancelled: true,
              error: en ? 'Purchase cancelled.' : 'Compra cancelada.',
            };
          }
          if (res.credentialsError) {
            return {
              ok: false,
              credentialsError: true,
              error: en
                ? '⚠️ Billing verification is temporarily unavailable on Google Play (server credentials). Your order is safe — Google Play auto-refunds unacknowledged charges within 72h, or tap Restore Purchases later.'
                : '⚠️ Error al validar el recibo con el servidor de Google Play (credenciales). Si se realizó el cobro, Google Play reembolsa automáticamente en hasta 72h o podrás restaurar tu compra.',
            };
          }
          return {
            ok: false,
            error: res.error || (en ? 'Google Play purchase failed.' : 'Error en la compra de Google Play.'),
          };
        }
        const summary = this.grantRewardPayload(product.reward, {
          productId: product.id,
          receiptId: res.receiptId,
          recordPurchase: true,
        });
        this.save.recordPurchaseHistoryEntry({
          productId: product.id,
          title: product.name,
          titleEn: product.nameEn || product.name,
          priceDisplay: this.getDisplayPrice(product),
          source: 'google_play',
          receiptId: res.receiptId,
          grantedParts: summary.grantedParts,
          reward: product.reward,
        });
        if (this.cloud?.mode === 'supabase' && this.cloud.isLinkedAccount()) {
          this.cloud.syncNow({ silent: true }).catch(() => {});
        }
        return {
          ok: true,
          nativePlayBilling: true,
          product,
          receiptId: res.receiptId,
          priceDisplay: this.getDisplayPrice(product),
          summary,
        };
      }
    }

    // Production Hardening: NEVER grant free simulated items outside local dev builds.
    if (!platformService.allowDevSimulators()) {
      const isAndroid = platformService.platform === PLATFORMS.ANDROID || isNativeAndroid();
      return {
        ok: false,
        unavailable: true,
        error: isAndroid
          ? en
            ? 'Google Play Billing is not active in this build yet. Install the official Google Play release to purchase.'
            : 'Google Play Billing aún no está activo en esta compilación. Usa la versión oficial de Google Play Store para comprar.'
          : en
          ? 'Direct purchases are available on Google Play (Android) or via the official DYLTEC Games Web Shop.'
          : 'Las compras directas están disponibles en Google Play (Android) o en la Tienda Web oficial de DYLTEC Games.',
      };
    }

    // Local Dev / QA Simulator Checkout (npm run dev or explicit VITE_ALLOW_DEV_SIMULATORS=true only)
    const txId = `sim_${product.id}_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
    const summary = this.grantRewardPayload(product.reward, {
      productId: product.id,
      receiptId: txId,
      recordPurchase: true,
    });
    this.save.recordPurchaseHistoryEntry({
      productId: product.id,
      title: product.name,
      titleEn: product.nameEn || product.name,
      priceDisplay: this.getDisplayPrice(product),
      source: 'dev_sim',
      receiptId: txId,
      grantedParts: summary.grantedParts,
      reward: product.reward,
    });
    return {
      ok: true,
      simulated: true,
      product,
      receiptId: txId,
      priceDisplay: this.getDisplayPrice(product),
      summary,
    };
  }

  /**
   * Re-applies permanent non-consumable entitlements (Play Store / App Store mandatory Restore Purchases).
   */
  async restorePurchases() {
    const en = isEnglish();
    if (!platformService.isOnline()) {
      return {
        ok: false,
        offline: true,
        error: en
          ? '📡 Offline. Connect to restore purchases.'
          : '📡 Sin conexión. Conéctate para restaurar compras.',
      };
    }

    let restoredItems = 0;

    // 1. Restore from Google Play Billing / RevenueCat on Android when configured
    if (platformService.platform === PLATFORMS.ANDROID && isNativeAndroid()) {
      const cfg = platformService.getRevenueCatConfig();
      if (cfg.configured) {
        if (!this.nativeBillingReady) await this.initNativeBilling();
        const rcRes = await nativePurchasesRestore();
        if (rcRes.ok) {
          const restoredIds = rcRes.purchasedProductIds || [];
          const activeEnts = rcRes.activeEntitlements || [];
          if (
            (restoredIds.includes('aog_remove_ads_pass') || activeEnts.includes('remove_ads')) &&
            !this.save.data.entitlements?.removeAds
          ) {
            this.save.grantEntitlement('removeAds', 'aog_remove_ads_pass', 'rc_restore_remove_ads');
            restoredItems++;
          }
          if (
            (restoredIds.includes('aog_starter_bundle') || activeEnts.includes('starter_bundle')) &&
            !this.save.data.entitlements?.starterPackClaimed
          ) {
            this.save.grantEntitlement('starterPackClaimed', 'aog_starter_bundle', 'rc_restore_starter');
            this.save.forceUnlockGod('kronar');
            if (this.save.data.prayerStatue) this.save.data.prayerStatue.unlocked = true;
            this.save.save();
            restoredItems++;
          }
          if (
            (restoredIds.includes(BATTLE_PASS_SEASON.directSku) || activeEnts.includes('battle_pass_t1')) &&
            !this.save.getBattlePassState().premium
          ) {
            this.save.unlockBattlePassPremium();
            this.save.claimBattlePassReward(1, 'paid');
            this.save.grantEntitlement(null, BATTLE_PASS_SEASON.directSku, 'rc_restore_bp_t1');
            restoredItems++;
          }
          for (const sku of restoredIds) {
            if (sku.startsWith('aog_god_')) {
              const gid = sku.replace('aog_god_', '');
              if (!this.save.isGodUnlocked(gid)) {
                this.save.forceUnlockGod(gid);
                this.save.grantEntitlement(null, sku, `rc_restore_${sku}`);
                restoredItems++;
              }
            } else if (sku.startsWith('aog_skin_')) {
              const sid = sku.replace('aog_skin_', '');
              const sDef = SKINS_DATA[sid] || Object.values(SKINS_DATA).find((s) => s.sku === sku);
              if (sDef && !this.save.isSkinUnlocked(sDef.id)) {
                this.save.unlockSkin(sDef.id);
                this.save.grantEntitlement(null, sku, `rc_restore_${sku}`);
                restoredItems++;
              }
            }
          }
        }
      }
    }

    // 2. Sync & reconcile with Cloud Save
    if (this.cloud) {
      await this.cloud.syncNow({ silent: false });
    }
    const ent = this.save.data.entitlements || {};

    if (ent.starterPackClaimed && !this.save.isGodUnlocked('kronar')) {
      this.save.forceUnlockGod('kronar');
      restoredItems++;
    }
    for (const prodId of ent.purchasedProducts || []) {
      if (prodId.startsWith('aog_god_')) {
        const gid = prodId.replace('aog_god_', '');
        if (!this.save.isGodUnlocked(gid)) {
          this.save.forceUnlockGod(gid);
          restoredItems++;
        }
      } else if (prodId === BATTLE_PASS_SEASON.directSku && !this.save.getBattlePassState().premium) {
        this.save.unlockBattlePassPremium();
        this.save.claimBattlePassReward(1, 'paid');
        restoredItems++;
      } else if (prodId.startsWith('aog_skin_')) {
        const sid = prodId.replace('aog_skin_', '');
        const sDef = SKINS_DATA[sid] || Object.values(SKINS_DATA).find((s) => s.sku === prodId);
        if (sDef && !this.save.isSkinUnlocked(sDef.id)) {
          this.save.unlockSkin(sDef.id);
          restoredItems++;
        }
      }
    }

    const ownedCount =
      (ent.removeAds ? 1 : 0) +
      (ent.starterPackClaimed ? 1 : 0) +
      (this.save.getBattlePassState().premium ? 1 : 0) +
      (ent.purchasedProducts || []).filter((id) => id.startsWith('aog_god_') || id.startsWith('aog_skin_')).length;

    return {
      ok: true,
      restoredItems,
      ownedCount,
      message:
        ownedCount > 0
          ? en
            ? `✅ Purchases verified (${ownedCount} active benefit${ownedCount === 1 ? '' : 's'} on your account).`
            : `✅ Compras verificadas (${ownedCount} beneficio${ownedCount === 1 ? '' : 's'} activo${ownedCount === 1 ? '' : 's'} en tu cuenta).`
          : en
          ? 'No previous permanent purchases were found on this account.'
          : 'No se encontraron compras permanentes previas asociadas a esta cuenta.',
    };
  }

  /**
   * Redeems a community/launch promo code (checks both built-in launch codes and live Supabase `promo_codes` created in /admin/).
   */
  async redeemPromoCode(rawCode) {
    const en = isEnglish();
    const code = String(rawCode || '')
      .trim()
      .toUpperCase()
      .replace(/\s+/g, '');
    if (!code) return { ok: false, error: en ? 'Enter a promo code.' : 'Escribe un código promocional.' };

    const redeemed = this.save.data.entitlements?.redeemedCodes || [];
    if (redeemed.includes(code)) {
      return {
        ok: false,
        error: en
          ? `Code "${code}" has already been redeemed on this account.`
          : `El código "${code}" ya fue canjeado en esta cuenta.`,
      };
    }

    // 1) Try live Supabase promo_codes RPC when signed in & online (supports codes created in /admin/!)
    let remote = null;
    const canQueryCloud =
      this.cloud?.mode === 'supabase' && this.cloud.isLinkedAccount() && platformService.isOnline();
    if (canQueryCloud) {
      remote = await this.cloud.redeemRemotePromoCode(code);
      if (remote?.handled) {
        if (!remote.ok) {
          return { ok: false, error: remote.error };
        }
        this.save.recordRedeemedCode(code);
        const summary = this.grantRewardPayload(remote.reward || {}, { productId: `promo_${code}` });
        this.cloud.syncNow({ silent: true }).catch(() => {});
        return {
          ok: true,
          code,
          title: remote.title || code,
          description:
            remote.description ||
            (en
              ? `Promo code "${code}" redeemed successfully!`
              : `¡Código promocional "${code}" canjeado con éxito!`),
          reward: remote.reward || {},
          summary,
        };
      }
    }

    // 2) Built-in launch codes fallback (works offline and in local simulator)
    const def = BUILTIN_PROMO_CODES[code];
    if (!def) {
      if (remote?.rpcMissing) {
        return {
          ok: false,
          error: en
            ? 'Server promo redemption RPC is not active in Supabase yet. Run the SQL update to enable web promo codes.'
            : 'La función de canje de códigos (redeem_promo_code) aún no está instalada en Supabase. Ejecuta el SQL para activarla.',
        };
      }
      if (remote?.remoteError) {
        return { ok: false, error: remote.remoteError };
      }
      if (this.cloud?.mode === 'supabase' && !this.cloud.isLinkedAccount()) {
        return {
          ok: false,
          error: en
            ? `Code "${code}" not found locally. Sign in to your Cloud Account to redeem web/event promo codes.`
            : `Código "${code}" no encontrado localmente. Inicia sesión en tu Cuenta en la nube para canjear códigos web o de eventos.`,
        };
      }
      return {
        ok: false,
        error: en ? `Invalid or expired code "${code}".` : `Código "${code}" inválido o expirado.`,
      };
    }

    this.save.recordRedeemedCode(code);
    const summary = this.grantRewardPayload(def.reward, { productId: `promo_${code}` });
    const titleEn = {
      PANTEON2026: 'Pantheon Founder Gift',
      AURELIUS: 'Dawn Herald Blessing',
      BIENVENIDO: 'Welcome Chest',
    }[code];
    return {
      ok: true,
      code,
      title: en && titleEn ? titleEn : def.title,
      description: en
        ? `Promo code "${code}" redeemed on your Olympus account.`
        : `Código promocional "${code}" canjeado en tu cuenta del Olimpo.`,
      reward: def.reward || {},
      summary,
    };
  }

  /**
   * Delivers a reward into the Player Inbox (mirrors Web Shop purchases from Wompi / MercadoPago / Stripe).
   */
  enqueueWebShopDelivery({ title, description = '', reward, source = 'web_shop' }) {
    return this.save.addInboxItem({ title, description, reward, source });
  }

  /**
   * Claims an unclaimed Inbox delivery and atomically grants its rewards (syncing `claimed = true` back to Supabase!).
   */
  async claimInboxMessage(inboxId) {
    const en = isEnglish();
    const item = (this.save.data.inbox || []).find((m) => m.id === inboxId && !m.claimed);
    if (!item) {
      return {
        ok: false,
        error: en ? 'This reward was already claimed or does not exist.' : 'Este regalo ya fue reclamado o no existe.',
      };
    }

    const isUuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(String(inboxId));
    if ((item.remote || isUuid) && this.cloud?.mode === 'supabase') {
      if (!platformService.isOnline()) {
        return {
          ok: false,
          offline: true,
          error: en
            ? '📡 Connect to the internet to claim cloud Inbox gifts.'
            : '📡 Conéctate a internet para reclamar regalos del Buzón en la nube.',
        };
      }
      const remoteRes = await this.cloud.markRemoteInboxClaimed(inboxId);
      if (!remoteRes.ok) {
        if (remoteRes.alreadyClaimedRemotely) {
          this.save.markInboxClaimed(inboxId);
          return {
            ok: false,
            error: en
              ? 'This gift was already claimed on another device.'
              : 'Este regalo ya fue reclamado en otro dispositivo.',
          };
        }
        return {
          ok: false,
          error:
            remoteRes.error ||
            (en ? 'Could not claim Inbox gift right now.' : 'No se pudo reclamar el regalo del Buzón.'),
        };
      }
    }

    this.save.markInboxClaimed(inboxId);
    const summary = this.grantRewardPayload(item.reward || {}, { productId: `inbox_${inboxId}` });
    if (this.cloud?.mode === 'supabase' && this.cloud.isLinkedAccount()) {
      this.cloud.syncNow({ silent: true }).catch(() => {});
    }
    return { ok: true, item, summary };
  }

  /**
   * Atomically applies any reward payload (essence, trialRunes, godId, removeAds, unlockPrayerStatue) & persists save.
   */
  grantRewardPayload(reward = {}, { productId = null, receiptId = null, recordPurchase = false } = {}) {
    const en = isEnglish();
    const grantedParts = [];
    let unlockedGodId = null;

    if (receiptId && (this.save.data.entitlements?.claimedReceipts || []).includes(receiptId)) {
      return { grantedParts: [], unlockedGodId: null, duplicate: true };
    }

    const removeAds = Boolean(reward.removeAds ?? reward.remove_ads);
    const godId = reward.godId || reward.god_id || null;
    const godDupEssence = Number(reward.godDuplicateEssence ?? reward.god_duplicate_essence ?? 0) || 0;
    const unlockPrayer = Boolean(reward.unlockPrayerStatue ?? reward.unlock_prayer_statue);
    const essenceAmt = Math.max(0, Math.floor(Number(reward.essence ?? 0) || 0));
    const ambrosiaAmt = Math.max(
      0,
      Math.floor(Number(reward.ambrosiaFragments ?? reward.ambrosia_fragments ?? reward.fragments ?? 0) || 0)
    );
    const trialRunesAmt = Math.max(0, Math.floor(Number(reward.trialRunes ?? reward.trial_runes ?? 0) || 0));
    const grantBattlePass = Boolean(reward.battlePassPremium ?? reward.battle_pass_premium);
    const skinList = [];
    const singleSkin = reward.skinId || reward.skin_id;
    if (singleSkin) skinList.push(singleSkin);
    const multiSkins = reward.skinIds || reward.skin_ids;
    if (Array.isArray(multiSkins)) {
      for (const s of multiSkins) if (s && !skinList.includes(s)) skinList.push(s);
    }
    const emblemId = reward.emblemId || reward.emblem_id || null;

    if (removeAds) {
      this.save.setEntitlement('removeAds', true);
      grantedParts.push(en ? '🛡️ Remove-Ads Pass' : '🛡️ Pase Sin Anuncios');
    }

    if (grantBattlePass) {
      this.save.unlockBattlePassPremium();
      this.save.claimBattlePassReward(1, 'paid');
      grantedParts.push(en ? '👑 Olympus Pass T1 + Aurelius Eclipse' : '👑 Pase del Olimpo T1 + Aurelius Eclipse');
    }

    if (productId === 'aog_starter_bundle') {
      this.save.setEntitlement('starterPackClaimed', true);
    }

    if (godId) {
      if (!this.save.isGodUnlocked(godId)) {
        this.save.forceUnlockGod(godId);
        unlockedGodId = godId;
        const gName = GODS_DATA[godId]?.name || godId;
        grantedParts.push(en ? `⚡ ${gName} awakened` : `⚡ ${gName} despertado`);
      } else if (godDupEssence > 0) {
        this.save.addEssence(godDupEssence);
        grantedParts.push(
          en
            ? `+${godDupEssence} ◈ (God duplicate)`
            : `+${godDupEssence} ◈ (reemplazo Dios)`
        );
      }
    }

    for (const sId of skinList) {
      const skinDef = SKINS_DATA[sId];
      if (!skinDef) continue;
      this.save.unlockSkin(sId);
      const sName = en ? skinDef.nameEn || skinDef.name : skinDef.name;
      grantedParts.push(`🌑 ${sName}`);
    }

    if (emblemId && EMBLEMS_DATA[emblemId]) {
      this.save.unlockEmblem(emblemId);
      const eDef = EMBLEMS_DATA[emblemId];
      grantedParts.push(`${eDef.icon} ${en ? eDef.nameEn : eDef.name}`);
    }

    if (unlockPrayer && !this.save.data.prayerStatue.unlocked) {
      this.save.data.prayerStatue.unlocked = true;
      this.save.save();
      grantedParts.push(en ? '🗿 Prayer Statue' : '🗿 Estatua de la Plegaria');
    }

    if (ambrosiaAmt > 0) {
      this.save.addAmbrosiaFragments(ambrosiaAmt);
      grantedParts.push(en ? `+${ambrosiaAmt} ✦ Ambrosia` : `+${ambrosiaAmt} ✦ Ambrosía`);
    }

    if (essenceAmt > 0) {
      this.save.addEssence(essenceAmt);
      grantedParts.push(en ? `+${essenceAmt} ◈ Essence` : `+${essenceAmt} ◈ Esencia`);
    }

    if (trialRunesAmt > 0) {
      this.save.addTrialRunes(trialRunesAmt);
      grantedParts.push(
        en
          ? `+${trialRunesAmt} 🎟️ Trial Rune${trialRunesAmt > 1 ? 's' : ''}`
          : `+${trialRunesAmt} 🎟️ Runa${trialRunesAmt > 1 ? 's' : ''} de Prueba`
      );
    }

    if (recordPurchase && productId) {
      this.save.recordPurchaseEntitlement(productId, receiptId);
    }

    return { grantedParts, unlockedGodId, duplicate: false };
  }
}
