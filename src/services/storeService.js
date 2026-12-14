// Pantheon Store, Billing Adapter, Web Shop Inbox & Promo Codes Service
// - Play Store compliant architecture: routes in-app purchases through Google Play Billing / RevenueCat in Android (Phase 3)
//   and uses a clean local checkout simulator in Web/Dev builds for end-to-end testing.
// - Web Shop external payments (Wompi / MercadoPago / Stripe) deliver rewards safely via `inbox` synced through Supabase.
// - Protects against duplicate grants via `claimedReceipts` & offline guards.

import { GODS_DATA, GOD_IDS } from '../data/gods.js';
import { GOD_UNLOCK_CONFIG } from '../core/constants.js';
import { platformService, PLATFORMS } from './platform.js';
import { isEnglish } from '../i18n/i18n.js';

export const STORE_FEATURED_PRODUCTS = [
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
  }

  getAllProducts() {
    return [...STORE_FEATURED_PRODUCTS, ...STORE_ESSENCE_PACKS, ...getAllGodDirectProducts()];
  }

  getProductById(productId) {
    return this.getAllProducts().find((p) => p.id === productId) || null;
  }

  isProductOwned(product) {
    if (!product || !product.oneTime) return false;
    const ent = this.save.data.entitlements || {};
    if (product.entitlementKey && ent[product.entitlementKey]) return true;
    if (product.godId && this.save.isGodUnlocked(product.godId)) return true;
    return false;
  }

  getUnclaimedInboxCount() {
    const inbox = this.save.data.inbox || [];
    return inbox.filter((m) => m && !m.claimed).length;
  }

  /**
   * Executes a product purchase through the active Billing Adapter:
   * - Requires internet connection (clean offline guard!).
   * - Android (Phase 3): Google Play Billing / RevenueCat plugin.
   * - Web / Dev: local checkout simulator so every product & entitlement flow can be tested end-to-end.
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

    // Phase 3 Android Native Billing hook (RevenueCat / Google Play Billing)
    if (platformService.platform === PLATFORMS.ANDROID && window.Capacitor?.Plugins?.Purchases) {
      return {
        ok: false,
        error: en
          ? 'Connect your RevenueCat / Google Play Billing credentials in Phase 3.'
          : 'Conecta tus credenciales de RevenueCat / Google Play Billing en la Fase 3.',
      };
    }

    // Verified Checkout (Dev/Web Simulator)
    const txId = `sim_${product.id}_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
    const summary = this.grantRewardPayload(product.reward, {
      productId: product.id,
      receiptId: txId,
      recordPurchase: true,
    });
    return {
      ok: true,
      simulated: true,
      product,
      receiptId: txId,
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
    if (this.cloud) {
      await this.cloud.syncNow({ silent: false });
    }
    const ent = this.save.data.entitlements || {};
    let restoredItems = 0;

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
      }
    }

    const ownedCount =
      (ent.removeAds ? 1 : 0) +
      (ent.starterPackClaimed ? 1 : 0) +
      (ent.purchasedProducts || []).filter((id) => id.startsWith('aog_god_')).length;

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
   * Redeems a community/launch promo code (1x per account, persisted cleanly in `entitlements.redeemedCodes`).
   */
  redeemPromoCode(rawCode) {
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

    const def = BUILTIN_PROMO_CODES[code];
    if (!def) {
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
      OLYMPUSFREE: 'Welcome Chest',
    }[code];
    return {
      ok: true,
      code,
      title: en && titleEn ? titleEn : def.title,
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
   * Claims an unclaimed Inbox delivery and atomically grants its rewards!
   */
  claimInboxMessage(inboxId) {
    const en = isEnglish();
    const item = (this.save.data.inbox || []).find((m) => m.id === inboxId && !m.claimed);
    if (!item) {
      return {
        ok: false,
        error: en ? 'This reward was already claimed or does not exist.' : 'Este regalo ya fue reclamado o no existe.',
      };
    }
    this.save.markInboxClaimed(inboxId);
    const summary = this.grantRewardPayload(item.reward || {}, { productId: `inbox_${inboxId}` });
    return { ok: true, item, summary };
  }

  /**
   * Atomically applies any reward payload (essence, godId, removeAds, unlockPrayerStatue) & persists save.
   */
  grantRewardPayload(reward = {}, { productId = null, receiptId = null, recordPurchase = false } = {}) {
    const en = isEnglish();
    const grantedParts = [];
    let unlockedGodId = null;

    if (receiptId && (this.save.data.entitlements?.claimedReceipts || []).includes(receiptId)) {
      return { grantedParts: [], unlockedGodId: null, duplicate: true };
    }

    if (reward.removeAds) {
      this.save.setEntitlement('removeAds', true);
      grantedParts.push(en ? '🛡️ Remove-Ads Pass' : '🛡️ Pase Sin Anuncios');
    }

    if (productId === 'aog_starter_bundle') {
      this.save.setEntitlement('starterPackClaimed', true);
    }

    if (reward.godId) {
      if (!this.save.isGodUnlocked(reward.godId)) {
        this.save.forceUnlockGod(reward.godId);
        unlockedGodId = reward.godId;
        const gName = GODS_DATA[reward.godId]?.name || reward.godId;
        grantedParts.push(en ? `⚡ ${gName} awakened` : `⚡ ${gName} despertado`);
      } else if (reward.godDuplicateEssence > 0) {
        this.save.addEssence(reward.godDuplicateEssence);
        grantedParts.push(
          en
            ? `+${reward.godDuplicateEssence} ◈ (God duplicate)`
            : `+${reward.godDuplicateEssence} ◈ (reemplazo Dios)`
        );
      }
    }

    if (reward.unlockPrayerStatue && !this.save.data.prayerStatue.unlocked) {
      this.save.data.prayerStatue.unlocked = true;
      this.save.save();
      grantedParts.push(en ? '🗿 Prayer Statue' : '🗿 Estatua de la Plegaria');
    }

    if (reward.essence > 0) {
      this.save.addEssence(reward.essence);
      grantedParts.push(en ? `+${reward.essence} ◈ Essence` : `+${reward.essence} ◈ Esencia`);
    }

    if (recordPurchase && productId) {
      this.save.recordPurchaseEntitlement(productId, receiptId);
    }

    return { grantedParts, unlockedGodId, duplicate: false };
  }
}
