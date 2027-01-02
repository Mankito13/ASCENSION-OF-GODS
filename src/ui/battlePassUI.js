// Season I ("Eclipse del Olimpo") UI Controller:
// - Full Genshin-inspired Olympus Battle Pass Modal (30 exact levels, pinned ★ NIV. 30, Missions, 3D Showcase, Rules)
// - God Stele "🎨 Aspectos" Tab (Visual 3D cards + Fase Base / 👑 Fase Ascendida toggle gated by Ascension)
// - Weapon Codex "🎨 Aspecto del Arma" toggle (Normal vs unlocked Eclipse Weapon Skins)
// - Upgraded Store tabs ("🎨 Aspectos", "✦ Ambrosía" + $4.49 Direct Pass hero, "⚡ Dioses" 3D Portraits)
// - Interactive 3D Turntable Preview Modal (`#modal-3d-preview`) & Account Season Emblem selector

import { GODS_DATA, GOD_IDS } from '../data/gods.js';
import { PETS_DATA } from '../data/pets.js';
import { getStarterWeapon, getWeaponById } from '../data/weapons.js';
import {
  SKINS_DATA,
  SKIN_IDS,
  WEAPON_SKINS_DATA,
  PET_SKINS_DATA,
  EMBLEMS_DATA,
  getSkinsForGod,
  getWeaponSkinsForWeapon,
  getWeaponSkinById,
  getSkinById,
  getPetSkinById,
  getSkinsForPet,
} from '../data/skins.js';
import {
  BATTLE_PASS_SEASON,
  BATTLE_PASS_LEVELS,
  BATTLE_PASS_MISSIONS,
} from '../data/battlePass.js';
import {
  STORE_BATTLE_PASS_PRODUCT,
  STORE_AMBROSIA_PACKS,
  getSkinDirectProduct,
} from '../services/storeService.js';
import { GOD_UNLOCK_CONFIG } from '../core/constants.js';
import {
  getGodPortraitUrl,
  peekGodPortraitUrl,
  getWeaponSkinPortraitUrl,
  getPetPortraitUrl,
  peekPetPortraitUrl,
  Model3DTurntableViewer,
} from './modelPreviewer.js';
import { isEnglish, locGod, locPet, locStoreProduct, t } from '../i18n/i18n.js';

function locText(obj, field = 'name') {
  if (!obj) return '';
  if (isEnglish()) {
    return obj[`${field}En`] || obj[field] || '';
  }
  return obj[field] || '';
}

function formatRewardChip(rew, en) {
  if (!rew) return { ico: '·', qty: '', label: '', rarity: 'none' };
  if (rew.type === 'fragments' || rew.type === 'ambrosia') {
    return {
      ico: '✦',
      qty: `${rew.amount}`,
      label: en ? `${rew.amount} Ambrosia` : `${rew.amount} Ambrosía`,
      rarity: rew.amount >= 25 ? 'mythic' : 'epic',
    };
  }
  if (rew.type === 'essence') {
    return {
      ico: '◈',
      qty: rew.amount >= 1000 ? `${(rew.amount / 1000).toFixed(rew.amount % 1000 === 0 ? 0 : 1)}k` : `${rew.amount}`,
      label: `${rew.amount.toLocaleString()} ◈`,
      rarity: rew.amount >= 1500 ? 'rare' : 'common',
    };
  }
  if (rew.type === 'trialRunes' || rew.type === 'trial_rune') {
    return {
      ico: '🎟️',
      qty: `×${rew.amount}`,
      label: en ? 'Trial Rune' : 'Runa Prueba',
      rarity: 'rare',
    };
  }
  if (rew.type === 'emblem') {
    const emb = EMBLEMS_DATA[rew.emblemId];
    return {
      ico: emb?.icon || '🌑',
      qty: 'T1',
      label: locText(emb, 'name') || (en ? 'Season Emblem' : 'Emblema T1'),
      rarity: 'epic',
    };
  }
  if (rew.type === 'petSkin') {
    const psk = getPetSkinById(rew.petSkinId);
    const petDef = psk ? PETS_DATA[psk.petId] : null;
    const portrait = psk ? peekPetPortraitUrl(psk.petId, { skinId: psk.id, treeAwakened: true }) : '';
    return {
      ico: petDef?.icon || '🐾',
      portrait,
      petPortraitJob: psk ? { petId: psk.petId, skinId: psk.id, treeAwakened: true } : null,
      qty: en ? 'PET' : 'MASCOTA',
      label: psk ? `${petDef?.name || psk.petId} · ${locText(psk, 'name')}` : locText(rew, 'label'),
      rarity: psk?.isPrestige ? 'legendary' : 'epic',
      petId: psk?.petId || rew.petId,
      petSkinId: rew.petSkinId,
    };
  }
  if (rew.type === 'skin') {
    const sk = getSkinById(rew.skinId);
    const asc = sk?.id === 'aurelius_eclipse_astral';
    const portrait = sk ? peekGodPortraitUrl(sk.godId, { ascended: asc, skinId: sk.id }) : '';
    const isDuo = Boolean(rew.bonusPetSkinId);
    return {
      ico: '👑',
      portrait,
      portraitJob: sk ? { godId: sk.godId, ascended: asc, skinId: sk.id } : null,
      qty: isDuo ? (en ? 'DUO ★' : 'DÚO ★') : 'SKIN',
      label: isDuo ? locText(rew, 'label') : locText(sk, 'name') || 'Eclipse Skin',
      rarity: 'legendary',
      skinId: rew.skinId,
      bonusPetSkinId: rew.bonusPetSkinId || null,
    };
  }
  return { ico: '🎁', qty: '', label: '', rarity: 'common' };
}

export class SeasonOneUIController {
  constructor(screens) {
    this.screens = screens;
    this.game = screens.game;
    this.activeBPTab = 'rewards';
    this.bpToastTimer = null;
    this.previewViewer = null;
    this.previewContext = null;

    this.modalBP = document.getElementById('modal-battle-pass');
    this.modalBPRules = document.getElementById('modal-bp-rules');
    this.modal3D = document.getElementById('modal-3d-preview');
    this.modalWeaponSkinPrompt = document.getElementById('modal-weapon-skin-prompt');
    this.modalRewardClaim = document.getElementById('modal-reward-claim');
    this._pendingWeaponPrompt = null;

    this._bindEvents();
  }

  _portraitImgTag(godId, { ascended = false, skinId = null, className = '', alt = '' } = {}) {
    const cached = peekGodPortraitUrl(godId, { ascended, skinId: skinId || null });
    const clsAttr = className ? ` class="${className}"` : '';
    if (cached) {
      return `<img src="${cached}"${clsAttr} alt="${alt}" />`;
    }
    return `<img${clsAttr} style="visibility:hidden" data-portrait-god="${godId}" data-portrait-skin="${skinId || ''}" data-portrait-asc="${ascended ? '1' : '0'}" alt="${alt}" />`;
  }

  _petPortraitImgTag(petId, { skinId = null, treeAwakened = true, resting = false, className = '', alt = '' } = {}) {
    const cached = peekPetPortraitUrl(petId, { skinId: skinId || null, treeAwakened, resting });
    const clsAttr = className ? ` class="${className}"` : '';
    if (cached) {
      return `<img src="${cached}"${clsAttr} alt="${alt}" />`;
    }
    return `<img${clsAttr} style="visibility:hidden" data-portrait-pet="${petId}" data-portrait-petskin="${skinId || ''}" data-portrait-tree="${treeAwakened ? '1' : '0'}" data-portrait-rest="${resting ? '1' : '0'}" alt="${alt}" />`;
  }

  _hydrateDeferredPortraits(rootEl) {
    if (!rootEl) return;
    const targets = Array.from(rootEl.querySelectorAll('img[data-portrait-god], img[data-portrait-pet]'));
    if (targets.length === 0) return;
    requestAnimationFrame(() => {
      let idx = 0;
      const step = () => {
        if (idx >= targets.length) return;
        const img = targets[idx++];
        if (img.isConnected && img.dataset.portraitGod) {
          const godId = img.dataset.portraitGod;
          const skinId = img.dataset.portraitSkin || null;
          const ascended = img.dataset.portraitAsc === '1';
          const url = getGodPortraitUrl(godId, { ascended, skinId });
          if (url && img.isConnected) {
            img.src = url;
            img.style.visibility = 'visible';
            img.parentElement?.querySelector('.bp-cell-ico-fallback')?.remove();
          }
          delete img.dataset.portraitGod;
        } else if (img.isConnected && img.dataset.portraitPet) {
          const petId = img.dataset.portraitPet;
          const skinId = img.dataset.portraitPetskin || null;
          const treeAwakened = img.dataset.portraitTree !== '0';
          const resting = img.dataset.portraitRest === '1';
          const url = getPetPortraitUrl(petId, { skinId, treeAwakened, resting });
          if (url && img.isConnected) {
            img.src = url;
            img.style.visibility = 'visible';
            img.parentElement?.querySelector('.bp-cell-ico-fallback')?.remove();
          }
          delete img.dataset.portraitPet;
        }
        if (idx < targets.length) setTimeout(step, 0);
      };
      setTimeout(step, 0);
    });
  }

  _bindEvents() {
    // Lobby Battle Pass button
    document.getElementById('btn-lobby-bp')?.addEventListener('click', (e) => {
      e.preventDefault();
      e.stopPropagation();
      this.game.sound?.ensureContext?.();
      this.game.sound?.playUiClick?.();
      if (typeof this.game.openBattlePassOverlay === 'function') {
        this.game.openBattlePassOverlay('rewards');
      } else {
        this.openBattlePassModal('rewards');
      }
    });

    // Close Battle Pass modal (direct + delegated handler so touch/mobile devices never miss the click)
    const handleCloseBP = (e) => {
      if (e) {
        e.preventDefault();
        e.stopPropagation();
      }
      this.game.sound?.playUiClick?.();
      if (typeof this.game.closeBattlePassOverlay === 'function') {
        this.game.closeBattlePassOverlay();
      } else {
        this.closeBattlePassModal();
      }
    };
    document.getElementById('btn-bp-close')?.addEventListener('click', handleCloseBP);
    this.modalBP?.addEventListener('click', (e) => {
      if (e.target === this.modalBP || e.target?.closest?.('#btn-bp-close')) {
        handleCloseBP(e);
      }
    });

    // Battle Pass Tabs (Rewards / Missions / Showcase)
    document.querySelectorAll('.bp-tab-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        this.game.sound.playUiClick();
        this.activeBPTab = btn.dataset.bpTab || 'rewards';
        this.renderBattlePassModal();
      });
    });

    // Rules modal
    document.getElementById('btn-bp-rules')?.addEventListener('click', () => {
      this.game.sound.playUiClick();
      this.openBPRulesModal();
    });
    document.getElementById('btn-bp-rules-close')?.addEventListener('click', () => {
      this.game.sound.playUiClick();
      this.modalBPRules?.classList.add('hidden');
    });
    this.modalBPRules?.addEventListener('click', (e) => {
      if (e.target === this.modalBPRules) {
        this.game.sound.playUiClick();
        this.modalBPRules.classList.add('hidden');
      }
    });

    // Buy +1 BP Level (20 ✦)
    document.getElementById('btn-bp-buy-level')?.addEventListener('click', () => {
      const en = isEnglish();
      const res = this.game.save.buyBattlePassLevel();
      if (!res.ok) {
        this.game.sound.playTrapWarning();
        if (res.reason === 'insufficient_fragments') {
          this.showBPToast(
            en
              ? `Need ${BATTLE_PASS_SEASON.buyLevelCostFragments} ✦ Ambrosia Fragments to buy a level.`
              : `Necesitas ${BATTLE_PASS_SEASON.buyLevelCostFragments} ✦ Fragmentos de Ambrosía para subir de nivel.`,
            true
          );
        } else if (res.reason === 'max_level') {
          this.showBPToast(en ? 'Already at Max Level 30!' : '¡Ya alcanzaste el Nivel Máximo 30!', false);
        }
        return;
      }
      this.game.sound.playUpgrade();
      this.showBPToast(
        en ? `⬆ Battle Pass reached Level ${res.level}!` : `⬆ ¡Pase del Olimpo subió a Nivel ${res.level}!`,
        false
      );
      this.renderBattlePassModal();
      this.screens.renderLobby();
    });

    // Claim All Battle Pass rewards
    document.getElementById('btn-bp-claim-all')?.addEventListener('click', () => {
      const en = isEnglish();
      const claimed = this.game.save.claimAllBattlePassRewards();
      if (!Array.isArray(claimed) || claimed.length === 0) {
        this.game.sound.playTrapWarning();
        this.showBPToast(
          en ? 'No unclaimed rewards ready yet.' : 'Aún no tienes recompensas pendientes por reclamar.',
          false
        );
        return;
      }
      this.game.sound.playVictory();
      let totAmb = 0;
      let totEss = 0;
      let totRunes = 0;
      let totSkins = 0;
      let totPetSkins = 0;
      let totEmblems = 0;
      for (const item of claimed) {
        const rw = item?.reward;
        if (!rw) continue;
        if (rw.type === 'fragments') totAmb += rw.amount || 0;
        else if (rw.type === 'essence') totEss += rw.amount || 0;
        else if (rw.type === 'trialRunes') totRunes += rw.amount || 0;
        else if (rw.type === 'skin') {
          totSkins += 1;
          if (rw.bonusPetSkinId) totPetSkins += 1;
        } else if (rw.type === 'petSkin') totPetSkins += 1;
        else if (rw.type === 'emblem') totEmblems += 1;
      }
      const parts = [];
      if (totAmb > 0) parts.push(`+${totAmb} ✦`);
      if (totEss > 0) parts.push(`+${totEss.toLocaleString()} ◈`);
      if (totRunes > 0) parts.push(`+${totRunes} 🎟️`);
      if (totSkins > 0) parts.push(`${totSkins} 👑 Skin`);
      if (totPetSkins > 0) parts.push(`${totPetSkins} 🐾 ${en ? 'Pet Skin' : 'Skin Mascota'}`);
      if (totEmblems > 0) parts.push(`🌑 Emblema`);
      this.showBPToast(
        en
          ? `🎁 Claimed ${claimed.length} rewards: ${parts.join(' · ')}`
          : `🎁 ¡Reclamaste ${claimed.length} recompensas: ${parts.join(' · ')}!`,
        false
      );
      this.game.refreshActivePlayerCosmetics();
      this.renderBattlePassModal();
      this.screens.renderLobby();
    });

    // Unlock Paid Track with Real Money ($4.49 USD — cheaper than 200 ✦ pack!)
    document.getElementById('btn-bp-unlock-money')?.addEventListener('click', async () => {
      this.game.sound.playUiClick();
      const res = await this.game.purchaseStoreProduct(STORE_BATTLE_PASS_PRODUCT.id);
      if (res?.ok) {
        this.renderBattlePassModal();
        this.game.refreshActivePlayerCosmetics();
      }
    });

    // Unlock Paid Track with 200 ✦ Ambrosia Fragments
    document.getElementById('btn-bp-unlock-fragments')?.addEventListener('click', () => {
      const en = isEnglish();
      const res = this.game.store.purchaseBattlePassWithFragments();
      if (!res.ok) {
        this.game.sound.playTrapWarning();
        if (res.reason === 'insufficient_fragments' || res.insufficientFragments) {
          const cost = res.cost ?? BATTLE_PASS_SEASON.costFragments ?? 200;
          const have = res.have ?? this.game.save.getAmbrosiaFragments();
          this.showBPToast(
            en
              ? `You need ${cost} ✦ (have ${have} ✦). Visit the Ambrosia tab in Store or unlock directly for $4.49!`
              : `Necesitas ${cost} ✦ (tienes ${have} ✦). Puedes conseguir ✦ en Tienda o desbloquear el Pase directo por $4.49.`,
            true
          );
        } else {
          this.showBPToast(
            res.error || (en ? 'Could not activate Battle Pass.' : 'No se pudo activar el Pase del Olimpo.'),
            res.reason !== 'already_owned'
          );
          if (res.reason === 'already_owned') this.renderBattlePassModal();
        }
        return;
      }
      this.game.sound.playVictory();
      this.showBPToast(
        en
          ? '👑 OLYMPUS PASS ACTIVATED! Lv.1 Aurelius Eclipse Skin is ready to claim!'
          : '👑 ¡PASE DEL OLIMPO ACTIVADO! ¡Ya puedes reclamar la Skin Eclipse de Aurelius en Niv. 1!',
        false
      );
      this.game.refreshActivePlayerCosmetics();
      this.renderBattlePassModal();
      this.screens.renderLobby();
      this.openRewardClaimModal({
        source: 'ambrosia',
        title: en ? 'OLYMPUS PASS ACTIVATED!' : '¡PASE DEL OLIMPO ACTIVADO!',
        message: en
          ? `Exchanged ${res.cost ?? 200} ✦ Ambrosia · Paid Track + Lv.1 Skin unlocked!`
          : `Canjeado por ${res.cost ?? 200} ✦ Ambrosía · ¡Carril Pago y Skin Niv. 1 desbloqueados!`,
        reward: { battlePassPremium: true },
        receiptId: res.receiptId || '',
      });
    });

    // 3D Turntable Preview Modal bindings
    document.getElementById('btn-preview-3d-close')?.addEventListener('click', () => {
      this.game.sound.playUiClick();
      this.close3DPreviewModal();
    });
    this.modal3D?.addEventListener('click', (e) => {
      if (e.target === this.modal3D) {
        this.game.sound.playUiClick();
        this.close3DPreviewModal();
      }
    });
    document.getElementById('btn-preview-3d-base')?.addEventListener('click', () => {
      if (!this.previewContext) return;
      this.game.sound.playUiClick();
      this._set3DPreviewPhase(false);
    });
    document.getElementById('btn-preview-3d-asc')?.addEventListener('click', () => {
      if (!this.previewContext) return;
      this.game.sound.playUiClick();
      this._set3DPreviewPhase(true);
    });
    document.getElementById('btn-preview-3d-extra')?.addEventListener('click', () => {
      if (!this.previewContext || this.previewContext.mode !== 'pet') return;
      this.game.sound.playUiClick();
      this.previewContext.treeAwakened = !this.previewContext.treeAwakened;
      this._render3DPreviewState();
    });

    // Weapon Skin Confirmation Modal bindings (#modal-weapon-skin-prompt)
    const closeWskin = () => {
      this.game.sound?.playUiClick?.();
      this.closeWeaponSkinPrompt();
    };
    document.getElementById('btn-wskin-prompt-close')?.addEventListener('click', closeWskin);
    document.getElementById('btn-wskin-prompt-keep')?.addEventListener('click', closeWskin);
    this.modalWeaponSkinPrompt?.addEventListener('click', (e) => {
      if (e.target === this.modalWeaponSkinPrompt) closeWskin();
    });
    document.getElementById('btn-wskin-prompt-apply')?.addEventListener('click', () => {
      this._confirmWeaponSkinPromptApply();
    });

    // Visual Reward Claim Modal bindings (#modal-reward-claim)
    const closeRewardModal = () => {
      this.game.sound?.playUiClick?.();
      this.closeRewardClaimModal();
    };
    document.getElementById('btn-reward-claim-close')?.addEventListener('click', closeRewardModal);
    document.getElementById('btn-reward-claim-ok')?.addEventListener('click', closeRewardModal);
    this.modalRewardClaim?.addEventListener('click', (e) => {
      if (e.target === this.modalRewardClaim) closeRewardModal();
    });
  }

  // ==================== BATTLE PASS MODAL ====================

  openBattlePassModal(initialTab = 'rewards') {
    this.modalBP = this.modalBP || document.getElementById('modal-battle-pass');
    this.modalBPRules = this.modalBPRules || document.getElementById('modal-bp-rules');
    this.modal3D = this.modal3D || document.getElementById('modal-3d-preview');
    this.activeBPTab = initialTab || 'rewards';
    if (this.modalBP) {
      this.modalBP.classList.remove('hidden');
    }
    try {
      this.renderBattlePassModal();
    } catch (err) {
      console.error('[BattlePass] render error:', err);
    }
  }

  closeBattlePassModal() {
    (this.modalBP || document.getElementById('modal-battle-pass'))?.classList.add('hidden');
    (this.modalBPRules || document.getElementById('modal-bp-rules'))?.classList.add('hidden');
  }

  showBPToast(msg, isErr = false) {
    const el = document.getElementById('bp-toast');
    if (!el) return;
    el.textContent = msg;
    el.className = `store-toast ${isErr ? 'error' : 'success'}`;
    if (this.bpToastTimer) clearTimeout(this.bpToastTimer);
    this.bpToastTimer = setTimeout(() => el.classList.add('hidden'), 4500);
  }

  renderBattlePassModal() {
    const en = isEnglish();
    const save = this.game.save;
    const bp = save.getBattlePassState();
    const ambrosia = save.getAmbrosiaFragments();

    const ambEl = document.getElementById('bp-ambrosia-val');
    if (ambEl) ambEl.textContent = `${ambrosia}`;

    const eyebrow = document.getElementById('bp-season-eyebrow');
    if (eyebrow) {
      eyebrow.textContent = en
        ? `SEASON I · ${BATTLE_PASS_SEASON.nameEn.toUpperCase()}`
        : `TEMPORADA I · ${BATTLE_PASS_SEASON.name.toUpperCase()}`;
    }
    const titleEl = document.getElementById('bp-modal-title');
    if (titleEl) titleEl.textContent = en ? 'OLYMPUS BATTLE PASS' : 'PASE DEL OLIMPO';

    // Tab highlighting
    document.querySelectorAll('.bp-tab-btn').forEach((btn) => {
      btn.classList.toggle('active', btn.dataset.bpTab === this.activeBPTab);
    });
    document.getElementById('bp-pane-rewards')?.classList.toggle('hidden', this.activeBPTab !== 'rewards');
    document.getElementById('bp-pane-missions')?.classList.toggle('hidden', this.activeBPTab !== 'missions');
    document.getElementById('bp-pane-showcase')?.classList.toggle('hidden', this.activeBPTab !== 'showcase');

    // Mission claimable badge
    let claimableMissions = 0;
    for (const m of BATTLE_PASS_MISSIONS) {
      const p = save.getBattlePassMissionProgress(m);
      if (p.completed && !p.claimed) claimableMissions++;
    }
    const mBadge = document.getElementById('bp-missions-badge');
    if (mBadge) {
      mBadge.textContent = `${claimableMissions}`;
      mBadge.classList.toggle('hidden', claimableMissions <= 0);
    }

    // Level & EXP bar
    const lvEl = document.getElementById('bp-level-val');
    if (lvEl) lvEl.textContent = `${bp.level}`;
    const xpEl = document.getElementById('bp-xp-text');
    const isMax = bp.level >= BATTLE_PASS_SEASON.maxLevel;
    if (xpEl) {
      xpEl.textContent = isMax
        ? en
          ? 'MAX LEVEL 30 REACHED ★'
          : 'NIVEL MÁXIMO 30 ALCANZADO ★'
        : `${bp.xp.toLocaleString()} / ${BATTLE_PASS_SEASON.xpPerLevel.toLocaleString()} EXP`;
    }
    const fillEl = document.getElementById('bp-xp-bar-fill');
    if (fillEl) {
      const pct = isMax ? 100 : Math.min(100, Math.round((bp.xp / BATTLE_PASS_SEASON.xpPerLevel) * 100));
      fillEl.style.width = `${pct}%`;
    }
    const capEl = document.getElementById('bp-weekly-cap-text');
    if (capEl) {
      capEl.textContent = en
        ? `Weekly cap: ${(bp.weeklyXp || 0).toLocaleString()} / ${BATTLE_PASS_SEASON.weeklyXpCap.toLocaleString()}`
        : `Tope semanal: ${(bp.weeklyXp || 0).toLocaleString()} / ${BATTLE_PASS_SEASON.weeklyXpCap.toLocaleString()}`;
    }
    const statusPill = document.getElementById('bp-tier-status-pill');
    if (statusPill) {
      statusPill.className = `bp-status-pill ${bp.premium ? 'paid' : 'free'}`;
      statusPill.textContent = bp.premium
        ? en
          ? '👑 Olympus Pass Active'
          : '👑 Pase del Olimpo Activo'
        : en
        ? '🏛 Mortal Path (Free)'
        : '🏛 Senda del Mortal (Gratis)';
    }

    const buyLvBtn = document.getElementById('btn-bp-buy-level');
    if (buyLvBtn) {
      buyLvBtn.disabled = isMax;
      buyLvBtn.textContent = isMax
        ? en
          ? '★ MAX LV.30'
          : '★ NIV. MÁXIMO'
        : en
        ? `⬆ +1 Level (${BATTLE_PASS_SEASON.buyLevelCostFragments} ✦)`
        : `⬆ +1 Nivel (${BATTLE_PASS_SEASON.buyLevelCostFragments} ✦)`;
    }

    // Footer buttons & live price localization for $4.49 Direct Pass
    const bpProd = this.game.store.getProductById(STORE_BATTLE_PASS_PRODUCT.id) || STORE_BATTLE_PASS_PRODUCT;
    const btnMoney = document.getElementById('btn-bp-unlock-money');
    const btnFrag = document.getElementById('btn-bp-unlock-fragments');
    const btnClaimAll = document.getElementById('btn-bp-claim-all');
    const online = this.game.platform.isOnline();

    if (btnMoney) {
      btnMoney.classList.toggle('hidden', bp.premium);
      btnMoney.disabled = !online;
      btnMoney.textContent = en
        ? `👑 Direct Pass · ${bpProd.priceDisplay}`
        : `👑 Pase Directo · ${bpProd.priceDisplay}`;
    }
    if (btnFrag) {
      btnFrag.classList.toggle('hidden', bp.premium);
      btnFrag.textContent = en
        ? `✦ Unlock (${BATTLE_PASS_SEASON.costFragments} ✦)`
        : `✦ Desbloquear (${BATTLE_PASS_SEASON.costFragments} ✦)`;
    }

    // Count claimable rewards for Claim All button
    let claimableRewards = 0;
    for (const row of BATTLE_PASS_LEVELS) {
      if (row.level <= bp.level) {
        if (row.free && !bp.claimedFree.includes(row.level)) claimableRewards++;
        if (bp.premium && row.paid && !bp.claimedPaid.includes(row.level)) claimableRewards++;
      }
    }
    if (btnClaimAll) {
      btnClaimAll.disabled = claimableRewards <= 0;
      btnClaimAll.textContent =
        claimableRewards > 0
          ? en
            ? `🎁 Claim All (${claimableRewards})`
            : `🎁 Reclamar Todo (${claimableRewards})`
          : en
          ? '✓ All Claimed'
          : '✓ Todo Reclamado';
    }

    const cdEl = document.getElementById('bp-countdown-text');
    if (cdEl) {
      const days = Math.max(
        1,
        Math.ceil(((BATTLE_PASS_SEASON.endTimestampMs || Date.now() + 42 * 86400000) - Date.now()) / (24 * 3600 * 1000))
      );
      cdEl.textContent = en
        ? `⏳ Season I · ${days} days left · Recover 250 ✦ total`
        : `⏳ Temporada I · ${days} días restantes · Recupera 250 ✦ en total`;
    }

    if (this.activeBPTab === 'rewards') {
      this._renderBPRewards(bp, en);
    } else if (this.activeBPTab === 'missions') {
      this._renderBPMissions(en);
    } else {
      this._renderBPShowcase(bp, en);
    }
  }

  _buildBPCell(row, lane, bp, en) {
    const rew = lane === 'free' ? row.free : row.paid;
    const cell = document.createElement('button');
    cell.type = 'button';
    if (!rew) {
      cell.className = 'bp-reward-cell empty';
      cell.disabled = true;
      cell.innerHTML = `<span class="bp-cell-dash">—</span>`;
      return cell;
    }

    const reached = row.level <= bp.level;
    const laneUnlocked = lane === 'free' || bp.premium;
    const claimedList = lane === 'free' ? bp.claimedFree : bp.claimedPaid;
    const isClaimed = claimedList.includes(row.level);
    const canClaim = reached && laneUnlocked && !isClaimed;
    const meta = formatRewardChip(rew, en);

    cell.className = `bp-reward-cell rarity-${meta.rarity} ${lane} ${isClaimed ? 'claimed' : ''} ${canClaim ? 'claimable' : ''} ${!reached || !laneUnlocked ? 'locked' : ''}`;
    cell.title = meta.label;

    const artHtml = meta.portrait
      ? `<img src="${meta.portrait}" class="bp-cell-portrait" alt="${meta.label}" />`
      : meta.portraitJob
      ? `<span class="bp-cell-ico bp-cell-ico-fallback">${meta.ico}</span><img class="bp-cell-portrait" style="visibility:hidden" data-portrait-god="${meta.portraitJob.godId}" data-portrait-skin="${meta.portraitJob.skinId || ''}" data-portrait-asc="${meta.portraitJob.ascended ? '1' : '0'}" alt="${meta.label}" />`
      : meta.petPortraitJob
      ? `<span class="bp-cell-ico bp-cell-ico-fallback">${meta.ico}</span><img class="bp-cell-portrait" style="visibility:hidden" data-portrait-pet="${meta.petPortraitJob.petId}" data-portrait-petskin="${meta.petPortraitJob.skinId || ''}" data-portrait-tree="1" data-portrait-rest="0" alt="${meta.label}" />`
      : `<span class="bp-cell-ico">${meta.ico}</span>`;

    const stateTag = isClaimed
      ? `<span class="bp-cell-state done">✓</span>`
      : canClaim
      ? `<span class="bp-cell-state ready">!</span>`
      : !laneUnlocked
      ? `<span class="bp-cell-state lock">🔒</span>`
      : '';

    cell.innerHTML = `
      ${stateTag}
      <div class="bp-cell-art">${artHtml}</div>
      <span class="bp-cell-qty">${meta.qty}</span>
    `;

    cell.addEventListener('click', () => {
      if (canClaim) {
        const res = this.game.save.claimBattlePassReward(row.level, lane);
        if (res.ok) {
          this.game.sound.playVictory();
          this.showBPToast(
            en ? `🎁 Claimed Lv.${row.level}: ${meta.label}` : `🎁 ¡Reclamado Niv.${row.level}: ${meta.label}!`,
            false
          );
          this.game.refreshActivePlayerCosmetics();
          this.renderBattlePassModal();
          this.screens.renderLobby();
          if (rew.type === 'skin' || rew.type === 'petSkin') {
            this.openRewardClaimModal({
              source: 'inbox',
              title: en ? `BATTLE PASS LV.${row.level} CLAIMED!` : `¡PASE NIV.${row.level} RECLAMADO!`,
              message: meta.label,
              reward: {
                skinId: rew.skinId || null,
                petSkinId: rew.petSkinId || rew.bonusPetSkinId || null,
              },
            });
          }
        }
      } else if (meta.petSkinId) {
        const psk = getPetSkinById(meta.petSkinId);
        if (psk) {
          this.game.sound.playUiClick();
          this.open3DPetPreviewModal({
            petId: psk.petId,
            petSkinId: psk.id,
            treeAwakened: true,
            resting: false,
          });
        }
      } else if (meta.skinId) {
        const sk = getSkinById(meta.skinId);
        if (sk) {
          this.game.sound.playUiClick();
          this.open3DPreviewModal({
            godId: sk.godId,
            skinId: sk.id,
            ascended: sk.id === 'aurelius_eclipse_astral',
          });
        }
      } else if (!laneUnlocked) {
        this.game.sound.playUiClick();
        this.showBPToast(
          en
            ? 'Unlock the Olympus Pass (200 ✦ or $4.49) to claim Paid Track rewards!'
            : '¡Desbloquea el Pase del Olimpo (200 ✦ o $4.49) para reclamar el carril pago!',
          false
        );
      }
    });

    return cell;
  }

  _renderBPRewards(bp, en) {
    const scrollEl = document.getElementById('bp-levels-scroll');
    const pinEl = document.getElementById('bp-pinned-30');
    if (!scrollEl || !pinEl) return;

    scrollEl.innerHTML = '';
    pinEl.innerHTML = '';

    for (const row of BATTLE_PASS_LEVELS) {
      const col = document.createElement('div');
      const isCurrent = row.level === bp.level;
      const isReached = row.level <= bp.level;
      const isFinale = row.level === 30;
      col.className = `bp-level-col ${isCurrent ? 'current' : ''} ${isReached ? 'reached' : ''} ${isFinale ? 'finale' : ''}`;

      const numBadge = document.createElement('div');
      numBadge.className = 'bp-level-num';
      numBadge.textContent = isFinale ? '★ 30' : `${row.level}`;
      col.appendChild(numBadge);

      col.appendChild(this._buildBPCell(row, 'free', bp, en));
      col.appendChild(this._buildBPCell(row, 'paid', bp, en));

      if (isFinale) {
        pinEl.appendChild(col);
      } else {
        scrollEl.appendChild(col);
      }
    }
    this._hydrateDeferredPortraits(this.modalBP);
  }

  _renderBPMissions(en) {
    const wrap = document.getElementById('bp-missions-container');
    if (!wrap) return;
    const save = this.game.save;
    const groups = [
      { key: 'daily', title: en ? '☀️ Daily Missions (Reset 24h)' : '☀️ Misiones Diarias (Reinicio 24h)' },
      { key: 'weekly', title: en ? '🌙 Weekly Missions (Counts toward 10,000 EXP cap)' : '🌙 Misiones Semanales (Cuentan para tope 10,000 EXP)' },
      { key: 'season', title: en ? '👑 Season I Milestones (Exempt from weekly cap!)' : '👑 Hitos de Temporada I (¡Sin tope semanal!)' },
    ];

    wrap.innerHTML = '';
    for (const g of groups) {
      const list = BATTLE_PASS_MISSIONS.filter((m) => m.period === g.key);
      const sec = document.createElement('div');
      sec.className = 'bp-mission-section';
      sec.innerHTML = `<h3 class="bp-mission-sec-title">${g.title}</h3>`;

      const grid = document.createElement('div');
      grid.className = 'bp-mission-grid';

      for (const m of list) {
        const st = save.getBattlePassMissionProgress(m);
        const pct = Math.min(100, Math.round((st.current / Math.max(1, st.target)) * 100));
        const card = document.createElement('div');
        card.className = `bp-mission-card ${st.claimed ? 'claimed' : st.completed ? 'ready' : ''}`;
        card.innerHTML = `
          <div class="bp-m-main">
            <div class="bp-m-head">
              <strong>${locText(m, 'title')}</strong>
              <span class="bp-m-xp">+${m.xp} EXP</span>
            </div>
            <div class="bp-m-bar-row">
              <div class="bp-m-bar"><div class="bp-m-fill" style="width:${pct}%"></div></div>
              <span class="bp-m-cnt">${st.current} / ${st.target}</span>
            </div>
          </div>
          <button type="button" class="btn btn-sm ${st.claimed ? 'btn-ghost' : st.completed ? 'btn-primary' : 'btn-ghost'} bp-m-btn" ${st.claimed || !st.completed ? 'disabled' : ''}>
            ${st.claimed ? (en ? '✓ Claimed' : '✓ Reclamada') : st.completed ? (en ? '🎁 Claim' : '🎁 Reclamar') : (en ? 'In Progress' : 'En curso')}
          </button>
        `;
        const btn = card.querySelector('.bp-m-btn');
        if (st.completed && !st.claimed && btn) {
          btn.addEventListener('click', () => {
            const res = save.claimBattlePassMission(m.id);
            if (res.ok) {
              this.game.sound.playUpgrade();
              this.showBPToast(
                en
                  ? `📜 +${res.addedXp ?? m.xp} Battle Pass EXP! (Lv.${res.level})`
                  : `📜 ¡+${res.addedXp ?? m.xp} EXP del Pase! (Nivel ${res.level})`,
                false
              );
              this.renderBattlePassModal();
              this.screens.renderLobby();
            }
          });
        }
        grid.appendChild(card);
      }

      sec.appendChild(grid);
      wrap.appendChild(sec);
    }
  }

  _renderBPShowcase(bp, en) {
    const wrap = document.getElementById('bp-showcase-container');
    if (!wrap) return;
    const sk1 = SKINS_DATA.aurelius_eclipse_solar;
    const sk2 = SKINS_DATA.aurelius_eclipse_astral;
    const pQ1 = PET_SKINS_DATA.pet_chelonio_eclipse_solar;
    const pC1 = PET_SKINS_DATA.pet_cerberito_eclipse_twilight;
    const pC2 = PET_SKINS_DATA.pet_cerberito_porcelain_ruby;

    wrap.innerHTML = `
      <div class="bp-showcase-lore">
        <span class="bp-showcase-tag">🌑 ${en ? 'SEASON I LORE' : 'LORE DE TEMPORADA I'}</span>
        <h3>${en ? 'Eclipse of Olympus' : 'Eclipse del Olimpo'}</h3>
        <p>${en ? BATTLE_PASS_SEASON.loreEn : BATTLE_PASS_SEASON.lore}</p>
      </div>
      <div class="bp-showcase-grid">
        <div class="bp-showcase-card solar">
          <div class="bp-sc-top">
            <span class="store-ribbon ribbon-gold">${en ? '👑 PASS LV. 1 EXCLUSIVE' : '👑 EXCLUSIVA PASE NIV. 1'}</span>
            <div class="bp-sc-btn-row">
              <button type="button" class="btn btn-ghost btn-pill-sm bp-sc-3d" data-skin-id="${sk1.id}">👁️ ${en ? 'God' : 'Dios'}</button>
              <button type="button" class="btn btn-ghost btn-pill-sm bp-sc-weapon-3d" data-skin-id="${sk1.id}">⚔️ ${en ? 'Weapon' : 'Arma'}</button>
            </div>
          </div>
          <div class="bp-sc-portraits">
            ${this._portraitImgTag('aurelius', { ascended: false, skinId: sk1.id, alt: locText(sk1, 'name') })}
            ${this._portraitImgTag('aurelius', { ascended: true, skinId: sk1.id, className: 'asc-ghost', alt: `${locText(sk1, 'name')} Ascended` })}
          </div>
          <h4>${locText(sk1, 'name')}</h4>
          <p>${locText(sk1, 'subtitle')} · ${locText(sk1, 'vfxNote')}</p>
          <span class="bp-sc-note">${en ? 'Includes separate 3D Weapon Skin + Base & Ascended forms!' : '¡Incluye Aspecto de Arma inspeccionable en 3D + Formas Base y Ascendida!'}</span>
        </div>

        <div class="bp-showcase-card crimson">
          <div class="bp-sc-top">
            <span class="store-ribbon ribbon-crimson">${en ? '★ PASS LV. 30 PRESTIGE DUO' : '★ DÚO PRESTIGIO NIV. 30'}</span>
            <div class="bp-sc-btn-row">
              <button type="button" class="btn btn-ghost btn-pill-sm bp-sc-3d" data-skin-id="${sk2.id}">👁️ ${en ? 'God' : 'Dios'}</button>
              <button type="button" class="btn btn-ghost btn-pill-sm bp-sc-weapon-3d" data-skin-id="${sk2.id}">⚔️ ${en ? 'Weapon' : 'Arma'}</button>
              <button type="button" class="btn btn-ghost btn-pill-sm bp-sc-pet-3d" data-pet-id="cerberito" data-pet-skin-id="${pC2.id}">🐺 ${en ? 'Pet' : 'Mascota'}</button>
            </div>
          </div>
          <div class="bp-sc-portraits">
            ${this._portraitImgTag('aurelius', { ascended: true, skinId: sk2.id, alt: locText(sk2, 'name') })}
            ${this._petPortraitImgTag('cerberito', { skinId: pC2.id, treeAwakened: true, className: 'asc-ghost bp-sc-pet-companion', alt: locText(pC2, 'name') })}
          </div>
          <h4>${locText(sk2, 'name')} + ${locText(pC2, 'name')}</h4>
          <p>${en ? 'Porcelain, Imperial Gold & Ruby Prestige Set: Aurelius + matching Cerberito Hound!' : 'Set Prestigio Porcelana y Rubí: ¡Aurelius + Cerberito Sabueso Imperial a juego!'}</p>
          <span class="bp-sc-note">${en ? 'Unlocks BOTH Aurelius Prestige (Base+Ascended+Weapon) AND Cerberito Porcelain & Ruby!' : '¡Desbloquea AMBOS: Aurelius Prestigio (Base+Ascendida+Arma) Y Cerberito Porcelana y Rubí!'}</span>
        </div>
      </div>

      <div class="bp-showcase-pets-head">
        <strong>🐾 ${en ? 'SEASON I ECLIPSE COMPANION PETS' : 'MASCOTAS DEL ECLIPSE · TEMPORADA I'}</strong>
        <small>${en ? 'Free Track & Lv. 30 Prestige · Custom 3D Active, Rest Forms, Halos & VFX' : 'Carril Gratis y Prestigio Niv. 30 · Forma Activa, Reposo, Halo Nv. 5 y VFX 3D propios'}</small>
      </div>
      <div class="bp-showcase-pets-grid">
        ${[pQ1, pC1, pC2]
          .map((ps) => {
            const pDef = PETS_DATA[ps.petId];
            const ribCls = ps.isPrestige ? 'ribbon-crimson' : 'ribbon-gold';
            const ribTxt = ps.isPrestige
              ? en
                ? '★ PAID LV. 30 DUO'
                : '★ PAGO NIV. 30 DÚO'
              : en
              ? `🆓 FREE LV. ${ps.bpLevel}`
              : `🆓 GRATIS NIV. ${ps.bpLevel}`;
            return `
              <div class="bp-showcase-pet-card ${ps.isPrestige ? 'crimson' : 'solar'}">
                <div class="bp-sc-top">
                  <span class="store-ribbon ${ribCls}">${ribTxt}</span>
                  <button type="button" class="btn btn-ghost btn-pill-sm bp-sc-pet-3d" data-pet-id="${ps.petId}" data-pet-skin-id="${ps.id}">👁️ 3D</button>
                </div>
                <div class="bp-sc-pet-art">
                  ${this._petPortraitImgTag(ps.petId, { skinId: ps.id, treeAwakened: true, alt: locText(ps, 'name') })}
                </div>
                <h4>${pDef?.icon || '🐾'} ${pDef?.name || ps.petId} · ${locText(ps, 'name')}</h4>
                <p>${locText(ps, 'lore')}</p>
              </div>
            `;
          })
          .join('')}
      </div>
    `;

    wrap.querySelectorAll('.bp-sc-3d').forEach((btn) => {
      btn.addEventListener('click', () => {
        const sid = btn.dataset.skinId;
        this.game.sound.playUiClick();
        this.open3DPreviewModal({
          godId: 'aurelius',
          skinId: sid,
          ascended: sid === 'aurelius_eclipse_astral',
        });
      });
    });
    wrap.querySelectorAll('.bp-sc-weapon-3d').forEach((btn) => {
      btn.addEventListener('click', () => {
        const sid = btn.dataset.skinId;
        const sk = getSkinById(sid);
        if (!sk) return;
        this.game.sound.playUiClick();
        this.open3DWeaponPreviewModal({
          godId: sk.godId,
          skinId: sk.id,
          weaponSkinId: sk.weaponSkinId,
          evolved: sk.id === 'aurelius_eclipse_astral',
        });
      });
    });
    wrap.querySelectorAll('.bp-sc-pet-3d').forEach((btn) => {
      btn.addEventListener('click', () => {
        const petId = btn.dataset.petId;
        const petSkinId = btn.dataset.petSkinId;
        this.game.sound.playUiClick();
        this.open3DPetPreviewModal({
          petId,
          petSkinId,
          treeAwakened: true,
          resting: false,
        });
      });
    });
    this._hydrateDeferredPortraits(wrap);
  }

  openBPRulesModal() {
    const en = isEnglish();
    const body = document.getElementById('bp-rules-body');
    if (body) {
      body.innerHTML = en
        ? `
          <ul>
            <li><strong>30 Levels · 1,000 EXP per level:</strong> Complete Daily, Weekly, and Season missions to advance through Season I: <em>Eclipse of Olympus</em>.</li>
            <li><strong>Mortal Path (Free):</strong> Guarantees <strong>30 ✦ Ambrosia Fragments</strong> (Lv. 5, 10, 15, 20, 30), <strong>10,000 ◈ Essence</strong>, <strong>3 Trial Runes</strong>, the collectible <strong>Season I Emblem (Lv. 25)</strong>, and <strong>2 Free Eclipse Pet Aspects</strong> (Quelonio Lv. 11 &amp; Cerberito Lv. 27).</li>
            <li><strong>Olympus Pass (200 ✦ or $4.49 Direct):</strong> Unlocks <strong>+220 ✦</strong> (<strong>250 ✦ total</strong> — pays for itself with profit!), <strong>+15,000 ◈</strong> (25,000 ◈ total), <strong>2 Exclusive Aurelius Eclipse Skins</strong> (Lv. 1 &amp; Lv. 30 Prestige), and the matching <strong>Cerberito Porcelain &amp; Ruby Prestige Pet Aspect</strong> in the Lv. 30 Duo!</li>
            <li><strong>Ascended Skin Phase &amp; Pet Garden 3D Selector:</strong> Every God Skin includes Base &amp; Ascended 3D forms, inspectable Weapon Skin, and Eclipse VFX. Every Pet Aspect can be previewed in 360° 3D (Active, Rest Form &amp; Lv. 5 Halo) and equipped right inside the Pet Garden.</li>
            <li><strong>Fragments of Ambrosia in Tier 4:</strong> Only on <strong>Hard &amp; Torment</strong> (never Normal), conquering either Tier 4 realm gives a rare chance to open the hidden <strong>Obsidian Chamber of Ambrosia</strong> upon crossing the final portal.</li>
          </ul>
        `
        : `
          <ul>
            <li><strong>30 Niveles · 1,000 EXP por nivel:</strong> Completa misiones Diarias, Semanales y de Temporada para progresar en la Temporada I: <em>Eclipse del Olimpo</em>.</li>
            <li><strong>Senda del Mortal (Gratis):</strong> Garantiza <strong>30 ✦ Fragmentos de Ambrosía</strong> (Niv. 5, 10, 15, 20 y 30), <strong>10,000 ◈ Esencia Divina</strong>, <strong>3 Runas de Prueba</strong>, el <strong>Emblema de Temporada I (Niv. 25)</strong> y <strong>2 Aspectos Gratis de Mascota</strong> (Quelonio Niv. 11 y Cerberito Niv. 27).</li>
            <li><strong>Pase del Olimpo (200 ✦ o $4.49 directo):</strong> Desbloquea <strong>+220 ✦</strong> (<strong>250 ✦ totales</strong> — ¡recuperas todo y ganas extra!), <strong>+15,000 ◈</strong> (25,000 ◈ totales), <strong>2 Skins Exclusivas de Aurelius</strong> (Niv. 1 y Prestigio Niv. 30) y el <strong>Dúo Prestigio de Cerberito Porcelana y Rubí</strong> en el Niv. 30.</li>
            <li><strong>Fase Ascendida y Selector 3D del Jardín:</strong> Todas las Skins de Dios incluyen forma Base y Ascendida, Aspecto de Arma inspeccionable por separado y efectos visuales propios. Los Aspectos de Mascota incluyen Forma Activa, Reposo, Halo Nv. 5 y selector 3D directo en el Jardín de Mascotas.</li>
            <li><strong>Ambrosía en Tier 4:</strong> Exclusivamente en <strong>Difícil y Tormento</strong> (nunca en Normal), superar cualquiera de los dos biomas Tier 4 puede abrir por fortuna el pasillo oculto de obsidiana con un Fragmento de Ambrosía ✦.</li>
          </ul>
        `;
    }
    this.modalBPRules?.classList.remove('hidden');
  }

  // ==================== GOD STELE "🎨 ASPECTOS" TAB ====================

  renderSteleSkinsTab(godId) {
    const phaseBar = document.getElementById('lobby-skin-phase-bar');
    const listEl = document.getElementById('lobby-skins-list');
    if (!phaseBar || !listEl || !godId || !GODS_DATA[godId]) return;

    const en = isEnglish();
    const save = this.game.save;
    const godData = GODS_DATA[godId];
    const godUnlocked = save.isGodUnlocked(godId);
    const prog = save.getGodProgress(godId);
    const equippedSkinId = save.getEquippedSkinId(godId);
    const activePhase = save.getEquippedSkinPhase(godId);
    const skins = getSkinsForGod(godId);

    const makePortraitImgHtml = (skinId, asc, altTxt) => {
      const cached = peekGodPortraitUrl(godId, { ascended: asc, skinId: skinId || null });
      if (cached) {
        return `<img src="${cached}" alt="${altTxt}" />`;
      }
      return `<img style="visibility:hidden" data-portrait-god="${godId}" data-portrait-skin="${skinId || ''}" data-portrait-asc="${asc ? '1' : '0'}" alt="${altTxt}" />`;
    };

    // Phase Toggle Bar (Base vs 👑 Ascended — enabled as soon as the God is Ascended;
    // Ascended players can freely toggle between Base Form and Ascended Form!)
    const canToggleAsc = godUnlocked && prog.ascended;
    const effectiveAsc = canToggleAsc ? save.getEffectiveVisualAscended(godId) : false;
    const phaseLockNote = !godUnlocked
      ? en
        ? 'Awaken & Ascend this God'
        : 'Despierta y asciende a este Dios'
      : en
      ? 'Ascend God at Forger'
      : 'Asciende al Dios en el Forjador';

    phaseBar.innerHTML = `
      <div class="skin-phase-head">
        <span class="skin-phase-lbl">${en ? 'VISUAL PHASE' : 'FASE VISUAL'}</span>
        ${!canToggleAsc ? `<span class="skin-phase-lock-note">🔒 ${phaseLockNote}</span>` : ''}
      </div>
      <div class="skin-phase-toggle-group">
        <button type="button" class="phase-toggle-btn ${!effectiveAsc ? 'active' : ''}" data-phase="base">
          ⚡ ${en ? 'Base Form' : 'Fase Base'}
        </button>
        <button type="button" class="phase-toggle-btn ${canToggleAsc && effectiveAsc ? 'active' : ''}" data-phase="ascended" ${!canToggleAsc ? 'disabled' : ''}>
          👑 ${en ? 'Ascended' : 'Ascendida'}
        </button>
      </div>
    `;
    phaseBar.querySelectorAll('.phase-toggle-btn').forEach((btn) => {
      btn.addEventListener('click', (e) => {
        e.preventDefault();
        e.stopPropagation();
        if (btn.disabled) return;
        this.game.sound?.playUiClick?.();
        save.setEquippedSkinPhase(godId, btn.dataset.phase);
        try {
          this.game.refreshActivePlayerCosmetics(godId);
        } catch (err) {
          console.warn('[SeasonOneUI] refreshActivePlayerCosmetics phase error:', err);
        }
        this.renderSteleSkinsTab(godId);
        this.screens.renderLobby?.();
      });
    });

    // Build Skin Cards: Default Classic + every Skin belonging strictly to this God
    listEl.innerHTML = '';

    // 1) Classic Default Appearance card for this specific God
    const classicCard = document.createElement('div');
    const isClassicEq = !equippedSkinId;
    classicCard.className = `stele-skin-card ${godUnlocked && isClassicEq ? 'equipped' : ''}`;
    const classicBtnCls = !godUnlocked
      ? 'btn-ghost'
      : isClassicEq
      ? 'store-owned-btn'
      : 'btn-primary';
    const classicBtnLabel = !godUnlocked
      ? isClassicEq
        ? en
          ? '🔒 Original (Locked God)'
          : '🔒 Clásico (Dios bloqueado)'
        : en
        ? 'Use Classic'
        : 'Usar Clásico'
      : isClassicEq
      ? en
        ? '✓ Equipped'
        : '✓ Equipado'
      : en
      ? 'Equip'
      : 'Equipar';

    classicCard.innerHTML = `
      <div class="stele-skin-thumb">
        ${makePortraitImgHtml(null, effectiveAsc, godData.name)}
        <button type="button" class="skin-3d-mini-btn" title="Ver en 3D">👁️</button>
      </div>
      <div class="stele-skin-info">
        <div class="stele-skin-head">
          <strong>${en ? `Classic ${godData.name}` : `${godData.name} · Clásico`}</strong>
          <span class="skin-tag-pill default">${en ? 'Original' : 'Original'}</span>
        </div>
        <p>${en ? 'Original Pantheon divine armor.' : 'Armadura divina original del Panteón.'}</p>
        <button type="button" class="btn btn-pill-sm ${classicBtnCls} stele-skin-act" ${isClassicEq ? 'disabled' : ''}>
          ${classicBtnLabel}
        </button>
      </div>
    `;
    classicCard.querySelector('.skin-3d-mini-btn')?.addEventListener('click', (e) => {
      e.preventDefault();
      e.stopPropagation();
      this.game.sound?.playUiClick?.();
      this.open3DPreviewModal({ godId, skinId: null, ascended: effectiveAsc });
    });
    classicCard.querySelector('.stele-skin-act')?.addEventListener('click', (e) => {
      e.preventDefault();
      e.stopPropagation();
      if (isClassicEq) return;
      this.applySkinSelection(godId, null, { promptWeapon: true });
    });
    listEl.appendChild(classicCard);

    // 2) Season I Skins for this specific God (if any)
    if (skins.length === 0) {
      const soon = document.createElement('div');
      soon.className = 'stele-skin-empty';
      soon.textContent = en
        ? `${godData.name} doesn't have Season Aspects yet. Mythic Aspects arrive in upcoming Seasons!`
        : `${godData.name} aún no tiene Aspectos de Temporada. ¡Próximas temporadas traerán Aspectos Míticos para este Dios!`;
      listEl.appendChild(soon);
      this._hydrateDeferredPortraits(listEl);
      return;
    }

    for (const sk of skins) {
      const owned = save.isSkinUnlocked(sk.id);
      const isEq = equippedSkinId === sk.id;
      const card = document.createElement('div');
      card.className = `stele-skin-card ${isEq ? 'equipped' : ''} ${owned ? 'owned' : 'locked'}`;
      const badgeCls = sk.source === 'battle_pass' ? 'bp' : 'eclipse';
      const badgeTxt =
        sk.source === 'battle_pass'
          ? sk.bpLevel === 30
            ? en
              ? '★ BP Lv.30'
              : '★ Pase Niv.30'
            : en
            ? '👑 BP Lv.1'
            : '👑 Pase Niv.1'
          : en
          ? '🌑 Eclipse T1'
          : '🌑 Eclipse T1';

      let actHtml = '';
      if (isEq) {
        actHtml = `<button type="button" class="btn btn-pill-sm store-owned-btn stele-skin-act" disabled>${en ? '✓ Equipped' : '✓ Equipado'}</button>`;
      } else if (owned) {
        actHtml = `<button type="button" class="btn btn-pill-sm btn-primary stele-skin-act">${en ? 'Equip Aspect' : 'Equipar Aspecto'}</button>`;
      } else if (sk.source === 'battle_pass') {
        actHtml = `<button type="button" class="btn btn-pill-sm btn-bp-money stele-skin-act">🏆 ${en ? 'View in Battle Pass' : 'Ver en Pase'}</button>`;
      } else {
        actHtml = `<button type="button" class="btn btn-pill-sm btn-bp-frag stele-skin-act">✦ ${en ? `Unlock (${sk.priceFragments} ✦)` : `Desbloquear (${sk.priceFragments} ✦)`}</button>`;
      }

      card.innerHTML = `
        <div class="stele-skin-thumb">
          ${makePortraitImgHtml(sk.id, effectiveAsc, locText(sk, 'name'))}
          <button type="button" class="skin-3d-mini-btn" title="Ver en 3D">👁️</button>
        </div>
        <div class="stele-skin-info">
          <div class="stele-skin-head">
            <strong>${locText(sk, 'name')}</strong>
            <span class="skin-tag-pill ${badgeCls}">${badgeTxt}</span>
          </div>
          <p>${locText(sk, 'vfxNote')}</p>
          ${actHtml}
        </div>
      `;

      card.querySelector('.skin-3d-mini-btn')?.addEventListener('click', (e) => {
        e.preventDefault();
        e.stopPropagation();
        this.game.sound?.playUiClick?.();
        this.open3DPreviewModal({ godId, skinId: sk.id, ascended: effectiveAsc });
      });

      card.querySelector('.stele-skin-act')?.addEventListener('click', (e) => {
        e.preventDefault();
        e.stopPropagation();
        if (owned) {
          this.applySkinSelection(godId, sk.id, { promptWeapon: true });
        } else if (sk.source === 'battle_pass') {
          this.game.sound?.playUiClick?.();
          this.game.openBattlePassOverlay('rewards');
        } else {
          // Buy directly if enough Fragments, otherwise open Store -> Skins tab
          if (save.getAmbrosiaFragments() >= sk.priceFragments) {
            const res = this.game.store.purchaseSkinWithFragments(sk.id);
            if (res.ok) {
              this.game.sound?.playVictory?.();
              this.applySkinSelection(godId, sk.id, { promptWeapon: false, playSound: false });
              this.openRewardClaimModal({
                source: 'ambrosia',
                title: locText(sk, 'name'),
                message: en
                  ? `Exchanged ${res.cost ?? sk.priceFragments} ✦ Ambrosia`
                  : `Canjeado por ${res.cost ?? sk.priceFragments} ✦ Ambrosía`,
                reward: { skinId: sk.id },
                receiptId: res.receiptId || '',
                onClose: () => this.applySkinSelection(godId, sk.id, { promptWeapon: true, playSound: false }),
              });
              return;
            }
          }
          this.game.sound?.playUiClick?.();
          this.game.openStoreOverlay('skins');
        }
      });

      listEl.appendChild(card);
    }

    this._hydrateDeferredPortraits(listEl);
  }

  // ==================== WEAPON CODEX "🎨 ASPECTO DEL ARMA" TOGGLE ====================

  renderCodexWeaponSkins(weapon) {
    const wrap = document.getElementById('codex-detail-skins');
    if (!wrap) return;
    const en = isEnglish();
    const save = this.game.save;
    const availableSkins = getWeaponSkinsForWeapon(weapon?.id);

    if (!weapon || availableSkins.length === 0) {
      wrap.classList.add('hidden');
      wrap.innerHTML = '';
      return;
    }

    const activeWSkinId = save.getEquippedWeaponSkinId(weapon.id);
    // Update the codex preview image immediately if a weapon skin is active!
    const imgEl = document.getElementById('codex-detail-img');
    if (imgEl && activeWSkinId) {
      const skinnedUrl = getWeaponSkinPortraitUrl(weapon, activeWSkinId);
      if (skinnedUrl) imgEl.src = skinnedUrl;
    }

    wrap.classList.remove('hidden');
    wrap.innerHTML = `
      <div class="codex-skins-head">
        <span>🎨 ${en ? 'WEAPON ASPECT' : 'ASPECTO DEL ARMA'}</span>
        <small>${en ? 'Apply or restore default look' : 'Aplica un aspecto o déjala normal'}</small>
      </div>
      <div class="codex-skins-pills"></div>
    `;

    const pillsWrap = wrap.querySelector('.codex-skins-pills');

    const syncGridThumb = () => {
      const gridImg = document.querySelector(
        `#codex-unlocked-grid [data-weapon-id="${weapon.id}"] .codex-card-art img, #codex-locked-grid [data-weapon-id="${weapon.id}"] .codex-card-art img`
      );
      if (gridImg) {
        const st = save.getWeaponCodexStatus(weapon);
        gridImg.src = this.screens._getWeaponThumb(weapon, Boolean(st?.showArtwork));
      }
    };

    // Normal option
    const normBtn = document.createElement('button');
    normBtn.type = 'button';
    normBtn.className = `codex-skin-pill ${!activeWSkinId ? 'active' : ''}`;
    normBtn.textContent = en ? '⚔ Normal' : '⚔ Normal';
    normBtn.addEventListener('click', () => {
      this.game.sound.playUiClick();
      save.equipWeaponSkin(weapon.id, null);
      this.game.refreshActivePlayerCosmetics();
      syncGridThumb();
      this.screens.openWeaponCodexDetail(weapon);
    });
    pillsWrap.appendChild(normBtn);

    // Unlocked & locked Eclipse weapon skins
    for (const ws of availableSkins) {
      const owned = save.isWeaponSkinUnlocked(ws.id);
      const isEq = activeWSkinId === ws.id;
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = `codex-skin-pill ${isEq ? 'active' : ''} ${!owned ? 'locked' : ''}`;
      btn.disabled = !owned;
      btn.textContent = `${owned ? '🌑' : '🔒'} ${locText(ws, 'name')}`;
      btn.title = owned
        ? locText(ws, 'name')
        : en
        ? 'Unlocked automatically with the matching Eclipse God Skin'
        : 'Se desbloquea automáticamente al obtener la Skin Eclipse de este Dios';
      if (owned) {
        btn.addEventListener('click', () => {
          this.game.sound.playUpgrade();
          save.equipWeaponSkin(weapon.id, ws.id);
          this.game.refreshActivePlayerCosmetics();
          syncGridThumb();
          this.screens.openWeaponCodexDetail(weapon);
        });
      }
      pillsWrap.appendChild(btn);
    }
  }

  // ==================== UPGRADED VISUAL STORE TABS (SKINS / FRAGMENTS / GODS 3D) ====================

  renderStoreSkinsTab(gridEl) {
    const en = isEnglish();
    const save = this.game.save;
    const online = this.game.platform.isOnline();
    gridEl.className = 'store-products-grid tab-skins';
    gridEl.innerHTML = '';

    for (const skinId of SKIN_IDS) {
      const sk = SKINS_DATA[skinId];
      const god = GODS_DATA[sk.godId];
      const owned = save.isSkinUnlocked(skinId);
      const isEquipped = save.getEquippedSkinId(sk.godId) === skinId;
      const isBP = sk.source === 'battle_pass';
      const directProd = !isBP ? this.game.store.getProductById(sk.directProductId) || getSkinDirectProduct(skinId) : null;
      const portraitHtml = this._portraitImgTag(sk.godId, {
        ascended: skinId === 'aurelius_eclipse_astral',
        skinId,
        className: 'store-skin-portrait',
        alt: locText(sk, 'name'),
      });

      const card = document.createElement('div');
      card.className = `store-product-card store-skin-card ${owned ? 'owned' : ''} ${isBP ? 'bp-exclusive' : ''}`;
      const ribbonCls = isBP
        ? sk.bpLevel === 30
          ? 'ribbon-crimson'
          : 'ribbon-gold'
        : sk.rarity === 'epic'
        ? 'ribbon-gold'
        : 'ribbon-purple';
      const ribbonTxt = isBP
        ? sk.bpLevel === 30
          ? en
            ? '★ BATTLE PASS LV.30'
            : '★ PASE NIV. 30 PRESTIGIO'
          : en
          ? '👑 BATTLE PASS LV.1'
          : '👑 EXCLUSIVA PASE NIV. 1'
        : sk.rarity === 'epic'
        ? en
          ? '⚔️ SEASON I · EPIC'
          : '⚔️ TEMPORADA I · ÉPICA'
        : en
        ? '🌑 SEASON I · ECLIPSE'
        : '🌑 TEMPORADA I · ECLIPSE';

      let actionsHtml = '';
      if (owned) {
        actionsHtml = `
          <button type="button" class="btn ${isEquipped ? 'store-owned-btn' : 'btn-primary'} lobby-full-btn skin-equip-btn" ${isEquipped ? 'disabled' : ''}>
            ${isEquipped ? (en ? '✓ Equipped' : '✓ Equipado') : en ? '🎨 Equip Now' : '🎨 Equipar Ahora'}
          </button>
        `;
      } else if (isBP) {
        actionsHtml = `
          <button type="button" class="btn btn-bp-money lobby-full-btn skin-go-bp-btn">
            🏆 ${en ? 'Get in Battle Pass' : 'Conseguir en el Pase'}
          </button>
        `;
      } else {
        const priceTxt = directProd?.priceDisplay || '$4.99';
        actionsHtml = `
          <div class="skin-dual-buy-row">
            <button type="button" class="btn btn-bp-frag skin-buy-frag-btn">✦ ${sk.priceFragments} ✦</button>
            <button type="button" class="btn btn-primary skin-buy-money-btn" ${!online ? 'disabled' : ''}>🛒 ${priceTxt}</button>
          </div>
        `;
      }

      card.innerHTML = `
        <div class="store-card-top-bar">
          <span class="store-ribbon ${ribbonCls}">${ribbonTxt}</span>
          <button type="button" class="btn btn-ghost btn-pill-sm skin-3d-btn" title="Ver modelo 3D interactivo">👁️ 3D</button>
        </div>
        <div class="store-skin-stage">
          ${portraitHtml}
          <span class="store-skin-god-chip">${god?.icon || '⚡'} ${god?.name || sk.godId}</span>
        </div>
        <div class="store-skin-body">
          <h3>${locText(sk, 'name')}</h3>
          <p class="store-skin-sub">${locText(sk, 'vfxNote')}</p>
          <span class="store-skin-inc">${en ? 'Base + Ascended 3D · Weapon Skin · VFX' : 'Base + Ascendida 3D · Arma · VFX'}</span>
        </div>
        ${actionsHtml}
      `;

      card.querySelector('.skin-3d-btn')?.addEventListener('click', (e) => {
        e.preventDefault();
        e.stopPropagation();
        this.game.sound?.playUiClick?.();
        const godUnlocked = save.isGodUnlocked(sk.godId);
        const defaultAsc =
          godUnlocked && save.getGodProgress(sk.godId)?.ascended
            ? save.getEffectiveVisualAscended(sk.godId)
            : sk.id === 'aurelius_eclipse_astral';
        this.open3DPreviewModal({
          godId: sk.godId,
          skinId: sk.id,
          ascended: defaultAsc,
        });
      });

      card.querySelector('.skin-equip-btn')?.addEventListener('click', (e) => {
        e.preventDefault();
        e.stopPropagation();
        this.applySkinSelection(sk.godId, sk.id, { fromStore: true, promptWeapon: true });
      });

      card.querySelector('.skin-go-bp-btn')?.addEventListener('click', (e) => {
        e.preventDefault();
        e.stopPropagation();
        this.game.sound?.playUiClick?.();
        this.game.closeStoreOverlay();
        this.game.openBattlePassOverlay('rewards');
      });

      const fragBtn = card.querySelector('.skin-buy-frag-btn');
      fragBtn?.addEventListener('click', (e) => {
        e.preventDefault();
        e.stopPropagation();
        if (fragBtn.disabled) return;
        fragBtn.disabled = true;
        const res = this.game.store.purchaseSkinWithFragments(sk.id);
        if (!res.ok) {
          fragBtn.disabled = false;
          this.game.sound?.playTrapWarning?.();
          if (res.reason === 'already_owned' || res.alreadyOwned) {
            this.screens.showStoreToast(
              res.error || (en ? 'You already own this aspect!' : '¡Ya posees este aspecto!'),
              false
            );
            this.screens.renderStoreModal();
            return;
          }
          if (res.reason === 'insufficient_fragments' || res.insufficientFragments) {
            const cost = res.cost ?? sk.priceFragments ?? 200;
            const have = res.have ?? save.getAmbrosiaFragments();
            this.screens.showStoreToast(
              en
                ? `Need ${cost} ✦ Ambrosia (you have ${have} ✦). Visit the Ambrosia tab!`
                : `Necesitas ${cost} ✦ Ambrosía (tienes ${have} ✦). ¡Visita la pestaña Ambrosía!`,
              true
            );
            return;
          }
          this.screens.showStoreToast(
            res.error || (en ? 'Could not unlock this aspect.' : 'No se pudo desbloquear este aspecto.'),
            true
          );
          return;
        }
        this.game.sound?.playVictory?.();
        this.applySkinSelection(sk.godId, sk.id, {
          fromStore: true,
          promptWeapon: false,
          playSound: false,
          toastMsg: en
            ? `🎨 Unlocked & equipped ${locText(sk, 'name')}!`
            : `🎨 ¡Desbloqueado y equipado: ${locText(sk, 'name')}!`,
        });
        this.openRewardClaimModal({
          source: 'ambrosia',
          title: locText(sk, 'name'),
          message: en
            ? `Exchanged ${res.cost ?? sk.priceFragments ?? 200} ✦ Ambrosia`
            : `Canjeado por ${res.cost ?? sk.priceFragments ?? 200} ✦ Ambrosía`,
          reward: { skinId: sk.id },
          receiptId: res.receiptId || '',
          onClose: () =>
            this.applySkinSelection(sk.godId, sk.id, {
              fromStore: true,
              promptWeapon: true,
              playSound: false,
            }),
        });
      });

      card.querySelector('.skin-buy-money-btn')?.addEventListener('click', async (e) => {
        e.preventDefault();
        e.stopPropagation();
        if (!directProd) return;
        const res = await this.game.purchaseStoreProduct(directProd.id, {
          onCelebrationClose: () =>
            this.applySkinSelection(sk.godId, sk.id, {
              fromStore: true,
              promptWeapon: true,
              playSound: false,
            }),
        });
        if (res?.ok) {
          this.applySkinSelection(sk.godId, sk.id, {
            fromStore: true,
            promptWeapon: false,
            playSound: false,
          });
        } else {
          this.screens.renderStoreModal();
        }
      });

      gridEl.appendChild(card);
    }
    this._hydrateDeferredPortraits(gridEl);
  }

  renderStoreFragmentsTab(gridEl) {
    const en = isEnglish();
    const save = this.game.save;
    const store = this.game.store;
    const online = this.game.platform.isOnline();
    const bpOwned = Boolean(save.getBattlePassState()?.premium);
    const bpProd = store.getProductById(STORE_BATTLE_PASS_PRODUCT.id) || STORE_BATTLE_PASS_PRODUCT;

    gridEl.className = 'store-products-grid tab-fragments';
    gridEl.innerHTML = '';

    // 1) Featured Direct Battle Pass Banner ($4.49 USD — cheaper than buying 200 ✦ at $4.99!)
    const bpBanner = document.createElement('div');
    bpBanner.className = `store-product-card store-bp-direct-banner ${bpOwned ? 'owned' : ''}`;
    bpBanner.innerHTML = `
      <div class="bp-direct-art">
        ${this._portraitImgTag('aurelius', { ascended: true, skinId: 'aurelius_eclipse_solar', alt: 'Aurelius Eclipse' })}
      </div>
      <div class="bp-direct-copy">
        <span class="store-ribbon ribbon-gold">${en ? '★ BEST DEAL · SAVE vs 200 ✦ PACK' : '★ MEJOR OFERTA · MÁS ECONÓMICO QUE 200 ✦'}</span>
        <h3>${en ? 'Olympus Battle Pass · Season I' : 'Pase del Olimpo · Temporada I'}</h3>
        <p>${en ? 'Direct unlock for less than the 200 ✦ pack! Recover 250 ✦ total + 25,000 ◈ + 2 Exclusive Aurelius Skins.' : '¡Desbloqueo directo más barato que comprar 200 ✦! Recupera 250 ✦ totales + 25,000 ◈ + 2 Skins Exclusivas de Aurelius.'}</p>
      </div>
      <div class="bp-direct-cta">
        <button type="button" class="btn ${bpOwned ? 'store-owned-btn' : 'btn-bp-money'} store-buy-btn" ${bpOwned || !online ? 'disabled' : ''}>
          ${bpOwned ? (en ? '✓ Pass Active' : '✓ Pase Activo') : `👑 ${bpProd.priceDisplay}`}
        </button>
        <button type="button" class="btn btn-ghost btn-pill-sm bp-direct-open-btn">${en ? 'View 30 Levels →' : 'Ver 30 Niveles →'}</button>
      </div>
    `;
    bpBanner.querySelector('.store-buy-btn')?.addEventListener('click', async () => {
      if (bpOwned) return;
      await this.game.purchaseStoreProduct(bpProd.id);
      this.screens.renderStoreModal();
    });
    bpBanner.querySelector('.bp-direct-open-btn')?.addEventListener('click', () => {
      this.game.sound.playUiClick();
      this.game.closeStoreOverlay();
      this.game.openBattlePassOverlay('rewards');
    });
    gridEl.appendChild(bpBanner);

    // 2) 4 Ambrosia Fragment Packs (60 / 200 / 450 / 1,000 ✦)
    for (const rawPack of STORE_AMBROSIA_PACKS) {
      const pack = store.getProductById(rawPack.id) || rawPack;
      const amt = Number(pack.reward?.ambrosiaFragments || 0);
      const isPopular = pack.id === 'aog_ambrosia_200';
      const isBest = pack.id === 'aog_ambrosia_1000';
      const card = document.createElement('div');
      card.className = `store-product-card store-ambrosia-card ${isBest ? 'best-value' : isPopular ? 'popular' : ''}`;
      const badgeHtml = pack.badge
        ? `<span class="store-ribbon ${isBest ? 'ribbon-gold' : isPopular ? 'ribbon-crimson' : 'ribbon-purple'}">${pack.badge}</span>`
        : `<span class="store-ess-tier-lbl">${en ? 'Standard' : 'Básico'}</span>`;
      const gemCount = amt >= 1000 ? 5 : amt >= 450 ? 4 : amt >= 200 ? 3 : 2;
      const gemSvg = `<div class="ambrosia-gem-cluster count-${gemCount}" aria-hidden="true">${'✦'.repeat(gemCount)}</div>`;

      card.innerHTML = `
        <div class="store-ess-head">${badgeHtml}</div>
        <div class="store-ambrosia-vitrine">${gemSvg}</div>
        <div class="store-ambrosia-amount">✦ ${amt.toLocaleString()}</div>
        <h3 class="store-ess-name">${en ? `${amt.toLocaleString()} Ambrosia Fragments` : pack.name}</h3>
        <button class="btn btn-bp-frag lobby-full-btn store-buy-btn" type="button" ${!online ? 'disabled' : ''}>
          ${!online ? t('store.offlinePriceBtn', { price: pack.priceDisplay }) : pack.priceDisplay}
        </button>
      `;
      card.querySelector('.store-buy-btn')?.addEventListener('click', () => {
        this.game.purchaseStoreProduct(pack.id);
      });
      gridEl.appendChild(card);
    }
    this._hydrateDeferredPortraits(gridEl);
  }

  /**
   * Builds an upgraded visual God direct-unlock card using a real cached 3D portrait + 👁️ 3D button!
   */
  buildVisualGodStoreCard(rawProd, owned, online) {
    const en = isEnglish();
    const prod = locStoreProduct(rawProd);
    const gData = GODS_DATA[rawProd.godId];
    const gLoc = gData ? locGod(gData) : null;
    const uCfg = GOD_UNLOCK_CONFIG[rawProd.godId] || { cost: 0 };
    const hexColor = typeof gData?.color === 'number' ? `#${gData.color.toString(16).padStart(6, '0')}` : '#d99a26';
    const portraitHtml = this._portraitImgTag(rawProd.godId, {
      ascended: false,
      skinId: null,
      className: 'store-god-portrait-img',
      alt: gData?.name || prod.name,
    });
    const starter = getStarterWeapon(rawProd.godId, false);
    const saveCostTxt =
      uCfg.cost > 0
        ? en
          ? `Saves ${uCfg.cost.toLocaleString()} ◈`
          : `Ahorra ${uCfg.cost.toLocaleString()} ◈`
        : '';
    const btnLabel = owned
      ? en
        ? '✓ Awakened'
        : '✓ Despierto'
      : !online
      ? t('store.offlinePriceBtn', { price: prod.priceDisplay })
      : prod.priceDisplay;

    const godRoleTxt = gLoc?.title || gData?.title || gLoc?.role || gData?.role || '';
    const abilityName = gLoc?.ability?.name || gData?.ability?.name || '';

    const card = document.createElement('div');
    card.dataset.productId = prod.id;
    card.className = `store-product-card store-god-card visual-3d ${owned ? 'owned' : ''}`;
    card.style.setProperty('--god-accent', hexColor);
    card.innerHTML = `
      <div class="store-god-portrait-box">
        ${portraitHtml}
        <button type="button" class="skin-3d-mini-btn store-god-3d-btn" title="${en ? 'Inspect 3D Model' : 'Ver modelo 3D'}">👁️ 3D</button>
      </div>
      <div class="store-god-copy">
        <div class="store-god-head-row">
          <h3>${gData?.name || prod.name}</h3>
          ${prod.badge ? `<span class="store-god-badge">${prod.badge}</span>` : ''}
        </div>
        ${godRoleTxt ? `<div class="store-god-role">${godRoleTxt}</div>` : ''}
        <div class="store-god-kit-mini">
          <span>⚔ ${starter?.name || ''}</span>
          ${abilityName ? `<span>⚡ ${abilityName}</span>` : ''}
        </div>
        ${saveCostTxt ? `<div class="store-god-save">${saveCostTxt}</div>` : ''}
      </div>
      <button class="btn ${owned ? 'store-owned-btn' : 'btn-primary'} store-god-buy-btn store-buy-btn" type="button" ${owned || !online ? 'disabled' : ''}>
        ${btnLabel}
      </button>
    `;

    card.querySelector('.store-god-3d-btn')?.addEventListener('click', () => {
      this.game.sound.playUiClick();
      this.open3DPreviewModal({ godId: rawProd.godId, skinId: null, ascended: false });
    });
    const buyBtn = card.querySelector('.store-buy-btn');
    if (!owned && buyBtn) {
      buyBtn.addEventListener('click', () => {
        this.game.purchaseStoreProduct(prod.id);
      });
    }
    return card;
  }

  // ==================== INTERACTIVE 3D TURNTABLE MODAL (GOD / WEAPON / PET) ====================

  _ensurePreviewViewer() {
    const canvas = document.getElementById('preview-3d-canvas');
    if (!this.previewViewer && canvas) {
      this.previewViewer = new Model3DTurntableViewer(canvas);
    }
    return this.previewViewer;
  }

  open3DPreviewModal({ godId, skinId = null, ascended = false } = {}) {
    if (!godId || !GODS_DATA[godId]) return;
    this._ensurePreviewViewer();
    this.previewContext = { mode: 'god', godId, skinId, ascended: Boolean(ascended) };
    this.modal3D?.classList.remove('hidden');
    this._render3DPreviewState();
  }

  open3DWeaponPreviewModal({ weaponId = null, weaponSkinId = null, godId = null, skinId = null, evolved = false } = {}) {
    this._ensurePreviewViewer();
    this.previewContext = {
      mode: 'weapon',
      weaponId: weaponId || null,
      weaponSkinId: weaponSkinId || null,
      godId: godId || null,
      skinId: skinId || null,
      evolved: Boolean(evolved),
    };
    this.modal3D?.classList.remove('hidden');
    this._render3DPreviewState();
  }

  open3DPetPreviewModal({ petId, petSkinId = null, resting = false, treeAwakened = true } = {}) {
    if (!petId || !PETS_DATA[petId]) return;
    this._ensurePreviewViewer();
    this.previewContext = {
      mode: 'pet',
      petId,
      petSkinId: petSkinId || null,
      resting: Boolean(resting),
      treeAwakened: Boolean(treeAwakened),
    };
    this.modal3D?.classList.remove('hidden');
    this._render3DPreviewState();
  }

  close3DPreviewModal() {
    this.previewViewer?.stop();
    this.modal3D?.classList.add('hidden');
  }

  _set3DPreviewPhase(secondState) {
    if (!this.previewContext) return;
    if (this.previewContext.mode === 'weapon') {
      this.previewContext.evolved = Boolean(secondState);
    } else if (this.previewContext.mode === 'pet') {
      this.previewContext.resting = Boolean(secondState);
    } else {
      this.previewContext.ascended = Boolean(secondState);
    }
    this._render3DPreviewState();
  }

  _render3DPreviewState() {
    const ctx = this.previewContext;
    if (!ctx) return;
    const en = isEnglish();
    const eye = document.getElementById('preview-3d-eyebrow');
    const title = document.getElementById('preview-3d-title');
    const sub = document.getElementById('preview-3d-subtitle');
    const meta = document.getElementById('preview-3d-meta');
    const acts = document.getElementById('preview-3d-actions');
    const btnBase = document.getElementById('btn-preview-3d-base');
    const btnAsc = document.getElementById('btn-preview-3d-asc');
    const btnExtra = document.getElementById('btn-preview-3d-extra');
    const pillsWrap = btnBase?.parentElement;

    // ---------- MODE 1: SEPARATE WEAPON / WEAPON SKIN 3D PREVIEW ----------
    if (ctx.mode === 'weapon') {
      const sk = ctx.skinId ? getSkinById(ctx.skinId) : null;
      const wsDef = ctx.weaponSkinId ? getWeaponSkinById(ctx.weaponSkinId) : null;
      const wDef = ctx.godId
        ? getStarterWeapon(ctx.godId, Boolean(ctx.evolved))
        : ctx.weaponId
        ? getWeaponById(ctx.weaponId)
        : null;
      if (!wDef) return;

      const hasTwoForms = Boolean(ctx.godId);
      if (pillsWrap) pillsWrap.classList.toggle('hidden', !hasTwoForms);
      if (btnBase) {
        btnBase.textContent = en ? '⚔ Base Form' : '⚔ Arma Base';
        btnBase.classList.toggle('active', !ctx.evolved);
      }
      if (btnAsc) {
        btnAsc.textContent = en ? '★ Forged Lv.5' : '★ Forjada Nv.5';
        btnAsc.classList.toggle('active', Boolean(ctx.evolved));
      }
      if (btnExtra) btnExtra.classList.add('hidden');

      if (eye) {
        eye.textContent = en ? '⚔ WEAPON ASPECT · 3D VIEWER' : '⚔ ASPECTO DE ARMA · VISTA 3D';
      }
      if (title) {
        title.textContent = wsDef ? locText(wsDef, 'name') : sk ? locText(sk, 'weaponSkinName') : wDef.name;
      }
      if (sub) {
        const gName = ctx.godId ? GODS_DATA[ctx.godId]?.name || ctx.godId : '';
        sub.textContent = sk
          ? `${gName} · ${locText(sk, 'name')} (${ctx.evolved ? (en ? 'Lv.5 Forged' : 'Forjada Nv.5') : en ? 'Base Form' : 'Forma Base'})`
          : wDef.name;
      }
      if (meta) {
        meta.innerHTML = `
          <div class="p3d-chip">⚔ ${wDef.name}</div>
          <div class="p3d-chip">✨ ${en ? 'Equippable in Weapon Codex' : 'Equipable en el Códice de Armas'}</div>
        `;
      }
      if (acts) {
        acts.innerHTML = '';
        if (ctx.godId) {
          const backBtn = document.createElement('button');
          backBtn.type = 'button';
          backBtn.className = 'btn btn-primary btn-sm p3d-primary-btn';
          backBtn.textContent = en ? '← View God Aspect' : '← Ver Aspecto del Dios';
          backBtn.addEventListener('click', () => {
            this.game.sound?.playUiClick?.();
            this.open3DPreviewModal({
              godId: ctx.godId,
              skinId: ctx.skinId,
              ascended: Boolean(ctx.evolved),
            });
          });
          acts.appendChild(backBtn);
        }
        const closeBtn = document.createElement('button');
        closeBtn.type = 'button';
        closeBtn.className = 'btn btn-ghost btn-sm';
        closeBtn.textContent = en ? 'Close' : 'Cerrar';
        closeBtn.addEventListener('click', () => {
          this.game.sound?.playUiClick?.();
          this.close3DPreviewModal();
        });
        acts.appendChild(closeBtn);
      }

      requestAnimationFrame(() => {
        if (!this.modal3D?.classList.contains('hidden')) {
          this.previewViewer?.showWeapon(wDef, {
            weaponSkinId: ctx.weaponSkinId,
            rimHex: wsDef?.primaryHex || sk?.vfx?.primaryHex || 0xf5c451,
          });
        }
      });
      return;
    }

    // ---------- MODE 2: COMPANION PET / PET SKIN 3D PREVIEW ----------
    if (ctx.mode === 'pet') {
      const pDef = PETS_DATA[ctx.petId];
      const pLoc = locPet(ctx.petId);
      const psk = ctx.petSkinId ? getPetSkinById(ctx.petSkinId) : null;
      if (!pDef) return;

      if (pillsWrap) pillsWrap.classList.remove('hidden');
      if (btnBase) {
        btnBase.textContent = en ? '🐾 Active Form' : '🐾 Forma Activa';
        btnBase.classList.toggle('active', !ctx.resting);
      }
      if (btnAsc) {
        btnAsc.textContent = en ? '💤 Rest Form' : '💤 Forma Reposo';
        btnAsc.classList.toggle('active', Boolean(ctx.resting));
      }
      if (btnExtra) {
        btnExtra.classList.toggle('hidden', Boolean(ctx.resting));
        btnExtra.classList.toggle('active', Boolean(ctx.treeAwakened));
        btnExtra.textContent = en ? '🌳 Lv.5 Halo' : '🌳 Halo Nv. 5';
      }

      if (eye) {
        eye.textContent = psk
          ? psk.isPrestige
            ? en
              ? '👑 PRESTIGE PET ASPECT · 3D VIEWER'
              : '👑 ASPECTO PRESTIGIO MASCOTA · VISTA 3D'
            : en
            ? '🌑 SEASON I PET ASPECT · 3D VIEWER'
            : '🌑 ASPECTO MASCOTA T1 · VISTA 3D'
          : en
          ? '🐾 COMPANION PET · 3D VIEWER'
          : '🐾 MASCOTA COMPAÑERA · VISTA 3D';
      }
      if (title) {
        title.textContent = psk ? `${pDef.icon} ${locText(psk, 'name')}` : `${pDef.icon} ${pLoc.name}`;
      }
      if (sub) {
        sub.textContent = psk
          ? `${pLoc.name} · ${locText(psk, 'subtitle')}`
          : `${pLoc.title} · ${en ? 'Original Classic Form' : 'Aspecto Clásico Original'}`;
      }
      if (meta) {
        const restName = psk ? locText(psk, 'restFormName') : pLoc.restFormName;
        const fxTag = psk ? locText(psk, 'abilityNameTag') : pLoc.treeAbilityName;
        meta.innerHTML = `
          <div class="p3d-chip">${pDef.restIcon} ${en ? 'Rest:' : 'Reposo:'} ${restName}</div>
          <div class="p3d-chip">✨ ${en ? 'VFX / SFX:' : 'VFX / SFX:'} ${fxTag}</div>
        `;
      }
      if (acts) {
        acts.innerHTML = '';
        const save = this.game.save;
        const petUnlocked = save.isPetUnlocked(ctx.petId);
        const skinOwned = psk ? save.isPetSkinUnlocked(psk.id) : true;
        const eqSkin = save.getEquippedPetSkinId(ctx.petId);
        const isEq = psk ? eqSkin === psk.id : !eqSkin;

        if (psk && !skinOwned) {
          const bpBtn = document.createElement('button');
          bpBtn.type = 'button';
          bpBtn.className = 'btn btn-bp-money btn-sm p3d-primary-btn';
          bpBtn.textContent = psk.isPrestige
            ? en
              ? '👑 Unlock in Battle Pass Lv.30'
              : '👑 Conseguir en Pase Niv. 30'
            : en
            ? `🏆 Unlock in Free Pass Lv.${psk.bpLevel}`
            : `🏆 Conseguir en Pase Gratis Niv. ${psk.bpLevel}`;
          bpBtn.addEventListener('click', () => {
            this.game.sound?.playUiClick?.();
            this.close3DPreviewModal();
            this.game.openBattlePassOverlay?.('rewards');
          });
          acts.appendChild(bpBtn);
        } else if (!petUnlocked && psk) {
          const note = document.createElement('span');
          note.className = 'p3d-lock-note';
          note.textContent = en
            ? `✓ Saved in collection · Awaken ${pLoc.name} in the Pet Garden to equip`
            : `✓ Guardada en tu colección · Despierta a ${pLoc.name} en el Jardín para equiparla`;
          acts.appendChild(note);
        } else if (petUnlocked && skinOwned) {
          const eqBtn = document.createElement('button');
          eqBtn.type = 'button';
          eqBtn.className = `btn ${isEq ? 'store-owned-btn' : 'btn-primary'} btn-sm p3d-primary-btn`;
          eqBtn.disabled = isEq;
          eqBtn.textContent = isEq
            ? en
              ? '✓ Equipped'
              : '✓ Equipado'
            : en
            ? '✨ Equip Pet Aspect'
            : '✨ Equipar Aspecto';
          if (!isEq) {
            eqBtn.addEventListener('click', () => {
              this.applyPetSkinSelection(ctx.petId, psk ? psk.id : null);
              this.close3DPreviewModal();
            });
          }
          acts.appendChild(eqBtn);
        }

        if (psk?.id === 'pet_cerberito_porcelain_ruby') {
          const godDuoBtn = document.createElement('button');
          godDuoBtn.type = 'button';
          godDuoBtn.className = 'btn btn-ghost btn-sm';
          godDuoBtn.textContent = en ? '👑 View Aurelius Prestige' : '👑 Ver Aurelius Prestigio';
          godDuoBtn.addEventListener('click', () => {
            this.game.sound?.playUiClick?.();
            this.open3DPreviewModal({
              godId: 'aurelius',
              skinId: 'aurelius_eclipse_astral',
              ascended: true,
            });
          });
          acts.appendChild(godDuoBtn);
        }

        const closeBtn = document.createElement('button');
        closeBtn.type = 'button';
        closeBtn.className = 'btn btn-ghost btn-sm';
        closeBtn.textContent = en ? 'Close' : 'Cerrar';
        closeBtn.addEventListener('click', () => {
          this.game.sound?.playUiClick?.();
          this.close3DPreviewModal();
        });
        acts.appendChild(closeBtn);
      }

      requestAnimationFrame(() => {
        if (!this.modal3D?.classList.contains('hidden')) {
          this.previewViewer?.showPet(ctx.petId, {
            skinId: ctx.petSkinId,
            treeAwakened: Boolean(ctx.treeAwakened),
            resting: Boolean(ctx.resting),
          });
        }
      });
      return;
    }

    // ---------- MODE 3: GOD / GOD SKIN 3D PREVIEW ----------
    const gData = GODS_DATA[ctx.godId];
    const gLoc = locGod(gData);
    const sk = ctx.skinId ? getSkinById(ctx.skinId) : null;

    if (pillsWrap) pillsWrap.classList.remove('hidden');
    if (btnBase) {
      btnBase.textContent = en ? '⚡ Base Form' : '⚡ Fase Base';
      btnBase.classList.toggle('active', !ctx.ascended);
    }
    if (btnAsc) {
      btnAsc.textContent = en ? '👑 Ascended' : '👑 Fase Ascendida';
      btnAsc.classList.toggle('active', Boolean(ctx.ascended));
    }
    if (btnExtra) btnExtra.classList.add('hidden');

    if (eye) {
      eye.textContent = sk
        ? en
          ? '🌑 SEASON I ASPECT · 3D VIEWER'
          : '🌑 ASPECTO TEMPORADA I · VISTA 3D'
        : en
        ? '⚡ PANTHEON GOD · 3D VIEWER'
        : '⚡ DIOS DEL PANTEÓN · VISTA 3D';
    }
    if (title) title.textContent = sk ? locText(sk, 'name') : gData.name;
    if (sub) sub.textContent = sk ? `${gData.name} · ${locText(sk, 'subtitle')}` : gLoc?.title || gData.role || '';

    if (meta) {
      if (sk) {
        meta.innerHTML = `
          <div class="p3d-chip">⚔ ${locText(sk, 'weaponSkinName') || (en ? 'Weapon Skin Included' : 'Incluye Aspecto de Arma')}</div>
          <div class="p3d-chip">✨ ${locText(sk, 'vfxNote')}</div>
        `;
      } else {
        const w = getStarterWeapon(ctx.godId, ctx.ascended);
        meta.innerHTML = `
          <div class="p3d-chip">⚔ ${w?.name || ''}</div>
          <div class="p3d-chip">⚡ ${gLoc?.ability?.name || gData.ability?.name || ''}</div>
        `;
      }
    }

    if (acts) {
      acts.innerHTML = '';
      const save = this.game.save;
      const godUnlocked = save.isGodUnlocked(ctx.godId);
      const prog = save.getGodProgress(ctx.godId);
      const godAscended = Boolean(godUnlocked && prog?.ascended);
      const targetPhase = ctx.ascended ? 'ascended' : 'base';
      const currentSkinId = save.getEquippedSkinId(ctx.godId);
      const currentEffAsc = godAscended ? save.getEffectiveVisualAscended(ctx.godId) : false;
      const skinOwned = sk ? save.isSkinUnlocked(sk.id) : true;
      const alreadyMatching =
        (sk ? currentSkinId === sk.id : !currentSkinId) &&
        (!godAscended || currentEffAsc === Boolean(ctx.ascended));

      if (sk && !skinOwned) {
        if (sk.source === 'battle_pass') {
          const bpBtn = document.createElement('button');
          bpBtn.type = 'button';
          bpBtn.className = 'btn btn-bp-money btn-sm p3d-primary-btn';
          bpBtn.textContent = en ? '🏆 Unlock in Battle Pass' : '🏆 Conseguir en el Pase';
          bpBtn.addEventListener('click', () => {
            this.game.sound?.playUiClick?.();
            this.close3DPreviewModal();
            this.game.closeStoreOverlay?.();
            this.game.openBattlePassOverlay?.('rewards');
          });
          acts.appendChild(bpBtn);
        } else {
          const storeBtn = document.createElement('button');
          storeBtn.type = 'button';
          storeBtn.className = 'btn btn-bp-frag btn-sm p3d-primary-btn';
          storeBtn.textContent = en
            ? `✦ Get in Store (${sk.priceFragments} ✦)`
            : `✦ Conseguir en Tienda (${sk.priceFragments} ✦)`;
          storeBtn.addEventListener('click', () => {
            this.game.sound?.playUiClick?.();
            this.close3DPreviewModal();
            this.game.openStoreOverlay?.('skins');
          });
          acts.appendChild(storeBtn);
        }
      } else if (ctx.ascended && !godAscended) {
        const note = document.createElement('span');
        note.className = 'p3d-lock-note';
        note.textContent = en
          ? `🔒 Ascend ${gData.name} at Forger to equip Ascended form`
          : `🔒 Asciende a ${gData.name} en el Forjador para equipar Fase Ascendida`;
        acts.appendChild(note);

        if (skinOwned && (sk ? currentSkinId !== sk.id : Boolean(currentSkinId))) {
          const baseEqBtn = document.createElement('button');
          baseEqBtn.type = 'button';
          baseEqBtn.className = 'btn btn-primary btn-sm';
          baseEqBtn.textContent = en ? '⚡ Equip Base Form' : '⚡ Equipar Fase Base';
          baseEqBtn.addEventListener('click', () => {
            this.close3DPreviewModal();
            this.applySkinSelection(ctx.godId, sk ? sk.id : null, {
              phase: 'base',
              promptWeapon: true,
              fromStore: Boolean(this.game.storeOverlayOpen),
            });
          });
          acts.appendChild(baseEqBtn);
        }
      } else if (skinOwned) {
        const eqBtn = document.createElement('button');
        eqBtn.type = 'button';
        eqBtn.className = `btn ${alreadyMatching ? 'store-owned-btn' : 'btn-primary'} btn-sm p3d-primary-btn`;
        eqBtn.disabled = alreadyMatching;
        const phaseLbl = ctx.ascended
          ? en
            ? 'Ascended'
            : 'Ascendida'
          : en
          ? 'Base Form'
          : 'Fase Base';
        eqBtn.textContent = alreadyMatching
          ? en
            ? `✓ Active (${phaseLbl})`
            : `✓ Activo (${phaseLbl})`
          : ctx.ascended
          ? en
            ? `👑 Equip this Version (${phaseLbl})`
            : `👑 Equipar esta versión (${phaseLbl})`
          : en
          ? `✨ Equip this Version (${phaseLbl})`
          : `✨ Equipar esta versión (${phaseLbl})`;
        if (!alreadyMatching) {
          eqBtn.addEventListener('click', () => {
            this.close3DPreviewModal();
            this.applySkinSelection(ctx.godId, sk ? sk.id : null, {
              phase: godAscended ? targetPhase : null,
              promptWeapon: true,
              fromStore: Boolean(this.game.storeOverlayOpen),
            });
          });
        }
        acts.appendChild(eqBtn);
      }

      // Dedicated Separate 3D Weapon Inspection Button (so players can inspect the God's Weapon Skin alone!)
      if (sk?.weaponSkinId || getStarterWeapon(ctx.godId, false)) {
        const wpnBtn = document.createElement('button');
        wpnBtn.type = 'button';
        wpnBtn.className = 'btn btn-ghost btn-sm';
        wpnBtn.textContent = en ? '⚔️ Inspect Weapon' : '⚔️ Ver Arma';
        wpnBtn.addEventListener('click', () => {
          this.game.sound?.playUiClick?.();
          this.open3DWeaponPreviewModal({
            godId: ctx.godId,
            skinId: ctx.skinId,
            weaponSkinId: sk?.weaponSkinId || null,
            evolved: Boolean(ctx.ascended),
          });
        });
        acts.appendChild(wpnBtn);
      }

      // Quick-switch to Prestige Cerberito C2 when inspecting Lv. 30 Aurelius Prestige Duo!
      if (sk?.id === 'aurelius_eclipse_astral') {
        const petDuoBtn = document.createElement('button');
        petDuoBtn.type = 'button';
        petDuoBtn.className = 'btn btn-ghost btn-sm';
        petDuoBtn.textContent = en ? '🐺 View Cerberito Ruby' : '🐺 Ver Cerberito Rubí';
        petDuoBtn.addEventListener('click', () => {
          this.game.sound?.playUiClick?.();
          this.open3DPetPreviewModal({
            petId: 'cerberito',
            petSkinId: 'pet_cerberito_porcelain_ruby',
            treeAwakened: true,
            resting: false,
          });
        });
        acts.appendChild(petDuoBtn);
      }

      const closeBtn = document.createElement('button');
      closeBtn.type = 'button';
      closeBtn.className = 'btn btn-ghost btn-sm';
      closeBtn.textContent = en ? 'Close' : 'Cerrar';
      closeBtn.addEventListener('click', () => {
        this.game.sound?.playUiClick?.();
        this.close3DPreviewModal();
      });
      acts.appendChild(closeBtn);
    }

    // Launch live 3D turntable render on next paint so canvas rect is measured cleanly
    requestAnimationFrame(() => {
      if (!this.modal3D?.classList.contains('hidden')) {
        this.previewViewer?.showGod(ctx.godId, {
          ascended: ctx.ascended,
          skinId: ctx.skinId,
        });
      }
    });
  }

  // ==================== PET GARDEN "🎨 ASPECTOS 3D" SELECTOR ====================

  getPetSkinsCountForPet(petId) {
    return getSkinsForPet(petId).length;
  }

  renderPetGardenSkinsTab(petId) {
    const listEl = document.getElementById('pet-skins-list');
    const noteEl = document.getElementById('pet-skins-note');
    if (!listEl || !petId || !PETS_DATA[petId]) return;

    const en = isEnglish();
    const save = this.game.save;
    const pDef = PETS_DATA[petId];
    const pLoc = locPet(petId);
    const prog = save.getPetProgress(petId);
    const petUnlocked = Boolean(prog?.unlocked);
    const eqSkinId = save.getEquippedPetSkinId(petId);
    const skins = getSkinsForPet(petId);

    if (noteEl) {
      if (!petUnlocked) {
        noteEl.textContent = en
          ? `🔒 Awaken ${pLoc.name} in the Garden to equip Aspects. Any Season Aspect claimed from the Battle Pass stays saved in your collection!`
          : `🔒 Despierta a ${pLoc.name} en el Jardín para equipar Aspectos. ¡Cualquier Aspecto reclamado del Pase queda guardado en tu colección!`;
        noteEl.classList.remove('hidden');
      } else {
        noteEl.textContent = en
          ? `✨ Tap 👁️ on any Aspect to inspect its 3D Active Form, Rest Form (${pLoc.restFormName}) and Lv.5 Halo!`
          : `✨ Toca 👁️ en cualquier Aspecto para ver en 3D su Forma Activa, su Reposo (${pLoc.restFormName}) y su Halo Nv. 5.`;
        noteEl.classList.remove('hidden');
      }
    }

    listEl.innerHTML = '';

    // 1) Original Classic Pet Card
    const isClassicEq = !eqSkinId;
    const classicCard = document.createElement('div');
    classicCard.className = `stele-skin-card ${petUnlocked && isClassicEq ? 'equipped' : ''}`;
    classicCard.innerHTML = `
      <div class="stele-skin-thumb">
        ${this._petPortraitImgTag(petId, { skinId: null, treeAwakened: Boolean(prog?.treeAwakened), alt: pLoc.name })}
        <button type="button" class="skin-3d-mini-btn" title="${en ? 'Inspect 3D' : 'Ver en 3D'}">👁️</button>
      </div>
      <div class="stele-skin-info">
        <div class="stele-skin-head">
          <strong>${pDef.icon} ${en ? `Classic ${pLoc.name}` : `${pLoc.name} · Clásico`}</strong>
          <span class="skin-tag-pill default">${en ? 'Original' : 'Original'}</span>
        </div>
        <p>${en ? 'Original Pantheon companion appearance.' : 'Apariencia original del Jardín del Panteón.'}</p>
        <button type="button" class="btn btn-pill-sm ${!petUnlocked ? 'btn-ghost' : isClassicEq ? 'store-owned-btn' : 'btn-primary'} stele-skin-act" ${!petUnlocked || isClassicEq ? 'disabled' : ''}>
          ${!petUnlocked ? (en ? '🔒 Locked Pet' : '🔒 Mascota Bloqueada') : isClassicEq ? (en ? '✓ Equipped' : '✓ Equipado') : en ? 'Equip Classic' : 'Equipar Clásico'}
        </button>
      </div>
    `;
    classicCard.querySelector('.skin-3d-mini-btn')?.addEventListener('click', (e) => {
      e.preventDefault();
      e.stopPropagation();
      this.game.sound?.playUiClick?.();
      this.open3DPetPreviewModal({
        petId,
        petSkinId: null,
        treeAwakened: Boolean(prog?.treeAwakened),
        resting: false,
      });
    });
    classicCard.querySelector('.stele-skin-act')?.addEventListener('click', (e) => {
      e.preventDefault();
      e.stopPropagation();
      if (!petUnlocked || isClassicEq) return;
      this.applyPetSkinSelection(petId, null);
    });
    listEl.appendChild(classicCard);

    // 2) Season I Pet Skin Cards
    if (skins.length === 0) {
      const empty = document.createElement('div');
      empty.className = 'stele-skin-empty';
      empty.textContent = en
        ? `${pLoc.name}'s Season I Eclipse Aspect arrives in Batch 2 of the Olympus Pass!`
        : `¡El Aspecto Eclipse Temporada I de ${pLoc.name} llegará en el Lote 2 del Pase del Olimpo!`;
      listEl.appendChild(empty);
      this._hydrateDeferredPortraits(listEl);
      return;
    }

    for (const psk of skins) {
      const owned = save.isPetSkinUnlocked(psk.id);
      const isEq = eqSkinId === psk.id;
      const card = document.createElement('div');
      card.className = `stele-skin-card ${petUnlocked && isEq ? 'equipped' : ''} ${owned ? 'owned' : 'locked'}`;
      const badgeCls = psk.isPrestige ? 'bp' : 'eclipse';
      const badgeTxt = psk.isPrestige
        ? en
          ? '★ Prestige Lv.30'
          : '★ Prestigio Niv.30'
        : en
        ? `🆓 Free Pass Lv.${psk.bpLevel}`
        : `🆓 Pase Gratis Niv.${psk.bpLevel}`;

      let actHtml = '';
      if (owned && !petUnlocked) {
        actHtml = `<button type="button" class="btn btn-pill-sm store-owned-btn stele-skin-act" disabled>✓ ${en ? 'Saved (Awaken Pet)' : 'Guardada (Despierta Mascota)'}</button>`;
      } else if (isEq && petUnlocked) {
        actHtml = `<button type="button" class="btn btn-pill-sm store-owned-btn stele-skin-act" disabled>${en ? '✓ Equipped' : '✓ Equipado'}</button>`;
      } else if (owned) {
        actHtml = `<button type="button" class="btn btn-pill-sm btn-primary stele-skin-act">${en ? 'Equip Aspect' : 'Equipar Aspecto'}</button>`;
      } else {
        actHtml = `<button type="button" class="btn btn-pill-sm btn-bp-money stele-skin-act">🏆 ${en ? 'View in Battle Pass' : 'Ver en Pase'}</button>`;
      }

      card.innerHTML = `
        <div class="stele-skin-thumb">
          ${this._petPortraitImgTag(petId, { skinId: psk.id, treeAwakened: true, alt: locText(psk, 'name') })}
          <button type="button" class="skin-3d-mini-btn" title="${en ? 'Inspect 3D' : 'Ver en 3D'}">👁️</button>
        </div>
        <div class="stele-skin-info">
          <div class="stele-skin-head">
            <strong>${locText(psk, 'name')}</strong>
            <span class="skin-tag-pill ${badgeCls}">${badgeTxt}</span>
          </div>
          <p>${pDef.restIcon} ${locText(psk, 'restFormName')} · ✨ ${locText(psk, 'abilityNameTag')}</p>
          ${actHtml}
        </div>
      `;

      card.querySelector('.skin-3d-mini-btn')?.addEventListener('click', (e) => {
        e.preventDefault();
        e.stopPropagation();
        this.game.sound?.playUiClick?.();
        this.open3DPetPreviewModal({
          petId,
          petSkinId: psk.id,
          treeAwakened: true,
          resting: false,
        });
      });

      card.querySelector('.stele-skin-act')?.addEventListener('click', (e) => {
        e.preventDefault();
        e.stopPropagation();
        if (owned && petUnlocked) {
          this.applyPetSkinSelection(petId, psk.id);
        } else if (!owned) {
          this.game.sound?.playUiClick?.();
          this.screens.closeLobbyModal?.();
          this.game.openBattlePassOverlay?.('rewards');
        }
      });

      listEl.appendChild(card);
    }

    this._hydrateDeferredPortraits(listEl);
  }

  applyPetSkinSelection(petId, petSkinId = null) {
    if (!petId || !PETS_DATA[petId]) return false;
    const en = isEnglish();
    const save = this.game.save;
    const ok = save.equipPetSkin(petId, petSkinId || null);
    if (!ok) return false;

    if (petSkinId) this.game.sound?.playUpgrade?.();
    else this.game.sound?.playUiClick?.();

    this.game.refreshActivePetCosmetics?.(petId);
    this.renderPetGardenSkinsTab(petId);
    this.screens.renderLobby?.();

    const psk = petSkinId ? getPetSkinById(petSkinId) : null;
    const pLoc = locPet(petId);
    const msg = psk
      ? en
        ? `🐾 Equipped ${locText(psk, 'name')} on ${pLoc.name}!`
        : `🐾 ¡Aspecto equipado en ${pLoc.name}: ${locText(psk, 'name')}!`
      : en
      ? `🏛 Classic appearance equipped on ${pLoc.name}.`
      : `🏛 Aspecto clásico equipado en ${pLoc.name}.`;
    this.game.showAnnouncement?.(msg, 2.0);
    return true;
  }

  // ==================== LIVE SKIN SELECTION & WEAPON SKIN CONFIRMATION PROMPT ====================

  /**
   * Equips a God Skin (or restores Classic when `skinId === null`), optionally applies visual phase,
   * updates the 3D Lobby / active Player / Stele / Store immediately without reload, and prompts
   * whether to also switch the starter weapon's aspect!
   */
  applySkinSelection(
    godId,
    skinId = null,
    { phase = null, promptWeapon = true, fromStore = false, playSound = true, toastMsg = null } = {}
  ) {
    if (!godId || !GODS_DATA[godId]) return false;
    const en = isEnglish();
    const save = this.game.save;
    const ok = save.equipSkin(godId, skinId || null);
    if (!ok) return false;

    if (phase === 'base' || phase === 'ascended') {
      save.setEquippedSkinPhase(godId, phase);
    }

    if (playSound) {
      if (skinId) this.game.sound?.playUpgrade?.();
      else this.game.sound?.playUiClick?.();
    }

    try {
      this.game.refreshActivePlayerCosmetics(godId);
    } catch (err) {
      console.warn('[SeasonOneUI] refreshActivePlayerCosmetics error:', err);
    }

    // Re-render every open UI panel immediately so user never needs to reload!
    if (this.game.lobbyInspectedGodId === godId) {
      this.renderSteleSkinsTab(godId);
    }
    if (this.game.storeOverlayOpen) {
      this.screens.renderStoreModal();
    }
    if (this.game.battlePassOverlayOpen) {
      this.renderBattlePassModal();
    }
    this.screens.renderLobby?.();

    const sk = skinId ? getSkinById(skinId) : null;
    const gName = GODS_DATA[godId]?.name || godId;
    const msg =
      toastMsg ||
      (sk
        ? en
          ? `🎨 Equipped ${locText(sk, 'name')} on ${gName}!`
          : `🎨 ¡Aspecto equipado en ${gName}: ${locText(sk, 'name')}!`
        : en
        ? `🏛 Classic appearance equipped on ${gName}.`
        : `🏛 Aspecto clásico equipado en ${gName}.`);
    if (fromStore || this.game.storeOverlayOpen) {
      this.screens.showStoreToast?.(msg, false);
    } else if (typeof this.game.showAnnouncement === 'function') {
      this.game.showAnnouncement(msg, 2.0);
    }

    if (promptWeapon) {
      const prog = save.getGodProgress(godId);
      const starterDef = getStarterWeapon(godId, Boolean(prog?.weaponUpgraded));
      const allStarterIds = [getStarterWeapon(godId, false)?.id, getStarterWeapon(godId, true)?.id].filter(Boolean);
      const activeWSkinId = starterDef ? save.getEquippedWeaponSkinId(starterDef.id) : null;

      if (sk && sk.weaponSkinId && save.isWeaponSkinUnlocked(sk.weaponSkinId)) {
        if (activeWSkinId !== sk.weaponSkinId) {
          this.openWeaponSkinPrompt({
            godId,
            skinId: sk.id,
            weaponSkinId: sk.weaponSkinId,
            weaponIds: sk.weaponIds?.length ? sk.weaponIds : allStarterIds,
            restoringClassic: false,
          });
        }
      } else if (!sk && allStarterIds.some((wId) => Boolean(save.getEquippedWeaponSkinId(wId)))) {
        this.openWeaponSkinPrompt({
          godId,
          skinId: null,
          weaponSkinId: null,
          weaponIds: allStarterIds,
          restoringClassic: true,
        });
      }
    }

    return true;
  }

  openWeaponSkinPrompt({ godId, skinId = null, weaponSkinId = null, weaponIds = [], restoringClassic = false } = {}) {
    this.modalWeaponSkinPrompt = this.modalWeaponSkinPrompt || document.getElementById('modal-weapon-skin-prompt');
    if (!this.modalWeaponSkinPrompt) return;
    const en = isEnglish();
    const save = this.game.save;
    const prog = save.getGodProgress(godId);
    const starterDef = getStarterWeapon(godId, Boolean(prog?.weaponUpgraded));
    const sk = skinId ? getSkinById(skinId) : null;
    const wsDef = weaponSkinId ? WEAPON_SKINS_DATA[weaponSkinId] : null;
    const wName = restoringClassic
      ? starterDef?.name || (en ? 'Classic Weapon' : 'Arma Clásica')
      : locText(wsDef, 'name') || (sk ? locText(sk, 'weaponSkinName') : '') || starterDef?.name || '';

    this._pendingWeaponPrompt = { godId, skinId, weaponSkinId, weaponIds, restoringClassic };

    const eye = document.getElementById('wskin-prompt-eyebrow');
    const title = document.getElementById('wskin-prompt-title');
    const nameEl = document.getElementById('wskin-prompt-weapon-name');
    const descEl = document.getElementById('wskin-prompt-desc');
    const imgEl = document.getElementById('wskin-prompt-img');
    const applyBtn = document.getElementById('btn-wskin-prompt-apply');
    const keepBtn = document.getElementById('btn-wskin-prompt-keep');

    if (eye) {
      eye.textContent = restoringClassic
        ? en
          ? '🏛 CLASSIC WEAPON APPEARANCE'
          : '🏛 ASPECTO CLÁSICO DEL ARMA'
        : en
        ? '⚔ MATCHING WEAPON ASPECT'
        : '⚔ ASPECTO DE ARMA INCLUIDO';
    }
    if (title) {
      title.textContent = restoringClassic
        ? en
          ? 'RESTORE CLASSIC WEAPON?'
          : '¿RESTAURAR ARMA CLÁSICA?'
        : en
        ? 'EQUIP WEAPON ASPECT TOO?'
        : '¿EQUIPAR ASPECTO DEL ARMA?';
    }
    if (nameEl) nameEl.textContent = wName;
    if (descEl) {
      descEl.textContent = restoringClassic
        ? en
          ? `Do you also want to restore "${wName}" to its original classic look, or keep your current weapon aspect?`
          : `¿Deseas restaurar también «${wName}» a su apariencia clásica original o mantener tu aspecto de arma actual?`
        : en
        ? `Do you also want to equip the matching weapon aspect "${wName}", or keep your current weapon appearance?`
        : `¿Deseas cambiar también el aspecto de tu arma a «${wName}» o mantener el aspecto de arma que tienes equipado?`;
    }
    if (applyBtn) {
      applyBtn.textContent = restoringClassic
        ? en
          ? '⚔ Restore Classic Weapon'
          : '⚔ Restaurar Arma Clásica'
        : en
        ? '⚔ Equip with its Weapon'
        : '⚔ Equipar con su Arma';
    }
    if (keepBtn) {
      keepBtn.textContent = en ? '🛡 Keep Current Weapon' : '🛡 Mantener Arma Actual';
    }
    if (imgEl && starterDef) {
      const thumbUrl = getWeaponSkinPortraitUrl(starterDef, restoringClassic ? null : weaponSkinId);
      if (thumbUrl) {
        imgEl.src = thumbUrl;
        imgEl.style.visibility = 'visible';
      } else {
        imgEl.style.visibility = 'hidden';
      }
    }

    this.modalWeaponSkinPrompt.classList.remove('hidden');
  }

  _confirmWeaponSkinPromptApply() {
    const p = this._pendingWeaponPrompt;
    this.closeWeaponSkinPrompt();
    if (!p) return;
    const en = isEnglish();
    const save = this.game.save;
    const targetWSkin = p.restoringClassic ? null : p.weaponSkinId;
    for (const wId of p.weaponIds || []) {
      save.equipWeaponSkin(wId, targetWSkin);
    }
    this.game.sound?.playUpgrade?.();
    try {
      this.game.refreshActivePlayerCosmetics(p.godId);
    } catch (err) {
      console.warn('[SeasonOneUI] refreshActivePlayerCosmetics weapon prompt error:', err);
    }
    if (this.game.storeOverlayOpen) {
      this.screens.showStoreToast?.(
        p.restoringClassic
          ? en
            ? '⚔ Classic weapon look restored!'
            : '⚔ ¡Aspecto clásico del arma restaurado!'
          : en
          ? '⚔ Matching weapon aspect equipped!'
          : '⚔ ¡Aspecto del arma equipado!',
        false
      );
    } else if (typeof this.game.showAnnouncement === 'function') {
      this.game.showAnnouncement(
        p.restoringClassic
          ? en
            ? '⚔ CLASSIC WEAPON RESTORED'
            : '⚔ ARMA CLÁSICA RESTAURADA'
          : en
          ? '⚔ WEAPON ASPECT EQUIPPED'
          : '⚔ ASPECTO DE ARMA EQUIPADO',
        1.8
      );
    }
  }

  closeWeaponSkinPrompt() {
    this._pendingWeaponPrompt = null;
    this.modalWeaponSkinPrompt?.classList.add('hidden');
  }

  // ==================== VISUAL REWARD CLAIM MODAL (INBOX GIFTS & PROMO CODES) ====================

  openRewardClaimModal({
    source = 'inbox',
    title = '',
    message = '',
    reward = {},
    summary = null,
    receiptId = '',
    onClose = null,
  } = {}) {
    this.modalRewardClaim = this.modalRewardClaim || document.getElementById('modal-reward-claim');
    if (!this.modalRewardClaim) return;
    this._rewardClaimOnClose = typeof onClose === 'function' ? onClose : null;
    const en = isEnglish();

    const eyeEl = document.getElementById('reward-claim-eyebrow');
    const titleEl = document.getElementById('reward-claim-title');
    const msgBox = document.getElementById('reward-claim-message-box');
    const msgEl = document.getElementById('reward-claim-message');
    const gridEl = document.getElementById('reward-claim-grid');
    const okBtn = document.getElementById('btn-reward-claim-ok');

    if (eyeEl) {
      if (source === 'store') {
        eyeEl.textContent = en ? '🛒 PURCHASE COMPLETED' : '🛒 COMPRA COMPLETADA';
      } else if (source === 'ambrosia') {
        eyeEl.textContent = en ? '✦ AMBROSIA EXCHANGE' : '✦ CANJE DE AMBROSÍA';
      } else if (source === 'promo') {
        eyeEl.textContent = en ? '🎟️ PROMO CODE REDEEMED' : '🎟️ CÓDIGO PROMOCIONAL CANJEADO';
      } else {
        eyeEl.textContent = en ? '🎁 OLYMPUS INBOX DELIVERY' : '🎁 ENTREGA DEL BUZÓN DEL OLIMPO';
      }
    }
    if (titleEl) {
      titleEl.textContent =
        title ||
        (source === 'store'
          ? en
            ? 'PURCHASE CONFIRMED!'
            : '¡COMPRA CONFIRMADA!'
          : en
          ? 'REWARD RECEIVED!'
          : '¡RECOMPENSA RECIBIDA!');
    }
    const cleanMsg = String(message || '').trim();
    const receiptLine = receiptId
      ? en
        ? `Receipt recorded in Inbox & Codes (#${String(receiptId).slice(0, 24)})`
        : `Comprobante guardado en Buzón & Códigos (#${String(receiptId).slice(0, 24)})`
      : '';
    const fullMsg = [cleanMsg, receiptLine].filter(Boolean).join(' · ');
    if (msgBox && msgEl) {
      if (fullMsg) {
        msgEl.textContent = fullMsg;
        msgBox.classList.remove('hidden');
      } else {
        msgBox.classList.add('hidden');
      }
    }
    if (okBtn) {
      okBtn.textContent = en ? '✨ Awesome! Accept' : '✨ ¡Genial! Aceptar';
    }

    if (gridEl) {
      gridEl.innerHTML = '';
      const cards = [];

      const rw = reward || {};
      const grantBP = Boolean(rw.battlePassPremium ?? rw.battle_pass_premium);
      const skinList = [];
      const singleSkin = rw.skinId || rw.skin_id;
      if (singleSkin) skinList.push(singleSkin);
      const multiSkins = rw.skinIds || rw.skin_ids;
      if (Array.isArray(multiSkins)) {
        for (const s of multiSkins) if (s && !skinList.includes(s)) skinList.push(s);
      }
      const petSkinList = [];
      const singlePetSkin = rw.petSkinId || rw.pet_skin_id;
      if (singlePetSkin) petSkinList.push(singlePetSkin);
      const multiPetSkins = rw.petSkinIds || rw.pet_skin_ids;
      if (Array.isArray(multiPetSkins)) {
        for (const ps of multiPetSkins) if (ps && !petSkinList.includes(ps)) petSkinList.push(ps);
      }
      const godId = rw.godId || rw.god_id || null;
      const ambrosiaAmt = Math.max(
        0,
        Math.floor(Number(rw.ambrosiaFragments ?? rw.ambrosia_fragments ?? rw.fragments ?? 0) || 0)
      );
      const essenceAmt = Math.max(0, Math.floor(Number(rw.essence ?? 0) || 0));
      const trialRunesAmt = Math.max(0, Math.floor(Number(rw.trialRunes ?? rw.trial_runes ?? 0) || 0));
      const emblemId = rw.emblemId || rw.emblem_id || null;
      const removeAds = Boolean(rw.removeAds ?? rw.remove_ads);
      const unlockPrayer = Boolean(rw.unlockPrayerStatue ?? rw.unlock_prayer_statue);

      const instantPortraitTag = (gId, opts) => {
        const url = getGodPortraitUrl(gId, opts);
        return url ? `<img src="${url}" alt="${opts?.alt || ''}" />` : this._portraitImgTag(gId, opts);
      };
      const instantPetPortraitTag = (pId, opts) => {
        const url = getPetPortraitUrl(pId, opts);
        return url ? `<img src="${url}" alt="${opts?.alt || ''}" />` : this._petPortraitImgTag(pId, opts);
      };

      if (grantBP) {
        cards.push(`
          <div class="reward-claim-card rarity-mythic">
            <span class="reward-claim-tag">${en ? '👑 OLYMPUS PASS' : '👑 PASE DEL OLIMPO'}</span>
            <div class="reward-claim-art">
              ${instantPortraitTag('aurelius', { ascended: true, skinId: 'aurelius_eclipse_solar', alt: 'Aurelius Eclipse' })}
            </div>
            <div class="reward-claim-name">${en ? 'Olympus Battle Pass · S1' : 'Pase del Olimpo · T1'}</div>
            <div class="reward-claim-sub">${en ? 'Paid Track + Aurelius Eclipse Lv.1' : 'Carril Pago + Aurelius Eclipse Niv.1'}</div>
          </div>
        `);
      }

      for (const sId of skinList) {
        const sk = getSkinById(sId);
        if (!sk) continue;
        const gName = GODS_DATA[sk.godId]?.name || sk.godId;
        cards.push(`
          <div class="reward-claim-card rarity-mythic">
            <span class="reward-claim-tag">${en ? '🎨 DIVINE ASPECT' : '🎨 ASPECTO DIVINO'}</span>
            <div class="reward-claim-art">
              ${instantPortraitTag(sk.godId, {
                ascended: sk.id === 'aurelius_eclipse_astral',
                skinId: sk.id,
                alt: locText(sk, 'name'),
              })}
            </div>
            <div class="reward-claim-name">${locText(sk, 'name')}</div>
            <div class="reward-claim-sub">${gName} · ${en ? 'Base + Ascended + Weapon' : 'Base + Ascendida + Arma'}</div>
          </div>
        `);
      }

      for (const psId of petSkinList) {
        const psk = getPetSkinById(psId);
        if (!psk) continue;
        const pDef = PETS_DATA[psk.petId];
        cards.push(`
          <div class="reward-claim-card ${psk.isPrestige ? 'rarity-mythic' : 'rarity-legendary'}">
            <span class="reward-claim-tag">${psk.isPrestige ? (en ? '👑 PRESTIGE PET' : '👑 MASCOTA PRESTIGIO') : en ? '🐾 PET ASPECT' : '🐾 ASPECTO MASCOTA'}</span>
            <div class="reward-claim-art">
              ${instantPetPortraitTag(psk.petId, { skinId: psk.id, treeAwakened: true, alt: locText(psk, 'name') })}
            </div>
            <div class="reward-claim-name">${locText(psk, 'name')}</div>
            <div class="reward-claim-sub">${pDef?.icon || '🐾'} ${pDef?.name || psk.petId} · ${en ? 'Equip in Pet Garden' : 'Equipable en Jardín'}</div>
          </div>
        `);
      }

      if (godId && GODS_DATA[godId]) {
        const gDef = GODS_DATA[godId];
        cards.push(`
          <div class="reward-claim-card rarity-legendary">
            <span class="reward-claim-tag">${en ? '⚡ PANTHEON GOD' : '⚡ DIOS DEL PANTEÓN'}</span>
            <div class="reward-claim-art">
              ${instantPortraitTag(godId, { ascended: false, skinId: null, alt: gDef.name })}
            </div>
            <div class="reward-claim-name">${gDef.name}</div>
            <div class="reward-claim-sub">${en ? 'Awakened in Pantheon' : 'Despertado en el Panteón'}</div>
          </div>
        `);
      }

      if (ambrosiaAmt > 0) {
        const gems = ambrosiaAmt >= 450 ? '✦✦✦✦✦' : ambrosiaAmt >= 200 ? '✦✦✦' : '✦✦';
        cards.push(`
          <div class="reward-claim-card rarity-mythic">
            <span class="reward-claim-tag">${en ? '✦ PREMIUM CURRENCY' : '✦ MONEDA PREMIUM'}</span>
            <div class="reward-claim-art">
              <span class="reward-art-gems" aria-hidden="true">${gems}</span>
            </div>
            <div class="reward-claim-qty">+${ambrosiaAmt.toLocaleString()} ✦</div>
            <div class="reward-claim-name">${en ? 'Ambrosia Fragments' : 'Fragmentos de Ambrosía'}</div>
          </div>
        `);
      }

      if (essenceAmt > 0) {
        cards.push(`
          <div class="reward-claim-card rarity-epic">
            <span class="reward-claim-tag">${en ? '◈ DIVINE ESSENCE' : '◈ ESENCIA DIVINA'}</span>
            <div class="reward-claim-art">
              <svg viewBox="0 0 64 64" aria-hidden="true">
                <polygon points="32,6 52,26 32,58 12,26" fill="#38bdf8" stroke="#0c4a6e" stroke-width="3"/>
                <polygon points="32,6 44,26 32,48 20,26" fill="#7dd3fc" opacity="0.85"/>
                <polygon points="32,12 38,24 32,36 26,24" fill="#e0f2fe"/>
              </svg>
            </div>
            <div class="reward-claim-qty">+${essenceAmt.toLocaleString()} ◈</div>
            <div class="reward-claim-name">${en ? 'Divine Essence' : 'Esencia Divina'}</div>
          </div>
        `);
      }

      if (trialRunesAmt > 0) {
        cards.push(`
          <div class="reward-claim-card rarity-epic">
            <span class="reward-claim-tag">${en ? '🎟️ TRIAL RUNE' : '🎟️ RUNA DE PRUEBA'}</span>
            <div class="reward-claim-art">
              <span class="reward-art-glyph" aria-hidden="true">🎟️</span>
            </div>
            <div class="reward-claim-qty">×${trialRunesAmt}</div>
            <div class="reward-claim-name">${en ? 'Divine Trial Runes' : 'Runas de Prueba'}</div>
          </div>
        `);
      }

      if (emblemId && EMBLEMS_DATA[emblemId]) {
        const emb = EMBLEMS_DATA[emblemId];
        cards.push(`
          <div class="reward-claim-card rarity-legendary">
            <span class="reward-claim-tag">${en ? '🏅 SEASON EMBLEM' : '🏅 EMBLEMA'}</span>
            <div class="reward-claim-art">
              <span class="reward-art-glyph" aria-hidden="true">${emb.icon || '🌑'}</span>
            </div>
            <div class="reward-claim-name">${locText(emb, 'name')}</div>
            <div class="reward-claim-sub">${en ? 'Equip in Passport' : 'Equipable en Pasaporte'}</div>
          </div>
        `);
      }

      if (removeAds) {
        cards.push(`
          <div class="reward-claim-card rarity-mythic">
            <span class="reward-claim-tag">${en ? '🛡️ PERMANENT PASS' : '🛡️ PASE PERMANENTE'}</span>
            <div class="reward-claim-art">
              <span class="reward-art-glyph" aria-hidden="true">🛡️</span>
            </div>
            <div class="reward-claim-name">${en ? 'Remove-Ads Pass' : 'Pase Sin Anuncios'}</div>
            <div class="reward-claim-sub">${en ? 'Zero Ads · Instant Daily Chest' : '0 Anuncios · Cofre Instantáneo'}</div>
          </div>
        `);
      }

      if (unlockPrayer) {
        cards.push(`
          <div class="reward-claim-card rarity-legendary">
            <span class="reward-claim-tag">${en ? '🏛️ RELIC' : '🏛️ RELIQUIA'}</span>
            <div class="reward-claim-art">
              <span class="reward-art-glyph" aria-hidden="true">🗿</span>
            </div>
            <div class="reward-claim-name">${en ? 'Prayer Statue' : 'Estatua de la Plegaria'}</div>
            <div class="reward-claim-sub">${en ? 'Unlocked in the Great Hall' : 'Desbloqueada en el Gran Salón'}</div>
          </div>
        `);
      }

      if (cards.length === 0 && Array.isArray(summary?.grantedParts) && summary.grantedParts.length > 0) {
        for (const part of summary.grantedParts) {
          cards.push(`
            <div class="reward-claim-card rarity-epic">
              <span class="reward-claim-tag">${en ? '🎁 REWARD' : '🎁 RECOMPENSA'}</span>
              <div class="reward-claim-art"><span class="reward-art-glyph" aria-hidden="true">🎁</span></div>
              <div class="reward-claim-name">${part}</div>
            </div>
          `);
        }
      }

      gridEl.innerHTML = cards.join('');
      this._hydrateDeferredPortraits(gridEl);
    }

    this.modalRewardClaim.classList.remove('hidden');
  }

  closeRewardClaimModal() {
    this.modalRewardClaim?.classList.add('hidden');
    const cb = this._rewardClaimOnClose;
    this._rewardClaimOnClose = null;
    if (typeof cb === 'function') cb();
  }

  // ==================== ACCOUNT SEASON EMBLEMS ====================

  renderAccountEmblems() {
    const en = isEnglish();
    const save = this.game.save;
    const ambEl = document.getElementById('acc-stat-ambrosia');
    if (ambEl) ambEl.textContent = `${save.getAmbrosiaFragments().toLocaleString()}`;

    const eqDef = save.getEquippedEmblem();
    const eqId = eqDef?.id || null;
    const badge = document.getElementById('account-emblem-badge');
    if (badge) {
      if (eqDef) {
        badge.textContent = `${eqDef.icon} ${locText(eqDef, 'name')}`;
        badge.classList.remove('hidden');
      } else {
        badge.classList.add('hidden');
      }
    }

    const strip = document.getElementById('account-emblem-strip');
    if (!strip) return;
    const allEmblems = Object.values(EMBLEMS_DATA);
    strip.innerHTML = `
      <div class="emblem-strip-head">
        <strong>🏅 ${en ? 'Season Emblems (Prestige Badges)' : 'Emblemas de Temporada (Insignias de Prestigio)'}</strong>
        <small>${en ? 'Earned in Battle Pass · Shown in Passport & Victory' : 'Ganados en el Pase · Visibles en Pasaporte y Victoria'}</small>
      </div>
      <div class="emblem-cards-row"></div>
    `;
    const row = strip.querySelector('.emblem-cards-row');
    for (const emb of allEmblems) {
      const has = save.isEmblemUnlocked(emb.id);
      const isEq = eqId === emb.id;
      const chip = document.createElement('button');
      chip.type = 'button';
      chip.className = `emblem-chip-btn ${has ? 'owned' : 'locked'} ${isEq ? 'equipped' : ''}`;
      chip.disabled = !has;
      chip.innerHTML = `
        <span class="emb-ico">${emb.icon}</span>
        <span class="emb-copy">
          <strong>${locText(emb, 'name')}</strong>
          <small>${has ? (isEq ? (en ? '✓ Equipped' : '✓ Equipado') : en ? 'Tap to equip' : 'Toca para equipar') : en ? '🔒 Battle Pass Free Lv.25' : '🔒 Pase Gratis Niv. 25'}</small>
        </span>
      `;
      if (has) {
        chip.addEventListener('click', () => {
          this.game.sound.playUiClick();
          save.equipEmblem(isEq ? null : emb.id);
          this.renderAccountEmblems();
        });
      }
      row.appendChild(chip);
    }
  }
}
