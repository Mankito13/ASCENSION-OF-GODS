// Extensible Internationalization (i18n) Engine — Starts with ES / EN, ready for unlimited future locales!
// To add a new language later (e.g. PT, FR, JA):
//   1. Add `locales/<code>.js` & `locales/<code>_catalog.js`
//   2. Register the locale in `SUPPORTED_LOCALES`, `STRING_BUNDLES`, and `CATALOG_BUNDLES` below.

import { ES_STRINGS } from './locales/es.js';
import { EN_STRINGS } from './locales/en.js';
import { EN_CATALOG } from './locales/en_catalog.js';
import { GODS_DATA } from '../data/gods.js';
import { PETS_DATA } from '../data/pets.js';
import { RARITY_INFO, GOD_UNLOCK_CONFIG } from '../core/constants.js';
import { WEAPON_TYPE_INFO } from '../data/weapons.js';

export const SUPPORTED_LOCALES = [
  { code: 'es', shortLabel: 'ES', label: '🇪🇸 Español', nativeName: 'Español' },
  { code: 'en', shortLabel: 'EN', label: '🇺🇸 English', nativeName: 'English' },
];

const STRING_BUNDLES = {
  es: ES_STRINGS,
  en: EN_STRINGS,
};

const CATALOG_BUNDLES = {
  en: EN_CATALOG,
};

let currentLang = 'es';
const listeners = new Set();

export function detectDeviceLanguage() {
  if (typeof navigator === 'undefined') return 'es';
  const langs = Array.isArray(navigator.languages) && navigator.languages.length > 0
    ? navigator.languages
    : [navigator.language || 'es'];

  for (const raw of langs) {
    const code = String(raw || '').toLowerCase().slice(0, 2);
    if (STRING_BUNDLES[code]) return code;
  }
  return 'es';
}

export function resolveLanguage(savedPref = 'auto') {
  if (savedPref && savedPref !== 'auto' && STRING_BUNDLES[savedPref]) {
    return savedPref;
  }
  return detectDeviceLanguage();
}

export function initI18n(savedPref = 'auto') {
  currentLang = resolveLanguage(savedPref);
  _syncDocumentMeta();
  return currentLang;
}

export function getLanguage() {
  return currentLang;
}

export function isEnglish() {
  return currentLang === 'en';
}

export function setLanguage(langPref) {
  const next = resolveLanguage(langPref);
  if (next === currentLang) {
    _syncDocumentMeta();
    return currentLang;
  }
  currentLang = next;
  _syncDocumentMeta();
  for (const cb of listeners) {
    try {
      cb(currentLang);
    } catch {
      // Keep UI listeners resilient
    }
  }
  return currentLang;
}

export function onLanguageChange(cb) {
  listeners.add(cb);
  return () => listeners.delete(cb);
}

function _syncDocumentMeta() {
  if (typeof document === 'undefined') return;
  document.documentElement.lang = currentLang;
  document.title = t('meta.pageTitle');
}

function lookupPath(obj, path) {
  const parts = String(path || '').split('.');
  let cur = obj;
  for (const part of parts) {
    if (cur && typeof cur === 'object' && part in cur) cur = cur[part];
    else return undefined;
  }
  return typeof cur === 'string' ? cur : undefined;
}

/**
 * Translates a dot-path key with optional `{placeholder}` interpolation.
 * Automatically falls back to Spanish (`es`) if a key is ever missing in a future locale.
 */
export function t(key, vars = null) {
  const bundle = STRING_BUNDLES[currentLang] || ES_STRINGS;
  let str = lookupPath(bundle, key);
  if (str === undefined) str = lookupPath(ES_STRINGS, key);
  if (str === undefined) return key;
  if (!vars) return str;
  return str.replace(/\{(\w+)\}/g, (_, k) => (vars[k] !== undefined && vars[k] !== null ? String(vars[k]) : `{${k}}`));
}

/**
 * Declaratively updates all static DOM nodes annotated with data-i18n* attributes.
 */
export function applyDomTranslations(root = document) {
  if (!root || typeof root.querySelectorAll !== 'function') return;
  root.querySelectorAll('[data-i18n]').forEach((el) => {
    const k = el.getAttribute('data-i18n');
    if (k) el.textContent = t(k);
  });
  root.querySelectorAll('[data-i18n-html]').forEach((el) => {
    const k = el.getAttribute('data-i18n-html');
    if (k) el.innerHTML = t(k);
  });
  root.querySelectorAll('[data-i18n-placeholder]').forEach((el) => {
    const k = el.getAttribute('data-i18n-placeholder');
    if (k) el.setAttribute('placeholder', t(k));
  });
  root.querySelectorAll('[data-i18n-title]').forEach((el) => {
    const k = el.getAttribute('data-i18n-title');
    if (k) el.setAttribute('title', t(k));
  });
}

// ==================== CATALOG LOCALIZATION HELPERS ====================
// Source data files remain clean in Spanish (es); non-es locales overlay cleanly via CATALOG_BUNDLES!

function cat() {
  return CATALOG_BUNDLES[currentLang] || null;
}

export function locRarity(rarityKey) {
  const key = rarityKey || 'common';
  const base = RARITY_INFO[key] || RARITY_INFO.common;
  const translated = cat()?.rarities?.[key];
  return translated ? { ...base, label: translated } : base;
}

export function locWeaponType(typeKey) {
  const base = WEAPON_TYPE_INFO[typeKey] || { label: typeKey || '', icon: '⚔️' };
  const translated = cat()?.weaponTypes?.[typeKey];
  return translated ? { ...base, label: translated } : base;
}

export function locWeapon(weapon) {
  if (!weapon) return weapon;
  const ov = cat()?.weapons?.[weapon.id];
  if (!ov) return weapon;
  return {
    ...weapon,
    name: ov.name || weapon.name,
    specialEffect: ov.specialEffect || weapon.specialEffect,
  };
}

export function locGod(godId, cfg = null) {
  const base = cfg || GODS_DATA[godId];
  if (!base) return base;
  const ov = cat()?.gods?.[godId];
  if (!ov) return base;
  return {
    ...base,
    role: ov.role || base.role,
    weaponLv5Desc: ov.weaponLv5Desc || base.weaponLv5Desc,
    ability: base.ability
      ? {
          ...base.ability,
          name: ov.abilityName || base.ability.name,
          desc: ov.abilityDesc || base.ability.desc,
          lv4Desc: ov.abilityLv4Desc || base.ability.lv4Desc,
        }
      : base.ability,
    passive: base.passive
      ? {
          ...base.passive,
          name: ov.passiveName || base.passive.name,
          desc: ov.passiveDesc || base.passive.desc,
        }
      : base.passive,
    ascension: base.ascension
      ? {
          ...base.ascension,
          title: ov.ascensionTitle || base.ascension.title,
          desc: ov.ascensionDesc || base.ascension.desc,
          abilitySummary: ov.ascensionAbilitySummary || base.ascension.abilitySummary,
        }
      : base.ascension,
  };
}

export function locGodQuote(godId, fallback = '') {
  return cat()?.gods?.[godId]?.quote || fallback;
}

export function locUnlockTask(godId, fallback = '') {
  return cat()?.unlockTasks?.[godId] || fallback;
}

export function locPet(petId, def = null) {
  const base = def || PETS_DATA[petId];
  if (!base) return base;
  const ov = cat()?.pets?.[petId];
  if (!ov) return base;
  return { ...base, ...ov };
}

export function locBlessing(b) {
  if (!b) return b;
  const ov = cat()?.blessings?.[b.id];
  if (!ov) return b;
  return { ...b, ...ov };
}

export function locBiome(biome) {
  if (!biome) return biome;
  const ov = cat()?.biomes?.[biome.id];
  if (!ov) return biome;
  return { ...biome, ...ov };
}

export function locBoss(bossDefOrName) {
  if (!bossDefOrName) return bossDefOrName;
  if (typeof bossDefOrName === 'string') {
    const ov = cat()?.bosses?.[bossDefOrName];
    return ov?.name || bossDefOrName;
  }
  const ov = cat()?.bosses?.[bossDefOrName.name];
  if (!ov) return bossDefOrName;
  return { ...bossDefOrName, ...ov };
}

export function locTorment(tDef) {
  if (!tDef) return tDef;
  const ov = cat()?.torment?.[tDef.level];
  if (!ov) return tDef;
  return { ...tDef, ...ov };
}

export function locStoreProduct(prod, godName = '', godRole = '', cost = 0) {
  if (!prod) return prod;
  if (currentLang === 'es') return prod;
  const ov = cat()?.storeProducts?.[prod.id];
  if (ov) return { ...prod, ...ov };
  if (prod.godId) {
    const g = locGod(prod.godId);
    const resolvedName = godName || g?.name || prod.godId.toUpperCase();
    const resolvedRole = godRole || g?.role || '';
    const resolvedCost = cost || GOD_UNLOCK_CONFIG[prod.godId]?.cost || 0;
    return {
      ...prod,
      badge: prod.badge === 'SALTA TAREA' ? 'SKIP FEAT' : 'DIRECT ACCESS',
      name: `Awaken ${resolvedName}`,
      description: `${resolvedRole} · Unlock ${resolvedName} immediately in the Grand Hall without spending Essence (${resolvedCost} ◈).`,
    };
  }
  return prod;
}

export function locMerchantQuote(idx, fallback = '') {
  const arr = cat()?.merchantQuotes;
  if (arr && arr.length > 0) return arr[idx % arr.length];
  return fallback;
}

export function locLobbySign(signKey) {
  return t(`lobbySigns.${signKey}`);
}
